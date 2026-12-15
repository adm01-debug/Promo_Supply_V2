-- ============================================================================
-- Outbox do kit <-> despachante: `compra.emitida` e `pagamento.solicitado`
-- deixam de viajar por `integration_outbox` e passam a usar a outbox do kit
-- `promo-tarefas`, entregue pela edge `eventos-despachante` que faltava aqui.
--
-- PROBLEMA (medido em 15/12/2026, so leitura no canonico lmypcdfsrgfftzhxawao)
--   * `evento_destinos`, `outbox`, `outbox_entregas`, `evento_inbox`,
--     `evento_publicacao_falha` e `integration_outbox`: 0 linhas cada. O
--     barramento do kit nunca carregou um evento neste projeto.
--   * nenhum dos 44 jobs de `cron.job` chamava `eventos-despachante` -- a funcao
--     nunca existiu aqui. `outbox-worker-1min` (jobid 18, */15) chama
--     `process-outbox`, que drena `integration_outbox`.
--   * `public.publicar_compra_emitida()` (20261213190000) e
--     `public.registrar_pedido_pagamento()` (20261207010000) escreviam em
--     `integration_outbox` com rota hardcoded (inbox do Estoki no codigo e
--     `env:FINANCE_INBOX_URL`) e idempotencia em `payload->>'idempotency_key'`.
--   Efeito: os dois eventos da malha nao tinham assinatura HMAC, retry com
--   backoff, fila morta nem rastro de destino -- justamente o que o kit entrega.
--
-- O QUE MUDA
--   1. `evento_destinos` recebe as duas rotas que estavam no codigo: `estoki`
--      (compra.emitida, nasce INATIVO) e `finance` (pagamento.solicitado).
--   2. `public.eventos_despachante_autorizado(token)` aceita SO o segredo
--      proprio do despachante (`promo_eventos_cron`) e compara por digest, em
--      tempo constante. O `edge_invoke_service_key` do Vault foi removido da
--      conferencia: o proprio codigo admite que ele pode ser a anon key, e a
--      anon key vai no bundle do front -- com `verify_jwt = false` isso deixaria
--      qualquer visitante esvaziar a outbox.
--   3. Os tres emissores chamam `eventos_publicar(...)` com a MESMA chave de
--      negocio (`compra.emitida:<id>`, `pagamento.solicitado:<id>`); a trava
--      "ja publicado" le `outbox (tipo, chave_unica)` E a `integration_outbox`
--      legada, para a transicao nao duplicar o que ja foi pedido.
--   4. Cron `eventos-despachante-1min` chama a edge com `x-cron-secret` lido do
--      Vault em tempo de execucao -- o segredo nunca entra em `cron.job.command`,
--      que e' legivel por qualquer papel do schema cron.
--   5. Segredo `promo_eventos_cron` no Vault, gerado aqui (dois uuid4), idempotente.
--
-- O QUE NAO MUDA
--   * envelope (`tipo/versao/origem/ocorrido_em/ids/dados`) e as chaves de negocio;
--   * `integration_outbox`, `process-outbox` e o job `outbox-worker-1min` continuam
--     de pe: sem os dois emissores ela fica sem produtor, e aposenta-la e' PR
--     propria (uma tarefa = uma PR);
--   * `pagamentos` e o retorno de `registrar_pedido_pagamento`: `evento_id` vem
--     de `eventos_publicar`. SEM destino ativo nao ha pedido de pagamento: o
--     pedido manual levanta erro e nao grava parcela (antes gravava e a tela
--     dizia 'pedido ao Financeiro'); o gatilho de entrega nao trava a OC, so
--     deixa o rastro em `evento_publicacao_falha`.
--   * `compra.emitida` sai como envelope `versao = 2` e SEM preco
--     (`valor_total`/`valor_unitario` saem do evento; a cobranca usa
--     `pedidos.valor_total`), conforme a coordenacao de 15/12.
--
-- DEPOIS DE APLICAR
--   * A edge `eventos-despachante` sobe pelo `deploy-edge-functions.yml` no merge
--     em `main` (`verify_jwt = false` no `supabase/config.toml`).
--   * O segredo de cada destino continua na env da edge, com os nomes que ja
--     existiam: `PROMO_EVENTOS_ESTOKI` e `PROMO_EVENTOS_WEBHOOK_SECRET_FINANCE`.
--     Sem ele a entrega vira `erro` (`sem_segredo:<nome>`) e aparece em
--     `evento_fila_saude`.
--     ORDEM IMPORTA: conferido em 15/12/2026, a env tem
--     `PROMO_EVENTOS_WEBHOOK_SECRET_FINANCE` mas NAO tem `PROMO_EVENTOS_ESTOKI`.
--     Os dois recebedores existem e respondem (`eventos-inbox` do Estoki e do
--     Finance devolvem 405 `metodo_nao_permitido` a um GET sem assinatura). Se o
--     cron subir antes do segredo do Estoki, cada `compra.emitida` gasta as 7
--     tentativas do destino (backoff ate 32 min, ~1h20) e vira `morto`; a
--     recuperacao e `public.eventos_reenfileirar(...)`, mas o certo e cadastrar
--     o segredo antes de aplicar.
--   * `FINANCE_INBOX_URL` existe na env com um valor de 64 hex, nao uma URL: o
--     caminho antigo (`env:FINANCE_INBOX_URL` da `integration_outbox`) ficava em
--     `destino_sem_https` para sempre. Por isso a URL do Finance virou linha de
--     `evento_destinos`, e nao mais leitura de env.
--   * Prova: `select * from public.evento_fila_saude;` e
--     `select status, count(*) from public.outbox_entregas group by 1;`
--
-- IDEMPOTENTE: `if not exists`/`on conflict do nothing` em tudo, funcoes
-- `create or replace`, cron passa por `cron.unschedule` antes de recriar.
--
-- REGRA 8: pg_cron/pg_net e migration em producao = PR aberta aguardando o dono.
-- ============================================================================

