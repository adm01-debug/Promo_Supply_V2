-- ---------------------------------------------------------------------------
-- Orcamento: compra encerrada com menos pecas devolve a sobra ao centro de custo
--
-- `encerrar_compra` e os descontos de ocorrencia gravam em `pedidos.valor_devido` o
-- que a empresa ainda deve pelas pecas aprovadas; `valor_total` fica como foi pedido.
-- A conciliacao reservava pelo `valor_total`: a diferenca ficava presa para sempre.
-- Unica mudanca no corpo: a reserva do pedido le `valor_devido` quando existe.
-- Volta: supabase/rollbacks/20270113090000_revert_orcamento_devolve_sobra_da_compra_encerrada.sql
-- Aplicada pelo merge; idempotente; nenhuma linha e apagada.
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.orcamento_sincronizar(p_tipo text, p_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  s public.solicitacoes%ROWTYPE;
  r record;
  v_cc uuid;
  v_comp date;
  v_doc text;
  v_res numeric := 0;
  v_con numeric := 0;
  v_aberto numeric := 0;
  v_pedidos integer := 0;
  v_du numeric;
  v_dr numeric;
BEGIN
  IF p_tipo = 'solicitacao' THEN
    -- Trava a linha: duas conciliacoes da mesma solicitacao serializam aqui.
    SELECT * INTO s FROM public.solicitacoes WHERE id = p_id FOR NO KEY UPDATE;
    IF FOUND AND s.cost_center_id IS NOT NULL THEN
      v_cc := s.cost_center_id;
      v_comp := s.created_at::date;
      v_doc := s.numero;

      SELECT count(*) FILTER (WHERE p.status <> 'cancelado'),
             COALESCE(SUM(GREATEST(COALESCE(p.valor_devido, p.valor_total) - x.baixa, 0)) FILTER (WHERE p.status <> 'cancelado'), 0),
             COALESCE(SUM(x.pago), 0)
        INTO v_pedidos, v_aberto, v_con
        FROM public.pedidos p
        CROSS JOIN LATERAL (
          -- baixa: quanto da reserva a parcela libera (paga = inteira);
          -- pago: quanto vira consumo (o que o Finance transferiu).
          SELECT COALESCE(SUM(CASE WHEN a.status = 'pago' THEN GREATEST(a.valor, COALESCE(a.valor_pago, 0))
                                   ELSE COALESCE(a.valor_pago, 0) END), 0) AS baixa,
                 COALESCE(SUM(CASE WHEN a.status = 'pago' THEN COALESCE(NULLIF(a.valor_pago, 0), a.valor)
                                   ELSE COALESCE(a.valor_pago, 0) END), 0) AS pago
            FROM public.pagamentos a
           WHERE a.pedido_id = p.id
        ) x
       WHERE p.solicitacao_id = s.id;

      IF s.status IN ('aprovada', 'em_andamento') AND v_pedidos = 0 THEN
        v_res := GREATEST(COALESCE(s.valor_estimado, 0) - v_con, 0);
      ELSIF s.status IN ('aprovada', 'em_andamento', 'concluida') THEN
        v_res := v_aberto;
      END IF;
    END IF;
  ELSE
    -- Pagamento sem solicitacao com centro de custo: consome no centro dele.
    SELECT a.cost_center_id, a.created_at::date, a.numero,
           CASE WHEN a.status = 'pago' THEN COALESCE(NULLIF(a.valor_pago, 0), a.valor)
                ELSE COALESCE(a.valor_pago, 0) END
      INTO v_cc, v_comp, v_doc, v_con
      FROM public.pagamentos a
     WHERE a.id = p_id
       AND NOT EXISTS (SELECT 1 FROM public.pedidos p
                         JOIN public.solicitacoes so ON so.id = p.solicitacao_id
                        WHERE p.id = a.pedido_id AND so.cost_center_id IS NOT NULL);
    v_con := COALESCE(v_con, 0);
  END IF;

  -- Alvo x o que o razao ja tem, por centro e competencia (centro trocado zera o antigo).
  FOR r IN
    SELECT t.cc, t.comp, SUM(t.ar) AS alvo_res, SUM(t.ac) AS alvo_con,
           SUM(t.hr) AS tem_res, SUM(t.hc) AS tem_con
      FROM (
        SELECT v_cc AS cc, v_comp AS comp, v_res AS ar, v_con AS ac, 0::numeric AS hr, 0::numeric AS hc
         WHERE v_cc IS NOT NULL
        UNION ALL
        SELECT b.cost_center_id, b.competencia, 0, 0,
               CASE b.type WHEN 'commitment' THEN b.amount WHEN 'release' THEN -b.amount
                           WHEN 'actual' THEN -b.amount ELSE 0 END,
               CASE WHEN b.type = 'actual' THEN b.amount ELSE 0 END
          FROM public.budget_transactions b
         WHERE b.reference_type = p_tipo AND b.reference_id = p_id
      ) t
     GROUP BY t.cc, t.comp
  LOOP
    v_du := r.alvo_con - r.tem_con;
    -- o lancamento 'actual' ja tira v_du da reserva
    v_dr := r.alvo_res - (r.tem_res - v_du);
    INSERT INTO public.budget_transactions
      (cost_center_id, type, amount, reference_type, reference_id, description, created_by, tenant_id, competencia)
    SELECT r.cc, v.tipo, v.valor, p_tipo, p_id, rtrim(v.rotulo || ' ' || COALESCE(v_doc, '')),
           auth.uid(), c.tenant_id, r.comp
      FROM (VALUES
             (1, CASE WHEN v_dr > 0 THEN 'commitment' ELSE 'release' END, abs(v_dr),
                 CASE WHEN v_dr > 0 THEN 'Reserva' ELSE 'Liberação' END),
             (2, 'actual', v_du, CASE WHEN v_du > 0 THEN 'Pagamento' ELSE 'Estorno' END)
           ) AS v(ord, tipo, valor, rotulo)
      JOIN public.cost_centers c ON c.id = r.cc
     WHERE v.valor <> 0
     ORDER BY v.ord;
  END LOOP;
END;
$function$;

-- Compra encerrada antes desta migration (nenhuma em 31/12/2026) tambem devolve.
DO $$
DECLARE v_id uuid;
BEGIN
  FOR v_id IN SELECT DISTINCT solicitacao_id FROM public.pedidos
               WHERE valor_devido IS NOT NULL AND solicitacao_id IS NOT NULL
  LOOP
    PERFORM public.orcamento_sincronizar('solicitacao', v_id);
  END LOOP;

  IF position('COALESCE(p.valor_devido, p.valor_total)' IN
       pg_get_functiondef('public.orcamento_sincronizar(text,uuid)'::regprocedure)) = 0 THEN
    RAISE EXCEPTION 'orcamento_sincronizar nao le valor_devido';
  END IF;
  IF has_function_privilege('authenticated', 'public.orcamento_sincronizar(text,uuid)', 'EXECUTE') THEN
    RAISE EXCEPTION 'orcamento_sincronizar exposta para authenticated';
  END IF;
END $$;
