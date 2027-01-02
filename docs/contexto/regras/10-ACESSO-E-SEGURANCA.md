# 10 · ACESSO E SEGURANÇA — quem pode o quê

> Gerado automaticamente por AI Context Sync v1.4.0 · commit `17605fb496` · branch `main` · 2027-01-02 10:46 UTC
> Não edite à mão — regras humanas vão em `manual/`.

## Perfis / roles identificados

`admin`, `approver`, `assistente`, `buyer`, `c`, `coordenador_compras`, `coordinator`, `diretor`, `estoki`, `finance`, `gravacao`, `principal`, `supplier`, `viewer`

- Valores comparados em checagens de perfil/permissão no código que não constam de nenhum enum de perfil, rota ou política (podem não ser perfis — ex.: permissão do navegador, papel de mensagem de chat; veja `07` seção J): `authenticated`, `denied`, `granted`, `user`
- Tabelas de perfil/permissão: `user_roles`, `permissions`, `role_permissions`
- Colunas de perfil: `user_roles.role` (public.app_role NOT NULL), `role_permissions.role` (app_role NOT NULL), `user_organizations.role` (string | null), `user_tenants.role` (Database["public"]["Enums"]["app_role"] not null), `acesso_papeis.papel` (text not null check (length(btrim(papel)) between 1 and 120)), `tarefa_papeis_vagos.papel` (text not null), `auth.users.role` (varchar(255))
- Claims do JWT usados em políticas/funções: `role`
- Funções usadas dentro de políticas RLS (a regra real está no corpo delas — veja `context.json` → `schema` (derivado das migrations; snapshot do banco real ainda não gerado — NÃO VERIFICADO)): `acesso_meu_colaborador_id`, `acesso_meu_time_id`, `aprovador_pode_decidir_etapa`, `current_tenant_id`, `email`, `foldername`, `get_my_organization`, `get_user_grupo_id`, `has_role`, `is_supplier`, `tarefas_meu_colaborador_id`, `tarefas_pode`, `tarefas_pode_na_tarefa`, `tarefas_pode_ver_quadro`, `tenant_in_my_group`, `uid`, `user_belongs_to_tenant`

## Matriz tabela × operação → quem pode (derivada das políticas RLS)

> ⚠️ **NÃO VERIFICADO:** 28 comando(s) em 8 migration(s) criam, removem ou reescrevem políticas com SQL que só existe em runtime (lê `pg_policies` ou depende de condição do banco). A lista abaixo pode trazer política já removida ou com a expressão antiga; tabelas citadas: `approval_rules`, `audit_logs`, `audit_logs_legacy_20260712`, `notifications`, `penalty_escalation_config`, `rate_limit_logs`, `receiving_checklists`, `security_logs`, `supplier_bonifications`, `supplier_qualification_scores`, `telemetry_logs_legacy_20260712`. Ex.: `EXECUTE format('DROP POLICY IF EXISTS %I ON public.audit_logs', pol.policyname);`. Arquivos: `supabase/migrations/20260317222336_b11455d7-3bed-421d-9f68-835d7ef26d66.sql`<br>`supabase/migrations/20260317225700_89f28570-4d8b-455a-8d44-8c36c454efd3.sql`<br>`supabase/migrations/20260317230002_e7619b9a-5a26-4d44-9023-1d986f965464.sql`<br>`supabase/migrations/20260619205841_08fc0043-6b1e-4ed9-9c1a-89440df3c816.sql`<br>`supabase/migrations/20260719000001_rls_using_true_cleanup.sql`<br>`supabase/migrations/20261126174500_log_orfas_grants_e_escopo.sql`<br>… +2. Confirme no banco real antes de assumir.

