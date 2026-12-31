#!/usr/bin/env bash
# Prova a migration 20270111160000 (webauthn_challenges acessivel so pelo servidor) em Postgres
# DESCARTAVEL (cluster temporario, apagado ao fim). Nunca fala com o Supabase de verdade.
#   bash supabase/tests/sql/webauthn_challenges_somente_servidor.sh
# Exige os binarios do Postgres (initdb, pg_ctl, psql): /usr/lib/postgresql/<versao>/bin ou PGBIN.
set -euo pipefail
AQUI="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
RAIZ="$(cd "$AQUI/../../.." && pwd)"
MIG="$RAIZ/supabase/migrations/20270111160000_webauthn_challenges_somente_servidor.sql"
ROLLBACK="$RAIZ/supabase/rollbacks/20270111160000_revert_webauthn_challenges_somente_servidor.sql"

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

# O cliente logado grava, le e apaga um desafio proprio.
cliente_escreve() {
  psql_ -tA <<'SQL'
BEGIN;
SELECT set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true) \g /dev/null
SET LOCAL ROLE authenticated;
INSERT INTO public.webauthn_challenges (user_id, challenge, type, expires_at)
  VALUES (auth.uid(), 'x', 'registration', now() + interval '5 minutes');
SELECT count(*) FROM public.webauthn_challenges;
DELETE FROM public.webauthn_challenges;
ROLLBACK;
SQL
}

psql_ -f "$AQUI/webauthn_challenges_somente_servidor.stub.sql"

echo "--- antes: o cliente escreve e le (se nao, o stub nao reproduz producao)"
[ "$(cliente_escreve)" = "1" ] || { echo "stub nao reproduz o estado de producao"; exit 2; }

psql_ -f "$MIG"
echo "--- reaplicando a migration (idempotencia)"
psql_ -f "$MIG"

echo "--- depois: cliente barrado, service_role e limpeza continuam"
psql_ -f "$AQUI/webauthn_challenges_somente_servidor.test.sql" >/dev/null

echo "--- negativo: devolvendo um grant ao cliente, a prova reprova"
psql_ -c "GRANT SELECT ON public.webauthn_challenges TO authenticated;"
if psql_ -f "$AQUI/webauthn_challenges_somente_servidor.test.sql" >/dev/null 2>&1; then
  echo "FALHOU: a suite passou com o cliente lendo a tabela -- prova vazia"
  exit 2
fi

echo "--- rollback devolve o estado anterior"
psql_ -f "$ROLLBACK"
[ "$(cliente_escreve)" = "1" ] || { echo "rollback nao devolveu o acesso"; exit 2; }

echo "--- reaplicando depois do rollback"
psql_ -f "$MIG"
psql_ -f "$AQUI/webauthn_challenges_somente_servidor.test.sql" >/dev/null

echo "webauthn_challenges somente servidor: SQL OK"
