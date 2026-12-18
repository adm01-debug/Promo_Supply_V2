#!/usr/bin/env bash
# Prova a migration 20261220110000 (indices de FK que faltavam + comentarios das tabelas
# service_role-only) em Postgres DESCARTAVEL. Nunca fala com o Supabase de verdade.
#   bash supabase/tests/sql/fk_sem_indice.sh
set -euo pipefail
AQUI="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
RAIZ="$(cd "$AQUI/../../.." && pwd)"
MIG="$RAIZ/supabase/migrations/20261220110000_fk_sem_indice_e_comentarios.sql"
ROLLBACK="$RAIZ/supabase/rollbacks/20261220110000_revert_fk_sem_indice_e_comentarios.sql"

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

psql_ -f "$AQUI/fk_sem_indice.stub.sql"
psql_ -f "$MIG"

echo "--- reaplicando (idempotencia)"
psql_ -f "$MIG"
N_IDX="$(psql_ -tAc "SELECT count(*) FROM pg_indexes WHERE schemaname='public' AND indexname IN ('idx_approval_delegations_delegante','idx_comprovantes_fornecedor_pagamento','idx_pedido_ocorrencias_pedido','idx_produto_personalizacoes_organization')")"
[ "$N_IDX" = "4" ] || { echo "esperava 4 indices, achei $N_IDX"; exit 2; }

N_COM_DEPOIS="$(psql_ -tAc "SELECT count(*) FROM pg_class t JOIN pg_namespace n ON n.oid=t.relnamespace WHERE n.nspname='public' AND t.relkind='r' AND obj_description(t.oid,'pg_class') LIKE '%RLS sem policy de proposito%'")"
[ "$N_COM_DEPOIS" = "9" ] || { echo "esperava 9 tabelas comentadas (as 9 do lint rls_no_policies), achei $N_COM_DEPOIS"; exit 2; }

echo "--- toda FK das 4 tabelas tem indice que a cubra"
psql_ -f "$AQUI/fk_sem_indice.test.sql"

echo "--- negativo: sem um dos indices a varredura de FK reprova"
psql_ -c "DROP INDEX public.idx_pedido_ocorrencias_pedido;"
if psql_ -f "$AQUI/fk_sem_indice.test.sql" >/dev/null 2>&1; then
  echo "FALHOU: a suite passou com uma FK sem indice -- prova vazia"
  exit 2
fi
psql_ -f "$MIG"
psql_ -f "$AQUI/fk_sem_indice.test.sql" >/dev/null

echo "--- rollback"
psql_ -f "$ROLLBACK"
N_DEPOIS="$(psql_ -tAc "SELECT count(*) FROM pg_indexes WHERE schemaname='public' AND indexname LIKE 'idx_%'")"
[ "$N_DEPOIS" = "0" ] || { echo "rollback deixou $N_DEPOIS indices"; exit 2; }
N_COM="$(psql_ -tAc "SELECT count(*) FROM pg_class t JOIN pg_namespace n ON n.oid=t.relnamespace WHERE n.nspname='public' AND obj_description(t.oid,'pg_class') IS NOT NULL")"
[ "$N_COM" = "0" ] || { echo "rollback deixou $N_COM comentarios"; exit 2; }

echo "--- reaplicando depois do rollback"
psql_ -f "$MIG"
echo "fk sem indice: SQL OK"
