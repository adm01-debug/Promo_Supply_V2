-- Os 13 scanners de saude do banco (public.run_all_health_scans) nao tinham
-- agendamento: cron.job nao tinha nenhuma entrada chamando a funcao, embora o
-- job 1 (cleanup-health-scan-runs) apague os registros de execucao todo dia e o
-- job 111 rode um scanner isolado. Ou seja, deadlock, autovacuum parado, bloat de
-- TOAST, XID wraparound, slot de replicacao, indice invalido/duplicado, indice sem
-- uso, FK sem indice, sequence perto do limite, transacao longa, espera de lock,
-- higiene de schema e alerta esquecido nao eram detectados por ninguem.
--
-- Medido em producao (06/12/2026) com a funcao rodando em transacao revertida:
--   13/13 scanners ok, 0 falhas, 486 ms de duracao total;
--   primeira execucao gera 25 alertas de backlog (24 schema_hygiene_updated_at +
--   1 stale_alerts) e a SEGUNDA execucao gera 0 — os scanners deduplicam contra
--   alerta aberto, entao o agendamento horario nao inunda a tela.
-- Antes deste agendamento a funcao estava quebrada por efeito colateral do
-- gatilho compartilhado (ver 20261206063000): agora o INSERT do alerta passa.
--
-- Horario copiado do modelo que o repo ja usava em
-- 20260712195527_2f3ed84f-104a-4828-8d30-2e569a97d1e9.sql:114-126 ('17 * * * *').
-- Idempotente: remove o agendamento antes de recriar.

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'run-all-health-scans-hourly') THEN
    PERFORM cron.unschedule('run-all-health-scans-hourly');
  END IF;

  PERFORM cron.schedule(
    'run-all-health-scans-hourly',
    '17 * * * *',
    $cron$ SELECT public.run_all_health_scans(); $cron$
  );
END $$;

DO $$
DECLARE
  _sched text;
  _ativo boolean;
  _cmd   text;
BEGIN
  SELECT schedule, active, command INTO _sched, _ativo, _cmd
    FROM cron.job WHERE jobname = 'run-all-health-scans-hourly';

  IF _sched IS NULL THEN
    RAISE EXCEPTION 'cron run-all-health-scans-hourly nao foi criado';
  END IF;
  IF _sched <> '17 * * * *' THEN
    RAISE EXCEPTION 'cron run-all-health-scans-hourly com horario inesperado: %', _sched;
  END IF;
  IF NOT _ativo THEN
    RAISE EXCEPTION 'cron run-all-health-scans-hourly criado inativo';
  END IF;
  IF _cmd NOT LIKE '%run_all_health_scans%' THEN
    RAISE EXCEPTION 'cron run-all-health-scans-hourly nao chama run_all_health_scans: %', _cmd;
  END IF;

  RAISE NOTICE 'cron run-all-health-scans-hourly ativo em %', _sched;
END $$;
