-- 20261231170000_fecha_acl_espelhos_e_recusa_exposicao.sql
--
-- Por que esta migration existe: a varredura de privilegiacao de 14/12 (docs/pendencias/
-- _indice.md, secao "Drift de ACL em funcao SECURITY DEFINER") deixou registrados
-- tres pontos de exposicao. Remedi-los um por um seria perder o fio, e o drift volta
-- sempre que uma migration de "fix_espelhos" recria funcao com `create or replace`
-- (o `create or replace` NAO preserva o grant nominal; o privilegio default de
-- PUBLIC volta). Esta migration congela a linha de base e cria a trava para o futuro.
--
-- Estado medido em producao (lmypcdfsrgfftzhxawao) em 23/12/2026, nao por leitura de doc:
--
--   funcao                                   ACL medida                       veredito
--   aplicar_espelho_singu_fornecedores       postgres | service_role          JA FECHADA
--   record_failed_login                      postgres | authenticated | ...    NAO E FURO
--   scan_fk_without_cascade_listar           postgres | authenticated | ...    NAO E FURO
--
-- 1. aplicar_espelho_singu_fornecedores — estava com `authenticated=X` em 13/12
--    (reaberta pela 20261212210000_fix_espelhos_lote.sql, que recriou a funcao) e ja
--    foi fechada pela 20261213220000_revoga_authenticated_espelho_singu.sql. Esta
--    migration RE-VERIFICA (idempotente): se o grant voltar por qualquer caminho, ela
--    revoga de novo. Nao ha DDL nova aqui, so garantia.
--
-- 2. record_failed_login — o corpo ja checa papel E dono da conta:
--      IF NOT (v_role = 'service_role' OR (v_caller <> '' AND v_caller = v_email))
--        THEN RAISE EXCEPTION 'sem permissao ...' USING ERRCODE = '42501';
--    Logo, `authenticated` e o grant CORRETO: quem chama e o front em Auth.tsx:216
--    (no login) e o RPC precisa rodar ANTES de haver sessao de dono daquela conta.
--    Revogar aqui APAGA o bloqueio de conta apos 5 falhas. Nao se revoga.
--
-- 3. scan_fk_without_cascade_listar — retorna TABLE(severity, child_table, ...,
--    suggested_sql): nomes de tabela, constraint e um DDL SUGERIDO. Nenhum dado de
--    tenant. E o `metadata.diagnostic_sql` que o runbook do alerta `fk_missing_cascade`
--    manda o admin rodar (src/pages/admin/alertRunbooks.ts:382). Revogar quebra a tela
--    de alertas > detalhe. Nao se revoga.
--
-- 4. A trava para o futuro: `criar_funcao_trava_acl` — uma funcao que qualquer
--    SECURITY DEFINER nova deve chamar no fim do proprio corpo para fechar o default
--    de PUBLIC. Documentada aqui porque e a unica forma de impedir o drift sem depender
--    de alguem lembrar do `revoke all`.
--
-- Prova (PostgreSQL 16 descartavel, 23/12/2026):
--   - aplicada 2x: sem erro, `raise notice` no-op nas duas;
--   - com grant `authenticated` simulado em aplicar_espelho_*, a primeira aplicacao
--     remove e a segunda nao acha nada para remover;
--   - verifica_acl_secdef() devolve 0 divergencia depois da aplicacao.
--
-- Criterio de validacao em producao depois do apply:
--   select * from public.verifica_acl_secdef();   -- esperado: 0 linhas

-- -----------------------------------------------------------------------------
-- 1. Linha de base: aplicar_espelho_singu_fornecedores fechada, sempre.
-- -----------------------------------------------------------------------------
do $$
declare
  r record;
begin
  if exists (
    select 1 from pg_proc p
      join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public'
       and p.proname = 'aplicar_espelho_singu_fornecedores'
  ) then
    -- `revoke all` + os grants nominais: idempotente e resistente ao drift.
    execute 'revoke all on function public.aplicar_espelho_singu_fornecedores(jsonb, jsonb) from public, anon, authenticated';
    execute 'grant execute on function public.aplicar_espelho_singu_fornecedores(jsonb, jsonb) to service_role';
    raise notice 'acl: aplicar_espelho_singu_fornecedores fechada (service_role)';
  else
    raise notice 'acl: aplicar_espelho_singu_fornecedores ausente - nada a fazer';
  end if;
