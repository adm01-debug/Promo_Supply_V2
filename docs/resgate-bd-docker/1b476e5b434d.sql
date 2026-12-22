-- Resgatado de banco Docker orfao (esquema 1b476e5b434d); NAO e migration.
-- Itens: TRIGGER:trg_publicar_compra_emitida
-- Origem: 5353ddb80416/sim

CREATE TRIGGER trg_publicar_compra_emitida AFTER INSERT OR UPDATE OF status ON public.pedidos FOR EACH ROW EXECUTE FUNCTION public.publicar_compra_emitida();

