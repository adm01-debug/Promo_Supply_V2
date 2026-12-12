-- Espelho do Singu: a passada de inativacao nao reexecuta o upsert do lote inteiro.
--
-- `aplicar_espelho_singu_fornecedores` faz upsert linha a linha (1944 fornecedores,
-- ~15s no maior lote medido). A edge function `sincronizar-cadastros-singu` grava
-- em pedacos de 200 e, no fim, chama a mesma funcao com o lote INTEIRO so para
-- inativar quem sumiu do Singu -- e essa chamada reexecutava o upsert dos 1944 antes
-- de chegar na inativacao. Medido em 2026-12-12: a passada final estourava o
-- `statement_timeout` ("aplicar_espelho_singu_fornecedores (inativacao): canceling
-- statement due to statement timeout"), a transacao inteira era desfeita e a
-- inativacao NUNCA acontecia -- fornecedor removido do Singu seguia selecionavel.
--
-- Correcao: quando `p_inativar_ausentes` e true, a funcao apenas resolve os ids
-- que vieram no lote (join por `singu_company_id`) e roda o UPDATE. O upsert ja foi
-- feito pelos pedacos anteriores; repetir aqui so custava tempo.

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

  IF p_inativar_ausentes THEN
    -- Passada de inativacao: o lote ja foi gravado pelos pedacos anteriores, entao
    -- aqui so interessa QUEM veio. Sem upsert, sem reescrever 1944 linhas.
    SELECT coalesce(array_agg(f.id), '{}'::uuid[]) INTO v_ids
      FROM jsonb_array_elements(p_lote) AS item
      JOIN public.fornecedores f
        ON f.tenant_id = p_tenant_id
       AND f.singu_company_id = (item->>'singu_company_id')::uuid
     WHERE (item->>'singu_company_id') ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
       -- mesma regra do upsert: linha sem razao social nao entra no espelho
       AND nullif(btrim(item->>'razao_social'), '') IS NOT NULL;
  ELSE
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
      -- O Singu e dono do cadastro: fornecedor que voltou a aparecer na origem
      -- precisa voltar a ser selecionavel. Sem isto, quem foi inativado por ter
      -- sumido do Singu fica invisivel para sempre, mesmo reaparecendo la.
      status                = 'ativo',
      updated_at            = now()
    RETURNING f.id, (xmax = 0) AS inserido INTO r.id, r.inserido;

    v_ids := v_ids || r.id;
    IF r.inserido THEN
      v_inseridos := v_inseridos + 1;
    ELSE
      v_atualizados := v_atualizados + 1;
    END IF;
  END LOOP;
  END IF;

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
$function$
;
