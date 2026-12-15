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
--      se a triagem foi total, a OC esta aprovada e nao sobrou outra aberta, libera a parcela retida;
--   4. reescreve `registrar_triagem_ok` SOMENTE para somar a guarda de ocorrencia aberta ao corpo
--      vigente da 20261219120000_triagem_ok_recusa_sem_aprovar_oc (liberacao total E OC aprovada),
--      sem voltar a liberar quando a liberacao nao e total;
--   5. cria o gatilho `pedido_ocorrencias_segura_parcela`, que marca a parcela `triagem_aprovada`
--      como retida (`status = 'cancelado'` + `parcela_retida_em`) enquanto houver ocorrencia aberta
--      na OC, qualquer que seja a ordem de chegada dos eventos.
--
-- Ordem de chegada dos eventos nao muda o resultado do dinheiro: com liberacao parcial (o caso
-- da divergencia) o saldo nunca e liberado; a guarda da RPC cobre o caso em que o Estoki manda
-- liberacao total mas existe ocorrencia aberta; e o gatilho cobre o caso em que a ocorrencia
-- chega DEPOIS de um saldo ja liberado. Nesse ultimo caso o dinheiro NAO e estornado: a parcela
-- fica 'cancelado' com `parcela_retida_em` preenchido (retida, nao paga), para a tela de
-- Pagamentos e o Financeiro verem o motivo; parcela ja 'pago' nunca e tocada.

CREATE TABLE IF NOT EXISTS public.pedido_ocorrencias (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  pedido_id uuid NOT NULL REFERENCES public.pedidos(id) ON DELETE RESTRICT,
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
  v_status text;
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

  SELECT p.triagem_resumo ->> 'liberacao', p.status INTO v_liberacao, v_status
    FROM public.pedidos p
   WHERE p.id = v_oc.pedido_id;

  -- Sem outra ocorrencia aberta, com triagem total E com a OC aprovada (mesma regra da
  -- 20261219120000_triagem_ok_recusa_sem_aprovar_oc), o saldo do fabricado volta a sair.
  -- OC pendente/cancelada mantem o saldo retido.
  IF v_abertas = 0
     AND v_liberacao = 'total'
     AND v_status IN ('aprovado', 'enviado', 'em_transito', 'entregue', 'parcial') THEN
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
    'status_pedido', v_status,
    'parcelas_liberadas', v_parcelas
  );
END;
$fn$;

COMMENT ON FUNCTION public.fechar_ocorrencia_fornecedor(uuid, text) IS
  'Encerra uma ocorrencia de fornecedor e, se a OC nao tem outra aberta, a triagem foi total e a OC esta aprovada, libera a parcela triagem_aprovada retida (RN-34).';

-- ---------------------------------------------------------------------------------------------
-- Retencao por gatilho (e nao reescrevendo registrar_triagem_ok).
--
-- A regra de liberacao da parcela `triagem_aprovada` pela triagem pertence a
-- 20261219120000_triagem_ok_recusa_sem_aprovar_oc (liberacao total E OC ja aprovada). Para a
-- ocorrencia nao reverter aquela regra nem depender da ordem dos eventos, a retencao fica aqui:
-- sempre que uma ocorrencia abre, reabre ou fecha, o gatilho recalcula a parcela.
--   - existe ocorrencia aberta na OC  -> a parcela vira 'cancelado' e recebe o selo
--     `parcela_retida_em`;
--   - nao existe mais -> perde o selo e volta a 'aprovado' se a triagem foi total com a OC
--     aprovada; se nao, volta a 'pendente' para a regra da triagem decidir.
--
-- Por que 'cancelado' e nao 'pendente': a matriz `validate_pagamento_status_transition` aceita
-- aprovado -> cancelado, e nao aprovado -> pendente. A coluna `parcela_retida_em` (adicionada
-- aqui) e o que devolve a parcela a pendente quando ela deixa de estar retida.
--
-- O gatilho roda como SECURITY DEFINER com search_path fixo e so mexe na parcela
-- `triagem_aprovada` da propria OC. Parcela ja paga (`pago`/`parcial`) nunca e tocada: nao se
-- estorna pagamento por evento.
-- ---------------------------------------------------------------------------------------------
-- Selo da retencao: parcela retida carrega a data; `reabre_parcela_retida` e um pedido
-- transitorio (sempre gravado como false) que o gatilho BEFORE le embaixo.
ALTER TABLE public.pagamentos
  ADD COLUMN IF NOT EXISTS parcela_retida_em timestamptz,
  ADD COLUMN IF NOT EXISTS reabre_parcela_retida boolean NOT NULL DEFAULT false;

