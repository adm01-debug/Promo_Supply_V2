-- ============================================================================
-- RB-013 — O Supply recebe `pagamento.efetuado` e entrega o comprovante ao
-- fornecedor UMA VEZ SO (regra B2), contando o prazo de producao do pagamento
-- quando pago antes (regra B5).
--
-- Causa (06/12/2026, REGRAS-PAGAMENTO-FORNECEDOR B2/B5):
--   * Bitrix/n8n mandava o mesmo comprovante duas vezes pelo numero comercial
--     (N2-125 + N2-126). Quem fala com o fornecedor e o Compras, nao o Finance.
--   * O Finance (RB-012, Promo_Finance_V2#895) publica `pagamento.efetuado` com o
--     comprovante, assinado com o segredo PROMO_EVENTOS_SUPPLY; o Supply ainda nao
--     tinha receptor, tabela de entrada nem lugar na OC para o comprovante.
--
-- O que muda:
--   1. `evento_inbox` (mesmo desenho do kit promo-tarefas, RB-004): uma linha por
--      `evento_id`. Reenvio do mesmo evento nao reprocessa (1a trava).
--   2. `comprovantes_fornecedor`: um comprovante por PARCELA paga, ligado a OC
--      (`pedido_id`), a parcela (`pagamento_id`) e ao fornecedor. Unico por
--      `evento_id` e por `chave_idempotencia` (2a trava: o Finance nunca manda
--      2 eventos para a mesma parcela, mas se mandar nasce 1 comprovante so).
--      `envio_status`: aguardando_arquivo -> pendente_envio -> enviado. E a
--      "tarefa Enviar comprovante" (R-02) enquanto o gateway do Zapp (RB-048) e o
--      quadro de Compras (RB-025) nao existem; "enviado" e terminal (trigger).
--   3. `registrar_pagamento_efetuado(...)` (so service_role, chamada pela edge
--      `eventos-inbox`): na MESMA transacao grava a inbox, marca a parcela de
--      `pagamentos` como paga, cria o comprovante e, se a parcela e a entrada
--      de uma OC ainda nao despachada, abre o prazo de producao (B5).
--      `anexar_arquivo_comprovante(...)`: guarda o caminho do arquivo ja baixado
--      e conferido (sha256/tamanho) pela edge; o primeiro arquivo vale e nao e
--      trocado; so ai o comprador e avisado (notifications), uma vez.
--   4. `marcar_comprovante_enviado(...)`: Compras registra que enviou pelo Zapp;
--      segunda chamada nao muda nada. SECURITY INVOKER (RLS + trigger).
--   5. `pedidos.producao_inicio_em/_origem`: marco do prazo de producao. Quem
--      gravar o aceite do fornecedor deve usar `COALESCE` (o primeiro marco vale).
--   6. Policy de leitura do bucket `comprovantes` para quem enxerga o comprovante
--      (comprador/coordenador/admin/financeiro do grupo): so objetos registrados.
--
-- Idempotente (IF NOT EXISTS / CREATE OR REPLACE / DROP ... IF EXISTS).
-- Reversao: supabase/rollbacks/20261210200000_revert_pagamento_efetuado_comprovante_fornecedor.sql
-- ============================================================================

-- 1. Inbox de eventos (kit promo-tarefas, RB-004) ------------------------------
CREATE TABLE IF NOT EXISTS public.evento_inbox (
  evento_id     uuid PRIMARY KEY,
  tipo          text NOT NULL,
  origem        text,
  ocorrido_em   timestamptz,
  ids           jsonb NOT NULL DEFAULT '{}'::jsonb,
  dados         jsonb NOT NULL DEFAULT '{}'::jsonb,
  recebido_em   timestamptz NOT NULL DEFAULT now(),
  processado_em timestamptz
);
CREATE INDEX IF NOT EXISTS evento_inbox_tipo_idx ON public.evento_inbox (tipo, recebido_em);

ALTER TABLE public.evento_inbox ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.evento_inbox FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.evento_inbox TO service_role;
-- Sem policy para anon/authenticated = nenhuma linha; service_role ignora RLS.

-- 2. Marco do prazo de producao (B5) -------------------------------------------
ALTER TABLE public.pedidos
  ADD COLUMN IF NOT EXISTS producao_inicio_em timestamptz,
  ADD COLUMN IF NOT EXISTS producao_inicio_origem text;

DO $chk$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'pedidos_producao_inicio_origem_check') THEN
    ALTER TABLE public.pedidos ADD CONSTRAINT pedidos_producao_inicio_origem_check
      CHECK (producao_inicio_origem IS NULL OR producao_inicio_origem IN ('aceite_fornecedor', 'pagamento_confirmado'));
  END IF;
