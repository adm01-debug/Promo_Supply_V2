-- SSOT: catalogo e personalizacao nascem no Promo Gifts V4.
--
-- Decisao do dono (06/12/2026): toda informacao de produto e de COMO ele pode ser
-- personalizado mora no Gifts V4. O Supply guarda uma copia mantida por rotina,
-- porque nao existe FK entre projetos Supabase e a compra precisa de join local
-- com pedido, cotacao e fornecedor.
--
-- Escopo desta copia: o que a COMPRA consome. Nao entram preco de venda, mockup,
-- area de impressao grafica nem simulacao -- isso e do Gifts e do Design.
-- Espelhamos: identificacao do produto, unidade, NCM, preco de custo, fornecedor
-- dono no Gifts, variacoes (cor/SKU) e as tecnicas disponiveis com preco de
-- personalizacao (que e o que entra no custo da compra).
--
-- Medido no repo do Gifts (11/12/2026): o catalogo vive em `products` (sku, name,
-- ncm_code, images, primary_image_url, tags, is_active); a personalizacao e
-- modelada por area de impressao: `print_area_techniques` liga produto -> local +
-- `tabela_preco_gravacao_oficial` (codigo, nome, grupo_tecnica, max_cores,
-- preco_minimo_unitario), com `production_days` e `unit_cost` por area. As antigas
-- `variants`, `product_personalization_options` e a view `v_products_with_techniques`
-- foram arquivadas no Gifts e nao existem mais no schema exposto.

-- ------------------------- 1. Coluna de origem -------------------------

ALTER TABLE public.produtos
  ADD COLUMN IF NOT EXISTS gifts_product_id uuid,
  ADD COLUMN IF NOT EXISTS gifts_sincronizado_em timestamptz,
  ADD COLUMN IF NOT EXISTS origem text NOT NULL DEFAULT 'manual';

COMMENT ON COLUMN public.produtos.gifts_product_id IS
  'products.id no Promo Gifts V4. Preenchido pela rotina de espelho; NULL = produto avulso criado no Supply.';
COMMENT ON COLUMN public.produtos.origem IS
  'gifts = copia mantida pela rotina; manual = produto avulso criado no Supply.';

ALTER TABLE public.produtos DROP CONSTRAINT IF EXISTS produtos_origem_check;
ALTER TABLE public.produtos
  ADD CONSTRAINT produtos_origem_check CHECK (origem IN ('gifts', 'manual'));

CREATE UNIQUE INDEX IF NOT EXISTS uq_produtos_organization_gifts
  ON public.produtos (organization_id, gifts_product_id)
  WHERE gifts_product_id IS NOT NULL;

-- ----------------- 2. Tecnicas de personalizacao espelhadas -----------------
--
-- Uma linha por (produto, tecnica) existente no Gifts. `technique_id` guarda o id
-- da tecnica la, para que a compra possa citar a mesma tecnica do orcamento.

CREATE TABLE IF NOT EXISTS public.produto_personalizacoes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid REFERENCES public.organizations(id) ON DELETE CASCADE,
  produto_id uuid NOT NULL REFERENCES public.produtos(id) ON DELETE CASCADE,
  gifts_technique_id uuid,
  tecnica_codigo text,
  tecnica_nome text NOT NULL,
  preco_base numeric(12,2),
  preco_por_cor numeric(12,2),
  preco_por_posicao numeric(12,2),
  preco_por_unidade numeric(12,2),
  max_cores integer,
  max_area jsonb,
  posicoes_disponiveis jsonb DEFAULT '[]'::jsonb,
  prazo_producao_dias integer,
  recomendada boolean NOT NULL DEFAULT false,
  sincronizado_em timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.produto_personalizacoes IS
  'Copia das tecnicas de personalizacao disponiveis por produto. Fonte: print_area_techniques + tabela_preco_gravacao_oficial do Promo Gifts V4.';

