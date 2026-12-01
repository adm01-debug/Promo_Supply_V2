-- ============================================================================
-- Achado novo (medido em produção em 2026-12-01): `recalculate_department_budgets()`
-- apagaria todo o consumo orçamentário registrado se alguém a rodasse hoje.
--
-- Medição, via Management API no projeto oficial `lmypcdfsrgfftzhxawao`:
--   solicitacoes                                      = 296 linhas
--   solicitacoes com cost_center_id preenchido         =   0
--   pagamentos com cost_center_id preenchido           =   0 (de 3)
--   department_budgets, consumo da linha ANUAL de 2026 = R$ 2.012.500,00
--   department_budgets, consumo das linhas MENSAIS     = R$ 1.340.500,00
--
-- As três somas que a função usa (`solicitacoes.valor_estimado` por centro de
-- custo, `pedidos.valor_total` via solicitação, `pagamentos.valor` avulsos)
-- dependem todas de `cost_center_id`. Com ele nulo em 100% das linhas, as três
-- devolvem 0 — e o `UPDATE` no fim do laço gravaria `valor_comprometido = 0,
-- valor_utilizado = 0` em TODAS as 32 linhas de orçamento, liberando
-- R$ 3.353.000,00 de teto que está registrado como consumido.
--
-- Isso é "ausência de dado de origem", não "consumo zero". A função não é
-- chamada por cron nenhum nem pelo front (conferido: `cron.job` sem referência,
-- e nenhum caller em `src/`), e o EXECUTE é só de `postgres`/`service_role` —
-- então não é acionável por usuário. Mas ela está exposta como RPC e tem nome de
-- "conserto": é exatamente o que alguém (pessoa ou agente) rodaria ao ver número
-- de orçamento estranho, e o estrago seria silencioso.
--
-- Guarda: a linha só é regravada quando existe FONTE para aquele centro de
-- custo. Sem nenhuma solicitação e nenhum pagamento vinculados, a linha é
-- PULADA e um NOTICE diz por quê. Com fonte, o cálculo vale como antes —
-- inclusive para zerar de verdade, quando as solicitações foram canceladas.
--
-- O retorno continua sendo o número de linhas AFETADAS, então quem chama
-- percebe a diferença: hoje devolveria 0 em vez de 32.
-- ============================================================================

CREATE OR REPLACE FUNCTION public.recalculate_department_budgets(p_cost_center_id uuid DEFAULT NULL::uuid)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
    v_afetadas INTEGER := 0;
    v_puladas INTEGER := 0;
    r RECORD;
    v_comprometido NUMERIC;
    v_utilizado NUMERIC;
    v_tem_fonte BOOLEAN;
BEGIN
    FOR r IN
        SELECT b.id, b.cost_center_id, b.ano, b.mes
          FROM public.department_budgets b
         WHERE p_cost_center_id IS NULL OR b.cost_center_id = p_cost_center_id
    LOOP
        -- Existe alguma linha de origem apontando para este centro de custo?
        -- As três somas abaixo dependem de `cost_center_id`; sem nenhuma fonte,
        -- um resultado 0 nao mede nada e sobrescrever seria perda de dado.
        SELECT EXISTS (
                 SELECT 1 FROM public.solicitacoes s WHERE s.cost_center_id = r.cost_center_id
               )
               OR EXISTS (
                 SELECT 1 FROM public.pagamentos pg WHERE pg.cost_center_id = r.cost_center_id
               )
          INTO v_tem_fonte;

        IF NOT v_tem_fonte THEN
            v_puladas := v_puladas + 1;
            RAISE NOTICE 'recalculate_department_budgets: linha % (centro %, ano %, mes %) PULADA -- nenhuma solicitacao nem pagamento com cost_center_id apontando para este centro de custo; recalcular zeraria o consumo registrado sem medir nada.',
              r.id, r.cost_center_id, r.ano, r.mes;
            CONTINUE;
        END IF;

        SELECT COALESCE(SUM(s.valor_estimado), 0)
          INTO v_comprometido
          FROM public.solicitacoes s
         WHERE s.cost_center_id = r.cost_center_id
           AND s.status NOT IN ('cancelada', 'rejeitada')
           AND NOT EXISTS (
                 SELECT 1 FROM public.pedidos p
                  WHERE p.solicitacao_id = s.id
                    AND p.status IN ('aprovado', 'enviado', 'em_transito', 'entregue', 'parcial')
               )
           AND EXTRACT(YEAR FROM s.created_at) = r.ano
           AND (r.mes IS NULL OR EXTRACT(MONTH FROM s.created_at) = r.mes);

        SELECT COALESCE(SUM(p.valor_total), 0)
          INTO v_utilizado
          FROM public.pedidos p
          JOIN public.solicitacoes s ON s.id = p.solicitacao_id
         WHERE s.cost_center_id = r.cost_center_id
           AND p.status IN ('aprovado', 'enviado', 'em_transito', 'entregue', 'parcial')
           AND EXTRACT(YEAR FROM s.created_at) = r.ano
           AND (r.mes IS NULL OR EXTRACT(MONTH FROM s.created_at) = r.mes);

        v_utilizado := v_utilizado + COALESCE((
            SELECT SUM(pg.valor)
              FROM public.pagamentos pg
             WHERE pg.cost_center_id = r.cost_center_id
               AND pg.pedido_id IS NULL
               AND pg.status = 'pago'
               AND EXTRACT(YEAR FROM pg.created_at) = r.ano
               AND (r.mes IS NULL OR EXTRACT(MONTH FROM pg.created_at) = r.mes)
        ), 0);

        UPDATE public.department_budgets
           SET valor_comprometido = v_comprometido,
               valor_utilizado = v_utilizado,
               updated_at = now()
         WHERE id = r.id;

        v_afetadas := v_afetadas + 1;
    END LOOP;

    IF v_puladas > 0 THEN
        RAISE NOTICE 'recalculate_department_budgets: % linha(s) recalculada(s), % pulada(s) por falta de fonte. Para recalcular de verdade, preencha solicitacoes.cost_center_id / pagamentos.cost_center_id.',
          v_afetadas, v_puladas;
    END IF;

    RETURN v_afetadas;
END;
$function$;

COMMENT ON FUNCTION public.recalculate_department_budgets(uuid) IS
  'Recalcula valor_comprometido/valor_utilizado de department_budgets. Pula a linha cujo centro de custo nao tem nenhuma solicitacao/pagamento vinculado: sem fonte, o calculo daria 0 e apagaria o consumo registrado (medido em 2026-12-01: 0 de 296 solicitacoes com cost_center_id, contra R$ 3.353.000 de consumo no ledger).';
