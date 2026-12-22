#!/usr/bin/env bash
# Prova a migration 20261221224500 (Compras libera a coleta) em Postgres
# DESCARTAVEL, sobre as migrations reais do kit e da outbox.
#   bash supabase/tests/sql/coleta_autorizada.sh
set -euo pipefail
AQUI="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
RAIZ="$(cd "$AQUI/../../.." && pwd)"
M="$RAIZ/supabase/migrations"
MIG="$M/20261221224500_compra_coleta_autorizada.sql"
TRAVA="$M/20261228130000_trava_coleta_externa.sql"
ROLLBACK_TRAVA="$RAIZ/supabase/rollbacks/20261228130000_revert_trava_coleta_externa.sql"
ROLLBACK="$RAIZ/supabase/rollbacks/20261221224500_revert_compra_coleta_autorizada.sql"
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
psql_ -f "$AQUI/coleta_autorizada.stub.sql"
psql_ -f "$M/20261211160000_promo_eventos.sql"
psql_ -f "$M/20261215120000_outbox_do_kit_e_despachante.sql"
echo "--- aplicando a migration (duas vezes)"
psql_ -f "$MIG"
psql_ -f "$MIG"
psql_ -f "$TRAVA"
psql_ -f "$ROLLBACK_TRAVA"
psql_ -f "$TRAVA"
psql_ -f "$TRAVA"
echo "--- testes"
psql_ -f "$AQUI/coleta_autorizada.test.sql" >/dev/null
echo "--- rollback e reaplicacao, sem apagar evento"
psql_ -f "$ROLLBACK"
psql_ -c "DO \$do\$ BEGIN
  IF (SELECT count(*) FROM public.outbox) = 0 THEN RAISE EXCEPTION 'rollback apagou eventos'; END IF;
  IF EXISTS (SELECT 1 FROM public.evento_destinos WHERE 'compra.coleta_autorizada' = ANY (tipos)) THEN
    RAISE EXCEPTION 'rollback deixou o tipo assinado';
  END IF;
END \$do\$;"
psql_ -f "$MIG"
echo "liberacao de coleta: SQL OK"
