-- Volta atras de 20270111110000_orcamento_reserva_na_aprovacao_consumo_no_pagamento.sql:
-- religa os gatilhos antigos (reserva na criacao da solicitacao, consumo no pedido) e
-- desfaz a conciliacao. O saldo fica como esta: nada e apagado do razao.
DROP TRIGGER IF EXISTS trg_orcamento_saldo_inicial ON public.department_budgets;
DROP TRIGGER IF EXISTS trg_orcamento_solicitacoes ON public.solicitacoes;
DROP TRIGGER IF EXISTS trg_orcamento_pedidos ON public.pedidos;
DROP TRIGGER IF EXISTS trg_orcamento_pagamentos ON public.pagamentos;
DROP TRIGGER IF EXISTS trg_approval_steps_fecha_fluxo ON public.approval_steps;

CREATE TRIGGER trg_update_budget_on_solicitacao
AFTER INSERT OR UPDATE OR DELETE ON public.solicitacoes
FOR EACH ROW
EXECUTE FUNCTION public.update_budget_on_solicitacao_change();

CREATE TRIGGER trg_pedido_budget_sync
AFTER INSERT OR UPDATE ON public.pedidos
FOR EACH ROW EXECUTE FUNCTION public.handle_pedido_budget_realization();

DROP FUNCTION IF EXISTS public.orcamento_sincronizar(text, uuid);
DROP FUNCTION IF EXISTS public.orcamento_ao_mudar();
DROP FUNCTION IF EXISTS public.orcamento_saldo_do_razao(uuid);
DROP FUNCTION IF EXISTS public.orcamento_saldo_inicial();
