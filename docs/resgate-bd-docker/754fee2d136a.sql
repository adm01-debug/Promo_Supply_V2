-- Resgatado de volume Docker orfao (esquema 754fee2d136a); NAO e migration.
-- Itens: FUNCTION:aplicar_espelho_singu_old
-- Bancos de origem (exemplos): 4a5d98b45e2a/postgres (+0)

CREATE FUNCTION public.aplicar_espelho_singu_old(p_organization_id uuid, p_tenant_id uuid, p_lote jsonb, p_inativar_ausentes boolean DEFAULT false) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $_$
DECLARE
  v_inseridos integer := 0;
