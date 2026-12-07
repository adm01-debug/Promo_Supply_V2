-- ============================================================================
-- RB-008 — O Supply deixa de pagar: Compras PEDE o pagamento, o Finance paga.
--
-- Causa (06/12/2026, regra A1 de REGRAS-PAGAMENTO-FORNECEDOR):
--   * src/hooks/usePagamentos.ts tinha `approvePagamento` (aprovava com o
--     proprio usuario) e `markAsPaid` (gravava status 'pago'). A RLS de
--     `pagamentos` tem a policy ALL `tenant_isolation_pagamentos`
--     (tenant_in_my_group), entao qualquer usuario do grupo conseguia aprovar
--     e marcar pago pelo PostgREST, mesmo sem a tela.
--   * `auto_create_pagamento_on_delivery` (20261113122251:228) criava um
--     pagamento integral, 30 dias, na entrega -- sem parcelas nem gatilho.
--
-- O que muda:
--   1. `pagamentos` ganha as colunas da parcela (parcela, gatilho, percentual,
--      prioridade, banco_pagador, idempotency_key). Cada linha com
--      idempotency_key = uma parcela de um pedido de pagamento ja enviado ao
--      Finance. Chave `<pedido_id>:<parcela>` unica (nunca duas contas para a
--      mesma parcela, B1).
--   2. Gatilho `a0_guard_pagamento_supply_so_pede`: sessao de usuario
--      (JWT authenticated/anon) nao aprova, nao agenda, nao paga, nao grava
--      valor pago/comprovante, e nao altera nem apaga parcela ja enviada ao
--      Finance. service_role (o recebedor do Finance, RB-009/RB-012) passa.
--   3. `solicitar_pagamento_pedido(...)` (RPC de Compras) + o interno
--      `registrar_pedido_pagamento(...)`: um pedido de pagamento por OC, com
--      todas as parcelas e o gatilho de cada uma (entrada; saldo do fabricado
--      so apos triagem aprovada no Estoki -- DD-48; liso: recebimento
--      conferido; gravacao externa: coleta liberada), favorecido por
--      REFERENCIA ao cadastro (fornecedor_id + CNPJ, nunca chave digitada),
--      empresa pagadora (a empresa da OC, B6), banco pagador, centro de custo,
--      prioridade urgente/diaria. Sai na `integration_outbox` (fila que o
--      Supply ja tem) como `pagamento.solicitado`, idempotente por OC.
--      Destino `env:FINANCE_INBOX_URL`: o worker `process-outbox` so entrega
--      quando o secret existir, assinado como o kit de eventos (RB-004,
--      promo-tarefas): sem `PROMO_EVENTOS_WEBHOOK_SECRET_FINANCE` nao envia.
--      Envelope do kit: origem `supply`, `ids.supply_pedido_compra_id`.
--   4. `auto_create_pagamento_on_delivery` passa a gerar o PEDIDO de
--      pagamento (1 parcela, 100%, gatilho recebimento_conferido) quando a OC
--      e entregue sem pedido anterior.
--
-- Idempotente (IF NOT EXISTS / CREATE OR REPLACE / DROP ... IF EXISTS).
-- Reversao: DROP TRIGGER a0_guard_pagamento_supply_so_pede; DROP FUNCTION das
-- 3 funcoes novas; recriar auto_create_pagamento_on_delivery de 20261113122251.
-- ============================================================================

-- 1. Colunas da parcela -------------------------------------------------------
ALTER TABLE public.pagamentos
  ADD COLUMN IF NOT EXISTS parcela smallint,
  ADD COLUMN IF NOT EXISTS gatilho text,
  ADD COLUMN IF NOT EXISTS percentual numeric(5,2),
  ADD COLUMN IF NOT EXISTS prioridade text,
  ADD COLUMN IF NOT EXISTS banco_pagador text,
  ADD COLUMN IF NOT EXISTS idempotency_key text;

COMMENT ON COLUMN public.pagamentos.gatilho IS
  'RB-008: quando a parcela pode ser paga. entrada | triagem_aprovada (saldo do fabricado, DD-48) | recebimento_conferido (liso) | coleta_liberada (gravacao externa).';
COMMENT ON COLUMN public.pagamentos.idempotency_key IS
  'RB-008: <pedido_id>:<parcela>. Preenchida = parcela ja pedida ao Finance; so o Finance (service_role) altera.';

