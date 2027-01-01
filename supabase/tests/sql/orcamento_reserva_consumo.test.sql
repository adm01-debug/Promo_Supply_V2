-- Prova da regra: reserva na aprovacao, consumo no pagamento.
-- Acoes de usuario rodam como `authenticated` com o JWT do admin (a) ou de um
-- solicitante comum (b); o Financeiro, como `service_role`.
\set ON_ERROR_STOP on
\set ADMIN '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}'
\set COMUM '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}'
\set FINANCE '{"role":"service_role"}'

CREATE SCHEMA t;
GRANT USAGE ON SCHEMA t TO authenticated, service_role;

CREATE FUNCTION t.cc(p_nome text, p_total numeric, p_com_linha boolean DEFAULT true) RETURNS uuid
LANGUAGE plpgsql AS $$
DECLARE v uuid;
BEGIN
  INSERT INTO public.cost_centers (name, tenant_id, total_budget)
  VALUES (p_nome, '10000000-0000-0000-0000-000000000001', p_total) RETURNING id INTO v;
  IF p_com_linha THEN
    INSERT INTO public.department_budgets (cost_center_id, tenant_id, valor_total)
    VALUES (v, '10000000-0000-0000-0000-000000000001', p_total);
  END IF;
  RETURN v;
END $$;

-- quem pede e sempre o solicitante comum (b): quem cria nao aprova
CREATE FUNCTION t.sol(p_cc uuid, p_valor numeric, p_prioridade text DEFAULT 'media') RETURNS uuid
LANGUAGE sql AS $$
  INSERT INTO public.solicitacoes (tenant_id, cost_center_id, valor_estimado, prioridade, solicitante_id)
  VALUES ('10000000-0000-0000-0000-000000000001', p_cc, p_valor, p_prioridade,
          '00000000-0000-0000-0000-00000000000b') RETURNING id
$$;

CREATE FUNCTION t.ped(p_sol uuid, p_valor numeric) RETURNS uuid
LANGUAGE sql AS $$
  INSERT INTO public.pedidos (solicitacao_id, tenant_id, valor_total)
  VALUES (p_sol, '10000000-0000-0000-0000-000000000001', p_valor) RETURNING id
$$;

CREATE FUNCTION t.parcela(p_ped uuid, p_n int, p_valor numeric) RETURNS uuid
LANGUAGE sql AS $$
  INSERT INTO public.pagamentos (pedido_id, tenant_id, valor, parcela, gatilho, idempotency_key)
  VALUES (p_ped, '10000000-0000-0000-0000-000000000001', p_valor, p_n, 'entrada', p_ped || ':' || p_n)
  RETURNING id
$$;

-- o caminho real do Financeiro
CREATE FUNCTION t.finance(p_evento uuid, p_ped uuid, p_n int, p_valor numeric) RETURNS jsonb
LANGUAGE sql AS $$
  SELECT public.registrar_pagamento_efetuado(p_evento, 'finance', now(),
    jsonb_build_object('supply_pedido_compra_id', p_ped),
    jsonb_build_object('idempotency_key', 'pagamento.efetuado:' || p_ped || ':' || p_n, 'parcela', p_n,
                       'total_parcelas', 2, 'valor', p_valor, 'data_pagamento', CURRENT_DATE))
$$;

CREATE FUNCTION t.lancamentos() RETURNS bigint LANGUAGE sql AS 'SELECT count(*) FROM public.budget_transactions';

