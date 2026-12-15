-- ============================================================================
-- Porta de leitura do Supply para a politica de prazo de entrega:
-- aceite medio por fornecedor (fase 3 -- "Compra e aceite do fornecedor").
--
-- Por que existe: a politica de prazo precisa do tempo REAL entre o pedido
-- liberado e o aceite do fornecedor. Sem essa medida a etapa 3 usa o tempo padrao
-- cadastrado e o orcamento sai marcado como "estimativa"
-- (ESPEC-POLITICA-DE-PRAZO-DE-ENTREGA.md, §5 e §9). O Supply e' dono do tempo
-- dessa etapa, entao a leitura nasce AQUI e os outros sistemas consomem daqui --
-- nenhum deles recalcula a media por conta propria.
--
-- O que mede, exatamente:
--   inicio  = pedidos.triagem_ok_em        (fallback: pedidos.created_at, para
--             pedido antigo, anterior a coluna de triagem)
--   aceite  = pedidos.producao_inicio_em   com producao_inicio_origem = 'aceite_fornecedor'
--   duracao = aceite - inicio, em horas de calendario corrido
--
-- Dias uteis NAO sao calculados aqui de proposito: o calendario e' do
-- Departamento Pessoal (dono unico) e a conversao acontece no motor da politica.
--
-- Sem numero inventado: fornecedor sem nenhum pedido aceito NAO aparece na view.
-- O consumidor que nao encontra o fornecedor cai no tempo padrao e marca a etapa
-- como "estimativa"; `amostras` vai junto para ele pesar a media.
-- Aceite anterior a triagem (relogio furado, dado corrigido a mao) e' descartado.
--
-- Nao confundir com fornecedores.prazo_medio_entrega: aquele e' o prazo
-- cadastral prometido; esta view e' o tempo MEDIDO no aceite.
--
-- security_invoker = true: a view le com as permissoes e a RLS de quem consulta,
-- entao nenhum tenant ve pedido de outro. Nada de SECURITY DEFINER aqui -- e'
-- agregado de leitura, nao precisa passar por cima da RLS.
--
-- Idempotente: CREATE OR REPLACE VIEW.
-- Reversao: supabase/rollbacks/20261216120000_revert_porta_prazo_aceite_por_fornecedor.sql
-- Prova: supabase/tests/sql/prazo_aceite_por_fornecedor.{sh,stub.sql,test.sql}
-- ============================================================================

CREATE OR REPLACE VIEW public.prazo_aceite_por_fornecedor
WITH (security_invoker = true) AS
WITH aceites AS (
  SELECT
    p.fornecedor_id,
    p.tenant_id,
    p.producao_inicio_em AS aceite_em,
    extract(epoch FROM (p.producao_inicio_em - coalesce(p.triagem_ok_em, p.created_at))) / 3600.0 AS horas
  FROM public.pedidos p
  WHERE p.producao_inicio_em IS NOT NULL
    AND p.producao_inicio_origem = 'aceite_fornecedor'
    AND p.fornecedor_id IS NOT NULL
    -- aceite anterior ao inicio da contagem e' dado inconsistente: fora da media
    AND p.producao_inicio_em >= coalesce(p.triagem_ok_em, p.created_at)
)
SELECT
  a.fornecedor_id,
  coalesce(f.nome_fantasia, f.razao_social)                    AS fornecedor_nome,
  a.tenant_id,
  count(*)                                                     AS amostras,
  round(avg(a.horas)::numeric, 2)                              AS aceite_medio_horas,
  round((percentile_cont(0.5) WITHIN GROUP (ORDER BY a.horas))::numeric, 2) AS aceite_mediano_horas,
  round(min(a.horas)::numeric, 2)                              AS aceite_minimo_horas,
  round(max(a.horas)::numeric, 2)                              AS aceite_maximo_horas,
  min(a.aceite_em)                                             AS primeiro_aceite_em,
  max(a.aceite_em)                                             AS ultimo_aceite_em
FROM aceites a
LEFT JOIN public.fornecedores f ON f.id = a.fornecedor_id
GROUP BY a.fornecedor_id, coalesce(f.nome_fantasia, f.razao_social), a.tenant_id;

COMMENT ON VIEW public.prazo_aceite_por_fornecedor IS
  'Porta de leitura do Supply para a politica de prazo (fase 3): aceite do fornecedor medido de triagem_ok_em ate producao_inicio_em (origem aceite_fornecedor), em horas corridas, por fornecedor e tenant. amostras=0 nao aparece; o consumidor usa o tempo padrao e marca estimativa. Dias uteis sao convertidos pelo motor da politica com o calendario do DP.';

REVOKE ALL ON public.prazo_aceite_por_fornecedor FROM PUBLIC, anon;
GRANT SELECT ON public.prazo_aceite_por_fornecedor TO authenticated, service_role;

DO $prova$
DECLARE
  v_invoker text;
BEGIN
  IF to_regclass('public.prazo_aceite_por_fornecedor') IS NULL THEN
    RAISE EXCEPTION 'porta de leitura nao foi criada';
  END IF;
  SELECT array_to_string(c.reloptions, ',') INTO v_invoker
  FROM pg_class c
  JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public' AND c.relname = 'prazo_aceite_por_fornecedor';
  IF coalesce(v_invoker, '') NOT LIKE '%security_invoker=%' THEN
    RAISE EXCEPTION 'a view nasceu SEM security_invoker (reloptions=%)', v_invoker;
  END IF;
END
$prova$;