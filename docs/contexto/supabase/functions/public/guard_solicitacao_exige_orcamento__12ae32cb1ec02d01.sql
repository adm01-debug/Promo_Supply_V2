CREATE OR REPLACE FUNCTION public.guard_solicitacao_exige_orcamento()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
    v_check json;
    v_papel text;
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

    v_check := public.check_budget_availability(
        NEW.cost_center_id,
        NEW.valor_estimado,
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
