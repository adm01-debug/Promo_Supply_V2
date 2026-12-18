-- ============================================================================
-- get_pagamentos_kpis passa a exigir papel de leitura de pagamentos.
--
-- Hoje a funcao e SECURITY DEFINER (ignora a RLS) e a unica guarda e
-- `p_organization_id IS DISTINCT FROM get_user_grupo_id()`: confere o GRUPO, nao
-- o PAPEL. Qualquer login do grupo -- inclusive `viewer`, o papel que
-- handle_new_user da a todo usuario novo -- chama a RPC direto pela API e recebe
-- total, pendentes, atrasados, valorPendente e valorPago, que a RLS de
-- `pagamentos` nao deixaria ler.
--
-- A guarda nova espelha as policies de SELECT de `public.pagamentos`:
--   "Finance and admin can view payments"  -> admin | finance | coordinator
--   "pagamentos_select_comprador"          -> buyer
-- (mesmo conjunto de ROLES_FINANCEIRO em src/routes/papeisPorRota.ts, que ja
-- protege a rota /pagamentos). Se essas policies mudarem, mude esta lista junto.
--
-- Mesma assinatura (uuid, uuid[]) e mesmo corpo: CREATE OR REPLACE nao cria
-- sobrecarga (ver 20261201220000). GRANT inalterado: authenticated, service_role.
-- Fora de escopo: get_pedidos_kpis, get_fornecedores_kpis e a contagem de
-- pagamentos em get_compras_dashboard_metrics, que tem a mesma guarda so de grupo.
-- ============================================================================

CREATE OR REPLACE FUNCTION public.get_pagamentos_kpis(p_organization_id uuid, p_empresa_ids uuid[] DEFAULT NULL::uuid[])
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
    result JSONB;
    v_hoje DATE := CURRENT_DATE;
BEGIN
    IF p_organization_id IS DISTINCT FROM public.get_user_grupo_id() THEN
        RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501';
    END IF;

    -- Mesmos papeis das policies de SELECT de public.pagamentos.
    IF NOT (
        public.has_role(auth.uid(), 'admin'::app_role)
        OR public.has_role(auth.uid(), 'finance'::app_role)
        OR public.has_role(auth.uid(), 'coordinator'::app_role)
        OR public.has_role(auth.uid(), 'buyer'::app_role)
    ) THEN
        RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501';
    END IF;

    SELECT jsonb_build_object(
        'total', COUNT(*),
        'pendentes', COUNT(*) FILTER (WHERE status IN ('pendente', 'aprovado', 'agendado')),
        'atrasados', COUNT(*) FILTER (WHERE status IN ('pendente', 'aprovado') AND data_vencimento < v_hoje),
        'pagos', COUNT(*) FILTER (WHERE status = 'pago'),
        'valorPendente', COALESCE(SUM(valor - COALESCE(valor_pago, 0)) FILTER (WHERE status NOT IN ('pago', 'cancelado')), 0),
        'valorPago', COALESCE(SUM(valor) FILTER (WHERE status = 'pago'), 0)
    ) INTO result
    FROM pagamentos
    WHERE organization_id = p_organization_id
          AND (p_empresa_ids IS NULL OR tenant_id = ANY(p_empresa_ids));

    RETURN result;
END;
$function$;

REVOKE ALL ON FUNCTION public.get_pagamentos_kpis(uuid, uuid[]) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_pagamentos_kpis(uuid, uuid[]) TO authenticated, service_role;

DO $prova$
DECLARE
    v_oid oid := to_regprocedure('public.get_pagamentos_kpis(uuid, uuid[])');
    v_def text;
    v_papel text;
BEGIN
    IF v_oid IS NULL THEN
        RAISE EXCEPTION 'get_pagamentos_kpis(uuid, uuid[]) nao existe';
    END IF;

    -- Nao pode ter virado sobrecarga.
    IF (SELECT count(*) FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
         WHERE n.nspname = 'public' AND p.proname = 'get_pagamentos_kpis') <> 1 THEN
        RAISE EXCEPTION 'get_pagamentos_kpis tem mais de uma assinatura';
    END IF;

    v_def := pg_get_functiondef(v_oid);
    FOREACH v_papel IN ARRAY ARRAY['admin', 'finance', 'coordinator', 'buyer'] LOOP
        IF position(format('has_role(auth.uid(), ''%s''::app_role)', v_papel) IN v_def) = 0 THEN
            RAISE EXCEPTION 'guarda de papel % ausente em get_pagamentos_kpis', v_papel;
        END IF;
    END LOOP;

    IF NOT (SELECT prosecdef FROM pg_proc WHERE oid = v_oid) THEN
        RAISE EXCEPTION 'get_pagamentos_kpis deixou de ser SECURITY DEFINER';
    END IF;

    IF NOT has_function_privilege('authenticated', v_oid, 'EXECUTE')
       OR NOT has_function_privilege('service_role', v_oid, 'EXECUTE') THEN
        RAISE EXCEPTION 'authenticated/service_role perderam EXECUTE em get_pagamentos_kpis';
    END IF;
    IF has_function_privilege('anon', v_oid, 'EXECUTE') THEN
        RAISE EXCEPTION 'anon nao pode ter EXECUTE em get_pagamentos_kpis';
    END IF;
END
$prova$;
