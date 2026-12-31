CREATE OR REPLACE FUNCTION public.guard_solicitacao_exige_orcamento()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
    v_check json;
    v_papel text;
    v_val numeric := COALESCE(NEW.valor_estimado, 0);
    v_requerido numeric;
BEGIN
    BEGIN
        v_papel := coalesce(auth.role(), current_user);
    EXCEPTION WHEN others THEN
        v_papel := current_user;
    END;

    -- created_at decide o ano/mes da reserva e da conferencia: quem vem pela API
    -- nao o escolhe (senao jogaria a reserva num periodo sem consumo).
    IF v_papel IN ('authenticated', 'anon') THEN
        IF TG_OP = 'INSERT' THEN NEW.created_at := now(); ELSE NEW.created_at := OLD.created_at; END IF;
    END IF;

    IF NEW.cost_center_id IS NULL OR v_val <= 0 THEN
        RETURN NEW;
    END IF;

    IF NEW.status IN ('cancelada', 'rejeitada', 'concluida') THEN
        RETURN NEW;
    END IF;

    IF v_papel = 'service_role' OR v_papel = 'postgres' THEN
        RETURN NEW;
    END IF;

    IF TG_OP = 'INSERT' THEN
        v_requerido := v_val;
    ELSIF NEW.cost_center_id IS DISTINCT FROM OLD.cost_center_id
       OR (NEW.status = 'aprovada' AND OLD.status IN ('pendente', 'em_cotacao'))
       OR (NEW.status = 'pendente' AND OLD.status = 'rejeitada') THEN
        v_requerido := v_val;
    ELSIF v_val > COALESCE(OLD.valor_estimado, 0) THEN
        -- So o que ja estava reservado (aprovada/em_andamento) desconta.
        v_requerido := v_val - CASE WHEN OLD.status IN ('aprovada', 'em_andamento')
                                    THEN COALESCE(OLD.valor_estimado, 0) ELSE 0 END;
    ELSE
        RETURN NEW;
    END IF;

    -- Duas aprovacoes ao mesmo tempo nao furam o teto: a segunda espera a primeira.
    PERFORM 1 FROM public.cost_centers WHERE id = NEW.cost_center_id FOR NO KEY UPDATE;

    v_check := public.check_budget_availability(
        NEW.cost_center_id,
        v_requerido,
        COALESCE(NEW.created_at, now())::date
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
