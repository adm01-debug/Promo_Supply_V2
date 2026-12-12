-- Corrige os dois defeitos que impedem as rotinas de espelho de aplicar lote:
--
-- 1) aplicar_espelho_singu_fornecedores: o record `r` e tipado pela lista do
--    SELECT do FOR, que nao tinha `id` nem `inserido`. O
--    `RETURNING f.id, (xmax = 0) AS inserido INTO r.id, r.inserido` estourava
--    "record r has no field id" e a sincronizacao do Singu nunca aplicou um
--    unico fornecedor (cron 05:10 UTC, alertas HIGH em 12/12).
--
-- 2) aplicar_espelho_gifts_produtos: resolvia tenant apenas por
--    tenants.organization_id. Chamador que passa o id do tenant recebia
--    "empresa ... nao tem tenant vinculado" e o lote do dia era perdido.
--    Agora aceita organization_id ou tenant_id e normaliza para o
--    organization_id da empresa antes de gravar.

CREATE OR REPLACE FUNCTION public.aplicar_espelho_singu_fornecedores(p_organization_id uuid, p_tenant_id uuid, p_lote jsonb, p_inativar_ausentes boolean DEFAULT false)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_inseridos integer := 0;
  v_atualizados integer := 0;
  v_inativados integer := 0;
  v_ids uuid[] := '{}';
  r record;
BEGIN
  IF p_organization_id IS NULL OR p_tenant_id IS NULL THEN
    RAISE EXCEPTION 'organization_id e tenant_id sao obrigatorios'
      USING ERRCODE = '22004';
  END IF;

  IF jsonb_typeof(p_lote) <> 'array' THEN
    RAISE EXCEPTION 'p_lote precisa ser um array json'
      USING ERRCODE = '22023';
  END IF;

  FOR r IN
    SELECT
      (item->>'singu_company_id')::uuid              AS singu_company_id,
      nullif(btrim(item->>'razao_social'), '')       AS razao_social,
      nullif(btrim(item->>'nome_fantasia'), '')      AS nome_fantasia,
      public.somente_digitos(item->>'cnpj')          AS cnpj,
      nullif(btrim(item->>'email'), '')              AS email,
      nullif(btrim(item->>'telefone'), '')           AS telefone,
      nullif(btrim(item->>'endereco'), '')           AS endereco,
      nullif(btrim(item->>'cidade'), '')             AS cidade,
      nullif(btrim(item->>'estado'), '')             AS estado,
      nullif(btrim(item->>'cep'), '')                AS cep,
      nullif(btrim(item->>'website'), '')            AS website,
      nullif(btrim(item->>'segmento'), '')           AS segmento,
      -- O record r e tipado pela lista do SELECT: sem estas duas colunas o
      -- RETURNING ... INTO r.id/r.inserido falha com "record r has no field id".
      NULL::uuid AS id,
      false      AS inserido
    FROM jsonb_array_elements(p_lote) AS item
    WHERE (item->>'singu_company_id') ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
  LOOP
    -- sem razao social nao entra: a coluna e NOT NULL e o seletor ficaria vazio
    CONTINUE WHEN r.razao_social IS NULL;

    -- CNPJ invalido vira NULL em vez de derrubar o lote: o Singu tem fornecedor
    -- sem CNPJ e com digito errado, e a falta dele nao invalida o fornecedor.
    IF r.cnpj IS NOT NULL AND NOT public.is_valid_cnpj(r.cnpj) THEN
      r.cnpj := NULL;
    END IF;

    INSERT INTO public.fornecedores AS f (
      codigo, razao_social, nome_fantasia, cnpj, email, telefone, endereco,
      cidade, estado, cep, website, segmento, tipo, status,
      organization_id, tenant_id, singu_company_id, singu_sincronizado_em, origem
    )
    VALUES (
      'SIN-' || left(r.singu_company_id::text, 8),
      r.razao_social, r.nome_fantasia, r.cnpj, r.email, r.telefone, r.endereco,
      r.cidade, r.estado, r.cep, r.website, r.segmento, 'nacional', 'ativo',
      p_organization_id, p_tenant_id, r.singu_company_id, now(), 'singu'
    )
    ON CONFLICT (tenant_id, singu_company_id) WHERE singu_company_id IS NOT NULL
    DO UPDATE SET
      razao_social          = EXCLUDED.razao_social,
      nome_fantasia         = EXCLUDED.nome_fantasia,
      cnpj                  = EXCLUDED.cnpj,
      email                 = EXCLUDED.email,
      telefone              = EXCLUDED.telefone,
      endereco              = EXCLUDED.endereco,
      cidade                = EXCLUDED.cidade,
      estado                = EXCLUDED.estado,
      cep                   = EXCLUDED.cep,
      website               = EXCLUDED.website,
      segmento              = EXCLUDED.segmento,
      singu_sincronizado_em = now(),
      updated_at            = now()
    RETURNING f.id, (xmax = 0) AS inserido INTO r.id, r.inserido;

    v_ids := v_ids || r.id;
    IF r.inserido THEN
      v_inseridos := v_inseridos + 1;
    ELSE
      v_atualizados := v_atualizados + 1;
    END IF;
  END LOOP;

  IF p_inativar_ausentes AND cardinality(v_ids) > 0 THEN
    UPDATE public.fornecedores
       SET status = 'inativo', updated_at = now()
     WHERE tenant_id = p_tenant_id
       AND origem = 'singu'
       AND NOT (id = ANY (v_ids))
       AND status <> 'inativo';
    GET DIAGNOSTICS v_inativados = ROW_COUNT;
  END IF;

  RETURN jsonb_build_object(
    'inseridos', v_inseridos,
    'atualizados', v_atualizados,
    'inativados', v_inativados,
    'total', cardinality(v_ids),
    'sincronizado_em', now()
  );
END;
$function$;

CREATE OR REPLACE FUNCTION public.aplicar_espelho_gifts_produtos(p_organization_id uuid, p_lote jsonb, p_tecnicas jsonb DEFAULT '[]'::jsonb, p_inativar_ausentes boolean DEFAULT false, p_ids_catalogo jsonb DEFAULT NULL::jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_item jsonb;
  v_tenant_id uuid;
  v_org_id uuid;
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
  -- Chamador externo as vezes manda o id do tenant no lugar do organization_id;
  -- aceitar os dois evita perder o lote diario inteiro por um payload trocado.
  SELECT t.id, t.organization_id INTO v_tenant_id, v_org_id
    FROM public.tenants t
   WHERE t.organization_id = p_organization_id
      OR t.id = p_organization_id
   ORDER BY (t.organization_id = p_organization_id) DESC, t.created_at
   LIMIT 1;

  IF v_tenant_id IS NOT NULL AND v_org_id IS DISTINCT FROM p_organization_id THEN
    p_organization_id := v_org_id;
  END IF;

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
$function$;