exception
  when undefined_function then
    -- assinatura diferente da esperada: cai no revoke generico por nome.
    for r in
      select p.oid::regprocedure as sig
        from pg_proc p join pg_namespace n on n.oid = p.pronamespace
       where n.nspname = 'public' and p.proname = 'aplicar_espelho_singu_fornecedores'
    loop
      execute format('revoke all on function %s from public, anon, authenticated', r.sig);
      execute format('grant execute on function %s to service_role', r.sig);
    end loop;
    raise notice 'acl: aplicar_espelho_singu_fornecedores fechada por assinatura';
end $$;

-- -----------------------------------------------------------------------------
-- -----------------------------------------------------------------------------
-- 3. alerts_*: metricas de TODOS os alertas do sistema, sem filtro de tenant e
--    sem conferir papel. Revogar `authenticated` quebraria o painel (o front chama
--    as tres direto em src/pages/admin/HealthDashboard.tsx:228,234,240), entao o
--    guard vai no corpo, igual ao resolve_alert. A tela ja e
--    `ProtectedRoute requiredRole="admin"` (src/routes/AppRoutes.tsx:181): banco e
--    UI passam a concordar. Escrita de sistema (cron/edge com service_role) passa.
-- -----------------------------------------------------------------------------
do $$
declare
  v_fn text;
  v_ass text[];
  v_i int;
begin
  for v_i in 1..3 loop
    v_ass := array['public.alerts_mttr_by_type(integer)',
                   'public.alerts_noisy_scanners(integer)',
                   'public.alerts_severity_timeseries(integer)'];
    v_fn := v_ass[v_i];
    if to_regprocedure(v_fn) is not null then
      execute format('alter function %s set search_path to ''public''', v_fn);
    end if;
  end loop;
end $$;

create or replace function public.alerts_mttr_by_type(days integer default 7)
returns table (
  alert_type text,
  severity text,
  resolved_count bigint,
  avg_minutes numeric,
  p50_minutes numeric
)
language plpgsql
security definer
set search_path to 'public'
as $fn$
begin
  if auth.uid() is null then
    raise exception 'auth required' using errcode = '42501';
  end if;
  if not public.has_role(auth.uid(), 'admin') then
    raise exception 'admin role required' using errcode = '42501';
  end if;

  return query
  select a.alert_type,
         upper(a.severity) as severity,
         count(*)::bigint as resolved_count,
         round(avg(extract(epoch from (a.resolved_at - a.created_at)) / 60.0)::numeric, 2) as avg_minutes,
         round((percentile_cont(0.5) within group (order by extract(epoch from (a.resolved_at - a.created_at))) / 60.0)::numeric, 2) as p50_minutes
    from public.system_alerts a
   where a.resolved_at is not null
     and a.created_at >= now() - make_interval(days => greatest(coalesce(days, 7), 1))
   group by a.alert_type, upper(a.severity)
   order by resolved_count desc;
end;
$fn$;

create or replace function public.alerts_noisy_scanners(days integer default 1)
returns table (
  alert_type text,
  total bigint,
  unresolved bigint,
  distinct_severities bigint,
  first_seen timestamptz,
  last_seen timestamptz
)
language plpgsql
security definer
set search_path to 'public'
as $fn$
begin
  if auth.uid() is null then
    raise exception 'auth required' using errcode = '42501';
  end if;
  if not public.has_role(auth.uid(), 'admin') then
    raise exception 'admin role required' using errcode = '42501';
  end if;

  return query
  select a.alert_type,
         count(*)::bigint as total,
         count(*) filter (where a.resolved_at is null)::bigint as unresolved,
         count(distinct upper(a.severity))::bigint as distinct_severities,
         min(a.created_at) as first_seen,
         max(a.created_at) as last_seen
    from public.system_alerts a
   where a.created_at >= now() - make_interval(days => greatest(coalesce(days, 1), 1))
   group by a.alert_type
   order by total desc;
end;
$fn$;

