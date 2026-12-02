-- ============================================================================
-- Etapa 148, de novo -- e agora na causa.
--
-- O cartao de saude dos scanners voltou a marcar `critical` permanente para um
-- job que roda normalmente. Medido em producao em 2026-12-02:
--
--   admin_scan_runs_sla_status():
--     refresh_mv_dashboard_kpis | critical | sla_minutes 45 | idade 1193 min
--
--   cron.job: refresh-mv-dashboard-kpis | schedule '20 4 * * *' | active
--   health_scan_runs, execucoes por dia:
--     24/11: 87   25/11: 96   26/11: 35   27/11..01/12: 1 por dia
--
-- Ou seja: o job rodava a cada 15 min, passou a rodar 1x/dia em 26/11, e o SLA
-- de 45 min ficou cravado a mao na migration 20261126151000. Com cadencia
-- diaria e teto de 90 min (sla*2), o painel fica vermelho ~22h de cada 24h.
--
-- A correcao de 20261126151000 arrumou QUAIS nomes entram no catalogo; o numero
-- continuou copiado a mao da cadencia da epoca. Enquanto o SLA for literal,
-- qualquer mudanca de `cron.job.schedule` o deixa errado de novo -- foi o que
-- aconteceu. Entao o catalogo passa a guardar o NOME DO JOB, e o SLA e
-- calculado do agendamento real.
--
-- Nada e inventado quando o agendamento nao da para ler: `sla_minutes` sai NULL
-- e, pela regra que ja existia, comparacao com NULL nao e verdadeira e o health
-- cai no ELSE 'ok'. Preferir 'ok' a um 'critical' falso e a decisao que a
-- propria 20261126151000 tomou; aqui ela e mantida.
--
-- Assinatura inalterada (6 colunas): `src/pages/admin/ScanRunsSlaCard.tsx` nao
-- muda.
-- ============================================================================

-- ---------------------------------------------------------------------------
-- 1. Intervalo esperado, em minutos, de uma expressao cron de 5 campos.
--    Cobre as 5 formas que existem em producao (medido em 2026-12-02, 21 linhas
--    ativas em cron.job): '* * * * *', '*/N * * * *', 'M * * * *' (de hora em
--    hora), 'M H * * *' (diario) e 'M H * * D' (semanal). Qualquer outra forma
--    devolve NULL de proposito -- chutar um intervalo e o que gerou este bug.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.cron_intervalo_minutos(p_schedule text)
RETURNS integer
LANGUAGE plpgsql
IMMUTABLE
SET search_path = public
AS $function$
DECLARE
  s      text;
  campos text[];
  mi     text;
  ho     text;
  dom    text;
  mon    text;
  dow    text;
  passo  integer;
BEGIN
  IF p_schedule IS NULL THEN RETURN NULL; END IF;
  -- Normaliza espacos repetidos para poder dividir por um separador unico.
  s := btrim(regexp_replace(p_schedule, '\s+', ' ', 'g'));
  IF s = '' THEN RETURN NULL; END IF;

  campos := string_to_array(s, ' ');
  IF array_length(campos, 1) <> 5 THEN RETURN NULL; END IF;

  mi  := campos[1];
  ho  := campos[2];
  dom := campos[3];
  mon := campos[4];
  dow := campos[5];

  -- Dia-do-mes e mes especificos sairiam da escala de minutos (mensal/anual):
  -- sem suporte, melhor NULL que um numero errado.
  IF dom <> '*' OR mon <> '*' THEN RETURN NULL; END IF;

  -- '*/N * * * *' -> a cada N minutos.
  IF mi ~ '^\*/[0-9]+$' AND ho = '*' AND dow = '*' THEN
    passo := substring(mi from 3)::integer;
    IF passo <= 0 OR passo > 59 THEN RETURN NULL; END IF;
    RETURN passo;
  END IF;

  -- '* * * * *' -> a cada minuto.
  IF mi = '*' AND ho = '*' AND dow = '*' THEN
    RETURN 1;
  END IF;

  -- 'M * * * *' -> de hora em hora.
  IF mi ~ '^[0-9]+$' AND ho = '*' AND dow = '*' THEN
    RETURN 60;
  END IF;

  -- 'M */N * * *' -> a cada N horas.
  IF mi ~ '^[0-9]+$' AND ho ~ '^\*/[0-9]+$' AND dow = '*' THEN
    passo := substring(ho from 3)::integer;
    IF passo <= 0 OR passo > 23 THEN RETURN NULL; END IF;
    RETURN passo * 60;
  END IF;

  -- 'M H * * *' -> 1x por dia.
  IF mi ~ '^[0-9]+$' AND ho ~ '^[0-9]+$' AND dow = '*' THEN
    RETURN 1440;
  END IF;

  -- 'M H * * D' -> 1x por semana (um unico dia da semana).
  IF mi ~ '^[0-9]+$' AND ho ~ '^[0-9]+$' AND dow ~ '^[0-7]$' THEN
    RETURN 10080;
  END IF;

  RETURN NULL;