-- reservado/consumido iguais nos tres lugares: linha anual, centro e razao
CREATE FUNCTION t.confere(p_passo text, p_cc uuid, p_res numeric, p_con numeric) RETURNS void
LANGUAGE plpgsql AS $$
DECLARE v record;
BEGIN
  SELECT b.valor_comprometido AS linha_res, b.valor_utilizado AS linha_con,
         c.committed_amount AS cc_res, c.used_amount AS cc_con,
         r.reservado AS razao_res, r.consumido AS razao_con
    INTO v
    FROM public.department_budgets b
    JOIN public.cost_centers c ON c.id = b.cost_center_id
    CROSS JOIN LATERAL public.orcamento_saldo_do_razao(p_cc, NULL, NULL) r
   WHERE b.cost_center_id = p_cc AND b.mes IS NULL;
  IF (v.linha_res, v.linha_con, v.cc_res, v.cc_con, v.razao_res, v.razao_con)
     IS DISTINCT FROM (p_res, p_con, p_res, p_con, p_res, p_con) THEN
    RAISE EXCEPTION 'FALHOU %: esperado reservado=% consumido=%, veio %', p_passo, p_res, p_con, v;
  END IF;
  RAISE NOTICE 'ok %', p_passo;
END $$;

CREATE FUNCTION t.exige(p_passo text, p_ok boolean) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  IF p_ok IS NOT TRUE THEN RAISE EXCEPTION 'FALHOU %', p_passo; END IF;
  RAISE NOTICE 'ok %', p_passo;
END $$;

CREATE FUNCTION t.recusa(p_passo text, p_sql text, p_trecho text) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  BEGIN
    EXECUTE p_sql;
  EXCEPTION WHEN others THEN
    IF position(p_trecho IN SQLERRM) = 0 THEN
      RAISE EXCEPTION 'FALHOU %: erro errado: %', p_passo, SQLERRM;
    END IF;
    RAISE NOTICE 'ok %', p_passo;
    RETURN;
  END;
  RAISE EXCEPTION 'FALHOU %: deveria ter recusado', p_passo;
END $$;

\echo '== conversao do que a regra antiga somou (migration aplicada 2x)'
SELECT t.exige('legado: sai a reserva da pendente e o consumo por pedido/avulso reentra pelo razao',
  (SELECT (valor_comprometido, valor_utilizado) = (450, 170) FROM public.department_budgets
    WHERE cost_center_id = '30000000-0000-0000-0000-000000000001'));
SELECT t.exige('legado: ano = centro + o que a regra antiga somou sozinha (450/170)',
  (SELECT (valor_comprometido, valor_utilizado) = (450, 170) FROM public.department_budgets
    WHERE cost_center_id = '30000000-0000-0000-0000-000000000001' AND mes IS NULL));
SELECT t.exige('legado: o saldo sem origem guarda o que a regra antiga somou sozinha (50/70)',
  (SELECT (res, con) = (50, 70) FROM (
     SELECT SUM(CASE t.type WHEN 'commitment' THEN t.amount WHEN 'release' THEN -t.amount
                            WHEN 'actual' THEN -t.amount ELSE 0 END) AS res,
            SUM(CASE WHEN t.type = 'actual' THEN t.amount ELSE 0 END) AS con
       FROM public.budget_transactions t
      WHERE t.cost_center_id = '30000000-0000-0000-0000-000000000001'
        AND t.reference_type = 'saldo_sem_origem') x));
SELECT t.exige('legado: ano = custo do centro + saldo sem origem, nao o razao recomputado',
  (SELECT (valor_comprometido, valor_utilizado) = (450, 170) FROM public.department_budgets
    WHERE cost_center_id = '30000000-0000-0000-0000-000000000001' AND mes IS NULL)
  AND (SELECT (committed_amount, used_amount) = (400, 100) FROM public.cost_centers
        WHERE id = '30000000-0000-0000-0000-000000000001')
  AND (SELECT (valor_comprometido, valor_utilizado) = (450, 170) FROM public.department_budgets
        WHERE cost_center_id = '30000000-0000-0000-0000-0000000000a2' AND mes IS NULL));
SELECT t.exige('legado: colunas do centro = razao (400 reservado, 100 consumido)',
  (SELECT (committed_amount, used_amount) = (400, 100) FROM public.cost_centers
    WHERE id = '30000000-0000-0000-0000-000000000001'));
