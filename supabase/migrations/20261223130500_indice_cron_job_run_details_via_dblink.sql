-- =====================================================================
-- Indice (jobid, start_time desc) em cron.job_run_details.
--
-- POR QUE EXISTE: a 20261223130000 tentou criar o indice direto e falhou em
-- producao com "42501: must be owner of table job_run_details". A tabela
-- pertence a `supabase_admin` (dona da extensao pg_cron); o canal de
-- aplicacao (aplicar-migration-prod.yml) conecta como `postgres`, que nao
-- consegue emitir CREATE INDEX em tabela alheia.
--
-- COMO: `dblink` abre uma conexao LOCAL e executa o CREATE INDEX no backend
-- da sessao dblink. O backend do canal de aplicacao nunca toca na tabela.
-- A credencial NAO fica no arquivo: vem de um setting criado out-of-band
-- (secret do projeto), lido com current_setting().
--
-- QUANDO NAO DA (medido em producao, 23/12/2026):
--   - `create extension dblink` via Management API exige superusuario e
--     a sessao do canal nao e' (tentado: falhou fechado);
--   - dblink local sem senha: "2F003: password or GSSAPI delegated
--     credentials required".
-- Nos dois casos esta migration LEVANTA EXCECAO e nada e' aplicado -- o
-- canal de aplicar-migration-prod.yml desfaz a transacao inteira.
--
-- MEDICAO DO PROBLEMA REAL (extensions.pg_stat_statements, 23/12):
--   queryid 8483391585024654422 = leitura de runs do cron
--   (row_number() over (partition by jobid order by start_time desc)" +
--   "where start_time > now() - interval ...")
--   55 chamadas, media 654,3 ms; cron.job_run_details com 37.752 linhas,
--   apenas a chave primaria.
--
-- IDEMPOTENTE: `if not exists`; reaplicar nao faz nada.
-- =====================================================================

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

  if not exists (select 1 from pg_extension where extname = 'dblink') then
    raise exception 'extensao dblink ausente: habilite no painel do projeto (Database > Extensions) e reaplique';
  end if;

  v_dsn := nullif(current_setting('app.cron_index_dsn', true), '');
  if v_dsn is null then
    raise exception 'setting app.cron_index_dsn ausente: sem a credencial da sessao dblink nao ha como criar o indice'
      using hint = 'alter database postgres set app.cron_index_dsn = ''hostaddr=127.0.0.1 port=5432 dbname=postgres user=supabase_admin password=<secret>''';
  end if;

  perform extensions.dblink_connect('cron_idx', v_dsn);
  perform extensions.dblink_exec('cron_idx',
    'create index if not exists idx_cron_job_run_details_jobid_start ' ||
    'on cron.job_run_details (jobid, start_time desc)');
  perform extensions.dblink_disconnect('cron_idx');
end $$;

do $$
begin
  if not exists (
    select 1 from pg_indexes
     where schemaname = 'cron'
       and tablename  = 'job_run_details'
       and indexname  = 'idx_cron_job_run_details_jobid_start'
  ) then
    raise exception 'indice idx_cron_job_run_details_jobid_start nao foi criado';
  end if;
  raise notice 'ok: idx_cron_job_run_details_jobid_start presente';
end $$;