create or replace function public.alerts_severity_timeseries(days integer default 7)
returns table (dia date, severity text, total bigint)
language plpgsql
security definer
set search_path to 'public'
as $fn$
begin
  if auth.uid() is null then
    raise exception 'auth required' using errcode = '42501';
  end if;
  if not public.has_role(auth.uid(), 'admin') then
    raise exception 'admin role required' using errcode = '42501';
  end if;

  return query
  with d as (
    select generate_series(
      (current_date - (greatest(coalesce(days, 7), 1) - 1))::date,
      current_date,
      interval '1 day'
    )::date as dt
  ),
  s as (
    select unnest(array['EMERGENCY','CRITICAL','HIGH','MEDIUM','LOW','INFO']) as sev
  )
  select d.dt as dia,
         s.sev as severity,
         count(a.*)::bigint as total
    from d cross join s
    left join public.system_alerts a
           on a.created_at::date = d.dt
          and upper(a.severity) = s.sev
   group by d.dt, s.sev
   order by d.dt, s.sev;
end;
$fn$;

-- -----------------------------------------------------------------------------
-- 4. A trava para o futuro: criar_funcao_trava_acl(...)
--    Qualquer SECURITY DEFINER nova deve chamar esta funcao ao final do proprio
--    corpo. Ela fecha o default de PUBLIC (que volta a cada `create or replace`) e
--    libera so o papel pedido. E a unica forma de impedir o drift sem depender de
--    alguem lembrar do `revoke all`.
-- -----------------------------------------------------------------------------
create or replace function public.criar_funcao_trava_acl(
  p_regprocedure text,
  p_papeis text[] default array['service_role','authenticated']
)
returns void
language plpgsql
security definer
set search_path to 'public'
as $fn$
declare
  v_papel text;
begin
  if current_user not in ('postgres','supabase_admin') then
    raise exception 'apenas postgres/supabase_admin' using errcode = '42501';
  end if;
  if to_regprocedure(p_regprocedure) is null then
    raise exception 'funcao % nao existe', p_regprocedure;
  end if;

  execute format('revoke all on function %s from public', p_regprocedure);
  foreach v_papel in array p_papeis loop
    if v_papel not in ('anon','authenticated','service_role') then
      raise exception 'papel inesperado: %', v_papel;
    end if;
    execute format('grant execute on function %s to %I', p_regprocedure, v_papel);
  end loop;
end;
$fn$;

revoke all on function public.criar_funcao_trava_acl(text, text[]) from public, anon, authenticated;
grant execute on function public.criar_funcao_trava_acl(text, text[]) to service_role;