-- mesma comparacao de scan_security_definer_drift(), nos dois sentidos
WITH vivas AS (
  SELECT 'public.' || proname || '(' || pg_get_function_identity_arguments(oid) || ')' AS assinatura
    FROM pg_proc WHERE pronamespace = 'public'::regnamespace AND prosecdef
)
SELECT t.exige('inventario SECURITY DEFINER sem deriva',
  NOT EXISTS (SELECT 1 FROM vivas v FULL JOIN public.security_definer_baseline b
                ON b.function_signature = v.assinatura
               WHERE v.assinatura IS NULL OR b.function_signature IS NULL));

\echo '== pendente nao reserva; aprovar reserva; cancelar/rejeitar libera'
SELECT t.cc('A', 10000) AS a \gset
SELECT t.lancamentos() AS antes \gset
SET request.jwt.claims = :'ADMIN'; SET ROLE authenticated;
SELECT t.sol(:'a', 1000) AS s1 \gset
SELECT t.sol(:'a', 300) AS s2 \gset
RESET ROLE; RESET request.jwt.claims;
SELECT t.confere('pendente nao reserva', :'a', 0, 0);
SELECT t.exige('pendente nao gera lancamento', t.lancamentos() = :antes);
SET request.jwt.claims = :'ADMIN'; SET ROLE authenticated;
UPDATE public.solicitacoes SET status = 'aprovada' WHERE id = :'s1';
UPDATE public.solicitacoes SET status = 'rejeitada' WHERE id = :'s2';
RESET ROLE; RESET request.jwt.claims;
SELECT t.confere('aprovar reserva o valor', :'a', 1000, 0);
SELECT t.lancamentos() AS antes \gset
SELECT public.orcamento_sincronizar('solicitacao', :'s1');
SELECT public.orcamento_sincronizar('solicitacao', :'s1');
SELECT t.exige('conciliar de novo nao grava nada', t.lancamentos() = :antes);
SET request.jwt.claims = :'ADMIN'; SET ROLE authenticated;
UPDATE public.solicitacoes SET status = 'cancelada' WHERE id = :'s1';
RESET ROLE; RESET request.jwt.claims;
SELECT t.confere('cancelar libera', :'a', 0, 0);

\echo '== pedidos: valor maior, menor, alterado, dois pedidos, cancelado'
SELECT t.cc('B', 10000) AS b \gset
SET request.jwt.claims = :'ADMIN'; SET ROLE authenticated;
SELECT t.sol(:'b', 1000) AS s \gset
UPDATE public.solicitacoes SET status = 'aprovada' WHERE id = :'s';
SELECT t.ped(:'s', 1200) AS p1 \gset
RESET ROLE; RESET request.jwt.claims;
SELECT t.confere('pedido mais caro reserva o do pedido', :'b', 1200, 0);
SET request.jwt.claims = :'ADMIN'; SET ROLE authenticated;
UPDATE public.pedidos SET valor_total = 800 WHERE id = :'p1';
RESET ROLE; RESET request.jwt.claims;
SELECT t.confere('pedido mais barato libera a sobra', :'b', 800, 0);
SET request.jwt.claims = :'ADMIN'; SET ROLE authenticated;
UPDATE public.pedidos SET valor_total = 900 WHERE id = :'p1';
SELECT t.ped(:'s', 100) AS p2 \gset
RESET ROLE; RESET request.jwt.claims;
SELECT t.confere('dois pedidos somam', :'b', 1000, 0);
SET request.jwt.claims = :'ADMIN'; SET ROLE authenticated;
UPDATE public.pedidos SET status = 'cancelado' WHERE id = :'p2';
RESET ROLE; RESET request.jwt.claims;
SELECT t.confere('pedido cancelado libera a parte dele', :'b', 900, 0);
SET request.jwt.claims = :'ADMIN'; SET ROLE authenticated;
UPDATE public.pedidos SET status = 'cancelado' WHERE id = :'p1';
RESET ROLE; RESET request.jwt.claims;
SELECT t.confere('sem pedido ativo volta a reservar o estimado', :'b', 1000, 0);

