-- ============================================================================
-- Remove o cron duplicado de expiracao de contrato.
--
-- Medido em producao em 06/12/2026: dois jobs chamam a MESMA edge
-- `check-expiry-alerts`, com tres horas de diferenca.
--
--   job 115  contract-expiry-check   0 7 * * *   _invoke_edge_function('check-expiry-alerts')
--   job 117  expiry-alerts-check     0 10 * * *  _invoke_edge_function('check-expiry-alerts')
--
-- A edge ja deduplica por dia (`insertNotification(..., { dedupeSince: todayStr })`,
-- check-expiry-alerts/index.ts:230 e :240), entao a segunda rodada e' no-op --
-- nao duplica aviso, apenas paga uma invocacao de edge por dia em repo privado.
--
-- Nenhum dos dois jobs existe em supabase/migrations/: foram criados direto no
-- banco, fora do caminho de migration. E' a origem da duplicata. Dos dois, o
-- que fica e' o de 07h, horario em que a operacao ja conta com o aviso no
-- inicio do expediente.
--
-- COMO O JOB E' REMOVIDO (mesma licao de 20261121180000 e 20261127130000):
--   `cron.unschedule(nome)` so enxerga job do proprio role. A conexao do
--   `aplicar-migration-prod.yml` e' postgres, dono dos jobs, entao ali funciona;
--   se um dia o arquivo rodar por outra conexao, o erro e' de permissao e o
--   proprio canal reaplica como postgres -- nao fica meio aplicado.
--   O unschedule e' por jobname, nao por jobid: jobid nao e' estavel entre
--   projetos e uma recriacao pelo dashboard muda o numero.
--
-- Idempotente: rodar duas vezes nao muda nada.
-- Termina com bloco DO que prova que sobrou exatamente 1 job para a edge.
-- ============================================================================

do $do$
begin
  if exists (select 1 from cron.job where jobname = 'expiry-alerts-check') then
    perform cron.unschedule('expiry-alerts-check');
  end if;
end
$do$;

do $$
declare
  v_jobs int;
begin
  select count(*) into v_jobs from cron.job where command like '%check-expiry-alerts%';
  if v_jobs <> 1 then
    raise exception 'esperava 1 job de check-expiry-alerts, encontrei %', v_jobs;
  end if;
  raise notice 'ok: 1 job de check-expiry-alerts ativo';
end $$;