-- 1. Rotas da malha ----------------------------------------------------------
-- As duas URLs estavam escritas dentro do codigo dos emissores. Aqui elas viram
-- linha de `evento_destinos`: o despachante le daqui, com o segredo por nome.
-- `estoki` nasce INATIVO: a edge do Supply nao tem `PROMO_EVENTOS_ESTOKI` na env
-- (medido em 15/12/2026), e destino ativo sem segredo gasta as 7 tentativas
-- (`sem_segredo:estoki`) e mata cada `compra.emitida` em ~1h20. Ativa-se DEPOIS
-- de cadastrar o segredo:
--   UPDATE public.evento_destinos SET ativo = true WHERE nome = 'estoki';
-- `finance` nasce ativo: `PROMO_EVENTOS_WEBHOOK_SECRET_FINANCE` ja esta na env.
INSERT INTO public.evento_destinos (nome, url, tipos, segredo_env, ativo)
VALUES
  ('estoki',
   'https://ookjbflsnoefnsixrspc.supabase.co/functions/v1/eventos-inbox',
   ARRAY['compra.emitida']::text[],
   'PROMO_EVENTOS_ESTOKI',
   false),
  ('finance',
   'https://bwwbeyolnnzppeuhgkcd.supabase.co/functions/v1/eventos-inbox',
   ARRAY['pagamento.solicitado']::text[],
   'PROMO_EVENTOS_WEBHOOK_SECRET_FINANCE',
   true)
ON CONFLICT (nome) DO NOTHING;

-- 2. Segredo do cron, no Vault ----------------------------------------------
-- Gerado aqui (dois uuid4 = 64 hex): o valor nao aparece em codigo, migration,
-- log nem em `cron.job.command`. O job e a RPC de autorizacao leem do Vault em
-- tempo de execucao, como os outros crons deste projeto.
DO $vault$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM vault.secrets WHERE name = 'promo_eventos_cron') THEN
    PERFORM vault.create_secret(
      replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', ''),
      'promo_eventos_cron',
      'Cron do eventos-despachante: x-cron-secret da edge (lido pelo job e pela RPC de autorizacao)'
    );
  END IF;
END $vault$;

