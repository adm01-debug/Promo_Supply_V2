#!/usr/bin/env bash
set -euo pipefail
AQUI="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
RAIZ="$(cd "$AQUI/../../.." && pwd)"
MIG="$RAIZ/supabase/migrations/20261215180000_compra_emitida_ao_abrir_oc.sql"
ROLLBACK="$RAIZ/supabase/rollbacks/20261215180000_revert_compra_emitida_ao_abrir_oc.sql"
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
psql_ -f "$AQUI/compra_emitida.stub.sql"
echo "--- aplicando a migration"
psql_ -f "$MIG"
echo "--- reaplicando (idempotencia)"
psql_ -f "$MIG"
echo "--- testes"
psql_ -f "$AQUI/compra_emitida.test.sql"
echo "--- rollback: volta para UPDATE OF status e nao apaga nada"
psql_ -f "$ROLLBACK"
psql_ -c "DO \$do\$ BEGIN
  IF (SELECT count(*) FROM public.integration_outbox) = 0 THEN
    RAISE EXCEPTION 'rollback apagou eventos ja enfileirados';
  END IF;
  IF (SELECT count(*) FROM public.evento_publicacao_falha) = 0 THEN
    RAISE EXCEPTION 'rollback apagou o rastro de falha';
  END IF;
END \$do\$;"
echo "--- reaplicando depois do rollback"
psql_ -f "$MIG"
echo "OK"