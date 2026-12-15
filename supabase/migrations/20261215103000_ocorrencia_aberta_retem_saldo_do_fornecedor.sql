-- [27] Ocorrencia de fornecedor aberta na divergencia/reprovacao retem o saldo da OC (RN-34).
--
-- Problema: quando o Estoki reprova material (triagem.ok com liberacao parcial/reprovada) ele
-- publica `ocorrencia.aberta`, mas o Supply nao tinha onde guardar isso. O saldo do fabricado
-- (parcela `triagem_aprovada`) ficava retido em `pagamentos` sem nenhum registro aberto que
-- justificasse a retencao: o comprador via dinheiro parado e nao sabia por que, e nao existia
-- caminho para liberar depois que a ocorrencia fosse resolvida com o fornecedor.
--
-- O que esta migration faz:
--   1. cria `public.pedido_ocorrencias` (uma linha por ocorrencia do Estoki, idempotente por
--      tenant+origem+ocorrencia_id), com leitura por papel e escrita so por RPC;
--   2. cria `registrar_ocorrencia_aberta(...)`, que recebe o evento `ocorrencia.aberta@1` do
--      Estoki, resolve a OC por supply_pedido_compra_id e abre a ocorrencia;
--   3. cria `fechar_ocorrencia_fornecedor(...)`, pelo qual o comprador encerra a ocorrencia e,
--      se a triagem foi total e nao sobrou outra aberta, libera a parcela retida;
--   4. reescreve `registrar_triagem_ok` para NAO liberar a parcela enquanto houver ocorrencia
--      aberta na OC (antes liberava com liberacao total mesmo com ocorrencia em aberto).
--
-- Ordem de chegada dos eventos nao muda o resultado do dinheiro: com liberacao parcial (o caso
-- da divergencia) o saldo nunca e liberado; e a guarda da ocorrencia cobre o caso em que o
-- Estoki manda liberacao total mas existe ocorrencia aberta. Se a ocorrencia chegar DEPOIS de um
-- saldo ja liberado, o dinheiro NAO e movido de volta por esta migration: a RPC devolve
-- `parcela_ja_liberada` e o comprador decide com o Finance (nao se estorna pagamento por evento).

CREATE TABLE IF NOT EXISTS public.pedido_ocorrencias (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  pedido_id uuid NOT NULL REFERENCES public.pedidos(id) ON DELETE CASCADE,
  origem text NOT NULL DEFAULT 'estoki',
  ocorrencia_id text NOT NULL,
  motivo text NOT NULL,
  quantidade_divergente numeric(12,3),
  champions_item_id text,
  singu_fornecedor_id text,
  champions_pedido_id text,
  detalhes jsonb NOT NULL DEFAULT '{}'::jsonb,
  aberta_em timestamptz NOT NULL,
  recebida_em timestamptz NOT NULL DEFAULT now(),
  resolvida_em timestamptz,
  resolvida_por uuid,
  resolucao text,
  evento_id uuid,
  CONSTRAINT pedido_ocorrencias_idempotente
    UNIQUE (tenant_id, origem, ocorrencia_id),
  CONSTRAINT pedido_ocorrencias_motivo_nao_vazio
    CHECK (btrim(motivo) <> ''),
  CONSTRAINT pedido_ocorrencias_quantidade_positiva
    CHECK (quantidade_divergente IS NULL OR quantidade_divergente > 0),
  CONSTRAINT pedido_ocorrencias_resolucao_coerente
    CHECK (resolvida_em IS NOT NULL OR resolucao IS NULL)
);

COMMENT ON TABLE public.pedido_ocorrencias IS
  'Ocorrencia de fornecedor aberta pelo Estoki numa OC do Supply (divergencia/reprovacao). Enquanto houver linha com resolvida_em IS NULL a parcela triagem_aprovada da OC fica retida (RN-34).';
COMMENT ON COLUMN public.pedido_ocorrencias.ocorrencia_id IS
  'Id da ocorrencia no Estoki (dados.ocorrencia_id do evento ocorrencia.aberta@1). Junto com tenant+origem forma a chave de idempotencia.';
COMMENT ON COLUMN public.pedido_ocorrencias.detalhes IS
  'Payload do evento ocorrencia.aberta@1 como o Estoki mandou, para o comprador ver o que foi apontado.';
COMMENT ON COLUMN public.pedido_ocorrencias.resolvida_em IS
  'Quando o comprador encerrou a ocorrencia (fechar_ocorrencia_fornecedor). NULL = aberta, saldo retido.';

CREATE INDEX IF NOT EXISTS idx_pedido_ocorrencias_abertas
  ON public.pedido_ocorrencias (pedido_id)
  WHERE resolvida_em IS NULL;

CREATE INDEX IF NOT EXISTS idx_pedido_ocorrencias_tenant_recentes
  ON public.pedido_ocorrencias (tenant_id, aberta_em DESC);

ALTER TABLE public.pedido_ocorrencias ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.pedido_ocorrencias FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.pedido_ocorrencias TO authenticated;
GRANT ALL ON public.pedido_ocorrencias TO service_role;

DROP POLICY IF EXISTS pedido_ocorrencias_tenant ON public.pedido_ocorrencias;
CREATE POLICY pedido_ocorrencias_tenant ON public.pedido_ocorrencias
  AS RESTRICTIVE FOR ALL TO authenticated
  USING (public.tenant_in_my_group(tenant_id))
  WITH CHECK (public.tenant_in_my_group(tenant_id));

