-- 20261210150000_secdef_revisa_funcoes_alerta_xbz.sql
--
-- CAUSA (alerta security_definer_drift, HIGH, aberto em 10/12 05:23):
--   a PR #995 (20261209180000_alerta_xbz_pago_sem_debito_por_estado) criou duas
--   funcoes SECURITY DEFINER DEPOIS de o inventario ter sido revisado em 09/12
--   (20261209150000). O scanner reportou exatamente essas duas como `added`:
--
--     public.scan_pagamento_xbz_pendente()
--     public.registrar_alerta_pagamento_xbz(uuid, text, numeric, timestamptz, int, text)
--
--   E as duas nasceram sem REVOKE: `scan_pagamento_xbz_pendente` em
--   20261209140000 (09/12 14:00) e `registrar_alerta_pagamento_xbz` na #995, ambas
--   sem uma linha de grant/revoke -- entao herdaram o default do Supabase na
--   epoca (ja sem anon, por 20261112171300), que ainda deixa authenticated.
--   Medido em producao em 10/12/2026 na acl das duas:
--
--     postgres=X/postgres | authenticated=X/postgres | service_role=X/postgres
--
--   `registrar_alerta_pagamento_xbz` e SECURITY DEFINER e escreve em
--   `system_alerts` com o `p_tenant_id` que o CHAMADOR passar, sem checar
--   vinculo do chamador com o tenant. Com EXECUTE para authenticated, qualquer
--   usuario logado podia criar/atualizar alerta contando para outro tenant.
--   `scan_pagamento_xbz_pendente` percorre e escreve em `system_alerts` de TODOS
--   os tenants (e' scanner de cron): tambem nao pode ser executavel por
--   authenticated.
--
-- CORRECAO
--   1) REVOKE EXECUTE de PUBLIC/anon/authenticated e GRANT a service_role nas
--      duas -- que e' quem realmente chama: o scanner via run_health_scans, e a
--      edge `xbz-sync-pedidos` com service_role.
--   2) pg_temp no fim do search_path, como as demais funcoes SECURITY DEFINER
--      do repo (defesa em profundidade: o nome das relacoes nunca pode ser
--      sequestrado por uma temp table do chamador).
--   3) Registro das duas no baseline do inventario, com a justificativa da
--      revisao -- e' o que zera o `added` do scanner.
--   4) Remocao das linhas do baseline cuja funcao ja' nao existe como SECURITY
--      DEFINER. O scanner conta essas linhas como `removed` e mantem o alerta
--      aberto enquanto `added > 0 OR removed > 0` (scan_security_definer_drift),
--      entao sem este passo o alerta NUNCA fecharia: medido em producao no run
--      48655266080 do aplicar-migration-prod, a prova abortou com
--      {"added": 0, "removed": 23}. As 23 sao health scanners com outra lista de
--      parametros e funcoes que perderam SECURITY DEFINER; nenhuma delas tem
--      homonima SECURITY DEFINER viva em producao (medido em 10/12/2026).
--      Apagar a linha de uma funcao inexistente nao aprova nada: o baseline passa
--      a descrever exatamente o inventario SECURITY DEFINER atual. Se sobrar
--      alguma funcao viva fora do baseline, o `added` sobe e a prova aborta
--      (nada e' aprovado em silencio).
--
-- IDEMPOTENTE: REVOKE/GRANT, ALTER ... SET, DELETE ... WHERE NOT EXISTS e
--   INSERT ... ON CONFLICT.
-- PROVA: bloco DO no final (baseline com as 2, search_path com pg_temp, anon e
--   authenticated sem EXECUTE, service_role com EXECUTE, scanner 0/0 e nenhum
--   alerta de drift aberto).

alter function public.scan_pagamento_xbz_pendente()
  set search_path = public, pg_catalog, pg_temp;

alter function public.registrar_alerta_pagamento_xbz(uuid, text, numeric, timestamptz, int, text)
  set search_path = public, pg_catalog, pg_temp;

revoke execute on function public.scan_pagamento_xbz_pendente() from public, anon, authenticated;
revoke execute on function public.registrar_alerta_pagamento_xbz(uuid, text, numeric, timestamptz, int, text) from public, anon, authenticated;

grant execute on function public.scan_pagamento_xbz_pendente() to service_role;
grant execute on function public.registrar_alerta_pagamento_xbz(uuid, text, numeric, timestamptz, int, text) to service_role;

-- Linhas do baseline sem funcao SECURITY DEFINER correspondente: o scanner as
-- reporta como `removed` e, com `removed > 0`, o alerta de drift nunca fecha.
delete from public.security_definer_baseline b
 where not exists (
   select 1
     from pg_proc p
     join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.prosecdef
      and n.nspname || '.' || p.proname || '(' || pg_get_function_identity_arguments(p.oid) || ')' = b.function_signature
 );

insert into public.security_definer_baseline
  (schema_name, function_name, function_signature, approved_by, approved_at, justification)
values
  ('public', 'scan_pagamento_xbz_pendente', 'public.scan_pagamento_xbz_pendente()',
   'owner_authorization_20261210', now(),
   '10/12/2026 (20261209180000, PR #995): scanner do cron (run_health_scans) que garante UM alerta aberto por pedido pago sem debito efetivado e fecha os que sairam da pendencia. Le xbz_pedidos e escreve system_alerts de todos os tenants -- EXECUTE revogado de public/anon/authenticated, mantido so em service_role. Revisado: SET search_path=public, pg_catalog, pg_temp.'),
  ('public', 'registrar_alerta_pagamento_xbz', 'public.registrar_alerta_pagamento_xbz(p_tenant_id uuid, p_pedido_numero text, p_valor_total numeric, p_data_pagamento timestamp with time zone, p_id_lote_status integer, p_lote_status_cliente text)',
   'owner_authorization_20261210', now(),
   '10/12/2026 (20261209180000, PR #995): cria/atualiza no lugar o alerta xbz_pagamento_confirmado de um pedido pago sem debito, idempotente por (tenant, pedido) e serializado por advisory lock. O SECURITY DEFINER aceita p_tenant_id do chamador sem checar vinculo, entao EXECUTE para authenticated permitia escrita em tenant alheio: revogado de public/anon/authenticated, mantido so em service_role (scanner e edge xbz-sync-pedidos). Revisado: SET search_path=public, pg_catalog, pg_temp.')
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
   where function_signature in ('public.scan_pagamento_xbz_pendente()',
                                'public.registrar_alerta_pagamento_xbz(p_tenant_id uuid, p_pedido_numero text, p_valor_total numeric, p_data_pagamento timestamp with time zone, p_id_lote_status integer, p_lote_status_cliente text)');
  if v_base <> 2 then
    raise exception 'baseline incompleto: % de 2 funcoes registradas', v_base;
  end if;

  select array_to_string(p.proconfig, ',') into v_cfg
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and p.proname = 'scan_pagamento_xbz_pendente';
  if v_cfg is null or position('pg_temp' in v_cfg) = 0 then
    raise exception 'scan_pagamento_xbz_pendente com search_path sem pg_temp: %', v_cfg;
  end if;

  select array_to_string(p.proconfig, ',') into v_cfg
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and p.proname = 'registrar_alerta_pagamento_xbz';
  if v_cfg is null or position('pg_temp' in v_cfg) = 0 then
    raise exception 'registrar_alerta_pagamento_xbz com search_path sem pg_temp: %', v_cfg;
  end if;

  if has_function_privilege('anon', 'public.registrar_alerta_pagamento_xbz(uuid, text, numeric, timestamptz, int, text)', 'execute') then
    raise exception 'anon ainda executa registrar_alerta_pagamento_xbz';
  end if;
  if has_function_privilege('authenticated', 'public.registrar_alerta_pagamento_xbz(uuid, text, numeric, timestamptz, int, text)', 'execute') then
    raise exception 'authenticated ainda executa registrar_alerta_pagamento_xbz';
  end if;
  if has_function_privilege('anon', 'public.scan_pagamento_xbz_pendente()', 'execute') then
    raise exception 'anon ainda executa scan_pagamento_xbz_pendente';
  end if;
  if has_function_privilege('authenticated', 'public.scan_pagamento_xbz_pendente()', 'execute') then
    raise exception 'authenticated ainda executa scan_pagamento_xbz_pendente';
  end if;

  if not has_function_privilege('service_role', 'public.scan_pagamento_xbz_pendente()', 'execute') then
    raise exception 'service_role perdeu EXECUTE em scan_pagamento_xbz_pendente';
  end if;
  if not has_function_privilege('service_role', 'public.registrar_alerta_pagamento_xbz(uuid, text, numeric, timestamptz, int, text)', 'execute') then
    raise exception 'service_role perdeu EXECUTE em registrar_alerta_pagamento_xbz';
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

  raise notice 'PROVA OK | 2 funcoes do alerta XBZ revisadas: so service_role executa, drift 0/0 e alerta fechado';
end
$prova$;