\echo '== pagamento converte reserva em consumo; repetido nao conta; estorno devolve'
SELECT t.cc('C', 10000) AS c \gset
SET request.jwt.claims = :'ADMIN'; SET ROLE authenticated;
SELECT t.sol(:'c', 1000) AS s \gset
UPDATE public.solicitacoes SET status = 'aprovada' WHERE id = :'s';
SELECT t.ped(:'s', 1000) AS p \gset
SELECT t.parcela(:'p', 1, 500) AS g1 \gset
SELECT t.parcela(:'p', 2, 500) AS g2 \gset
RESET ROLE; RESET request.jwt.claims;
SELECT t.confere('parcela pedida nao consome', :'c', 1000, 0);
SET request.jwt.claims = :'FINANCE'; SET ROLE service_role;
SELECT t.finance('50000000-0000-0000-0000-000000000001', :'p', 1, 500);
RESET ROLE; RESET request.jwt.claims;
SELECT t.confere('50% pago: consumo sobe e reserva cai', :'c', 500, 500);
SELECT t.lancamentos() AS antes \gset
SET request.jwt.claims = :'FINANCE'; SET ROLE service_role;
SELECT t.finance('50000000-0000-0000-0000-000000000001', :'p', 1, 500);
RESET ROLE; RESET request.jwt.claims;
SELECT t.exige('evento repetido nao grava lancamento', t.lancamentos() = :antes);
SET request.jwt.claims = :'FINANCE'; SET ROLE service_role;
SELECT t.finance('50000000-0000-0000-0000-000000000002', :'p', 2, 500);
RESET ROLE; RESET request.jwt.claims;
SELECT t.confere('100% pago: reserva zero', :'c', 0, 1000);
SET request.jwt.claims = :'FINANCE'; SET ROLE service_role;
UPDATE public.pagamentos SET status = 'parcial', valor_pago = 200 WHERE id = :'g2';
RESET ROLE; RESET request.jwt.claims;
SELECT t.confere('estorno pago->parcial devolve a reserva', :'c', 300, 700);
SET request.jwt.claims = :'FINANCE'; SET ROLE service_role;
UPDATE public.pagamentos SET status = 'pago', valor_pago = 400 WHERE id = :'g2';
RESET ROLE; RESET request.jwt.claims;
SELECT t.confere('quitada com credito libera a parcela inteira e consome so o pago', :'c', 0, 900);

\echo '== entregue/concluida'
SELECT t.cc('D', 10000) AS d \gset
SET request.jwt.claims = :'ADMIN'; SET ROLE authenticated;
SELECT t.sol(:'d', 1000) AS s \gset
UPDATE public.solicitacoes SET status = 'aprovada' WHERE id = :'s';
SELECT t.ped(:'s', 1000) AS p \gset
UPDATE public.pedidos SET status = 'aprovado' WHERE id = :'p';
UPDATE public.pedidos SET status = 'enviado' WHERE id = :'p';
UPDATE public.pedidos SET status = 'entregue' WHERE id = :'p';
SELECT t.sol(:'d', 250) AS s2 \gset
UPDATE public.solicitacoes SET status = 'aprovada' WHERE id = :'s2';
UPDATE public.solicitacoes SET status = 'em_andamento' WHERE id = :'s2';
UPDATE public.solicitacoes SET status = 'concluida' WHERE id = :'s2';
RESET ROLE; RESET request.jwt.claims;
SELECT t.exige('entrega conclui a solicitacao', (SELECT status = 'concluida' FROM public.solicitacoes WHERE id = :'s'));
SELECT t.confere('entregue sem pagar segue reservada; concluida sem pedido libera', :'d', 1000, 0);

