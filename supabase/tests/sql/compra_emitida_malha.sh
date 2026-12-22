#!/usr/bin/env bash
# Prova a migration 20261221213000 (compra.emitida pela outbox do kit) em Postgres
# DESCARTAVEL, aplicando antes as migrations reais do kit, da outbox e da OC.
#   bash supabase/tests/sql/compra_emitida_malha.sh
set -euo pipefail
AQUI="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
RAIZ="$(cd "$AQUI/../../.." && pwd)"
M="$RAIZ/supabase/migrations"
MIG="$M/20261221213000_compra_emitida_pela_outbox_do_kit.sql"
ROLLBACK="$RAIZ/supabase/rollbacks/20261221213000_revert_compra_emitida_pela_outbox_do_kit.sql"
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
psql_ -f "$AQUI/outbox_do_kit.stub.sql"
psql_ -f "$AQUI/compra_emitida_malha.stub.sql"
psql_ -f "$M/20261211160000_promo_eventos.sql"
psql_ -f "$M/20261215120000_outbox_do_kit_e_despachante.sql"
psql_ -f "$M/20261215180000_compra_emitida_ao_abrir_oc.sql"
echo "--- aplicando a migration"
psql_ -f "$MIG"
echo "--- reaplicando (idempotencia)"
psql_ -f "$MIG"
echo "--- testes"
psql_ -f "$AQUI/compra_emitida_malha.test.sql"
echo "--- rollback: volta para a fila legada sem apagar evento"
psql_ -f "$ROLLBACK"
psql_ -c "DO \$do\$ BEGIN
  IF (SELECT count(*) FROM public.outbox) = 0 THEN RAISE EXCEPTION 'rollback apagou eventos'; END IF;
  IF EXISTS (SELECT 1 FROM public.evento_destinos WHERE nome IN ('loggi','singu') AND ativo) THEN
    RAISE EXCEPTION 'rollback deixou destino ativo';
  END IF;
END \$do\$;"
echo "--- reaplicando depois do rollback"
psql_ -f "$MIG"
echo "compra.emitida pela malha: SQL OK"
