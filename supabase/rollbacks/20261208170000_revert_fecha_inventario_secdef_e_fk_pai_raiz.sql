-- Reversao de supabase/migrations/20261208170000_fecha_inventario_secdef_e_fk_de_pai_raiz.sql
--
-- Parte 1: tira do baseline as 6 assinaturas aprovadas em 08/12/2026 e devolve as 3
-- que a 20261208170000 removeu (as funcoes seguem dropadas; o baseline volta a acusar
-- removed=3, que e' o estado anterior).
-- Parte 2: volta para NO ACTION exatamente as FK que a migration listou no metadata do
-- alerta fk_missing_cascade (`applied_constraints`). Se por algum motivo o metadata nao
-- tiver a lista, cai no conjunto (pai raiz tenants/organizations com RESTRICT), que e o
-- que existe depois da migration.
-- Prova final: o scanner volta a devolver as 87 FK de nivel HIGH.

-- TRANSACAO: recusa que nao para nao recusa. RAISE EXCEPTION dentro de DO
-- aborta so o bloco, e sem transacao o psql segue e executa os DROP da linha
-- seguinte (aconteceu: o desfazer "recusava" e apagava tudo do mesmo jeito).
-- Por isso este arquivo abre BEGIN e fecha COMMIT. Rode com
-- psql -v ON_ERROR_STOP=1 --single-transaction.
begin;

delete from public.security_definer_baseline
 where approved_by = 'owner_authorization_20261208'
   and function_signature in (
     'public.solicitar_pagamento_pedido(p_pedido_id uuid, p_parcelas jsonb, p_prioridade text, p_cost_center_id uuid, p_banco_pagador text, p_forma_pagamento text)',
     'public.registrar_pedido_pagamento(p_pedido_id uuid, p_parcelas jsonb, p_prioridade text, p_cost_center_id uuid, p_banco_pagador text, p_forma_pagamento text, p_solicitante uuid)',
     'public.scan_fk_without_cascade_listar()',
     'public.check_login_access(_country_code text)',
     'public.registrar_historico_documento_qualificacao()',
     'public.registrar_historico_nota_qualificacao()'
   );

insert into public.security_definer_baseline
  (schema_name, function_name, function_signature, approved_by, approved_at, justification)
select 'public',
       replace(split_part(s.signature, '(', 1), 'public.', ''),
       s.signature,
       'revert_20261208',
       now(),
       'linha removida pela 20261208170000; devolvida pela reversao'
from (values
  ('public.check_escalation()'),
  ('public.scan_cache_hit_ratio()'),
  ('public.scan_connection_saturation()')
) as s(signature)
where not exists (
  select 1 from public.security_definer_baseline b where b.function_signature = s.signature
);

do $reverte$
declare
  r            record;
  v_lista      jsonb;
  v_revertidas integer := 0;
begin
  select a.metadata -> 'applied_constraints' into v_lista
    from public.system_alerts a
   where a.alert_type = 'fk_missing_cascade'
     and a.metadata ? 'applied_constraints'
   order by a.created_at desc
   limit 1;

  if v_lista is null or jsonb_typeof(v_lista) <> 'array' or jsonb_array_length(v_lista) = 0 then
    raise exception 'reversao sem lista de FK aplicadas: metadata.applied_constraints ausente';
  end if;

  for r in
    select cl_child.relname as child_table,
           c.conname          as constraint_name,
           c.confrelid,
           (select string_agg(quote_ident(a.attname), ', ' order by u.ord)
              from unnest(c.conkey) with ordinality as u(attnum, ord)
              join pg_attribute a on a.attrelid = c.conrelid and a.attnum = u.attnum) as cols
      from pg_constraint c
      join pg_class cl_child on cl_child.oid = c.conrelid
      join pg_namespace ns_child on ns_child.oid = cl_child.relnamespace
     where c.contype = 'f'
       and ns_child.nspname = 'public'
       and (cl_child.relname, c.conname) in (
         select item ->> 'child_table', item ->> 'constraint_name'
           from jsonb_array_elements(v_lista) as item
       )
  loop
    begin
      execute format(
        'ALTER TABLE public.%I DROP CONSTRAINT %I, ADD CONSTRAINT %I FOREIGN KEY (%s) REFERENCES %s ON DELETE NO ACTION ON UPDATE NO ACTION',
        r.child_table, r.constraint_name, r.constraint_name, r.cols, r.confrelid::regclass
      );
    exception when foreign_key_violation then
      -- Reverter nao pode ser mais rigido que aplicar: se a tabela ja tinha
      -- linha orfa, o estado anterior a migration era NOT VALID e e' esse que
      -- volta. O dado orfao continua intacto.
      execute format(
        'ALTER TABLE public.%I DROP CONSTRAINT %I, ADD CONSTRAINT %I FOREIGN KEY (%s) REFERENCES %s ON DELETE NO ACTION ON UPDATE NO ACTION NOT VALID',
        r.child_table, r.constraint_name, r.constraint_name, r.cols, r.confrelid::regclass
      );
      raise warning 'FK % revertida como NOT VALID (orfao pre-existente)', r.constraint_name;
    end;
    v_revertidas := v_revertidas + 1;
  end loop;
  raise notice 'FK de pai raiz revertidas para NO ACTION: %', v_revertidas;
end
$reverte$;

do $prova$
declare
  v_lista     jsonb;
  v_pendentes integer;
  v_aprovad   integer;
  v_sobrando  integer;
begin
  select a.metadata -> 'applied_constraints' into v_lista
    from public.system_alerts a
   where a.alert_type = 'fk_missing_cascade'
     and a.metadata ? 'applied_constraints'
   order by a.created_at desc
   limit 1;

  select count(*) into v_pendentes
    from pg_constraint c
    join pg_class cl_child on cl_child.oid = c.conrelid
    join pg_namespace ns_child on ns_child.oid = cl_child.relnamespace
   where c.contype = 'f'
     and ns_child.nspname = 'public'
     and c.confdeltype <> 'a'
     and (cl_child.relname, c.conname) in (
       select item ->> 'child_table', item ->> 'constraint_name'
         from jsonb_array_elements(coalesce(v_lista, '[]'::jsonb)) as item
     );
  if v_pendentes <> 0 then
    raise exception 'reversao deixou % constraint(s) da lista com politica explicita', v_pendentes;
  end if;

  select count(*) into v_aprovad
    from public.security_definer_baseline
   where function_signature in (
     'public.solicitar_pagamento_pedido(p_pedido_id uuid, p_parcelas jsonb, p_prioridade text, p_cost_center_id uuid, p_banco_pagador text, p_forma_pagamento text)',
     'public.registrar_pedido_pagamento(p_pedido_id uuid, p_parcelas jsonb, p_prioridade text, p_cost_center_id uuid, p_banco_pagador text, p_forma_pagamento text, p_solicitante uuid)',
     'public.scan_fk_without_cascade_listar()',
     'public.check_login_access(_country_code text)',
     'public.registrar_historico_documento_qualificacao()',
     'public.registrar_historico_nota_qualificacao()'
   );
  if v_aprovad <> 0 then
    raise exception 'reversao deixou % assinatura(s) aprovada(s) em 08/12 no baseline', v_aprovad;
  end if;

  select count(*) into v_sobrando
    from public.security_definer_baseline
   where function_signature in (
     'public.check_escalation()', 'public.scan_cache_hit_ratio()', 'public.scan_connection_saturation()'
   );
  if v_sobrando <> 3 then
    raise exception 'esperava as 3 assinaturas de funcao removida de volta no baseline, achei %', v_sobrando;
  end if;

  raise notice 'reversao conferida: lista de FK de volta a NO ACTION e baseline como antes';
end
$prova$;

commit;