EXCEPTION WHEN others THEN
  -- Um painel de saude nunca pode derrubar a consulta que o alimenta.
  RETURN NULL;
END;
$function$;

COMMENT ON FUNCTION public.cron_intervalo_minutos(text) IS
  'Etapa 148: intervalo esperado (minutos) de uma expressao cron de 5 campos. Cobre as formas usadas em producao; devolve NULL para o que nao souber ler, para nunca gerar SLA inventado.';

-- ---------------------------------------------------------------------------
-- 2. Folga aceitavel sobre o intervalo.
--    `late` em sla_minutes, `critical` em sla_minutes*2 (regra que ja existia).
--    1,5x do intervalo evita o pisca-pisca de quem estoura o SLA no exato
--    instante da proxima execucao; o piso de +10 min da respiro a job de 1 min.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.sla_minutos_do_job(p_jobname text)
RETURNS integer
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $function$
  SELECT greatest(ceil(i.intervalo * 1.5)::integer, i.intervalo + 10)
  FROM (
    SELECT public.cron_intervalo_minutos(j.schedule) AS intervalo
    FROM cron.job j
    WHERE j.jobname = p_jobname AND j.active
    ORDER BY j.jobid
    LIMIT 1
  ) i
  WHERE i.intervalo IS NOT NULL;
$function$;

COMMENT ON FUNCTION public.sla_minutos_do_job(text) IS
  'Etapa 148: SLA em minutos derivado do agendamento ativo do job em cron.job (1,5x do intervalo, piso de +10 min). NULL quando o job nao existe, esta inativo ou o agendamento nao e legivel.';

REVOKE EXECUTE ON FUNCTION public.sla_minutos_do_job(text) FROM PUBLIC;
GRANT  EXECUTE ON FUNCTION public.sla_minutos_do_job(text) TO authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 3. O catalogo guarda o nome do job, nao o numero.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.admin_scan_runs_sla_status()
RETURNS TABLE (
  scan_name        text,
  last_run_at      timestamptz,
  age_minutes      integer,
  sla_minutes      integer,
  last_status      text,
  health           text
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $function$
  WITH catalogo(scan_name, jobname) AS (
    VALUES
      -- Para vigiar um scanner novo, basta uma linha aqui: o SLA sai do cron.
      ('lgpd_retention',            'lgpd_retention_daily'),
      ('refresh_mv_dashboard_kpis', 'refresh-mv-dashboard-kpis')
  ),
  sla AS (
    SELECT c.scan_name, public.sla_minutos_do_job(c.jobname) AS sla_minutes
    FROM catalogo c
  ),
  latest AS (
    SELECT DISTINCT ON (h.scan_name)
      h.scan_name,
      COALESCE(h.finished_at, h.started_at) AS last_run_at,
      COALESCE(h.status, CASE WHEN h.failed_count > 0 THEN 'failed' ELSE 'ok' END) AS last_status
    FROM public.health_scan_runs h
    WHERE h.scan_name IS NOT NULL
    ORDER BY h.scan_name, COALESCE(h.finished_at, h.started_at) DESC
  )
  SELECT
    COALESCE(l.scan_name, sla.scan_name)                                            AS scan_name,
    l.last_run_at                                                                   AS last_run_at,
    CASE
      WHEN l.last_run_at IS NULL THEN NULL
      ELSE EXTRACT(EPOCH FROM (now() - l.last_run_at))::int / 60
    END                                                                             AS age_minutes,
    sla.sla_minutes                                                                 AS sla_minutes,
    l.last_status                                                                   AS last_status,
    CASE
      WHEN l.last_run_at IS NULL                                                   THEN 'critical'
      WHEN l.last_status IN ('failed','error')                                     THEN 'critical'
      WHEN EXTRACT(EPOCH FROM (now() - l.last_run_at))/60 > sla.sla_minutes * 2    THEN 'critical'
      WHEN EXTRACT(EPOCH FROM (now() - l.last_run_at))/60 > sla.sla_minutes        THEN 'late'
      ELSE 'ok'
    END                                                                             AS health
  FROM sla
  FULL OUTER JOIN latest l USING (scan_name);
$function$;

REVOKE EXECUTE ON FUNCTION public.admin_scan_runs_sla_status() FROM PUBLIC;
GRANT  EXECUTE ON FUNCTION public.admin_scan_runs_sla_status() TO authenticated, service_role;

COMMENT ON FUNCTION public.admin_scan_runs_sla_status() IS
  'Onda 72 (R-12) + etapa 148: SLA por scan_name DERIVADO de cron.job.schedule (via sla_minutos_do_job), nao mais cravado a mao -- era o que fazia refresh_mv_dashboard_kpis ficar critical permanente depois de a cadencia virar 1x/dia. Nome fora do catalogo, job inativo ou agendamento ilegivel saem com sla_minutes nulo e health ok (nunca critical por falta de cadastro).';