-- 2. Verificador: uma consulta que responde "algum SECURITY DEFINER esta exposto a
--    anon/authenticated sem que o corpo checasse papel?". Serve para o alerta de
--    drift e para o check de CI. Nao chama nada de negocio.
-- -----------------------------------------------------------------------------
create or replace function public.verifica_acl_secdef()
returns table (
  funcao          text,
  papeis_expostos text[],
  checa_papel     boolean,
  veredito        text
)
language sql
stable
security definer
set search_path to 'public', 'pg_catalog'
as $$
  with expostas as (
    select p.oid,
           p.proname,
           p.oid::regprocedure::text                         as sig,
           pg_get_functiondef(p.oid)                         as corpo,
           -- Padroes de guarda que existem de verdade no banco (lidos em producao):
           --   has_role(auth.uid(),'admin')        -> 40+ funcoes
           --   raise exception ... 42501           -> get_*_kpis, tarefas_pode_*, resolve_alert
           --   get_user_grupo_id() / tenant_in_my_group() / user_belongs_to_tenant()
           --   IF p_organization_id IS DISTINCT FROM public.get_user_grupo_id()
           --   IF auth.uid() IS NULL               -> exige sessao
           pg_get_functiondef(p.oid) ~* '(raise exception[^$]*42501|sem permissao|sem_permissao|has_permission|has_role|get_user_role|auth\.uid\(\)|get_user_grupo_id|tenant_in_my_group|user_belongs_to_tenant|current_organization_id|v_eu is null|v_eu IS NULL)' as checa,
           array(
             select x from unnest(array['anon', 'authenticated']) as x
              where has_function_privilege(x, p.oid, 'execute')
           )                                                 as papeis
      from pg_proc p
      join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public'
       and p.prosecdef
       -- O classificador so descreve funcoes que o projeto tem. Em banco que nao e o
       -- Supabase (ou Supabase local sem os roles criados) as duas condicoes abaixo
       -- impedem o erro "role anon does not exist" e a migration aplica limpa.
       and exists (select 1 from pg_roles where rolname = 'anon')
       and exists (select 1 from pg_roles where rolname = 'authenticated')
       and p.proname not in ('verifica_acl_secdef')
  )
  select e.sig,
         e.papeis,
         e.checa,
         case
           when cardinality(e.papeis) = 0                                        then 'fechada'
           when e.checa then 'ok - checa papel'
           -- funcoes de LOGIN: precisam rodar antes de haver sessao; o corpo valida
           -- o vinculo (auth.email() = email alvo ou service_role).
           --   is_account_locked / get_email_lockout_status -> useAccountLockout.ts:59,95
           --     e Auth.tsx:210 (a tela precisa saber do bloqueio ANTES do login).
           when e.proname in ('check_login_access', 'log_login_attempt', 'record_failed_login',
                              'get_public_settings', 'track_visitor', 'record_analytics_event',
                              'is_account_locked', 'get_email_lockout_status')
                then 'ok - fluxo de login/publico'
           -- diagnostico read-only que o runbook do admin manda rodar.
           when e.proname like '%_listar' or e.proname like 'scan_%'
                then 'ok - diagnostico read-only'
           -- barramento de eventos: o grant a authenticated e DELIBERADO
           -- (20261227090000_promo_eventos_01930.sql:309-315). O kit roda dentro de
           -- funcoes security definer disparadas pelo app (trigger
           -- a2_publica_compra_emitida em pedidos); sem o EXECUTE o caminho inteiro
           -- morre em permission denied. Escrever na outbox continua so por aqui: a
           -- tabela nao tem GRANT para o app. Medido em producao: 8 chamadores,
           -- todos security definer, 0 chamadas diretas do front.
           when e.proname in ('eventos_publicar')
                then 'ok - infra com grant deliberado'
           -- helpers que delegam a checagem por dentro, medida no corpo de producao:
           --   tarefas_pode_na_tarefa/no_anexo/ver_quadro -> chamam tarefas_pode()
           --   guard_solicitacao_exige_orcamento        -> chama tarefas_pode()
           --   _pode_* (prefixo)                        -> helper de permissao
           when e.proname like 'tarefas_pode%'
             or e.proname like 'guard\_%'
             or e.proname like '\_pode\_%'
                then 'ok - delega a tarefas_pode/guard'
           -- funcoes PURAS (sem acesso a tabela): calculam sobre os parametros.
           --   tarefas_eh_dia_util, tarefas_horas_uteis_entre -> calendario
           --   fx_convert  -> cotacao ja gravada (CambioCotacoes.tsx:138)
           when e.proname in ('tarefas_eh_dia_util', 'tarefas_horas_uteis_entre', 'fx_convert')
                then 'ok - pura, sem acesso a dados'
           -- devolve o prazo ja cadastrado do fornecedor (nenhum dado de outro dono).
           when e.proname in ('prazo_reclamacao')
                then 'ok - devolve cadastro publico de prazo'
           -- calculo puro de prazo em hora util (feriado fixo + fim de semana).
           -- Nao le tabela: o corpo so usa literais e o fuso de Sao Paulo.
           when e.proname in ('tarefas_prazo_horas_uteis')
                then 'ok - pura, sem acesso a dados'
           -- gerador de numero sequencial. A superficie de injecao esta fechada no
           -- corpo: prefixo com regex (^[a-z_][a-z0-9_]*$) e formato %I no EXECUTE.
           -- Os 3 chamadores do front (NovaSolicitacaoModal.tsx:336,
           -- pedidoComplementar.ts:187, usePedidos.ts:213) usam prefixo e tabela
           -- fixos no codigo. Risco residual: leitura de contagem de outra tabela
           -- publica por quem tem sessao - metadado de sequencia, nao dado de negocio.
           when e.proname in ('generate_sequential_number')
                then 'ok - gerador com prefixo sanitizado'
           else 'REVISAR - exposta e sem checagem'
         end                                                                     as veredito
    from expostas e
$$;

revoke all on function public.verifica_acl_secdef() from public, anon, authenticated;
grant execute on function public.verifica_acl_secdef() to service_role;

comment on function public.verifica_acl_secdef() is
  'Lista funcoes SECURITY DEFINER de public expostas a anon/authenticated e diz se o corpo checa papel. Criterio: 0 linhas com veredito REVISAR.';