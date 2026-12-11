-- ------------------- Espelho do Gifts: inativacao usa o catalogo inteiro -------------------
--
-- `aplicar_espelho_gifts_produtos` inativava todo produto de origem gifts fora
-- do lote recebido. Como o catalogo chega em lotes de 100, a inativacao do
-- ultimo lote derrubou 8000 dos 8094 produtos (`ativo=false`), embora todos
-- tivessem sido gravados na mesma rodada.
--
-- Agora o conjunto de referencia do ultimo lote e o catalogo inteiro da rodada
-- (`p_ids_catalogo`). Sem ele, o comportamento antigo (lote atual) permanece.
-- ==================================================================
-- ------------------- Espelho do Gifts: tenant_id obrigatorio -------------------
--
-- `produtos.tenant_id` e NOT NULL e perdeu o default na etapa 143, mas
-- `aplicar_espelho_gifts_produtos` (20261206300000) nao mandava a coluna: toda
-- escrita do espelho falhava com
--   null value in column "tenant_id" of relation "produtos"
-- e o catalogo do Gifts nunca chegava ao Supply, embora o cron estivesse ativo.
--
-- A rotina roda como service role, sem JWT, entao o tenant vem da empresa dona
-- do espelho (`tenants.organization_id`). Empresa sem tenant vinculado falha
-- fechado em vez de gravar linha sem dono.
-- ==================================================================

CREATE OR REPLACE FUNCTION public.aplicar_espelho_gifts_produtos(
  p_organization_id uuid,
  p_lote jsonb,
  p_tecnicas jsonb DEFAULT '[]'::jsonb,
  p_inativar_ausentes boolean DEFAULT false,
  p_ids_catalogo jsonb DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_item jsonb;
  v_tenant_id uuid;
  v_gifts_ref uuid[];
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

  -- `produtos.tenant_id` e NOT NULL sem default (etapa 143). A rotina roda como
  -- service role, sem JWT, entao o tenant vem da empresa dona do espelho.
  SELECT t.id INTO v_tenant_id
    FROM public.tenants t
   WHERE t.organization_id = p_organization_id
   ORDER BY t.created_at
   LIMIT 1;

  IF v_tenant_id IS NULL THEN
    RAISE EXCEPTION 'empresa % nao tem tenant vinculado', p_organization_id;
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
      organization_id, tenant_id, codigo, nome, descricao, unidade, codigo_ncm,
      imagem_url, tags, ativo, gifts_product_id, origem, gifts_sincronizado_em
    )
    VALUES (
      p_organization_id,
      v_tenant_id,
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

  -- Inativacao: so no ultimo lote, e so produto de origem gifts. O conjunto de
  -- referencia e o catalogo inteiro da rodada (`p_ids_catalogo`); sem ele, o lote
  -- atual. Comparar apenas o lote derrubava tudo o que foi gravado nos lotes
  -- anteriores.
  IF p_inativar_ausentes AND array_length(v_ids_presentes, 1) IS NOT NULL THEN
    IF jsonb_typeof(p_ids_catalogo) = 'array' AND jsonb_array_length(p_ids_catalogo) > 0 THEN
      SELECT array_agg(x::uuid) INTO v_gifts_ref
        FROM jsonb_array_elements_text(p_ids_catalogo) AS x;
    END IF;

    IF v_gifts_ref IS NOT NULL THEN
      UPDATE public.produtos
         SET ativo = false, updated_at = now()
       WHERE organization_id = p_organization_id
         AND origem = 'gifts'
         AND (gifts_product_id IS NULL OR NOT (gifts_product_id = ANY(v_gifts_ref)))
         AND ativo IS DISTINCT FROM false;
    ELSE
      UPDATE public.produtos
         SET ativo = false, updated_at = now()
       WHERE organization_id = p_organization_id
         AND origem = 'gifts'
         AND NOT (id = ANY(v_ids_presentes))
         AND ativo IS DISTINCT FROM false;
    END IF;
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

-- Remove a assinatura de 4 argumentos: sem isso a versao antiga (que inativava
-- pelo lote) continuaria existindo como overload.
DROP FUNCTION IF EXISTS public.aplicar_espelho_gifts_produtos(uuid, jsonb, jsonb, boolean);

COMMENT ON FUNCTION public.aplicar_espelho_gifts_produtos(uuid, jsonb, jsonb, boolean, jsonb) IS
  E'Aplica o lote do catalogo do Promo Gifts V4 em produtos + produto_personalizacoes.\n'
  'p_ids_catalogo: todos os gifts_product_id da rodada, usado so na inativacao do ultimo lote.';

REVOKE ALL ON FUNCTION public.aplicar_espelho_gifts_produtos(uuid, jsonb, jsonb, boolean, jsonb)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.aplicar_espelho_gifts_produtos(uuid, jsonb, jsonb, boolean, jsonb)
  TO service_role;
