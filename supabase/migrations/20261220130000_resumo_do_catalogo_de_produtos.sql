-- ============================================================================
-- `public.catalogo_produtos_resumo(uuid)`: os numeros do topo da tela de
-- catalogo, calculados no banco sobre TODAS as linhas.
--
-- MOTIVO
-- `src/hooks/useProdutos.ts` lia `produtos` sem `.range()` e sem `.limit()`, e o
-- PostgREST deste projeto corta em `max_rows = 1000`
-- (docs/contexto/supabase/project-config.md). Com ~8.1k linhas em
-- `public.produtos` (stats.md, 16/12/2026), a tela recebia 1000 produtos em
-- ordem de `nome` e:
--   - `CatalogoProdutos.tsx:42` filtrava no cliente, entao a busca so achava
--     produto do primeiro milhar;
--   - `CatalogoProdutos.tsx:53` fazia `total: produtos.length` e o card exibia
--     1000 como se fosse o total do catalogo. Numero errado como fato.
--
-- Com paginacao no servidor, a pagina deixa de servir para contar. Esta funcao
-- devolve os quatro numeros de uma vez, sobre o conjunto inteiro.
--
-- SEGURANCA
-- SECURITY INVOKER de proposito (o padrao): a RLS de `produtos` e
-- `tenant_isolation_produtos` / `tenant_in_my_group(tenant_id)`, entao a funcao
-- enxerga exatamente o que o usuario enxerga -- sem SECURITY DEFINER, sem
-- entrada em `security_definer_baseline` e sem o alerta de deriva.
-- EXECUTE nao vai para `anon` (lint `rpc_anon_executable`).
--
-- Idempotente: `CREATE OR REPLACE` + `IF NOT EXISTS`. Termina com bloco DO que
-- reprova o apply se a funcao nao existir com a assinatura e os grants certos.
-- ============================================================================

CREATE OR REPLACE FUNCTION public.catalogo_produtos_resumo(p_organization_id uuid)
RETURNS TABLE (
  total           bigint,
  ativos          bigint,
  com_referencia  bigint,
  preco_medio     numeric
)
LANGUAGE sql
STABLE
SET search_path TO 'public', 'pg_catalog', 'pg_temp'
AS $$
  SELECT
    count(*)                                                        AS total,
    count(*) FILTER (WHERE p.ativo)                                 AS ativos,
    count(*) FILTER (WHERE coalesce(p.preco_referencia, 0) > 0)     AS com_referencia,
    avg(p.preco_medio) FILTER (WHERE coalesce(p.preco_medio, 0) > 0) AS preco_medio
  FROM public.produtos p
  WHERE p.organization_id = p_organization_id;
$$;

COMMENT ON FUNCTION public.catalogo_produtos_resumo(uuid) IS
  'Totais do catalogo de produtos (total, ativos, com preco de referencia, preco medio) sobre todas as linhas visiveis pela RLS. Existe porque a tela pagina no servidor e a pagina nao serve para contar; o PostgREST corta em max_rows = 1000.';

REVOKE ALL ON FUNCTION public.catalogo_produtos_resumo(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.catalogo_produtos_resumo(uuid) FROM anon;
GRANT EXECUTE ON FUNCTION public.catalogo_produtos_resumo(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.catalogo_produtos_resumo(uuid) TO service_role;

-- Paginacao ordena sempre por `nome` dentro de uma organizacao: este indice
-- serve o ORDER BY e o recorte por organizacao de toda pagina.
--
-- SEM INDICE DE BUSCA, DE PROPOSITO: a busca por substring (`ilike %termo%`)
-- pediria GIN com `gin_trgm_ops`, e `pg_trgm` NAO esta instalada neste projeto
-- (docs/contexto/supabase/extensions.md lista 8 extensoes: btree_gist, pg_cron,
-- pg_net, pg_stat_statements, pgcrypto, plpgsql, supabase_vault, uuid-ossp).
-- Instalar extensao em producao e decisao de infra do dono, nao desta correcao.
-- Com ~8.1k linhas (13.3 MB) ja recortadas por `organization_id`, o seq scan da
-- busca e aceitavel. Se o catalogo crescer, o proximo passo e `pg_trgm` + GIN.
CREATE INDEX IF NOT EXISTS idx_produtos_org_nome
  ON public.produtos (organization_id, nome);

DO $prova$
DECLARE
  v_oid oid;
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
    RAISE EXCEPTION 'Indice idx_produtos_org_nome nao foi criado.';
  END IF;

  RAISE NOTICE 'OK: catalogo_produtos_resumo(uuid) criada como INVOKER, sem anon, com o indice de paginacao.';
END
$prova$;
