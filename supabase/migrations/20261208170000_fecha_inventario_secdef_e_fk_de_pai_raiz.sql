-- ============================================================================
-- Fecha os dois alertas HIGH de banco que estavam abertos desde 06 e 07/12/2026:
-- security_definer_drift e fk_missing_cascade.
--
-- 1) security_definer_drift (aberto em 07/12 05:23)
--    public.scan_security_definer_drift() devolvia added=6, removed=3 contra
--    public.security_definer_baseline. As 6 lidas em pg_proc.prosrc e conferidas nos
--    privilegios (has_function_privilege):
--
--      public.solicitar_pagamento_pedido(...)        SET search_path=public;
--          guarda has_role(buyer|coordinator|admin) + auth.uid() obrigatorio (42501 sem
--          sessao); GRANT so authenticated/service_role. Criada na #865 (RB-008).
--      public.registrar_pedido_pagamento(...)        SET search_path=public; interno do
--          fluxo RB-008, sem EXECUTE para anon/authenticated (so service_role).
--      public.scan_fk_without_cascade_listar()       so le catalogo (pg_constraint,
--          pg_class, pg_attribute); SET search_path=public,pg_catalog; nao grava nada.
--      public.check_login_access(_country_code text) pre-login por desenho: roda antes
--          de haver sessao para barrar IP bloqueado; sem EXECUTE para PUBLIC (revogado),
--          so anon/authenticated/service_role.
--      public.registrar_historico_documento_qualificacao()  gatilho; DEFINER e' o que
--      public.registrar_historico_nota_qualificacao()       permite gravar a trilha
--          qualification_history por cima da RLS (policy RESTRICTIVE de empresa).
--
--    As 3 removidas foram dropadas de proposito e sobraram no baseline:
--      public.check_escalation()             DROP em 20261207250000
--      public.scan_cache_hit_ratio()         DROP em 20261206220000
--      public.scan_connection_saturation()   DROP em 20261206220000
--
-- 2) fk_missing_cascade (aberto em 06/12 14:13)
--    As 87 FK de nivel HIGH sao exatamente as que apontam para os pais raiz
--    (65 em public.tenants, 22 em public.organizations), todas em NO ACTION. O scanner
--    ja foi corrigido em 20261206260000 para pedir ON DELETE RESTRICT nesse caso (e nao
--    CASCADE cego); faltava aplicar. RESTRICT e o comportamento que ja vale hoje --
--    nenhuma das 87 e DEFERRABLE (a prova abaixo reprova se aparecer alguma), e
--    ON UPDATE CASCADE so age se a PK do pai mudar, o que nao acontece com UUID gerado.
--    O SQL de cada linha vem do proprio scanner, com o comentario do porquê.
<<<<<<< HEAD
--    Orfao pre-existente: o ADD CONSTRAINT valida os dados na hora e aborta tudo
--    se houver linha orfa (foi o que aconteceu no primeiro apply -- unspsc_codes
--    tinha tenant_id inexistente). Nesse caso a constraint entra como NOT VALID:
--    a politica passa a valer para toda escrita nova e o alerta fecha, mas o
--    historico orfao NAO e' apagado nem alterado aqui -- limpar o dado e' decisao
--    do dono, tabela por tabela.
=======
>>>>>>> origin/claude/fix-alertas-high-drift-fk-261208-1500
--
-- Idempotente: NOT EXISTS no insert, DELETE por assinatura, e o ALTER TABLE le a lista
-- viva (depois da primeira rodada o scanner nao devolve mais HIGH).
-- Reversao: supabase/rollbacks/20261208170000_revert_fecha_inventario_secdef_e_fk_pai_raiz.sql
-- ============================================================================

-- 1) Inventario SECURITY DEFINER -------------------------------------------------

insert into public.security_definer_baseline
  (schema_name, function_name, function_signature, approved_by, approved_at, justification)
select
  'public',
  replace(split_part(n.signature, '(', 1), 'public.', ''),
  n.signature,
  'owner_authorization_20261208',
  timestamptz '2026-12-08 15:10:00-03',
  n.justificativa