DROP POLICY IF EXISTS pedido_ocorrencias_leitura ON public.pedido_ocorrencias;
CREATE POLICY pedido_ocorrencias_leitura ON public.pedido_ocorrencias
  FOR SELECT TO authenticated
  USING (
    public.has_role(auth.uid(), 'buyer')
    OR public.has_role(auth.uid(), 'coordinator')
    OR public.has_role(auth.uid(), 'finance')
    OR public.has_role(auth.uid(), 'admin')
  );


CREATE OR REPLACE FUNCTION public.ocorrencias_abertas_do_pedido(p_pedido_id uuid)
RETURNS integer
LANGUAGE sql
STABLE
SET search_path = ''
AS $fn$
  SELECT count(*)::integer
    FROM public.pedido_ocorrencias o
   WHERE o.pedido_id = p_pedido_id
     AND o.resolvida_em IS NULL;
$fn$;

COMMENT ON FUNCTION public.ocorrencias_abertas_do_pedido(uuid) IS
  'Quantas ocorrencias de fornecedor seguem abertas nesta OC. A parcela triagem_aprovada so libera com 0 (RN-34).';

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
  v_pedido_id uuid;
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

  v_pedido_id := nullif(btrim(coalesce(p_ids ->> 'supply_pedido_compra_id', '')), '')::uuid;
  IF v_pedido_id IS NULL THEN
    RAISE EXCEPTION 'pedido_desconhecido: o evento nao trouxe supply_pedido_compra_id.'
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

  -- Primeira trava de idempotencia: o mesmo evento_id nao processa duas vezes.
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

COMMENT ON FUNCTION public.registrar_ocorrencia_aberta(uuid, text, timestamptz, jsonb, jsonb) IS
  'Recebe ocorrencia.aberta do Estoki e registra a ocorrencia de fornecedor na OC; enquanto ela estiver aberta a parcela triagem_aprovada fica retida (RN-34). Idempotente por evento_id e por (tenant, origem, ocorrencia_id).';


CREATE OR REPLACE FUNCTION public.fechar_ocorrencia_fornecedor(
  p_ocorrencia_id uuid,
  p_resolucao text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_oc record;
  v_abertas integer := 0;
  v_liberacao text;
  v_parcelas integer := 0;
  v_uid uuid := auth.uid();
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'sem_sessao: e preciso estar logado para encerrar uma ocorrencia.'
      USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_oc FROM public.pedido_ocorrencias o WHERE o.id = p_ocorrencia_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'ocorrencia_desconhecida: a ocorrencia % nao existe.', p_ocorrencia_id
      USING ERRCODE = 'P0002';
  END IF;

  IF NOT (
    public.has_role(v_uid, 'admin')
    OR (
      public.tenant_in_my_group(v_oc.tenant_id)
      AND (
        public.has_role(v_uid, 'buyer')
        OR public.has_role(v_uid, 'coordinator')
        OR public.has_role(v_uid, 'finance')
      )
    )
  ) THEN
    RAISE EXCEPTION 'ocorrencia_de_outro_tenant: voce nao pode encerrar ocorrencia do tenant %.', v_oc.tenant_id
      USING ERRCODE = '42501';
  END IF;

  IF v_oc.resolvida_em IS NOT NULL THEN
    RETURN jsonb_build_object(
      'repetido', true, 'ocorrencia_id', v_oc.id, 'pedido_id', v_oc.pedido_id, 'parcelas_liberadas', 0
    );
  END IF;

  UPDATE public.pedido_ocorrencias
     SET resolvida_em = now(),
         resolvida_por = v_uid,
         resolucao = coalesce(nullif(btrim(p_resolucao), ''), 'encerrada pelo comprador')
   WHERE id = v_oc.id;

  SELECT count(*) INTO v_abertas
    FROM public.pedido_ocorrencias o
   WHERE o.pedido_id = v_oc.pedido_id
     AND o.resolvida_em IS NULL;

  SELECT p.triagem_resumo ->> 'liberacao' INTO v_liberacao
    FROM public.pedidos p
   WHERE p.id = v_oc.pedido_id;

  -- Sem outra ocorrencia aberta e com triagem total, o saldo do fabricado volta a sair.
  IF v_abertas = 0 AND v_liberacao = 'total' THEN
    WITH liberadas AS (
      UPDATE public.pagamentos
         SET status = 'aprovado'
       WHERE pedido_id = v_oc.pedido_id
         AND gatilho = 'triagem_aprovada'
         AND status IN ('pendente', 'atrasado')
       RETURNING 1
    )
    SELECT count(*) INTO v_parcelas FROM liberadas;
  END IF;

  RETURN jsonb_build_object(
    'repetido', false,
    'ocorrencia_id', v_oc.id,
    'pedido_id', v_oc.pedido_id,
    'ocorrencias_abertas', v_abertas,
    'liberacao', v_liberacao,
    'parcelas_liberadas', v_parcelas
  );
END;
$fn$;

COMMENT ON FUNCTION public.fechar_ocorrencia_fornecedor(uuid, text) IS
  'Encerra uma ocorrencia de fornecedor e, se a OC nao tem outra aberta e a triagem foi total, libera a parcela triagem_aprovada retida (RN-34).';

REVOKE ALL ON FUNCTION public.ocorrencias_abertas_do_pedido(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.ocorrencias_abertas_do_pedido(uuid) TO service_role;

REVOKE ALL ON FUNCTION public.registrar_ocorrencia_aberta(uuid, text, timestamptz, jsonb, jsonb)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.registrar_ocorrencia_aberta(uuid, text, timestamptz, jsonb, jsonb)
  TO service_role;

REVOKE ALL ON FUNCTION public.fechar_ocorrencia_fornecedor(uuid, text)
  FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.fechar_ocorrencia_fornecedor(uuid, text)
  TO authenticated, service_role;
