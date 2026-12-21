-- Resgatado de volume Docker orfao (esquema 37119a67c007); NAO e migration.
-- Itens: TRIGGER:trg_auto_calculate_delivery_penalty
-- Bancos de origem (exemplos): cb56e9e68246/db02 (+0)

CREATE TRIGGER trg_auto_calculate_delivery_penalty AFTER UPDATE ON public.pedidos FOR EACH ROW EXECUTE FUNCTION public.auto_calculate_delivery_penalty();
