-- Reverte 20261201220000_kpis_recortam_por_empresa.sql: apaga a assinatura com
-- p_empresa_ids e devolve os seis corpos exatamente como estavam em producao
-- (snapshot origin/contexto de 2026-12-01) -- os KPIs voltam a somar o grupo
-- inteiro, ignorando o seletor de empresa.
-- TRANSACAO: recusa que nao para nao recusa. RAISE EXCEPTION dentro de DO
-- aborta so o bloco, e sem transacao o psql segue e executa os DROP da linha
-- seguinte (aconteceu: o desfazer "recusava" e apagava tudo do mesmo jeito).
-- Por isso este arquivo abre BEGIN e fecha COMMIT. Rode com
-- psql -v ON_ERROR_STOP=1 --single-transaction.
begin;

DROP FUNCTION IF EXISTS public.get_compras_dashboard_metrics(uuid, text, uuid, uuid, uuid[]);
DROP FUNCTION IF EXISTS public.get_compras_sla_metrics(uuid, text, uuid, uuid, uuid[]);
DROP FUNCTION IF EXISTS public.get_pedidos_kpis(uuid, uuid[]);
DROP FUNCTION IF EXISTS public.get_solicitacoes_kpis(uuid, uuid[]);
DROP FUNCTION IF EXISTS public.get_pagamentos_kpis(uuid, uuid[]);
DROP FUNCTION IF EXISTS public.get_fornecedores_kpis(uuid, uuid[]);