DO $col$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'pagamentos_gatilho_check') THEN
    ALTER TABLE public.pagamentos ADD CONSTRAINT pagamentos_gatilho_check
      CHECK (gatilho IS NULL OR gatilho IN ('entrada', 'triagem_aprovada', 'recebimento_conferido', 'coleta_liberada'));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'pagamentos_prioridade_check') THEN
    ALTER TABLE public.pagamentos ADD CONSTRAINT pagamentos_prioridade_check
      CHECK (prioridade IS NULL OR prioridade IN ('urgente', 'diaria'));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'pagamentos_parcela_check') THEN
    ALTER TABLE public.pagamentos ADD CONSTRAINT pagamentos_parcela_check
      CHECK (parcela IS NULL OR parcela BETWEEN 1 AND 12);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'pagamentos_percentual_check') THEN
    ALTER TABLE public.pagamentos ADD CONSTRAINT pagamentos_percentual_check
      CHECK (percentual IS NULL OR (percentual > 0 AND percentual <= 100));
  END IF;
END $col$;

CREATE UNIQUE INDEX IF NOT EXISTS uq_pagamentos_pedido_parcela
  ON public.pagamentos (pedido_id, parcela) WHERE parcela IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uq_pagamentos_idempotency_key
  ON public.pagamentos (idempotency_key) WHERE idempotency_key IS NOT NULL;
-- Um evento por chave na fila (pagamento.solicitado:<pedido_id>).
CREATE UNIQUE INDEX IF NOT EXISTS uq_integration_outbox_idempotency_key
  ON public.integration_outbox ((payload ->> 'idempotency_key'))
  WHERE payload ? 'idempotency_key';

-- 2. Trava: o Supply so pede ---------------------------------------------------
CREATE OR REPLACE FUNCTION public.guard_pagamento_supply_so_pede()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $fn$
DECLARE
  -- Mesmo calculo do auth.role() de producao, sem depender da versao dele.
  v_papel text := COALESCE(
    NULLIF(current_setting('request.jwt.claim.role', true), ''),
    NULLIF(current_setting('request.jwt.claims', true), '')::jsonb ->> 'role',
    ''
  );
  c_msg constant text := 'Aprovar, agendar e pagar fornecedor é do Financeiro (Promo Finance). O Supply só pede o pagamento.';
BEGIN
  -- So sessao de usuario e barrada. service_role (recebedor do Finance) e
  -- sessao sem JWT (cron, migration, gatilho de sistema) passam.
  IF v_papel NOT IN ('authenticated', 'anon') THEN
    RETURN COALESCE(NEW, OLD);
  END IF;

  IF TG_OP = 'DELETE' THEN
    IF OLD.idempotency_key IS NOT NULL THEN
      RAISE EXCEPTION 'Parcela % já pedida ao Financeiro não pode ser excluída pelo Supply.', OLD.idempotency_key
        USING ERRCODE = '42501';
    END IF;
    RETURN OLD;
  END IF;

  IF TG_OP = 'INSERT' THEN
    IF NEW.status IS DISTINCT FROM 'pendente'
       OR COALESCE(NEW.valor_pago, 0) <> 0
       OR NEW.data_pagamento IS NOT NULL
       OR NEW.aprovador_id IS NOT NULL
       OR NEW.data_aprovacao IS NOT NULL
       OR NEW.data_agendamento IS NOT NULL
       OR NEW.comprovante_url IS NOT NULL THEN
      RAISE EXCEPTION '%', c_msg USING ERRCODE = '42501';
    END IF;
    RETURN NEW;
  END IF;

  -- UPDATE
  IF OLD.idempotency_key IS NOT NULL
     AND (to_jsonb(NEW) - 'updated_at') IS DISTINCT FROM (to_jsonb(OLD) - 'updated_at') THEN
    RAISE EXCEPTION 'Parcela % já pedida ao Financeiro: só o Financeiro altera.', OLD.idempotency_key
      USING ERRCODE = '42501';
  END IF;

  IF (NEW.status IS DISTINCT FROM OLD.status AND NEW.status IN ('aprovado', 'agendado', 'pago', 'parcial'))
     OR NEW.valor_pago IS DISTINCT FROM OLD.valor_pago
     OR NEW.data_pagamento IS DISTINCT FROM OLD.data_pagamento
     OR NEW.aprovador_id IS DISTINCT FROM OLD.aprovador_id
     OR NEW.data_aprovacao IS DISTINCT FROM OLD.data_aprovacao
     OR NEW.data_agendamento IS DISTINCT FROM OLD.data_agendamento
     OR NEW.comprovante_url IS DISTINCT FROM OLD.comprovante_url THEN
    RAISE EXCEPTION '%', c_msg USING ERRCODE = '42501';
  END IF;

  RETURN NEW;
