-- ---------------------------------------------------------------------------
-- A saude da agenda volta a vigiar o robo de prazos do Supply
--
-- A 20261222120000 criou o job `tarefas-varrer-prazos` e o incluiu em
-- `promo_tarefas_agenda_saude`. A subida do kit (20270110100000) recriou a funcao
-- com a lista do kit e o job saiu da vigilancia: se ele sumir do cron, ninguem ve.
-- Corpo igual ao do kit; muda so a lista. Subida futura do kit precisa manter isto:
-- a prova e076 cobra.
-- Volta: supabase/rollbacks/20270113100000_revert_vigia_o_robo_de_prazos_das_tarefas.sql
-- Aplicada pelo merge; idempotente; nao mexe em dado nem em job.
-- ---------------------------------------------------------------------------

create or replace function public.promo_tarefas_agenda_saude()
returns table (nome text, agendado boolean, ativo boolean, ultima_execucao timestamptz, ultimo_status text)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_jobs constant text[] := array['promo-tarefas-varrer-atrasos', 'promo-tarefas-robos', 'tarefas-varrer-prazos'];
  v_historico text := 'null::timestamptz, null::text';
  v_juncao text := '';
begin
  if not exists (select 1 from pg_catalog.pg_extension e where e.extname = 'pg_cron')
     or pg_catalog.to_regclass('cron.job') is null then
    return query select u, false, false, null::timestamptz, null::text
                   from pg_catalog.unnest(v_jobs) as u;
    return;
  end if;
  if pg_catalog.to_regclass('cron.job_run_details') is not null then
    v_historico := 'r.start_time, r.status::text';
    v_juncao := 'left join lateral (select d.start_time, d.status from cron.job_run_details d
                                     where d.jobid = j.jobid order by d.runid desc limit 1) r on true';
  end if;
  return query execute
    'select u, j.jobid is not null, coalesce(j.active, false), ' || v_historico || '
       from pg_catalog.unnest($1) as u
       left join lateral (select c.jobid, c.active from cron.job c
                           where c.jobname = u and c.database = pg_catalog.current_database()
                           order by c.active desc, c.jobid desc limit 1) j on true ' || v_juncao
    using v_jobs;
end;
$$;
revoke all on function public.promo_tarefas_agenda_saude() from public, anon, authenticated;
grant execute on function public.promo_tarefas_agenda_saude() to service_role;

do $$
begin
  if not exists (select 1 from public.promo_tarefas_agenda_saude() s where s.nome = 'tarefas-varrer-prazos') then
    raise exception 'agenda_saude nao vigia tarefas-varrer-prazos';
  end if;
  if has_function_privilege('authenticated', 'public.promo_tarefas_agenda_saude()', 'execute') then
    raise exception 'agenda_saude exposta para authenticated';
  end if;
end $$;
