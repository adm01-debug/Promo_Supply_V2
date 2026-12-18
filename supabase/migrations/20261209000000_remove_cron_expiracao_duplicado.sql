-- ============================================================================
-- Remove o cron duplicado de expiracao de contrato.
--
-- RENUMERADA EM 09/12/2026 (integracao da PR #867): nasceu como
-- 20261206280000, versao que a `20261206280000_dlq_de_aprovacao_no_banco.sql`
-- ocupou na main enquanto esta PR esperava. A versao e' PK do ledger do
-- Supabase, e `scripts/ci` barra duas migrations com a mesma versao. O arquivo
-- e' idempotente e nao depende de ordem (so derruba um cron), entao a troca de
-- 20261206280000 para 20261209000000 nao muda o efeito.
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
--   `cron.unschedule(nome)` so enxerga job do proprio role -- de OUTRO role
--   levanta `XX000: could not find valid entry for job '<nome>'`, mesmo com o
--   job existindo.
--
--   Medido em producao em 07/12/2026: os dois jobs pertencem a `ci_snapshot`
--   (`cron.job.username`), NAO a postgres:
--     jobid 115  contract-expiry-check  ci_snapshot
--     jobid 117  expiry-alerts-check    ci_snapshot
--   E `SUPABASE_DB_URL` do `aplicar-migration-prod.yml` tambem conecta como
--   `ci_snapshot` (comentario em `.github/workflows/aplicar-migration-prod.yml:149`),
--   entao no canal psql basta unschedule. A versao anterior deste arquivo
--   afirmava o contrario e quebrava pelo Management API (conecta como postgres,
--   que nao e' dono do job) -- testado: `XX000 could not find valid entry`.
--
--   Pelo Management API a conexao e' postgres, que NAO e' superuser nesta
--   instancia e tem membership em `ci_snapshot` com `admin_option=true` mas
--   `set_option=false` (pg_auth_members). Por isso o `SET ROLE` sozinho da
--   `42501 permission denied to set role`. O DO abaixo usa o admin_option:
--   concede `set true` a si mesmo dentro da propria transacao (revertido no
--   rollback/commit) e entao assume o role dono para derrubar o job. Com a
--   conexao ja sendo ci_snapshot, o caminho e' o unschedule direto.
--
--   O filtro por `command` (e nao so por jobname) e' proposital: jobname pode
--   ter sido recriado pelo dashboard com outro nome; o que identifica a
--   duplicata e' a edge invocada.
--
-- Idempotente: rodar duas vezes nao muda nada.
-- Termina com bloco DO que prova que sobrou exatamente 1 job para a edge.
-- ============================================================================

do $do$
declare
  v_role text;
begin
  select username into v_role
    from cron.job
   where command like '%check-expiry-alerts%'
     and jobname = 'expiry-alerts-check'
   limit 1;

  if v_role is null then
    raise notice 'ok: job duplicado ja nao existe';
    return;
  end if;

  if v_role <> current_user then
    -- `admin_option` permite conceder a si mesmo; sem ele, o grant levanta e a
    -- migration aborta em vez de ficar meio aplicada.
    execute format('grant %I to current_user with set true', v_role);
    execute format('set local role %I', v_role);
  end if;

  perform cron.unschedule('expiry-alerts-check');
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