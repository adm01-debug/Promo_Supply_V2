#!/usr/bin/env bash
# pedido.prazo_iniciado (dono Champions): prova a migration
# 20261215140000_recebe_prazo_prometido_do_champions em um Postgres DESCARTAVEL
# (cluster temporario, socket em pasta temporaria, apagado ao fim).
# Nunca fala com o Supabase de verdade. Roda sozinha na varredura de CI
# (for prova in supabase/tests/sql/*.sh) ou a mao:
#   bash supabase/tests/sql/prazo_prometido.sh
# Exige os binarios do Postgres (initdb, pg_ctl, psql): /usr/lib/postgresql/<versao>/bin ou PGBIN.
set -euo pipefail
AQUI="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
RAIZ="$(cd "$AQUI/../../.." && pwd)"
MIG="$RAIZ/supabase/migrations/20261215140000_recebe_prazo_prometido_do_champions.sql"
ROLLBACK="$RAIZ/supabase/rollbacks/20261215140000_revert_recebe_prazo_prometido_do_champions.sql"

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

psql_ -f "$AQUI/prazo_prometido.stub.sql"

psql_ -f "$MIG"
echo "--- reaplicando a migration (idempotencia)"
psql_ -f "$MIG"
echo "--- testes"
psql_ -f "$AQUI/prazo_prometido.test.sql"
echo "--- rollback e nova aplicacao"
psql_ -f "$ROLLBACK"
psql_ -c "DO \$\$ BEGIN
  IF to_regprocedure('public.registrar_prazo_prometido(uuid,text,timestamptz,jsonb,jsonb)') IS NOT NULL THEN
    RAISE EXCEPTION 'rollback nao removeu a RPC';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns
                  WHERE table_schema = 'public' AND table_name = 'pedidos'
                    AND column_name = 'data_previsao') THEN
    RAISE EXCEPTION 'rollback apagou pedidos.data_previsao (dado de negocio nao se apaga)';
  END IF;
END \$\$;"
psql_ -f "$MIG"
echo "prazo prometido SQL: OK"
