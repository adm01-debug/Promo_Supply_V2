-- 20261209150000_revert_secdef_revisa_as_duas_funcoes_novas.sql
--
-- Reversao de 20261209150000_secdef_revisa_as_duas_funcoes_novas.sql.
-- Desfaz a revisao: as duas funcoes voltam ao search_path anterior
-- (scan_fk_orfaos_listar tambem recupera EXECUTE para authenticated), as duas
-- linhas de baseline somem e o alerta security_definer_drift volta a ficar
-- aberto -- o estado anterior a revisao e drift = 2 funcoes nao registradas.

alter function public.scan_fk_orfaos_listar()
  set search_path = public, pg_catalog;

alter function public.assign_numero_sequencial()
  set search_path = public;

grant execute on function public.scan_fk_orfaos_listar() to authenticated;

delete from public.security_definer_baseline
 where function_signature in ('public.scan_fk_orfaos_listar()',
                              'public.assign_numero_sequencial()')
   and approved_by = 'owner_authorization_20261209';

update public.system_alerts
   set resolved_at = null
 where alert_type = 'security_definer_drift'
   and resolved_at is not null
   and metadata -> 'added' @> '["public.scan_fk_orfaos_listar()",
                               "public.assign_numero_sequencial()"]'::jsonb;

do $reversao$
declare
  v_base    int;
  v_cfg     text;
  v_abertos int;
begin
  select count(*) into v_base
    from public.security_definer_baseline
   where function_signature in ('public.scan_fk_orfaos_listar()',
                                'public.assign_numero_sequencial()');
  if v_base <> 0 then
    raise exception 'reversao incompleta: % linha(s) de baseline sobraram', v_base;
  end if;

  select array_to_string(p.proconfig, ',') into v_cfg
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and p.proname = 'assign_numero_sequencial';
  if v_cfg is not null and position('pg_temp' in v_cfg) > 0 then
    raise exception 'search_path de assign_numero_sequencial nao foi revertido: %', v_cfg;
  end if;

  if not has_function_privilege('authenticated', 'public.scan_fk_orfaos_listar()', 'execute') then
    raise exception 'authenticated nao recuperou EXECUTE em scan_fk_orfaos_listar';
  end if;

  select count(*) into v_abertos
    from public.system_alerts
   where alert_type = 'security_definer_drift' and resolved_at is null;
  if v_abertos <> 1 then
    raise exception 'esperava 1 alerta de drift reaberto, achei %', v_abertos;
  end if;

  raise notice 'reversao ok: baseline sem as 2 funcoes, grants e search_path restaurados, alerta reaberto';
end
$reversao$;