-- 3. Autorizacao da edge ----------------------------------------------------
-- SO o segredo proprio do despachante (`promo_eventos_cron`, gerado no passo 2)
-- autoriza. O `edge_invoke_service_key` do Vault NAO serve: o proprio codigo
-- admite que ele pode ser a anon key, que vai no bundle do front -- aceita-la
-- deixaria qualquer visitante esvaziar a outbox de Supply com `verify_jwt =
-- false`. O cron do banco manda `x-cron-secret` lido do Vault; a edge confere
-- aqui e recusa todo o resto.
-- Comparacao em tempo constante (md5 dos dois lados + igualdade): o `=` direto
-- vaza, pelo tempo de resposta, quantos caracteres iniciais bateram.
CREATE OR REPLACE FUNCTION public.eventos_despachante_autorizado(p_token text)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_segredo text;
BEGIN
  -- Token curto e' tentativa, nao credencial.
  IF p_token IS NULL OR length(p_token) < 16 THEN
    RETURN false;
  END IF;

  SELECT d.decrypted_secret INTO v_segredo
    FROM vault.decrypted_secrets d
   WHERE d.name = 'promo_eventos_cron';

  IF v_segredo IS NULL THEN
    RETURN false;
  END IF;

  -- md5 e' builtin: nao depende de pgcrypto estar no search_path. Os dois lados
  -- viram digest de tamanho fixo antes do `=`, entao o tempo nao revela prefixo.
  RETURN md5(v_segredo) = md5(p_token);
END;
$fn$;