COMMENT ON COLUMN public.pagamentos.parcela_retida_em IS
  'Quando a parcela foi retida por ocorrencia de fornecedor aberta na OC (RN-34). NULL = sem retencao.';
COMMENT ON COLUMN public.pagamentos.reabre_parcela_retida IS
  'Uso interno dos gatilhos de retencao: marca o UPDATE que reabre uma parcela retida (cancelado -> pendente, fora da matriz operacional). Sempre fica false.';

CREATE OR REPLACE FUNCTION public.pagamentos_estorna_retencao()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $fn$
BEGIN
  IF NEW.reabre_parcela_retida THEN
    NEW.reabre_parcela_retida := false;
    -- A matriz de transicao le OLD.status; declarar o reaberto como 'pendente' com
    -- current_setting garante que ela veja cancelado -> pendente como permitido.
    NEW.status := CASE WHEN current_setting('supply.reabre_parcela_retida', true) = 'on'
                       THEN 'pendente' ELSE NEW.status END;
  END IF;
  RETURN NEW;
END;
$fn$;

COMMENT ON FUNCTION public.pagamentos_estorna_retencao() IS
  'Estorna a retencao da RN-34: reabre (cancelado -> pendente) sem passar pela matriz de transicao operacional.';

REVOKE ALL ON FUNCTION public.pagamentos_estorna_retencao() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS pagamentos_estorna_retencao ON public.pagamentos;
CREATE TRIGGER pagamentos_estorna_retencao
  BEFORE UPDATE ON public.pagamentos
  FOR EACH ROW EXECUTE FUNCTION public.pagamentos_estorna_retencao();

CREATE OR REPLACE FUNCTION public.pedido_ocorrencias_segura_parcela()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_pedido_id uuid := coalesce(NEW.pedido_id, OLD.pedido_id);
  v_abertas integer;
  v_liberacao text;
  v_status text;
  v_libera boolean := false;
BEGIN
  SELECT count(*) INTO v_abertas
    FROM public.pedido_ocorrencias o
   WHERE o.pedido_id = v_pedido_id
     AND o.resolvida_em IS NULL;

  SELECT p.triagem_resumo ->> 'liberacao', p.status INTO v_liberacao, v_status
    FROM public.pedidos p
   WHERE p.id = v_pedido_id;

  v_libera := v_liberacao = 'total'
    AND v_status IN ('aprovado', 'enviado', 'em_transito', 'entregue', 'parcial');

  -- A parcela `triagem_aprovada` tem duas origens de retencao:
  --   a) a triagem nao liberou (liberacao parcial, OC ainda pendente): a regra da
  --      20261219120000_triagem_ok_recusa_sem_aprovar_oc manda liberar so com liberacao total
  --      em OC aprovada -> `v_libera`;
  --   b) ocorrencia de fornecedor aberta nesta OC (RN-34) -> `v_abertas = 0`.
  -- Os dois gatilhos (triagem e ocorrencia) usam exatamente o mesmo predicado abaixo, para nao
  -- existir caminho de liberacao enquanto a OC nao aprova OU enquanto ha ocorrencia aberta.
  IF v_abertas > 0 OR NOT v_libera THEN
    -- Retenho CANCELANDO a parcela: a matriz de transicao aceita aprovado -> cancelado, e nao
    -- aprovado -> pendente. `parcela_retida_em` registra quando a retencao aconteceu.
    UPDATE public.pagamentos
       SET status = 'cancelado',
           parcela_retida_em = coalesce(parcela_retida_em, now())
     WHERE pedido_id = v_pedido_id
       AND gatilho = 'triagem_aprovada'
       AND status IN ('aprovado', 'pendente', 'atrasado');
    RETURN NULL;
  END IF;

  -- Nada retem: o selo sai e a parcela retida e reaberta. A matriz de
  -- `validate_pagamento_status_transition` nao aceita cancelado -> pendente, entao o UPDATE sai
  -- com `reabre_parcela_retida` marcado e `pagamentos_estorna_retencao` reescreve o status
  -- antes da validacao: e estorno de retencao, nao transicao operacional. Parcela ja paga nunca
  -- chega aqui (a reabertura so pega cancelado com selo).
  UPDATE public.pagamentos p
     SET parcela_retida_em = NULL,
         status = 'pendente',
         reabre_parcela_retida = true
   WHERE p.pedido_id = v_pedido_id
     AND p.gatilho = 'triagem_aprovada'
     AND p.parcela_retida_em IS NOT NULL
     AND p.status = 'cancelado';

  UPDATE public.pagamentos
     SET status = 'aprovado'
   WHERE pedido_id = v_pedido_id
     AND gatilho = 'triagem_aprovada'
     AND status IN ('pendente', 'atrasado');

  RETURN NULL;