END $chk$;

COMMENT ON COLUMN public.pedidos.producao_inicio_em IS
  'RB-013/B5: de quando conta o prazo de producao. Aceite do fornecedor; se a OC foi paga antes (entrada confirmada pelo Finance), a confirmacao do pagamento. O primeiro marco vale: quem grava use COALESCE.';
COMMENT ON COLUMN public.pedidos.producao_inicio_origem IS
  'RB-013/B5: aceite_fornecedor | pagamento_confirmado.';

-- 3. Comprovante por parcela paga ----------------------------------------------
CREATE TABLE IF NOT EXISTS public.comprovantes_fornecedor (
  id                       uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id                uuid NOT NULL,
  pedido_id                uuid NOT NULL REFERENCES public.pedidos(id),
  pagamento_id             uuid REFERENCES public.pagamentos(id),
  fornecedor_id            uuid NOT NULL,
  evento_id                uuid NOT NULL UNIQUE REFERENCES public.evento_inbox(evento_id),
  chave_idempotencia       text NOT NULL UNIQUE,
  parcela                  smallint NOT NULL CHECK (parcela BETWEEN 1 AND 12),
  total_parcelas           smallint NOT NULL CHECK (total_parcelas BETWEEN 1 AND 12),
  valor                    numeric(14,2) NOT NULL CHECK (valor > 0),
  valor_solicitado         numeric(14,2) NOT NULL CHECK (valor_solicitado > 0),
  data_pagamento           date NOT NULL,
  meio                     text NOT NULL,
  pago_em                  timestamptz NOT NULL,
  finance_conta_pagar_id   uuid NOT NULL,
  finance_transferencia_id uuid NOT NULL,
  arquivo_bucket           text NOT NULL DEFAULT 'comprovantes',
  arquivo_caminho          text,
  arquivo_mime             text,
  arquivo_bytes            bigint,
  arquivo_sha256           text,
  arquivo_baixado_em       timestamptz,
  arquivo_erro             text,
  envio_status             text NOT NULL DEFAULT 'aguardando_arquivo'
                           CHECK (envio_status IN ('aguardando_arquivo', 'pendente_envio', 'enviado')),
  enviado_em               timestamptz,
  enviado_por              uuid,
  envio_canal              text CHECK (envio_canal IS NULL OR envio_canal IN ('zapp_manual', 'zapp_gateway')),
  created_at               timestamptz NOT NULL DEFAULT now(),
  updated_at               timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT comprovantes_fornecedor_enviado_completo CHECK (
    envio_status <> 'enviado' OR (arquivo_caminho IS NOT NULL AND enviado_em IS NOT NULL AND envio_canal IS NOT NULL)
  ),
  CONSTRAINT comprovantes_fornecedor_pendente_tem_arquivo CHECK (
    envio_status = 'aguardando_arquivo' OR arquivo_caminho IS NOT NULL
  )
);
CREATE INDEX IF NOT EXISTS comprovantes_fornecedor_pedido_idx ON public.comprovantes_fornecedor (pedido_id);
CREATE INDEX IF NOT EXISTS comprovantes_fornecedor_pendentes_idx
  ON public.comprovantes_fornecedor (tenant_id) WHERE envio_status = 'pendente_envio';