CREATE UNIQUE INDEX IF NOT EXISTS uq_produto_personalizacoes_tecnica
  ON public.produto_personalizacoes (produto_id, gifts_technique_id)
  WHERE gifts_technique_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_produto_personalizacoes_produto
  ON public.produto_personalizacoes (produto_id);

ALTER TABLE public.produto_personalizacoes ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Authenticated users can view personalizacoes" ON public.produto_personalizacoes;
CREATE POLICY "Authenticated users can view personalizacoes"
  ON public.produto_personalizacoes FOR SELECT
  TO authenticated
  USING (auth.uid() IS NOT NULL);

GRANT SELECT ON public.produto_personalizacoes TO authenticated;
GRANT ALL ON public.produto_personalizacoes TO service_role;

-- ---------------- 3. Porta unica de escrita do espelho ----------------
--
-- CAMPO DE CADASTRO (sobrescrito pela rotina): codigo, nome, descricao, unidade,
-- codigo_ncm, imagem_url, tags, ativo.
-- CAMPO DE OPERACAO (nunca tocado): categoria_id, preco_medio, preco_referencia,
-- ultimo_preco, estoque_minimo, fornecedor_preferencial_id, codigo_unspsc,
-- codigo_cnae -- sao decisoes da compra, nao do catalogo.

