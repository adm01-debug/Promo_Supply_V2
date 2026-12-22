-- Resgatado de volume Docker orfao (esquema 6fdb04d875e4); NAO e migration.
-- Itens: TRIGGER:trg_a, TRIGGER:trg_b
-- Bancos de origem (exemplos): 34a421bca6d0/t (+0)

CREATE TRIGGER trg_a BEFORE UPDATE ON public.t_sem_a FOR EACH ROW EXECUTE FUNCTION public.toca_updated_at();
CREATE TRIGGER trg_b BEFORE UPDATE ON public.t_sem_b FOR EACH ROW EXECUTE FUNCTION public.toca_updated_at();
