-- Auditoria consolidada 2026-12-05, item #4: "trava de orcamento so na tela".
--
-- O que existia: `check_budget_availability` devolve o saldo e o front
-- (`useSolicitacoes.ts:214-242`, `NovaSolicitacaoModal.tsx:671`) consulta antes
-- de enviar. Os gatilhos do banco so CONTABILIZAM (`valor_comprometido`). Quem
-- fala direto com a API (`insert` em `solicitacoes` sem passar pela tela) grava
-- a solicitacao estourando o teto, e a tela de aprovacao nao tem como saber --
-- o dano so aparece quando o pedido vira gasto.
--
-- O que esta migration faz: o INSERT em `solicitacoes` com `cost_center_id` e
-- `valor_estimado > 0` passa a chamar `check_budget_availability` e recusa
-- (ERRCODE 'P0001' com prefixo `orcamento_insuficiente:`) quando o saldo nao
-- cobre o valor. Decisoes deliberadas, para nao criar regressao:
--
--   * status terminal (`cancelada`, `rejeitada`) nao e barrado -- cancelar e
--     ajuste, nao compromisso novo;
--   * centro sem orcamento cadastrado (`has_budget = false`) continua liberado,
--     igual a tela: sem teto nao ha o que violar;
--   * prioridade `urgente` continua autorizada a estourar, com o mesmo
--     `RAISE WARNING` que a tela ja mostra ao usuario -- a diferenca e que agora
--     fica registrado no log do banco, nao so no toast do navegador;
--   * escrita de sistema (service_role, cron, psql) passa: a base ja trata
--     `service_role` como confiavel para dados de importacao (ver
--     `tenant_in_my_group`, guards de pedido). A trava mira o usuario da API.
--   * UPDATE nao e barrado: reajuste de valor em solicitacao ja aprovada e
--     fluxo de correcao; o gatilho de pedido e que barra o que gasta.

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
FOR EACH ROW
EXECUTE FUNCTION public.guard_solicitacao_exige_orcamento();

COMMENT ON FUNCTION public.guard_solicitacao_exige_orcamento() IS
  'Auditoria 05/12 item #4: INSERT em solicitacoes sem saldo no centro de custo e recusado (P0001 orcamento_insuficiente). Urgente passa com WARNING; service_role/postgres passam; centro sem orcamento cadastrado passa.';

-- Prova: um centro com teto 1.000. Como usuario da API (`authenticated`), 2.000
-- e recusado com P0001; 500 passa; 2.000 urgente passa com WARNING; status
-- cancelada passa; e service_role (importacao/cron) nao e barrado.
DO $prova$
DECLARE
    v_tenant uuid;
    v_cc uuid;
    v_nome text := 'PROVA ORC ' || substr(md5(random()::text), 1, 8);
    v_recusou boolean := false;
    v_ok int := 0;
BEGIN
    SELECT id INTO v_tenant FROM public.tenants ORDER BY created_at LIMIT 1;
    IF v_tenant IS NULL THEN
        RAISE NOTICE 'prova ignorada: nenhum tenant';
        RETURN;
    END IF;

    INSERT INTO public.cost_centers (tenant_id, name, code, total_budget)
    VALUES (v_tenant, v_nome, 'PROVA-' || substr(md5(random()::text), 1, 6), 1000)
    RETURNING id INTO v_cc;

    PERFORM set_config('request.jwt.claims', json_build_object('role', 'authenticated', 'sub', gen_random_uuid())::text, true);

    BEGIN
        INSERT INTO public.solicitacoes (tenant_id, cost_center_id, titulo, valor_estimado, status, prioridade)
        VALUES (v_tenant, v_cc, 'prova acima do teto', 2000, 'pendente', 'normal');
    EXCEPTION WHEN sqlstate 'P0001' THEN
        v_recusou := true;
    END;
    IF v_recusou THEN v_ok := v_ok + 1; END IF;

    BEGIN
        INSERT INTO public.solicitacoes (tenant_id, cost_center_id, titulo, valor_estimado, status, prioridade)
        VALUES (v_tenant, v_cc, 'prova dentro do teto', 500, 'pendente', 'normal');
        v_ok := v_ok + 1;
    EXCEPTION WHEN others THEN
        RAISE NOTICE 'prova: dentro do teto deveria passar (%)', SQLERRM;
    END;

    BEGIN
        INSERT INTO public.solicitacoes (tenant_id, cost_center_id, titulo, valor_estimado, status, prioridade)
        VALUES (v_tenant, v_cc, 'prova urgente sem saldo', 2000, 'pendente', 'urgente');
        v_ok := v_ok + 1;
    EXCEPTION WHEN others THEN
        RAISE NOTICE 'prova: urgente deveria passar com WARNING (%)', SQLERRM;
    END;

    BEGIN
        INSERT INTO public.solicitacoes (tenant_id, cost_center_id, titulo, valor_estimado, status, prioridade)
        VALUES (v_tenant, v_cc, 'prova cancelada acima do teto', 2000, 'cancelada', 'normal');
        v_ok := v_ok + 1;
    EXCEPTION WHEN others THEN
        RAISE NOTICE 'prova: cancelada deveria passar (%)', SQLERRM;
    END;

    PERFORM set_config('request.jwt.claims', json_build_object('role', 'service_role')::text, true);
    BEGIN
        INSERT INTO public.solicitacoes (tenant_id, cost_center_id, titulo, valor_estimado, status, prioridade)
        VALUES (v_tenant, v_cc, 'prova importacao', 999999, 'pendente', 'normal');
        v_ok := v_ok + 1;
    EXCEPTION WHEN others THEN
        RAISE NOTICE 'prova: service_role deveria passar (%)', SQLERRM;
    END;

    PERFORM set_config('request.jwt.claims', '', true);
    DELETE FROM public.solicitacoes WHERE cost_center_id = v_cc;
    DELETE FROM public.cost_centers WHERE id = v_cc;

    IF v_ok <> 5 THEN
        RAISE EXCEPTION 'prova falhou: % de 5 cenarios corretos', v_ok;
    END IF;
    RAISE NOTICE 'ok: trava de orcamento vale no banco (5/5 cenarios)';
END;
$prova$;
