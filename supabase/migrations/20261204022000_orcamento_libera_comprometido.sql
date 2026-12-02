-- ============================================================================
-- J1-32: o comprometido do orcamento nunca era liberado quando a solicitacao
-- terminava.
--
-- Diagnostico medido em producao (ref lmypcdfsrgfftzhxawao) em 02/12/2026:
--
--  * O defeito do enunciado ('finalizada', estado que o CHECK nao aceita) JA NAO
--    EXISTE: nenhuma funcao de `public` cita 'finalizada'
--    (pg_get_functiondef ILIKE '%finalizada%' -> 0 linhas). A migration
--    20261128230000 trocou aquele teste pela funcao
--    public.solicitacao_retem_orcamento.
--
--  * O furo que SOBROU esta nessa funcao nova, e e' o mesmo efeito de negocio:
--    ela trata `concluida` como se a solicitacao ainda segurasse dinheiro.
--    Medido chamando a funcao de producao com um id sem pedido nenhum:
--      pendente/em_cotacao/aprovada/em_andamento/concluida -> true
--      rejeitada/cancelada                                 -> false
--    `concluida` e' estado TERMINAL (CHECK solicitacoes_status_check:
--    pendente|em_cotacao|aprovada|rejeitada|em_andamento|concluida|cancelada),
--    logo quem esta `concluida` nunca mais vai virar compra. Como o gatilho
--    trg_update_budget_on_solicitacao so devolve o comprometido na transicao
--    "retinha -> nao retem mais", uma solicitacao que encerra sem nenhum pedido
--    em gasto (aprovado|enviado|em_transito|entregue|parcial) prende o valor
--    para sempre, e nao ha cron que recalcule (25 jobs em cron.job, nenhum
--    mexe em department_budgets).
--
--  * A migration 20261202050000 ja arrumou as DUAS outras funcoes que decidem
--    comprometido -- handle_pedido_budget_realization e
--    recalculate_department_budgets usam NOT IN ('cancelada','rejeitada',
--    'concluida') em producao -- e deixou solicitacao_retem_orcamento de fora.
--    Hoje as fontes se contradizem: o recalculo do dono zeraria o comprometido
--    de uma solicitacao concluida e o gatilho voltaria a somar no proximo
--    UPDATE. Este arquivo fecha a ultima ponta.
--
--  * Efeito no negocio: o valor_comprometido do centro de custo so sobe, come o
--    disponivel e em algum momento `check_budget_availability` recusa uma compra
--    nova por saldo que na verdade existe.
--
-- Corpo copiado de PRODUCAO (pg_get_functiondef em 02/12/2026), nao do arquivo
-- do repo. Alteracao minima em cada funcao:
--
--   solicitacao_retem_orcamento        -> 'concluida' entra na lista de terminais
--   handle_pedido_budget_realization   -> ao entrar em gasto, o pedido tira do
--                                         comprometido EXATAMENTE o que a
--                                         solicitacao ainda retinha
--                                         (v_devolve_comprometido), nao o valor
--                                         cheio da solicitacao.
--
-- A segunda mudanca e' parte da mesma causa raiz, nao escopo extra: sem ela, a
-- solicitacao que encerra antes do pedido entrar em gasto teria o comprometido
-- subtraido DUAS vezes (uma pelo gatilho da solicitacao, agora que `concluida`
-- libera, outra pelo gatilho do pedido), comendo o comprometido das outras
-- solicitacoes da mesma linha de orcamento. Os dois lados passam a usar a mesma
-- medida, e ela ja estava calculada na propria funcao.
--
-- Nao altera dado: nenhum UPDATE em department_budgets aqui. O comprometido
-- preso hoje (R$ 1.253.500,00 em 32 linhas, enquanto as 296 solicitacoes tem
-- cost_center_id NULL) e' recalculo, decisao do dono, via
-- public.recalculate_department_budgets.
-- ============================================================================

-- 1) Fonte unica da verdade do comprometido da SOLICITACAO. Deixa de segurar
--    quando encerra (cancelada/rejeitada/concluida) ou quando um pedido ja
--    assumiu o valor. `pendente` continua segurando de proposito: ainda pode
--    virar compra.
CREATE OR REPLACE FUNCTION public.solicitacao_retem_orcamento(p_solicitacao_id uuid, p_status text)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT CASE
    WHEN p_status IS NULL THEN false
    WHEN p_status IN ('cancelada', 'rejeitada', 'concluida') THEN false
    WHEN EXISTS (
      SELECT 1
        FROM public.pedidos p
       WHERE p.solicitacao_id = p_solicitacao_id
         AND p.status IN ('aprovado', 'enviado', 'em_transito', 'entregue', 'parcial')
    ) THEN false
    ELSE true
  END