\echo '== pedido cancelado com entrada paga'
SELECT t.cc('E', 10000) AS e \gset
SET request.jwt.claims = :'ADMIN'; SET ROLE authenticated;
SELECT t.sol(:'e', 1000) AS s \gset
UPDATE public.solicitacoes SET status = 'aprovada' WHERE id = :'s';
SELECT t.ped(:'s', 1000) AS p \gset
SELECT t.parcela(:'p', 1, 300);
RESET ROLE; RESET request.jwt.claims;
SET request.jwt.claims = :'FINANCE'; SET ROLE service_role;
SELECT t.finance('50000000-0000-0000-0000-000000000003', :'p', 1, 300);
RESET ROLE; RESET request.jwt.claims;
SET request.jwt.claims = :'ADMIN'; SET ROLE authenticated;
UPDATE public.pedidos SET status = 'cancelado' WHERE id = :'p';
RESET ROLE; RESET request.jwt.claims;
SELECT t.confere('pedido cancelado mantem o consumo da entrada', :'e', 700, 300);
SET request.jwt.claims = :'ADMIN'; SET ROLE authenticated;
UPDATE public.solicitacoes SET status = 'cancelada' WHERE id = :'s';
RESET ROLE; RESET request.jwt.claims;
SELECT t.confere('cancelar depois libera o resto, nao o pago', :'e', 0, 300);

\echo '== troca de centro, exclusao, avulso'
SELECT t.cc('F', 10000) AS f \gset
SELECT t.cc('G', 10000) AS g \gset
SET request.jwt.claims = :'ADMIN'; SET ROLE authenticated;
SELECT t.sol(:'f', 500) AS s \gset
UPDATE public.solicitacoes SET status = 'aprovada' WHERE id = :'s';
UPDATE public.solicitacoes SET cost_center_id = :'g' WHERE id = :'s';
RESET ROLE; RESET request.jwt.claims;
SELECT t.confere('troca de centro libera o antigo', :'f', 0, 0);
SELECT t.confere('troca de centro reserva no novo', :'g', 500, 0);
SET request.jwt.claims = :'ADMIN'; SET ROLE authenticated;
DELETE FROM public.solicitacoes WHERE id = :'s';
RESET ROLE; RESET request.jwt.claims;
SELECT t.confere('excluir libera', :'g', 0, 0);
SELECT t.cc('H', 10000) AS h \gset
SET request.jwt.claims = :'ADMIN'; SET ROLE authenticated;
INSERT INTO public.pagamentos (tenant_id, cost_center_id, valor)
VALUES ('10000000-0000-0000-0000-000000000001', :'h', 100) RETURNING id AS av \gset
RESET ROLE; RESET request.jwt.claims;
SELECT t.confere('avulso pendente nao consome', :'h', 0, 0);
SET request.jwt.claims = :'FINANCE'; SET ROLE service_role;
UPDATE public.pagamentos SET status = 'aprovado' WHERE id = :'av';
UPDATE public.pagamentos SET status = 'pago' WHERE id = :'av';
RESET ROLE; RESET request.jwt.claims;
SELECT t.confere('avulso pago consome no centro dele', :'h', 0, 100);

\echo '== linha de orcamento criada depois da aprovacao; recalculo; fallback por ano'
SELECT t.cc('I', 10000, false) AS i \gset
SET request.jwt.claims = :'ADMIN'; SET ROLE authenticated;
SELECT t.sol(:'i', 700) AS s \gset
UPDATE public.solicitacoes SET status = 'aprovada' WHERE id = :'s';
RESET ROLE; RESET request.jwt.claims;
INSERT INTO public.department_budgets (cost_center_id, tenant_id, valor_total)
VALUES (:'i', '10000000-0000-0000-0000-000000000001', 10000);
INSERT INTO public.department_budgets (cost_center_id, tenant_id, valor_total, mes)
VALUES (:'i', '10000000-0000-0000-0000-000000000001', 1000, EXTRACT(MONTH FROM CURRENT_DATE)),
       (:'i', '10000000-0000-0000-0000-000000000001', 1000, (EXTRACT(MONTH FROM CURRENT_DATE)::int % 12) + 1);
SELECT t.confere('linha anual nasce com o saldo do razao', :'i', 700, 0);
SELECT t.exige('linha mensal so leva o mes dela',
  (SELECT bool_and(valor_comprometido = CASE WHEN mes = EXTRACT(MONTH FROM CURRENT_DATE) THEN 700 ELSE 0 END)
     FROM public.department_budgets WHERE cost_center_id = :'i' AND mes IS NOT NULL));