REVOKE ALL ON FUNCTION public.eventos_despachante_autorizado(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.eventos_despachante_autorizado(text) TO service_role;

-- 4. Emissores pela outbox do kit -------------------------------------------

CREATE OR REPLACE FUNCTION public.publicar_compra_emitida()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $fn$
DECLARE
  c_tipo  constant text := 'compra.emitida';
  v_chave text := 'compra.emitida:' || NEW.id::text;
  v_sol   record;
  v_cot   record;
  v_singu text;
  v_itens jsonb;
  v_faltam text[] := '{}';
BEGIN
  IF NEW.status NOT IN ('enviado', 'em_transito')
     OR OLD.status NOT IN ('pendente', 'aprovado') THEN
    RETURN NEW;
  END IF;

  -- Ja publicado (ex.: OC que voltou e foi emitida de novo): nada novo.
  -- A trava passa a ser a chave de negocio na outbox do kit, e olha TAMBEM a
  -- `integration_outbox` legada: durante a transicao (cron `outbox-worker-1min`
  -- ainda ativo) a OC publicada pelo caminho velho nao pode ser publicada de
  -- novo, senao o Estoki recebe o mesmo fato 2x.
  IF EXISTS (SELECT 1 FROM public.outbox o
              WHERE o.tipo = c_tipo AND o.chave_unica = v_chave)
     OR EXISTS (SELECT 1 FROM public.integration_outbox io
                 WHERE io.payload ->> 'idempotency_key' = v_chave) THEN
    RETURN NEW;
  END IF;

  -- Falha aqui nunca bloqueia a OC: vira rastro em evento_publicacao_falha.
  BEGIN
    SELECT s.origem_sistema, s.champions_pedido_id, s.champions_item_id, s.quantidade,
           NULLIF(btrim(s.produto_sku), '') AS produto_sku
      INTO v_sol
      FROM public.solicitacoes s
     WHERE s.id = NEW.solicitacao_id;

    SELECT f.singu_company_id::text INTO v_singu
      FROM public.fornecedores f WHERE f.id = NEW.fornecedor_id;

    IF v_sol.champions_pedido_id IS NULL THEN v_faltam := v_faltam || 'champions_pedido_id'::text; END IF;
    IF v_sol.champions_item_id IS NULL THEN v_faltam := v_faltam || 'itens.champions_item_id'::text; END IF;
    IF v_singu IS NULL THEN v_faltam := v_faltam || 'singu_fornecedor_id'::text; END IF;
    IF NULLIF(btrim(NEW.numero), '') IS NULL THEN v_faltam := v_faltam || 'numero'::text; END IF;
    -- O preco saiu do contrato v2: `valor_total` NAO entra em `v_faltam` porque
    -- nao vai mais no evento, e travar a publicacao por ele bloquearia a OC sem
    -- ganho para o Estoki (a cobranca usa `pedidos.valor_total`, nao o evento).
    IF NEW.data_previsao IS NULL THEN v_faltam := v_faltam || 'previsao_chegada'::text; END IF;

    IF array_length(v_faltam, 1) IS NULL THEN
      -- Itens da OC; cada um leva o pedido e o item do Champions de origem (N2).
      SELECT jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
               'champions_pedido_id', v_sol.champions_pedido_id::text,
               'champions_item_id', v_sol.champions_item_id::text,
               'supply_pedido_item_id', i.id::text,
               'sku', v_sol.produto_sku,
               'descricao', i.descricao,
               'quantidade', i.quantidade,
               'unidade', i.unidade
             )) ORDER BY i.created_at, i.id)
        INTO v_itens
        FROM public.pedido_itens i
       WHERE i.pedido_id = NEW.id;

      -- OC sem linha em pedido_itens (a maioria hoje): a quantidade comprada
      -- e' a da cotacao vencedora, ou a da solicitacao.
      IF v_itens IS NULL THEN
        SELECT c.quantidade INTO v_cot
          FROM public.cotacoes c WHERE c.id = NEW.cotacao_id;
        IF COALESCE(v_cot.quantidade, v_sol.quantidade) IS NOT NULL THEN
          v_itens := jsonb_build_array(jsonb_strip_nulls(jsonb_build_object(
            'champions_pedido_id', v_sol.champions_pedido_id::text,
            'champions_item_id', v_sol.champions_item_id::text,
            'sku', v_sol.produto_sku,
            'quantidade', COALESCE(v_cot.quantidade, v_sol.quantidade)
          )));
        END IF;
      END IF;

      IF v_itens IS NULL OR EXISTS (SELECT 1 FROM jsonb_array_elements(v_itens) e
                                     WHERE NOT (e.value ? 'quantidade')) THEN
        v_faltam := v_faltam || 'itens.quantidade'::text;
      END IF;
    END IF;

    IF array_length(v_faltam, 1) IS NOT NULL THEN
      INSERT INTO public.evento_publicacao_falha (tipo, chave_negocio, origem, motivo)
      VALUES (c_tipo, v_chave, 'supply', 'contrato_incompleto:' || array_to_string(v_faltam, ','));
      RAISE WARNING 'compra.emitida nao publicada para a OC %: falta %', NEW.numero, array_to_string(v_faltam, ',');
      RETURN NEW;
    END IF;

    -- A outbox do kit substitui `integration_outbox`: a rota sai de
    -- `evento_destinos`, o envelope e' o mesmo (tipo/versao/origem/ids/dados) e
    -- a idempotencia passa a ser (tipo, chave_unica) na propria outbox.
    PERFORM public.eventos_publicar(
      p_tipo        => c_tipo,
      p_origem      => 'supply',
      p_chave_unica => v_chave,
      p_ids         => jsonb_build_object(
          'supply_pedido_compra_id', NEW.id::text,
          'champions_pedido_id', v_sol.champions_pedido_id::text,
          'champions_item_id', v_sol.champions_item_id::text,
          'singu_fornecedor_id', v_singu
        ),
      -- Contrato v2 (coordenacao 15/12): o envelope vai com `versao = 2` e SEM
      -- preco -- valor da OC e valor unitario nao vao ao Estoki. `versao` nao e'
      -- parametro de `eventos_publicar` (assinatura de 5 argumentos travada pela
      -- baseline de SECDEF), entao o envelope e' marcado logo depois do insert,
      -- na mesma transacao.
      p_dados       => jsonb_strip_nulls(jsonb_build_object(
          'numero', NEW.numero,
          -- data_previsao e' data local (Brasil): meia-noite de Sao Paulo.
          'previsao_chegada', to_jsonb(NEW.data_previsao::timestamp AT TIME ZONE 'America/Sao_Paulo'),
          'moeda', COALESCE(NULLIF(btrim(NEW.moeda), ''), NULLIF(btrim(NEW.currency), '')),
          'itens', v_itens
        ))
    );

    UPDATE public.outbox o
       SET versao = 2
     WHERE o.tipo = c_tipo AND o.chave_unica = v_chave AND o.versao <> 2;
  EXCEPTION WHEN OTHERS THEN
    INSERT INTO public.evento_publicacao_falha (tipo, chave_negocio, origem, motivo)
    VALUES (c_tipo, v_chave, 'supply', left('erro:' || SQLSTATE || ':' || SQLERRM, 500));
    RAISE WARNING 'compra.emitida falhou para a OC %: %', NEW.numero, SQLERRM;
  END;

  RETURN NEW;
