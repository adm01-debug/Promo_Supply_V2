-- Resgatado de volume Docker orfao (esquema 6a2ea99301e6); NAO e migration.
-- Itens: FUNCTION:nova_sem_aprovacao, FUNCTION:f_antiga
-- Bancos de origem (exemplos): 534ae315fae2/postgres (+0)

CREATE FUNCTION public.f_antiga() RETURNS integer
    LANGUAGE sql SECURITY DEFINER
    AS $$select 1$$;
CREATE FUNCTION public.nova_sem_aprovacao() RETURNS integer
    LANGUAGE sql SECURITY DEFINER
    AS $$select 1$$;
