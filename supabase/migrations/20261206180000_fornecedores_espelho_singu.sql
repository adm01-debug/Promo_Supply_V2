-- SSOT: fornecedor nao nasce no Supply.
--
-- Decisao do dono (06/12/2026): o cadastro de empresas e contatos mora no Singu V2,
-- e o Supply guarda apenas uma COPIA mantida por rotina. A copia existe por dois
-- motivos concretos: nao ha FK entre projetos Supabase diferentes, e relatorio de
-- compra precisa de join local com pedido/cotacao/SLA.
--
-- O que esta migration entrega:
--   1. `singu_company_id` em `fornecedores` -- chave que amarra a copia a origem,
--      com UNIQUE por tenant para a rotina poder fazer upsert.
--   2. Funcao `aplicar_espelho_singu_fornecedores` -- a unica porta de escrita vinda
--      da rotina. Ela sobrescreve os campos de CADASTRO e ignora os de OPERACAO,
--      que e o que impede a sincronizacao de apagar o que a compra configurou.
--   3. Trigger que recusa criacao manual de fornecedor COM CNPJ (esse vem do Singu).
--   4. Inativacao das 10 linhas ficticias hoje em producao, preservando historico.
--   5. View `v_fornecedores_ativos` para os seletores.
--
-- Medido em producao (06/12/2026): `fornecedores` tem 10 linhas e nenhuma das 754
-- empresas com is_supplier no Singu bate por CNPJ. Os CNPJs sao sequencias obvias
-- (12345678000190, 11222333000144), i.e. cadastro de exemplo.

-- Compara CNPJ sem mascara. Imutavel para poder entrar em indice no futuro.
CREATE OR REPLACE FUNCTION public.somente_digitos(p_valor text)
RETURNS text
LANGUAGE sql
IMMUTABLE
SET search_path = public
AS $$
  SELECT nullif(regexp_replace(coalesce(p_valor, ''), '[^0-9]', '', 'g'), '')
$$;

