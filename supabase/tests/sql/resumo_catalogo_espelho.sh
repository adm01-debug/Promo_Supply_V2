#!/usr/bin/env bash
# Prova a migration 20261220160000 (resumo do catalogo passa a dizer a idade do
# espelho do Promo Gifts V4) em Postgres DESCARTAVEL. Nunca fala com o Supabase.
#   bash supabase/tests/sql/resumo_catalogo_espelho.sh
set -euo pipefail
AQUI="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
RAIZ="$(cd "$AQUI/../../.." && pwd)"
ANTERIOR="$RAIZ/supabase/migrations/20261220130000_resumo_do_catalogo_de_produtos.sql"
MIG="$RAIZ/supabase/migrations/20261220160000_resumo_do_catalogo_com_espelho_gifts.sql"
ROLLBACK="$RAIZ/supabase/rollbacks/20261220160000_revert_resumo_do_catalogo_com_espelho_gifts.sql"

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
psql_ -f "$AQUI/resumo_catalogo_espelho.stub.sql"

# -------------------------------------------------------------------------
# ANTES: a funcao em producao hoje (a da 20261220130000) nao diz nada sobre o
# espelho. Se ja dissesse, esta migration nao teria o que provar.
# -------------------------------------------------------------------------
psql_ -f "$ANTERIOR" >/dev/null
echo "--- antes: o resumo nao fala do espelho do Gifts"
antes=$(psql_ -tAc "
  SELECT pg_get_function_result(p.oid) FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
   WHERE n.nspname='public' AND p.proname='catalogo_produtos_resumo';")
case "$antes" in
  *gifts*) echo "stub nao reproduz producao: a funcao antiga ja fala de gifts ($antes)"; exit 2;;
esac

psql_ -f "$MIG"

echo "--- reaplicando (idempotencia)"
psql_ -f "$MIG"

psql_ -f "$AQUI/resumo_catalogo_espelho.test.sql"

# -------------------------------------------------------------------------
# NEGATIVO 1: sem o FILTER (WHERE origem = 'gifts') no min(), o produto manual
# (gifts_sincronizado_em NULL) nao aparece no minimo — min() ignora NULL —, mas
# o do_gifts sem FILTER conta o manual junto e a tela diria que ha 4 produtos
# espelhados quando ha 3.
# -------------------------------------------------------------------------
echo "--- negativo: contagem sem FILTER conta o produto manual como espelhado"
psql_ -c "
  CREATE OR REPLACE FUNCTION public.catalogo_produtos_resumo(p_organization_id uuid)
  RETURNS TABLE (total bigint, ativos bigint, com_referencia bigint, preco_medio numeric,
                 do_gifts bigint, espelho_mais_recente timestamptz, espelho_mais_antigo timestamptz)
  LANGUAGE sql STABLE SET search_path TO 'public','pg_catalog','pg_temp' AS \$f\$
    SELECT count(*), count(*) FILTER (WHERE p.ativo),
           count(*) FILTER (WHERE coalesce(p.preco_referencia,0) > 0),
           avg(p.preco_medio) FILTER (WHERE coalesce(p.preco_medio,0) > 0),
           count(*), max(p.gifts_sincronizado_em), min(p.gifts_sincronizado_em)
      FROM public.produtos p WHERE p.organization_id = p_organization_id;
  \$f\$;" >/dev/null
errado=$(psql_ -tAc "
  SELECT set_config('teste.uid','cccccccc-cccc-cccc-cccc-cccccccccccc',false);
  SELECT do_gifts FROM public.catalogo_produtos_resumo('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa');" | tail -1)
[ "$errado" = "4" ] || { echo "FALHOU: o negativo esperava do_gifts=4 (errado), veio $errado"; exit 2; }
psql_ -f "$MIG" >/dev/null
psql_ -f "$AQUI/resumo_catalogo_espelho.test.sql" >/dev/null

# -------------------------------------------------------------------------
# NEGATIVO 2: SECURITY DEFINER faria a funcao furar a RLS de empresa e entregar
# o espelho da empresa alheia. Provamos que o INVOKER e o que segura.
# -------------------------------------------------------------------------
echo "--- negativo: SECURITY DEFINER entrega o espelho da empresa alheia"
psql_ -c "ALTER FUNCTION public.catalogo_produtos_resumo(uuid) SECURITY DEFINER;" >/dev/null
vazou=$(psql_ -tAc "
  SELECT set_config('teste.uid','cccccccc-cccc-cccc-cccc-cccccccccccc',false);
  SET ROLE authenticated;
  SELECT total FROM public.catalogo_produtos_resumo('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb');" | tail -1)
[ "$vazou" = "1" ] || { echo "FALHOU: o negativo de SECURITY DEFINER nao vazou (total=$vazou)"; exit 2; }
psql_ -f "$MIG" >/dev/null
psql_ -f "$AQUI/resumo_catalogo_espelho.test.sql" >/dev/null

# -------------------------------------------------------------------------
# Rollback: volta a assinatura de quatro colunas e reaplica.
# -------------------------------------------------------------------------
echo "--- rollback"
psql_ -f "$ROLLBACK"
depois=$(psql_ -tAc "
  SELECT pg_get_function_result(p.oid) FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
   WHERE n.nspname='public' AND p.proname='catalogo_produtos_resumo';")
case "$depois" in
  *gifts*) echo "FALHOU: depois do rollback a funcao ainda fala de gifts ($depois)"; exit 2;;
esac
[ -n "$depois" ] || { echo "FALHOU: o rollback deixou a funcao sem existir"; exit 2; }

echo "--- reaplicando depois do rollback"
psql_ -f "$MIG" >/dev/null
psql_ -f "$AQUI/resumo_catalogo_espelho.test.sql" >/dev/null

echo "resumo do catalogo com espelho do gifts: SQL OK"
