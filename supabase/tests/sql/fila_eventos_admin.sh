#!/usr/bin/env bash
# Prova a migration 20261220090000 (fila de eventos visivel para o admin) em Postgres
# DESCARTAVEL (cluster temporario, socket em pasta temporaria, apagado ao fim).
# Nunca fala com o Supabase de verdade.
#   bash supabase/tests/sql/fila_eventos_admin.sh
# Exige os binarios do Postgres (initdb, pg_ctl, psql): /usr/lib/postgresql/<versao>/bin ou PGBIN.
set -euo pipefail
AQUI="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
RAIZ="$(cd "$AQUI/../../.." && pwd)"
KIT="$RAIZ/supabase/migrations/20261211160000_promo_eventos.sql"
MIG="$RAIZ/supabase/migrations/20261220090000_fila_eventos_visivel_para_admin.sql"
ROLLBACK="$RAIZ/supabase/rollbacks/20261220090000_revert_fila_eventos_visivel_para_admin.sql"

if [ -z "${PGBIN:-}" ]; then
  for d in $(ls -d /usr/lib/postgresql/*/bin 2>/dev/null | sort -rV); do
    [ -x "$d/initdb" ] && { PGBIN="$d"; break; }
  done
fi
[ -x "${PGBIN:-/nao/existe}/initdb" ] || { echo "sem initdb (defina PGBIN)"; exit 2; }
TMP="$(mktemp -d)"
chmod 711 "$TMP"
trap '"$PGBIN/pg_ctl" -D "$TMP/dados" -m immediate stop >/dev/null 2>&1 || true; rm -rf "$TMP"' EXIT

"$PGBIN/initdb" -D "$TMP/dados" -A trust -U postgres >/dev/null
"$PGBIN/pg_ctl" -D "$TMP/dados" -o "-c listen_addresses='' -c unix_socket_directories='$TMP'" -w -l "$TMP/log" start >/dev/null
psql_() { "$PGBIN/psql" -h "$TMP" -U postgres -d postgres -v ON_ERROR_STOP=1 -q "$@"; }

# O barramento (outbox, outbox_entregas, evento_destinos, evento_fila_saude) vem da
# migration de verdade; o stub do kit da os schemas vault/cron/net e os papeis.
psql_ -f "$AQUI/outbox_do_kit.stub.sql"
psql_ -f "$KIT"
psql_ -f "$AQUI/fila_eventos_admin.stub.sql"

psql_ -f "$MIG"

echo "--- reaplicando a migration (idempotencia)"
psql_ -f "$MIG"
N_BASE="$(psql_ -tAc "SELECT count(*) FROM public.security_definer_baseline WHERE function_name LIKE 'admin_%'")"
[ "$N_BASE" = "4" ] || { echo "reaplicacao duplicou o baseline (n=$N_BASE)"; exit 2; }
N_IDX="$(psql_ -tAc "SELECT count(*) FROM pg_indexes WHERE indexname = 'idx_outbox_entregas_destino'")"
[ "$N_IDX" = "1" ] || { echo "indice da FK nao ficou unico (n=$N_IDX)"; exit 2; }

echo "--- testes"
psql_ -f "$AQUI/fila_eventos_admin.test.sql"

echo "--- rollback: RPCs, indice e security_invoker saem"
psql_ -f "$ROLLBACK"
psql_ -c "DO \$\$ BEGIN
  IF to_regprocedure('public.admin_fila_eventos_saude()') IS NOT NULL
     OR to_regprocedure('public.admin_outbox_reenfileirar(uuid)') IS NOT NULL THEN
    RAISE EXCEPTION 'rollback nao removeu as RPCs';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_indexes WHERE indexname = 'idx_outbox_entregas_destino') THEN
    RAISE EXCEPTION 'rollback nao removeu o indice da FK';
  END IF;
  IF EXISTS (SELECT 1 FROM public.security_definer_baseline WHERE function_name LIKE 'admin_fila_eventos%') THEN
    RAISE EXCEPTION 'rollback deixou assinatura orfa no baseline';
  END IF;
END \$\$;"

echo "--- reaplicando depois do rollback"
psql_ -f "$MIG"

echo "fila de eventos (admin): SQL OK"
