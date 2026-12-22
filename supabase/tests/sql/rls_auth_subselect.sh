#!/usr/bin/env bash
# Prova a migration 20261220100000 (auth.* em subselect nas policies de public) em Postgres
# DESCARTAVEL (cluster temporario, apagado ao fim). Nunca fala com o Supabase de verdade.
#   bash supabase/tests/sql/rls_auth_subselect.sh
# A prova central: a FOTO do que cada usuario enxerga sob RLS tem de ser IDENTICA antes e
# depois da migration. Se embrulhar auth.* mudasse o sentido de alguma policy, a foto mudava.
set -euo pipefail
AQUI="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
RAIZ="$(cd "$AQUI/../../.." && pwd)"
MIG="$RAIZ/supabase/migrations/20261220100000_rls_auth_uid_em_subselect.sql"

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

psql_ -f "$AQUI/rls_auth_subselect.stub.sql"

echo "--- foto do que cada usuario enxerga ANTES"
psql_ -f "$AQUI/rls_auth_subselect.captura.sql" > "$TMP/antes.txt" 2>/dev/null
cat "$TMP/antes.txt"
grep -q "escrita_alheia|BARRADA" "$TMP/antes.txt" || { echo "stub nao barrou escrita alheia: policy do stub esta frouxa"; exit 2; }
grep -q "escrita_propria|PASSOU" "$TMP/antes.txt" || { echo "stub nao deixou escrita propria passar"; exit 2; }

psql_ -f "$MIG"

echo "--- foto DEPOIS"
psql_ -f "$AQUI/rls_auth_subselect.captura.sql" > "$TMP/depois.txt" 2>/dev/null
if ! diff -u "$TMP/antes.txt" "$TMP/depois.txt"; then
  echo "A MIGRATION MUDOU O QUE OS USUARIOS ENXERGAM -- nao aplique"
  exit 2
fi
echo "foto identica: RLS preservada"

echo "--- reaplicando a migration (idempotencia)"
psql_ -f "$MIG" 2>&1 | grep -E "embrulhado nesta rodada" || true
N_SEGUNDA="$(psql_ -tAc "SELECT count(*) FROM pg_policies WHERE schemaname='public' AND (coalesce(qual,'')||' '||coalesce(with_check,'')) ~ 'SELECT auth\.(uid|email)\(\) AS'")"
[ "$N_SEGUNDA" = "9" ] || { echo "reaplicacao mexeu de novo (policies embrulhadas=$N_SEGUNDA, esperado 9)"; exit 2; }
psql_ -f "$AQUI/rls_auth_subselect.captura.sql" > "$TMP/depois2.txt" 2>/dev/null
diff -u "$TMP/antes.txt" "$TMP/depois2.txt" || { echo "reaplicacao mudou a foto"; exit 2; }

echo "--- provas estruturais"
psql_ -f "$AQUI/rls_auth_subselect.test.sql"

echo "--- plano: auth.uid() virou InitPlan (uma avaliacao por consulta)"
PLANO="$("$PGBIN/psql" -h "$TMP" -U postgres -d postgres -tA -c "
  SET ROLE authenticated;
  SELECT set_config('request.jwt.claim.sub','22222222-2222-2222-2222-222222222222',false);
  EXPLAIN (COSTS OFF) SELECT count(*) FROM public.sessoes;")"
echo "$PLANO" | grep -qi "InitPlan" || { echo "plano sem InitPlan: $PLANO"; exit 2; }

echo "--- rollback: desembrulha e a foto continua a mesma"
psql_ -f "$RAIZ/supabase/rollbacks/20261220100000_revert_rls_auth_uid_em_subselect.sql"
psql_ -f "$AQUI/rls_auth_subselect.captura.sql" > "$TMP/rollback.txt" 2>/dev/null
diff -u "$TMP/antes.txt" "$TMP/rollback.txt" || { echo "rollback mudou a foto"; exit 2; }
N_SOLTAS="$(psql_ -tAc "SELECT count(*) FROM pg_policies WHERE schemaname='public' AND (coalesce(qual,'')||' '||coalesce(with_check,'')) ~ 'SELECT auth\.(uid|email)\(\) AS'")"
[ "$N_SOLTAS" = "0" ] || { echo "rollback deixou $N_SOLTAS policies embrulhadas"; exit 2; }

echo "--- reaplicando depois do rollback"
psql_ -f "$MIG" 2>&1 | grep -E "embrulhado nesta rodada" || true
psql_ -f "$AQUI/rls_auth_subselect.captura.sql" > "$TMP/depois3.txt" 2>/dev/null
diff -u "$TMP/antes.txt" "$TMP/depois3.txt" || { echo "reaplicacao pos-rollback mudou a foto"; exit 2; }

echo "rls auth em subselect: SQL OK"
