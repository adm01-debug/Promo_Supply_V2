-- ============================================================================
-- `public.catalogo_produtos_resumo(uuid)` passa a dizer a IDADE DO ESPELHO do
-- Promo Gifts V4, alem dos quatro numeros que ja devolvia.
--
-- MOTIVO
-- O catalogo de compras e uma copia local do PIM (decisao do dono, 06/12/2026 —
-- AGENTS.md, secao "Catalogo e fornecedores"), mantida pelo cron
-- `sincronizar-produtos-gifts`, que roda UMA VEZ POR DIA as 06:00 UTC
-- (20261206310000_produtos_sync_gifts_cron.sql:114-116). Cada linha copiada
-- guarda `produtos.gifts_sincronizado_em`
-- (20261206300000_produtos_espelho_gifts.sql:26) e `produtos.origem`
-- ('gifts' ou 'manual', mesma migration:36).
--
-- Nenhuma tela lia essas duas colunas: `grep -rn "gifts_sincronizado_em" src/`
-- so achava o `types.ts` gerado. Resultado: se o cron parasse — e ele e
-- justamente um dos que NAO gravavam batimento ate a PR #1278 —, o comprador
-- continuava cotando sobre custo velho sem nenhum aviso na tela. A falha do
-- espelho era silenciosa.
--
-- O QUE MUDA
-- Tres colunas novas no retorno:
--   do_gifts              quantos produtos vieram do PIM (origem = 'gifts')
--   espelho_mais_recente  a sincronizacao mais nova (idade do espelho)
--   espelho_mais_antigo   a mais velha (produto que ficou para tras)
-- Tudo sobre TODAS as linhas visiveis pela RLS, porque a tela pagina no
-- servidor e a pagina nao serve para contar.
--
-- SEGURANCA
-- Continua SECURITY INVOKER (o padrao), entao a RLS `tenant_isolation_produtos`
-- vale igual. EXECUTE nao vai para `anon` (lint `rpc_anon_executable`), e
-- `ALTER DEFAULT PRIVILEGES` deste projeto concede EXECUTE a anon/authenticated
-- em funcao nova — por isso o REVOKE explicito abaixo.
--
-- O tipo de retorno muda, e `CREATE OR REPLACE` nao troca coluna de RETURNS
-- TABLE: por isso o DROP antes. Migration roda em transacao unica, entao nao ha
-- janela com a funcao ausente. Idempotente: `DROP ... IF EXISTS` + `CREATE OR
-- REPLACE` + bloco DO que reprova o apply se algo faltar.
--
-- AUTORIZACAO DO DONO (citada na integra, pedido de 17/12/2026):
--   "Você está autorizado por mim o dono do negócio a criar e implementar todos
--    as melhorias e correções em qualquer local do projeto (Schemas, tabelas,
--    colunas, PKs, FKs, índices e constraints. Views e materialized views,
--    incluindo suas dependências. Funções, argumentos, permissões e SECURITY
--    DEFINER. Triggers e as funções acionadas por eles. Dependências entre
--    objetos, por exemplo função → tabela ou view → tabela. RLS: estado
--    habilitado, políticas, operações, roles e grants e demais funcionalidades
--    e funções que descobrir)"
-- Atencao, dono: esta migration altera uma FUNCAO em producao. Nenhuma tabela,
-- coluna, policy ou dado muda.
-- ============================================================================

DROP FUNCTION IF EXISTS public.catalogo_produtos_resumo(uuid);

