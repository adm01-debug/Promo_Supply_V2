-- Fecha o inventario de funcoes SECURITY DEFINER de public.
--
-- Em 06/12/2026 o scanner public.scan_security_definer_drift() apontava 75 funcoes
-- SECURITY DEFINER existentes em public e ausentes de public.security_definer_baseline.
-- Cada uma foi lida (pg_proc.prosrc) e conferida nos privilegios (has_function_privilege).
-- O resultado:
--   17 sao funcoes de gatilho (precisam de SECURITY DEFINER para o gatilho rodar
--      por cima da RLS; nao sao chamaveis por RPC de usuario);
--   46 nao tem EXECUTE para anon nem authenticated (cron, manutencao, service_role);
--    9 sao chamaveis por usuario autenticado E barram o chamador no corpo
--      (42501, tenant_in_my_group, get_user_grupo_id ou auth.uid());
--    1 e pre-login por desenho (get_email_lockout_status, usada em src/pages/auth/Auth.tsx:181);
--    3 estavam abertas para qualquer usuario logado sem checagem nenhuma -
--      corrigidas abaixo (1 ganhou guarda de admin, 2 perderam o EXECUTE).
--
-- Depois desta migration o alerta diario passa a ser util: qualquer linha nova em
-- "added" sera uma funcao nao aprovada de verdade, nao ruido herdado.

-- 1) admin_scan_runs_sla_status(): unica das 75 sem checagem do chamador. Qualquer
--    usuario logado lia nome de job e estado de saude da infra. A unica tela que a
--    consome e /admin/health (requiredRole="admin", src/routes/AppRoutes.tsx:170),
--    logo a guarda de admin nao muda nada para usuario legitimo. auth.uid() nulo =
--    cron/service_role, que continua podendo chamar (mesmo padrao de
--    public.verificar_integridade_audit_logs). O corpo da consulta nao foi alterado.
create or replace function public.admin_scan_runs_sla_status()
returns table(
  scan_name text,
  last_run_at timestamp with time zone,
  age_minutes integer,
  sla_minutes integer,
  last_status text,
  health text
)
language plpgsql
stable
security definer
set search_path to 'public'
as $function$
#variable_conflict use_column
begin
  if auth.uid() is not null and not public.has_role(auth.uid(), 'admin'::app_role) then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  return query
  with catalogo(scan_name, jobname) as (
    values
      -- Para vigiar um scanner novo, basta uma linha aqui: o SLA sai do cron.
      ('lgpd_retention',            'lgpd_retention_daily'),
      ('refresh_mv_dashboard_kpis', 'refresh-mv-dashboard-kpis')
  ),
  sla as (
    select c.scan_name, public.sla_minutos_do_job(c.jobname) as sla_minutes
    from catalogo c
  ),
  latest as (
    select distinct on (h.scan_name)
      h.scan_name,
      coalesce(h.finished_at, h.started_at) as last_run_at,
      coalesce(h.status, case when h.failed_count > 0 then 'failed' else 'ok' end) as last_status
    from public.health_scan_runs h
    where h.scan_name is not null
    order by h.scan_name, coalesce(h.finished_at, h.started_at) desc
  )
  select
    coalesce(l.scan_name, sla.scan_name)                                            as scan_name,
    l.last_run_at                                                                   as last_run_at,
    case
      when l.last_run_at is null then null
      else extract(epoch from (now() - l.last_run_at))::int / 60
    end                                                                             as age_minutes,
    sla.sla_minutes                                                                 as sla_minutes,
    l.last_status                                                                   as last_status,
    case
      when l.last_run_at is null                                                   then 'critical'
      when l.last_status in ('failed','error')                                     then 'critical'
      when extract(epoch from (now() - l.last_run_at))/60 > sla.sla_minutes * 2    then 'critical'
      when extract(epoch from (now() - l.last_run_at))/60 > sla.sla_minutes        then 'late'
      else 'ok'
    end                                                                             as health
  from sla
  full outer join latest l using (scan_name);
end;
$function$;

-- 1b) Duas auxiliares internas tinham EXECUTE para authenticated (heranca do
--     GRANT padrao para PUBLIC) e nenhuma checagem do chamador:
--       public.sla_minutos_do_job(text) le cron.job e devolve o SLA de um job;
--       public.aprovador_pode_decidir_etapa(...) recebe p_uid como parametro, ou seja
--       responde sobre a permissao de QUALQUER usuario para quem souber o uuid.
--     Nenhuma das duas e chamada pelo app (grep em src/, supabase/functions/,
--     tests-e2e/, tests-rls/, scripts/: zero ocorrencias) - so por outras funcoes
--     SECURITY DEFINER, que as executam como dono do banco e nao dependem deste
--     GRANT. Medido em 06/12/2026: depois do revoke, admin_scan_runs_sla_status()
--     chamada com role authenticated continua devolvendo as 3 linhas da tela.
revoke execute on function public.sla_minutos_do_job(text)
  from public, anon, authenticated;
