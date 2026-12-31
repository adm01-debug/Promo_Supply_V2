-- ============================================================================
-- Rollback de 20261207040000_trava_orcamento_no_update.sql
--
-- ATENCAO: isto devolve o furo do UPDATE. Informar o valor na triagem
-- (NovaSolicitacaoModal.tsx:456-462) e um UPDATE em solicitacoes, e sem este
-- gatilho ele nao passa por trava nenhuma -- nem no banco nem na tela. Medido
-- em Postgres 16: com teto 1.000 e solicitacao de 500, o UPDATE para 50.000
-- passava e o valor_comprometido ia a 50.000. `public.pedidos` NAO tem gatilho
-- de orcamento que barre depois (os 12 gatilhos da tabela so contabilizam).
--
-- Use apenas se a trava do UPDATE recusar um caminho legitimo que nao foi
-- previsto. O primeiro suspeito seria contagem dupla: a trava checa o DELTA
-- (valor novo menos o antigo), justamente para nao recusar aumento legitimo.
-- ============================================================================

-- TRANSACAO: recusa que nao para nao recusa. RAISE EXCEPTION dentro de DO
-- aborta so o bloco, e sem transacao o psql segue e executa os DROP da linha
-- seguinte (aconteceu: o desfazer "recusava" e apagava tudo do mesmo jeito).
-- Por isso este arquivo abre BEGIN e fecha COMMIT. Rode com
-- psql -v ON_ERROR_STOP=1 --single-transaction.
begin;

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
$function$;

DROP TRIGGER IF EXISTS guard_solicitacao_exige_orcamento ON public.solicitacoes;
CREATE TRIGGER guard_solicitacao_exige_orcamento
  BEFORE INSERT ON public.solicitacoes
  FOR EACH ROW EXECUTE FUNCTION public.guard_solicitacao_exige_orcamento();

commit;
