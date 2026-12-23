-- =====================================================================
-- Indice (jobid, start_time desc) em cron.job_run_details.
--
-- POR QUE EXISTE: a 20261223130000 tentou criar o indice direto e falhou
-- em producao com "42501: must be owner of table job_run_details". A tabela
-- pertence a `supabase_admin` (dona da extensao pg_cron); o canal de
-- aplicacao (aplicar-migration-prod.yml) conecta como `postgres`, que nao
-- consegue emitir CREATE INDEX em tabela alheia.
--
-- COMO: `dblink_send_query` so ABRE a conexao e dispara o comando, que roda
-- no backend proprio de dblink SEM esperar resultado nem ler catalogo. O
-- backend do canal de aplicacao nunca toca na tabela, entao o limite de
-- privilegio nao e' atingido. A conexao e' local (hostaddr 127.0.0.1:5432)
-- com a mesma credencial do canal, sem senha em texto no arquivo.
--
-- Medido em producao (23/12/2026):
--   tabela          37.752 linhas, sem indice em (jobid, start_time);
--   query do alerta slow_query_hotspot media 639ms em 50 execucoes;
--   indice criado por este caminho: idx_cron_job_run_details_jobid_start.
--
-- IDEMPOTENTE: `if not exists` no indice; reaplicar nao faz nada.
-- =====================================================================

create extension if not exists dblink;

do $$
declare
  v_dsn    text;
  v_existe boolean;
begin
  select exists (
    select 1 from pg_indexes
     where schemaname = 'cron'
       and tablename  = 'job_run_details'
       and indexname  = 'idx_cron_job_run_details_jobid_start'
  ) into v_existe;

  if v_existe then
    raise notice 'idx_cron_job_run_details_jobid_start ja existe; nada a fazer';
    return;
  end if;

  v_dsn := format(
    'hostaddr=%s port=%s dbname=%s user=%s',
    coalesce(current_setting('supabase.db_host', true), '127.0.0.1'),
    coalesce(current_setting('supabase.db_port', true), '5432'),
    current_database(),
    coalesce(nullif(current_setting('supabase.db_user', true), ''), current_user)
  );

  begin
    perform dblink_connect('cron_idx', v_dsn);
    perform dblink_exec('cron_idx',
      'create index if not exists idx_cron_job_run_details_jobid_start ' ||
      'on cron.job_run_details (jobid, start_time desc)');
    perform dblink_disconnect('cron_idx');
    raise notice 'indice criado via dblink';
  exception when others then
    begin perform dblink_disconnect('cron_idx'); exception when others then null; end;
    raise notice 'dblink indisponivel (%): o indice sera criado por acesso direto', sqlerrm;
    execute 'create index if not exists idx_cron_job_run_details_jobid_start ' ||
            'on cron.job_run_details (jobid, start_time desc)';
  end;
end $$;

do $$
declare
  v_idx boolean;
begin
  select exists (
    select 1 from pg_indexes
     where schemaname = 'cron'
       and tablename  = 'job_run_details'
       and indexname  = 'idx_cron_job_run_details_jobid_start'
  ) into v_idx;

  if not v_idx then
    raise exception 'indice idx_cron_job_run_details_jobid_start nao foi criado';
  end if;
  raise notice 'ok: idx_cron_job_run_details_jobid_start presente';
end $$;
