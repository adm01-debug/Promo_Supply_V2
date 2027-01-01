#!/usr/bin/env bash
# Prova DD-135 (ordem E369): faixa de aprovacao de compra por papel, projecao da
# subida por prazo e rollback. Roda em Postgres DESCART?VEL (cluster temporario,
# socket em pasta temporaria, apagado ao fim). Nunca fala com o Supabase de verdade.
#   bash supabase/tests/sql/alcada_dd135.sh
# Exige os bin?rios do Postgres (initdb, pg_ctl, psql): /usr/lib/postgresql/<versao>/bin ou PGBIN.
set -euo pipefail
AQUI="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
RAIZ="$(cd "$AQUI/../../.." && pwd)"
MIG="$RAIZ/supabase/migrations/20270115120000_alcada_dd135_faixas_e_subida.sql"
ROLLBACK="$RAIZ/supabase/rollbacks/20270115120000_revert_alcada_dd135_faixas_e_subida.sql"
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
psql_ -f "$AQUI/alcada_dd135.stub.sql"
echo "--- aplicando a migration (situacao real de producao: 3 faixas ativas, escalacao off)"
psql_ -v MIG="$MIG" -v CASOS="$AQUI/alcada_dd135.casos.sql" -v FINAL="$AQUI/alcada_dd135.final.sql" -f "$AQUI/alcada_dd135.test.sql"
echo "--- conferindo o desfazer"
psql_ -c "select count(*) as faixas_ativas from public.approval_rules where ativo" >/dev/null
psql_ -f "$ROLLBACK"
psql_ -c "DO \$do\$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_proc WHERE pronamespace='public'::regnamespace AND proname LIKE 'alcada_%') THEN
    RAISE EXCEPTION 'rollback: funcoes alcada_* ainda existem';
  END IF;
  IF EXISTS (SELECT 1 FROM public.approval_rules WHERE escalacao_automatica OR escalacao_para IS NOT NULL) THEN
    RAISE EXCEPTION 'rollback: sobrou escalacao ligada';
  END IF;
END \$do\$;"
echo "--- reaplicando a migration depois do desfazer (idempotencia: 2a vez nao muda nada)"
psql_ -f "$MIG"
psql_ -v MIG="$MIG" -v CASOS="$AQUI/alcada_dd135.casos.sql" -v FINAL="$AQUI/alcada_dd135.final.sql" -f "$AQUI/alcada_dd135.test.sql"
echo "OK"
