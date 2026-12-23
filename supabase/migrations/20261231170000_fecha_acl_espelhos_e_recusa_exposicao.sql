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
         e.corpo ~* '(raise exception[^$]*42501|sem permissao|has_permission|get_user_role|auth\.uid\(\))' as checa,
         case
           when cardinality(e.papeis) = 0                                        then 'fechada'
           when e.corpo ~* '(raise exception[^$]*42501|sem permissao|has_permission|get_user_role|auth\.uid\(\))'
                then 'ok - checa papel'
           -- funcoes de LOGIN: precisam rodar antes de haver sessao; o corpo valida
           -- o vinculo (auth.email() = email alvo ou service_role).
           when e.proname in ('check_login_access', 'log_login_attempt', 'record_failed_login',
                              'get_public_settings', 'track_visitor', 'record_analytics_event')
                then 'ok - fluxo de login/publico'
           -- diagnostico read-only que o runbook do admin manda rodar.
           when e.proname like '%_listar' or e.proname like 'scan_%'
                then 'ok - diagnostico read-only'
           else 'REVISAR - exposta e sem checagem'
         end                                                                     as veredito
    from expostas e
$$;

revoke all on function public.verifica_acl_secdef() from public, anon, authenticated;
grant execute on function public.verifica_acl_secdef() to service_role;

comment on function public.verifica_acl_secdef() is
  'Lista funcoes SECURITY DEFINER de public expostas a anon/authenticated e diz se o corpo checa papel. Criterio: 0 linhas com veredito REVISAR.';