from (values
  ('public.solicitar_pagamento_pedido(p_pedido_id uuid, p_parcelas jsonb, p_prioridade text, p_cost_center_id uuid, p_banco_pagador text, p_forma_pagamento text)',
   '08/12/2026 (#865, RB-008): SECURITY DEFINER com SET search_path=public e guarda has_role(buyer|coordinator|admin) + auth.uid() obrigatorio (42501 sem sessao); GRANT so authenticated/service_role. Precisa de DEFINER para gravar pagamento e outbox por cima da RLS.'),
  ('public.registrar_pedido_pagamento(p_pedido_id uuid, p_parcelas jsonb, p_prioridade text, p_cost_center_id uuid, p_banco_pagador text, p_forma_pagamento text, p_solicitante uuid)',
   '08/12/2026 (#865, RB-008): SECURITY DEFINER com SET search_path=public; interno do fluxo de pedido de pagamento, sem EXECUTE para anon/authenticated (GRANT so service_role).'),
  ('public.scan_fk_without_cascade_listar()',
   '07/12/2026: scanner de diagnostico que so le catalogo (pg_constraint, pg_class, pg_attribute); SET search_path=public,pg_catalog; nao grava nem devolve dado de tenant -- so nome de tabela e de constraint, que o painel admin ja mostra.'),
  ('public.check_login_access(_country_code text)',
   '07/12/2026 (20261207230000): pre-login por desenho -- roda antes de haver sessao para barrar IP bloqueado. SET search_path=public; sem EXECUTE para PUBLIC (revogado), so anon/authenticated/service_role.'),
  ('public.registrar_historico_documento_qualificacao()',
   '07/12/2026 (20261207360000): funcao de gatilho; SECURITY DEFINER e o que permite gravar a trilha qualification_history por cima da RLS (policy RESTRICTIVE de empresa). Nao e chamavel como RPC.'),
  ('public.registrar_historico_nota_qualificacao()',
   '07/12/2026 (20261207360000): funcao de gatilho; SECURITY DEFINER e o que permite gravar a trilha qualification_history por cima da RLS (policy RESTRICTIVE de empresa). Nao e chamavel como RPC.')
) as n(signature, justificativa)
where not exists (
  select 1 from public.security_definer_baseline b where b.function_signature = n.signature
);

delete from public.security_definer_baseline
 where function_signature in (
   'public.check_escalation()',
   'public.scan_cache_hit_ratio()',
   'public.scan_connection_saturation()'
 );

-- 2) FK de pai raiz: NO ACTION -> ON DELETE RESTRICT ON UPDATE CASCADE ------------

do $aplica$
declare
  r            record;
  v_deferrable integer;
  v_aplicadas  integer := 0;
<<<<<<< HEAD
  v_nao_validada integer := 0;
  v_sql_nv     text;
=======
>>>>>>> origin/claude/fix-alertas-high-drift-fk-261208-1500
  v_rastro     jsonb := '[]'::jsonb;
begin
  select count(*) into v_deferrable
    from pg_constraint c
    join pg_class cl on cl.oid = c.conrelid
    join pg_namespace ns on ns.oid = cl.relnamespace
    join pg_class cp on cp.oid = c.confrelid
   where c.contype = 'f'
     and ns.nspname = 'public'
     and cp.relname in ('tenants', 'organizations')
     and c.confdeltype = 'a'
     and c.condeferrable;

  if v_deferrable > 0 then
    raise exception 'FK de pai raiz DEFERRABLE: trocar para RESTRICT mudaria a semantica (% constraint(s))', v_deferrable;
  end if;

  for r in select * from public.scan_fk_without_cascade_listar() where severity = 'HIGH' loop
<<<<<<< HEAD
    begin
      execute r.suggested_sql;
      v_aplicadas := v_aplicadas + 1;
    exception when foreign_key_violation then
      -- Linha orfa pre-existente. ADD CONSTRAINT valida os dados na hora; com
      -- NOT VALID o Postgres aceita a politica sem validar, e toda insercao
      -- nova ja passa a ser checada. O orfao NAO e' apagado nem alterado:
      -- resolver o dado em si e' outra decisao, com o dono, tabela por tabela.
      -- (o suggested_sql vem com comentario no fim, entao a marca entra antes
      -- do primeiro ponto-e-virgula, nao no fim do texto)
      v_sql_nv := overlay(r.suggested_sql placing ' NOT VALID' from position(';' in r.suggested_sql) for 0);
      execute v_sql_nv;
      v_nao_validada := v_nao_validada + 1;
      raise warning 'FK % de %.% NAO VALIDADA: %', r.constraint_name, r.child_table, r.parent, sqlerrm;
    end;
