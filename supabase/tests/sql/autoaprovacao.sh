#!/usr/bin/env bash
# Segregação de função na aprovação: prova a migration 20270111100500 em um Postgres
# DESCARTÁVEL (cluster temporário, socket em pasta temporária, apagado ao fim).
# Nunca fala com o Supabase de verdade.
#   bash supabase/tests/sql/autoaprovacao.sh
# Exige os binários do Postgres (initdb, pg_ctl, psql): /usr/lib/postgresql/<versao>/bin ou PGBIN.
set -euo pipefail
AQUI="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
RAIZ="$(cd "$AQUI/../../.." && pwd)"
MIG="$RAIZ/supabase/migrations/20270111100500_bloqueia_autoaprovacao.sql"
ROLLBACK="$RAIZ/supabase/rollbacks/20270111100500_revert_bloqueia_autoaprovacao.sql"
if [ -z "${PGBIN:-}" ]; then
  for d in $(ls -d /usr/lib/postgresql/*/bin 2>/dev/null | sort -rV); do
    [ -x "$d/initdb" ] && { PGBIN="$d"; break; }
  done
fi
[ -x "${PGBIN:-/nao/existe}/initdb" ] || { echo "sem initdb (defina PGBIN)"; exit 2; }
TMP="$(mktemp -d)"
trap '"$PGBIN/pg_ctl" -D "$TMP/dados" -m immediate stop >/dev/null 2>&1 || true; rm -rf "$TMP"' EXIT
"$PGBIN/initdb" -D "$TMP/dados" -A trust -U postgres >/dev/null
"$PGBIN/pg_ctl" -D "$TMP/dados" -o "-c listen_addresses='' -c unix_socket_directories='$TMP'" -w -l "$TMP/log" start >/dev/null
psql_() { "$PGBIN/psql" -h "$TMP" -U postgres -d postgres -v ON_ERROR_STOP=1 -q "$@"; }
psql_ -f "$AQUI/autoaprovacao.stub.sql"
echo "--- aplicando a migration"
psql_ -f "$MIG"
echo "--- reaplicando (idempotencia)"
psql_ -f "$MIG"
psql_ -c "DO \$do\$ BEGIN
  IF (SELECT count(*) FROM public.security_definer_baseline) <> 1 THEN
    RAISE EXCEPTION 'baseline duplicado ou ausente';
  END IF;
END \$do\$;"
echo "--- testes"
psql_ -f "$AQUI/autoaprovacao.test.sql"
echo "--- rollback: sai o gatilho, a funcao volta ao corpo anterior"
psql_ -f "$ROLLBACK"
psql_ -c "DO \$do\$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_trigger WHERE tgname LIKE 'b_guard_autoaprovacao%')
     OR pg_get_functiondef('public.guard_solicitacao_escrita()'::regprocedure) LIKE '%autoaprovacao%'
     OR (SELECT count(*) FROM public.security_definer_baseline) <> 0 THEN
    RAISE EXCEPTION 'rollback incompleto';
  END IF;
END \$do\$;"
echo "--- reaplicando depois do rollback"
psql_ -f "$MIG"
psql_ -f "$AQUI/autoaprovacao.test.sql"
echo "OK"
