#!/usr/bin/env bash
# Prova a migration 20261216120000 (porta de leitura do prazo: aceite medio por
# fornecedor) em Postgres DESCARTAVEL (cluster temporario, apagado ao fim).
# Nunca fala com o Supabase de verdade.
#   bash supabase/tests/sql/prazo_aceite_por_fornecedor.sh
# Exige os binarios do Postgres (initdb, pg_ctl, psql): /usr/lib/postgresql/<versao>/bin ou PGBIN.
set -euo pipefail
AQUI="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
RAIZ="$(cd "$AQUI/../../.." && pwd)"
MIG="$RAIZ/supabase/migrations/20261216120000_porta_prazo_aceite_por_fornecedor.sql"
ROLLBACK="$RAIZ/supabase/rollbacks/20261216120000_revert_porta_prazo_aceite_por_fornecedor.sql"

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

psql_ -f "$AQUI/prazo_aceite_por_fornecedor.stub.sql"

echo "--- banco vazio antes de qualquer pedido aceito: a porta responde 0 linhas"
psql_ -f "$MIG"
N="$(psql_ -tAc "SELECT count(*) FROM public.prazo_aceite_por_fornecedor")"
[ "$N" = "0" ] || { echo "porta inventou $N linha(s) sem nenhum aceite"; exit 2; }

echo "--- reaplicando a migration (idempotencia)"
psql_ -f "$MIG"

echo "--- testes"
psql_ -f "$AQUI/prazo_aceite_por_fornecedor.test.sql"

echo "--- rollback remove a view"
psql_ -f "$ROLLBACK"
psql_ -c "DO \$\$ BEGIN
  IF to_regclass('public.prazo_aceite_por_fornecedor') IS NOT NULL THEN
    RAISE EXCEPTION 'rollback nao removeu a porta de leitura';
  END IF;
END \$\$;"

echo "--- reaplicando depois do rollback"
psql_ -f "$MIG"
echo "porta do prazo (aceite por fornecedor): SQL OK"