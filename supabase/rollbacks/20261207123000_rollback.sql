-- Rollback de 20261207123000_rls_approval_workflows_exige_papel.sql
--
-- ATENCAO: reabre a falha que a migration corrige. Qualquer membro da
-- organizacao volta a poder INSERT/UPDATE/DELETE em approval_workflows.
-- Use apenas se a restricao a admin/coordinator quebrar um fluxo legitimo.

alter policy approval_workflows_manage_tenant
  on public.approval_workflows
  with check (
    tenant_in_my_group(tenant_id)
    and organization_id in (
      select p.current_organization_id
      from public.profiles p
      where p.user_id = auth.uid()
    )
  );
