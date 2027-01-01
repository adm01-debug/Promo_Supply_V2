-- Desfaz 20270113100000: volta a lista de jobs do kit (0.23.1), sem o robo de prazos.

create or replace function public.promo_tarefas_agenda_saude()
returns table (nome text, agendado boolean, ativo boolean, ultima_execucao timestamptz, ultimo_status text)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_jobs constant text[] := array['promo-tarefas-varrer-atrasos', 'promo-tarefas-robos'];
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