CREATE OR REPLACE FUNCTION public.get_compras_dashboard_metrics(p_organization_id uuid, p_period text DEFAULT '6m'::text, p_category_id uuid DEFAULT NULL::uuid, p_supplier_id uuid DEFAULT NULL::uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
    v_now TIMESTAMP WITH TIME ZONE := NOW();
    v_interval INTERVAL;
    v_start_date TIMESTAMP WITH TIME ZONE;
    v_prev_start TIMESTAMP WITH TIME ZONE;

    v_kpis JSONB;
    v_pipeline JSONB;
    v_trends JSONB;
    v_top_categories JSONB;
    v_urgent_items JSONB;
    v_cotacao_status JSONB;
BEGIN
    IF auth.uid() IS NULL THEN
        RAISE EXCEPTION 'not authenticated' USING ERRCODE = '42501';
    END IF;

    IF p_organization_id IS DISTINCT FROM public.get_user_grupo_id() THEN
        RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501';
    END IF;

    v_interval := CASE p_period
        WHEN '1m' THEN INTERVAL '1 month'
        WHEN '3m' THEN INTERVAL '3 months'
        WHEN '1y' THEN INTERVAL '1 year'
        ELSE INTERVAL '6 months'
    END;
    v_start_date := date_trunc('day', v_now) - v_interval;
    v_prev_start := v_start_date - v_interval;

    -- 1. KPIs: atual × anterior, mesma base
    WITH sol AS (
        SELECT s.status, s.created_at, s.valor_estimado, s.valor_aprovado
        FROM solicitacoes s
        WHERE s.organization_id = p_organization_id
          AND s.created_at >= v_prev_start AND s.created_at <= v_now
          AND (p_category_id IS NULL OR s.categoria_id = p_category_id)
          AND (p_supplier_id IS NULL OR s.fornecedor_id = p_supplier_id)
    ),
    backlog AS (
        -- Backlog atual × backlog no início da janela (regra no cabeçalho)
        SELECT
            COUNT(*) FILTER (WHERE s.status IN ('pendente', 'em_cotacao')) AS aguardando_cur,
            COUNT(*) FILTER (WHERE s.created_at < v_start_date
                               AND (s.status IN ('pendente', 'em_cotacao')
                                    OR COALESCE(LEAST(s.data_aprovacao, s.data_conclusao), s.updated_at) >= v_start_date)) AS aguardando_prev
        FROM solicitacoes s
        WHERE s.organization_id = p_organization_id
          AND (p_category_id IS NULL OR s.categoria_id = p_category_id)
          AND (p_supplier_id IS NULL OR s.fornecedor_id = p_supplier_id)
    ),
    ped AS (
        SELECT p.data_emissao, p.valor_total
        FROM pedidos p
        WHERE p.organization_id = p_organization_id
          AND p.data_emissao >= v_prev_start::date AND p.data_emissao <= v_now::date
          AND p.status IS DISTINCT FROM 'cancelado'
          AND (p_supplier_id IS NULL OR p.fornecedor_id = p_supplier_id)
          AND (p_category_id IS NULL OR EXISTS (
                SELECT 1 FROM solicitacoes s WHERE s.id = p.solicitacao_id AND s.categoria_id = p_category_id))
    ),
    sol_agg AS (
        SELECT
            COALESCE(SUM(valor_estimado - valor_aprovado) FILTER (WHERE valor_estimado > valor_aprovado AND created_at >= v_start_date), 0) AS economia_cur,
            COALESCE(SUM(valor_estimado - valor_aprovado) FILTER (WHERE valor_estimado > valor_aprovado AND created_at < v_start_date), 0) AS economia_prev
        FROM sol
    ),
    ped_agg AS (
        SELECT
            COALESCE(SUM(valor_total) FILTER (WHERE data_emissao >= v_start_date::date), 0) AS volume_cur,
            COALESCE(SUM(valor_total) FILTER (WHERE data_emissao < v_start_date::date), 0) AS volume_prev
        FROM ped
    )
    SELECT jsonb_build_object(
        'aguardando', jsonb_build_object('current', bl.aguardando_cur, 'previous', bl.aguardando_prev),
        'volume', jsonb_build_object('current', pa.volume_cur, 'previous', pa.volume_prev),
        'economia', jsonb_build_object('current', sa.economia_cur, 'previous', sa.economia_prev)
    ) INTO v_kpis
    FROM sol_agg sa, ped_agg pa, backlog bl;

    -- 2. Pipeline (estado atual, com filtros)
    SELECT jsonb_build_object(
        'solicitacao', (SELECT COUNT(*) FROM solicitacoes s
                        WHERE s.organization_id = p_organization_id AND s.status IN ('pendente', 'em_cotacao')
                          AND (p_category_id IS NULL OR s.categoria_id = p_category_id)
                          AND (p_supplier_id IS NULL OR s.fornecedor_id = p_supplier_id)),
        'cotacao', (SELECT COUNT(*) FROM solicitacoes s
                    WHERE s.organization_id = p_organization_id AND s.status IN ('em_cotacao', 'aprovada')
                      AND (p_category_id IS NULL OR s.categoria_id = p_category_id)
                      AND (p_supplier_id IS NULL OR s.fornecedor_id = p_supplier_id)),
        'pedido', COUNT(*) FILTER (WHERE p.status IN ('pendente', 'aprovado')),
        'pagamento', (SELECT COUNT(*) FROM pagamentos pg
                      WHERE pg.organization_id = p_organization_id AND pg.status IN ('pendente', 'aprovado', 'agendado')
                        AND (p_supplier_id IS NULL OR pg.fornecedor_id = p_supplier_id)
                        AND (p_category_id IS NULL OR EXISTS (
                              SELECT 1 FROM pedidos p2 JOIN solicitacoes s ON s.id = p2.solicitacao_id
                              WHERE p2.id = pg.pedido_id AND s.categoria_id = p_category_id))),
        'transito', COUNT(*) FILTER (WHERE p.status IN ('enviado', 'em_transito')),
        'entregue', COUNT(*) FILTER (WHERE p.status = 'entregue')
    ) INTO v_pipeline
    FROM pedidos p
    WHERE p.organization_id = p_organization_id
      AND (p_supplier_id IS NULL OR p.fornecedor_id = p_supplier_id)
      AND (p_category_id IS NULL OR EXISTS (
            SELECT 1 FROM solicitacoes s WHERE s.id = p.solicitacao_id AND s.categoria_id = p_category_id));

    -- 3. Tendência mensal dentro da janela (cada série agregada à parte)
    SELECT jsonb_agg(jsonb_build_object(
               'month', (CASE EXTRACT(MONTH FROM m.m)::int
                            WHEN 1 THEN 'jan' WHEN 2 THEN 'fev' WHEN 3 THEN 'mar'
                            WHEN 4 THEN 'abr' WHEN 5 THEN 'mai' WHEN 6 THEN 'jun'
                            WHEN 7 THEN 'jul' WHEN 8 THEN 'ago' WHEN 9 THEN 'set'
                            WHEN 10 THEN 'out' WHEN 11 THEN 'nov' ELSE 'dez'
                         END) || '/' || to_char(m.m, 'YY'),
               'pedidos', COALESCE(pc.n, 0),
               'cotacoes', COALESCE(cc.n, 0),
               'economia', COALESCE(ec.v, 0)
           ) ORDER BY m.m) INTO v_trends
    FROM generate_series(date_trunc('month', v_start_date), date_trunc('month', v_now), INTERVAL '1 month') m(m)
    LEFT JOIN (
        SELECT date_trunc('month', p.data_emissao::timestamptz) AS m, COUNT(*) AS n
        FROM pedidos p
        WHERE p.organization_id = p_organization_id
          AND p.data_emissao >= v_start_date::date AND p.data_emissao <= v_now::date
          AND (p_supplier_id IS NULL OR p.fornecedor_id = p_supplier_id)
          AND (p_category_id IS NULL OR EXISTS (
                SELECT 1 FROM solicitacoes s WHERE s.id = p.solicitacao_id AND s.categoria_id = p_category_id))
        GROUP BY 1
    ) pc ON pc.m = m.m
    LEFT JOIN (
        SELECT date_trunc('month', c.created_at) AS m, COUNT(*) AS n
        FROM cotacoes c
        WHERE c.organization_id = p_organization_id
          AND c.created_at >= v_start_date AND c.created_at <= v_now
          AND (p_supplier_id IS NULL OR c.fornecedor_id = p_supplier_id)
          AND (p_category_id IS NULL OR EXISTS (
                SELECT 1 FROM solicitacoes s WHERE s.id = c.solicitacao_id AND s.categoria_id = p_category_id))
        GROUP BY 1
    ) cc ON cc.m = m.m
    LEFT JOIN (
        SELECT date_trunc('month', s.created_at) AS m,
               SUM(s.valor_estimado - s.valor_aprovado) FILTER (WHERE s.valor_estimado > s.valor_aprovado) AS v
        FROM solicitacoes s
        WHERE s.organization_id = p_organization_id
          AND s.created_at >= v_start_date AND s.created_at <= v_now
          AND (p_category_id IS NULL OR s.categoria_id = p_category_id)
          AND (p_supplier_id IS NULL OR s.fornecedor_id = p_supplier_id)
        GROUP BY 1
    ) ec ON ec.m = m.m;

    -- 4. Top categorias (pedidos não cancelados da janela; solicitação e categoria são PK → sem duplicar)
    SELECT jsonb_agg(t) INTO v_top_categories
    FROM (
        SELECT
            cat.nome as name,
            SUM(p.valor_total) as value,
            ROUND(100.0 * SUM(p.valor_total) / NULLIF(SUM(SUM(p.valor_total)) OVER(), 0), 1) as percentage
        FROM pedidos p
        JOIN solicitacoes s ON p.solicitacao_id = s.id
        JOIN categorias cat ON s.categoria_id = cat.id
        WHERE p.organization_id = p_organization_id
          AND p.data_emissao >= v_start_date::date AND p.data_emissao <= v_now::date
          AND p.status IS DISTINCT FROM 'cancelado'
          AND (p_category_id IS NULL OR s.categoria_id = p_category_id)
          AND (p_supplier_id IS NULL OR p.fornecedor_id = p_supplier_id)
        GROUP BY cat.nome
        ORDER BY value DESC
        LIMIT 5
    ) t;

    -- 5. Itens urgentes (estado atual, com filtros)
    SELECT jsonb_agg(t) INTO v_urgent_items
    FROM (
        SELECT
            id,
            numero,
            titulo,
            status,
            data_necessidade,
            'alto' as urgencia
        FROM solicitacoes
        WHERE organization_id = p_organization_id
        AND status IN ('pendente', 'em_cotacao')
        AND (data_necessidade IS NULL OR data_necessidade <= (v_now + INTERVAL '7 days'))
        AND (p_category_id IS NULL OR categoria_id = p_category_id)
        AND (p_supplier_id IS NULL OR fornecedor_id = p_supplier_id)
        ORDER BY data_necessidade ASC NULLS LAST
        LIMIT 5
    ) t;

    -- 6. Status das cotações da janela: 5 status reais, ordem/rótulo/cor fixos
    SELECT CASE WHEN SUM(COALESCE(cnt.n, 0)) = 0 THEN NULL
                ELSE jsonb_agg(jsonb_build_object(
                         'name', st.label,
                         'value', COALESCE(cnt.n, 0),
                         'color', st.color
                     ) ORDER BY st.ord)
           END INTO v_cotacao_status
    FROM (VALUES
        (1, 'pendente',   'Pendente',   '#f59e0b'),
        (2, 'analisando', 'Em análise', '#3b82f6'),
        (3, 'aprovada',   'Aprovada',   '#10b981'),
        (4, 'rejeitada',  'Rejeitada',  '#ef4444'),
        (5, 'expirada',   'Expirada',   '#94a3b8')
    ) AS st(ord, status, label, color)
    LEFT JOIN (
        SELECT c.status, COUNT(*) AS n
        FROM cotacoes c
        WHERE c.organization_id = p_organization_id
          AND c.created_at >= v_start_date AND c.created_at <= v_now
          AND (p_supplier_id IS NULL OR c.fornecedor_id = p_supplier_id)
          AND (p_category_id IS NULL OR EXISTS (
                SELECT 1 FROM solicitacoes s WHERE s.id = c.solicitacao_id AND s.categoria_id = p_category_id))
        GROUP BY c.status
    ) cnt ON cnt.status = st.status;

    RETURN jsonb_build_object(
        'kpis', v_kpis,
        'pipeline', v_pipeline,
        'trends', COALESCE(v_trends, '[]'::jsonb),
        'topCategories', COALESCE(v_top_categories, '[]'::jsonb),
        'urgentItems', COALESCE(v_urgent_items, '[]'::jsonb),
        'cotacaoStatus', COALESCE(v_cotacao_status, '[]'::jsonb)
    );
END;
$function$
;
CREATE OR REPLACE FUNCTION public.get_compras_sla_metrics(p_organization_id uuid, p_period text DEFAULT '6m'::text, p_category_id uuid DEFAULT NULL::uuid, p_supplier_id uuid DEFAULT NULL::uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
    v_now TIMESTAMPTZ := NOW();
    v_interval INTERVAL;
    v_start_date TIMESTAMPTZ;
    v_prev_start TIMESTAMPTZ;
    v_sla JSONB;
BEGIN
    IF auth.uid() IS NULL THEN
        RAISE EXCEPTION 'not authenticated' USING ERRCODE = '42501';
    END IF;

    IF p_organization_id IS DISTINCT FROM public.get_user_grupo_id() THEN
        RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501';
    END IF;

    v_interval := CASE p_period
        WHEN '1m' THEN INTERVAL '1 month'
        WHEN '3m' THEN INTERVAL '3 months'
        WHEN '1y' THEN INTERVAL '1 year'
        ELSE INTERVAL '6 months'
    END;
    v_start_date := date_trunc('day', v_now) - v_interval;
    v_prev_start := v_start_date - v_interval;

    WITH base AS (
        SELECT
            GREATEST(p.data_entrega - s.data_necessidade, 0) AS dias_atraso,
            p.data_entrega >= v_start_date::date AS na_janela
        FROM pedidos p
        JOIN solicitacoes s ON s.id = p.solicitacao_id
        WHERE p.organization_id = p_organization_id
          AND p.status IN ('entregue', 'parcial')
          AND p.data_entrega IS NOT NULL
          AND s.data_necessidade IS NOT NULL
          AND p.data_entrega >= v_prev_start::date
          AND p.data_entrega <= v_now::date
          AND (p_supplier_id IS NULL OR p.fornecedor_id = p_supplier_id)
          AND (p_category_id IS NULL OR s.categoria_id = p_category_id)
    )
    SELECT jsonb_build_object(
        'avgSla', ROUND(COALESCE(AVG(dias_atraso) FILTER (WHERE na_janela), 0)::numeric, 2),
        'taxaSlaReal', ROUND(COALESCE(
            100.0 * COUNT(*) FILTER (WHERE na_janela AND dias_atraso = 0)
                  / NULLIF(COUNT(*) FILTER (WHERE na_janela), 0), 0)::numeric, 1),
        'previousAvgSla', ROUND(COALESCE(AVG(dias_atraso) FILTER (WHERE NOT na_janela), 0)::numeric, 2),
        'previousTaxaSlaReal', ROUND(COALESCE(
            100.0 * COUNT(*) FILTER (WHERE NOT na_janela AND dias_atraso = 0)
                  / NULLIF(COUNT(*) FILTER (WHERE NOT na_janela), 0), 0)::numeric, 1),
        'amostra', COUNT(*) FILTER (WHERE na_janela),
        'amostraAnterior', COUNT(*) FILTER (WHERE NOT na_janela)
    ) INTO v_sla
    FROM base;

    RETURN v_sla;
END;
$function$
;
CREATE OR REPLACE FUNCTION public.get_pedidos_kpis(p_organization_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
    result JSONB;
BEGIN
    IF p_organization_id IS DISTINCT FROM public.get_user_grupo_id() THEN
        RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501';
    END IF;

    SELECT jsonb_build_object(
        'total', COUNT(*),
        'pendentes', COUNT(*) FILTER (WHERE status IN ('pendente', 'aprovado')),
        'emTransito', COUNT(*) FILTER (WHERE status IN ('em_transito', 'enviado')),
        'entregues', COUNT(*) FILTER (WHERE status = 'entregue'),
        'valorTotal', COALESCE(SUM(valor_total), 0)
    ) INTO result
    FROM pedidos
    WHERE organization_id = p_organization_id;

    RETURN result;
END;
$function$
;
CREATE OR REPLACE FUNCTION public.get_solicitacoes_kpis(p_organization_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
    result JSONB;
BEGIN
    IF p_organization_id IS DISTINCT FROM public.get_user_grupo_id() THEN
        RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501';
    END IF;

    SELECT jsonb_build_object(
        'total', COUNT(*),
        'pendentes', COUNT(*) FILTER (WHERE status = 'pendente'),
        'emCotacao', COUNT(*) FILTER (WHERE status = 'em_cotacao'),
        'aprovadas', COUNT(*) FILTER (WHERE status = 'aprovada'),
        'concluidas', COUNT(*) FILTER (WHERE status = 'concluida'),
        'valorTotal', COALESCE(SUM(valor_estimado), 0)
    ) INTO result
    FROM solicitacoes
    WHERE organization_id = p_organization_id;

    RETURN result;
END;
$function$
;
CREATE OR REPLACE FUNCTION public.get_pagamentos_kpis(p_organization_id uuid)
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
    WHERE organization_id = p_organization_id;

    RETURN result;
END;
$function$
;
CREATE OR REPLACE FUNCTION public.get_fornecedores_kpis(p_organization_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
    result JSONB;
BEGIN
    IF p_organization_id IS DISTINCT FROM public.get_user_grupo_id() THEN
        RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501';
    END IF;

    SELECT jsonb_build_object(
        'total', COUNT(*),
        'ativos', COUNT(*) FILTER (WHERE status = 'ativo'),
        'integradosApi', COUNT(*) FILTER (WHERE integrado_api = true),
        'mediaAvaliacao', COALESCE(AVG(avaliacao), 0)
    ) INTO result
    FROM fornecedores
    WHERE organization_id = p_organization_id;

    RETURN result;
END;
$function$
;

REVOKE ALL ON FUNCTION public.get_compras_dashboard_metrics(uuid, text, uuid, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_compras_dashboard_metrics(uuid, text, uuid, uuid) TO authenticated, service_role;
REVOKE ALL ON FUNCTION public.get_compras_sla_metrics(uuid, text, uuid, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_compras_sla_metrics(uuid, text, uuid, uuid) TO authenticated, service_role;
REVOKE ALL ON FUNCTION public.get_pedidos_kpis(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_pedidos_kpis(uuid) TO authenticated, service_role;
REVOKE ALL ON FUNCTION public.get_solicitacoes_kpis(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_solicitacoes_kpis(uuid) TO authenticated, service_role;
REVOKE ALL ON FUNCTION public.get_pagamentos_kpis(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_pagamentos_kpis(uuid) TO authenticated, service_role;
REVOKE ALL ON FUNCTION public.get_fornecedores_kpis(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_fornecedores_kpis(uuid) TO authenticated, service_role;

commit;
