-- Resgatado de volume Docker orfao (esquema 162776fcf9b3); NAO e migration.
-- Itens: FUNCTION:funcao_nao_aprovada
-- Bancos de origem (exemplos): fea83b83720d/postgres (+0)

CREATE FUNCTION public.funcao_nao_aprovada() RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public', 'pg_catalog'
    AS $$ begin return '{}'::jsonb; end; $$;