-- Privilegios: o app so le; a unica escrita dele e marcar "enviado" (4 colunas),
-- e o trigger abaixo limita ate isso a transicao pendente_envio -> enviado.
ALTER TABLE public.comprovantes_fornecedor ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.comprovantes_fornecedor FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.comprovantes_fornecedor TO authenticated;
GRANT UPDATE (envio_status, enviado_em, enviado_por, envio_canal) ON public.comprovantes_fornecedor TO authenticated;
GRANT ALL ON public.comprovantes_fornecedor TO service_role;

DROP POLICY IF EXISTS tenant_isolation_comprovantes_fornecedor ON public.comprovantes_fornecedor;
CREATE POLICY tenant_isolation_comprovantes_fornecedor ON public.comprovantes_fornecedor
  AS RESTRICTIVE FOR ALL TO authenticated
  USING (public.tenant_in_my_group(tenant_id)) WITH CHECK (public.tenant_in_my_group(tenant_id));

DROP POLICY IF EXISTS comprovantes_fornecedor_leitura ON public.comprovantes_fornecedor;
CREATE POLICY comprovantes_fornecedor_leitura ON public.comprovantes_fornecedor
  FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'buyer'::public.app_role)
      OR public.has_role(auth.uid(), 'coordinator'::public.app_role)
      OR public.has_role(auth.uid(), 'admin'::public.app_role)
      OR public.has_role(auth.uid(), 'finance'::public.app_role));

DROP POLICY IF EXISTS comprovantes_fornecedor_marcar_enviado ON public.comprovantes_fornecedor;
CREATE POLICY comprovantes_fornecedor_marcar_enviado ON public.comprovantes_fornecedor
  FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(), 'buyer'::public.app_role)
      OR public.has_role(auth.uid(), 'coordinator'::public.app_role)
      OR public.has_role(auth.uid(), 'admin'::public.app_role))
  WITH CHECK (public.has_role(auth.uid(), 'buyer'::public.app_role)
      OR public.has_role(auth.uid(), 'coordinator'::public.app_role)
      OR public.has_role(auth.uid(), 'admin'::public.app_role));

-- "Uma vez so": enviado e terminal para qualquer papel; usuario de sessao so faz
-- pendente_envio -> enviado, e o carimbo (quem/quando/canal) e do servidor.
CREATE OR REPLACE FUNCTION public.guard_comprovante_fornecedor_envio()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_catalog, pg_temp
AS $fn$
DECLARE
  v_papel text := COALESCE(
    NULLIF(current_setting('request.jwt.claim.role', true), ''),
    NULLIF(current_setting('request.jwt.claims', true), '')::jsonb ->> 'role',
    ''
  );
BEGIN
  NEW.updated_at := now();

  IF OLD.envio_status = 'enviado'
     AND (NEW.envio_status, NEW.enviado_em, NEW.enviado_por, NEW.envio_canal)
         IS DISTINCT FROM (OLD.envio_status, OLD.enviado_em, OLD.enviado_por, OLD.envio_canal) THEN
    RAISE EXCEPTION 'Comprovante já enviado ao fornecedor: o envio é uma vez só e não se altera.'
      USING ERRCODE = '42501';
  END IF;

  IF v_papel IN ('authenticated', 'anon')
     AND (NEW.envio_status, NEW.enviado_em, NEW.enviado_por, NEW.envio_canal)
         IS DISTINCT FROM (OLD.envio_status, OLD.enviado_em, OLD.enviado_por, OLD.envio_canal) THEN
    IF OLD.envio_status <> 'pendente_envio' OR NEW.envio_status <> 'enviado' THEN
      RAISE EXCEPTION 'Só um comprovante com arquivo (pendente de envio) pode ser marcado como enviado.'
        USING ERRCODE = '42501';
    END IF;
    NEW.enviado_em := now();
    NEW.enviado_por := auth.uid();
    NEW.envio_canal := 'zapp_manual';
  END IF;
  RETURN NEW;
END;
$fn$;

DROP TRIGGER IF EXISTS a0_guard_comprovante_fornecedor_envio ON public.comprovantes_fornecedor;
CREATE TRIGGER a0_guard_comprovante_fornecedor_envio
  BEFORE UPDATE ON public.comprovantes_fornecedor
  FOR EACH ROW EXECUTE FUNCTION public.guard_comprovante_fornecedor_envio();

