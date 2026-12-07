-- Seguranca: `approval_workflows` aceitava escrita de QUALQUER membro da organizacao.
--
-- A policy permissiva `approval_workflows_manage_tenant` e' do tipo ALL: o `USING`
-- dela vale para SELECT/UPDATE/DELETE e o `WITH CHECK` para INSERT/UPDATE. Os
-- dois so filtravam tenant + organizacao, sem checar papel. Como policies
-- permissivas se somam com OR, ela anulava as policies de admin/coordinator
-- que existem ao lado.
--
-- Efeito pratico medido em producao (07/12/2026): qualquer usuario autenticado
-- da organizacao podia INSERT/UPDATE/DELETE no processo de aprovacao das
-- compras -- 294 linhas. O proprio codigo ja esperava o contrario:
-- `src/hooks/useAlcadaSemRegra.ts:51-59` trata 'zero linhas' como falha de RLS
-- e registra erro, porque o INSERT deveria ser negado a quem nao e
-- admin/coordinator.
--
-- Correcao: mantem a policy ALL (para nao abrir janela entre DROP e CREATE e
-- nao depender do schema cache do PostgREST), mas o `WITH CHECK` passa a exigir
-- admin ou coordinator. Leitura continua liberada para o membro da
-- organizacao, como antes.
--
-- `ALTER POLICY` e nao `DROP`+`CREATE`: testado em 07/12/2026 -- `DROP POLICY` via
-- Management API nao surtia efeito na leitura seguinte da mesma sessao, e
-- `ALTER EVENT TRIGGER ... DISABLE` e' negado (42501, nao somos owner dos triggers
-- do PostgREST). `ALTER` preserva a identidade da policy e sempre aplica.
--
-- Rollback: supabase/rollbacks/20261207123000_rollback.sql

alter policy approval_workflows_manage_tenant
  on public.approval_workflows
  with check (
    (
      has_role(auth.uid(), 'admin'::app_role)
      or has_role(auth.uid(), 'coordinator'::app_role)
    )
    and tenant_in_my_group(tenant_id)
    and organization_id in (
      select p.current_organization_id
      from public.profiles p
      where p.user_id = auth.uid()
    )
  );
