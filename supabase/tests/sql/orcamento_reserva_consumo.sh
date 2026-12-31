#!/usr/bin/env bash
set -euo pipefail
AQUI="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
RAIZ="$(cd "$AQUI/../../.." && pwd)"
MIG="$RAIZ/supabase/migrations/20270111110000_orcamento_reserva_na_aprovacao_consumo_no_pagamento.sql"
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
psql_ -f "$AQUI/orcamento_reserva_consumo.stub.sql"
echo "--- aplicando a migration"
psql_ -f "$MIG"
echo "--- reaplicando (idempotencia)"
psql_ -f "$MIG"
echo "--- testes"
psql_ -o /dev/null -f "$AQUI/orcamento_reserva_consumo.test.sql"

echo "--- duas aprovacoes ao mesmo tempo, saldo para uma so"
psql_ -o /dev/null <<'SQL'
SELECT t.cc('J', 1000) AS j \gset
INSERT INTO public.solicitacoes (id, tenant_id, cost_center_id, valor_estimado) VALUES
  ('60000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', :'j', 600),
  ('60000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000001', :'j', 600);
SQL
aprovar() { # $1 = fim do id, $2 = segundos segurando a transacao
  psql_ -o /dev/null <<SQL
SET request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
SET ROLE authenticated;
BEGIN;
UPDATE public.solicitacoes SET status = 'aprovada' WHERE id = '60000000-0000-0000-0000-00000000000$1';
SELECT pg_sleep($2);
COMMIT;
SQL
}
aprovar 1 2 &
PRIMEIRA=$!
sleep 0.7
if aprovar 2 0 2>"$TMP/segunda.err"; then
  echo "FALHOU: a segunda aprovacao passou sem saldo"; exit 1
fi
grep -q orcamento_insuficiente "$TMP/segunda.err" || { cat "$TMP/segunda.err"; exit 1; }
wait "$PRIMEIRA"
psql_ -o /dev/null -c "SELECT t.confere('so uma reserva', (SELECT id FROM public.cost_centers WHERE name = 'J'), 600, 0)"
echo "OK"
