-- [28] `ocorrencia.aberta` / `triagem.ok` com id que nao e uuid viravam 500 eterno no receptor.
--
-- Problema: `registrar_ocorrencia_aberta` e `registrar_triagem_ok` fazem
-- `p_ids ->> 'supply_pedido_compra_id' ... ::uuid`. Quando o Estoki manda um id que nao e uuid
-- (o contrato do evento declara `supply_pedido_compra_id` como string, nao como uuid), o cast
-- estoura `22P02 invalid input syntax for type uuid` ANTES da checagem de "pedido desconhecido".
-- A edge `eventos-inbox` so trata como recusa de negocio (422) o que comeca com `pedido_desconhecido`,
-- entao responde 500 `falha_ao_registrar` e o despachante do Estoki tenta de novo para sempre: a
-- ocorrencia nunca e recusada nem registrada, e o saldo do fornecedor fica sem retencao (RN-34).
--
-- O que esta migration faz: nas duas funcoes, o cast sai de dentro do `nullif(...)` e passa a valer
-- so quando o texto e uuid (mesmo predicado `v_uuid` ja usado por `registrar_triagem_ok` para o
-- `champions_item_id`). Id nao-uuid vira NULL e cai na recusa de negocio que ja existia
-- (`pedido_desconhecido`), que a edge converte em 422 -- reenviar nao conserta, o evento para.
--
-- Sem mudanca de contrato, de coluna ou de regra de dinheiro: o caminho feliz (id uuid) e identico.

