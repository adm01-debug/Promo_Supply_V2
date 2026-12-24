CREATE OR REPLACE FUNCTION public.verifica_acl_secdef()
 RETURNS TABLE(funcao text, papeis_expostos text[], checa_papel boolean, veredito text)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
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
$function$
