#!/usr/bin/env bash
set -euo pipefail
AQUI="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
RAIZ="$(cd "$AQUI/../../.." && pwd)"
MIG="$RAIZ/supabase/migrations/20270111172000_uma_compra_por_item.sql"
ROLLBACK="$RAIZ/supabase/rollbacks/20270111172000_revert_uma_compra_por_item.sql"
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
psql_ -f "$AQUI/uma_compra_por_item.stub.sql"
echo "--- aplicando a migration"
psql_ -f "$MIG"
echo "--- provando a trava"
psql_ -f "$AQUI/uma_compra_por_item.test.sql"
echo "--- voltando"
psql_ -f "$ROLLBACK"
psql_ -c "DO \$do\$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_indexes
              WHERE schemaname='public' AND indexname='uq_solicitacoes_item_papel') THEN
    RAISE EXCEPTION 'rollback deixou o indice unico';
  END IF;
  -- A coluna e os valores ficam de proposito (ver cabecalho do rollback).
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns
                  WHERE table_schema='public' AND table_name='solicitacoes' AND column_name='papel_compra') THEN
    RAISE EXCEPTION 'rollback tirou a coluna papel_compra, que deveria ficar';
  END IF;
END \$do\$;"
echo "--- reaplicando depois do rollback"
psql_ -f "$MIG"
psql_ -c "TRUNCATE public.solicitacoes"
psql_ -f "$AQUI/uma_compra_por_item.test.sql"
echo "OK"