END;
$fn$;

DROP TRIGGER IF EXISTS a0_guard_pagamento_supply_so_pede ON public.pagamentos;
CREATE TRIGGER a0_guard_pagamento_supply_so_pede
  BEFORE INSERT OR UPDATE OR DELETE ON public.pagamentos
  FOR EACH ROW EXECUTE FUNCTION public.guard_pagamento_supply_so_pede();

-- 3a. Interno: monta as parcelas e enfileira pagamento.solicitado ---------------
-- Sem checagem de usuario: so e chamado pela RPC abaixo (que checa) e pelo
-- gatilho da entrega. Nenhum papel de cliente executa.
CREATE OR REPLACE FUNCTION public.registrar_pedido_pagamento(
  p_pedido_id uuid,
  p_parcelas jsonb,
  p_prioridade text,
  p_cost_center_id uuid,
  p_banco_pagador text,
  p_forma_pagamento text,
  p_solicitante uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $fn$
DECLARE
  v_ped public.pedidos%ROWTYPE;
  v_forn record;
  v_emp record;
  v_cc jsonb;  -- NULL quando a OC nao informa centro de custo
  v_chave text;
  v_existente jsonb;
  v_n integer;
  v_item jsonb;
  v_pct numeric;
  v_soma numeric := 0;
  v_entrada numeric := 0;
  v_tem_triagem boolean := false;
  v_gatilho text;
  v_venc date;
  v_k integer := 0;
  v_valor numeric;
  v_acum numeric := 0;
  v_pag_id uuid;
  v_numero text;
  v_parcelas_evento jsonb := '[]'::jsonb;
  v_evento_id uuid := gen_random_uuid();
  v_banco text := NULLIF(btrim(p_banco_pagador), '');
BEGIN
  SELECT * INTO v_ped FROM public.pedidos WHERE id = p_pedido_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Pedido de compra % não encontrado.', p_pedido_id USING ERRCODE = 'P0002';
  END IF;

  -- Idempotente por OC: pedir de novo devolve o que ja foi pedido.
  v_chave := 'pagamento.solicitado:' || v_ped.id::text;
  SELECT o.payload INTO v_existente
    FROM public.integration_outbox o
   WHERE o.payload ->> 'idempotency_key' = v_chave
   LIMIT 1;
  IF v_existente IS NOT NULL THEN
    RETURN jsonb_build_object(
      'evento_id', v_existente ->> 'evento_id',
      'ja_solicitado', true,
      'parcelas', v_existente #> '{dados,parcelas}'
    );
  END IF;

  IF v_ped.status = 'cancelado' THEN
    RAISE EXCEPTION 'Pedido % está cancelado: não gera pedido de pagamento.', v_ped.numero USING ERRCODE = '22023';
  END IF;
  IF COALESCE(v_ped.valor_total, 0) <= 0 THEN
    RAISE EXCEPTION 'Pedido % sem valor total: não há o que pagar.', v_ped.numero USING ERRCODE = '22023';
  END IF;
  IF EXISTS (SELECT 1 FROM public.pagamentos p
              WHERE p.pedido_id = v_ped.id AND p.status <> 'cancelado') THEN
    RAISE EXCEPTION 'Pedido % já tem pagamento registrado fora do pedido de pagamento: confira com o Financeiro.', v_ped.numero
      USING ERRCODE = '23505';
  END IF;

  IF COALESCE(p_prioridade, '') NOT IN ('urgente', 'diaria') THEN
    RAISE EXCEPTION 'Prioridade deve ser urgente ou diaria.' USING ERRCODE = '22023';
  END IF;
  IF p_forma_pagamento IS NOT NULL
     AND p_forma_pagamento NOT IN ('boleto', 'pix', 'transferencia', 'cartao', 'cheque') THEN
    RAISE EXCEPTION 'Forma de pagamento inválida: %.', p_forma_pagamento USING ERRCODE = '22023';
  END IF;

  IF p_parcelas IS NULL OR jsonb_typeof(p_parcelas) <> 'array' THEN
    RAISE EXCEPTION 'Informe as parcelas.' USING ERRCODE = '22023';
  END IF;
  v_n := jsonb_array_length(p_parcelas);
  IF v_n < 1 OR v_n > 12 THEN
    RAISE EXCEPTION 'O pedido de pagamento precisa de 1 a 12 parcelas (recebidas: %).', v_n USING ERRCODE = '22023';
  END IF;

  -- Validacao das parcelas antes de gravar qualquer coisa.
  FOR v_item IN SELECT value FROM jsonb_array_elements(p_parcelas) LOOP
    v_pct := (v_item ->> 'percentual')::numeric;
    v_gatilho := v_item ->> 'gatilho';
    IF v_pct IS NULL OR v_pct <= 0 OR v_pct > 100 THEN
      RAISE EXCEPTION 'Percentual de parcela inválido: %.', v_item ->> 'percentual' USING ERRCODE = '22023';
    END IF;
    IF COALESCE(v_gatilho, '') NOT IN ('entrada', 'triagem_aprovada', 'recebimento_conferido', 'coleta_liberada') THEN
      RAISE EXCEPTION 'Gatilho de parcela inválido: %.', COALESCE(v_gatilho, '(vazio)') USING ERRCODE = '22023';
    END IF;
    v_soma := v_soma + v_pct;
    IF v_gatilho = 'entrada' THEN v_entrada := v_entrada + v_pct; END IF;
    IF v_gatilho = 'triagem_aprovada' THEN v_tem_triagem := true; END IF;
  END LOOP;

  IF abs(v_soma - 100) > 0.01 THEN
    RAISE EXCEPTION 'As parcelas somam % por cento; precisam somar 100 por cento.', v_soma USING ERRCODE = '22023';
  END IF;
  -- RN-21/A3: fabricado paga ate 50% de sinal; o saldo so depois da triagem.
  IF v_tem_triagem AND v_entrada > 50 THEN
    RAISE EXCEPTION 'Fabricado: o sinal vai até 50%%; o saldo só após a triagem aprovada (DD-48).' USING ERRCODE = '22023';
  END IF;

  SELECT f.id, f.razao_social, f.cnpj INTO v_forn
    FROM public.fornecedores f WHERE f.id = v_ped.fornecedor_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Fornecedor do pedido % não encontrado no cadastro.', v_ped.numero USING ERRCODE = 'P0002';
  END IF;

  SELECT t.id, t.razao_social, t.nome_fantasia, t.cnpj, t.empresa_codigo INTO v_emp
    FROM public.tenants t WHERE t.id = v_ped.tenant_id;

  IF p_cost_center_id IS NOT NULL THEN
    SELECT jsonb_build_object('id', c.id, 'code', c.code, 'name', c.name) INTO v_cc
      FROM public.cost_centers c
     WHERE c.id = p_cost_center_id AND c.tenant_id = v_ped.tenant_id;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Centro de custo não pertence à empresa do pedido.' USING ERRCODE = '22023';
    END IF;
  END IF;

  -- Uma linha em pagamentos por parcela (status pendente = pedido ao Finance).
  FOR v_item IN SELECT value FROM jsonb_array_elements(p_parcelas) LOOP
    v_k := v_k + 1;
    v_pct := (v_item ->> 'percentual')::numeric;
    v_gatilho := v_item ->> 'gatilho';
    v_venc := NULLIF(v_item ->> 'vencimento', '')::date;
    IF v_k = v_n THEN
      v_valor := round(v_ped.valor_total - v_acum, 2);  -- a ultima leva o arredondamento
    ELSE
      v_valor := round(v_ped.valor_total * v_pct / 100, 2);
    END IF;
    v_acum := v_acum + v_valor;
    v_venc := COALESCE(v_venc, CASE WHEN v_gatilho = 'entrada' THEN CURRENT_DATE ELSE CURRENT_DATE + 30 END);

    v_numero := public.generate_sequential_number('PAG', 'pagamentos');
    INSERT INTO public.pagamentos (
      numero, pedido_id, fornecedor_id, valor, data_vencimento, status,
      organization_id, tenant_id, cost_center_id, forma_pagamento, created_by,
      parcela, gatilho, percentual, prioridade, banco_pagador, idempotency_key
    ) VALUES (
      v_numero, v_ped.id, v_ped.fornecedor_id, v_valor, v_venc, 'pendente',
      v_ped.organization_id, v_ped.tenant_id, p_cost_center_id, p_forma_pagamento, p_solicitante,
      v_k, v_gatilho, v_pct, p_prioridade, v_banco, v_ped.id::text || ':' || v_k::text
    )
    RETURNING id INTO v_pag_id;

    v_parcelas_evento := v_parcelas_evento || jsonb_build_object(
      'parcela', v_k,
      'idempotency_key', v_ped.id::text || ':' || v_k::text,
      'pagamento_id', v_pag_id,
      'numero', v_numero,
      'percentual', v_pct,
      'valor', v_valor,
      'gatilho', v_gatilho,
      'vencimento', v_venc
    );
  END LOOP;

  INSERT INTO public.integration_outbox (tenant_id, target, endpoint, payload, created_by)
  VALUES (
    v_ped.tenant_id,
    'finance',
    'env:FINANCE_INBOX_URL',
    jsonb_build_object(
      'evento_id', v_evento_id,
      'tipo', 'pagamento.solicitado',
      'versao', 1,
      'origem', 'supply',
      'ocorrido_em', now(),
      'ids', jsonb_build_object('supply_pedido_compra_id', v_ped.id::text),
      'idempotency_key', v_chave,
      'dados', jsonb_build_object(
        'compra', jsonb_build_object(
          'id', v_ped.id, 'numero', v_ped.numero,
          'valor_total', v_ped.valor_total,
          'moeda', COALESCE(v_ped.moeda, v_ped.currency)
        ),
        -- Favorecido por referencia ao cadastro: chave PIX/conta saem do
        -- cadastro validado do fornecedor, nunca deste evento (A10).
        'favorecido', jsonb_build_object(
          'tipo', 'fornecedor', 'fornecedor_id', v_forn.id,
          'cnpj', v_forn.cnpj, 'razao_social', v_forn.razao_social
        ),
        'empresa_pagadora', jsonb_build_object(
          'tenant_id', v_ped.tenant_id, 'cnpj', v_emp.cnpj,
          'razao_social', COALESCE(v_emp.razao_social, v_emp.nome_fantasia),
          'empresa_codigo', v_emp.empresa_codigo
        ),
        'banco_pagador', v_banco,
        'centro_custo', v_cc,
        'prioridade', p_prioridade,
        'forma_pagamento', p_forma_pagamento,
        -- Quem pede nao aprova: o Finance recusa aprovacao deste usuario.
        'solicitante_id', p_solicitante,
        'parcelas', v_parcelas_evento
      )
    ),
    p_solicitante
  );

  RETURN jsonb_build_object('evento_id', v_evento_id, 'ja_solicitado', false, 'parcelas', v_parcelas_evento);
END;
$fn$;

REVOKE ALL ON FUNCTION public.registrar_pedido_pagamento(uuid, jsonb, text, uuid, text, text, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.registrar_pedido_pagamento(uuid, jsonb, text, uuid, text, text, uuid) TO service_role;

-- 3b. RPC de Compras ----------------------------------------------------------
CREATE OR REPLACE FUNCTION public.solicitar_pagamento_pedido(
  p_pedido_id uuid,
  p_parcelas jsonb,
  p_prioridade text DEFAULT 'diaria',
  p_cost_center_id uuid DEFAULT NULL,
  p_banco_pagador text DEFAULT NULL,
  p_forma_pagamento text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $fn$
DECLARE
  v_uid uuid := auth.uid();
  v_tenant uuid;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Sessão obrigatória para pedir pagamento.' USING ERRCODE = '42501';
  END IF;

  SELECT p.tenant_id INTO v_tenant FROM public.pedidos p WHERE p.id = p_pedido_id;
  IF NOT FOUND OR NOT public.tenant_in_my_group(v_tenant) THEN
    RAISE EXCEPTION 'Pedido de compra não encontrado.' USING ERRCODE = '42501';
  END IF;

  IF NOT (public.has_role(v_uid, 'buyer'::app_role)
          OR public.has_role(v_uid, 'coordinator'::app_role)
          OR public.has_role(v_uid, 'admin'::app_role)) THEN
    RAISE EXCEPTION 'Só Compras (comprador, coordenador ou admin) pede pagamento ao Financeiro.' USING ERRCODE = '42501';
  END IF;

  RETURN public.registrar_pedido_pagamento(
    p_pedido_id, p_parcelas, p_prioridade, p_cost_center_id, p_banco_pagador, p_forma_pagamento, v_uid
  );
END;
$fn$;

REVOKE ALL ON FUNCTION public.solicitar_pagamento_pedido(uuid, jsonb, text, uuid, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.solicitar_pagamento_pedido(uuid, jsonb, text, uuid, text, text) TO authenticated, service_role;

-- 4. Entrega da OC gera o PEDIDO de pagamento ---------------------------------
CREATE OR REPLACE FUNCTION public.auto_create_pagamento_on_delivery()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $fn$
BEGIN
  IF NEW.status = 'entregue' AND OLD.status IS DISTINCT FROM 'entregue'
     AND NEW.fornecedor_id IS NOT NULL AND COALESCE(NEW.valor_total, 0) > 0
     AND NOT EXISTS (SELECT 1 FROM public.pagamentos WHERE pedido_id = NEW.id)
     AND NOT EXISTS (SELECT 1 FROM public.integration_outbox o
                      WHERE o.payload ->> 'idempotency_key' = 'pagamento.solicitado:' || NEW.id::text) THEN
    -- Liso sem pedido anterior: parcela unica liberada pelo recebimento.
    -- Solicitante NULL = sistema.
    PERFORM public.registrar_pedido_pagamento(
      NEW.id,
      '[{"percentual": 100, "gatilho": "recebimento_conferido"}]'::jsonb,
      'diaria', NULL, NULL, NULL, NULL
    );
  END IF;
  RETURN NEW;
END;
$fn$;
-- mantido: trg_auto_create_pagamento_on_delivery (AFTER UPDATE ON pedidos)

-- 5. Prova -------------------------------------------------------------------
DO $prova$
BEGIN
  IF (SELECT count(*) FROM information_schema.columns
       WHERE table_schema = 'public' AND table_name = 'pagamentos'
         AND column_name IN ('parcela', 'gatilho', 'percentual', 'prioridade', 'banco_pagador', 'idempotency_key')) <> 6 THEN
    RAISE EXCEPTION 'RB-008: colunas da parcela ausentes em pagamentos';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_trigger
                  WHERE tgrelid = 'public.pagamentos'::regclass
                    AND tgname = 'a0_guard_pagamento_supply_so_pede' AND NOT tgisinternal) THEN
    RAISE EXCEPTION 'RB-008: trava a0_guard_pagamento_supply_so_pede ausente';
  END IF;
  IF has_function_privilege('anon', 'public.solicitar_pagamento_pedido(uuid, jsonb, text, uuid, text, text)', 'EXECUTE')
     OR has_function_privilege('authenticated', 'public.registrar_pedido_pagamento(uuid, jsonb, text, uuid, text, text, uuid)', 'EXECUTE')
     OR has_function_privilege('anon', 'public.registrar_pedido_pagamento(uuid, jsonb, text, uuid, text, text, uuid)', 'EXECUTE') THEN
    RAISE EXCEPTION 'RB-008: privilegio de execucao aberto demais';
  END IF;
  IF NOT has_function_privilege('authenticated', 'public.solicitar_pagamento_pedido(uuid, jsonb, text, uuid, text, text)', 'EXECUTE') THEN
    RAISE EXCEPTION 'RB-008: Compras sem acesso a solicitar_pagamento_pedido';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
              WHERE n.nspname = 'public'
                AND p.proname IN ('registrar_pedido_pagamento', 'solicitar_pagamento_pedido', 'auto_create_pagamento_on_delivery')
                AND (NOT p.prosecdef OR NOT EXISTS (SELECT 1 FROM unnest(p.proconfig) c WHERE c LIKE 'search_path=%'))) THEN
    RAISE EXCEPTION 'RB-008: funcao SECURITY DEFINER sem search_path';
  END IF;
  RAISE NOTICE 'RB-008: Supply so pede pagamento; pagamento.solicitado na integration_outbox.';
END $prova$;