SELECT t.cc('Q', 10000) AS q \gset
UPDATE public.department_budgets SET valor_comprometido = 30 WHERE cost_center_id = :'q';
UPDATE public.department_budgets SET valor_comprometido = 999 WHERE cost_center_id = :'i' AND mes IS NULL;
SELECT public.recalculate_department_budgets();
SELECT t.confere('recalculo volta a bater com o razao', :'i', 700, 0);
SELECT t.exige('recalculo nao zera centro sem lancamento',
  (SELECT valor_comprometido = 30 FROM public.department_budgets WHERE cost_center_id = :'q'));
SELECT t.cc('R', 1000, false) AS r \gset
INSERT INTO public.budget_transactions (cost_center_id, type, amount, tenant_id, competencia)
VALUES (:'r', 'commitment', 800, '10000000-0000-0000-0000-000000000001', CURRENT_DATE - 400);
SELECT t.exige('sem linha anual, reserva de outro ano nao desconta deste',
  (public.check_budget_availability(:'r', 1000) ->> 'available')::boolean);
UPDATE public.cost_centers SET committed_amount = committed_amount + 300 WHERE id = :'r';
SELECT t.exige('valor lancado a mao no centro segue valendo como piso',
  (public.check_budget_availability(:'r', 1) ->> 'budget_available')::numeric = 700);

\echo '== trava: aprovar, criar e aumentar sem saldo'
SELECT t.cc('L', 1000) AS l \gset
SET request.jwt.claims = :'ADMIN'; SET ROLE authenticated;
SELECT t.sol(:'l', 600) AS s1 \gset
SELECT t.sol(:'l', 600) AS s2 \gset
UPDATE public.solicitacoes SET status = 'aprovada' WHERE id = :'s1';
SELECT t.recusa('aprovar sem saldo',
  format('UPDATE public.solicitacoes SET status = ''aprovada'' WHERE id = %L', :'s2'), 'orcamento_insuficiente');
SELECT t.recusa('criar acima do saldo', format('SELECT t.sol(%L, 5000)', :'l'), 'orcamento_insuficiente');
SELECT t.recusa('aumentar aprovada acima do saldo',
  format('UPDATE public.solicitacoes SET valor_estimado = 1100 WHERE id = %L', :'s1'), 'orcamento_insuficiente');
UPDATE public.solicitacoes SET valor_estimado = 1000 WHERE id = :'s1';
RESET ROLE; RESET request.jwt.claims;
SELECT t.confere('aumentar dentro do saldo exige so a diferenca', :'l', 1000, 0);

\echo '== valor_aprovado gravavel pelo usuario nao fura a trava'
SELECT t.cc('O', 1000) AS o \gset
SET request.jwt.claims = :'COMUM'; SET ROLE authenticated;
SELECT t.recusa('valor_aprovado = 0 nao esconde o estimado', format(
  'INSERT INTO public.solicitacoes (cost_center_id, valor_estimado, valor_aprovado, solicitante_id) VALUES (%L, 5000, 0, auth.uid())', :'o'),
  'orcamento_insuficiente');
SELECT t.recusa('valor_aprovado = 0,01 nao esconde o estimado', format(
  'INSERT INTO public.solicitacoes (cost_center_id, valor_estimado, valor_aprovado, solicitante_id) VALUES (%L, 5000, 0.01, auth.uid())', :'o'),
  'orcamento_insuficiente');
INSERT INTO public.solicitacoes (tenant_id, cost_center_id, valor_estimado, valor_aprovado, solicitante_id)
VALUES ('10000000-0000-0000-0000-000000000001', :'o', 600, 0, auth.uid()) RETURNING id AS s \gset
RESET ROLE; RESET request.jwt.claims;
SET request.jwt.claims = :'ADMIN'; SET ROLE authenticated;
UPDATE public.solicitacoes SET status = 'aprovada' WHERE id = :'s';
RESET ROLE; RESET request.jwt.claims;
SELECT t.confere('reserva o estimado, nao o valor_aprovado', :'o', 600, 0);

