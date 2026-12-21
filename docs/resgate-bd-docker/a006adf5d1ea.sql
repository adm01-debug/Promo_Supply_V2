-- Resgatado de volume Docker orfao (esquema a006adf5d1ea); NAO e migration.
-- Itens: TRIGGER:trg_budget_pedido, TRIGGER:trg_budget_solicitacao, TRIGGER:trg_budget_pagamento
-- Bancos de origem (exemplos): cb56e9e68246/orc (+0)

CREATE TRIGGER trg_budget_pagamento AFTER INSERT OR UPDATE ON public.pagamentos FOR EACH ROW EXECUTE FUNCTION public.sync_budget_on_payment();
CREATE TRIGGER trg_budget_pedido AFTER INSERT OR UPDATE ON public.pedidos FOR EACH ROW EXECUTE FUNCTION public.handle_pedido_budget_realization();
CREATE TRIGGER trg_budget_solicitacao AFTER INSERT OR DELETE OR UPDATE ON public.solicitacoes FOR EACH ROW EXECUTE FUNCTION public.update_budget_on_solicitacao_change();