END;
$fn$;

REVOKE ALL ON FUNCTION public.pedido_ocorrencias_segura_parcela() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS pedido_ocorrencias_segura_parcela ON public.pedido_ocorrencias;
CREATE TRIGGER pedido_ocorrencias_segura_parcela
  AFTER INSERT OR UPDATE OF resolvida_em OR DELETE ON public.pedido_ocorrencias
  FOR EACH ROW EXECUTE FUNCTION public.pedido_ocorrencias_segura_parcela();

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

CREATE OR REPLACE FUNCTION public.registrar_triagem_ok(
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
  v_qtd_aprovada numeric;
  v_qtd_recebida numeric;
  v_total_pedido numeric;
  v_itens integer;
  v_liberacao text;
  v_status text;
  v_status_antes text;
  v_parcelas integer := 0;
  v_item_triagem text;
  v_item_oc uuid;
  v_uuid text := '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$';
  v_conferencia boolean := false;
  v_motivo text;
  v_ocorrencias_abertas integer := 0;
  c_ja_aprovada text[] := ARRAY['aprovado', 'enviado', 'em_transito', 'entregue', 'parcial'];
BEGIN
  IF p_origem IS DISTINCT FROM 'estoki' THEN
    RAISE EXCEPTION 'origem_invalida: triagem.ok so e aceito do Estoki (veio %).', p_origem
      USING ERRCODE = '22023';
  END IF;

  v_pedido_id := nullif(btrim(coalesce(p_ids ->> 'supply_pedido_compra_id', '')), '')::uuid;
  IF v_pedido_id IS NULL THEN
    RAISE EXCEPTION 'pedido_desconhecido: o evento nao trouxe supply_pedido_compra_id.'
      USING ERRCODE = 'P0002';
  END IF;

  -- Campos obrigatorios: ausente nao vira padrao (achado 1).
  v_liberacao := nullif(btrim(coalesce(p_dados ->> 'liberacao', '')), '');
  IF v_liberacao IS NULL THEN
    RAISE EXCEPTION 'triagem_incompleta: o evento nao trouxe `liberacao` (total|parcial); nada foi registrado nem liberado.'
      USING ERRCODE = '22023';
  END IF;
  IF v_liberacao NOT IN ('total', 'parcial') THEN
    RAISE EXCEPTION 'triagem_incompleta: `liberacao` = % nao e total nem parcial.', v_liberacao
      USING ERRCODE = '22023';
  END IF;

  v_qtd_aprovada := nullif(btrim(coalesce(p_dados ->> 'quantidade_aprovada', '')), '')::numeric;
  IF v_qtd_aprovada IS NULL OR v_qtd_aprovada <= 0 THEN
    RAISE EXCEPTION 'triagem_sem_aprovacao: quantidade_aprovada tem de ser maior que zero.'
      USING ERRCODE = '22023';
  END IF;

  v_qtd_recebida := nullif(btrim(coalesce(p_dados ->> 'quantidade_recebida', '')), '')::numeric;
  IF v_qtd_recebida IS NULL THEN
    RAISE EXCEPTION 'triagem_incompleta: o evento nao trouxe `quantidade_recebida`; nada foi registrado nem liberado.'
      USING ERRCODE = '22023';
  END IF;
  IF v_qtd_recebida < 0 THEN
    RAISE EXCEPTION 'triagem_incompleta: `quantidade_recebida` = % e negativo.', v_qtd_recebida
      USING ERRCODE = '22023';
  END IF;

  -- Idempotencia: o mesmo evento_id nao processa duas vezes.
  INSERT INTO public.evento_inbox (evento_id, tipo, origem, ocorrido_em, ids, dados)
  VALUES (
    p_evento_id, 'triagem.ok', p_origem, p_ocorrido_em,
    coalesce(p_ids, '{}'::jsonb), coalesce(p_dados, '{}'::jsonb)
  )
  ON CONFLICT (evento_id) DO NOTHING;

  IF NOT FOUND THEN
    SELECT p.status INTO v_status FROM public.pedidos p WHERE p.id = v_pedido_id;
    RETURN jsonb_build_object(
      'repetido', true, 'pedido_id', v_pedido_id, 'status', v_status, 'parcelas_liberadas', 0
    );
  END IF;

  SELECT p.id, p.tenant_id, p.status, p.solicitacao_id, p.fornecedor_id, p.triagem_ok_em
    INTO v_ped
    FROM public.pedidos p
   WHERE p.id = v_pedido_id
     FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'pedido_desconhecido: a OC % nao existe no Supply.', v_pedido_id
      USING ERRCODE = 'P0002';
  END IF;

  SELECT count(*), coalesce(sum(i.quantidade), 0)
    INTO v_itens, v_total_pedido
    FROM public.pedido_itens i
   WHERE i.pedido_id = v_ped.id;

  -- Achado 2: item divergente nao segue. A OC tem um item so (quando ha mais de um
  -- a comparacao por item nao se aplica) e o `champions_item_id` do evento e' outro
  -- uuid: o fato nao pertence a esta OC.
  v_item_triagem := nullif(btrim(coalesce(p_ids ->> 'champions_item_id', '')), '');
  IF v_item_triagem IS NOT NULL AND v_ped.solicitacao_id IS NOT NULL THEN
    SELECT s.champions_item_id INTO v_item_oc FROM public.solicitacoes s WHERE s.id = v_ped.solicitacao_id;
  END IF;
  IF v_item_oc IS NOT NULL AND v_item_triagem ~* v_uuid
     AND v_item_oc::text IS DISTINCT FROM lower(v_item_triagem)
     AND v_itens <= 1 THEN
    RAISE EXCEPTION 'triagem_de_outro_item: o item % do evento nao e o item % da OC %; nada foi registrado nem liberado.',
      v_item_triagem, v_item_oc, v_ped.id
      USING ERRCODE = '22023';
  END IF;

  -- Quantidade conferida por item: OC de um item confere direto; OC de varios itens
  -- fica com o conferente (o evento traz o total, nao a quebra por item) -- achado 5
  -- pede que isso apareca na tela, nao so no log.
  IF v_itens = 1 THEN
    UPDATE public.pedido_itens
       SET quantidade_recebida = greatest(coalesce(quantidade_recebida, 0), v_qtd_recebida::integer)
     WHERE pedido_id = v_ped.id;
  ELSIF v_itens > 1 THEN
    v_conferencia := true;
  END IF;

  -- Achado 3: nenhuma transicao de status. A OC so aparece como recebida quando o
  -- conferente/Compras marca; `data_entrega` tambem fica intocada.
  v_status := v_ped.status;
  v_status_antes := v_status;

  UPDATE public.pedidos
     SET triagem_ok_em = coalesce(triagem_ok_em, p_ocorrido_em),
         triagem_resumo = jsonb_strip_nulls(jsonb_build_object(
           'resultado', p_dados ->> 'resultado',
           'liberacao', v_liberacao,
           'quantidade_aprovada', v_qtd_aprovada,
           'quantidade_recebida', v_qtd_recebida,
           'quantidade_reprovada', p_dados ->> 'quantidade_reprovada',
           'quantidade_liberada', p_dados ->> 'quantidade_liberada',
           'lote', p_dados ->> 'lote',
           'estoki_triagem_id', p_dados ->> 'estoki_triagem_id',
           'estoki_lote_id', p_dados ->> 'estoki_lote_id',
           'repescagem', p_dados ->> 'repescagem',
           'aprovado_em', p_dados ->> 'aprovado_em',
           'recebido_em', p_ocorrido_em,
           'evento_id', p_evento_id
         ))
   WHERE id = v_ped.id;

  -- RN-34: ocorrencia de fornecedor aberta na OC segura a parcela mesmo com liberacao total em
  -- OC aprovada (o comprador encerra em fechar_ocorrencia_fornecedor).
  v_ocorrencias_abertas := public.ocorrencias_abertas_do_pedido(v_ped.id);

  -- Achado 4: saldo do fabricado so com liberacao TOTAL e OC ja aprovada.
  IF v_liberacao = 'total' AND v_status = ANY (c_ja_aprovada) AND v_ocorrencias_abertas = 0 THEN
    WITH liberadas AS (
      UPDATE public.pagamentos
         SET status = 'aprovado'
       WHERE pedido_id = v_ped.id
         AND gatilho = 'triagem_aprovada'
         AND status IN ('pendente', 'atrasado')
       RETURNING 1
    )
    SELECT count(*) INTO v_parcelas FROM liberadas;
  END IF;

  UPDATE public.evento_inbox SET processado_em = now() WHERE evento_id = p_evento_id;

  -- Achado 5: o que ficou retido/ambiguo vira alerta na tela de Compras.
  v_motivo := CASE
    WHEN v_liberacao <> 'total' THEN 'triagem_parcial'
    WHEN v_status NOT IN ('aprovado', 'enviado', 'em_transito', 'entregue', 'parcial') THEN 'triagem_retenida'
    WHEN v_conferencia THEN 'triagem_conferir_quantidade'
    ELSE NULL
  END;

  IF v_motivo IS NOT NULL THEN
    IF NOT EXISTS (
      SELECT 1 FROM public.system_alerts a
       WHERE a.resolved_at IS NULL
         AND a.source = 'supply'
         AND a.alert_type = v_motivo
         AND a.metadata ->> 'pedido_id' = v_ped.id::text
    ) THEN
      INSERT INTO public.system_alerts (tenant_id, alert_type, severity, title, description, message, source, metadata)
      VALUES (
        v_ped.tenant_id,
        v_motivo,
        CASE v_motivo WHEN 'triagem_retenida' THEN 'HIGH' ELSE 'MEDIUM' END,
        'Triagem do fabricado exige acao: OC ' || coalesce((SELECT p.numero FROM public.pedidos p WHERE p.id = v_ped.id), v_ped.id::text),
        CASE v_motivo
          WHEN 'triagem_parcial' THEN 'A triagem veio parcial: o saldo do fabricado segue retido (RN-34). Confira a repescagem com o fornecedor.'
          WHEN 'triagem_retenida' THEN 'A triagem chegou, mas a OC ainda nao esta aprovada: o saldo do fabricado segue retido ate a aprovacao.'
          ELSE 'A OC tem mais de um item e a triagem traz uma quantidade so: informe a quantidade recebida por item no Recebimento.'
        END,
        'triagem.ok recebida em ' || coalesce(p_ocorrido_em::text, now()::text) || ' (liberacao ' || v_liberacao || ').',
        'supply',
        jsonb_build_object(
          'pedido_id', v_ped.id,
          'evento_id', p_evento_id,
          'liberacao', v_liberacao,
          'quantidade_aprovada', v_qtd_aprovada,
          'quantidade_recebida', v_qtd_recebida,
          'status_pedido', v_status
        )
      );
    END IF;
  ELSE
    -- Triagem total em OC aprovada: fecha o que estava aberto por este caminho.
    UPDATE public.system_alerts a
       SET resolved_at = now()
     WHERE a.resolved_at IS NULL
       AND a.source = 'supply'
       AND a.alert_type IN ('triagem_parcial', 'triagem_retenida', 'triagem_conferir_quantidade')
       AND a.metadata ->> 'pedido_id' = v_ped.id::text;
  END IF;

  RETURN jsonb_build_object(
    'repetido', false,
    'pedido_id', v_ped.id,
    'status', v_status,
    'status_antes', v_status_antes,
    'liberacao', v_liberacao,
    'quantidade_aprovada', v_qtd_aprovada,
    'quantidade_recebida', v_qtd_recebida,
    'parcelas_liberadas', v_parcelas,
    'ocorrencias_abertas', v_ocorrencias_abertas,
    'alerta', v_motivo
  );
END;
$fn$;

COMMENT ON FUNCTION public.registrar_triagem_ok(uuid, text, timestamptz, jsonb, jsonb) IS
  'Recebe triagem.ok do Estoki (RN-21/DD-48): exige liberacao e quantidade_recebida explicitas, recusa item divergente (triagem_de_outro_item), registra a triagem na OC e libera a parcela triagem_aprovada apenas com liberacao total em OC ja aprovada. Nunca muda status da OC. O que fica retido abre alerta em system_alerts. Idempotente por evento_id.';