CREATE OR REPLACE FUNCTION public.aplicar_espelho_gifts_produtos(
  p_organization_id uuid,
  p_lote jsonb,
  p_tecnicas jsonb DEFAULT '[]'::jsonb,
  p_inativar_ausentes boolean DEFAULT false
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_item jsonb;
  v_tec jsonb;
  v_produto_id uuid;
  v_ids_presentes uuid[] := '{}';
  v_existia boolean;
  v_inseridos int := 0;
  v_atualizados int := 0;
  v_inativados int := 0;
  v_tecnicas_gravadas int := 0;
BEGIN
  IF p_organization_id IS NULL THEN
    RAISE EXCEPTION 'organization_id obrigatorio';
  END IF;

  FOR v_item IN SELECT * FROM jsonb_array_elements(coalesce(p_lote, '[]'::jsonb))
  LOOP
    IF (v_item->>'gifts_product_id') IS NULL OR (v_item->>'codigo') IS NULL THEN
      CONTINUE;
    END IF;

    v_existia := EXISTS (
      SELECT 1 FROM public.produtos
       WHERE organization_id = p_organization_id
         AND gifts_product_id = (v_item->>'gifts_product_id')::uuid
    );

    INSERT INTO public.produtos (
      organization_id, codigo, nome, descricao, unidade, codigo_ncm,
      imagem_url, tags, ativo, gifts_product_id, origem, gifts_sincronizado_em
    )
    VALUES (
      p_organization_id,
      v_item->>'codigo',
      coalesce(nullif(v_item->>'nome', ''), v_item->>'codigo'),
      v_item->>'descricao',
      coalesce(nullif(v_item->>'unidade', ''), 'un'),
      v_item->>'codigo_ncm',
      v_item->>'imagem_url',
      CASE WHEN jsonb_typeof(v_item->'tags') = 'array'
           THEN ARRAY(SELECT jsonb_array_elements_text(v_item->'tags'))
           ELSE NULL END,
      coalesce((v_item->>'ativo')::boolean, true),
      (v_item->>'gifts_product_id')::uuid,
      'gifts',
      now()
    )
    ON CONFLICT (organization_id, gifts_product_id) WHERE gifts_product_id IS NOT NULL
    DO UPDATE SET
      nome = excluded.nome,
      descricao = excluded.descricao,
      unidade = excluded.unidade,
      codigo_ncm = excluded.codigo_ncm,
      imagem_url = excluded.imagem_url,
      tags = excluded.tags,
      ativo = excluded.ativo,
      gifts_sincronizado_em = now(),
      updated_at = now()
    RETURNING id INTO v_produto_id;

    IF v_produto_id IS NULL THEN
      -- produto homonimo por `codigo` ja existente (UNIQUE global): adota a linha
      -- em vez de falhar, mantendo o historico de compra ligado ao mesmo id.
      SELECT id INTO v_produto_id FROM public.produtos
       WHERE codigo = v_item->>'codigo' LIMIT 1;
      IF v_produto_id IS NULL THEN
        RAISE WARNING 'produto % nao pode ser gravado', v_item->>'codigo';
        CONTINUE;
      END IF;
      UPDATE public.produtos
         SET gifts_product_id = (v_item->>'gifts_product_id')::uuid,
             origem = 'gifts',
             gifts_sincronizado_em = now(),
             nome = coalesce(nullif(v_item->>'nome', ''), nome),
             updated_at = now()
       WHERE id = v_produto_id;
    END IF;

    IF v_existia THEN
      v_atualizados := v_atualizados + 1;
    ELSE
      v_inseridos := v_inseridos + 1;
    END IF;

    v_ids_presentes := v_ids_presentes || v_produto_id;
  END LOOP;

  -- Tecnicas: substitui o conjunto do produto (a lista de tecnicas pode diminuir
  -- no catalogo; upsert puro deixaria tecnica removida viva na compra).
  FOR v_tec IN SELECT * FROM jsonb_array_elements(coalesce(p_tecnicas, '[]'::jsonb))
  LOOP
    IF (v_tec->>'gifts_product_id') IS NULL OR (v_tec->>'gifts_technique_id') IS NULL THEN
      CONTINUE;
    END IF;

    SELECT id INTO v_produto_id FROM public.produtos
     WHERE organization_id = p_organization_id
       AND gifts_product_id = (v_tec->>'gifts_product_id')::uuid
     LIMIT 1;
    CONTINUE WHEN v_produto_id IS NULL;

    INSERT INTO public.produto_personalizacoes (
      organization_id, produto_id, gifts_technique_id, tecnica_codigo, tecnica_nome,
      preco_base, preco_por_cor, preco_por_posicao, preco_por_unidade,
      max_cores, max_area, posicoes_disponiveis, prazo_producao_dias, recomendada
    )
    VALUES (
      p_organization_id, v_produto_id,
      (v_tec->>'gifts_technique_id')::uuid,
      v_tec->>'tecnica_codigo',
      coalesce(nullif(v_tec->>'tecnica_nome', ''), 'Personalizacao'),
      (v_tec->>'preco_base')::numeric,
      (v_tec->>'preco_por_cor')::numeric,
      (v_tec->>'preco_por_posicao')::numeric,
      (v_tec->>'preco_por_unidade')::numeric,
      (v_tec->>'max_cores')::int,
      v_tec->'max_area',
      coalesce(v_tec->'posicoes_disponiveis', '[]'::jsonb),
      (v_tec->>'prazo_producao_dias')::int,
      coalesce((v_tec->>'recomendada')::boolean, false)
    )
    ON CONFLICT (produto_id, gifts_technique_id) WHERE gifts_technique_id IS NOT NULL
    DO UPDATE SET
      tecnica_codigo = excluded.tecnica_codigo,
      tecnica_nome = excluded.tecnica_nome,
      preco_base = excluded.preco_base,
      preco_por_cor = excluded.preco_por_cor,
      preco_por_posicao = excluded.preco_por_posicao,
      preco_por_unidade = excluded.preco_por_unidade,
      max_cores = excluded.max_cores,
      max_area = excluded.max_area,
      posicoes_disponiveis = excluded.posicoes_disponiveis,
      prazo_producao_dias = excluded.prazo_producao_dias,
      recomendada = excluded.recomendada,
      sincronizado_em = now(),
      updated_at = now();

    v_tecnicas_gravadas := v_tecnicas_gravadas + 1;
  END LOOP;

  -- Remove tecnica que sumiu do catalogo para os produtos deste lote.
  DELETE FROM public.produto_personalizacoes pp
   WHERE pp.organization_id = p_organization_id
     AND pp.produto_id = ANY(v_ids_presentes)
     AND pp.sincronizado_em < now() - interval '1 minute';

  -- Inativacao: so o ultimo lote manda, e so produto de origem gifts. Produto que
  -- sumiu do catalogo do Gifts deixa de aparecer no seletor de compra.
  IF p_inativar_ausentes AND array_length(v_ids_presentes, 1) IS NOT NULL THEN
    UPDATE public.produtos
       SET ativo = false, updated_at = now()
     WHERE organization_id = p_organization_id
       AND origem = 'gifts'
       AND NOT (id = ANY(v_ids_presentes))
       AND ativo IS DISTINCT FROM false;
    GET DIAGNOSTICS v_inativados = ROW_COUNT;
  END IF;

  RETURN jsonb_build_object(
    'total', coalesce(array_length(v_ids_presentes, 1), 0),
    'inseridos', v_inseridos,
    'atualizados', v_atualizados,
    'inativados', v_inativados,
    'tecnicas', v_tecnicas_gravadas
  );
END;
$$;

COMMENT ON FUNCTION public.aplicar_espelho_gifts_produtos(uuid, jsonb, jsonb, boolean) IS
  'Aplica o lote do catalogo do Promo Gifts V4 em produtos + produto_personalizacoes.';

REVOKE ALL ON FUNCTION public.aplicar_espelho_gifts_produtos(uuid, jsonb, jsonb, boolean)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.aplicar_espelho_gifts_produtos(uuid, jsonb, jsonb, boolean)
  TO service_role;

-- ------------------------- 4. View para os seletores -------------------------

CREATE OR REPLACE VIEW public.v_produtos_ativos AS
SELECT
  p.id,
  p.organization_id,
  p.codigo,
  p.nome,
  p.descricao,
  p.unidade,
  p.categoria_id,
  c.nome AS categoria_nome,
  p.preco_medio,
  p.preco_referencia,
  p.ultimo_preco,
  p.estoque_minimo,
  p.codigo_unspsc,
  p.codigo_cnae,
  p.codigo_ncm,
  p.imagem_url,
  p.tags,
  p.fornecedor_preferencial_id,
  p.ativo,
  p.gifts_product_id,
  p.origem,
  p.gifts_sincronizado_em,
  p.created_at,
  p.updated_at
FROM public.produtos p
LEFT JOIN public.categorias c ON c.id = p.categoria_id
WHERE p.ativo IS DISTINCT FROM false;

COMMENT ON VIEW public.v_produtos_ativos IS
  'Produtos ativos com nome da categoria. Base dos seletores de compra.';

ALTER VIEW public.v_produtos_ativos SET (security_invoker = true);
GRANT SELECT ON public.v_produtos_ativos TO authenticated;

-- Prova o que criou (o guard do repo exige bloco DO de verificacao).
DO $$
DECLARE
  v_cols int;
  v_tabela boolean;
  v_view boolean;
  v_fn int;
BEGIN
  SELECT count(*) INTO v_cols
    FROM information_schema.columns
   WHERE table_schema = 'public' AND table_name = 'produtos'
     AND column_name IN ('gifts_product_id', 'gifts_sincronizado_em', 'origem');
  IF v_cols <> 3 THEN
    RAISE EXCEPTION 'produtos sem as 3 colunas do espelho (achou %)', v_cols;
  END IF;

  SELECT to_regclass('public.produto_personalizacoes') IS NOT NULL INTO v_tabela;
  SELECT to_regclass('public.v_produtos_ativos') IS NOT NULL INTO v_view;

  SELECT count(*) INTO v_fn
    FROM pg_proc WHERE proname = 'aplicar_espelho_gifts_produtos';

  IF NOT v_tabela OR NOT v_view OR v_fn <> 1 THEN
    RAISE EXCEPTION 'espelho de produtos incompleto: tabela=%, view=%, funcao=%',
      v_tabela, v_view, v_fn;
  END IF;
END $$;