=======
    execute r.suggested_sql;
    v_aplicadas := v_aplicadas + 1;
>>>>>>> origin/claude/fix-alertas-high-drift-fk-261208-1500
    -- Rastro para a reversao: sem a lista, reverter seria adivinhacao.
    v_rastro := v_rastro || jsonb_build_object(
      'child_table', r.child_table,
      'constraint_name', r.constraint_name,
      'parent', r.parent
    );
  end loop;

  perform set_config('app.fk_pai_raiz_aplicadas', v_rastro::text, false);
<<<<<<< HEAD
  raise notice 'FK de pai raiz com politica explicita: % constraint(s); % NAO VALIDADA(s) por orfao pre-existente', v_aplicadas, v_nao_validada;
=======
  raise notice 'FK de pai raiz com politica explicita: % constraint(s)', v_aplicadas;
>>>>>>> origin/claude/fix-alertas-high-drift-fk-261208-1500
end
$aplica$;

-- 3) Fecha os alertas HIGH abertos, com o motivo no metadata ---------------------

update public.system_alerts
   set resolved_at = now(),
       metadata = metadata || jsonb_build_object(
         'resolved_reason',
         '08/12/2026: baseline fechado (6 aprovadas, 3 removidas) e FKs de pai raiz com ON DELETE RESTRICT ON UPDATE CASCADE -- ver 20261208170000'
       )
 where alert_type = 'security_definer_drift'
   and resolved_at is null;

update public.system_alerts
   set resolved_at = now(),
       metadata = metadata || jsonb_build_object(
         'resolved_reason',
         '08/12/2026: as FK de nivel HIGH de pai raiz receberam ON DELETE RESTRICT ON UPDATE CASCADE -- ver 20261208170000',
         'applied_constraints',
         coalesce(nullif(current_setting('app.fk_pai_raiz_aplicadas', true), '')::jsonb, '[]'::jsonb)
       )
 where alert_type = 'fk_missing_cascade'
   and severity = 'HIGH'
   and resolved_at is null;

-- 4) Prova ----------------------------------------------------------------------

do $prova$
declare
  v_drift      jsonb;
  v_restantes  integer;
  v_aprovadas  integer;
  v_sobrando   text;
begin
  select count(*) into v_aprovadas
    from public.security_definer_baseline
   where function_signature in (
     'public.solicitar_pagamento_pedido(p_pedido_id uuid, p_parcelas jsonb, p_prioridade text, p_cost_center_id uuid, p_banco_pagador text, p_forma_pagamento text)',
     'public.registrar_pedido_pagamento(p_pedido_id uuid, p_parcelas jsonb, p_prioridade text, p_cost_center_id uuid, p_banco_pagador text, p_forma_pagamento text, p_solicitante uuid)',
     'public.scan_fk_without_cascade_listar()',
     'public.check_login_access(_country_code text)',
     'public.registrar_historico_documento_qualificacao()',
     'public.registrar_historico_nota_qualificacao()'
   );
  if v_aprovadas <> 6 then
    raise exception 'baseline tem % das 6 aprovadas', v_aprovadas;
  end if;

  select string_agg(function_signature, ', ') into v_sobrando
    from public.security_definer_baseline
   where function_signature in (
     'public.check_escalation()',
     'public.scan_cache_hit_ratio()',
     'public.scan_connection_saturation()'
   );
  if v_sobrando is not null then
    raise exception 'assinatura de funcao removida continua no baseline: %', v_sobrando;
  end if;

  select count(*) into v_restantes
    from public.scan_fk_without_cascade_listar()
   where severity = 'HIGH';
  if v_restantes > 0 then
    raise exception 'ainda ha % FK de pai raiz sem politica explicita', v_restantes;
  end if;

  v_drift := public.scan_security_definer_drift();
  if coalesce((v_drift ->> 'added')::integer, -1) <> 0 then
    raise exception 'inventario SECURITY DEFINER ainda com added=% | %', v_drift ->> 'added', v_drift;
  end if;
  if coalesce((v_drift ->> 'removed')::integer, -1) <> 0 then
    raise exception 'inventario SECURITY DEFINER ainda com removed=% | %', v_drift ->> 'removed', v_drift;
  end if;

  raise notice 'inventario SECURITY DEFINER fechado e FK de pai raiz com politica: added=0 removed=0 high=0';
end
$prova$;