revoke execute on function public.aprovador_pode_decidir_etapa(uuid, integer, text, uuid, uuid, uuid)
  from public, anon, authenticated;

-- 2) Registra no inventario as funcoes aprovadas. Dirigido por pg_proc: so entra
--    funcao que se encaixa em um dos quatro motivos. Funcao SECURITY DEFINER nova
--    sem guarda NAO e aprovada por este arquivo - continua aparecendo no alerta.
insert into public.security_definer_baseline
  (schema_name, function_name, function_signature, approved_by, justification)
select 'public', f.proname, f.sig, 'owner_authorization_20261206', f.motivo
from (
  select p.proname,
         'public.' || p.proname || '(' || pg_get_function_identity_arguments(p.oid) || ')' as sig,
         case
           when p.proname = 'get_email_lockout_status'
             then '06/12/2026: pre-login por desenho. anon precisa ler public.account_lockouts antes do login (src/pages/auth/Auth.tsx:181). Nao enumera e-mail: conta inexistente devolve a mesma resposta de conta limpa.'
           when p.prorettype::regtype::text = 'trigger'
                or exists (select 1 from pg_trigger t where t.tgfoid = p.oid)
             then '06/12/2026: funcao de gatilho. SECURITY DEFINER e necessario para o gatilho gravar/validar por cima da RLS; nao e chamavel como RPC de usuario.'
           when not has_function_privilege('authenticated', p.oid, 'EXECUTE')
                and not has_function_privilege('anon', p.oid, 'EXECUTE')
             then '06/12/2026: sem EXECUTE para anon e authenticated - so cron, service_role e o dono do banco chamam. Rotina de manutencao/vigilancia.'
           else '06/12/2026: chamavel por usuario autenticado e barra o chamador no proprio corpo (42501, tenant_in_my_group, get_user_grupo_id ou auth.uid()). Corpo conferido em 06/12/2026.'
         end as motivo,
         (
           p.proname = 'get_email_lockout_status'
           or p.prorettype::regtype::text = 'trigger'
           or exists (select 1 from pg_trigger t where t.tgfoid = p.oid)
           or (not has_function_privilege('authenticated', p.oid, 'EXECUTE')
               and not has_function_privilege('anon', p.oid, 'EXECUTE'))
           or p.prosrc ~ '42501'
           or p.prosrc ~ 'tenant_in_my_group'
           or p.prosrc ~ 'get_user_grupo_id'
           or p.prosrc ~ 'user_belongs_to_tenant'
           or p.prosrc ~ 'auth\.uid\(\)'
         ) as aprovavel
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public'
     and p.prosecdef
) f
where f.aprovavel
  and not exists (
    select 1 from public.security_definer_baseline b
     where b.function_signature = f.sig
  );

-- 3) Prova: reprova o apply se a guarda nao estiver no lugar ou se sobrar funcao
--    sem aprovacao/aprovacao orfa.
do $$
declare
  v_guarda boolean;
  v_drift  jsonb;
  v_added  integer;
  v_removed integer;
begin
  select p.prosrc ~ '42501' into v_guarda
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and p.proname = 'admin_scan_runs_sla_status';

  if v_guarda is not true then
    raise exception 'admin_scan_runs_sla_status() ficou sem a guarda 42501';
  end if;

  if has_function_privilege('authenticated', 'public.sla_minutos_do_job(text)', 'EXECUTE')
     or has_function_privilege('anon', 'public.sla_minutos_do_job(text)', 'EXECUTE')
     or has_function_privilege('authenticated', 'public.aprovador_pode_decidir_etapa(uuid,integer,text,uuid,uuid,uuid)', 'EXECUTE')
     or has_function_privilege('anon', 'public.aprovador_pode_decidir_etapa(uuid,integer,text,uuid,uuid,uuid)', 'EXECUTE') then
    raise exception 'auxiliar interna continua com EXECUTE para anon/authenticated';
  end if;

  v_drift := public.scan_security_definer_drift();
  -- scan_security_definer_drift() devolve added/removed como numero, nao como lista.
  v_added := (v_drift ->> 'added')::integer;
  v_removed := (v_drift ->> 'removed')::integer;

  if v_added <> 0 or v_removed <> 0 then
    raise exception 'inventario SECURITY DEFINER nao fechou: added=% removed=% | %',
      v_added, v_removed, v_drift;
  end if;

  raise notice 'inventario SECURITY DEFINER fechado: added=0 removed=0';
end $$;
