CREATE OR REPLACE FUNCTION public.guard_solicitacao_exige_orcamento()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
    v_check json;
    v_papel text;
    v_requerido numeric;
    v_old_contado boolean := false;
BEGIN
    IF NEW.cost_center_id IS NULL OR COALESCE(NEW.valor_estimado, 0) <= 0 THEN
        RETURN NEW;
    END IF;

    IF NEW.status IN ('cancelada', 'rejeitada') THEN
        RETURN NEW;
    END IF;

    BEGIN
        v_papel := coalesce(auth.role(), current_user);
    EXCEPTION WHEN others THEN
        v_papel := current_user;
    END;

    IF v_papel = 'service_role' OR v_papel = 'postgres' THEN
        RETURN NEW;
    END IF;

    IF TG_OP = 'UPDATE' THEN
        -- Nada que mexa em orcamento mudou: nao ha o que checar.
        IF NEW.valor_estimado IS NOT DISTINCT FROM OLD.valor_estimado
           AND NEW.cost_center_id IS NOT DISTINCT FROM OLD.cost_center_id
           AND NEW.status IS NOT DISTINCT FROM OLD.status THEN
            RETURN NEW;
        END IF;

        -- O valor antigo ja esta somado no consumo do MESMO centro, a menos que
        -- a solicitacao estivesse em status terminal (nao soma em lugar nenhum).
        v_old_contado := NEW.cost_center_id IS NOT DISTINCT FROM OLD.cost_center_id
                         AND COALESCE(OLD.status, '') NOT IN ('cancelada', 'rejeitada')
                         AND COALESCE(OLD.valor_estimado, 0) > 0;

        v_requerido := COALESCE(NEW.valor_estimado, 0)
                       - CASE WHEN v_old_contado THEN COALESCE(OLD.valor_estimado, 0) ELSE 0 END;

        -- Reduzir valor, ou manter, nunca estoura o teto.
        IF v_requerido <= 0 THEN
            RETURN NEW;
        END IF;
    ELSE
        v_requerido := COALESCE(NEW.valor_estimado, 0);
    END IF;

    v_check := public.check_budget_availability(
        NEW.cost_center_id,
        v_requerido,
        COALESCE(NEW.data_necessidade::date, CURRENT_DATE)
    );

    IF v_check IS NULL OR COALESCE((v_check ->> 'has_budget')::boolean, false) = false THEN
        RETURN NEW;
    END IF;

    IF COALESCE((v_check ->> 'available')::boolean, true) = false THEN
        IF NEW.prioridade = 'urgente' THEN
            RAISE WARNING 'orcamento_insuficiente_auth urgente: solicitacao % passa sem saldo (%)',
                COALESCE(NEW.numero, NEW.id::text), v_check ->> 'message';
            RETURN NEW;
        END IF;

        RAISE EXCEPTION USING
            ERRCODE = 'P0001',
            MESSAGE = 'orcamento_insuficiente: ' || COALESCE(v_check ->> 'message', 'saldo insuficiente no centro de custo');
    END IF;

    RETURN NEW;
END;
$function$