\echo '== created_at forjado nao muda o periodo da reserva'
SELECT t.cc('P', 1000) AS pp \gset
SET request.jwt.claims = :'COMUM'; SET ROLE authenticated;
INSERT INTO public.solicitacoes (tenant_id, cost_center_id, valor_estimado, solicitante_id, created_at)
VALUES ('10000000-0000-0000-0000-000000000001', :'pp', 600, auth.uid(), '2000-01-01') RETURNING id AS s \gset
UPDATE public.solicitacoes SET created_at = '2000-01-01' WHERE id = :'s';
RESET ROLE; RESET request.jwt.claims;
SELECT t.exige('created_at e do banco', (SELECT created_at::date = CURRENT_DATE FROM public.solicitacoes WHERE id = :'s'));
SET request.jwt.claims = :'ADMIN'; SET ROLE authenticated;
UPDATE public.solicitacoes SET status = 'aprovada', created_at = '2000-01-01' WHERE id = :'s';
RESET ROLE; RESET request.jwt.claims;
SELECT t.confere('reserva no ano corrente', :'pp', 600, 0);

\echo '== urgente passa'
SELECT t.cc('K', 100) AS k \gset
SET request.jwt.claims = :'ADMIN'; SET ROLE authenticated;
SELECT t.sol(:'k', 500, 'urgente') AS s \gset
UPDATE public.solicitacoes SET status = 'aprovada' WHERE id = :'s';
RESET ROLE; RESET request.jwt.claims;
SELECT t.confere('urgente reserva mesmo sem saldo', :'k', 500, 0);

\echo '== fluxo: ultima etapa sem saldo fica pendente; com saldo fecha e reserva'
SELECT t.cc('M', 1000) AS m \gset
SET request.jwt.claims = :'ADMIN'; SET ROLE authenticated;
SELECT t.sol(:'m', 600) AS s1 \gset
SELECT t.sol(:'m', 600) AS s2 \gset
SELECT t.sol(:'m', 300) AS s3 \gset
UPDATE public.solicitacoes SET status = 'aprovada' WHERE id = :'s1';
RESET ROLE; RESET request.jwt.claims;
INSERT INTO public.approval_workflows (solicitacao_id, valor) VALUES (:'s2', 600) RETURNING id AS w2 \gset
INSERT INTO public.approval_steps (workflow_id, etapa) VALUES (:'w2', 1) RETURNING id AS e2 \gset
INSERT INTO public.approval_workflows (solicitacao_id, valor) VALUES (:'s3', 300) RETURNING id AS w3 \gset
INSERT INTO public.approval_steps (workflow_id, etapa) VALUES (:'w3', 1) RETURNING id AS e31 \gset
INSERT INTO public.approval_steps (workflow_id, etapa) VALUES (:'w3', 2) RETURNING id AS e32 \gset
SET request.jwt.claims = :'ADMIN'; SET ROLE authenticated;
SELECT t.recusa('ultima etapa sem saldo',
  format('UPDATE public.approval_steps SET status = ''approved'' WHERE id = %L', :'e2'), 'orcamento_insuficiente');
UPDATE public.approval_steps SET status = 'approved' WHERE id = :'e31';
RESET ROLE; RESET request.jwt.claims;
SELECT t.exige('recusa desfaz a etapa: etapa e fluxo seguem pendentes',
  (SELECT s.status = 'pending' AND w.status = 'pending' FROM public.approval_steps s
     JOIN public.approval_workflows w ON w.id = s.workflow_id WHERE s.id = :'e2'));
SELECT t.exige('etapa intermediaria nao fecha o fluxo',
  (SELECT status = 'pending' FROM public.approval_workflows WHERE id = :'w3'));