$function$;

-- 2) Gatilho do pedido: tira do comprometido so o que a solicitacao retinha.
CREATE OR REPLACE FUNCTION public.handle_pedido_budget_realization()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
    v_sol_id UUID;
    v_cost_center_id UUID;
    v_valor_solicitado NUMERIC;
    v_sol_created_at TIMESTAMPTZ;
    v_sol_status TEXT;
    v_old_gasto BOOLEAN := false;
    v_new_gasto BOOLEAN := false;
    v_devolve_comprometido NUMERIC := 0;
BEGIN
    SELECT s.id, s.cost_center_id, s.valor_estimado, s.created_at, s.status
      INTO v_sol_id, v_cost_center_id, v_valor_solicitado, v_sol_created_at, v_sol_status
      FROM public.solicitacoes s
     WHERE s.id = NEW.solicitacao_id;

    IF v_cost_center_id IS NULL THEN
        RETURN NEW;
    END IF;

    IF (TG_OP = 'UPDATE') THEN
        v_old_gasto := COALESCE(OLD.status = ANY (ARRAY['aprovado', 'enviado', 'em_transito', 'entregue', 'parcial']), false);
    END IF;
    v_new_gasto := COALESCE(NEW.status = ANY (ARRAY['aprovado', 'enviado', 'em_transito', 'entregue', 'parcial']), false);

    -- Quanto do comprometido esta nas maos DESTA solicitacao: zero quando ela ja
    -- encerrou (cancelada/rejeitada/concluida), porque o gatilho da solicitacao
    -- ja devolveu o valor. Serve para os dois lados: o que o pedido tira ao
    -- entrar em gasto e o que ele devolve ao sair.
    IF v_sol_status IS NOT NULL AND v_sol_status NOT IN ('cancelada', 'rejeitada', 'concluida') THEN
        v_devolve_comprometido := COALESCE(v_valor_solicitado, 0);
    END IF;

    IF v_new_gasto AND NOT v_old_gasto THEN
        -- Entrou em gasto: o pedido assume o valor da solicitacao.
        UPDATE public.department_budgets
           SET valor_comprometido = GREATEST(0, valor_comprometido - v_devolve_comprometido),
               valor_utilizado = valor_utilizado + COALESCE(NEW.valor_total, 0),
               updated_at = now()
         WHERE cost_center_id = v_cost_center_id
           AND ano = EXTRACT(YEAR FROM v_sol_created_at)
           AND (mes IS NULL OR mes = EXTRACT(MONTH FROM v_sol_created_at));

    ELSIF v_new_gasto AND v_old_gasto
          AND COALESCE(OLD.valor_total, 0) IS DISTINCT FROM COALESCE(NEW.valor_total, 0) THEN
        -- Continua em gasto e o valor do pedido mudou: ajusta so o utilizado pelo delta.
        UPDATE public.department_budgets
           SET valor_utilizado = GREATEST(0, valor_utilizado - COALESCE(OLD.valor_total, 0) + COALESCE(NEW.valor_total, 0)),
               updated_at = now()
         WHERE cost_center_id = v_cost_center_id
           AND ano = EXTRACT(YEAR FROM v_sol_created_at)
           AND (mes IS NULL OR mes = EXTRACT(MONTH FROM v_sol_created_at));

    ELSIF v_old_gasto AND NOT v_new_gasto THEN
        -- Saiu do gasto (cancelado ou devolvido para pendente): devolve o valor.
        UPDATE public.department_budgets
           SET valor_utilizado = GREATEST(0, valor_utilizado - COALESCE(OLD.valor_total, 0)),
               valor_comprometido = valor_comprometido + v_devolve_comprometido,
               updated_at = now()
         WHERE cost_center_id = v_cost_center_id
           AND ano = EXTRACT(YEAR FROM v_sol_created_at)
           AND (mes IS NULL OR mes = EXTRACT(MONTH FROM v_sol_created_at));
    END IF;

    RETURN NEW;
END;
$function$;

-- Prova: falha a migration se o que ela diz fazer nao estiver feito.
DO $prova$
DECLARE
  v_validos text[];
  v_src     text;
  v_lista   text;
  v_citado  text;
  v_fake    uuid := gen_random_uuid();