CREATE OR REPLACE FUNCTION public.registrar_ocorrencia_aberta(
  p_evento_id uuid,
  p_origem text,
  p_ocorrido_em timestamptz,
  p_ids jsonb,
  p_dados jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_uuid text := '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$';
  v_pedido_id uuid;
  v_pedido_id_text text;
  v_ped record;
  v_ocorrencia_id text;
  v_motivo text;
  v_quantidade numeric;
  v_ocorrencia_id_supply uuid;
  v_abertas integer := 0;
  v_parcela_liberada boolean := false;
BEGIN
  IF p_origem IS DISTINCT FROM 'estoki' THEN
    RAISE EXCEPTION 'origem_invalida: ocorrencia.aberta so e aceito do Estoki (veio %).', p_origem
      USING ERRCODE = '22023';
  END IF;

  v_pedido_id_text := nullif(btrim(coalesce(p_ids ->> 'supply_pedido_compra_id', '')), '');
  IF v_pedido_id_text ~* v_uuid THEN
    v_pedido_id := lower(v_pedido_id_text)::uuid;
  END IF;
  IF v_pedido_id IS NULL THEN
    RAISE EXCEPTION 'pedido_desconhecido: o evento nao trouxe supply_pedido_compra_id em formato uuid.'
      USING ERRCODE = 'P0002';
  END IF;

  v_ocorrencia_id := nullif(btrim(coalesce(p_dados ->> 'ocorrencia_id', '')), '');
  IF v_ocorrencia_id IS NULL THEN
    RAISE EXCEPTION 'ocorrencia_sem_id: o evento nao trouxe dados.ocorrencia_id.'
      USING ERRCODE = '22023';
  END IF;

  v_motivo := nullif(btrim(coalesce(p_dados ->> 'motivo', '')), '');
  IF v_motivo IS NULL THEN
    RAISE EXCEPTION 'ocorrencia_sem_motivo: o evento nao trouxe o motivo da ocorrencia.'
      USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.evento_inbox (evento_id, tipo, origem, ocorrido_em, ids, dados)
  VALUES (
    p_evento_id, 'ocorrencia.aberta', p_origem, p_ocorrido_em,
    coalesce(p_ids, '{}'::jsonb), coalesce(p_dados, '{}'::jsonb)
  )
  ON CONFLICT (evento_id) DO NOTHING;

  IF NOT FOUND THEN
    SELECT o.id INTO v_ocorrencia_id_supply
      FROM public.pedido_ocorrencias o
     WHERE o.pedido_id = v_pedido_id
       AND o.origem = p_origem
       AND o.ocorrencia_id = coalesce(v_ocorrencia_id, p_dados ->> 'ocorrencia_id');
    RETURN jsonb_build_object(
      'repetido', true,
      'pedido_id', v_pedido_id,
      'ocorrencia_id', v_ocorrencia_id_supply,
      'aberta', false
    );
  END IF;

  SELECT p.id, p.tenant_id, p.status INTO v_ped
    FROM public.pedidos p
   WHERE p.id = v_pedido_id
     FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'pedido_desconhecido: a OC % nao existe no Supply.', v_pedido_id
      USING ERRCODE = 'P0002';
  END IF;

  v_quantidade := nullif(btrim(coalesce(p_dados ->> 'quantidade_divergente', '')), '')::numeric;

  INSERT INTO public.pedido_ocorrencias (
    tenant_id, pedido_id, origem, ocorrencia_id, motivo, quantidade_divergente,
    champions_item_id, singu_fornecedor_id, champions_pedido_id, detalhes,
    aberta_em, evento_id
  )
  VALUES (
    v_ped.tenant_id, v_ped.id, p_origem, v_ocorrencia_id, v_motivo, v_quantidade,
    nullif(btrim(coalesce(p_ids ->> 'champions_item_id', '')), ''),
    nullif(btrim(coalesce(p_ids ->> 'singu_fornecedor_id', '')), ''),
    nullif(btrim(coalesce(p_ids ->> 'champions_pedido_id', '')), ''),
    coalesce(p_dados, '{}'::jsonb),
    coalesce(p_ocorrido_em, now()), p_evento_id
  )
  ON CONFLICT ON CONSTRAINT pedido_ocorrencias_idempotente DO NOTHING
  RETURNING id INTO v_ocorrencia_id_supply;

  IF v_ocorrencia_id_supply IS NULL THEN
    SELECT o.id INTO v_ocorrencia_id_supply
      FROM public.pedido_ocorrencias o
     WHERE o.tenant_id = v_ped.tenant_id
       AND o.origem = p_origem
       AND o.ocorrencia_id = v_ocorrencia_id;
  END IF;

  SELECT count(*) INTO v_abertas
    FROM public.pedido_ocorrencias o
   WHERE o.pedido_id = v_ped.id
     AND o.resolvida_em IS NULL;

  SELECT EXISTS (
    SELECT 1 FROM public.pagamentos pg
     WHERE pg.pedido_id = v_ped.id
       AND pg.gatilho = 'triagem_aprovada'
       AND pg.status NOT IN ('pendente', 'atrasado', 'cancelado')
  ) INTO v_parcela_liberada;

  UPDATE public.evento_inbox SET processado_em = now() WHERE evento_id = p_evento_id;

  RETURN jsonb_build_object(
    'repetido', false,
    'pedido_id', v_ped.id,
    'ocorrencia_id', v_ocorrencia_id_supply,
    'aberta', true,
    'ocorrencias_abertas', v_abertas,
    'parcela_ja_liberada', v_parcela_liberada
  );
END;
$fn$;

REVOKE ALL ON FUNCTION public.registrar_ocorrencia_aberta(uuid, text, timestamptz, jsonb, jsonb)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.registrar_ocorrencia_aberta(uuid, text, timestamptz, jsonb, jsonb)
  TO service_role;

-- Mesmo defeito em `registrar_triagem_ok`: reaproveita o corpo vigente da 20261215103000 trocando
-- so a linha do cast. Os demais trechos sao identicos ao arquivo original.
DO $do$
DECLARE
  v_def text;
BEGIN
  SELECT pg_get_functiondef(p.oid) INTO v_def
    FROM pg_proc p
   WHERE p.pronamespace = 'public'::regnamespace
     AND p.proname = 'registrar_triagem_ok'
     AND pg_get_function_identity_arguments(p.oid) = 'p_evento_id uuid, p_origem text, p_ocorrido_em timestamp with time zone, p_ids jsonb, p_dados jsonb';

  IF v_def IS NULL THEN
    RAISE EXCEPTION 'registrar_triagem_ok(uuid,text,timestamptz,jsonb,jsonb) nao existe: aplique 20261215103000 antes.';
  END IF;

  -- O corpo vigente ja foi corrigido por esta migration (ou ja nasceu sem o defeito).
  IF position('v_pedido_id_text' in v_def) > 0 THEN
    RETURN;
  END IF;

  IF position('supply_pedido_compra_id' in v_def) = 0 THEN
    RAISE EXCEPTION 'registrar_triagem_ok nao le supply_pedido_compra_id; corpo inesperado, nada foi alterado.';
  END IF;

  -- Ancora: o texto exato do cast dentro do corpo (independe de quem citou o corpo).
  IF strpos('v_pedido_id := nullif(btrim(coalesce(p_ids ->> ''supply_pedido_compra_id'', '''')), '''')::', v_def) = 0 THEN
    RAISE EXCEPTION 'nao localizei o cast de supply_pedido_compra_id em registrar_triagem_ok; nada foi alterado.';
  END IF;

  v_def := regexp_replace(
    v_def,
    E'v_pedido_id := nullif\\(btrim\\(coalesce\\(p_ids ->> ''supply_pedido_compra_id'', ''''\\)\\), ''''\\)\\)::uuid;',
    'v_pedido_id_text := nullif(btrim(coalesce(p_ids ->> ''supply_pedido_compra_id'', '''')), '''');',
    'g'
  );
  v_def := regexp_replace(
    v_def,
    E'v_pedido_id := nullif\\(btrim\\(coalesce\\(p_ids ->> ''supply_pedido_compra_id'', ''''\\)\\), ''''\\)\\)::text;',
    'v_pedido_id_text := nullif(btrim(coalesce(p_ids ->> ''supply_pedido_compra_id'', '''')), '''');',
    'g'
  );

  IF position('v_pedido_id_text :=' in v_def) = 0 THEN
    RAISE EXCEPTION 'o replace do cast nao pegou em registrar_triagem_ok; nada foi alterado.';
  END IF;

  v_def := replace(v_def, '  v_pedido_id uuid;', '  v_pedido_id uuid;' || chr(10) || '  v_pedido_id_text text;');
  IF position('v_pedido_id_text text;' in v_def) = 0 THEN
    RAISE EXCEPTION 'nao foi possivel declarar v_pedido_id_text em registrar_triagem_ok; nada foi alterado.';
  END IF;

  v_def := replace(
    v_def,
    '  IF v_pedido_id IS NULL THEN',
    '  IF v_pedido_id_text ~* ''^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'' THEN' || chr(10) ||
    '    v_pedido_id := lower(v_pedido_id_text)::uuid;' || chr(10) ||
    '  END IF;' || chr(10) ||
    '  IF v_pedido_id IS NULL THEN'
  );

  EXECUTE v_def;
END;
$do$;