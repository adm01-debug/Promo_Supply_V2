-- ---------------------------------------------------------------------------
-- Trava de orcamento tambem no UPDATE de solicitacoes (auditoria 05/12 #4)
--
-- A 20261205120000 fechou o INSERT e deixou o UPDATE de fora com esta
-- justificativa, escrita no proprio arquivo (:26-28): "UPDATE nao e barrado:
-- reajuste de valor em solicitacao ja aprovada e fluxo de correcao; o gatilho
-- de pedido e que barra o que gasta". A premissa e falsa: `public.pedidos` nao
-- tem nenhum gatilho de orcamento que barre -- os 12 gatilhos da tabela sao
-- guard de exclusao, guard de solicitacao aprovada, tenant, pagamento
-- automatico, multa, score, status, saldo e `trg_pedido_budget_sync`, que
-- apenas CONTABILIZA (`handle_pedido_budget_realization`).
--
-- Consequencia medida: informar o valor depois da criacao -- que e o caminho
-- normal de triagem, `NovaSolicitacaoModal.tsx:456-462` -- e um UPDATE, logo
-- nao passava por trava nenhuma, nem no banco nem na tela
-- (`salvarValorDaCorrecao` nao consulta orcamento). Qualquer valor acima do
-- teto do centro de custo entrava, e o gatilho
-- `b0_recalcular_ao_informar_valor` seguia decidindo a alcada sobre ele.
--
-- MATEMATICA: no UPDATE o valor ANTIGO da propria solicitacao ja esta somado em
-- `valor_comprometido` (ou no SUM do fallback de `cost_centers`), entao checar o
-- valor novo inteiro recusaria aumento legitimo por contagem dupla -- com teto
-- 1.000 e solicitacao de 500, subir para 800 (exposicao real 800) seria
-- recusado porque available = 500. A trava checa o DELTA: so o aumento precisa
-- caber no saldo. O valor antigo deixa de contar quando ele nao estava somado:
-- status de origem terminal (`cancelada`/`rejeitada`) ou troca de centro de
-- custo (o antigo volta para o centro de origem).
--
-- O que continua liberado, igual ao INSERT: centro sem orcamento cadastrado,
-- prioridade `urgente` (com WARNING no log), status terminal e escrita de
-- sistema (service_role/postgres).
-- ---------------------------------------------------------------------------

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
$function$;

COMMENT ON FUNCTION public.guard_solicitacao_exige_orcamento() IS
  'Auditoria 05/12 item #4: INSERT e UPDATE em solicitacoes sem saldo no centro de custo sao recusados (P0001 orcamento_insuficiente). No UPDATE checa o DELTA, porque o valor antigo ja esta somado em valor_comprometido. Urgente passa com WARNING; service_role/postgres passam; centro sem orcamento cadastrado passa.';

-- O gatilho existente so cobre INSERT; recria cobrindo UPDATE tambem, sem
-- mudar de nome (a ordem alfabetica entre gatilhos de solicitacoes e mantida).
DROP TRIGGER IF EXISTS guard_solicitacao_exige_orcamento ON public.solicitacoes;
CREATE TRIGGER guard_solicitacao_exige_orcamento
  BEFORE INSERT OR UPDATE ON public.solicitacoes
  FOR EACH ROW EXECUTE FUNCTION public.guard_solicitacao_exige_orcamento();

-- ---------------------------------------------------------------------------
-- Prova
-- ---------------------------------------------------------------------------
DO $prova$
DECLARE
  v_eventos text;
BEGIN
  SELECT string_agg(lower(t.evento), ',' ORDER BY lower(t.evento))
    INTO v_eventos
    FROM (
      SELECT unnest(ARRAY['INSERT','UPDATE','DELETE']) AS evento
    ) t
   WHERE EXISTS (
     SELECT 1
       FROM pg_trigger tg
       JOIN pg_class c ON c.oid = tg.tgrelid
      WHERE c.relname = 'solicitacoes'
        AND tg.tgname = 'guard_solicitacao_exige_orcamento'
        AND NOT tg.tgisinternal
        AND (
          (t.evento = 'INSERT' AND (tg.tgtype & 4) > 0) OR
          (t.evento = 'UPDATE' AND (tg.tgtype & 16) > 0) OR
          (t.evento = 'DELETE' AND (tg.tgtype & 8) > 0)
        )
   );

  IF v_eventos IS DISTINCT FROM 'insert,update' THEN
    RAISE EXCEPTION 'gatilho guard_solicitacao_exige_orcamento cobre "%", esperado "insert,update"', COALESCE(v_eventos, 'nada');
  END IF;

  IF position('v_requerido' IN pg_get_functiondef('public.guard_solicitacao_exige_orcamento()'::regprocedure)) = 0 THEN
    RAISE EXCEPTION 'guard_solicitacao_exige_orcamento nao checa o delta no UPDATE';
  END IF;
END
$prova$;
