-- ============================================================================
-- Rollback de 20261207310000_kpis_pagamentos_exige_papel.sql
--
-- ATENCAO: devolve a get_pagamentos_kpis a guarda so de grupo. Com isso qualquer
-- login do grupo (inclusive `viewer`) volta a ler total pago, pendente e em
-- atraso da empresa chamando a RPC direto pela API, o que a RLS de `pagamentos`
-- nao permite. So rode se a guarda nova estiver barrando um papel legitimo --
-- nesse caso prefira acrescentar o papel a lista da funcao e das policies.
-- ============================================================================

-- TRANSACAO: recusa que nao para nao recusa. RAISE EXCEPTION dentro de DO
-- aborta so o bloco, e sem transacao o psql segue e executa os DROP da linha
-- seguinte (aconteceu: o desfazer "recusava" e apagava tudo do mesmo jeito).
-- Por isso este arquivo abre BEGIN e fecha COMMIT. Rode com
-- psql -v ON_ERROR_STOP=1 --single-transaction.
begin;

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

commit;