REVOKE ALL ON FUNCTION public.somente_digitos(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.somente_digitos(text) TO authenticated, service_role;

-- ------------------------- 1. Coluna de origem -------------------------

ALTER TABLE public.fornecedores
  ADD COLUMN IF NOT EXISTS singu_company_id uuid,
  ADD COLUMN IF NOT EXISTS singu_sincronizado_em timestamptz,
  ADD COLUMN IF NOT EXISTS origem text NOT NULL DEFAULT 'manual';

COMMENT ON COLUMN public.fornecedores.singu_company_id IS
  'companies.id no Singu V2. Preenchido pela rotina de espelho; NULL = fornecedor avulso, sem cadastro no Singu.';
COMMENT ON COLUMN public.fornecedores.origem IS
  'singu = copia mantida pela rotina; manual = fornecedor avulso criado no Supply.';

ALTER TABLE public.fornecedores DROP CONSTRAINT IF EXISTS fornecedores_origem_check;
ALTER TABLE public.fornecedores
  ADD CONSTRAINT fornecedores_origem_check CHECK (origem IN ('singu', 'manual'));

CREATE UNIQUE INDEX IF NOT EXISTS uq_fornecedores_tenant_singu
  ON public.fornecedores (tenant_id, singu_company_id)
  WHERE singu_company_id IS NOT NULL;

-- ------------------ 2. Porta unica de escrita do espelho ------------------

-- Campos de CADASTRO (sempre sobrescritos): razao_social, nome_fantasia, cnpj,
-- email, telefone, endereco, cidade, estado, cep, website, segmento.
-- Campos de OPERACAO (nunca tocados): status, avaliacao, prazo_medio_entrega,
-- condicoes_pagamento, integrado_api, limite_credito, saldo_comprometido.
--
-- `p_inativar_ausentes` so no ciclo completo; em ciclo parcial deixar false.
CREATE OR REPLACE FUNCTION public.aplicar_espelho_singu_fornecedores(
  p_organization_id uuid,
  p_tenant_id uuid,
  p_lote jsonb,
  p_inativar_ausentes boolean DEFAULT false
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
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
      nullif(btrim(item->>'segmento'), '')           AS segmento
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
$$;

COMMENT ON FUNCTION public.aplicar_espelho_singu_fornecedores(uuid, uuid, jsonb, boolean) IS
  'Upsert do lote de fornecedores do Singu V2. Nao toca em campo de operacao (status, avaliacao, prazo).';

REVOKE ALL ON FUNCTION public.aplicar_espelho_singu_fornecedores(uuid, uuid, jsonb, boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.aplicar_espelho_singu_fornecedores(uuid, uuid, jsonb, boolean) TO service_role;

-- --------------- 3. Cadastro com CNPJ nao e criado a mao ---------------

CREATE OR REPLACE FUNCTION public.fornecedores_recusa_cadastro_manual()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.singu_company_id IS NULL
     AND coalesce(NEW.origem, 'manual') = 'manual'
     AND public.somente_digitos(NEW.cnpj) IS NOT NULL
     AND coalesce(auth.jwt() ->> 'role', '') <> 'service_role'
  THEN
    RAISE EXCEPTION
      'Fornecedor com CNPJ e cadastrado no Singu. Selecione o fornecedor existente em vez de criar um novo.'
      USING ERRCODE = '23514',
            HINT = 'Fornecedor eventual, sem CNPJ, continua podendo ser criado aqui.';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_fornecedores_recusa_cadastro_manual ON public.fornecedores;
CREATE TRIGGER trg_fornecedores_recusa_cadastro_manual
  BEFORE INSERT ON public.fornecedores
  FOR EACH ROW EXECUTE FUNCTION public.fornecedores_recusa_cadastro_manual();

-- ------------------ 4. As 10 linhas ficticias saem de cena ------------------
--
-- Nao apaga: `pedidos`, `pagamentos`, `creditos_fornecedor` e ordens de compra
-- apontam para elas. Inativar tira do seletor e preserva o historico.
UPDATE public.fornecedores
   SET status = 'inativo',
       observacoes = btrim(coalesce(observacoes || E'\n', '')
         || '[06/12/2026] Cadastro de exemplo, sem correspondencia no Singu. Inativado; historico preservado.'),
       updated_at = now()
 WHERE singu_company_id IS NULL
   AND status = 'ativo'
   AND razao_social IN (
     'Impacto Brindes Personalizados LTDA',
     'Renner Insumos LTDA',
     'Bematech S.A.',
     'Gráfica Express Soluções Visuais LTDA',
     'Aliança Importação e Comércio LTDA',
     'Brindex Confecções LTDA',
     'Premium Embalagens Industriais LTDA',
     'Stricker S.A.',
     'XBZ Brindes LTDA',
     'Kalunga S.A.'
   );

-- ------------------ 5. Leitura para os seletores ------------------

CREATE OR REPLACE VIEW public.v_fornecedores_ativos AS
SELECT
  f.id,
  f.codigo,
  f.razao_social,
  f.nome_fantasia,
  f.cnpj,
  f.email,
  f.telefone,
  f.endereco,
  f.cidade,
  f.estado,
  f.cep,
  f.website,
  f.segmento,
  f.tipo,
  f.avaliacao,
  f.prazo_medio_entrega,
  f.origem,
  f.singu_company_id,
  f.singu_sincronizado_em,
  f.organization_id,
  f.tenant_id
FROM public.fornecedores f
WHERE f.status = 'ativo';

COMMENT ON VIEW public.v_fornecedores_ativos IS
  'Fornecedores ativos para seletores: espelhados do Singu + avulsos sem CNPJ.';

ALTER VIEW public.v_fornecedores_ativos SET (security_invoker = true);
GRANT SELECT ON public.v_fornecedores_ativos TO authenticated;