SET request.jwt.claims = :'ADMIN'; SET ROLE authenticated;
UPDATE public.approval_steps SET status = 'approved' WHERE id = :'e32';
RESET ROLE; RESET request.jwt.claims;
SELECT t.exige('ultima etapa fecha fluxo e aprova a solicitacao',
  (SELECT w.status = 'approved' AND s.status = 'aprovada' FROM public.approval_workflows w
     JOIN public.solicitacoes s ON s.id = w.solicitacao_id WHERE w.id = :'w3'));
SELECT t.confere('aprovacao pelo fluxo reserva', :'m', 900, 0);

\echo '== selecionar cotacao vencedora tambem e aprovacao'
SELECT t.cc('N', 1000) AS n \gset
SET request.jwt.claims = :'ADMIN'; SET ROLE authenticated;
SELECT t.sol(:'n', 600) AS s1 \gset
SELECT t.sol(:'n', 600) AS s2 \gset
UPDATE public.solicitacoes SET status = 'aprovada' WHERE id = :'s1';
RESET ROLE; RESET request.jwt.claims;
INSERT INTO public.cotacoes (solicitacao_id) VALUES (:'s2') RETURNING id AS cot \gset
SET request.jwt.claims = :'ADMIN'; SET ROLE authenticated;
SELECT t.recusa('cotacao vencedora sem saldo',
  format('SELECT public.selecionar_cotacao_vencedora(%L)', :'cot'), 'orcamento_insuficiente');
RESET ROLE; RESET request.jwt.claims;
SELECT t.exige('cotacao e solicitacao ficam como estavam',
  (SELECT c.status = 'recebida' AND NOT c.selecionada AND s.status = 'pendente'
     FROM public.cotacoes c JOIN public.solicitacoes s ON s.id = c.solicitacao_id WHERE c.id = :'cot'));

\echo '== aprovacao em lote (um UPDATE so) tambem respeita o teto'
SELECT t.cc('S', 1000) AS ss \gset
SET request.jwt.claims = :'ADMIN'; SET ROLE authenticated;
SELECT t.sol(:'ss', 600) AS s1 \gset
SELECT t.sol(:'ss', 600) AS s2 \gset
SELECT t.sol(:'ss', 400) AS s3 \gset
SELECT t.recusa('lote sem saldo para todas', format(
  'UPDATE public.solicitacoes SET status = ''aprovada'' WHERE id IN (%L, %L)', :'s1', :'s2'), 'orcamento_insuficiente');
UPDATE public.solicitacoes SET status = 'aprovada' WHERE id IN (:'s1', :'s3');
RESET ROLE; RESET request.jwt.claims;
SELECT t.confere('lote que cabe no saldo reserva tudo', :'ss', 1000, 0);
SELECT t.cc('T', 1000) AS tt \gset
SET request.jwt.claims = :'ADMIN'; SET ROLE authenticated;
SELECT t.recusa('insercao de varias ja aprovadas acima do saldo', format(
  'INSERT INTO public.solicitacoes (tenant_id, cost_center_id, valor_estimado, status) VALUES (%L, %L, 600, ''aprovada''), (%L, %L, 600, ''aprovada'')',
  '10000000-0000-0000-0000-000000000001', :'tt', '10000000-0000-0000-0000-000000000001', :'tt'), 'orcamento_insuficiente');
RESET ROLE; RESET request.jwt.claims;

\echo '== a API nao concilia nem escreve no razao'
SET request.jwt.claims = :'ADMIN'; SET ROLE authenticated;
SELECT t.recusa('authenticated nao executa a conciliacao',
  'SELECT public.orcamento_sincronizar(''solicitacao'', gen_random_uuid())', 'permission denied');
SELECT t.recusa('authenticated nao insere no razao', format(
  'INSERT INTO public.budget_transactions (cost_center_id, type, amount, tenant_id) VALUES (%L, ''release'', 999, ''10000000-0000-0000-0000-000000000001'')', :'n'),
  'row-level security');
RESET ROLE; RESET request.jwt.claims;

\echo '== razao integro: nenhum centro com reserva negativa'
SELECT t.exige('reserva nunca negativa',
  NOT EXISTS (SELECT 1 FROM public.cost_centers WHERE name <> 'R' AND committed_amount < 0));
