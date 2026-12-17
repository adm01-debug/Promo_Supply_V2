#!/usr/bin/env bash
# Prova a migration 20261220180000 (EXECUTE de public.fx_convert volta ao front
# logado) em Postgres DESCARTAVEL. Nunca fala com o Supabase.
#   bash supabase/tests/sql/fx_convert_execute.sh
set -euo pipefail
AQUI="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
RAIZ="$(cd "$AQUI/../../.." && pwd)"
MIG="$RAIZ/supabase/migrations/20261220180000_fx_convert_volta_ao_front.sql"
ROLLBACK="$RAIZ/supabase/rollbacks/20261220180000_revert_fx_convert_volta_ao_front.sql"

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

psql_ -c "CREATE EXTENSION IF NOT EXISTS pgcrypto;" >/dev/null
psql_ -f "$AQUI/fx_convert_execute.stub.sql" >/dev/null

# -------------------------------------------------------------------------
# ANTES: e isto que a tela /admin/cambio encontra em producao hoje — o botao
# "Converter" chama a RPC como `authenticated` e leva 42501. Se o stub nao
# reproduzir a recusa, a migration nao tem o que consertar.
# -------------------------------------------------------------------------
echo "--- antes: authenticated nao executa fx_convert"
antes=$(psql_ -tAc "SELECT has_function_privilege('authenticated','public.fx_convert(numeric,character,character,date)','EXECUTE');")
[ "$antes" = "f" ] || { echo "stub nao reproduz producao: authenticated ja executava ($antes)"; exit 2; }
recusa=$("$PGBIN/psql" -h "$TMP" -U postgres -d postgres -tAc "SET ROLE authenticated; SELECT public.fx_convert(100,'USD','BRL',DATE '2026-12-10');" 2>&1 || true)
case "$recusa" in
  *permission\ denied*) : ;;
  *) echo "FALHOU: esperava 'permission denied' antes da migration, veio: $recusa"; exit 2;;
esac

psql_ -f "$MIG" >/dev/null

echo "--- reaplicando (idempotencia)"
psql_ -f "$MIG" >/dev/null

psql_ -f "$AQUI/fx_convert_execute.test.sql"

# -------------------------------------------------------------------------
# DEPOIS: a chamada que a tela faz, na role que a tela usa, passa a responder.
# -------------------------------------------------------------------------
echo "--- a chamada da tela /admin/cambio responde como authenticated"
valor=$(psql_ -tAc "SET ROLE authenticated; SELECT public.fx_convert(100,'USD','BRL',DATE '2026-12-10');" | tail -1)
[ "$valor" = "580.00000000" ] || { echo "FALHOU: authenticated converteu para '$valor', esperado 580.00000000"; exit 2; }

# -------------------------------------------------------------------------
# NEGATIVO 1: anon (a chave publica, sem login) continua recusado. Esse era o
# motivo da 20261112171300 e nao pode ser desfeito por tabela.
# -------------------------------------------------------------------------
echo "--- negativo: anon segue recusado depois do grant"
anon=$("$PGBIN/psql" -h "$TMP" -U postgres -d postgres -tAc "SET ROLE anon; SELECT public.fx_convert(100,'USD','BRL',DATE '2026-12-10');" 2>&1 || true)
case "$anon" in
  *permission\ denied*) : ;;
  *) echo "FALHOU: anon passou a executar fx_convert: $anon"; exit 2;;
esac

# -------------------------------------------------------------------------
# NEGATIVO 2: se o grant fosse para PUBLIC em vez de authenticated, anon herdaria
# — e o buraco que a 20261112171300 fechou voltaria. Provamos o estrago.
# -------------------------------------------------------------------------
echo "--- negativo: grant em PUBLIC devolveria a funcao ao anon"
psql_ -c "GRANT EXECUTE ON FUNCTION public.fx_convert(numeric,character,character,date) TO PUBLIC;" >/dev/null
herdou=$(psql_ -tAc "SELECT has_function_privilege('anon','public.fx_convert(numeric,character,character,date)','EXECUTE');")
[ "$herdou" = "t" ] || { echo "FALHOU: o negativo de PUBLIC nao devolveu a funcao ao anon ($herdou)"; exit 2; }
psql_ -f "$MIG" >/dev/null
psql_ -f "$AQUI/fx_convert_execute.test.sql" >/dev/null

# -------------------------------------------------------------------------
# Rollback: volta ao estado da 20261112171300 e reaplica.
# -------------------------------------------------------------------------
echo "--- rollback"
psql_ -f "$ROLLBACK" >/dev/null
depois=$(psql_ -tAc "SELECT has_function_privilege('authenticated','public.fx_convert(numeric,character,character,date)','EXECUTE');")
[ "$depois" = "f" ] || { echo "FALHOU: depois do rollback authenticated ainda executa ($depois)"; exit 2; }
srv=$(psql_ -tAc "SELECT has_function_privilege('service_role','public.fx_convert(numeric,character,character,date)','EXECUTE');")
[ "$srv" = "t" ] || { echo "FALHOU: o rollback tirou o EXECUTE do service_role tambem"; exit 2; }

echo "--- reaplicando depois do rollback"
psql_ -f "$MIG" >/dev/null
psql_ -f "$AQUI/fx_convert_execute.test.sql" >/dev/null

echo "execute de fx_convert no front logado: SQL OK"
