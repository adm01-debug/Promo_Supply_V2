#!/usr/bin/env bash
# Prova a migration 20261215120000 (outbox do kit + despachante) em Postgres
# DESCARTAVEL (cluster temporario, socket em pasta temporaria, apagado ao fim).
# Nunca fala com o Supabase de verdade.
#   bash supabase/tests/sql/outbox_do_kit.sh
# Exige os binarios do Postgres (initdb, pg_ctl, psql): /usr/lib/postgresql/<versao>/bin ou PGBIN.
set -euo pipefail
AQUI="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
RAIZ="$(cd "$AQUI/../../.." && pwd)"
MIG="$RAIZ/supabase/migrations/20261215120000_outbox_do_kit_e_despachante.sql"
ROLLBACK="$RAIZ/supabase/rollbacks/20261215120000_revert_outbox_do_kit_e_despachante.sql"
KIT="$RAIZ/supabase/migrations/20261211160000_promo_eventos.sql"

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
psql_ -f "$KIT"

psql_ -f "$MIG"
SEGREDO_1="$(psql_ -tAc "SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'promo_eventos_cron'")"
[ -n "$SEGREDO_1" ] || { echo "migration nao gerou promo_eventos_cron"; exit 2; }

echo "--- reaplicando a migration (idempotencia)"
psql_ -f "$MIG"
SEGREDO_2="$(psql_ -tAc "SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'promo_eventos_cron'")"
[ "$SEGREDO_1" = "$SEGREDO_2" ] || { echo "reaplicacao trocou o segredo do cron"; exit 2; }
N_DEST="$(psql_ -tAc "SELECT count(*) FROM public.evento_destinos")"
[ "$N_DEST" = "2" ] || { echo "reaplicacao duplicou destinos (n=$N_DEST)"; exit 2; }
N_CRON="$(psql_ -tAc "SELECT count(*) FROM cron.job WHERE jobname = 'eventos-despachante-1min'")"
[ "$N_CRON" = "1" ] || { echo "reaplicacao duplicou o cron (n=$N_CRON)"; exit 2; }

echo "--- gatilho de status (em producao vem da 20261213180000, que este harness nao aplica)"
psql_ -c "CREATE TRIGGER a2_publica_compra_emitida AFTER UPDATE OF status ON public.pedidos
          FOR EACH ROW EXECUTE FUNCTION public.publicar_compra_emitida();"

echo "--- testes"
psql_ -f "$AQUI/outbox_do_kit.test.sql"

echo "--- rollback: emissores voltam para a integration_outbox"
psql_ -f "$ROLLBACK"
psql_ -c "DO \$\$ BEGIN
  IF to_regprocedure('public.eventos_despachante_autorizado(text)') IS NOT NULL THEN
    RAISE EXCEPTION 'rollback nao removeu a RPC de autorizacao';
  END IF;
  IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'eventos-despachante-1min') THEN
    RAISE EXCEPTION 'rollback nao desagendou o cron';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
                  WHERE n.nspname = 'public' AND p.proname = 'publicar_compra_emitida'
                    AND p.prosrc LIKE '%public.integration_outbox%') THEN
    RAISE EXCEPTION 'rollback nao restaurou publicar_compra_emitida legado';
  END IF;
END \$\$;"

echo "--- reaplicando depois do rollback"
psql_ -f "$MIG"
echo "outbox do kit: SQL OK"