END;
$fn$;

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
  v_evento_id uuid;  -- vem de eventos_publicar (null quando nao ha destino ativo)
  v_banco text := NULLIF(btrim(p_banco_pagador), '');
BEGIN
  SELECT * INTO v_ped FROM public.pedidos WHERE id = p_pedido_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Pedido de compra % nÃ£o encontrado.', p_pedido_id USING ERRCODE = 'P0002';
  END IF;

  -- Idempotente por OC: pedir de novo devolve o que ja foi pedido.
  -- A trava passa a ser a chave de negocio na outbox do kit.
  v_chave := 'pagamento.solicitado:' || v_ped.id::text;
  SELECT jsonb_build_object('evento_id', o.evento_id, 'dados', o.dados)
    INTO v_existente
    FROM public.outbox o
   WHERE o.tipo = 'pagamento.solicitado' AND o.chave_unica = v_chave
   LIMIT 1;
  IF v_existente IS NOT NULL THEN
    RETURN jsonb_build_object(
      'evento_id', v_existente ->> 'evento_id',
      'ja_solicitado', true,
      'parcelas', v_existente #> '{dados,parcelas}'
    );
  END IF;

  -- Transicao: ate o merge quem publicava era a `integration_outbox` legada.
  -- Sem olhar para ela, a OC ja pedida pelo caminho antigo seria pedida de novo
  -- (e as parcelas duplicariam no Financeiro). As parcelas voltam do lugar
  -- definitivo, `pagamentos`.
  IF EXISTS (SELECT 1 FROM public.integration_outbox io
              WHERE io.payload ->> 'idempotency_key' = v_chave) THEN
    SELECT COALESCE(jsonb_agg(jsonb_build_object(
             'parcela', p.parcela,
             'idempotency_key', p.idempotency_key,
             'pagamento_id', p.id,
             'numero', p.numero,
             'percentual', p.percentual,
             'valor', p.valor,
             'gatilho', p.gatilho,
             'vencimento', p.data_vencimento
           ) ORDER BY p.parcela), '[]'::jsonb)
      INTO v_parcelas_evento
      FROM public.pagamentos p
     WHERE p.pedido_id = v_ped.id AND p.status <> 'cancelado';
    RETURN jsonb_build_object('evento_id', null, 'ja_solicitado', true,
                              'parcelas', v_parcelas_evento);
  END IF;

  IF v_ped.status = 'cancelado' THEN
    RAISE EXCEPTION 'Pedido % estÃ¡ cancelado: nÃ£o gera pedido de pagamento.', v_ped.numero USING ERRCODE = '22023';
  END IF;
  IF COALESCE(v_ped.valor_total, 0) <= 0 THEN
    RAISE EXCEPTION 'Pedido % sem valor total: nÃ£o hÃ¡ o que pagar.', v_ped.numero USING ERRCODE = '22023';
  END IF;
  IF EXISTS (SELECT 1 FROM public.pagamentos p
              WHERE p.pedido_id = v_ped.id AND p.status <> 'cancelado') THEN
    RAISE EXCEPTION 'Pedido % jÃ¡ tem pagamento registrado fora do pedido de pagamento: confira com o Financeiro.', v_ped.numero
      USING ERRCODE = '23505';
  END IF;

  IF COALESCE(p_prioridade, '') NOT IN ('urgente', 'diaria') THEN
    RAISE EXCEPTION 'Prioridade deve ser urgente ou diaria.' USING ERRCODE = '22023';
  END IF;
  IF p_forma_pagamento IS NOT NULL
     AND p_forma_pagamento NOT IN ('boleto', 'pix', 'transferencia', 'cartao', 'cheque') THEN
    RAISE EXCEPTION 'Forma de pagamento invÃ¡lida: %.', p_forma_pagamento USING ERRCODE = '22023';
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
      RAISE EXCEPTION 'Percentual de parcela invÃ¡lido: %.', v_item ->> 'percentual' USING ERRCODE = '22023';
    END IF;
    IF COALESCE(v_gatilho, '') NOT IN ('entrada', 'triagem_aprovada', 'recebimento_conferido', 'coleta_liberada') THEN
      RAISE EXCEPTION 'Gatilho de parcela invÃ¡lido: %.', COALESCE(v_gatilho, '(vazio)') USING ERRCODE = '22023';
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
    RAISE EXCEPTION 'Fabricado: o sinal vai atÃ© 50%%; o saldo sÃ³ apÃ³s a triagem aprovada (DD-48).' USING ERRCODE = '22023';
  END IF;

  SELECT f.id, f.razao_social, f.cnpj INTO v_forn
    FROM public.fornecedores f WHERE f.id = v_ped.fornecedor_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Fornecedor do pedido % nÃ£o encontrado no cadastro.', v_ped.numero USING ERRCODE = 'P0002';
  END IF;

  SELECT t.id, t.razao_social, t.nome_fantasia, t.cnpj, t.empresa_codigo INTO v_emp
    FROM public.tenants t WHERE t.id = v_ped.tenant_id;

  IF p_cost_center_id IS NOT NULL THEN
    SELECT jsonb_build_object('id', c.id, 'code', c.code, 'name', c.name) INTO v_cc
      FROM public.cost_centers c
     WHERE c.id = p_cost_center_id AND c.tenant_id = v_ped.tenant_id;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Centro de custo nÃ£o pertence Ã  empresa do pedido.' USING ERRCODE = '22023';
    END IF;
  END IF;

  -- Sem destino ativo que assine `pagamento.solicitado` nao ha caminho ate o
  -- Finance. A checagem vem ANTES de gravar qualquer parcela: `eventos_publicar`
  -- devolveria null com as parcelas ja gravadas, a tela diria 'Pagamento pedido
  -- ao Financeiro' e pedir de novo cairia na trava -- falso sucesso.
  --   * pedido manual (p_solicitante nao nulo): erro visivel, nada gravado;
  --   * gatilho de entrega (solicitante nulo): a OC continua mudando de status
  --     (entrega nao pode falhar por causa da rota do Finance); fica o rastro em
  --     `evento_publicacao_falha` e nenhuma parcela e' criada.
  IF NOT EXISTS (SELECT 1 FROM public.evento_destinos d
                  WHERE d.ativo AND 'pagamento.solicitado' = ANY (d.tipos)) THEN
    INSERT INTO public.evento_publicacao_falha (tipo, chave_negocio, origem, motivo)
    VALUES ('pagamento.solicitado', v_chave, 'supply', 'sem_destino');
    IF p_solicitante IS NOT NULL THEN
      RAISE EXCEPTION 'Nenhum destino ativo recebe pagamento.solicitado: o pedido de pagamento do pedido % não foi registrado (nenhuma parcela gravada). Avise o TI.', v_ped.numero
        USING ERRCODE = '22023';
    END IF;
    RETURN jsonb_build_object('evento_id', null, 'ja_solicitado', false, 'parcelas', '[]'::jsonb);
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

  -- Mesma publicacao, agora pela outbox do kit: a rota do Finance deixa de
  -- ser `env:FINANCE_INBOX_URL` hardcoded e vira a linha `finance` de
  -- `evento_destinos`. `eventos_publicar` devolve null quando nenhum destino
  -- ativo assina `pagamento.solicitado`; nesse caso o rastro fica em
  -- `evento_publicacao_falha` e este RPC responde `evento_id: null` -- nao
  -- bloqueia a OC entregue, que e' quem chama pelo gatilho.
  v_evento_id := public.eventos_publicar(
    p_tipo        => 'pagamento.solicitado',
    p_origem      => 'supply',
    p_chave_unica => v_chave,
    p_ids         => jsonb_build_object('supply_pedido_compra_id', v_ped.id::text),
    p_dados       => jsonb_build_object(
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
  );

  RETURN jsonb_build_object('evento_id', v_evento_id, 'ja_solicitado', false, 'parcelas', v_parcelas_evento);
END;
$fn$;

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
     AND NOT EXISTS (SELECT 1 FROM public.outbox o
                      WHERE o.tipo = 'pagamento.solicitado'
                        AND o.chave_unica = 'pagamento.solicitado:' || NEW.id::text) THEN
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

-- 5. Cron do despachante -----------------------------------------------------
SELECT cron.unschedule(jobid) FROM cron.job WHERE jobname = 'eventos-despachante-1min';

SELECT cron.schedule(
  'eventos-despachante-1min',
  '* * * * *',
  $cron$
  SELECT net.http_post(
    url     := 'https://lmypcdfsrgfftzhxawao.supabase.co/functions/v1/eventos-despachante',
    headers := jsonb_build_object(
      'Content-Type',  'application/json',
      'x-cron-secret', (
        SELECT decrypted_secret FROM vault.decrypted_secrets
         WHERE name = 'promo_eventos_cron' LIMIT 1
      )
    ),
    body    := '{}'::jsonb,
    timeout_milliseconds := 60000
  );
  $cron$
);

-- 6. Provas ------------------------------------------------------------------
DO $prova$
DECLARE
  v_job text;
BEGIN
  -- Destino existe para os dois tipos. `compra.emitida` pode estar INATIVO de
  -- proposito (estoki sem segredo na env); o que nao pode existir e' tipo
  -- publicado sem rota nenhuma.
  IF NOT EXISTS (SELECT 1 FROM public.evento_destinos d
                  WHERE 'compra.emitida' = ANY (d.tipos)
                    AND d.segredo_env = 'PROMO_EVENTOS_ESTOKI') THEN
    RAISE EXCEPTION 'outbox do kit: compra.emitida sem destino declarado';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.evento_destinos d
                  WHERE d.ativo AND 'pagamento.solicitado' = ANY (d.tipos)) THEN
    RAISE EXCEPTION 'outbox do kit: pagamento.solicitado sem destino ativo';
  END IF;

  -- Os emissores LEEM a `integration_outbox` na trava de transicao, mas nao
  -- podem ESCREVER nela (era o caminho que ninguem despachava).
  IF EXISTS (
    SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
     WHERE n.nspname = 'public'
       AND p.proname IN ('publicar_compra_emitida', 'registrar_pedido_pagamento',
                         'auto_create_pagamento_on_delivery')
       AND p.prosrc ~* '(insert[[:space:]]+into|update)[[:space:]]+public\.integration_outbox'
  ) THEN
    RAISE EXCEPTION 'outbox do kit: emissor ainda escreve em integration_outbox';
  END IF;

  -- Dois publicam (compra e pagamento); o terceiro e' o gatilho de entrega, que
  -- so consulta a outbox antes de chamar o registrador.
  IF (SELECT count(*) FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
       WHERE n.nspname = 'public'
         AND p.proname IN ('publicar_compra_emitida', 'registrar_pedido_pagamento')
         AND p.prosrc LIKE '%eventos_publicar%') <> 2 THEN
    RAISE EXCEPTION 'outbox do kit: emissor que nao publica pelo kit';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
                  WHERE n.nspname = 'public' AND p.proname = 'auto_create_pagamento_on_delivery'
                    AND p.prosrc LIKE '%public.outbox%') THEN
    RAISE EXCEPTION 'outbox do kit: gatilho de entrega nao consulta a outbox';
  END IF;

  SELECT j.command INTO v_job FROM cron.job j WHERE j.jobname = 'eventos-despachante-1min';
  IF v_job IS NULL THEN
    RAISE EXCEPTION 'outbox do kit: cron eventos-despachante-1min ausente';
  END IF;
  IF v_job NOT LIKE '%vault.decrypted_secrets%' THEN
    RAISE EXCEPTION 'outbox do kit: cron deve ler o segredo do Vault em tempo de execucao';
  END IF;
  IF v_job ~ '[0-9a-f]{32}' THEN
    RAISE EXCEPTION 'outbox do kit: segredo literal dentro de cron.job.command';
  END IF;

  IF has_function_privilege('anon', 'public.eventos_despachante_autorizado(text)', 'EXECUTE')
     OR has_function_privilege('authenticated', 'public.eventos_despachante_autorizado(text)', 'EXECUTE') THEN
    RAISE EXCEPTION 'outbox do kit: autorizacao executavel por cliente';
  END IF;
END $prova$;

COMMENT ON TABLE public.outbox IS
  'Fila do barramento promo-tarefas. Supply publica compra.emitida (destino estoki) e pagamento.solicitado (destino finance) desde 20261215120000; a edge eventos-despachante drena pelas entregas de outbox_entregas.';

REVOKE ALL ON FUNCTION public.publicar_compra_emitida() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.registrar_pedido_pagamento(uuid, jsonb, text, uuid, text, text, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.registrar_pedido_pagamento(uuid, jsonb, text, uuid, text, text, uuid) TO service_role;
