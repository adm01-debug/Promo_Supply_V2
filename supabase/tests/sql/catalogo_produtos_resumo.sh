#!/usr/bin/env bash
# Prova a migration 20261220130000 (resumo do catalogo de produtos) em Postgres
# DESCARTAVEL (cluster temporario, apagado ao fim). Nunca fala com o Supabase.
#   bash supabase/tests/sql/catalogo_produtos_resumo.sh
# Exige os binarios do Postgres (initdb, pg_ctl, psql): /usr/lib/postgresql/<versao>/bin ou PGBIN.
set -euo pipefail
AQUI="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
RAIZ="$(cd "$AQUI/../../.." && pwd)"
MIG="$RAIZ/supabase/migrations/20261220130000_resumo_do_catalogo_de_produtos.sql"
ROLLBACK="$RAIZ/supabase/rollbacks/20261220130000_revert_resumo_do_catalogo_de_produtos.sql"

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

psql_ -f "$AQUI/catalogo_produtos_resumo.stub.sql"

echo "--- antes: a funcao nao existe (a tela so sabia contar a pagina)"
if psql_ -tAc "SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.proname='catalogo_produtos_resumo'" | grep -qx 1; then
  echo "stub ja trouxe a funcao: a prova do 'antes' nao vale"; exit 2
fi

echo "--- o stub tem mesmo mais de 1000 linhas (senao a suite nao prova nada)"
N="$(psql_ -tAc "SELECT count(*) FROM public.produtos WHERE organization_id='11111111-1111-1111-1111-111111111111'")"
[ "$N" -gt 1000 ] || { echo "stub tem so $N linhas: abaixo do corte do PostgREST, prova vazia"; exit 2; }

psql_ -f "$MIG"

echo "--- reaplicando (idempotencia: o apply acontece no merge e pode repetir)"
psql_ -f "$MIG"

echo "--- provas estruturais e numericas"
psql_ -f "$AQUI/catalogo_produtos_resumo.test.sql"

echo "--- authenticated consegue mesmo chamar (nao so tem o grant no catalogo)"
psql_ -c "SET ROLE authenticated; SELECT total FROM public.catalogo_produtos_resumo('11111111-1111-1111-1111-111111111111');" >/dev/null

echo "--- anon nao consegue chamar"
if psql_ -c "SET ROLE anon; SELECT total FROM public.catalogo_produtos_resumo('11111111-1111-1111-1111-111111111111');" >/dev/null 2>&1; then
  echo "FALHOU: anon executou a funcao"; exit 1
fi

echo "--- negativo: adulterar um numero reprova a suite"
psql_ -c "UPDATE public.produtos SET ativo = false WHERE codigo = 'COD-00001';"
if psql_ -f "$AQUI/catalogo_produtos_resumo.test.sql" >/dev/null 2>&1; then
  echo "FALHOU: a suite passou com 'ativos' errado -- prova vazia"; exit 1
fi
psql_ -c "UPDATE public.produtos SET ativo = true WHERE codigo = 'COD-00001';"
psql_ -f "$AQUI/catalogo_produtos_resumo.test.sql" >/dev/null

echo "--- negativo: virar SECURITY DEFINER reprova a suite"
psql_ -c "ALTER FUNCTION public.catalogo_produtos_resumo(uuid) SECURITY DEFINER;"
if psql_ -f "$AQUI/catalogo_produtos_resumo.test.sql" >/dev/null 2>&1; then
  echo "FALHOU: a suite passou com a funcao em SECURITY DEFINER"; exit 1
fi
psql_ -f "$MIG" >/dev/null
psql_ -f "$AQUI/catalogo_produtos_resumo.test.sql" >/dev/null

echo "--- rollback remove funcao e indice"
psql_ -f "$ROLLBACK"
if psql_ -tAc "SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.proname='catalogo_produtos_resumo'" | grep -qx 1; then
  echo "FALHOU: rollback nao removeu a funcao"; exit 1
fi
[ -z "$(psql_ -tAc "SELECT to_regclass('public.idx_produtos_org_nome')")" ] \
  || { echo "FALHOU: rollback nao removeu o indice"; exit 1; }

echo "--- reaplicando depois do rollback"
psql_ -f "$MIG"
psql_ -f "$AQUI/catalogo_produtos_resumo.test.sql" >/dev/null

echo "resumo do catalogo: SQL OK"
