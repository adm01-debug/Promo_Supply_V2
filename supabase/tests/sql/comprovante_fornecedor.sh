#!/usr/bin/env bash
# RB-013: prova a migration 20261210200000 em um Postgres DESCARTAVEL (cluster temporario,
# socket em pasta temporaria, apagado ao fim). Nunca fala com o Supabase de verdade.
#   bash supabase/tests/sql/comprovante_fornecedor.sh
# Exige os binarios do Postgres (initdb, pg_ctl, psql): /usr/lib/postgresql/<versao>/bin ou PGBIN.
set -euo pipefail
AQUI="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
RAIZ="$(cd "$AQUI/../../.." && pwd)"
MIG="$RAIZ/supabase/migrations/20261210200000_pagamento_efetuado_comprovante_fornecedor.sql"
ROLLBACK="$RAIZ/supabase/rollbacks/20261210200000_revert_pagamento_efetuado_comprovante_fornecedor.sql"
RB008="$RAIZ/supabase/migrations/20261207010000_supply_pede_pagamento_ao_finance.sql"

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

psql_ -f "$AQUI/comprovante_fornecedor.stub.sql"
# Trava do RB-008 (secao "2. Trava") extraida da migration real, nao copiada.
awk '/^CREATE OR REPLACE FUNCTION public.guard_pagamento_supply_so_pede/{p=1} p{print} /EXECUTE FUNCTION public.guard_pagamento_supply_so_pede\(\);/{exit}' "$RB008" > "$TMP/guard_rb008.sql"
grep -q "a0_guard_pagamento_supply_so_pede" "$TMP/guard_rb008.sql" || { echo "nao extraiu a trava do RB-008"; exit 2; }
psql_ -f "$TMP/guard_rb008.sql"

psql_ -f "$MIG"
echo "--- reaplicando a migration (idempotencia)"
psql_ -f "$MIG"
echo "--- testes"
psql_ -f "$AQUI/comprovante_fornecedor.test.sql"
echo "--- rollback e nova aplicacao"
psql_ -f "$ROLLBACK"
psql_ -c "DO \$\$ BEGIN IF to_regclass('public.comprovantes_fornecedor') IS NOT NULL OR to_regclass('public.evento_inbox') IS NOT NULL THEN RAISE EXCEPTION 'rollback nao removeu as tabelas'; END IF; END \$\$;"
psql_ -f "$MIG"
echo "RB-013 SQL: OK"
