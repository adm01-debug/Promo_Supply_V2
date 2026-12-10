-- 20261210150000_revert_secdef_revisa_funcoes_alerta_xbz.sql
--
-- Reversao de 20261210150000_secdef_revisa_funcoes_alerta_xbz.sql.
-- Desfaz a revisao: as duas funcoes voltam ao search_path anterior e ao grant
-- DEFAULT do Supabase (EXECUTE para authenticated), as duas linhas de baseline
-- somem e o alerta security_definer_drift volta a ficar aberto -- o estado
-- anterior a revisao e drift = 2 funcoes nao registradas.

alter function public.scan_pagamento_xbz_pendente()
  set search_path = public, pg_catalog;

alter function public.registrar_alerta_pagamento_xbz(uuid, text, numeric, timestamptz, int, text)
  set search_path = public, pg_catalog;

grant execute on function public.scan_pagamento_xbz_pendente() to authenticated;
grant execute on function public.registrar_alerta_pagamento_xbz(uuid, text, numeric, timestamptz, int, text) to authenticated;

delete from public.security_definer_baseline
 where function_signature in ('public.scan_pagamento_xbz_pendente()',
                              'public.registrar_alerta_pagamento_xbz(p_tenant_id uuid, p_pedido_numero text, p_valor_total numeric, p_data_pagamento timestamp with time zone, p_id_lote_status integer, p_lote_status_cliente text)')
   and approved_by = 'owner_authorization_20261210';

update public.system_alerts
   set resolved_at = null
 where alert_type = 'security_definer_drift'
   and resolved_at is not null
   and metadata -> 'added' @> '["public.scan_pagamento_xbz_pendente()",
                               "public.registrar_alerta_pagamento_xbz(uuid, text, numeric, timestamptz, int, text)"]'::jsonb;

do $reversao$
declare
  v_base    int;
  v_cfg     text;
  v_abertos int;
begin
  select count(*) into v_base
    from public.security_definer_baseline
   where function_signature in ('public.scan_pagamento_xbz_pendente()',
                                'public.registrar_alerta_pagamento_xbz(p_tenant_id uuid, p_pedido_numero text, p_valor_total numeric, p_data_pagamento timestamp with time zone, p_id_lote_status integer, p_lote_status_cliente text)');
  if v_base <> 0 then
    raise exception 'reversao incompleta: % linha(s) de baseline sobraram', v_base;
  end if;

  select array_to_string(p.proconfig, ',') into v_cfg
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and p.proname = 'registrar_alerta_pagamento_xbz';
  if v_cfg is not null and position('pg_temp' in v_cfg) > 0 then
    raise exception 'search_path de registrar_alerta_pagamento_xbz nao foi revertido: %', v_cfg;
  end if;

  if not has_function_privilege('authenticated', 'public.registrar_alerta_pagamento_xbz(uuid, text, numeric, timestamptz, int, text)', 'execute') then
    raise exception 'authenticated nao recuperou EXECUTE em registrar_alerta_pagamento_xbz';
  end if;

  raise notice 'reversao ok: baseline sem as 2 funcoes, grants e search_path restaurados';
end
$reversao$;