CREATE OR REPLACE FUNCTION public.catalogo_produtos_resumo(p_organization_id uuid)
RETURNS TABLE (
  total                 bigint,
  ativos                bigint,
  com_referencia        bigint,
  preco_medio           numeric,
  do_gifts              bigint,
  espelho_mais_recente  timestamptz,
  espelho_mais_antigo   timestamptz
)
LANGUAGE sql
STABLE
SET search_path TO 'public', 'pg_catalog', 'pg_temp'
AS $$
  SELECT
    count(*)                                                         AS total,
    count(*) FILTER (WHERE p.ativo)                                  AS ativos,
    count(*) FILTER (WHERE coalesce(p.preco_referencia, 0) > 0)      AS com_referencia,
    avg(p.preco_medio) FILTER (WHERE coalesce(p.preco_medio, 0) > 0) AS preco_medio,
    count(*) FILTER (WHERE p.origem = 'gifts')                       AS do_gifts,
    max(p.gifts_sincronizado_em) FILTER (WHERE p.origem = 'gifts')   AS espelho_mais_recente,
    min(p.gifts_sincronizado_em) FILTER (WHERE p.origem = 'gifts')   AS espelho_mais_antigo
  FROM public.produtos p
  WHERE p.organization_id = p_organization_id;
$$;

COMMENT ON FUNCTION public.catalogo_produtos_resumo(uuid) IS
  'Totais do catalogo de produtos (total, ativos, com preco de referencia, preco medio) e a idade do espelho do Promo Gifts V4 (quantos vieram do PIM, sincronizacao mais nova e mais antiga), sobre todas as linhas visiveis pela RLS. Existe porque a tela pagina no servidor e a pagina nao serve para contar; o PostgREST corta em max_rows = 1000.';

REVOKE ALL ON FUNCTION public.catalogo_produtos_resumo(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.catalogo_produtos_resumo(uuid) FROM anon;
GRANT EXECUTE ON FUNCTION public.catalogo_produtos_resumo(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.catalogo_produtos_resumo(uuid) TO service_role;

DO $prova$
DECLARE
  v_oid oid;
  v_colunas text;
BEGIN
  SELECT p.oid INTO v_oid
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
   WHERE n.nspname = 'public'
     AND p.proname = 'catalogo_produtos_resumo'
     AND pg_get_function_identity_arguments(p.oid) = 'p_organization_id uuid';

  IF v_oid IS NULL THEN
    RAISE EXCEPTION 'catalogo_produtos_resumo(uuid) nao foi criada.';
  END IF;

  SELECT pg_get_function_result(v_oid) INTO v_colunas;
  IF v_colunas NOT LIKE '%do_gifts%'
     OR v_colunas NOT LIKE '%espelho_mais_recente%'
     OR v_colunas NOT LIKE '%espelho_mais_antigo%' THEN
    RAISE EXCEPTION 'catalogo_produtos_resumo nao devolve as colunas do espelho: %', v_colunas;
  END IF;

  IF v_colunas NOT LIKE '%total%' OR v_colunas NOT LIKE '%preco_medio%' THEN
    RAISE EXCEPTION 'catalogo_produtos_resumo perdeu os numeros antigos: %', v_colunas;
  END IF;

  IF (SELECT prosecdef FROM pg_proc WHERE oid = v_oid) THEN
    RAISE EXCEPTION 'catalogo_produtos_resumo virou SECURITY DEFINER: a RLS deixaria de valer e o baseline cobraria entrada.';
  END IF;

  IF NOT has_function_privilege('authenticated', v_oid, 'EXECUTE') THEN
    RAISE EXCEPTION 'authenticated nao pode executar catalogo_produtos_resumo: a tela ficaria sem os numeros.';
  END IF;

  IF to_regrole('anon') IS NOT NULL AND has_function_privilege('anon', v_oid, 'EXECUTE') THEN
    RAISE EXCEPTION 'anon pode executar catalogo_produtos_resumo (lint rpc_anon_executable).';
  END IF;

  IF to_regclass('public.idx_produtos_org_nome') IS NULL THEN
    RAISE EXCEPTION 'Indice idx_produtos_org_nome sumiu: a paginacao do catalogo perde o ORDER BY.';
  END IF;

  RAISE NOTICE 'OK: catalogo_produtos_resumo(uuid) devolve a idade do espelho do Gifts, segue INVOKER e sem anon.';
END
$prova$;