-- Leitura do arquivo: so de objeto registrado em comprovantes_fornecedor, e a RLS
-- da tabela (grupo + papel) decide quem o enxerga. A escrita e da edge (service_role).
DROP POLICY IF EXISTS "storage_comprovante_fornecedor_select" ON storage.objects;
CREATE POLICY "storage_comprovante_fornecedor_select" ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'comprovantes'
    AND EXISTS (SELECT 1 FROM public.comprovantes_fornecedor c WHERE c.arquivo_caminho = storage.objects.name)
  );

-- 4a. Receber o evento (edge `eventos-inbox`, service_role) --------------------
CREATE OR REPLACE FUNCTION public.registrar_pagamento_efetuado(
  p_evento_id uuid,
  p_origem text,
  p_ocorrido_em timestamptz,
  p_ids jsonb,
  p_dados jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SET search_path = public, pg_catalog, pg_temp
AS $fn$
DECLARE
  c_prefixo constant text := 'pagamento.efetuado:';
  v_ped record;
  v_pag record;
  v_comp record;
  v_id uuid;
  v_chave text := p_dados ->> 'idempotency_key';
  v_parcela_chave text;
BEGIN
  -- 1a trava: o mesmo evento_id nunca e processado 2x.
  INSERT INTO public.evento_inbox (evento_id, tipo, origem, ocorrido_em, ids, dados)
  VALUES (p_evento_id, 'pagamento.efetuado', p_origem, p_ocorrido_em,
          COALESCE(p_ids, '{}'::jsonb), COALESCE(p_dados, '{}'::jsonb))
  ON CONFLICT (evento_id) DO NOTHING;
  IF NOT FOUND THEN
    SELECT c.* INTO v_comp FROM public.comprovantes_fornecedor c WHERE c.evento_id = p_evento_id;
    RETURN jsonb_build_object(
      'repetido', true,
      'comprovante_id', v_comp.id, 'pedido_id', v_comp.pedido_id, 'tenant_id', v_comp.tenant_id,
      'envio_status', v_comp.envio_status, 'arquivo_pendente', v_comp.id IS NOT NULL AND v_comp.arquivo_caminho IS NULL
    );
  END IF;

  SELECT p.id, p.tenant_id, p.fornecedor_id, p.status INTO v_ped
    FROM public.pedidos p WHERE p.id = (p_ids ->> 'supply_pedido_compra_id')::uuid FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'pedido_desconhecido: OC % nao existe no Supply.', p_ids ->> 'supply_pedido_compra_id'
      USING ERRCODE = 'P0002';
  END IF;

  IF v_chave IS NULL OR left(v_chave, length(c_prefixo)) <> c_prefixo THEN
    RAISE EXCEPTION 'parcela_desconhecida: idempotency_key fora do padrao pagamento.efetuado:<parcela>.'
      USING ERRCODE = 'P0002';
  END IF;
  v_parcela_chave := substr(v_chave, length(c_prefixo) + 1);

  SELECT g.id, g.parcela, g.gatilho, g.status INTO v_pag
    FROM public.pagamentos g
   WHERE g.pedido_id = v_ped.id AND g.idempotency_key = v_parcela_chave;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'parcela_desconhecida: a OC % nao tem a parcela %.', v_ped.id, v_parcela_chave
      USING ERRCODE = 'P0002';
  END IF;
  IF (p_ids ->> 'supply_pagamento_id') IS NOT NULL AND (p_ids ->> 'supply_pagamento_id')::uuid <> v_pag.id THEN
    RAISE EXCEPTION 'pagamento_divergente: supply_pagamento_id nao e o da parcela %.', v_parcela_chave
      USING ERRCODE = '22023';
  END IF;
  IF (p_dados ->> 'parcela')::int <> v_pag.parcela THEN
    RAISE EXCEPTION 'pagamento_divergente: parcela do evento difere da parcela % da OC.', v_parcela_chave
      USING ERRCODE = '22023';
  END IF;

  -- 2a trava: um comprovante por parcela, mesmo que cheguem 2 eventos diferentes.
  INSERT INTO public.comprovantes_fornecedor (
    tenant_id, pedido_id, pagamento_id, fornecedor_id, evento_id, chave_idempotencia,
    parcela, total_parcelas, valor, valor_solicitado, data_pagamento, meio, pago_em,
    finance_conta_pagar_id, finance_transferencia_id
  ) VALUES (
    v_ped.tenant_id, v_ped.id, v_pag.id, v_ped.fornecedor_id, p_evento_id, v_chave,
    (p_dados ->> 'parcela')::smallint, (p_dados ->> 'total_parcelas')::smallint,
    (p_dados ->> 'valor')::numeric, (p_dados ->> 'valor_solicitado')::numeric,
    (p_dados ->> 'data_pagamento')::date, p_dados ->> 'meio', p_ocorrido_em,
    (p_ids ->> 'finance_conta_pagar_id')::uuid, (p_ids ->> 'finance_transferencia_id')::uuid
  )
  ON CONFLICT (chave_idempotencia) DO NOTHING
  RETURNING id INTO v_id;

  UPDATE public.evento_inbox SET processado_em = now() WHERE evento_id = p_evento_id;

  IF v_id IS NULL THEN
    SELECT c.* INTO v_comp FROM public.comprovantes_fornecedor c WHERE c.chave_idempotencia = v_chave;
    RETURN jsonb_build_object(
      'repetido', true, 'motivo', 'mesma_parcela',
      'comprovante_id', v_comp.id, 'pedido_id', v_comp.pedido_id, 'tenant_id', v_comp.tenant_id,
      'envio_status', v_comp.envio_status, 'arquivo_pendente', v_comp.arquivo_caminho IS NULL
    );
  END IF;

  -- A parcela vira paga com o que o Finance efetivamente transferiu.
  UPDATE public.pagamentos
     SET status = 'pago',
         valor_pago = (p_dados ->> 'valor')::numeric,
         data_pagamento = (p_dados ->> 'data_pagamento')::date
   WHERE id = v_pag.id AND status IN ('pendente', 'aprovado', 'agendado', 'atrasado', 'parcial');

  -- B5: pago antes (entrada confirmada com a OC ainda nao despachada) -> o prazo de
  -- producao conta da confirmacao do pagamento. O primeiro marco vale.
  IF v_pag.gatilho = 'entrada' AND v_ped.status IN ('pendente', 'aprovado') THEN
    UPDATE public.pedidos
       SET producao_inicio_em = p_ocorrido_em, producao_inicio_origem = 'pagamento_confirmado'
     WHERE id = v_ped.id AND producao_inicio_em IS NULL;
  END IF;

  RETURN jsonb_build_object(
    'repetido', false, 'comprovante_id', v_id, 'pedido_id', v_ped.id, 'tenant_id', v_ped.tenant_id,
    'envio_status', 'aguardando_arquivo', 'arquivo_pendente', true
  );
END;
$fn$;

-- 4b. Guardar o arquivo ja baixado e conferido (edge, service_role) ------------
CREATE OR REPLACE FUNCTION public.anexar_arquivo_comprovante(
  p_comprovante_id uuid,
  p_caminho text,
  p_mime text,
  p_bytes bigint,
  p_sha256 text
)
RETURNS jsonb
LANGUAGE plpgsql
SET search_path = public, pg_catalog, pg_temp
AS $fn$
DECLARE
  v_c public.comprovantes_fornecedor%ROWTYPE;
  v_ped record;
BEGIN
  -- O primeiro arquivo guardado vale; reprocessamento nao o troca.
  UPDATE public.comprovantes_fornecedor c
     SET arquivo_caminho = p_caminho, arquivo_mime = p_mime, arquivo_bytes = p_bytes,
         arquivo_sha256 = p_sha256, arquivo_baixado_em = now(), arquivo_erro = NULL,
         envio_status = CASE WHEN c.envio_status = 'aguardando_arquivo' THEN 'pendente_envio' ELSE c.envio_status END
   WHERE c.id = p_comprovante_id AND c.arquivo_caminho IS NULL
  RETURNING c.* INTO v_c;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('anexado', false);
  END IF;

  -- O comprovante aparece na parcela da OC (tela de pagamento).
  UPDATE public.pagamentos SET comprovante_url = p_caminho
   WHERE id = v_c.pagamento_id AND comprovante_url IS NULL;

  -- A tarefa "Enviar comprovante": um aviso ao comprador da OC, so no 1o anexo.
  SELECT p.numero, p.comprador_id INTO v_ped FROM public.pedidos p WHERE p.id = v_c.pedido_id;
  IF v_ped.comprador_id IS NOT NULL THEN
    INSERT INTO public.notifications (user_id, type, title, message, priority, data, action_url, action_label, tenant_id)
    VALUES (
      v_ped.comprador_id, 'comprovante_pagamento_a_enviar', 'Enviar comprovante ao fornecedor',
      'OC ' || v_ped.numero || ': pagamento da parcela ' || v_c.parcela || '/' || v_c.total_parcelas
        || ' confirmado pelo Financeiro. Envie o comprovante ao fornecedor pelo Zapp (uma vez) e marque como enviado na OC.',
      'high',
      jsonb_build_object('comprovante_id', v_c.id, 'pedido_id', v_c.pedido_id, 'parcela', v_c.parcela),
      '/pedidos', 'Abrir pedidos', v_c.tenant_id
    );
  END IF;

  RETURN jsonb_build_object('anexado', true, 'envio_status', v_c.envio_status);
END;
$fn$;

-- 4c. Falha ao baixar/conferir: fica visivel na linha, sem tarefa ----------------
CREATE OR REPLACE FUNCTION public.registrar_falha_arquivo_comprovante(p_comprovante_id uuid, p_erro text)
RETURNS void
LANGUAGE sql
SET search_path = public, pg_catalog, pg_temp
AS $fn$
  UPDATE public.comprovantes_fornecedor
     SET arquivo_erro = left(COALESCE(p_erro, 'desconhecido'), 500)
   WHERE id = p_comprovante_id AND arquivo_caminho IS NULL;
$fn$;

-- 5. Compras marca "enviado ao fornecedor" (uma vez) ----------------------------
CREATE OR REPLACE FUNCTION public.marcar_comprovante_enviado(p_comprovante_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SET search_path = public, pg_catalog, pg_temp
AS $fn$
DECLARE
  v_uid uuid := auth.uid();
  v_c public.comprovantes_fornecedor%ROWTYPE;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Sessão obrigatória.' USING ERRCODE = '42501';
  END IF;
  IF NOT (public.has_role(v_uid, 'buyer'::public.app_role)
          OR public.has_role(v_uid, 'coordinator'::public.app_role)
          OR public.has_role(v_uid, 'admin'::public.app_role)) THEN
    RAISE EXCEPTION 'Só Compras (comprador, coordenador ou admin) envia o comprovante ao fornecedor.' USING ERRCODE = '42501';
  END IF;

  -- Invoker: a RLS esconde o que nao e do grupo do usuario; o trigger carimba quem/quando.
  UPDATE public.comprovantes_fornecedor
     SET envio_status = 'enviado', enviado_em = now(), enviado_por = v_uid, envio_canal = 'zapp_manual'
   WHERE id = p_comprovante_id AND envio_status = 'pendente_envio'
  RETURNING * INTO v_c;
  IF FOUND THEN
    RETURN jsonb_build_object('ja_enviado', false, 'enviado_em', v_c.enviado_em);
  END IF;

  SELECT c.* INTO v_c FROM public.comprovantes_fornecedor c WHERE c.id = p_comprovante_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Comprovante não encontrado.' USING ERRCODE = '42501';
  END IF;
  IF v_c.envio_status = 'enviado' THEN
    RETURN jsonb_build_object('ja_enviado', true, 'enviado_em', v_c.enviado_em);
  END IF;
  RAISE EXCEPTION 'O arquivo do comprovante ainda não chegou do Financeiro.' USING ERRCODE = '22023';
END;
$fn$;

-- 6. Privilegios das funcoes ------------------------------------------------------
REVOKE ALL ON FUNCTION public.registrar_pagamento_efetuado(uuid, text, timestamptz, jsonb, jsonb) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.anexar_arquivo_comprovante(uuid, text, text, bigint, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.registrar_falha_arquivo_comprovante(uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.registrar_pagamento_efetuado(uuid, text, timestamptz, jsonb, jsonb) TO service_role;
GRANT EXECUTE ON FUNCTION public.anexar_arquivo_comprovante(uuid, text, text, bigint, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.registrar_falha_arquivo_comprovante(uuid, text) TO service_role;
REVOKE ALL ON FUNCTION public.marcar_comprovante_enviado(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.marcar_comprovante_enviado(uuid) TO authenticated, service_role;
REVOKE ALL ON FUNCTION public.guard_comprovante_fornecedor_envio() FROM PUBLIC, anon, authenticated;

-- 7. Prova -------------------------------------------------------------------------
DO $prova$
BEGIN
  IF NOT (SELECT relrowsecurity FROM pg_class WHERE oid = 'public.comprovantes_fornecedor'::regclass)
     OR NOT (SELECT relrowsecurity FROM pg_class WHERE oid = 'public.evento_inbox'::regclass) THEN
    RAISE EXCEPTION 'RB-013: RLS desligada em comprovantes_fornecedor/evento_inbox';
  END IF;
  IF has_table_privilege('anon', 'public.comprovantes_fornecedor', 'SELECT')
     OR has_table_privilege('authenticated', 'public.comprovantes_fornecedor', 'INSERT')
     OR has_table_privilege('authenticated', 'public.comprovantes_fornecedor', 'DELETE')
     OR has_table_privilege('authenticated', 'public.evento_inbox', 'SELECT')
     OR has_table_privilege('anon', 'public.evento_inbox', 'SELECT') THEN
    RAISE EXCEPTION 'RB-013: privilegio de tabela aberto demais';
  END IF;
  IF has_function_privilege('anon', 'public.registrar_pagamento_efetuado(uuid, text, timestamptz, jsonb, jsonb)', 'EXECUTE')
     OR has_function_privilege('authenticated', 'public.registrar_pagamento_efetuado(uuid, text, timestamptz, jsonb, jsonb)', 'EXECUTE')
     OR has_function_privilege('authenticated', 'public.anexar_arquivo_comprovante(uuid, text, text, bigint, text)', 'EXECUTE')
     OR has_function_privilege('authenticated', 'public.registrar_falha_arquivo_comprovante(uuid, text)', 'EXECUTE')
     OR has_function_privilege('anon', 'public.marcar_comprovante_enviado(uuid)', 'EXECUTE') THEN
    RAISE EXCEPTION 'RB-013: privilegio de execucao aberto demais';
  END IF;
  IF NOT has_function_privilege('authenticated', 'public.marcar_comprovante_enviado(uuid)', 'EXECUTE')
     OR NOT has_function_privilege('service_role', 'public.registrar_pagamento_efetuado(uuid, text, timestamptz, jsonb, jsonb)', 'EXECUTE') THEN
    RAISE EXCEPTION 'RB-013: execucao negada a quem deveria ter';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
              WHERE n.nspname = 'public' AND p.prosecdef
                AND p.proname IN ('registrar_pagamento_efetuado', 'anexar_arquivo_comprovante',
                                  'registrar_falha_arquivo_comprovante', 'marcar_comprovante_enviado',
                                  'guard_comprovante_fornecedor_envio')) THEN
    RAISE EXCEPTION 'RB-013: funcao nova nao deveria ser SECURITY DEFINER (entraria no drift do baseline)';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgrelid = 'public.comprovantes_fornecedor'::regclass
                  AND tgname = 'a0_guard_comprovante_fornecedor_envio' AND NOT tgisinternal) THEN
    RAISE EXCEPTION 'RB-013: trava do envio ausente';
  END IF;
  RAISE NOTICE 'RB-013: pagamento.efetuado -> comprovante por parcela, envio uma vez so, prazo B5.';
END $prova$;