BEGIN
  -- Estados que solicitacoes.status aceita HOJE, lidos do proprio CHECK.
  SELECT array_agg(DISTINCT m[1])
    INTO v_validos
    FROM pg_constraint c,
         LATERAL regexp_matches(pg_get_constraintdef(c.oid), '''([a-z_]+)''::text', 'g') AS m
   WHERE c.conrelid = 'public.solicitacoes'::regclass
     AND c.contype = 'c'
     AND c.conname = 'solicitacoes_status_check';

  IF v_validos IS NULL OR array_length(v_validos, 1) < 2 THEN
    RAISE EXCEPTION 'nao consegui ler os estados validos em solicitacoes_status_check; a prova desta migration depende dele';
  END IF;

  -- (a) solicitacao_retem_orcamento existe e so cita estado que o CHECK aceita.
  SELECT p.prosrc INTO v_src
    FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
   WHERE n.nspname = 'public' AND p.proname = 'solicitacao_retem_orcamento';

  IF v_src IS NULL THEN
    RAISE EXCEPTION 'public.solicitacao_retem_orcamento nao existe depois do CREATE OR REPLACE';
  END IF;

  v_lista := substring(v_src from 'p_status IN \(([^)]*)\)');
  IF v_lista IS NULL THEN
    RAISE EXCEPTION 'solicitacao_retem_orcamento perdeu a lista "p_status IN (...)" de estados terminais';
  END IF;

  FOREACH v_citado IN ARRAY string_to_array(replace(replace(v_lista, '''', ''), ' ', ''), ',') LOOP
    IF NOT (v_citado = ANY (v_validos)) THEN
      RAISE EXCEPTION 'solicitacao_retem_orcamento cita o estado "%" que solicitacoes_status_check nao aceita (validos: %) -- esse teste nunca rodaria',
        v_citado, v_validos;
    END IF;
  END LOOP;

  -- (b) handle_pedido_budget_realization idem, na lista de estado da solicitacao.
  SELECT p.prosrc INTO v_src
    FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
   WHERE n.nspname = 'public' AND p.proname = 'handle_pedido_budget_realization';

  IF v_src IS NULL THEN
    RAISE EXCEPTION 'public.handle_pedido_budget_realization nao existe depois do CREATE OR REPLACE';
  END IF;

  v_lista := substring(v_src from 'v_sol_status NOT IN \(([^)]*)\)');
  IF v_lista IS NULL THEN
    RAISE EXCEPTION 'handle_pedido_budget_realization perdeu a lista "v_sol_status NOT IN (...)"';
  END IF;

  FOREACH v_citado IN ARRAY string_to_array(replace(replace(v_lista, '''', ''), ' ', ''), ',') LOOP
    IF NOT (v_citado = ANY (v_validos)) THEN
      RAISE EXCEPTION 'handle_pedido_budget_realization cita o estado "%" que solicitacoes_status_check nao aceita (validos: %)',
        v_citado, v_validos;
    END IF;
  END LOOP;

  -- (c) simetria: o pedido tira do comprometido o mesmo que devolve.
  IF position('valor_comprometido - COALESCE(v_valor_solicitado, 0)' in v_src) > 0 THEN
    RAISE EXCEPTION 'handle_pedido_budget_realization ainda tira o valor cheio da solicitacao do comprometido; com concluida liberando no gatilho da solicitacao isso subtrai duas vezes';
  END IF;
  IF position('valor_comprometido = GREATEST(0, valor_comprometido - v_devolve_comprometido)' in v_src) = 0 THEN
    RAISE EXCEPTION 'handle_pedido_budget_realization nao tira do comprometido exatamente o que a solicitacao retinha';
  END IF;

  -- (d) guarda que nao pode ser perdida ao copiar o corpo.
  IF position('GREATEST' in v_src) = 0 THEN
    RAISE EXCEPTION 'handle_pedido_budget_realization perdeu os GREATEST que evitam comprometido/utilizado negativo';
  END IF;

  -- (e) comportamento, nao texto: estado terminal nao prende, aberto prende.
  IF public.solicitacao_retem_orcamento(v_fake, 'concluida') THEN
    RAISE EXCEPTION 'solicitacao_retem_orcamento ainda prende comprometido de solicitacao concluida sem pedido em gasto';
  END IF;
  IF public.solicitacao_retem_orcamento(v_fake, 'cancelada')
     OR public.solicitacao_retem_orcamento(v_fake, 'rejeitada') THEN
    RAISE EXCEPTION 'solicitacao_retem_orcamento voltou a prender comprometido de solicitacao cancelada/rejeitada';
  END IF;
  IF NOT public.solicitacao_retem_orcamento(v_fake, 'pendente')
     OR NOT public.solicitacao_retem_orcamento(v_fake, 'em_cotacao')
     OR NOT public.solicitacao_retem_orcamento(v_fake, 'aprovada')
     OR NOT public.solicitacao_retem_orcamento(v_fake, 'em_andamento') THEN
    RAISE EXCEPTION 'solicitacao_retem_orcamento parou de prender comprometido de solicitacao ainda em aberto';
  END IF;

  RAISE NOTICE 'J1-32: solicitacao concluida deixou de prender valor_comprometido; pedido e solicitacao usam a mesma medida.';
END $prova$;