| Tabela | RLS | SELECT | INSERT | UPDATE | DELETE |
|---|---|---|---|---|---|
| `_fx` | não encontrado | ? | ? | ? | ? |
| `account_lockouts` | enabled | public: has_role(auth.uid(), 'admin'::app_role)<br>authenticated: (email = auth.email()) OR has_role(auth.uid(), 'admin'::app_role) | public: has_role(auth.uid(), 'admin'::app_role) | public: has_role(auth.uid(), 'admin'::app_role) | public: has_role(auth.uid(), 'admin'::app_role) |
| `acesso_auditoria` | não encontrado | ? | ? | ? | ? |
| `acesso_delegacao` | não encontrado | ? | ? | ? | ? |
| `acesso_papeis` | enabled | authenticated: colaborador_id = public.acesso_meu_colaborador_id() | — | — | — |
| `acesso_usuario` | enabled | authenticated: user_id = auth.uid() or auth_user_id = auth.uid()<br>authenticated: time_id is not null and time_id = public.acesso_meu_time_id() | — | authenticated: user_id = auth.uid() or auth_user_id = auth.uid() | — |
| `active_sessions` | enabled | public: auth.uid() = user_id<br>public: has_role(auth.uid(), 'admin')<br>authenticated: public.tenant_in_my_group(tenant_id) | public: auth.uid() = user_id<br>authenticated: public.tenant_in_my_group(tenant_id) | public: auth.uid() = user_id<br>authenticated: public.tenant_in_my_group(tenant_id) | public: auth.uid() = user_id<br>public: has_role(auth.uid(), 'admin')<br>authenticated: public.tenant_in_my_group(tenant_id) |
| `alert_subscriptions` | enabled | authenticated: auth.uid() = user_id AND public.has_role(auth.uid(), 'admin') | authenticated: auth.uid() = user_id AND public.has_role(auth.uid(), 'admin') | authenticated: auth.uid() = user_id AND public.has_role(auth.uid(), 'admin') | authenticated: auth.uid() = user_id AND public.has_role(auth.uid(), 'admin') |
| `aliquotas_tributarias` | enabled | authenticated: organization_id = get_user_grupo_id()<br>authenticated: organization_id = get_user_grupo_id() AND (has_role(auth.uid(),'admin'::app_role) OR has_role(auth.uid(),'coordinator'::app_r | authenticated: organization_id = get_user_grupo_id() AND (has_role(auth.uid(),'admin'::app_role) OR has_role(auth.uid(),'coordinator'::app_r | authenticated: organization_id = get_user_grupo_id() AND (has_role(auth.uid(),'admin'::app_role) OR has_role(auth.uid(),'coordinator'::app_r | authenticated: organization_id = get_user_grupo_id() AND (has_role(auth.uid(),'admin'::app_role) OR has_role(auth.uid(),'coordinator'::app_r |
| `allowed_countries` | enabled | public: has_role(auth.uid(), 'admin'::app_role)<br>authenticated: public.has_role(auth.uid(), 'admin'::app_role) | public: has_role(auth.uid(), 'admin'::app_role) | public: has_role(auth.uid(), 'admin'::app_role) | public: has_role(auth.uid(), 'admin'::app_role) |
| `approval_delegations` | enabled | public: auth.uid() = delegante_id OR auth.uid() = delegado_id OR has_role(auth.uid(), 'admin'::app_role)<br>public: organization_id IN (SELECT current_organization_id FROM public.profiles WHERE user_id = auth.uid())<br>authenticated: public.tenant_in_my_group(tenant_id) | public: auth.uid() = delegante_id OR has_role(auth.uid(), 'admin'::app_role)<br>authenticated: public.tenant_in_my_group(tenant_id) | public: auth.uid() = delegante_id OR has_role(auth.uid(), 'admin'::app_role)<br>authenticated: public.tenant_in_my_group(tenant_id) | public: auth.uid() = delegante_id OR has_role(auth.uid(), 'admin'::app_role)<br>authenticated: public.tenant_in_my_group(tenant_id) |
| `approval_hierarchy` | enabled | authenticated: tenant_in_my_group(tenant_id)<br>authenticated: tenant_in_my_group(tenant_id)<br>authenticated: tenant_in_my_group(tenant_id) AND (has_role(auth.uid(),'admin'::app_role) OR has_role(auth.uid(),'coordinator'::app_role)) | authenticated: tenant_in_my_group(tenant_id)<br>authenticated: tenant_in_my_group(tenant_id) AND (has_role(auth.uid(),'admin'::app_role) OR has_role(auth.uid(),'coordinator'::app_role)) | authenticated: tenant_in_my_group(tenant_id)<br>authenticated: tenant_in_my_group(tenant_id) AND (has_role(auth.uid(),'admin'::app_role) OR has_role(auth.uid(),'coordinator'::app_role)) | authenticated: tenant_in_my_group(tenant_id)<br>authenticated: tenant_in_my_group(tenant_id) AND (has_role(auth.uid(),'admin'::app_role) OR has_role(auth.uid(),'coordinator'::app_role)) |
| `approval_history` | enabled | authenticated: auth.uid() = usuario_id OR public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'coordinator')<br>authenticated: public.tenant_in_my_group(tenant_id) | authenticated: auth.uid() = usuario_id OR public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'coordinator')<br>authenticated: public.tenant_in_my_group(tenant_id) | authenticated: public.tenant_in_my_group(tenant_id) | authenticated: public.tenant_in_my_group(tenant_id) |
| `approval_rules` | enabled | public: auth.uid() IS NOT NULL<br>public: has_role(auth.uid(), 'admin'::app_role)<br>authenticated: public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'coordinator')<br>public: organization_id IN (SELECT current_organization_id FROM public.profiles WHERE user_id = auth.uid())<br>authenticated: public.tenant_in_my_group(tenant_id)<br>authenticated: public.has_role(auth.uid(), 'admin'::app_role) OR public.has_role(auth.uid(), 'coordinator'::app_role) | public: has_role(auth.uid(), 'admin'::app_role)<br>authenticated: public.tenant_in_my_group(tenant_id)<br>authenticated: public.has_role(auth.uid(), 'admin'::app_role) OR public.has_role(auth.uid(), 'coordinator'::app_role) | public: has_role(auth.uid(), 'admin'::app_role)<br>authenticated: public.tenant_in_my_group(tenant_id)<br>authenticated: public.has_role(auth.uid(), 'admin'::app_role) OR public.has_role(auth.uid(), 'coordinator'::app_role) | public: has_role(auth.uid(), 'admin'::app_role)<br>authenticated: public.tenant_in_my_group(tenant_id)<br>authenticated: public.has_role(auth.uid(), 'admin'::app_role) OR public.has_role(auth.uid(), 'coordinator'::app_role) |
| `approval_steps` | enabled | authenticated: auth.uid() = aprovador_id OR auth.uid() = aprovador_efetivo_id OR has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.ui<br>authenticated: tenant_in_my_group(tenant_id)<br>authenticated: has_role((SELECT auth.uid()), 'admin') OR has_role((SELECT auth.uid()), 'coordinator')<br>authenticated: tenant_in_my_group(tenant_id)<br>authenticated: true | authenticated: has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'coordinator'::app_role)<br>authenticated: tenant_in_my_group(tenant_id)<br>authenticated: has_role((SELECT auth.uid()), 'admin') OR has_role((SELECT auth.uid()), 'coordinator')<br>authenticated: EXISTS (SELECT 1 FROM public.approval_workflows w JOIN public.solicitacoes s ON s.id = w.solicitacao_id WHERE w.id = approval<br>authenticated: true | public: auth.uid() = aprovador_id OR auth.uid() = aprovador_efetivo_id OR has_role(auth.uid(), 'admin'::app_role)<br>authenticated: tenant_in_my_group(tenant_id)<br>authenticated: has_role((SELECT auth.uid()), 'admin') OR has_role((SELECT auth.uid()), 'coordinator')<br>authenticated: status = 'pending' AND (((SELECT auth.uid()) = aprovador_id) OR ((SELECT auth.uid()) = aprovador_efetivo_id) OR has_role((SEL<br>authenticated: status = 'pending' AND EXISTS (SELECT 1 FROM public.approval_workflows w WHERE w.id = approval_steps.workflow_id AND w.status | authenticated: tenant_in_my_group(tenant_id)<br>authenticated: has_role((SELECT auth.uid()), 'admin') OR has_role((SELECT auth.uid()), 'coordinator') |
| `approval_workflows` | enabled | authenticated: public.tenant_in_my_group(tenant_id) AND organization_id IN ( SELECT p.current_organization_id FROM public.profiles p WHERE p<br>authenticated: tenant_in_my_group(tenant_id)<br>authenticated: has_role((SELECT auth.uid()), 'admin') OR has_role((SELECT auth.uid()), 'coordinator') OR has_role((SELECT auth.uid()), 'fina<br>public: organization_id IN (SELECT current_organization_id FROM public.profiles WHERE user_id = (SELECT auth.uid()))<br>authenticated: true | authenticated: public.tenant_in_my_group(tenant_id) AND organization_id IN ( SELECT p.current_organization_id FROM public.profiles p WHERE p<br>authenticated: tenant_in_my_group(tenant_id)<br>authenticated: has_role((SELECT auth.uid()), 'admin') OR has_role((SELECT auth.uid()), 'coordinator')<br>authenticated: tenant_in_my_group(tenant_id) AND EXISTS (SELECT 1 FROM public.solicitacoes s WHERE s.id = approval_workflows.solicitacao_id <br>authenticated: true | authenticated: public.tenant_in_my_group(tenant_id) AND organization_id IN ( SELECT p.current_organization_id FROM public.profiles p WHERE p<br>authenticated: tenant_in_my_group(tenant_id)<br>authenticated: has_role((SELECT auth.uid()), 'admin') OR has_role((SELECT auth.uid()), 'coordinator')<br>authenticated: tenant_in_my_group(tenant_id) AND (has_role((SELECT auth.uid()), 'admin') OR has_role((SELECT auth.uid()), 'coordinator') OR <br>authenticated: true | authenticated: public.tenant_in_my_group(tenant_id) AND organization_id IN ( SELECT p.current_organization_id FROM public.profiles p WHERE p<br>authenticated: tenant_in_my_group(tenant_id)<br>authenticated: (has_role((SELECT auth.uid()), 'admin') OR has_role((SELECT auth.uid()), 'coordinator')) AND organization_id IN (SELECT p.cur |
| `auction_bids` | enabled | authenticated: public.tenant_in_my_group(tenant_id) | authenticated: public.tenant_in_my_group(tenant_id) | authenticated: public.tenant_in_my_group(tenant_id) | authenticated: public.tenant_in_my_group(tenant_id) |
| `audit_log` | enabled | — | — | — | — |
| `audit_logs` | enabled | authenticated: has_role(auth.uid(), 'admin'::app_role)<br>authenticated: public.tenant_in_my_group(tenant_id) | authenticated: tenant_in_my_group(tenant_id) AND auth.uid() IS NOT NULL<br>authenticated: public.tenant_in_my_group(tenant_id) | authenticated: public.tenant_in_my_group(tenant_id) | authenticated: public.tenant_in_my_group(tenant_id) |
| `audit_logs_202605` | não encontrado | ? | ? | ? | ? |
| `audit_logs_202606` | não encontrado | ? | ? | ? | ? |
| `audit_logs_202607` | não encontrado | ? | ? | ? | ? |
| `audit_logs_202608` | não encontrado | ? | ? | ? | ? |
| `audit_logs_202609` | não encontrado | ? | ? | ? | ? |
| `audit_logs_ancora` | não encontrado | ? | ? | ? | ? |
| `audit_logs_legacy_20260712` | não encontrado | ? | ? | ? | ? |
| `auth.users` | enabled | — | — | — | — |
| `blocked_countries` | não encontrado | ? | ? | ? | ? |
| `blocked_ips` | enabled | public: has_role(auth.uid(), 'admin')<br>authenticated: has_role(auth.uid(), 'admin'::app_role) | public: has_role(auth.uid(), 'admin') | public: has_role(auth.uid(), 'admin') | public: has_role(auth.uid(), 'admin') |
| `budget_audit_logs` | enabled | authenticated: public.has_role(auth.uid(), 'admin') | — | — | — |
| `budget_transactions` | enabled | authenticated: public.tenant_in_my_group(tenant_id)<br>authenticated: public.tenant_in_my_group(tenant_id) AND (public.has_role((SELECT auth.uid()), 'admin') OR public.has_role((SELECT auth.uid() | authenticated: public.tenant_in_my_group(tenant_id) | authenticated: public.tenant_in_my_group(tenant_id) | authenticated: public.tenant_in_my_group(tenant_id) |
| `categorias` | enabled | public: has_role(auth.uid(), 'admin'::app_role)<br>public: organization_id IN (SELECT current_organization_id FROM public.profiles WHERE user_id = auth.uid())<br>authenticated: tenant_in_my_group(tenant_id)<br>authenticated: public.tenant_in_my_group(tenant_id)<br>authenticated: public.has_role(auth.uid(), 'admin'::app_role) OR public.has_role(auth.uid(), 'coordinator'::app_role) | public: has_role(auth.uid(), 'admin'::app_role)<br>authenticated: public.tenant_in_my_group(tenant_id)<br>authenticated: public.has_role(auth.uid(), 'admin'::app_role) OR public.has_role(auth.uid(), 'coordinator'::app_role) | public: has_role(auth.uid(), 'admin'::app_role)<br>authenticated: public.tenant_in_my_group(tenant_id)<br>authenticated: public.has_role(auth.uid(), 'admin'::app_role) OR public.has_role(auth.uid(), 'coordinator'::app_role) | public: has_role(auth.uid(), 'admin'::app_role)<br>authenticated: public.tenant_in_my_group(tenant_id)<br>authenticated: public.has_role(auth.uid(), 'admin'::app_role) OR public.has_role(auth.uid(), 'coordinator'::app_role) |
| `category_strategies` | enabled | public: organization_id IN (SELECT organization_id FROM public.user_organizations WHERE user_id = auth.uid())<br>authenticated: public.tenant_in_my_group(tenant_id)<br>authenticated: organization_id = public.get_my_organization() | authenticated: public.tenant_in_my_group(tenant_id)<br>authenticated: organization_id = public.get_my_organization() | authenticated: public.tenant_in_my_group(tenant_id)<br>authenticated: organization_id = public.get_my_organization() | authenticated: public.tenant_in_my_group(tenant_id)<br>authenticated: organization_id = public.get_my_organization() |
| `cenario` | não encontrado | ? | ? | ? | ? |
| `chave_mestra_alvo` | não encontrado | ? | ? | ? | ? |
| `chave_mestra_registro` | não encontrado | ? | ? | ? | ? |
| `checkpoint_snapshots` | enabled | authenticated: public.has_role(auth.uid(), 'admin') | — | — | — |
| `comprovantes_fornecedor` | não encontrado | ? | ? | ? | ? |
| `contact_notes` | enabled | authenticated: auth.uid() = author_id OR public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'coordinator')<br>authenticated: public.tenant_in_my_group(tenant_id) | public: auth.uid() IS NOT NULL AND auth.uid() = author_id<br>authenticated: public.tenant_in_my_group(tenant_id) | public: auth.uid() = author_id<br>authenticated: public.tenant_in_my_group(tenant_id) | public: auth.uid() = author_id OR has_role(auth.uid(), 'admin'::app_role)<br>authenticated: public.tenant_in_my_group(tenant_id) |
| `contract_documents` | enabled | authenticated: has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'coordinator'::app_role) OR has_role(auth.uid(), 'finance'::a<br>authenticated: public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'coordinator') OR public.has_role(auth.uid(), 'finance')<br>authenticated: public.tenant_in_my_group(tenant_id)<br>authenticated: public.has_role(auth.uid(), 'buyer'::app_role) AND public.tenant_in_my_group(tenant_id) | authenticated: has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'coordinator'::app_role) OR has_role(auth.uid(), 'finance'::a<br>authenticated: public.tenant_in_my_group(tenant_id) | authenticated: has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'coordinator'::app_role) OR has_role(auth.uid(), 'finance'::a<br>authenticated: public.tenant_in_my_group(tenant_id) | authenticated: has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'coordinator'::app_role) OR has_role(auth.uid(), 'finance'::a<br>authenticated: public.tenant_in_my_group(tenant_id) |
| `contract_history` | enabled | authenticated: public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'coordinator') OR public.has_role(auth.uid(), 'finance')<br>authenticated: public.tenant_in_my_group(tenant_id) | authenticated: (auth.uid() IS NOT NULL) AND (performed_by IS NULL OR performed_by = auth.uid())<br>authenticated: public.tenant_in_my_group(tenant_id) | authenticated: public.tenant_in_my_group(tenant_id) | authenticated: public.tenant_in_my_group(tenant_id) |
| `contract_items` | enabled | authenticated: has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'coordinator'::app_role) OR has_role(auth.uid(), 'finance'::a<br>authenticated: public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'coordinator') OR public.has_role(auth.uid(), 'finance')<br>authenticated: public.tenant_in_my_group(tenant_id)<br>authenticated: public.has_role(auth.uid(), 'buyer'::app_role) AND public.tenant_in_my_group(tenant_id) | authenticated: has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'coordinator'::app_role) OR has_role(auth.uid(), 'finance'::a<br>authenticated: public.tenant_in_my_group(tenant_id) | authenticated: has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'coordinator'::app_role) OR has_role(auth.uid(), 'finance'::a<br>authenticated: public.tenant_in_my_group(tenant_id) | authenticated: has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'coordinator'::app_role) OR has_role(auth.uid(), 'finance'::a<br>authenticated: public.tenant_in_my_group(tenant_id) |
| `contract_penalties` | enabled | authenticated: has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'coordinator'::app_role) OR has_role(auth.uid(), 'finance'::a<br>authenticated: public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'coordinator') OR public.has_role(auth.uid(), 'finance')<br>authenticated: public.tenant_in_my_group(tenant_id) | authenticated: has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'coordinator'::app_role) OR has_role(auth.uid(), 'finance'::a<br>authenticated: public.tenant_in_my_group(tenant_id) | authenticated: has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'coordinator'::app_role) OR has_role(auth.uid(), 'finance'::a<br>authenticated: public.tenant_in_my_group(tenant_id) | authenticated: has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'coordinator'::app_role) OR has_role(auth.uid(), 'finance'::a<br>authenticated: public.tenant_in_my_group(tenant_id) |
| `contracts` | enabled | authenticated: tenant_in_my_group(tenant_id) AND (has_role(auth.uid(),'admin'::app_role) OR has_role(auth.uid(),'coordinator'::app_role) OR <br>authenticated: tenant_in_my_group(tenant_id) AND (has_role(auth.uid(),'admin'::app_role) OR has_role(auth.uid(),'coordinator'::app_role) OR <br>authenticated: public.tenant_in_my_group(tenant_id)<br>authenticated: public.has_role(auth.uid(), 'buyer'::app_role) AND public.tenant_in_my_group(tenant_id) | authenticated: tenant_in_my_group(tenant_id) AND (has_role(auth.uid(),'admin'::app_role) OR has_role(auth.uid(),'coordinator'::app_role) OR <br>authenticated: public.tenant_in_my_group(tenant_id) | authenticated: tenant_in_my_group(tenant_id) AND (has_role(auth.uid(),'admin'::app_role) OR has_role(auth.uid(),'coordinator'::app_role) OR <br>authenticated: public.tenant_in_my_group(tenant_id) | public: has_role(auth.uid(), 'admin'::app_role)<br>authenticated: tenant_in_my_group(tenant_id) AND (has_role(auth.uid(),'admin'::app_role) OR has_role(auth.uid(),'coordinator'::app_role) OR <br>authenticated: public.tenant_in_my_group(tenant_id) |
| `contratos_produzidos` | enabled | — | — | — | — |
| `cost_centers` | enabled | authenticated: public.tenant_in_my_group(tenant_id)<br>authenticated: public.tenant_in_my_group(tenant_id)<br>authenticated: public.has_role(auth.uid(), 'admin'::app_role) OR public.has_role(auth.uid(), 'coordinator'::app_role) | authenticated: has_role(auth.uid(), 'admin'::app_role)<br>authenticated: public.tenant_in_my_group(tenant_id)<br>authenticated: public.has_role(auth.uid(), 'admin'::app_role) OR public.has_role(auth.uid(), 'coordinator'::app_role) | authenticated: public.tenant_in_my_group(tenant_id)<br>authenticated: public.has_role(auth.uid(), 'admin'::app_role) OR public.has_role(auth.uid(), 'coordinator'::app_role) | authenticated: public.tenant_in_my_group(tenant_id)<br>authenticated: public.has_role(auth.uid(), 'admin'::app_role) OR public.has_role(auth.uid(), 'coordinator'::app_role) |
| `cotacoes` | enabled | public: auth.is_supplier() AND fornecedor_id IN ( SELECT id FROM fornecedores WHERE user_id = auth.uid() )<br>authenticated: tenant_in_my_group(tenant_id) AND (has_role(auth.uid(),'admin'::app_role) OR has_role(auth.uid(),'coordinator'::app_role) OR <br>authenticated: tenant_in_my_group(tenant_id) AND (has_role(auth.uid(),'admin'::app_role) OR has_role(auth.uid(),'coordinator'::app_role) OR <br>authenticated: public.tenant_in_my_group(tenant_id) | authenticated: tenant_in_my_group(tenant_id) AND (has_role(auth.uid(),'admin'::app_role) OR has_role(auth.uid(),'coordinator'::app_role) OR <br>authenticated: public.tenant_in_my_group(tenant_id) | authenticated: tenant_in_my_group(tenant_id) AND (has_role(auth.uid(),'admin'::app_role) OR has_role(auth.uid(),'coordinator'::app_role) OR <br>authenticated: public.tenant_in_my_group(tenant_id) | authenticated: tenant_in_my_group(tenant_id) AND (has_role(auth.uid(),'admin'::app_role) OR has_role(auth.uid(),'coordinator'::app_role) OR <br>authenticated: public.tenant_in_my_group(tenant_id) |
| `creditos_fornecedor` | enabled | authenticated: has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'coordinator'::app_role) OR has_role(auth.uid(), 'finance'::a<br>authenticated: public.tenant_in_my_group(tenant_id) | authenticated: has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'coordinator'::app_role) OR has_role(auth.uid(), 'finance'::a<br>authenticated: public.tenant_in_my_group(tenant_id) | authenticated: has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'coordinator'::app_role) OR has_role(auth.uid(), 'finance'::a<br>authenticated: public.tenant_in_my_group(tenant_id) | authenticated: has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'coordinator'::app_role) OR has_role(auth.uid(), 'finance'::a<br>authenticated: public.tenant_in_my_group(tenant_id) |
| `cron.job` | não encontrado | ? | ? | ? | ? |
| `cron_heartbeats` | enabled | service_role: true<br>authenticated: true | service_role: true | service_role: true | service_role: true |
| `cron_watchdog_seen` | enabled | — | — | — | — |
| `currencies` | enabled | authenticated: true<br>authenticated: true | — | — | — |
| `dashboard_filter_favorites` | enabled | public: auth.uid() = user_id | public: auth.uid() = user_id | public: auth.uid() = user_id | public: auth.uid() = user_id |
| `dashboard_layouts` | enabled | public: auth.uid() = user_id | public: auth.uid() = user_id | public: auth.uid() = user_id | — |
| `deadlock_snapshots` | enabled | authenticated: public.has_role(auth.uid(), 'admin') | — | — | — |
| `delegacoes` | enabled | public: (auth.uid() = delegante_id) OR (auth.uid() = delegado_id) OR has_role(auth.uid(), 'admin'::app_role)<br>public: (auth.uid() = delegante_id) AND has_role(auth.uid(), 'admin'::app_role) | public: (auth.uid() = delegante_id) AND has_role(auth.uid(), 'admin'::app_role) | public: (auth.uid() = delegante_id) AND has_role(auth.uid(), 'admin'::app_role) | public: (auth.uid() = delegante_id) AND has_role(auth.uid(), 'admin'::app_role) |
| `department_budgets` | enabled | authenticated: has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'coordinator'::app_role)<br>authenticated: has_role(auth.uid(), 'finance'::app_role)<br>authenticated: public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'coordinator') OR public.has_role(auth.uid(), 'finance')<br>public: organization_id IN (SELECT current_organization_id FROM public.profiles WHERE user_id = auth.uid())<br>authenticated: public.tenant_in_my_group(tenant_id) | authenticated: has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'coordinator'::app_role)<br>authenticated: has_role(auth.uid(), 'finance'::app_role)<br>authenticated: public.tenant_in_my_group(tenant_id) | authenticated: has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'coordinator'::app_role)<br>authenticated: has_role(auth.uid(), 'finance'::app_role)<br>authenticated: public.tenant_in_my_group(tenant_id) | authenticated: has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'coordinator'::app_role)<br>authenticated: has_role(auth.uid(), 'finance'::app_role)<br>authenticated: public.tenant_in_my_group(tenant_id) |
| `dependency_health` | enabled | authenticated: public.has_role(auth.uid(), 'admin')<br>authenticated: auth.uid() IS NOT NULL | authenticated: public.has_role(auth.uid(), 'admin') | authenticated: public.has_role(auth.uid(), 'admin') | authenticated: public.has_role(auth.uid(), 'admin') |
| `dependency_health_history` | enabled | authenticated: auth.uid() IS NOT NULL | authenticated: has_role(auth.uid(), 'admin'::app_role) | — | — |
| `devolucao_itens` | enabled | authenticated: has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'coordinator'::app_role) OR has_role(auth.uid(), 'buyer'::app<br>authenticated: has_role(auth.uid(), 'finance'::app_role)<br>authenticated: public.tenant_in_my_group(tenant_id) | authenticated: has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'coordinator'::app_role) OR has_role(auth.uid(), 'buyer'::app<br>authenticated: public.tenant_in_my_group(tenant_id) | authenticated: has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'coordinator'::app_role) OR has_role(auth.uid(), 'buyer'::app<br>authenticated: public.tenant_in_my_group(tenant_id) | authenticated: has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'coordinator'::app_role) OR has_role(auth.uid(), 'buyer'::app<br>authenticated: public.tenant_in_my_group(tenant_id) |
| `devolucoes` | enabled | authenticated: has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'coordinator'::app_role) OR has_role(auth.uid(), 'buyer'::app<br>authenticated: has_role(auth.uid(), 'finance'::app_role)<br>authenticated: public.tenant_in_my_group(tenant_id) | authenticated: has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'coordinator'::app_role) OR has_role(auth.uid(), 'buyer'::app<br>authenticated: public.tenant_in_my_group(tenant_id) | authenticated: has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'coordinator'::app_role) OR has_role(auth.uid(), 'buyer'::app<br>authenticated: public.tenant_in_my_group(tenant_id) | authenticated: has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'coordinator'::app_role) OR has_role(auth.uid(), 'buyer'::app<br>authenticated: public.tenant_in_my_group(tenant_id) |
| `edge_function_calls` | não encontrado | ? | ? | ? | ? |
| `entity_versions` | enabled | authenticated: true<br>public: changed_by = auth.uid() OR has_role(auth.uid(),'admin'::app_role) | authenticated: (changed_by IS NULL) OR (auth.uid() = changed_by)<br>public: changed_by = auth.uid() | — | — |
| `erp_connections` | enabled | authenticated: tenant_id = public.current_tenant_id() AND ( public.has_role(auth.uid(), 'admin'::public.app_role) OR public.has_role(auth.ui | authenticated: tenant_id = public.current_tenant_id() AND ( public.has_role(auth.uid(), 'admin'::public.app_role) OR public.has_role(auth.ui | authenticated: tenant_id = public.current_tenant_id() AND ( public.has_role(auth.uid(), 'admin'::public.app_role) OR public.has_role(auth.ui | authenticated: tenant_id = public.current_tenant_id() AND ( public.has_role(auth.uid(), 'admin'::public.app_role) OR public.has_role(auth.ui |
| `erp_field_mappings` | enabled | authenticated: EXISTS (SELECT 1 FROM erp_connections c WHERE c.id = erp_field_mappings.connection_id AND c.tenant_id = current_tenant_id()) | authenticated: EXISTS (SELECT 1 FROM erp_connections c WHERE c.id = erp_field_mappings.connection_id AND c.tenant_id = current_tenant_id()) | authenticated: EXISTS (SELECT 1 FROM erp_connections c WHERE c.id = erp_field_mappings.connection_id AND c.tenant_id = current_tenant_id()) | authenticated: EXISTS (SELECT 1 FROM erp_connections c WHERE c.id = erp_field_mappings.connection_id AND c.tenant_id = current_tenant_id()) |
| `erp_sync_log` | enabled | authenticated: public.tenant_in_my_group(tenant_id) | authenticated: public.tenant_in_my_group(tenant_id) | authenticated: public.tenant_in_my_group(tenant_id) | authenticated: public.tenant_in_my_group(tenant_id) |
| `estoque` | enabled | authenticated: organization_id = (SELECT current_organization_id FROM public.profiles WHERE user_id = auth.uid()) | authenticated: organization_id = public.get_user_grupo_id() AND (public.has_role(auth.uid(), 'admin'::app_role) OR public.has_role(auth.uid( | authenticated: organization_id = public.get_user_grupo_id() AND (public.has_role(auth.uid(), 'admin'::app_role) OR public.has_role(auth.uid( | authenticated: organization_id = public.get_user_grupo_id() AND (public.has_role(auth.uid(), 'admin'::app_role) OR public.has_role(auth.uid( |
| `estoque_movimentacoes` | enabled | authenticated: organization_id = (SELECT current_organization_id FROM public.profiles WHERE user_id = auth.uid()) | authenticated: organization_id = (SELECT current_organization_id FROM public.profiles WHERE user_id = auth.uid()) | — | — |
| `etapas` | enabled | public: EXISTS (SELECT 1 FROM workflows w WHERE ((w.id = etapas.workflow_id) AND (w.solicitante_id = auth.uid()))) | — | — | — |
| `evento_destinos` | enabled | — | — | — | — |
| `evento_inbox` | não encontrado | ? | ? | ? | ? |
| `evento_inbox_erros` | enabled | — | — | — | — |
| `evento_publicacao_falha` | enabled | — | — | — | — |
| `exchange_rates` | enabled | authenticated: true<br>authenticated: true | — | — | — |
| `financial_audit_logs` | enabled | public: EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role::text IN ('admin', 'coordinator')) | — | — | — |
| `fiscal_documents` | enabled | authenticated: has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'coordinator'::app_role) OR has_role(auth.uid(), 'buyer'::app<br>authenticated: public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'coordinator') OR public.has_role(auth.uid(), 'buyer') OR<br>authenticated: public.tenant_in_my_group(tenant_id) | authenticated: has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'coordinator'::app_role) OR has_role(auth.uid(), 'buyer'::app<br>authenticated: public.tenant_in_my_group(tenant_id) | authenticated: has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'coordinator'::app_role) OR has_role(auth.uid(), 'buyer'::app<br>authenticated: public.tenant_in_my_group(tenant_id) | authenticated: has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'coordinator'::app_role) OR has_role(auth.uid(), 'buyer'::app<br>authenticated: public.tenant_in_my_group(tenant_id) |
| `fiscal_events` | enabled | authenticated: public.tenant_in_my_group(tenant_id) | authenticated: public.tenant_in_my_group(tenant_id) | authenticated: public.tenant_in_my_group(tenant_id) | authenticated: public.tenant_in_my_group(tenant_id) |
| `fk_tenant_zero_movidas` | não encontrado | ? | ? | ? | ? |
| `fornecedor_categorias` | enabled | authenticated: tenant_id = public.current_tenant_id()<br>authenticated: public.tenant_in_my_group(tenant_id) | authenticated: tenant_id = public.current_tenant_id()<br>authenticated: public.tenant_in_my_group(tenant_id) | authenticated: tenant_id = public.current_tenant_id()<br>authenticated: public.tenant_in_my_group(tenant_id) | authenticated: tenant_id = public.current_tenant_id()<br>authenticated: public.tenant_in_my_group(tenant_id) |
| `fornecedor_homologacao` | não encontrado | ? | ? | ? | ? |
| `fornecedor_homologacao_checklist` | não encontrado | ? | ? | ? | ? |
| `fornecedor_usuarios` | enabled | — | — | — | — |
| `fornecedores` | enabled | public: auth.is_supplier() AND ( user_id = auth.uid() OR EXISTS ( SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.organization_id = f<br>authenticated: tenant_in_my_group(tenant_id) AND (has_role(auth.uid(),'admin'::app_role) OR has_role(auth.uid(),'coordinator'::app_role) OR <br>authenticated: tenant_in_my_group(tenant_id) AND (has_role(auth.uid(),'admin'::app_role) OR has_role(auth.uid(),'coordinator'::app_role) OR <br>authenticated: public.tenant_in_my_group(tenant_id) | authenticated: tenant_in_my_group(tenant_id) AND (has_role(auth.uid(),'admin'::app_role) OR has_role(auth.uid(),'coordinator'::app_role) OR <br>authenticated: public.tenant_in_my_group(tenant_id) | authenticated: tenant_in_my_group(tenant_id) AND (has_role(auth.uid(),'admin'::app_role) OR has_role(auth.uid(),'coordinator'::app_role) OR <br>authenticated: public.tenant_in_my_group(tenant_id) | authenticated: tenant_in_my_group(tenant_id) AND (has_role(auth.uid(),'admin'::app_role) OR has_role(auth.uid(),'coordinator'::app_role) OR <br>authenticated: public.tenant_in_my_group(tenant_id) |
| `geo_access_logs` | não encontrado | ? | public: auth.uid() IS NOT NULL | ? | ? |
| `geo_settings` | enabled | public: has_role(auth.uid(), 'admin'::app_role)<br>public: auth.uid() IS NOT NULL | public: has_role(auth.uid(), 'admin'::app_role) | public: has_role(auth.uid(), 'admin'::app_role) | public: has_role(auth.uid(), 'admin'::app_role) |
| `health_scan_runs` | enabled | authenticated: public.has_role(auth.uid(), 'admin') | — | — | — |
| `historico_compras` | enabled | — | — | — | — |
| `integration_outbox` | não encontrado | ? | ? | ? | ? |
| `ip_whitelist` | enabled | public: has_role(auth.uid(), 'admin')<br>authenticated: has_role(auth.uid(), 'admin'::app_role) | public: has_role(auth.uid(), 'admin') | public: has_role(auth.uid(), 'admin') | public: has_role(auth.uid(), 'admin') |
| `licitacao_lances` | enabled | authenticated: public.tenant_in_my_group(tenant_id) | authenticated: public.tenant_in_my_group(tenant_id) | authenticated: public.tenant_in_my_group(tenant_id) | authenticated: public.tenant_in_my_group(tenant_id) |
| `licitacao_propostas` | enabled | authenticated: public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'coordinator') OR public.has_role(auth.uid(), 'buyer')<br>authenticated: public.tenant_in_my_group(tenant_id) | authenticated: public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'coordinator') OR public.has_role(auth.uid(), 'buyer')<br>authenticated: public.tenant_in_my_group(tenant_id) | authenticated: public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'coordinator') OR public.has_role(auth.uid(), 'buyer')<br>authenticated: public.tenant_in_my_group(tenant_id) | authenticated: public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'coordinator') OR public.has_role(auth.uid(), 'buyer')<br>authenticated: public.tenant_in_my_group(tenant_id) |
| `licitacoes` | enabled | authenticated: public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'coordinator')<br>authenticated: public.tenant_in_my_group(tenant_id)<br>authenticated: public.has_role(auth.uid(), 'buyer'::app_role) | authenticated: public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'coordinator')<br>authenticated: public.tenant_in_my_group(tenant_id) | authenticated: public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'coordinator')<br>authenticated: public.tenant_in_my_group(tenant_id) | authenticated: public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'coordinator')<br>authenticated: public.tenant_in_my_group(tenant_id) |
| `login_attempts` | enabled | authenticated: has_role(auth.uid(), 'admin'::app_role) | authenticated: (auth.uid() IS NOT NULL) AND (auth.email() = email) | — | — |
| `mfa_settings` | enabled | public: auth.uid() = user_id | public: auth.uid() = user_id | public: auth.uid() = user_id | public: auth.uid() = user_id |
| `mistas` | enabled | public: user_id = ( SELECT auth.uid() AS uid) OR revisor_id = auth.uid() | — | — | — |
| `negotiation_analyses` | enabled | authenticated: has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'coordinator'::app_role) OR has_role(auth.uid(), 'buyer'::app<br>authenticated: public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'coordinator') OR public.has_role(auth.uid(), 'buyer') | authenticated: has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'coordinator'::app_role) OR has_role(auth.uid(), 'buyer'::app | authenticated: has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'coordinator'::app_role) OR has_role(auth.uid(), 'buyer'::app | authenticated: has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'coordinator'::app_role) OR has_role(auth.uid(), 'buyer'::app |
| `net.http_post_enviados` | não encontrado | ? | ? | ? | ? |
| `notification_preferences` | enabled | public: auth.uid() = user_id | public: auth.uid() = user_id | public: auth.uid() = user_id | public: auth.uid() = user_id |
| `notifications` | enabled | public: auth.uid() = user_id<br>authenticated: user_id = auth.uid()<br>authenticated: public.tenant_in_my_group(tenant_id) | authenticated: auth.uid() = user_id<br>authenticated: user_id = auth.uid()<br>authenticated: public.tenant_in_my_group(tenant_id) | public: auth.uid() = user_id<br>authenticated: user_id = auth.uid()<br>authenticated: public.tenant_in_my_group(tenant_id) | authenticated: user_id = auth.uid()<br>authenticated: public.tenant_in_my_group(tenant_id) |
| `order_contracts` | enabled | authenticated: has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'coordinator'::app_role) OR has_role(auth.uid(), 'buyer'::app<br>authenticated: public.tenant_in_my_group(tenant_id) | authenticated: has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'coordinator'::app_role) OR has_role(auth.uid(), 'buyer'::app<br>authenticated: public.tenant_in_my_group(tenant_id) | authenticated: has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'coordinator'::app_role) OR has_role(auth.uid(), 'buyer'::app<br>authenticated: public.tenant_in_my_group(tenant_id) | authenticated: has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'coordinator'::app_role) OR has_role(auth.uid(), 'buyer'::app<br>authenticated: public.tenant_in_my_group(tenant_id) |
| `organizations` | enabled | public: id IN (SELECT organization_id FROM public.user_organizations WHERE user_id = auth.uid()) | — | — | — |
| `outbox` | enabled | — | — | — | — |
| `outbox_entregas` | enabled | — | — | — | — |
| `pagamentos` | enabled | authenticated: tenant_in_my_group(tenant_id) AND (has_role(auth.uid(),'admin'::app_role) OR has_role(auth.uid(),'finance'::app_role) OR has_<br>authenticated: tenant_in_my_group(tenant_id) AND (has_role(auth.uid(),'admin'::app_role) OR has_role(auth.uid(),'finance'::app_role))<br>authenticated: public.tenant_in_my_group(tenant_id)<br>authenticated: public.has_role(auth.uid(), 'buyer'::app_role) | authenticated: tenant_in_my_group(tenant_id) AND (has_role(auth.uid(),'admin'::app_role) OR has_role(auth.uid(),'finance'::app_role))<br>authenticated: public.tenant_in_my_group(tenant_id) | authenticated: tenant_in_my_group(tenant_id) AND (has_role(auth.uid(),'admin'::app_role) OR has_role(auth.uid(),'finance'::app_role))<br>authenticated: public.tenant_in_my_group(tenant_id) | authenticated: tenant_in_my_group(tenant_id) AND (has_role(auth.uid(),'admin'::app_role) OR has_role(auth.uid(),'finance'::app_role))<br>authenticated: public.tenant_in_my_group(tenant_id) |
| `password_reset_requests` | enabled | public: auth.uid() = user_id<br>public: has_role(auth.uid(), 'admin'::app_role) | public: auth.uid() = user_id | public: has_role(auth.uid(), 'admin'::app_role) | — |
| `payment_history` | enabled | authenticated: has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'finance'::app_role) OR has_role(auth.uid(), 'coordinator'::a<br>authenticated: public.tenant_in_my_group(tenant_id) | authenticated: has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'finance'::app_role) OR has_role(auth.uid(), 'coordinator'::a<br>authenticated: public.tenant_in_my_group(tenant_id) | authenticated: has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'finance'::app_role) OR has_role(auth.uid(), 'coordinator'::a<br>authenticated: public.tenant_in_my_group(tenant_id) | authenticated: has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'finance'::app_role) OR has_role(auth.uid(), 'coordinator'::a<br>authenticated: public.tenant_in_my_group(tenant_id) |
| `pedido_itens` | enabled | authenticated: has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'coordinator'::app_role) OR has_role(auth.uid(), 'buyer'::app<br>authenticated: public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'coordinator') OR public.has_role(auth.uid(), 'buyer') OR<br>authenticated: tenant_id = public.current_tenant_id()<br>authenticated: public.tenant_in_my_group(tenant_id) | authenticated: has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'coordinator'::app_role) OR has_role(auth.uid(), 'buyer'::app<br>authenticated: tenant_id = public.current_tenant_id()<br>authenticated: public.tenant_in_my_group(tenant_id) | authenticated: has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'coordinator'::app_role) OR has_role(auth.uid(), 'buyer'::app<br>authenticated: tenant_id = public.current_tenant_id()<br>authenticated: public.tenant_in_my_group(tenant_id) | authenticated: has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'coordinator'::app_role) OR has_role(auth.uid(), 'buyer'::app<br>authenticated: tenant_id = public.current_tenant_id()<br>authenticated: public.tenant_in_my_group(tenant_id) |
| `pedido_ocorrencias` | enabled | authenticated: public.tenant_in_my_group(tenant_id)<br>authenticated: public.has_role(auth.uid(), 'buyer') OR public.has_role(auth.uid(), 'coordinator') OR public.has_role(auth.uid(), 'finance')  | authenticated: public.tenant_in_my_group(tenant_id) | authenticated: public.tenant_in_my_group(tenant_id) | authenticated: public.tenant_in_my_group(tenant_id) |
| `pedidos` | enabled | authenticated: tenant_in_my_group(tenant_id) AND (has_role(auth.uid(),'admin'::app_role) OR has_role(auth.uid(),'coordinator'::app_role) OR <br>authenticated: tenant_in_my_group(tenant_id) AND (has_role(auth.uid(),'admin'::app_role) OR has_role(auth.uid(),'coordinator'::app_role) OR <br>authenticated: public.tenant_in_my_group(tenant_id)<br>authenticated: true | authenticated: tenant_in_my_group(tenant_id) AND (has_role(auth.uid(),'admin'::app_role) OR has_role(auth.uid(),'coordinator'::app_role) OR <br>authenticated: public.tenant_in_my_group(tenant_id)<br>authenticated: true | authenticated: tenant_in_my_group(tenant_id) AND (has_role(auth.uid(),'admin'::app_role) OR has_role(auth.uid(),'coordinator'::app_role) OR <br>authenticated: public.tenant_in_my_group(tenant_id) | authenticated: tenant_in_my_group(tenant_id) AND (has_role(auth.uid(),'admin'::app_role) OR has_role(auth.uid(),'coordinator'::app_role) OR <br>authenticated: public.tenant_in_my_group(tenant_id) |
| `pedidos_de_cotacao` | enabled | authenticated: public.tenant_in_my_group(tenant_id) and (public.has_role((select auth.uid()), 'admin') or public.has_role((select auth.uid() | — | — | — |
| `penalty_escalation_config` | enabled | public: auth.uid() IS NOT NULL<br>authenticated: has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'coordinator'::app_role)<br>authenticated: public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'coordinator')<br>authenticated: public.tenant_in_my_group(tenant_id) | authenticated: has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'coordinator'::app_role)<br>authenticated: public.tenant_in_my_group(tenant_id) | authenticated: has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'coordinator'::app_role)<br>authenticated: public.tenant_in_my_group(tenant_id) | authenticated: has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'coordinator'::app_role)<br>authenticated: public.tenant_in_my_group(tenant_id) |
| `permissions` | enabled | public: has_role(auth.uid(), 'admin')<br>authenticated: public.has_role(auth.uid(), 'admin'::app_role) | public: has_role(auth.uid(), 'admin') | public: has_role(auth.uid(), 'admin') | public: has_role(auth.uid(), 'admin') |
| `produto_fornecedores` | enabled | authenticated: EXISTS ( SELECT 1 FROM public.profiles p WHERE p.user_id = auth.uid() AND p.tenant_id = produto_fornecedores.tenant_id )<br>authenticated: public.tenant_in_my_group(tenant_id) AND (public.has_role(auth.uid(), 'admin'::app_role) OR public.has_role(auth.uid(), 'coor | authenticated: public.tenant_in_my_group(tenant_id) AND (public.has_role(auth.uid(), 'admin'::app_role) OR public.has_role(auth.uid(), 'coor | authenticated: public.tenant_in_my_group(tenant_id) AND (public.has_role(auth.uid(), 'admin'::app_role) OR public.has_role(auth.uid(), 'coor | authenticated: public.tenant_in_my_group(tenant_id) AND (public.has_role(auth.uid(), 'admin'::app_role) OR public.has_role(auth.uid(), 'coor |
| `produto_personalizacoes` | enabled | authenticated: auth.uid() IS NOT NULL | — | — | — |
| `produtos` | enabled | authenticated: tenant_in_my_group(tenant_id) AND (has_role(auth.uid(),'admin'::app_role) OR has_role(auth.uid(),'coordinator'::app_role))<br>authenticated: tenant_in_my_group(tenant_id) AND (has_role(auth.uid(),'admin'::app_role) OR has_role(auth.uid(),'coordinator'::app_role) OR <br>authenticated: tenant_in_my_group(tenant_id)<br>authenticated: public.tenant_in_my_group(tenant_id)<br>authenticated: true | authenticated: tenant_in_my_group(tenant_id) AND (has_role(auth.uid(),'admin'::app_role) OR has_role(auth.uid(),'coordinator'::app_role))<br>authenticated: tenant_in_my_group(tenant_id) AND (has_role(auth.uid(),'admin'::app_role) OR has_role(auth.uid(),'coordinator'::app_role) OR <br>authenticated: public.tenant_in_my_group(tenant_id) | authenticated: tenant_in_my_group(tenant_id) AND (has_role(auth.uid(),'admin'::app_role) OR has_role(auth.uid(),'coordinator'::app_role))<br>authenticated: tenant_in_my_group(tenant_id) AND (has_role(auth.uid(),'admin'::app_role) OR has_role(auth.uid(),'coordinator'::app_role) OR <br>authenticated: public.tenant_in_my_group(tenant_id) | authenticated: tenant_in_my_group(tenant_id) AND (has_role(auth.uid(),'admin'::app_role) OR has_role(auth.uid(),'coordinator'::app_role))<br>authenticated: tenant_in_my_group(tenant_id) AND (has_role(auth.uid(),'admin'::app_role) OR has_role(auth.uid(),'coordinator'::app_role) OR <br>authenticated: public.tenant_in_my_group(tenant_id) |
| `profiles` | enabled | authenticated: tenant_id = public.current_tenant_id()<br>authenticated: public.tenant_in_my_group(tenant_id)<br>authenticated: public.has_role(auth.uid(), 'admin'::app_role)<br>authenticated: public.has_role(auth.uid(), 'admin'::app_role)<br>authenticated: (auth.uid() = user_id) OR public.has_role(auth.uid(), 'admin'::app_role) | authenticated: auth.uid() = user_id<br>authenticated: public.has_role(auth.uid(), 'admin'::app_role) | authenticated: auth.uid() = user_id<br>authenticated: public.has_role(auth.uid(), 'admin'::app_role) | authenticated: public.has_role(auth.uid(), 'admin'::app_role) |
| `punchout_catalogs` | enabled | authenticated: tenant_id = public.current_tenant_id() AND ( public.has_role(auth.uid(), 'admin'::public.app_role) OR public.has_role(auth.ui | authenticated: tenant_id = public.current_tenant_id() AND ( public.has_role(auth.uid(), 'admin'::public.app_role) OR public.has_role(auth.ui | authenticated: tenant_id = public.current_tenant_id() AND ( public.has_role(auth.uid(), 'admin'::public.app_role) OR public.has_role(auth.ui | authenticated: tenant_id = public.current_tenant_id() AND ( public.has_role(auth.uid(), 'admin'::public.app_role) OR public.has_role(auth.ui |
| `punchout_sessions` | enabled | authenticated: public.tenant_in_my_group(tenant_id) | authenticated: public.tenant_in_my_group(tenant_id) | authenticated: public.tenant_in_my_group(tenant_id) | authenticated: public.tenant_in_my_group(tenant_id) |
| `push_subscriptions` | enabled | public: auth.uid() = user_id | public: auth.uid() = user_id | public: auth.uid() = user_id | public: auth.uid() = user_id |
| `qualification_history` | não encontrado | ? | ? | ? | ? |
| `qualification_requirements` | não encontrado | ? | ? | ? | ? |
| `query_telemetry` | enabled | authenticated: public.has_role(auth.uid(), 'admin') | authenticated: public.has_role(auth.uid(), 'admin')<br>authenticated: user_id = auth.uid() | authenticated: public.has_role(auth.uid(), 'admin') | authenticated: public.has_role(auth.uid(), 'admin') |
| `rate_limit_logs` | enabled | public: has_role(auth.uid(), 'admin') | public: (auth.uid() IS NOT NULL AND (user_id IS NULL OR user_id = auth.uid())) OR user_id IS NULL<br>authenticated: auth.uid() IS NOT NULL | — | — |
| `receiving_checklists` | enabled | authenticated: has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'coordinator'::app_role) OR has_role(auth.uid(), 'buyer'::app<br>authenticated: public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'coordinator') OR public.has_role(auth.uid(), 'buyer') OR<br>authenticated: public.tenant_in_my_group(tenant_id) | authenticated: has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'coordinator'::app_role) OR has_role(auth.uid(), 'buyer'::app<br>authenticated: public.tenant_in_my_group(tenant_id) | authenticated: has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'coordinator'::app_role) OR has_role(auth.uid(), 'buyer'::app<br>authenticated: public.tenant_in_my_group(tenant_id) | authenticated: has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'coordinator'::app_role) OR has_role(auth.uid(), 'buyer'::app<br>authenticated: public.tenant_in_my_group(tenant_id) |
| `regras` | enabled | public: organization_id IN (SELECT profiles.current_organization_id FROM profiles WHERE (profiles.user_id = auth.uid())) | — | — | — |
| `regras_tarefa` | enabled | authenticated: public.tarefas_meu_colaborador_id() is not null | — | — | — |
| `repurchase_suggestions` | enabled | authenticated: tenant_id = public.current_tenant_id()<br>authenticated: tenant_id = public.current_tenant_id() AND ( public.has_role(auth.uid(), 'admin'::public.app_role) OR public.has_role(auth.ui | authenticated: tenant_id = public.current_tenant_id() AND ( public.has_role(auth.uid(), 'admin'::public.app_role) OR public.has_role(auth.ui | authenticated: tenant_id = public.current_tenant_id() AND ( public.has_role(auth.uid(), 'admin'::public.app_role) OR public.has_role(auth.ui | authenticated: tenant_id = public.current_tenant_id() AND ( public.has_role(auth.uid(), 'admin'::public.app_role) OR public.has_role(auth.ui |
| `role_permissions` | enabled | public: has_role(auth.uid(), 'admin')<br>authenticated: public.has_role(auth.uid(), 'admin'::app_role) | public: has_role(auth.uid(), 'admin') | public: has_role(auth.uid(), 'admin') | public: has_role(auth.uid(), 'admin') |
| `saved_filters` | enabled | public: auth.uid() = user_id | public: auth.uid() = user_id | public: auth.uid() = user_id | public: auth.uid() = user_id |
| `savings_tracker` | enabled | authenticated: public.tenant_in_my_group(tenant_id) | authenticated: public.tenant_in_my_group(tenant_id) | authenticated: public.tenant_in_my_group(tenant_id) | authenticated: public.tenant_in_my_group(tenant_id) |
| `scim_provisioning_log` | enabled | authenticated: public.tenant_in_my_group(tenant_id) | authenticated: public.tenant_in_my_group(tenant_id) | authenticated: public.tenant_in_my_group(tenant_id) | authenticated: public.tenant_in_my_group(tenant_id) |
| `secret_rotation_schedule` | enabled | authenticated: public.has_role(auth.uid(), 'admin') | authenticated: public.has_role(auth.uid(), 'admin') | authenticated: public.has_role(auth.uid(), 'admin') | authenticated: public.has_role(auth.uid(), 'admin') |
| `security_definer_baseline` | enabled | authenticated: public.has_role(auth.uid(), 'admin') | — | — | — |
| `security_logs` | enabled | public: has_role(auth.uid(), 'admin') | public: auth.uid() IS NOT NULL AND (user_id IS NULL OR user_id = auth.uid())<br>authenticated: public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'coordinator') | — | — |
| `sessoes` | enabled | public: auth.uid() = user_id | public: auth.uid() = user_id | — | — |
| `signature_records` | enabled | public: tenant_in_my_group(tenant_id)<br>public: auth.uid() IS NOT NULL | public: tenant_in_my_group(tenant_id)<br>public: auth.uid() IS NOT NULL AND signed_by = auth.uid() | public: tenant_in_my_group(tenant_id) | public: tenant_in_my_group(tenant_id) |
| `signature_requests` | enabled | public: tenant_in_my_group(tenant_id)<br>public: auth.uid() IS NOT NULL | public: tenant_in_my_group(tenant_id)<br>public: auth.uid() IS NOT NULL AND requested_by = auth.uid() | public: tenant_in_my_group(tenant_id)<br>public: auth.uid() IS NOT NULL | public: tenant_in_my_group(tenant_id) |
| `sla_config` | não encontrado | ? | ? | ? | ? |
| `solicitacoes` | enabled | authenticated: tenant_in_my_group(tenant_id)<br>public: organization_id IN (SELECT organization_id FROM public.user_organizations WHERE user_id = (SELECT auth.uid()))<br>public: ((SELECT auth.uid()) = solicitante_id) OR has_role((SELECT auth.uid()), 'admin') OR has_role((SELECT auth.uid()), 'coordinator')<br>authenticated: tenant_in_my_group(tenant_id)<br>authenticated: true | authenticated: tenant_in_my_group(tenant_id)<br>public: (SELECT auth.uid()) = solicitante_id<br>authenticated: solicitante_id = auth.uid() | authenticated: tenant_in_my_group(tenant_id)<br>authenticated: has_role((SELECT auth.uid()), 'admin') OR has_role((SELECT auth.uid()), 'coordinator')<br>authenticated: has_role((SELECT auth.uid()), 'buyer') AND status = 'aprovada'<br>authenticated: (solicitante_id = (SELECT auth.uid())) AND status = ANY (ARRAY['pendente', 'rejeitada'])<br>authenticated: solicitante_id = auth.uid() OR public.has_role(auth.uid(),'admin'::app_role) | authenticated: tenant_in_my_group(tenant_id)<br>public: has_role((SELECT auth.uid()), 'admin') |
| `sourcing_awards` | enabled | authenticated: public.tenant_in_my_group(tenant_id) | authenticated: public.tenant_in_my_group(tenant_id) | authenticated: public.tenant_in_my_group(tenant_id) | authenticated: public.tenant_in_my_group(tenant_id) |
| `sourcing_event_criteria` | enabled | authenticated: public.tenant_in_my_group(tenant_id) | authenticated: public.tenant_in_my_group(tenant_id) | authenticated: public.tenant_in_my_group(tenant_id) | authenticated: public.tenant_in_my_group(tenant_id) |
| `sourcing_event_lots` | enabled | authenticated: public.tenant_in_my_group(tenant_id) | authenticated: public.tenant_in_my_group(tenant_id) | authenticated: public.tenant_in_my_group(tenant_id) | authenticated: public.tenant_in_my_group(tenant_id) |
| `sourcing_event_questions` | enabled | authenticated: public.tenant_in_my_group(tenant_id) | authenticated: public.tenant_in_my_group(tenant_id) | authenticated: public.tenant_in_my_group(tenant_id) | authenticated: public.tenant_in_my_group(tenant_id) |
| `sourcing_events` | enabled | authenticated: public.tenant_in_my_group(tenant_id) | authenticated: public.tenant_in_my_group(tenant_id) | authenticated: public.tenant_in_my_group(tenant_id) | authenticated: public.tenant_in_my_group(tenant_id) |
| `sourcing_invitations` | enabled | authenticated: public.tenant_in_my_group(tenant_id)<br>authenticated: public.tenant_in_my_group(tenant_id)<br>authenticated: public.tenant_in_my_group(tenant_id) AND ( public.has_role((SELECT auth.uid()), 'admin') OR public.has_role((SELECT auth.uid( | authenticated: public.tenant_in_my_group(tenant_id)<br>authenticated: public.tenant_in_my_group(tenant_id) AND ( public.has_role((SELECT auth.uid()), 'admin') OR public.has_role((SELECT auth.uid( | authenticated: public.tenant_in_my_group(tenant_id)<br>authenticated: public.tenant_in_my_group(tenant_id) AND ( public.has_role((SELECT auth.uid()), 'admin') OR public.has_role((SELECT auth.uid( | authenticated: public.tenant_in_my_group(tenant_id)<br>authenticated: public.tenant_in_my_group(tenant_id) AND ( public.has_role((SELECT auth.uid()), 'admin') OR public.has_role((SELECT auth.uid( |
| `sourcing_pipeline` | enabled | authenticated: public.tenant_in_my_group(tenant_id)<br>authenticated: tenant_in_my_group(tenant_id)<br>authenticated: tenant_in_my_group(tenant_id)<br>authenticated: tenant_in_my_group(tenant_id) AND (has_role(auth.uid(),'admin'::app_role) OR has_role(auth.uid(),'coordinator'::app_role)) | authenticated: public.tenant_in_my_group(tenant_id)<br>authenticated: tenant_in_my_group(tenant_id)<br>authenticated: tenant_in_my_group(tenant_id) AND (has_role(auth.uid(),'admin'::app_role) OR has_role(auth.uid(),'coordinator'::app_role)) | authenticated: public.tenant_in_my_group(tenant_id)<br>authenticated: tenant_in_my_group(tenant_id)<br>authenticated: tenant_in_my_group(tenant_id) AND (has_role(auth.uid(),'admin'::app_role) OR has_role(auth.uid(),'coordinator'::app_role)) | authenticated: public.tenant_in_my_group(tenant_id)<br>authenticated: tenant_in_my_group(tenant_id)<br>authenticated: tenant_in_my_group(tenant_id) AND (has_role(auth.uid(),'admin'::app_role) OR has_role(auth.uid(),'coordinator'::app_role)) |
| `sourcing_projects` | enabled | authenticated: public.tenant_in_my_group(tenant_id) | authenticated: public.tenant_in_my_group(tenant_id) | authenticated: public.tenant_in_my_group(tenant_id) | authenticated: public.tenant_in_my_group(tenant_id) |
| `sourcing_response_answers` | enabled | authenticated: tenant_in_my_group(tenant_id)<br>authenticated: tenant_in_my_group(tenant_id)<br>authenticated: tenant_in_my_group(tenant_id) AND (has_role(auth.uid(),'admin'::app_role) OR has_role(auth.uid(),'coordinator'::app_role) OR  | authenticated: tenant_in_my_group(tenant_id)<br>authenticated: tenant_in_my_group(tenant_id) AND (has_role(auth.uid(),'admin'::app_role) OR has_role(auth.uid(),'coordinator'::app_role) OR  | authenticated: tenant_in_my_group(tenant_id)<br>authenticated: tenant_in_my_group(tenant_id) AND (has_role(auth.uid(),'admin'::app_role) OR has_role(auth.uid(),'coordinator'::app_role) OR  | authenticated: tenant_in_my_group(tenant_id)<br>authenticated: tenant_in_my_group(tenant_id) AND (has_role(auth.uid(),'admin'::app_role) OR has_role(auth.uid(),'coordinator'::app_role) OR  |
| `sourcing_response_items` | enabled | authenticated: public.tenant_in_my_group(tenant_id) | authenticated: public.tenant_in_my_group(tenant_id) | authenticated: public.tenant_in_my_group(tenant_id) | authenticated: public.tenant_in_my_group(tenant_id) |
| `sourcing_responses` | enabled | authenticated: public.tenant_in_my_group(tenant_id) | authenticated: public.tenant_in_my_group(tenant_id) | authenticated: public.tenant_in_my_group(tenant_id) | authenticated: public.tenant_in_my_group(tenant_id) |
| `spend_forecasts` | enabled | public: organization_id = get_user_grupo_id() OR organization_id IN (SELECT uo.organization_id FROM user_organizations uo WHERE uo.user_id =<br>authenticated: tenant_in_my_group(tenant_id) | authenticated: tenant_in_my_group(tenant_id) | authenticated: tenant_in_my_group(tenant_id) | authenticated: tenant_in_my_group(tenant_id) |
| `spot_api_sync_log` | enabled | authenticated: has_role(auth.uid(),'admin'::app_role) OR has_role(auth.uid(),'coordinator'::app_role) OR has_role(auth.uid(),'buyer'::app_ro | — | — | — |
| `spot_customization_options` | enabled | authenticated: has_role(auth.uid(),'admin'::app_role) OR has_role(auth.uid(),'coordinator'::app_role) OR has_role(auth.uid(),'buyer'::app_ro | — | — | — |
| `spot_estoque` | enabled | authenticated: has_role(auth.uid(),'admin'::app_role) OR has_role(auth.uid(),'coordinator'::app_role) OR has_role(auth.uid(),'buyer'::app_ro | — | — | — |
| `spot_pedidos` | enabled | authenticated: has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'coordinator'::app_role) OR has_role(auth.uid(), 'buyer'::app<br>authenticated: has_role(auth.uid(), 'admin'::public.app_role) OR has_role(auth.uid(), 'coordinator'::public.app_role) OR has_role(auth.uid() | authenticated: has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'coordinator'::app_role) OR has_role(auth.uid(), 'buyer'::app | authenticated: has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'coordinator'::app_role) OR has_role(auth.uid(), 'buyer'::app | authenticated: has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'coordinator'::app_role) OR has_role(auth.uid(), 'buyer'::app |
| `spot_produtos` | enabled | authenticated: has_role(auth.uid(),'admin'::app_role) OR has_role(auth.uid(),'coordinator'::app_role) OR has_role(auth.uid(),'buyer'::app_ro | — | — | — |
| `spot_sessions` | enabled | authenticated: false | authenticated: false | authenticated: false | authenticated: false |
| `spot_skus` | enabled | authenticated: has_role(auth.uid(),'admin'::app_role) OR has_role(auth.uid(),'coordinator'::app_role) OR has_role(auth.uid(),'buyer'::app_ro | — | — | — |
| `sso_configurations` | enabled | authenticated: public.tenant_in_my_group(tenant_id) | authenticated: public.tenant_in_my_group(tenant_id) | authenticated: public.tenant_in_my_group(tenant_id) | authenticated: public.tenant_in_my_group(tenant_id) |
| `stale_alert_tolerancia` | não encontrado | ? | ? | ? | ? |
| `storage.objects` | enabled | authenticated: bucket_id = 'fiscal-documents' AND (storage.foldername(name))[1] = 'uploads' AND (storage.foldername(name))[2] = (auth.uid())<br>authenticated: bucket_id = 'fiscal-documents' AND (storage.foldername(name))[1] = 'uploads' AND (public.has_role(auth.uid(), 'admin'::public<br>anon, authenticated: bucket_id = 'product-images' and name like 'products/%'<br>authenticated: bucket_id = ANY (ARRAY['documentos','comprovantes']) AND (storage.foldername(name))[2] = (auth.uid())::text AND CASE WHEN (st<br>authenticated: (((bucket_id = 'documentos') AND (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'coordinator'))) OR ((buc | authenticated: bucket_id IN ('documentos', 'comprovantes') AND (storage.foldername(name))[2] = (auth.uid())::text AND CASE WHEN (storage.fol<br>authenticated: bucket_id = 'fiscal-documents' AND (storage.foldername(name))[1] = 'uploads' AND (storage.foldername(name))[2] = (auth.uid())<br>authenticated: bucket_id = 'product-images' AND (storage.foldername(name))[1] = 'products' AND (public.has_role(auth.uid(), 'admin'::public. | — | authenticated: bucket_id IN ('documentos', 'comprovantes') AND (storage.foldername(name))[2] = (auth.uid())::text AND CASE WHEN (storage.fol<br>authenticated: bucket_id IN ('documentos', 'comprovantes') AND public.has_role(auth.uid(), 'admin'::public.app_role) AND CASE WHEN (storage.<br>authenticated: bucket_id = 'fiscal-documents' AND (storage.foldername(name))[1] = 'uploads' AND (storage.foldername(name))[2] = (auth.uid())<br>authenticated: bucket_id = 'product-images' AND (owner = auth.uid() OR owner_id = (auth.uid())::text) |
| `stub_curlopts` | não encontrado | ? | ? | ? | ? |
| `stub_http_chamadas` | não encontrado | ? | ? | ? | ? |
| `supabase_migrations.schema_migrations` | não encontrado | ? | ? | ? | ? |
| `supplier_bonifications` | enabled | authenticated: has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'coordinator'::app_role)<br>authenticated: public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'coordinator') OR public.has_role(auth.uid(), 'finance') <br>authenticated: public.tenant_in_my_group(tenant_id) | authenticated: has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'coordinator'::app_role)<br>authenticated: public.tenant_in_my_group(tenant_id) | authenticated: has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'coordinator'::app_role)<br>authenticated: public.tenant_in_my_group(tenant_id) | authenticated: has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'coordinator'::app_role)<br>authenticated: public.tenant_in_my_group(tenant_id) |
| `supplier_documents` | não encontrado | ? | ? | ? | ? |
| `supplier_qualification_scores` | não encontrado | ? | ? | ? | ? |
| `system_alerts` | enabled | authenticated: (tenant_id IS NOT NULL AND public.tenant_in_my_group(tenant_id)) OR (tenant_id IS NULL AND public.has_role(auth.uid(), 'admin | — | — | — |
| `table_size_snapshots` | enabled | authenticated: public.has_role(auth.uid(), 'admin') | — | — | — |
| `tarefa_anexos` | enabled | authenticated: public.tarefas_pode_na_tarefa('ler', tarefa_id) | authenticated: enviado_por_id = public.tarefas_meu_colaborador_id() and public.tarefas_pode_na_tarefa('editar', tarefa_id) | — | — |
| `tarefa_carteira` | enabled | — | — | — | — |
| `tarefa_checklist` | enabled | authenticated: public.tarefas_pode_na_tarefa('ler', tarefa_id) | authenticated: public.tarefas_pode_na_tarefa('editar', tarefa_id) | authenticated: public.tarefas_pode_na_tarefa('editar', tarefa_id) | — |
| `tarefa_colunas` | enabled | authenticated: public.tarefas_pode_ver_quadro(quadro_id) | — | — | — |
| `tarefa_comentarios` | enabled | authenticated: public.tarefas_pode_na_tarefa('ler', tarefa_id) | authenticated: autor_tipo = 'pessoa' and robo_id is null and autor_id = public.tarefas_meu_colaborador_id() and public.tarefas_pode_na_taref | — | — |
| `tarefa_config` | enabled | authenticated: public.tarefas_meu_colaborador_id() is not null | — | — | — |
| `tarefa_eventos` | enabled | authenticated: public.tarefas_pode_na_tarefa('ler', tarefa_id) | — | — | — |
| `tarefa_feriados` | enabled | authenticated: removido_em is null | — | — | — |
| `tarefa_ferias` | enabled | — | — | — | — |
| `tarefa_inbox` | enabled | — | — | — | — |
| `tarefa_modelos_aviso` | enabled | authenticated: public.tarefas_meu_colaborador_id() is not null | — | — | — |
| `tarefa_motivos_cancelamento` | enabled | authenticated: case when quadro_id is null then public.tarefas_meu_colaborador_id() is not null else public.tarefas_pode_ver_quadro(quadro_i | — | — | — |
| `tarefa_papeis_vagos` | enabled | — | — | — | — |
| `tarefa_quadros` | enabled | authenticated: public.tarefas_pode_ver_quadro(id) | — | — | — |
| `tarefa_robo_execucoes` | enabled | authenticated: exists (select 1 from public.tarefa_robos r where r.id = robo_id) | — | — | — |
| `tarefa_robo_passos` | enabled | authenticated: exists (select 1 from public.tarefa_robo_execucoes e where e.id = execucao_id) | — | — | — |
| `tarefa_robo_versoes` | enabled | authenticated: exists (select 1 from public.tarefa_robos r where r.id = robo_id) | — | — | — |
| `tarefa_robos` | enabled | authenticated: quadro_id is not null and public.tarefas_pode_ver_quadro(quadro_id) | — | — | — |
| `tarefa_rodizio_posicao` | enabled | — | — | — | — |
| `tarefa_times_dp` | enabled | authenticated: public.tarefas_meu_colaborador_id() is not null | — | — | — |
| `tarefas` | enabled | authenticated: public.tarefas_pode('ler', responsavel_id, criado_por_id, time_id) | authenticated: criado_por_id = public.tarefas_meu_colaborador_id() and regra_id is null and conclusao = 'manual' and (chave_idempotencia is  | authenticated: public.tarefas_pode('editar', responsavel_id, criado_por_id, time_id) | — |
| `telemetry_logs` | enabled | public: EXISTS ( SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role::text = 'admin' ) | authenticated: auth.uid() = user_id | — | — |
| `telemetry_logs_202605` | não encontrado | ? | ? | ? | ? |
| `telemetry_logs_202606` | não encontrado | ? | ? | ? | ? |
| `telemetry_logs_202607` | não encontrado | ? | ? | ? | ? |
| `telemetry_logs_202608` | não encontrado | ? | ? | ? | ? |
| `telemetry_logs_202609` | não encontrado | ? | ? | ? | ? |
| `telemetry_logs_legacy_20260712` | não encontrado | ? | ? | ? | ? |
| `temp_file_snapshots` | enabled | authenticated: public.has_role(auth.uid(), 'admin') | — | — | — |
| `tenants` | enabled | authenticated: public.user_belongs_to_tenant(auth.uid(), id) | — | — | — |
| `travas` | enabled | public: (email = auth.email()) OR has_role(auth.uid(), 'admin'::app_role)<br>authenticated: tenant_id = (SELECT p.tenant_id FROM profiles p WHERE p.user_id = auth.uid()) | authenticated: tenant_id = (SELECT p.tenant_id FROM profiles p WHERE p.user_id = auth.uid()) | authenticated: tenant_id = (SELECT p.tenant_id FROM profiles p WHERE p.user_id = auth.uid()) | authenticated: tenant_id = (SELECT p.tenant_id FROM profiles p WHERE p.user_id = auth.uid()) |
| `unspsc_codes` | enabled | authenticated: auth.uid() IS NOT NULL | — | — | — |
| `user_filter_preferences` | enabled | public: auth.uid() = user_id | public: auth.uid() = user_id | public: auth.uid() = user_id | public: auth.uid() = user_id |
| `user_organizations` | enabled | public: user_id = auth.uid() | — | — | — |
| `user_roles` | enabled | authenticated: auth.uid() = user_id<br>authenticated: public.has_role(auth.uid(), 'admin'::app_role) | authenticated: public.has_role(auth.uid(), 'admin'::app_role) | authenticated: public.has_role(auth.uid(), 'admin'::app_role) | authenticated: public.has_role(auth.uid(), 'admin'::app_role) |
| `user_tenants` | enabled | authenticated: user_id = auth.uid() | anon, authenticated: false | — | anon, authenticated: false |
| `user_tour_preferences` | enabled | public: auth.uid() = user_id | public: auth.uid() = user_id | public: auth.uid() = user_id | public: auth.uid() = user_id |
| `vault.secrets` | não encontrado | ? | ? | ? | ? |
| `vinculo_usuario_tenant` | não encontrado | ? | ? | ? | ? |
| `wal_rate_snapshots` | enabled | authenticated: public.has_role(auth.uid(), 'admin') | — | — | — |
| `webauthn_challenges` | enabled | public: (auth.uid() IS NOT NULL AND user_id = auth.uid()) OR (auth.email() IS NOT NULL AND email = auth.email()) | public: (auth.uid() IS NOT NULL AND (user_id IS NULL OR user_id = auth.uid())) OR (auth.email() IS NOT NULL AND (email IS NULL OR email = au | — | public: (auth.uid() IS NOT NULL AND user_id = auth.uid()) OR (auth.email() IS NOT NULL AND email = auth.email()) |
| `webauthn_credentials` | enabled | public: auth.uid() = user_id | public: auth.uid() = user_id | public: auth.uid() = user_id | public: auth.uid() = user_id |
| `webhook_events` | enabled | authenticated: public.has_role(auth.uid(), 'admin') | — | — | — |
| `workflow_approvals` | enabled | authenticated: public.tenant_in_my_group(tenant_id) | authenticated: public.tenant_in_my_group(tenant_id) | authenticated: public.tenant_in_my_group(tenant_id) | authenticated: public.tenant_in_my_group(tenant_id) |
| `workflow_audit_log` | enabled | authenticated: public.tenant_in_my_group(tenant_id) | authenticated: public.tenant_in_my_group(tenant_id) | authenticated: public.tenant_in_my_group(tenant_id) | authenticated: public.tenant_in_my_group(tenant_id) |
| `workflow_dlq` | não encontrado | ? | ? | ? | ? |
| `workflow_edges` | enabled | authenticated: public.tenant_in_my_group(tenant_id) | authenticated: public.tenant_in_my_group(tenant_id) | authenticated: public.tenant_in_my_group(tenant_id) | authenticated: public.tenant_in_my_group(tenant_id) |
| `workflow_instances` | enabled | authenticated: public.tenant_in_my_group(tenant_id) | authenticated: public.tenant_in_my_group(tenant_id) | authenticated: public.tenant_in_my_group(tenant_id) | authenticated: public.tenant_in_my_group(tenant_id) |
| `workflow_logs` | enabled | authenticated: public.tenant_in_my_group(tenant_id) | authenticated: public.tenant_in_my_group(tenant_id) | authenticated: public.tenant_in_my_group(tenant_id) | authenticated: public.tenant_in_my_group(tenant_id) |
| `workflow_nodes` | enabled | authenticated: public.tenant_in_my_group(tenant_id) | authenticated: public.tenant_in_my_group(tenant_id) | authenticated: public.tenant_in_my_group(tenant_id) | authenticated: public.tenant_in_my_group(tenant_id) |
| `workflow_sod_rules` | enabled | authenticated: public.tenant_in_my_group(tenant_id) | authenticated: public.tenant_in_my_group(tenant_id) | authenticated: public.tenant_in_my_group(tenant_id) | authenticated: public.tenant_in_my_group(tenant_id) |
| `workflow_tasks` | enabled | authenticated: tenant_in_my_group(tenant_id)<br>authenticated: tenant_in_my_group(tenant_id)<br>authenticated: tenant_in_my_group(tenant_id) AND (has_role(auth.uid(),'admin'::app_role) OR has_role(auth.uid(),'coordinator'::app_role)) | authenticated: tenant_in_my_group(tenant_id)<br>authenticated: tenant_in_my_group(tenant_id) AND (has_role(auth.uid(),'admin'::app_role) OR has_role(auth.uid(),'coordinator'::app_role)) | authenticated: tenant_in_my_group(tenant_id)<br>authenticated: tenant_in_my_group(tenant_id) AND (has_role(auth.uid(),'admin'::app_role) OR has_role(auth.uid(),'coordinator'::app_role)) | authenticated: tenant_in_my_group(tenant_id)<br>authenticated: tenant_in_my_group(tenant_id) AND (has_role(auth.uid(),'admin'::app_role) OR has_role(auth.uid(),'coordinator'::app_role)) |
| `workflow_templates` | enabled | authenticated: public.tenant_in_my_group(tenant_id) | authenticated: public.tenant_in_my_group(tenant_id) | authenticated: public.tenant_in_my_group(tenant_id) | authenticated: public.tenant_in_my_group(tenant_id) |
| `workflows` | não encontrado | ? | ? | ? | ? |
| `xbz_api_cache` | enabled | — | — | — | — |
| `xbz_carrinho_log` | enabled | authenticated: public.tenant_in_my_group(tenant_id) | — | — | — |
| `xbz_cores` | enabled | authenticated: true | — | — | — |
| `xbz_credentials` | enabled | authenticated: public.tenant_in_my_group(tenant_id) AND public.has_role(auth.uid(), 'admin'::app_role) | authenticated: public.tenant_in_my_group(tenant_id) AND public.has_role(auth.uid(), 'admin'::app_role) | authenticated: public.tenant_in_my_group(tenant_id) AND public.has_role(auth.uid(), 'admin'::app_role) | authenticated: public.tenant_in_my_group(tenant_id) AND public.has_role(auth.uid(), 'admin'::app_role) |
| `xbz_pedido_status_history` | enabled | authenticated: public.tenant_in_my_group(tenant_id) | — | — | — |
| `xbz_pedidos` | enabled | authenticated: public.tenant_in_my_group(tenant_id) | — | — | — |
| `xbz_produto_fiscal` | enabled | authenticated: public.tenant_in_my_group(tenant_id) | — | — | — |
| `xbz_produtos` | enabled | authenticated: public.tenant_in_my_group(tenant_id) | — | — | — |
| `zz_prova_sem_pk_20261206` | não encontrado | ? | ? | ? | ? |

> `—` com RLS ligado = ninguém além de service_role. `sem RLS` = qualquer chave anon lê/escreve tudo. `?` = nenhuma migration do repo liga ou desliga RLS nessa tabela (ex.: tabela conhecida só pelo arquivo de tipos) — NÃO VERIFICADO; política listada numa linha `não encontrado` só vale se o RLS estiver ligado no banco real.

## Onde o RLS é IGNORADO (service_role) — 95 arquivo(s)

- `scripts/ai-context/cenarios.mjs`
- `scripts/ai-context/gerar.unit.mjs`
- `scripts/ci/check-bundle-secrets.mjs`
- `scripts/ci/check-bundle-secrets.unit.mjs`
- `scripts/ci/scripts-operacionais.unit.mjs`
- `scripts/inventario/gerar-banco.mjs`
- `scripts/migracao/reconcilia-produtos-pim.mjs`
- `scripts/regras_negocio/generate.py`
- `scripts/regras_negocio/test_generate.py`
- `scripts/rls-audit.ts`
- `scripts/supabase_snapshot/snapshot.py`
- `scripts/supabase_snapshot/test_snapshot.py`
- `src/components/security/__tests__/secretRotacaoFaixaDoBanco.test.tsx`
- `src/components/security/__tests__/secretRotation.test.ts`
- `src/hooks/__tests__/useApprovalWorkflow.escalation.test.tsx`
- `src/hooks/useApprovalWorkflow.ts`
- `src/lib/__tests__/kpisPagamentosExigePapel.test.ts`
- `src/pages/admin/DeveloperDocs.tsx`
- `src/pages/admin/__tests__/dbHealthSnapshot.test.ts`
- `src/pages/admin/cronHeartbeats.ts`
- `src/pages/admin/filaEventos.ts`
- `src/pages/admin/usuariosAdmin.ts`
- `src/services/rlsAuditService.ts`
- `src/tests/integration/supabase-db.test.ts`
- `src/tests/security/leilao-reverso-trava-no-banco.test.ts`
- `supabase/functions/_shared/idempotency.ts`
- `supabase/functions/_shared/logLevel.ts`
- `supabase/functions/_shared/logger.fuzz.test.ts`
- `supabase/functions/_shared/logger.ts`
- `supabase/functions/_shared/notifications.ts`
- `supabase/functions/_shared/promo-tarefas/bancoSupabase.ts`
- `supabase/functions/_shared/promo-tarefas/eventos.ts`
- `supabase/functions/_shared/rate_limit.ts`
- `supabase/functions/_shared/security.timing.test.ts`
- `supabase/functions/_shared/security.ts`
- `supabase/functions/_shared/telemetry.ts`
- `supabase/functions/_shared/xbz_auth.ts`
- `supabase/functions/_shared/xbz_client.ts`
- `supabase/functions/_shared/xbz_client_escrita_test.ts`
- `supabase/functions/admin-usuarios/acoes.ts`
- `supabase/functions/admin-usuarios/index.ts`
- `supabase/functions/alert-dispatcher/index.ts`
- `supabase/functions/check-approval-escalations/index.ts`
- `supabase/functions/check-cotacao-followup/index.test.ts`
- `supabase/functions/check-cotacao-followup/index.ts`
- `supabase/functions/check-expiry-alerts/index.ts`
- `supabase/functions/check-sla-alerts/index.ts`
- `supabase/functions/cotacao-followup-request/index.ts`
- `supabase/functions/dependency-health/index.ts`
- `supabase/functions/erp-sync/index.ts`
- `supabase/functions/escalate-solicitacao/index.ts`
- `supabase/functions/eventos-despachante/autorizacao.ts`
- `supabase/functions/eventos-despachante/index.ts`
- `supabase/functions/eventos-inbox/index.ts`
- `supabase/functions/external-db-bridge/index.ts`
- `supabase/functions/fiscal-orchestrator/index.ts`
- `supabase/functions/generate-contract-pdf/index.ts`
- `supabase/functions/guided-buying-ai/index.ts`
- `supabase/functions/health-dashboard/index.ts`
- `supabase/functions/maintain-partitions/index.ts`
- `supabase/functions/migrate-storage-paths/index.ts`
- `supabase/functions/portal-fornecedor-convite/acoes.ts`
- `supabase/functions/portal-fornecedor-convite/index.ts`
- `supabase/functions/process-invoice-idp/index.ts`
- `supabase/functions/process-outbox/destino.ts`
- `supabase/functions/process-outbox/destino_test.ts`
- `supabase/functions/process-outbox/index.ts`
- `supabase/functions/punchout-receive/index.ts`
- `supabase/functions/punchout-setup/index.ts`
- `supabase/functions/receive-os-sync/index.ts`
- `supabase/functions/run-audit/index.ts`
- `supabase/functions/run-audit/rls_test.ts`
- `supabase/functions/run-audit/securityDefinerDrift.ts`
- `supabase/functions/scim-v2/escopo_test.ts`
- `supabase/functions/scim-v2/index.ts`
- `supabase/functions/scim-v2/paginacao_test.ts`
- `supabase/functions/security-event/index.ts`
- `supabase/functions/send-push-notification/index.ts`
- `supabase/functions/sincronizar-cadastros-singu/index.ts`
- `supabase/functions/sincronizar-produtos-gifts/index.ts`
- `supabase/functions/spot-api/index.ts`
- `supabase/functions/spot-proxy/index.ts`
- `supabase/functions/system-simulation/index.ts`
- `supabase/functions/tarefas-api/index.ts`
- `supabase/functions/tarefas-inbox/index.ts`
- `supabase/functions/telemetry/index.ts`
- `supabase/functions/webauthn-authenticate/dono_credencial_test.ts`
- `supabase/functions/webauthn-authenticate/email_caixa_test.ts`
- `supabase/functions/webauthn-authenticate/index.ts`
- `supabase/functions/webauthn-authenticate/paginacao_test.ts`
- `supabase/functions/webauthn-register/identidade_test.ts`
- `supabase/functions/webauthn-register/index.ts`
- `supabase/functions/weekly-report/index.ts`
- `supabase/functions/weekly-summary-report/index.ts`
- `supabase/functions/workflow-engine/index.ts`

## Funções SQL `SECURITY DEFINER` (rodam com privilégio do dono, ignoram RLS)

- `_invoke_edge_function`
- `_invoke_sincronizar_produtos_gifts`
- `_invoke_sincronizar_singu`
- `_invoke_spot_sync`
- `_invoke_xbz_sync`
- `acesso_meu_time_id`
- `admin_scan_runs_sla_status`
- `alert_on_outbox_dead`
- `alert_subscribers_for`
- `alerts_mttr_by_type`
- `alerts_noisy_scanners`
- `alerts_severity_timeseries`
- `aplicar_espelho_gifts_produtos`
- `aplicar_espelho_singu_fornecedores`
- `apply_lgpd_retention`
- `aprovador_pode_decidir_etapa`
- `archive_audit_logs_older_than`
- `archive_telemetry_logs_older_than`
- `assign_numero_solicitacao`
- `assinar_documento`
- `audit_logs_encadear_hash`
- `audit_pagamento_changes`
- `audit_user_roles_changes`
- `auto_approve_low_value_solicitacao`
- `auto_block_low_score_supplier`
- `auto_calculate_delivery_penalty`
- `auto_create_pagamento_on_delivery`
- `auto_transition_solicitacao_on_cotacao_approval`
- `auto_transition_solicitacao_on_pedido_created`
- `auto_transition_solicitacao_on_workflow_approved`
- `auto_update_supplier_score_on_delivery`
- `autorizar_coleta_pedido`
- `calculate_cotacao_scores`
- `calculate_supplier_qualification_score`
- `check_budget_availability`
- `check_escalation`
- `check_login_access`
- `check_rate_limit`
- `check_secret_rotation_due`
- `check_telemetry_alerts`
- `check_workflow_sod`
- `cleanup_deadlock_snapshots`
- `cleanup_expired_challenges`
- `cleanup_expired_password_resets`
- `cleanup_health_scan_runs`
- `cleanup_old_geo_access_logs`
- `cleanup_old_integration_outbox`
- `cleanup_old_login_attempts`
- `cleanup_old_query_telemetry`
- `cleanup_old_rate_limit_logs`
- `cleanup_old_security_logs`
- `cleanup_old_spot_sync_log`
- `cleanup_old_system_alerts`
- `cleanup_old_telemetry_logs`
- `cleanup_old_temp_file_snapshots`
- `cleanup_old_wal_rate_snapshots`
- `cleanup_old_webhook_events`
- `clear_login_lockout`
- `compra_fechar`
- `compra_guardar_retrato`
- `count_legacy_storage_urls`
- `create_secret`
- `criar_funcao_trava_acl`
- `cron_watchdog`
- `current_tenant_id`
- `enforce_audit_integrity`
- `ensure_audit_logs_partition`
- `ensure_telemetry_logs_partition`
- `evento_inbox_ao_receber`
- `evento_inbox_processar`
- `eventos_cron_valido`
- `eventos_destino_ativar`
- `eventos_destino_salvar`
- `eventos_finalizar`
- `eventos_publicar`
- `eventos_receber`
- `eventos_reenfileirar`
- `eventos_reenviar_janela`
- `eventos_reprocessar_entrada`
- `eventos_republicar_sem_destino`
- `eventos_reservar_lote`
- `eventos_rota_testar`
- `eventos_segredo_destino`
- `exec_sql`
- `execute_read_query`
- `expirar_solicitacoes_assinatura`
- `fechar_ocorrencia_fornecedor`
- `fill_tenant_id_from_profile`
- `find_approval_rule`
- `forcar_papel_fornecedor`
- `fx_convert`
- `get_compras_dashboard_metrics`
- `get_compras_sla_metrics`
- `get_cost_center_performance_report`
- `get_cron_job_staleness`
- `get_dashboard_kpis`
- `get_db_health_snapshot`
- `get_effective_approver`
- `get_email_lockout_status`
- `get_failed_login_count`
- `get_fornecedores_kpis`
- `get_my_organization`
- `get_my_permissions`
- `get_pagamentos_kpis`
- `get_pedidos_kpis`
- `get_solicitacoes_compradores`
- `get_solicitacoes_kpis`
- `get_user_grupo_id`
- `get_user_role`
- `grant_tenant_access_on_insert`
- `guard_licitacao_lance`
- `guard_pedido_exige_solicitacao_aprovada`
- `guard_profile_org_change`
- `guard_solicitacao_exige_orcamento`
- `guard_workflow_status_legitimo`
- `handle_new_user`
- `handle_pedido_budget_realization`
- `has_permission`
- `has_role`
- `http_post`
- `is_account_locked`
- `is_ip_blocked`
- `is_ip_whitelisted`
- `is_supplier`
- `ler_segredos_gifts`
- `ler_segredos_singu`
- `log_audit_event`
- `log_budget_changes`
- `log_cotacao_action`
- `log_login_attempt`
- `log_security_event`
- `maintain_monthly_partitions`
- `orcamento_sincronizar`
- `pedido_ocorrencias_segura_parcela`
- `pg_activity_watchdog`
- `promo_tarefas_agenda_saude`
- `publicar_compra_emitida`
- `recalcular_solicitacao_ao_informar_valor`
- `recalculate_all_solicitacao_cotacoes`
- `recalculate_department_budgets`
- `recalculate_saldo_comprometido`
- `record_failed_login`
- `refresh_mv_dashboard_kpis`
- `registrar_ocorrencia_aberta`
- `registrar_pedido_pagamento`
- `registrar_triagem_ok`
- `resolve_alert`
- `resolve_stale_system_error_alerts`
- `run_all_health_scans`
- `saldo_do_fabricado_atualizar`
- `saldo_retido_por`
- `sanitize_audit_metadata`
- `sanitize_session_token`
- `scan_autovacuum_starvation`
- `scan_blocking_locks`
- `scan_checkpoint_health`
- `scan_dangerous_statements`
- `scan_deadlocks_and_conflicts`
- `scan_duplicate_indexes`
- `scan_fk_orfaos_listar`
- `scan_fk_without_cascade`
- `scan_fk_without_cascade_listar`
- `scan_idle_in_transaction`
- `scan_invalid_and_duplicate_indexes`
- `scan_lock_waits`
- `scan_long_running_queries`
- `scan_long_running_transactions`
- `scan_pagamento_xbz_pendente`
- `scan_partition_candidates`
- `scan_replication_lag`
- `scan_replication_slots`
- `scan_rollback_rate`
- `scan_scan_runs_sla`
- `scan_schema_hygiene`
- `scan_security_definer_drift`
- `scan_sequence_exhaustion`
- `scan_slow_query_hotspots`
- `scan_stale_alerts`
- `scan_stale_statistics`
- `scan_table_bloat`
- `scan_table_growth`
- `scan_tables_without_pk`
- `scan_temp_file_usage`
- `scan_temp_files_spill`
- `scan_toast_bloat`
- `scan_txid_wraparound`
- `scan_unindexed_fks`
- `scan_unindexed_foreign_keys`
- `scan_unused_indexes`
- `scan_wal_generation_rate`
- `scan_xid_wraparound`
- `schedule`
- `set_savings_goal`
- `simulate_scan_sla_loop`
- `situacao_da_compra`
- `solicitacao_retem_orcamento`
- `solicitar_pagamento_pedido`
- `supply_autorizar_coleta`
- `supply_tarefa_prazo_dias_uteis`
- `sync_budget_on_payment`
- `tarefas_abrir_papel_vago`
- `tarefas_api_atualizar`
- `tarefas_api_listar`
- `tarefas_aplicar_acesso`
- `tarefas_aplicar_carteira`
- `tarefas_aplicar_colaborador`
- `tarefas_aplicar_ferias`
- `tarefas_avaliar_condicao`
- `tarefas_avaliar_folha`
- `tarefas_condicao_data`
- `tarefas_conferir_checklist`
- `tarefas_conferir_coluna`
- `tarefas_conferir_fechamento`
- `tarefas_config`
- `tarefas_cronometro`
- `tarefas_disponivel`
- `tarefas_eh_dia_util`
- `tarefas_fechar_papeis_preenchidos`
- `tarefas_horas_uteis_entre`
- `tarefas_meu_colaborador_id`
- `tarefas_modelo_aviso_aprovar`
- `tarefas_modelo_aviso_ligar`
- `tarefas_modelo_aviso_salvar`
- `tarefas_ocupantes`
- `tarefas_pode`
- `tarefas_pode_aprovar_aviso`
- `tarefas_pode_configurar`
- `tarefas_pode_configurar_algum`
- `tarefas_pode_mudar_prazo`
- `tarefas_pode_na_tarefa`
- `tarefas_pode_no_anexo`
- `tarefas_pode_ver_quadro`
- `tarefas_prazo_da_regra`
- `tarefas_prazo_horas_uteis`
- `tarefas_processar_evento`
- `tarefas_publicar_ponte`
- `tarefas_registrar_evento`
- `tarefas_regra_remover`
- `tarefas_regra_salvar`
- `tarefas_resolver_responsavel`
- `tarefas_robo_acao`
- `tarefas_robo_antes_de_gravar`
- `tarefas_robo_enfileirar`
- `tarefas_robo_executar`
- `tarefas_robo_guardar_versao`
- `tarefas_robo_ligar`
- `tarefas_robo_salvar`
- `tarefas_robos_disparar`
- `tarefas_robos_disparar_comentario`
- `tarefas_robos_reprocessar`
- `tarefas_robos_rodar`
- `tarefas_rodizio_escolher`
- `tarefas_trata_tipo`
- `tarefas_varrer_atrasos`
- `tarefas_varrer_prazos`
- `tenant_in_my_group`
- `tenants_in_my_group`
- `tg_solicitacao_quantidade_compra`
- `trg_cotacao_approved_transition`
- `trg_pedido_entregue_transition`
- `trigger_update_saldo_on_pagamento`
- `trigger_update_saldo_on_pedido`
- `unschedule`
- `update_budget_on_solicitacao_change`
- `update_cost_center_budget_totals`
- `update_estoque_saldo`
- `update_licitacao_best_bid`
- `upsert_cron_heartbeat`
- `user_belongs_to_tenant`
- `validar_decisao_approval_step`
- `verifica_acl_secdef`
- `verificar_integridade_audit_logs`
- `verify_xbz_cron_key`
- `xbz_api_body`
- `xbz_api_cache_put`
- `xbz_api_enqueue`
- `xbz_api_result`
- `xbz_cron_key_get`
- `xbz_sync_watchdog`
- `xbz_watchdog_resolve_por_tenant`
- `xbz_watchdog_resolve_por_tenant_tenant`

## Edge functions públicas (sem JWT — qualquer um chama)

- `scim-v2`
- `punchout-receive`
- `webauthn-authenticate`
- `dependency-health`
- `receive-os-sync`
- `eventos-inbox`
- `eventos-despachante`
- `spot-api`
- `sincronizar-cadastros-singu`
- `sincronizar-produtos-gifts`
- `tarefas-inbox`
- `tarefas-api`
- `portal-fornecedor-convite`

## Rotas protegidas no front

| Rota | Guard | Roles | Arquivo |
|---|---|---|---|
| /acompanhamento | ProtectedRoute |  | `src/routes/AppRoutes.tsx` |
| /admin | ProtectedRoute | admin | `scripts/ci/inventario-types/rotas.unit.mjs` |
| /admin/cambio | ProtectedRoute | admin | `src/routes/AppRoutes.tsx` |
| /admin/dependency-health | ProtectedRoute | admin | `src/routes/AppRoutes.tsx` |
| /admin/docs | ProtectedRoute | admin | `src/routes/AppRoutes.tsx` |
| /admin/erp | ProtectedRoute | admin | `src/routes/AppRoutes.tsx` |
| /admin/fiscal | ProtectedRoute | admin | `src/routes/AppRoutes.tsx` |
| /admin/health | ProtectedRoute | admin | `src/routes/AppRoutes.tsx` |
| /admin/health/alerts/:id | ProtectedRoute | admin | `src/routes/AppRoutes.tsx` |
| /admin/punchout | ProtectedRoute | admin | `src/routes/AppRoutes.tsx` |
| /admin/scim-log | ProtectedRoute | admin | `src/routes/AppRoutes.tsx` |
| /admin/sourcing-pipeline | ProtectedRoute | admin | `src/routes/AppRoutes.tsx` |
| /admin/sso | ProtectedRoute | admin | `src/routes/AppRoutes.tsx` |
| /admin/storage-migration | ProtectedRoute | admin | `src/routes/AppRoutes.tsx` |
| /admin/telemetria | ProtectedRoute | admin | `src/routes/AppRoutes.tsx` |
| /admin/usuarios | ProtectedRoute | admin | `src/routes/AppRoutes.tsx` |
| /admin/workflows | ProtectedRoute | admin | `src/routes/AppRoutes.tsx` |
| /app | ProtectedRoute |  | `scripts/ai-context/gerar.unit.mjs` |
| /aprovacoes | ProtectedRoute |  | `src/routes/AppRoutes.tsx` |
| /auditoria | ProtectedRoute |  | `src/features/auth/__tests__/ProtectedRoute.test.tsx` |
| /auditoria | ProtectedRoute |  | `src/routes/AppRoutes.tsx` |
| /buyer-performance | ProtectedRoute |  | `src/routes/AppRoutes.tsx` |
| /catalogo-spot | ProtectedRoute |  | `src/routes/AppRoutes.tsx` |
| /catalogo-xbz | ProtectedRoute |  | `src/routes/AppRoutes.tsx` |
| /compliance | ProtectedRoute |  | `src/routes/AppRoutes.tsx` |
| /contratos | ProtectedRoute |  | `src/routes/AppRoutes.tsx` |
| /cotacao | ProtectedRoute |  | `src/routes/AppRoutes.tsx` |
| /cotacao/:id | ProtectedRoute |  | `src/routes/AppRoutes.tsx` |
| /cotacao/comercial | ProtectedRoute |  | `src/routes/AppRoutes.tsx` |
| /dashboard-executivo | ProtectedRoute |  | `src/routes/AppRoutes.tsx` |
| /dentro2 | ProtectedRoute | c | `scripts/ci/inventario-types/rotas.unit.mjs` |
| /devolucoes | ProtectedRoute |  | `src/routes/AppRoutes.tsx` |
| /documentos-fiscais | ProtectedRoute |  | `src/routes/AppRoutes.tsx` |
| /fornecedores | ProtectedRoute |  | `src/routes/AppRoutes.tsx` |
| /gerar-ordem | ProtectedRoute |  | `src/routes/AppRoutes.tsx` |
| /historico-compras | ProtectedRoute |  | `src/routes/AppRoutes.tsx` |
| /licitacoes | ProtectedRoute |  | `src/routes/AppRoutes.tsx` |
| /negociacao-ia | ProtectedRoute |  | `src/routes/AppRoutes.tsx` |
| /orcamentos | ProtectedRoute |  | `src/routes/AppRoutes.tsx` |
| /pagamentos | ProtectedRoute |  | `src/routes/AppRoutes.tsx` |
| /pedidos | ProtectedRoute |  | `src/routes/AppRoutes.tsx` |
| /portal-fornecedor | ProtectedRoute | supplier, admin | `src/routes/AppRoutes.tsx` |
| /qualificacao-fornecedores | ProtectedRoute |  | `src/routes/AppRoutes.tsx` |
| /recebimento | ProtectedRoute |  | `src/routes/AppRoutes.tsx` |
| /recompra-inteligente | ProtectedRoute |  | `src/routes/AppRoutes.tsx` |
| /relatorios | ProtectedRoute |  | `src/routes/AppRoutes.tsx` |
| /relatorios/negociacoes | ProtectedRoute |  | `src/routes/AppRoutes.tsx` |
| /sourcing | ProtectedRoute |  | `src/routes/AppRoutes.tsx` |
| /sourcing/:id | ProtectedRoute |  | `src/routes/AppRoutes.tsx` |
| /sourcing/:id/auction | ProtectedRoute |  | `src/routes/AppRoutes.tsx` |
| /sourcing/novo | ProtectedRoute |  | `src/routes/AppRoutes.tsx` |
| /supplier-performance | ProtectedRoute |  | `src/routes/AppRoutes.tsx` |
| /tarefas | ProtectedRoute |  | `src/routes/AppRoutes.tsx` |

Guards usados: Protected, ProtectedRoute

Middleware matcher (Next.js): nenhum

## Grants / Revokes (agrupados por role e privilégio)

| Ação | Para/De | Privilégios | Objetos |
|---|---|---|---|
| grant | PUBLIC | all | `_fx`, `_fx`, `_fx` |
| grant | PUBLIC | execute | `pg_temp`, `pg_temp` |
| grant | anon | update, delete, truncate | `budget_audit_logs`, `financial_audit_logs` |
| grant | anon | usage, select, update | `audit_logs_sequencia_seq`, `checkpoint_snapshots_id_seq`, `deadlock_snapshots_id_seq`, `temp_file_snapshots_id_seq`, `wal_rate_snapshots_id_seq`, `audit_logs_sequencia_seq`, `checkpoint_snapshots_id_seq`, `deadlock_snapshots_id_seq`, `temp_file_snapshots_id_seq`, `wal_rate_snapshots_id_seq` |
| grant | anon, authenticated | execute | `has_role`, `has_permission`, `get_user_role`, `is_ip_blocked`, `log_login_attempt` |
| grant | anon, authenticated | select, insert | `audit_logs_legacy_20260712`, `telemetry_logs_legacy_20260712` |
| grant | anon, authenticated, service_role | all | `public`, `public` |
| grant | anon, authenticated, service_role | execute | `record_failed_login`, `is_account_locked`, `log_login_attempt`, `is_account_locked`, `get_email_lockout_status`, `log_login_attempt`, `check_login_access`, `auth.uid`, `storage.foldername`, `auth.uid`, `auth.uid`, `storage.foldername`, `auth.uid`, `auth.uid` |
| grant | anon, service_role | all | `webauthn_challenges` |
| grant | authenticated | all | `user_tenants`, `signature_requests`, `signature_records`, `rate_limit_logs`, `geo_access_logs` |
| grant | authenticated | execute | `generate_sequential_number`, `find_approval_rule`, `get_effective_approver`, `is_account_locked`, `record_failed_login`, `clear_login_lockout`, `check_budget_availability`, `log_login_attempt`, `has_role`, `has_permission`, `get_user_role`, `update_estoque_saldo`, `get_pagamentos_kpis`, `get_fornecedores_kpis`, `get_compras_dashboard_metrics` … +75 |
| grant | authenticated | insert | `telemetry_logs` |
| grant | authenticated | maintain | `webauthn_challenges` |
| grant | authenticated | select | `system_alerts`, `webhook_events`, `wal_rate_snapshots`, `checkpoint_snapshots`, `deadlock_snapshots`, `v_system_health_overview`, `health_scan_runs`, `security_definer_baseline`, `mv_dashboard_kpis`, `audit_logs_legacy_20260712`, `table_size_snapshots`, `xbz_pedidos`, `xbz_pedido_status_history`, `xbz_produtos`, `xbz_produto_fiscal` … +46 |
| grant | authenticated | select, insert | `audit_logs`, `audit_logs`, `telemetry_logs`, `audit_logs`, `signature_records`, `signature_requests`, `tarefa_checklist`, `tarefa_comentarios`, `tarefa_anexos`, `tarefa_checklist`, `tarefa_comentarios`, `tarefa_anexos`, `tarefa_checklist`, `tarefa_comentarios`, `tarefa_anexos` |
| grant | authenticated | select, insert, update | `integration_outbox`, `signature_requests`, `workflow_dlq`, `sla_config`, `approval_steps` |
| grant | authenticated | select, insert, update, delete | `produto_fornecedores`, `repurchase_suggestions`, `produto_fornecedores`, `repurchase_suggestions`, `erp_connections`, `punchout_catalogs`, `aliquotas_tributarias`, `alert_subscriptions`, `secret_rotation_schedule`, `xbz_credentials`, `fornecedor_homologacao_checklist`, `fornecedor_homologacao`, `public` |
| grant | authenticated | select, insert, update, delete, references, trigger | `webauthn_challenges`, `webauthn_challenges` |
| grant | authenticated | select, update | `user_roles` |
| grant | authenticated | update | `system_alerts` |
| grant | authenticated | update, delete, truncate | `budget_audit_logs`, `financial_audit_logs`, `qualification_history` |
| grant | authenticated | usage, select | `controle_intocada_seq` |
| grant | authenticated, service_role | execute | `check_rate_limit`, `get_user_grupo_id`, `get_user_role`, `has_permission`, `has_role`, `is_ip_blocked`, `tenant_in_my_group`, `tenants_in_my_group`, `check_rate_limit`, `get_user_grupo_id`, `get_user_role`, `has_permission`, `has_role`, `is_ip_blocked`, `tenant_in_my_group` … +182 |
| grant | authenticated, service_role | select | `cron_job_staleness`, `prazo_aceite_por_fornecedor`, `pedidos_de_cotacao`, `produtos` |
| grant | ci_snapshot | execute | `_invoke_edge_function`, `_invoke_edge_function`, `_invoke_spot_sync`, `_invoke_xbz_sync`, `_invoke_sincronizar_singu`, `_invoke_sincronizar_produtos_gifts` |
| grant | postgres | select | `mv_dashboard_kpis` |
| grant | postgres | select, insert, update, delete, truncate, references, trigger | `auth.users` |
| grant | postgres, anon, authenticated, service_role | all | `storage.objects` |
| grant | service_role | all | `telemetry_logs`, `system_alerts`, `audit_logs`, `produto_fornecedores`, `repurchase_suggestions`, `audit_logs`, `produto_fornecedores`, `repurchase_suggestions`, `erp_connections`, `punchout_catalogs`, `aliquotas_tributarias`, `webhook_events`, `integration_outbox`, `wal_rate_snapshots`, `checkpoint_snapshots` … +57 |
| grant | service_role | execute | `update_estoque_saldo`, `exec_sql`, `exec_sql`, `log_security_event`, `log_audit_event`, `count_legacy_storage_urls`, `cleanup_expired_challenges`, `cleanup_old_telemetry`, `grant_tenant_access_on_insert`, `grant_tenant_access_on_insert`, `cleanup_old_security_logs`, `cleanup_old_audit_logs`, `_invoke_edge_function`, `cleanup_old_webhook_events`, `cleanup_old_integration_outbox` … +311 |
| grant | service_role | select | `v_system_health_overview`, `evento_fila_saude`, `stale_alert_tolerancia`, `evento_fila_saude`, `evento_fila_saude`, `evento_fila_motivos`, `evento_fila_saude`, `evento_fila_motivos`, `evento_fila_saude`, `evento_fila_motivos`, `evento_rota_saude`, `evento_rota_entrada`, `vw_chaves_sem_dono`, `evento_fila_saude`, `evento_fila_motivos` … +12 |
| grant | service_role | select, insert, delete | `fk_tenant_zero_movidas` |
| grant | service_role | select, insert, update | `contratos_produzidos`, `contratos_produzidos`, `contratos_produzidos`, `contratos_produzidos`, `contratos_produzidos` |
| grant | service_role | select, insert, update, delete | `cron_watchdog_seen`, `fornecedor_usuarios` |
| grant | service_role | usage | `evento_publicacao_falha_id_seq`, `evento_publicacao_falha_id_seq`, `evento_publicacao_falha_id_seq`, `evento_publicacao_falha_id_seq`, `evento_publicacao_falha_id_seq`, `acesso_auditoria_id_seq`, `evento_publicacao_falha_id_seq`, `acesso_auditoria_id_seq`, `evento_publicacao_falha_id_seq` |
| grant | service_role | usage, select | `wal_rate_snapshots_id_seq`, `checkpoint_snapshots_id_seq`, `acesso_auditoria_id_seq` |
| grant | service_role | usage, select, update | `public` |
| grant | service_role, authenticated | execute | `check_rate_limit` |
| grant | supabase_auth_admin | execute | `hook_password_verification_attempt`, `handle_new_user` |
| grant | supplier | execute | `t_recusa`, `t_envio` |
| revoke | PUBLIC | all | `update_estoque_saldo`, `exec_sql`, `count_legacy_storage_urls`, `alerts_severity_timeseries`, `alerts_mttr_by_type`, `alerts_noisy_scanners`, `resolve_alert`, `ensure_audit_logs_partition`, `archive_audit_logs_older_than`, `archive_telemetry_logs_older_than`, `simulate_scan_sla_loop`, `scan_table_growth`, `scan_unused_indexes`, `scan_duplicate_indexes`, `scan_txid_wraparound` … +32 |
| revoke | PUBLIC | execute | `check_rate_limit`, `check_rate_limit`, `get_user_grupo_id`, `get_user_role`, `grant_tenant_access_on_insert`, `has_permission`, `has_role`, `is_ip_blocked`, `tenant_in_my_group`, `tenants_in_my_group`, `cleanup_old_security_logs`, `cleanup_old_audit_logs`, `_invoke_edge_function`, `cleanup_old_webhook_events`, `cleanup_old_integration_outbox` … +41 |
| revoke | PUBLIC, anon | all | `cron_job_staleness`, `verificar_integridade_audit_logs`, `assign_numero_solicitacao`, `aprovador_pode_decidir_etapa`, `get_solicitacoes_compradores`, `assinar_documento`, `set_savings_goal`, `solicitar_pagamento_pedido`, `resolve_alert`, `get_effective_approver`, `marcar_comprovante_enviado`, `log_audit_event`, `fechar_ocorrencia_fornecedor`, `prazo_aceite_por_fornecedor`, `autorizar_coleta_pedido` … +2 |
| revoke | PUBLIC, anon | execute | `generate_sequential_number`, `normalize_email_lowercase`, `is_valid_cnpj`, `normalize_cnpj_digits`, `get_cron_job_staleness`, `get_dashboard_kpis`, `get_compras_dashboard_metrics`, `get_compras_dashboard_metrics`, `user_belongs_to_tenant`, `get_compras_dashboard_metrics`, `auto_transition_solicitacao_on_workflow_approved`, `get_cost_center_performance_report`, `get_cost_center_performance_report`, `clear_login_lockout`, `check_budget_availability` … +4 |
| revoke | PUBLIC, anon, authenticated | all | `exec_sql`, `scan_stale_statistics`, `scan_cache_hit_ratio`, `xbz_cron_key_get`, `verify_xbz_cron_key`, `_invoke_xbz_sync`, `xbz_sync_watchdog`, `exec_sql`, `xbz_cron_key_get`, `verify_xbz_cron_key`, `_invoke_edge_function`, `_invoke_xbz_sync`, `_invoke_spot_sync`, `xbz_sync_watchdog`, `cron_watchdog` … +76 |
| revoke | PUBLIC, anon, authenticated | execute | `apply_penalty_escalation`, `calc_checklist_overall_score`, `check_telemetry_alerts`, `cleanup_old_telemetry`, `mask_sensitive_data`, `cleanup_expired_challenges`, `cleanup_old_query_telemetry`, `audit_user_roles_changes`, `scan_dangerous_statements`, `pg_activity_watchdog`, `scan_unused_indexes`, `scan_table_bloat`, `scan_sequence_exhaustion`, `scan_fk_without_cascade`, `scan_duplicate_indexes` … +37 |
| revoke | PUBLIC, anon, authenticated | insert, update, delete | `fiscal_events` |
| revoke | anon | all | `exec_sql`, `audit_logs`, `produto_fornecedores`, `repurchase_suggestions`, `supplier_compliance_summary`, `v_system_health_overview`, `signature_requests`, `signature_records`, `workflow_dlq`, `get_db_health_snapshot`, `perfil_no_meu_grupo`, `audit_logs_sequencia_seq`, `checkpoint_snapshots_id_seq`, `deadlock_snapshots_id_seq`, `temp_file_snapshots_id_seq` … +9 |
| revoke | anon | all privileges | `public` |
| revoke | anon | execute | `log_security_event`, `log_audit_event`, `check_rate_limit`, `get_user_grupo_id`, `get_user_role`, `grant_tenant_access_on_insert`, `has_permission`, `has_role`, `is_ip_blocked`, `tenant_in_my_group`, `tenants_in_my_group` |
| revoke | anon | insert | `audit_logs` |
| revoke | anon | select | `supplier_compliance_summary`, `v_system_health_overview`, `mv_dashboard_kpis` |
| revoke | anon | update, delete, truncate | `budget_audit_logs`, `financial_audit_logs`, `qualification_history` |
| revoke | anon, authenticated | all | `telemetry_logs_legacy_20260712`, `mv_dashboard_kpis`, `claim_outbox_batch`, `claim_alerts_batch`, `hook_password_verification_attempt`, `fk_tenant_zero_movidas`, `evento_publicacao_falha_id_seq`, `acesso_usuario`, `tarefa_feriados`, `tarefa_motivos_cancelamento`, `evento_publicacao_falha_id_seq`, `evento_publicacao_falha_id_seq`, `evento_publicacao_falha_id_seq`, `evento_publicacao_falha_id_seq`, `vw_chaves_sem_dono` … +13 |
| revoke | anon, authenticated | delete, update, truncate, references, trigger | `audit_logs_legacy_20260712`, `telemetry_logs_legacy_20260712` |
| revoke | anon, authenticated | update, delete, truncate | `audit_logs` |
| revoke | authenticated | all | `exec_sql`, `user_tenants`, `scan_temp_files_spill` |
| revoke | authenticated | execute | `scan_fk_orfaos_listar`, `get_db_health_snapshot` |
| revoke | authenticated | update | `acesso_usuario`, `acesso_usuario`, `acesso_usuario`, `system_alerts` |
| revoke | authenticated | update, delete | `audit_logs`, `workflow_audit_log` |
| revoke | authenticated | update, delete, truncate | `budget_audit_logs`, `financial_audit_logs`, `qualification_history` |
| revoke | authenticated, anon | all | `signature_requests`, `signature_records`, `rate_limit_logs`, `geo_access_logs` |
| revoke | authenticated, anon | execute | `log_security_event`, `log_audit_event` |
| revoke | authenticated, anon | select | `mv_dashboard_kpis` |
| revoke | authenticated, anon | truncate, trigger, references, maintain | `fornecedor_homologacao`, `fornecedor_homologacao_checklist` |
| revoke | public | all | `audit_logs`, `produto_fornecedores`, `repurchase_suggestions`, `scan_fk_without_cascade_listar`, `scan_fk_without_cascade_listar`, `scan_fk_orfaos_listar`, `fk_tenant_zero_movidas`, `tarefas_pode_configurar`, `tarefas_regra_salvar`, `tarefas_regra_remover`, `tarefas_robo_salvar`, `tarefas_robo_ligar`, `tarefas_pode_configurar_algum`, `tarefas_pode_aprovar_aviso`, `tarefas_modelo_aviso_salvar` … +28 |
| revoke | public | execute | `get_pagamentos_kpis`, `get_fornecedores_kpis`, `get_compras_dashboard_metrics`, `get_pedidos_kpis`, `get_solicitacoes_kpis`, `log_security_event`, `log_audit_event` |
| revoke | public | insert | `audit_logs` |
| revoke | public, anon | all | `admin_fila_eventos_saude`, `admin_fila_eventos_travadas`, `admin_fila_eventos_reenfileirar`, `admin_outbox_reenfileirar`, `tarefas_meu_colaborador_id`, `tarefas_pode`, `tarefas_pode_mudar_prazo`, `tarefas_eh_dia_util`, `tarefas_prazo_horas_uteis`, `tarefas_horas_uteis_entre`, `tarefas_feriados_do_espelho`, `tarefas_dia_util`, `tarefas_proximo_dia_util`, `tarefas_ultimo_dia_util_ate`, `tarefas_andar_dias_uteis` … +78 |
| revoke | public, anon | execute | `get_pagamentos_kpis`, `get_fornecedores_kpis`, `get_compras_dashboard_metrics`, `get_pedidos_kpis`, `get_solicitacoes_kpis`, `update_estoque_saldo` |
| revoke | public, anon, authenticated | all | `fill_tenant_id_from_profile`, `eventos_publicar`, `eventos_reservar_lote`, `eventos_finalizar`, `eventos_receber`, `eventos_reenfileirar`, `eventos_reprocessar_entrada`, `eventos_reenviar_janela`, `evento_fila_saude`, `tarefas_publicar_ponte`, `tarefas_registrar_evento`, `tarefas_conferir_checklist`, `tarefas_conferir_fechamento`, `tarefas_conferir_coluna`, `tarefas_varrer_atrasos` … +246 |
| revoke | public, anon, authenticated | execute | `scan_rollback_rate`, `scan_connection_saturation`, `scan_cache_hit_ratio`, `scan_long_running_queries`, `scan_unindexed_fks`, `sla_minutos_do_job`, `aprovador_pode_decidir_etapa`, `scan_pagamento_xbz_pendente`, `registrar_alerta_pagamento_xbz`, `scan_fk_without_cascade`, `scan_schema_hygiene`, `scan_slow_query_hotspots`, `scan_slow_query_hotspots` |
| revoke | public, anon, authenticated, service_role | all | `saldo_do_fabricado_atualizar`, `compra_guardar_retrato`, `compra_fechar`, `compra_recalcular`, `compra_guardar_retrato`, `ocorrencia_publicar_resolvida`, `pedidos_de_cotacao`, `pedido_de_cotacao_fechar_tarefa`, `saldo_retido_tarefa`, `saldo_do_fabricado_atualizar`, `saldo_do_fabricado_atualizar` |
| revoke | public, anon, service_role | all | `responder_pedido_de_cotacao` |
| revoke | service_role | truncate | `audit_logs` |

## Riscos de acesso detectados

| Tabela | Problema | Arquivos |
|---|---|---|
| `blocked_countries` | acessada do front (1 arquivo(s)) e nenhuma migration do repo liga RLS nela — NÃO VERIFICADO, confirme no banco real | `src/components/security/BlockedCountriesPanel.tsx` |
| `comprovantes_fornecedor` | acessada do front (1 arquivo(s)) e nenhuma migration do repo liga RLS nela — NÃO VERIFICADO, confirme no banco real | `src/hooks/useComprovantesFornecedor.ts` |
| `evento_inbox_erros` | RLS ligado sem nenhuma política → só service_role acessa |  |
| `exchange_rates` | front faz INSERT mas nenhuma política RLS permite INSERT → vai falhar/retornar vazio para usuários | `src/pages/admin/CambioCotacoes.tsx` |
| `exchange_rates` | front faz UPDATE mas nenhuma política RLS permite UPDATE → vai falhar/retornar vazio para usuários | `src/pages/admin/CambioCotacoes.tsx` |
| `fornecedor_homologacao` | acessada do front (2 arquivo(s)) e nenhuma migration do repo liga RLS nela — NÃO VERIFICADO, confirme no banco real | `src/hooks/useHomologacaoFornecedor.ts`<br>`src/pages/gerar-ordem/GerarOrdem.tsx` |
| `fornecedor_homologacao_checklist` | acessada do front (1 arquivo(s)) e nenhuma migration do repo liga RLS nela — NÃO VERIFICADO, confirme no banco real | `src/hooks/useHomologacaoFornecedor.ts` |
| `fornecedor_usuarios` | RLS ligado sem nenhuma política → só service_role acessa |  |
| `geo_access_logs` | acessada do front (1 arquivo(s)) e nenhuma migration do repo liga RLS nela — NÃO VERIFICADO, confirme no banco real | `src/components/security/GeoAccessLogsPanel.tsx` |
| `integration_outbox` | acessada do front (1 arquivo(s)) e nenhuma migration do repo liga RLS nela — NÃO VERIFICADO, confirme no banco real | `src/pages/admin/FilaEventosPanel.tsx` |
| `qualification_history` | acessada do front (2 arquivo(s)) e nenhuma migration do repo liga RLS nela — NÃO VERIFICADO, confirme no banco real | `src/components/compras/QualificationHistoryTimeline.tsx`<br>`src/hooks/useFornecedores.ts` |
| `qualification_requirements` | acessada do front (1 arquivo(s)) e nenhuma migration do repo liga RLS nela — NÃO VERIFICADO, confirme no banco real | `src/hooks/useSupplierQualification.ts` |
| `sla_config` | acessada do front (1 arquivo(s)) e nenhuma migration do repo liga RLS nela — NÃO VERIFICADO, confirme no banco real | `src/hooks/useSlaConfig.ts` |
| `supplier_documents` | acessada do front (3 arquivo(s)) e nenhuma migration do repo liga RLS nela — NÃO VERIFICADO, confirme no banco real | `src/components/compras/DashboardInsights.tsx`<br>`src/hooks/useFornecedores.ts`<br>`src/hooks/useSupplierQualification.ts` |
| `supplier_qualification_scores` | acessada do front (3 arquivo(s)) e nenhuma migration do repo liga RLS nela — NÃO VERIFICADO, confirme no banco real | `src/components/compras/scorecard/supplierScorecardData.ts`<br>`src/hooks/useSupplierQualification.ts`<br>`src/pages/portal-fornecedor/portalFornecedorData.ts` |

## Multi-tenancy

- Chave de tenant: **`tenant_id`** presente em 101 tabela(s): `solicitacoes`, `cotacoes`, `fornecedores`, `profiles`, `contracts`, `contract_items`, `contract_documents`, `contract_history`, `order_contracts`, `notifications`, `categorias`, `produtos`, `pedidos`, `pedido_itens`, `pagamentos`, `active_sessions`, `contact_notes`, `approval_rules`, `approval_delegations`, `approval_workflows`, `approval_steps`, `approval_history`, `spot_pedidos`, `department_budgets`, `fiscal_documents`, `repurchase_suggestions`, `contract_penalties`, `receiving_checklists`, `penalty_escalation_config`, `supplier_bonifications`, `devolucoes`, `devolucao_itens`, `creditos_fornecedor`, `payment_history`, `licitacoes`, `licitacao_propostas`, `licitacao_lances`, `category_strategies`, `sourcing_events`, `sourcing_event_lots`, `sourcing_event_questions`, `sourcing_event_criteria`, `sourcing_invitations`, `sourcing_responses`, `sourcing_response_items`, `auction_bids`, `sourcing_awards`, `cost_centers`, `budget_transactions`, `user_tenants`, `unspsc_codes`, `sso_configurations`, `scim_provisioning_log`, `punchout_catalogs`, `punchout_sessions`, `erp_connections`, `erp_sync_log`, `fiscal_events`, `sourcing_projects`, `savings_tracker`, `workflow_templates`, `workflow_nodes`, `workflow_edges`, `workflow_instances`, `workflow_approvals`, `workflow_logs`, `workflow_sod_rules`, `workflow_audit_log`, `fornecedor_categorias`, `produto_fornecedores`, `system_alerts`, `telemetry_logs`, `audit_logs`, `xbz_credentials`, `xbz_pedidos`, `xbz_pedido_status_history`, `xbz_carrinho_log`, `signature_requests`, `signature_records`, `pedido_ocorrencias`, `fornecedor_usuarios`, `pedidos_de_cotacao`, `xbz_produtos`, `xbz_produto_fiscal`, `approval_hierarchy`, `sourcing_pipeline`, `sourcing_response_answers`, `spend_forecasts`, `workflow_tasks`, `comprovantes_fornecedor`, `integration_outbox`, `supplier_documents`, `supplier_qualification_scores`, `vinculo_usuario_tenant`, `delegacoes`, `travas`, `acesso_auditoria`, `fornecedor_homologacao`, `fornecedor_homologacao_checklist`, `sla_config`, `workflow_dlq`
- Cobertura: 44% das tabelas. Abaixo de 60% — isolamento provavelmente por usuário (auth.uid()) ou misto; não flagado por tabela.

## Soft delete (registros 'apagados' continuam na tabela — filtre!)

| Tabela | Coluna |
|---|---|
| `categorias` | `ativo` |
| `produtos` | `ativo` |
| `allowed_countries` | `is_active` |
| `approval_rules` | `ativo` |
| `approval_delegations` | `ativo` |
| `penalty_escalation_config` | `is_active` |
| `supplier_bonifications` | `is_active` |
| `cost_centers` | `is_active` |
| `sso_configurations` | `is_active` |
| `punchout_catalogs` | `is_active` |
| `erp_connections` | `is_active` |
| `workflow_templates` | `is_active` |
| `currencies` | `is_active` |
| `workflow_sod_rules` | `is_active` |
| `xbz_credentials` | `is_active` |
| `xbz_credentials` | `deleted_at` |
| `evento_destinos` | `ativo` |
| `acesso_usuario` | `ativo` |
| `tarefa_quadros` | `ativo` |
| `tarefa_colunas` | `ativo` |
| `tarefa_motivos_cancelamento` | `ativo` |
| `acesso_papeis` | `ativo` |
| `tarefa_modelos_aviso` | `ativo` |
| `tarefa_robos` | `ativo` |
| `fornecedor_usuarios` | `ativo` |
| `auth.users` | `deleted_at` |
| `cron.job` | `active` |
| `qualification_requirements` | `is_active` |
| `blocked_countries` | `is_active` |

## Auditoria (colunas de rastreio)

| Tabela | Colunas |
|---|---|
| `saved_filters` | `created_at`, `updated_at` |
| `solicitacoes` | `created_at`, `updated_at` |
| `cotacoes` | `created_at`, `updated_at` |
| `fornecedores` | `created_at`, `created_by`, `updated_at` |
| `historico_compras` | `created_at` |
| `user_roles` | `created_at` |
| `profiles` | `created_at`, `updated_at` |
| `dashboard_filter_favorites` | `created_at`, `updated_at` |
| `contracts` | `created_at`, `created_by`, `updated_at` |
| `contract_items` | `created_at` |
| `contract_documents` | `created_at` |
| `contract_history` | `created_at` |
| `order_contracts` | `created_at` |
| `push_subscriptions` | `created_at`, `updated_at` |
| `notification_preferences` | `created_at`, `updated_at` |
| `notifications` | `created_at` |
| `categorias` | `created_at`, `updated_at` |
| `produtos` | `created_at`, `created_by`, `updated_at` |
| `pedidos` | `created_at`, `updated_at` |
| `pedido_itens` | `created_at` |
| `pagamentos` | `created_at`, `created_by`, `updated_at` |
| `permissions` | `created_at` |
| `role_permissions` | `created_at`, `created_by` |
| `mfa_settings` | `created_at`, `updated_at` |
| `login_attempts` | `created_at` |
| `ip_whitelist` | `created_at`, `created_by` |
| `rate_limit_logs` | `created_at` |
| `active_sessions` | `created_at` |
| `security_logs` | `created_at` |
| `webauthn_credentials` | `created_at`, `updated_at` |
| `webauthn_challenges` | `created_at` |
| `geo_settings` | `updated_at`, `updated_by` |
| `account_lockouts` | `created_at`, `updated_at` |
| `user_tour_preferences` | `created_at`, `updated_at` |
| `contact_notes` | `created_at`, `updated_at` |
| `approval_rules` | `created_at`, `created_by`, `updated_at` |
| `approval_delegations` | `created_at`, `updated_at` |
| `approval_workflows` | `created_at`, `updated_at` |
| `approval_steps` | `created_at` |
| `approval_history` | `created_at` |
| `spot_sessions` | `created_at` |
| `spot_pedidos` | `created_at`, `updated_at` |
| `department_budgets` | `created_at`, `created_by`, `updated_at` |
| `fiscal_documents` | `created_at`, `updated_at` |
| `repurchase_suggestions` | `created_at`, `updated_at` |
| `negotiation_analyses` | `created_at`, `created_by` |
| `contract_penalties` | `created_at`, `updated_at` |
| `receiving_checklists` | `created_at`, `updated_at` |
| `penalty_escalation_config` | `created_at`, `updated_at` |
| `supplier_bonifications` | `created_at`, `updated_at` |
| `devolucoes` | `created_at`, `updated_at` |
| `devolucao_itens` | `created_at` |
| `creditos_fornecedor` | `created_at`, `created_by`, `updated_at` |
| `payment_history` | `created_at` |
| `query_telemetry` | `created_at` |
| `licitacoes` | `created_at`, `created_by`, `updated_at` |
| `licitacao_propostas` | `created_at`, `updated_at` |
| `dependency_health` | `updated_at`, `updated_by` |
| `dependency_health_history` | `created_at`, `created_by` |
| `user_filter_preferences` | `created_at`, `updated_at` |
| `organizations` | `created_at`, `updated_at` |
| `user_organizations` | `created_at` |
| `licitacao_lances` | `created_at` |
| `category_strategies` | `created_at`, `updated_at` |
| `sourcing_events` | `created_at`, `updated_at` |
| `sourcing_event_lots` | `created_at` |
| `sourcing_event_questions` | `created_at` |
| `sourcing_event_criteria` | `created_at` |
| `sourcing_responses` | `created_at`, `updated_at` |
| `sourcing_awards` | `created_at` |
| `cost_centers` | `created_at`, `updated_at` |
| `budget_audit_logs` | `created_at` |
| `financial_audit_logs` | `created_at` |
| `budget_transactions` | `created_at`, `created_by` |
| `dashboard_layouts` | `created_at`, `updated_at` |
| `tenants` | `created_at`, `updated_at` |
| `unspsc_codes` | `created_at` |
| `sso_configurations` | `created_at`, `updated_at` |
| `scim_provisioning_log` | `created_at` |
| `punchout_catalogs` | `created_at`, `updated_at` |
| `punchout_sessions` | `created_at` |
| `erp_connections` | `created_at`, `updated_at` |
| `erp_sync_log` | `created_at` |
| `fiscal_events` | `created_at`, `updated_at` |
| `sourcing_projects` | `created_at`, `updated_at` |
| `savings_tracker` | `created_at`, `updated_at` |
| `workflow_templates` | `created_at`, `updated_at` |
| `workflow_nodes` | `created_at` |
| `workflow_edges` | `created_at` |
| `workflow_instances` | `updated_at` |
| `workflow_approvals` | `created_at` |
| `workflow_logs` | `created_at` |
| `currencies` | `created_at` |
| `exchange_rates` | `created_at` |
| `workflow_sod_rules` | `created_at` |
| `workflow_audit_log` | `created_at` |
| `estoque` | `created_at`, `updated_at` |
| `estoque_movimentacoes` | `created_at` |
| `fornecedor_categorias` | `created_at` |
| `produto_fornecedores` | `created_at`, `updated_at` |
| `system_alerts` | `created_at` |
| `webhook_events` | `created_at`, `updated_at` |
| `alert_subscriptions` | `created_at`, `updated_at` |
| `security_definer_baseline` | `created_at` |
| `secret_rotation_schedule` | `created_at`, `updated_at` |
| `telemetry_logs` | `created_at` |
| `audit_logs` | `created_at`, `criado_em` |
| `cron_heartbeats` | `updated_at` |
| `xbz_credentials` | `created_at`, `created_by`, `updated_at` |
| `xbz_pedidos` | `created_at`, `updated_at` |
| `xbz_pedido_status_history` | `created_at` |
| `xbz_carrinho_log` | `created_at` |
| `spot_api_sync_log` | `created_at` |
| `xbz_api_cache` | `created_at` |
| `signature_requests` | `created_at`, `updated_at` |
| `signature_records` | `created_at` |
| `produto_personalizacoes` | `created_at`, `updated_at` |
| `evento_destinos` | `criado_em` |
| `evento_publicacao_falha` | `criado_em` |
| `acesso_usuario` | `atualizado_em` |
| `tarefa_feriados` | `atualizado_em` |
| `tarefa_quadros` | `criado_em` |
| `tarefa_motivos_cancelamento` | `criado_em` |
| `regras_tarefa` | `atualizado_em`, `criado_em` |
| `tarefas` | `created_at`, `updated_at` |
| `tarefa_comentarios` | `criado_em` |
| `tarefa_anexos` | `criado_em` |
| `tarefa_eventos` | `criado_em` |
| `acesso_papeis` | `atualizado_em` |
| `tarefa_times_dp` | `atualizado_em` |
| `tarefa_config` | `atualizado_em` |
| `tarefa_rodizio_posicao` | `atualizado_em` |
| `tarefa_carteira` | `atualizado_em` |
| `tarefa_modelos_aviso` | `criado_em` |
| `tarefa_robos` | `atualizado_em`, `criado_em` |
| `tarefa_robo_execucoes` | `criado_em` |
| `tarefa_robo_passos` | `criado_em` |
| `contratos_produzidos` | `criado_em` |
| `tarefa_ferias` | `atualizado_em` |
| `fornecedor_usuarios` | `created_at` |
| `pedidos_de_cotacao` | `criado_em` |
| `spot_produtos` | `created_at`, `updated_at` |
| `spot_skus` | `created_at`, `updated_at` |
| `spot_customization_options` | `created_at`, `updated_at` |
| `spot_estoque` | `created_at`, `updated_at` |
| `xbz_produtos` | `created_at`, `updated_at` |
| `xbz_produto_fiscal` | `created_at`, `updated_at` |
| `xbz_cores` | `created_at`, `updated_at` |
| `aliquotas_tributarias` | `created_at`, `updated_at` |
| `approval_hierarchy` | `created_at` |
| `sourcing_pipeline` | `created_at`, `updated_at` |
| `spend_forecasts` | `created_at` |
| `workflow_tasks` | `created_at` |
| `auth.users` | `created_at`, `updated_at` |
| `vault.secrets` | `created_at` |
| `comprovantes_fornecedor` | `created_at`, `updated_at` |
| `audit_log` | `created_at` |
| `integration_outbox` | `created_at`, `created_by`, `updated_at` |
| `audit_logs_ancora` | `atualizado_em` |
| `qualification_requirements` | `created_at`, `updated_at` |
| `supplier_documents` | `created_at`, `updated_at` |
| `supplier_qualification_scores` | `created_at`, `updated_at` |
| `acesso_auditoria` | `criado_em` |
| `acesso_delegacao` | `criado_em` |
| `chave_mestra_alvo` | `criado_em` |
| `chave_mestra_registro` | `criado_em` |
| `fornecedor_homologacao` | `created_at`, `updated_at` |
| `fornecedor_homologacao_checklist` | `created_at`, `updated_at` |
| `geo_access_logs` | `created_at` |
| `qualification_history` | `created_at` |
| `sla_config` | `created_at`, `updated_at` |
| `stale_alert_tolerancia` | `updated_at` |
| `workflow_dlq` | `atualizado_em`, `criado_em`, `criado_por` |

## Dados pessoais / sensíveis (LGPD — cuidado em logs, exports, prompts de IA)

| Tabela | Coluna |
|---|---|
| `fornecedores` | `cep` |
| `fornecedores` | `cnpj` |
| `fornecedores` | `email` |
| `fornecedores` | `endereco` |
| `fornecedores` | `telefone` |
| `profiles` | `email` |
| `profiles` | `phone` |
| `login_attempts` | `email` |
| `login_attempts` | `ip_address` |
| `blocked_ips` | `ip_address` |
| `ip_whitelist` | `ip_address` |
| `rate_limit_logs` | `ip_address` |
| `active_sessions` | `ip_address` |
| `security_logs` | `ip_address` |
| `webauthn_challenges` | `email` |
| `password_reset_requests` | `email` |
| `password_reset_requests` | `ip_address` |
| `account_lockouts` | `email` |
| `financial_audit_logs` | `ip_address` |
| `tenants` | `cnpj` |
| `alert_subscriptions` | `email` |
| `audit_logs` | `ip_address` |
| `xbz_credentials` | `cnpj` |
| `signature_records` | `ip_address` |
| `acesso_usuario` | `email` |
| `fornecedor_usuarios` | `email` |
| `auth.users` | `email` |
| `travas` | `email` |
| `geo_access_logs` | `ip_address` |

## Colunas de dinheiro (tipo importa: numeric ✅ / float ❌)

| Tabela | Coluna | Tipo |
|---|---|---|
| `solicitacoes` | `valor_estimado` | `numeric` |
| `solicitacoes` | `valor_aprovado` | `numeric` |
| `cotacoes` | `desconto_percentual` | `number` |
| `cotacoes` | `taxa_conversao` | `number` |
| `cotacoes` | `valor_frete` | `number` |
| `cotacoes` | `valor_total` | `number` |
| `cotacoes` | `valor_unitario` | `number` |
| `fornecedores` | `saldo_comprometido` | `number` |
| `contracts` | `total_value` | `DECIMAL(15,2)` |
| `contract_items` | `total_price` | `DECIMAL(15,2)` |
| `notification_preferences` | `price_alerts` | `BOOLEAN` |
| `produtos` | `preco_medio` | `number` |
| `produtos` | `preco_referencia` | `number` |
| `pedidos` | `desconto` | `number` |
| `pedidos` | `taxa_conversao` | `number` |
| `pedidos` | `valor_frete` | `number` |
| `pedidos` | `valor_total` | `number` |
| `pedido_itens` | `valor_unitario` | `NUMERIC(12,2)` |
| `pedido_itens` | `valor_total` | `NUMERIC(12,2)` |
| `pagamentos` | `valor` | `numeric` |
| `pagamentos` | `valor_pago` | `numeric` |
| `approval_rules` | `valor_max` | `number` |
| `approval_rules` | `valor_min` | `number` |
| `approval_delegations` | `valor_maximo` | `number` |
| `approval_workflows` | `valor` | `numeric` |
| `approval_workflows` | `total_etapas` | `number` |
| `spot_pedidos` | `valor_total` | `numeric` |
| `department_budgets` | `valor_total` | `numeric` |
| `department_budgets` | `valor_comprometido` | `numeric` |
| `department_budgets` | `valor_utilizado` | `numeric` |
| `fiscal_documents` | `valor_total` | `NUMERIC` |
| `fiscal_documents` | `valor_produtos` | `NUMERIC` |
| `fiscal_documents` | `valor_frete` | `NUMERIC` |
| `fiscal_documents` | `valor_desconto` | `NUMERIC` |
| `fiscal_documents` | `valor_impostos` | `NUMERIC` |
| `repurchase_suggestions` | `preco_estimado` | `NUMERIC` |
| `supplier_bonifications` | `total_deliveries` | `INTEGER` |
| `devolucoes` | `valor_total` | `NUMERIC` |
| `devolucao_itens` | `valor_unitario` | `NUMERIC` |
| `devolucao_itens` | `valor_total` | `NUMERIC` |
| `creditos_fornecedor` | `valor` | `NUMERIC` |
| `creditos_fornecedor` | `valor_utilizado` | `NUMERIC` |
| `creditos_fornecedor` | `saldo` | `NUMERIC` |
| `payment_history` | `valor_parcela` | `numeric` |
| `licitacoes` | `valor_estimado` | `NUMERIC` |
| `licitacoes` | `valor_vencedor` | `NUMERIC` |
| `licitacao_propostas` | `valor_proposta` | `NUMERIC` |
| `licitacao_propostas` | `desconto_percentual` | `NUMERIC` |
| `licitacao_lances` | `valor_lance` | `NUMERIC(15,2)` |
| `sourcing_event_lots` | `preco_referencia` | `numeric` |
| `sourcing_responses` | `total_preco` | `numeric(15,2)` |
| `sourcing_responses` | `total_score` | `numeric` |
| `sourcing_response_items` | `preco_unitario` | `numeric(15,2)` |
| `sourcing_response_items` | `preco_total` | `numeric(15,2)` |
| `auction_bids` | `amount` | `numeric(15,2)` |
| `sourcing_awards` | `valor_adjudicado` | `numeric(15,2)` |
| `cost_centers` | `total_budget` | `numeric` |
| `budget_transactions` | `amount` | `numeric` |
| `produto_fornecedores` | `preco_custo` | `NUMERIC(15,` |
| `health_scan_runs` | `total_scanners` | `number` |
| `table_size_snapshots` | `total_bytes` | `BIGINT` |
| `xbz_pedidos` | `valor_produtos` | `NUMERIC(14,2)` |
| `xbz_pedidos` | `valor_impostos_taxas` | `NUMERIC(14,2)` |
| `xbz_pedidos` | `valor_total` | `NUMERIC(14,2)` |
| `xbz_pedido_status_history` | `valor_anterior` | `TEXT` |
| `xbz_pedido_status_history` | `valor_novo` | `TEXT` |
| `produto_personalizacoes` | `preco_base` | `number` |
| `produto_personalizacoes` | `preco_por_cor` | `number` |
| `produto_personalizacoes` | `preco_por_posicao` | `number` |
| `produto_personalizacoes` | `preco_por_unidade` | `number` |
| `tarefa_config` | `valor` | `jsonb` |
| `spot_skus` | `price_tiers` | `JSONB` |
| `spot_customization_options` | `prices` | `JSONB` |
| `xbz_produtos` | `preco` | `NUMERIC(14,4)` |
| `xbz_produtos` | `preco_ipi` | `NUMERIC(14,4)` |
| `xbz_produto_fiscal` | `preco_venda` | `NUMERIC(14,4)` |
| `xbz_produto_fiscal` | `preco_base_calculo` | `NUMERIC(14,4)` |
| `xbz_produto_fiscal` | `valor_ipi` | `NUMERIC(14,4)` |
| `xbz_produto_fiscal` | `valor_st` | `NUMERIC(14,4)` |
| `xbz_produto_fiscal` | `valor_mva` | `NUMERIC(8,4)` |
| `comprovantes_fornecedor` | `total_parcelas` | `smallint` |
| `comprovantes_fornecedor` | `valor` | `numeric` |
| `comprovantes_fornecedor` | `valor_solicitado` | `numeric` |
| `stub_curlopts` | `valor` | `text` |
