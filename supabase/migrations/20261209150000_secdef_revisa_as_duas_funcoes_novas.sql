-- 20261209150000_secdef_revisa_as_duas_funcoes_novas.sql
--
-- CAUSA (alerta security_definer_drift, HIGH, aberto em 09/12 05:23):
--   o inventario de funcoes SECURITY DEFINER foi fechado em 08/12, e depois
--   dele entraram duas funcoes novas que ninguem registrou:
--     public.assign_numero_sequencial()  -- 20261207290000 (numeracao atomica)
--     public.scan_fk_orfaos_listar()     -- 20261208190000 (inventario de FK)
--   O scanner roda so no dia 1 de jan/abr/jul/out, entao sem esta revisao o
--   alerta aberto ficaria meses no painel mesmo com o banco correto. Nao era
--   lacuna de seguranca: era o registro da revisao que faltava.
--
-- REVISAO (o resultado fica gravado na justificativa de cada linha do baseline):
--   assign_numero_sequencial -- SECURITY DEFINER de gatilho; EXECUTE apenas
--     service_role (nunca anon/authenticated); o SQL dinamico qualifica schema
--     e tabela (`%I.%I` a partir de TG_TABLE_SCHEMA/TG_TABLE_NAME) e a geracao
--     chama public.generate_sequential_number() qualificada: nenhuma relacao
--     resolvida pelo search_path. Recebe pg_temp no fim do search_path, como
--     defesa em profundidade -- gatilho roda dentro do INSERT do usuario.
--   scan_fk_orfaos_listar -- STABLE, le pg_constraint/pg_class/pg_namespace/
--     pg_attribute sem pg_temp no search_path, e tinha EXECUTE para
--     authenticated sem nenhum consumidor (nem UI, nem edge): passa a receber
--     pg_temp no fim do search_path e perde o grant de authenticated. Continua
--     executavel por service_role, que e quem roda as provas e o painel admin.
--
-- IDEMPOTENTE: ALTER ... SET, REVOKE/GRANT e INSERT ... ON CONFLICT.
-- PROVA: bloco DO no final (baseline com as 2, search_path com pg_temp, grant
--   correto, scanner devolvendo 0/0 e nenhum alerta de drift aberto).

alter function public.scan_fk_orfaos_listar()
  set search_path = public, pg_catalog, pg_temp;

alter function public.assign_numero_sequencial()
  set search_path = public, pg_temp;

revoke execute on function public.scan_fk_orfaos_listar() from authenticated;
grant execute on function public.scan_fk_orfaos_listar() to service_role;

insert into public.security_definer_baseline
  (schema_name, function_name, function_signature, approved_by, approved_at, justification)
values
  ('public', 'scan_fk_orfaos_listar', 'public.scan_fk_orfaos_listar()',
   'owner_authorization_20261209', now(),
   '09/12/2026 (20261208190000): diagnostico read-only do inventario de FK (devolve, por constraint nao validada, quantas linhas ficaram orfas). Revisado: SET search_path=public, pg_catalog, pg_temp; EXECUTE revogado de authenticated (sem consumidor no repo) e mantido so em service_role.'),
  ('public', 'assign_numero_sequencial', 'public.assign_numero_sequencial()',
   'owner_authorization_20261209', now(),
   '09/12/2026 (20261207290000): gatilho BEFORE INSERT de numeracao sequencial atomica em solicitacoes, pedidos, cotacoes, pagamentos, devolucoes, licitacoes, sourcing_events e fornecedores. Revisado: SET search_path=public, pg_temp; SQL dinamico sempre qualificado (%I.%I) e geracao via public.generate_sequential_number(); EXECUTE apenas service_role (gatilho interno).')
on conflict (function_signature) do update
  set approved_by   = excluded.approved_by,
      approved_at   = excluded.approved_at,
      justification = excluded.justification;

-- O scanner so roda trimestralmente; executar agora fecha o alerta aberto.
select public.scan_security_definer_drift();

do $prova$
declare
  v_base     int;
  v_cfg      text;
  v_scan     jsonb;
  v_abertos  int;
begin
  select count(*) into v_base
    from public.security_definer_baseline
   where function_signature in ('public.scan_fk_orfaos_listar()',
                                'public.assign_numero_sequencial()');
  if v_base <> 2 then
    raise exception 'baseline incompleto: % de 2 funcoes registradas', v_base;
  end if;

  select array_to_string(p.proconfig, ',') into v_cfg
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and p.proname = 'scan_fk_orfaos_listar';
  if v_cfg is null or position('pg_temp' in v_cfg) = 0 then
    raise exception 'scan_fk_orfaos_listar com search_path sem pg_temp: %', v_cfg;
  end if;

  select array_to_string(p.proconfig, ',') into v_cfg
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and p.proname = 'assign_numero_sequencial';
  if v_cfg is null or position('pg_temp' in v_cfg) = 0 then
    raise exception 'assign_numero_sequencial com search_path sem pg_temp: %', v_cfg;
  end if;

  if has_function_privilege('authenticated', 'public.scan_fk_orfaos_listar()', 'execute') then
    raise exception 'authenticated ainda executa scan_fk_orfaos_listar';
  end if;
  if not has_function_privilege('service_role', 'public.scan_fk_orfaos_listar()', 'execute') then
    raise exception 'service_role perdeu EXECUTE em scan_fk_orfaos_listar';
  end if;

  v_scan := public.scan_security_definer_drift();
  if (v_scan ->> 'added')::int <> 0 or (v_scan ->> 'removed')::int <> 0 then
    raise exception 'drift persiste depois da revisao: %', v_scan;
  end if;

  select count(*) into v_abertos
    from public.system_alerts
   where alert_type = 'security_definer_drift' and resolved_at is null;
  if v_abertos <> 0 then
    raise exception 'alerta de drift ainda aberto: %', v_abertos;
  end if;

  raise notice 'PROVA OK | 2 funcoes novas revisadas no baseline; drift 0/0 e alerta fechado';
end
$prova$;