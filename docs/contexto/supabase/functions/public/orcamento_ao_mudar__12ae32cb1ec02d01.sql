CREATE OR REPLACE FUNCTION public.orcamento_ao_mudar()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_old uuid;  -- solicitacao (pedidos) ou pedido (pagamentos) antes e depois
  v_new uuid;
  v_id uuid;
  v_exige boolean := TG_OP = 'INSERT';  -- a linha passou a pedir saldo?
BEGIN
  IF TG_TABLE_NAME = 'solicitacoes' THEN
    IF TG_OP = 'DELETE' THEN
      PERFORM public.orcamento_sincronizar('solicitacao', OLD.id);
    ELSE
      PERFORM public.orcamento_sincronizar('solicitacao', NEW.id);
      IF TG_OP = 'UPDATE' THEN
        v_exige := OLD.status NOT IN ('aprovada', 'em_andamento')
                   OR NEW.cost_center_id IS DISTINCT FROM OLD.cost_center_id
                   OR COALESCE(NEW.valor_estimado, 0) > COALESCE(OLD.valor_estimado, 0);
        IF NEW.cost_center_id IS DISTINCT FROM OLD.cost_center_id THEN
          -- ganhar ou perder centro muda quem e "avulso"
          PERFORM public.orcamento_sincronizar('pagamento', a.id)
             FROM public.pagamentos a JOIN public.pedidos p ON p.id = a.pedido_id
            WHERE p.solicitacao_id = NEW.id;
        END IF;
      END IF;
      -- Os AFTER de um comando com varias linhas so rodam no fim dele: o guard
      -- BEFORE nao ve a reserva das outras (aprovacao em lote passaria do teto).
      -- Confere de novo com o razao ja gravado.
      IF v_exige AND NEW.status IN ('aprovada', 'em_andamento') AND NEW.cost_center_id IS NOT NULL
         AND NEW.prioridade IS DISTINCT FROM 'urgente'
         AND COALESCE(auth.role(), current_user) NOT IN ('service_role', 'postgres') THEN
        IF NOT (public.check_budget_availability(NEW.cost_center_id, 0, NEW.created_at::date)
                ->> 'available')::boolean THEN
          RAISE EXCEPTION 'orcamento_insuficiente: saldo insuficiente no centro de custo para o conjunto das aprovações';
        END IF;
      END IF;
    END IF;

  ELSIF TG_TABLE_NAME = 'pedidos' THEN
    IF TG_OP <> 'INSERT' THEN v_old := OLD.solicitacao_id; v_id := OLD.id; END IF;
    IF TG_OP <> 'DELETE' THEN v_new := NEW.solicitacao_id; v_id := NEW.id; END IF;
    IF v_old IS NOT NULL THEN
      PERFORM public.orcamento_sincronizar('solicitacao', v_old);
    END IF;
    IF v_new IS DISTINCT FROM v_old THEN
      IF v_new IS NOT NULL THEN
        PERFORM public.orcamento_sincronizar('solicitacao', v_new);
      END IF;
      PERFORM public.orcamento_sincronizar('pagamento', a.id)
         FROM public.pagamentos a WHERE a.pedido_id = v_id;
    END IF;

  ELSE -- pagamentos
    IF TG_OP <> 'INSERT' THEN v_old := OLD.pedido_id; v_id := OLD.id; END IF;
    IF TG_OP <> 'DELETE' THEN v_new := NEW.pedido_id; v_id := NEW.id; END IF;
    PERFORM public.orcamento_sincronizar('solicitacao', x.solicitacao_id)
       FROM (SELECT DISTINCT p.solicitacao_id FROM public.pedidos p
              WHERE p.id IN (v_old, v_new) AND p.solicitacao_id IS NOT NULL) x;
    PERFORM public.orcamento_sincronizar('pagamento', v_id);
  END IF;
  RETURN NULL;
END;
$function$
