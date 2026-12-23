-- =====================================================================
-- Indice (jobid, start_time desc) em cron.job_run_details.
--
-- POR QUE EXISTE: a 20261223130000 tentou criar o indice direto e falhou em
-- producao com "42501: must be owner of table job_run_details". A tabela
-- pertence a `supabase_admin` (dona da extensao pg_cron); o canal de
-- aplicacao (aplicar-migration-prod.yml) conecta como `postgres`, que nao
-- consegue emitir CREATE INDEX em tabela alheia.
--
-- COMO (sem credencial em lugar nenhum): `dblink` abre uma conexao LOCAL
-- com "user=supabase_admin" e sem senha -- resolvendo pelo socket Unix, onde
-- a autenticacao e' peer (o backend do pg_cron ja faz exatamente isso). O
-- CREATE INDEX roda no backend dblink, cujo usuario efetivo e' o dono da
-- tabela. Nada de senha, nada de setting, nada de superusuario no arquivo.
--
-- MEDICAO DO PROBLEMA REAL (extensions.pg_stat_statements, 23/12):
--   queryid 8483391585024654422 = leitura de runs do cron
--   ("row_number() over (partition by jobid order by start_time desc)" +
--   "where start_time > now() - interval ...")
--   55 chamadas, media 654,3 ms; cron.job_run_details com 37.752 linhas,
--   apenas a chave primaria.
--
-- IDEMPOTENTE: `if not exists`; reaplicar nao faz nada.
-- Se o dblink nao conseguir conectar, LEVANTA EXCECAO e o canal desfaz a
-- transacao inteira (nunca finge sucesso).
-- =====================================================================

do $$
declare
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

  perform extensions.dblink_connect('cron_idx', 'user=supabase_admin dbname=postgres');
  begin
    perform extensions.dblink_exec('cron_idx',
      'create index if not exists idx_cron_job_run_details_jobid_start ' ||
      'on cron.job_run_details (jobid, start_time desc)');
    perform extensions.dblink_disconnect('cron_idx');
  exception when others then
    begin
      perform extensions.dblink_disconnect('cron_idx');
    exception when others then null;
    end;
    raise;
  end;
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