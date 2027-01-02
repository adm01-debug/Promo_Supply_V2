# 07 · REGRAS DE NEGÓCIO

> Gerado automaticamente por AI Context Sync v1.4.0 · commit `92632fd133` · branch `main` · 2027-01-02 02:24 UTC
> Não edite à mão — regras humanas vão em `manual/`.

## A. Regras escritas por humanos (`manual/` — prioridade máxima, nunca sobrescrito)

_Nenhum arquivo em `manual/`. Copie `manual/TEMPLATE-regras-de-negocio.md` para `manual/regras.md` e preencha._

## B. Quem pode ver/alterar o quê (RLS — conforme migrations do repo; schema real: `context.json` → `schema` (derivado das migrations; snapshot do banco real ainda não gerado — NÃO VERIFICADO))

> ⚠️ **NÃO VERIFICADO:** 28 comando(s) em 8 migration(s) criam, removem ou reescrevem políticas com SQL que só existe em runtime (lê `pg_policies` ou depende de condição do banco). A lista abaixo pode trazer política já removida ou com a expressão antiga; tabelas citadas: `approval_rules`, `audit_logs`, `audit_logs_legacy_20260712`, `notifications`, `penalty_escalation_config`, `rate_limit_logs`, `receiving_checklists`, `security_logs`, `supplier_bonifications`, `supplier_qualification_scores`, `telemetry_logs_legacy_20260712`. Ex.: `EXECUTE format('DROP POLICY IF EXISTS %I ON public.audit_logs', pol.policyname);`. Arquivos: `supabase/migrations/20260317222336_b11455d7-3bed-421d-9f68-835d7ef26d66.sql`<br>`supabase/migrations/20260317225700_89f28570-4d8b-455a-8d44-8c36c454efd3.sql`<br>`supabase/migrations/20260317230002_e7619b9a-5a26-4d44-9023-1d986f965464.sql`<br>`supabase/migrations/20260619205841_08fc0043-6b1e-4ed9-9c1a-89440df3c816.sql`<br>`supabase/migrations/20260719000001_rls_using_true_cleanup.sql`<br>`supabase/migrations/20261126174500_log_orfas_grants_e_escopo.sql`<br>… +2. Confirme no banco real antes de assumir.

| Tabela | Política | Comando | Roles | Modo | USING | WITH CHECK |
|---|---|---|---|---|---|---|
| `saved_filters` | Users can view own filters | SELECT | public | permissive | `auth.uid() = user_id` |  |
| `saved_filters` | Users can insert own filters | INSERT | public | permissive |  | `auth.uid() = user_id` |
| `saved_filters` | Users can update own filters | UPDATE | public | permissive | `auth.uid() = user_id` | `auth.uid() = user_id` |
| `saved_filters` | Users can delete own filters | DELETE | public | permissive | `auth.uid() = user_id` |  |
| `user_roles` | Users can view their own roles | SELECT | authenticated | permissive | `auth.uid() = user_id` |  |
| `profiles` | Users can update their own profile | UPDATE | authenticated | permissive | `auth.uid() = user_id` |  |
| `profiles` | Users can insert their own profile | INSERT | authenticated | permissive |  | `auth.uid() = user_id` |
| `dashboard_filter_favorites` | Users can view their own filter favorites | SELECT | public | permissive | `auth.uid() = user_id` |  |
| `dashboard_filter_favorites` | Users can create their own filter favorites | INSERT | public | permissive |  | `auth.uid() = user_id` |
| `dashboard_filter_favorites` | Users can update their own filter favorites | UPDATE | public | permissive | `auth.uid() = user_id` |  |
| `dashboard_filter_favorites` | Users can delete their own filter favorites | DELETE | public | permissive | `auth.uid() = user_id` |  |
| `contracts` | Admins can delete contracts | DELETE | public | permissive | `has_role(auth.uid(), 'admin'::app_role)` |  |
| `push_subscriptions` | Users can manage their own subscriptions | ALL | public | permissive | `auth.uid() = user_id` | `auth.uid() = user_id` |
| `notification_preferences` | Users can manage their own preferences | ALL | public | permissive | `auth.uid() = user_id` | `auth.uid() = user_id` |
| `notifications` | Users can view their own notifications | SELECT | public | permissive | `auth.uid() = user_id` |  |
| `notifications` | Users can update their own notifications | UPDATE | public | permissive | `auth.uid() = user_id` |  |
| `categorias` | Admins can manage categories | ALL | public | permissive | `has_role(auth.uid(), 'admin'::app_role)` |  |
| `permissions` | Admins can manage permissions | ALL | public | permissive | `has_role(auth.uid(), 'admin')` |  |
| `role_permissions` | Admins can manage role permissions | ALL | public | permissive | `has_role(auth.uid(), 'admin')` |  |
| `mfa_settings` | Users can manage their own MFA settings | ALL | public | permissive | `auth.uid() = user_id` |  |
| `blocked_ips` | Admins can manage blocked IPs | ALL | public | permissive | `has_role(auth.uid(), 'admin')` |  |
| `ip_whitelist` | Admins can manage IP whitelist | ALL | public | permissive | `has_role(auth.uid(), 'admin')` |  |
| `rate_limit_logs` | Admins can view rate limit logs | SELECT | public | permissive | `has_role(auth.uid(), 'admin')` |  |
| `active_sessions` | Users can view their own sessions | SELECT | public | permissive | `auth.uid() = user_id` |  |
| `active_sessions` | Users can delete their own sessions | DELETE | public | permissive | `auth.uid() = user_id` |  |
| `active_sessions` | Admins can view all sessions | SELECT | public | permissive | `has_role(auth.uid(), 'admin')` |  |
| `active_sessions` | Admins can delete any session | DELETE | public | permissive | `has_role(auth.uid(), 'admin')` |  |
| `security_logs` | Admins can view security logs | SELECT | public | permissive | `has_role(auth.uid(), 'admin')` |  |
| `webauthn_credentials` | Users can view their own credentials | SELECT | public | permissive | `auth.uid() = user_id` |  |
| `webauthn_credentials` | Users can create their own credentials | INSERT | public | permissive |  | `auth.uid() = user_id` |
| `webauthn_credentials` | Users can update their own credentials | UPDATE | public | permissive | `auth.uid() = user_id` |  |
| `webauthn_credentials` | Users can delete their own credentials | DELETE | public | permissive | `auth.uid() = user_id` |  |
| `allowed_countries` | Admins can manage allowed countries | ALL | public | permissive | `has_role(auth.uid(), 'admin'::app_role)` |  |
| `geo_settings` | Admins can manage geo settings | ALL | public | permissive | `has_role(auth.uid(), 'admin'::app_role)` |  |
| `geo_settings` | Authenticated users can view geo settings | SELECT | public | permissive | `auth.uid() IS NOT NULL` |  |
| `password_reset_requests` | Users can view their own reset requests | SELECT | public | permissive | `auth.uid() = user_id` |  |
| `password_reset_requests` | Users can create their own reset requests | INSERT | public | permissive |  | `auth.uid() = user_id` |
| `password_reset_requests` | Admins can view all reset requests | SELECT | public | permissive | `has_role(auth.uid(), 'admin'::app_role)` |  |
| `user_tour_preferences` | Users can view their own tour preferences | SELECT | public | permissive | `auth.uid() = user_id` |  |
| `user_tour_preferences` | Users can insert their own tour preferences | INSERT | public | permissive |  | `auth.uid() = user_id` |
| `user_tour_preferences` | Users can update their own tour preferences | UPDATE | public | permissive | `auth.uid() = user_id` |  |
| `user_tour_preferences` | Users can delete their own tour preferences | DELETE | public | permissive | `auth.uid() = user_id` |  |
| `active_sessions` | Users can create their own sessions | INSERT | public | permissive |  | `auth.uid() = user_id` |
| `active_sessions` | Users can update their own sessions | UPDATE | public | permissive | `auth.uid() = user_id` |  |
| `rate_limit_logs` | Authenticated can insert rate limit logs | INSERT | public | permissive |  | `(auth.uid() IS NOT NULL AND (user_id IS NULL OR user_id = auth.uid())) OR user_id IS NULL` |
| `security_logs` | Authenticated can insert security logs | INSERT | public | permissive |  | `auth.uid() IS NOT NULL AND (user_id IS NULL OR user_id = auth.uid())` |
| `account_lockouts` | Admins can manage lockouts | ALL | public | permissive | `has_role(auth.uid(), 'admin'::app_role)` |  |
| `password_reset_requests` | Admins can update any reset request | UPDATE | public | permissive | `has_role(auth.uid(), 'admin'::app_role)` |  |
| `contact_notes` | Authenticated users can create contact notes | INSERT | public | permissive |  | `auth.uid() IS NOT NULL AND auth.uid() = author_id` |
| `contact_notes` | Users can update their own notes | UPDATE | public | permissive | `auth.uid() = author_id` |  |
| `contact_notes` | Users can delete their own notes or admins | DELETE | public | permissive | `auth.uid() = author_id OR has_role(auth.uid(), 'admin'::app_role)` |  |
| `approval_rules` | Authenticated users can view active approval rules | SELECT | public | permissive | `auth.uid() IS NOT NULL` |  |
| `approval_rules` | Admins can manage approval rules | ALL | public | permissive | `has_role(auth.uid(), 'admin'::app_role)` |  |
| `approval_delegations` | Users can view delegations they are part of | SELECT | public | permissive | `auth.uid() = delegante_id OR auth.uid() = delegado_id OR has_role(auth.uid(), 'admin'::app_role)` |  |
| `approval_delegations` | Users can create delegations from themselves | INSERT | public | permissive |  | `auth.uid() = delegante_id OR has_role(auth.uid(), 'admin'::app_role)` |
| `approval_delegations` | Users can update their own delegations | UPDATE | public | permissive | `auth.uid() = delegante_id OR has_role(auth.uid(), 'admin'::app_role)` |  |
| `approval_delegations` | Users can delete their own delegations | DELETE | public | permissive | `auth.uid() = delegante_id OR has_role(auth.uid(), 'admin'::app_role)` |  |
| `notifications` | Users can create own notifications | INSERT | authenticated | permissive |  | `auth.uid() = user_id` |
| `blocked_ips` | Admins can view blocked IPs | SELECT | authenticated | permissive | `has_role(auth.uid(), 'admin'::app_role)` |  |
| `ip_whitelist` | Admins can view IP whitelist | SELECT | authenticated | permissive | `has_role(auth.uid(), 'admin'::app_role)` |  |
| `account_lockouts` | Users can check own lockout status | SELECT | authenticated | permissive | `(email = auth.email()) OR has_role(auth.uid(), 'admin'::app_role)` |  |
| `login_attempts` | Authenticated can insert login attempts | INSERT | authenticated | permissive |  | `(auth.uid() IS NOT NULL) AND (auth.email() = email)` |
| `login_attempts` | Admins can view login attempts | SELECT | authenticated | permissive | `has_role(auth.uid(), 'admin'::app_role)` |  |
| `approval_steps` | Admins and coordinators can create steps | INSERT | authenticated | permissive |  | `has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'coordinator'::app_role)` |
| `contract_documents` | Admin coordinator finance can manage contract documents | ALL | authenticated | permissive | `has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'coordinator'::app_role) OR has_role(auth.uid(), 'finance'::app_role)` | `has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'coordinator'::app_role) OR has_role(auth.uid(), 'finance'::app_role)` |
| `contract_items` | Admin coordinator finance can manage contract items | ALL | authenticated | permissive | `has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'coordinator'::app_role) OR has_role(auth.uid(), 'finance'::app_role)` | `has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'coordinator'::app_role) OR has_role(auth.uid(), 'finance'::app_role)` |
| `order_contracts` | Buyers coordinators admins can manage order contracts | ALL | authenticated | permissive | `has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'coordinator'::app_role) OR has_role(auth.uid(), 'buyer'::app_role)` | `has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'coordinator'::app_role) OR has_role(auth.uid(), 'buyer'::app_role)` |
| `pedido_itens` | Buyers coordinators admins can manage order items | ALL | authenticated | permissive | `has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'coordinator'::app_role) OR has_role(auth.uid(), 'buyer'::app_role)` | `has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'coordinator'::app_role) OR has_role(auth.uid(), 'buyer'::app_role)` |
| `contract_history` | Users can create own contract history entries | INSERT | authenticated | permissive |  | `(auth.uid() IS NOT NULL) AND (performed_by IS NULL OR performed_by = auth.uid())` |
| `approval_steps` | Users can view assigned steps or admin | SELECT | authenticated | permissive | `auth.uid() = aprovador_id OR auth.uid() = aprovador_efetivo_id OR has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'coordinator'::app_role)` |  |
| `spot_pedidos` | Buyers coordinators admins can manage spot orders | ALL | authenticated | permissive | `has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'coordinator'::app_role) OR has_role(auth.uid(), 'buyer'::app_role)` | `has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'coordinator'::app_role) OR has_role(auth.uid(), 'buyer'::app_role)` |
| `spot_pedidos` | Allowed roles can view spot orders | SELECT | authenticated | permissive | `has_role(auth.uid(), 'admin'::public.app_role) OR has_role(auth.uid(), 'coordinator'::public.app_role) OR has_role(auth.uid(), 'buyer'::public.app_role)` |  |
| `spot_sessions` | No client access to spot sessions | ALL | authenticated | permissive | `false` | `false` |
| `department_budgets` | Admin and coordinator can manage budgets | ALL | authenticated | permissive | `has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'coordinator'::app_role)` | `has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'coordinator'::app_role)` |
| `department_budgets` | Finance can manage budgets | ALL | authenticated | permissive | `has_role(auth.uid(), 'finance'::app_role)` | `has_role(auth.uid(), 'finance'::app_role)` |
| `fiscal_documents` | Buyers coordinators admins can manage fiscal documents | ALL | authenticated | permissive | `has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'coordinator'::app_role) OR has_role(auth.uid(), 'buyer'::app_role) OR has_role(auth.uid(), 'finance'::app_role)` | `has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'coordinator'::app_role) OR has_role(auth.uid(), 'buyer'::app_role) OR has_role(auth.uid(), 'finance'::app_role)` |
| `negotiation_analyses` | Buyers coordinators admins can manage negotiation analyses | ALL | authenticated | permissive | `has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'coordinator'::app_role) OR has_role(auth.uid(), 'buyer'::app_role)` | `has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'coordinator'::app_role) OR has_role(auth.uid(), 'buyer'::app_role)` |
| `contract_penalties` | Admin coordinator finance can manage contract penalties | ALL | authenticated | permissive | `has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'coordinator'::app_role) OR has_role(auth.uid(), 'finance'::app_role)` | `has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'coordinator'::app_role) OR has_role(auth.uid(), 'finance'::app_role)` |
| `receiving_checklists` | Buyers coordinators admins can manage checklists | ALL | authenticated | permissive | `has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'coordinator'::app_role) OR has_role(auth.uid(), 'buyer'::app_role)` | `has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'coordinator'::app_role) OR has_role(auth.uid(), 'buyer'::app_role)` |
| `penalty_escalation_config` | Authenticated users can view escalation config | SELECT | public | permissive | `auth.uid() IS NOT NULL` |  |
| `penalty_escalation_config` | Admins coordinators can manage escalation config | ALL | authenticated | permissive | `has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'coordinator'::app_role)` | `has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'coordinator'::app_role)` |
| `supplier_bonifications` | Admins coordinators can manage bonifications | ALL | authenticated | permissive | `has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'coordinator'::app_role)` | `has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'coordinator'::app_role)` |
| `fiscal_documents` | Role-restricted fiscal document access | SELECT | authenticated | permissive | `public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'coordinator') OR public.has_role(auth.uid(), 'buyer') OR public.has_role(auth.uid(), 'finance')` |  |
| `department_budgets` | Role-restricted budget access | SELECT | authenticated | permissive | `public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'coordinator') OR public.has_role(auth.uid(), 'finance')` |  |
| `contract_history` | Role-restricted contract history access | SELECT | authenticated | permissive | `public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'coordinator') OR public.has_role(auth.uid(), 'finance')` |  |
| `pedido_itens` | Role-restricted order items access | SELECT | authenticated | permissive | `public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'coordinator') OR public.has_role(auth.uid(), 'buyer') OR public.has_role(auth.uid(), 'finance')` |  |
| `negotiation_analyses` | Role-restricted negotiation analysis access | SELECT | authenticated | permissive | `public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'coordinator') OR public.has_role(auth.uid(), 'buyer')` |  |
| `contact_notes` | Author and privileged roles can view contact notes | SELECT | authenticated | permissive | `auth.uid() = author_id OR public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'coordinator')` |  |
| `security_logs` | Only admins can insert security logs | INSERT | authenticated | permissive |  | `public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'coordinator')` |
| `approval_history` | Restricted approval history insert | INSERT | authenticated | permissive |  | `auth.uid() = usuario_id OR public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'coordinator')` |
| `approval_history` | Role-restricted approval history select | SELECT | authenticated | permissive | `auth.uid() = usuario_id OR public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'coordinator')` |  |
| `contract_items` | Role-restricted contract items select | SELECT | authenticated | permissive | `public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'coordinator') OR public.has_role(auth.uid(), 'finance')` |  |
| `contract_penalties` | Role-restricted contract penalties select | SELECT | authenticated | permissive | `public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'coordinator') OR public.has_role(auth.uid(), 'finance')` |  |
| `contract_documents` | Role-restricted contract documents select | SELECT | authenticated | permissive | `public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'coordinator') OR public.has_role(auth.uid(), 'finance')` |  |
| `approval_rules` | Role-restricted approval rules select | SELECT | authenticated | permissive | `public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'coordinator')` |  |
| `receiving_checklists` | Role-restricted checklists select | SELECT | authenticated | permissive | `public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'coordinator') OR public.has_role(auth.uid(), 'buyer') OR public.has_role(auth.uid(), 'finance')` |  |
| `supplier_bonifications` | Role-restricted bonifications select | SELECT | authenticated | permissive | `public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'coordinator') OR public.has_role(auth.uid(), 'finance') OR public.has_role(auth.uid(), 'buyer')` |  |
| `penalty_escalation_config` | Role-restricted escalation config select | SELECT | authenticated | permissive | `public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'coordinator')` |  |
| `devolucoes` | Buyers coordinators admins can manage returns | ALL | authenticated | permissive | `has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'coordinator'::app_role) OR has_role(auth.uid(), 'buyer'::app_role)` | `has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'coordinator'::app_role) OR has_role(auth.uid(), 'buyer'::app_role)` |
| `devolucoes` | Finance can view returns | SELECT | authenticated | permissive | `has_role(auth.uid(), 'finance'::app_role)` |  |
| `devolucao_itens` | Buyers coordinators admins can manage return items | ALL | authenticated | permissive | `has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'coordinator'::app_role) OR has_role(auth.uid(), 'buyer'::app_role)` | `has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'coordinator'::app_role) OR has_role(auth.uid(), 'buyer'::app_role)` |
| `devolucao_itens` | Finance can view return items | SELECT | authenticated | permissive | `has_role(auth.uid(), 'finance'::app_role)` |  |
| `creditos_fornecedor` | Authorized roles can manage credits | ALL | authenticated | permissive | `has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'coordinator'::app_role) OR has_role(auth.uid(), 'finance'::app_role) OR has_role(auth.uid(), 'buyer'::app_role)` | `has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'coordinator'::app_role) OR has_role(auth.uid(), 'finance'::app_role) OR has_role(auth.uid(), 'buyer'::app_role)` |
| `payment_history` | Finance admin can manage payment history | ALL | authenticated | permissive | `has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'finance'::app_role) OR has_role(auth.uid(), 'coordinator'::app_role) OR has_role(auth.uid(), 'buyer'::app_role)` | `has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'finance'::app_role) OR has_role(auth.uid(), 'coordinator'::app_role) OR has_role(auth.uid(), 'buyer'::app_role)` |
| `query_telemetry` | Admins can manage telemetry | ALL | authenticated | permissive | `public.has_role(auth.uid(), 'admin')` | `public.has_role(auth.uid(), 'admin')` |
| `licitacoes` | Admins and coordinators can manage licitacoes | ALL | authenticated | permissive | `public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'coordinator')` | `public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'coordinator')` |
| `licitacao_propostas` | Admins coordinators buyers can manage propostas | ALL | authenticated | permissive | `public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'coordinator') OR public.has_role(auth.uid(), 'buyer')` | `public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'coordinator') OR public.has_role(auth.uid(), 'buyer')` |
| `query_telemetry` | Authenticated users can insert own telemetry | INSERT | authenticated | permissive |  | `user_id = auth.uid()` |
| `dependency_health` | dependency_health_write_admin | ALL | authenticated | permissive | `public.has_role(auth.uid(), 'admin')` | `public.has_role(auth.uid(), 'admin')` |
| `dependency_health_history` | dependency_health_history_insert_admin | INSERT | authenticated | permissive |  | `has_role(auth.uid(), 'admin'::app_role)` |
| `user_filter_preferences` | ufp_own_select | SELECT | public | permissive | `auth.uid() = user_id` |  |
| `user_filter_preferences` | ufp_own_insert | INSERT | public | permissive |  | `auth.uid() = user_id` |
| `user_filter_preferences` | ufp_own_update | UPDATE | public | permissive | `auth.uid() = user_id` | `auth.uid() = user_id` |
| `user_filter_preferences` | ufp_own_delete | DELETE | public | permissive | `auth.uid() = user_id` |  |
| `user_organizations` | Users can see their own memberships | SELECT | public | permissive | `user_id = auth.uid()` |  |
| `category_strategies` | Tenant isolation for category_strategies | SELECT | public | permissive | `organization_id IN (SELECT organization_id FROM public.user_organizations WHERE user_id = auth.uid())` |  |
| `financial_audit_logs` | Admins can view all audit logs | SELECT | public | permissive | `EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role::text IN ('admin', 'coordinator'))` |  |
| `dashboard_layouts` | Users can view their own dashboard layouts | SELECT | public | permissive | `auth.uid() = user_id` |  |
| `dashboard_layouts` | Users can insert their own dashboard layouts | INSERT | public | permissive |  | `auth.uid() = user_id` |
| `dashboard_layouts` | Users can update their own dashboard layouts | UPDATE | public | permissive | `auth.uid() = user_id` |  |
| `approval_rules` | Users can view their organization rules | SELECT | public | permissive | `organization_id IN (SELECT current_organization_id FROM public.profiles WHERE user_id = auth.uid())` |  |
| `approval_delegations` | Users can view their organization delegations | SELECT | public | permissive | `organization_id IN (SELECT current_organization_id FROM public.profiles WHERE user_id = auth.uid())` |  |
| `categorias` | Users can view their organization categories | SELECT | public | permissive | `organization_id IN (SELECT current_organization_id FROM public.profiles WHERE user_id = auth.uid())` |  |
| `department_budgets` | Users can view their organization budgets | SELECT | public | permissive | `organization_id IN (SELECT current_organization_id FROM public.profiles WHERE user_id = auth.uid())` |  |
| `tenants` | tenants visible to members | SELECT | authenticated | permissive | `public.user_belongs_to_tenant(auth.uid(), id)` |  |
| `user_tenants` | user_tenants own rows | SELECT | authenticated | permissive | `user_id = auth.uid()` |  |
| `cost_centers` | Apenas administradores podem inserir centros de custo | INSERT | authenticated | permissive |  | `has_role(auth.uid(), 'admin'::app_role)` |
| `fornecedor_categorias` | tenant_isolation | ALL | authenticated | permissive | `tenant_id = public.current_tenant_id()` | `tenant_id = public.current_tenant_id()` |
| `currencies` | Authenticated can read currencies | SELECT | authenticated | permissive | `true` |  |
| `exchange_rates` | Authenticated can read exchange_rates | SELECT | authenticated | permissive | `true` |  |
| `profiles` | Users can view profiles in their tenant | SELECT | authenticated | permissive | `tenant_id = public.current_tenant_id()` |  |
| `currencies` | currencies_authenticated_read | SELECT | authenticated | permissive | `true` |  |
| `budget_audit_logs` | admin_view_budget_audit_logs | SELECT | authenticated | permissive | `public.has_role(auth.uid(), 'admin')` |  |
| `dependency_health` | authenticated_read_dependency_health | SELECT | authenticated | permissive | `auth.uid() IS NOT NULL` |  |
| `dependency_health_history` | authenticated_read_dependency_health_history | SELECT | authenticated | permissive | `auth.uid() IS NOT NULL` |  |
| `unspsc_codes` | unspsc_codes_authenticated_read | SELECT | authenticated | permissive | `auth.uid() IS NOT NULL` |  |
| `estoque` | Estoque: ver da própria organização | SELECT | authenticated | permissive | `organization_id = (SELECT current_organization_id FROM public.profiles WHERE user_id = auth.uid())` |  |
| `estoque_movimentacoes` | Movimentações: ver da própria organização | SELECT | authenticated | permissive | `organization_id = (SELECT current_organization_id FROM public.profiles WHERE user_id = auth.uid())` |  |
| `produto_fornecedores` | Users can view product suppliers within tenant | SELECT | authenticated | permissive | `EXISTS ( SELECT 1 FROM public.profiles p WHERE p.user_id = auth.uid() AND p.tenant_id = produto_fornecedores.tenant_id )` |  |
| `repurchase_suggestions` | Users can view repurchase suggestions within tenant | SELECT | authenticated | permissive | `tenant_id = public.current_tenant_id()` |  |
| `repurchase_suggestions` | Buyers coordinators admins can manage repurchase suggestions within tenant | ALL | authenticated | permissive | `tenant_id = public.current_tenant_id() AND ( public.has_role(auth.uid(), 'admin'::public.app_role) OR public.has_role(auth.uid(), 'coordinator'::public.app_role) OR public.has_role(auth.uid(), 'buyer'::public.app_role) )` | `tenant_id = public.current_tenant_id() AND ( public.has_role(auth.uid(), 'admin'::public.app_role) OR public.has_role(auth.uid(), 'coordinator'::public.app_role) OR public.has_role(auth.uid(), 'buyer'::public.app_role) )` |
| `erp_connections` | Admins and coordinators manage ERP connections within tenant | ALL | authenticated | permissive | `tenant_id = public.current_tenant_id() AND ( public.has_role(auth.uid(), 'admin'::public.app_role) OR public.has_role(auth.uid(), 'coordinator'::public.app_role) )` | `tenant_id = public.current_tenant_id() AND ( public.has_role(auth.uid(), 'admin'::public.app_role) OR public.has_role(auth.uid(), 'coordinator'::public.app_role) )` |
| `punchout_catalogs` | Admins and coordinators manage PunchOut catalogs within tenant | ALL | authenticated | permissive | `tenant_id = public.current_tenant_id() AND ( public.has_role(auth.uid(), 'admin'::public.app_role) OR public.has_role(auth.uid(), 'coordinator'::public.app_role) )` | `tenant_id = public.current_tenant_id() AND ( public.has_role(auth.uid(), 'admin'::public.app_role) OR public.has_role(auth.uid(), 'coordinator'::public.app_role) )` |
| `webhook_events` | Admins can view webhook events | SELECT | authenticated | permissive | `public.has_role(auth.uid(), 'admin')` |  |
| `wal_rate_snapshots` | wal_snapshots_admin_read | SELECT | authenticated | permissive | `public.has_role(auth.uid(), 'admin')` |  |
| `checkpoint_snapshots` | ckpt_snapshots_admin_read | SELECT | authenticated | permissive | `public.has_role(auth.uid(), 'admin')` |  |
| `temp_file_snapshots` | admin_read_temp_file_snapshots | SELECT | authenticated | permissive | `public.has_role(auth.uid(), 'admin')` |  |
| `deadlock_snapshots` | Admins can view deadlock snapshots | SELECT | authenticated | permissive | `public.has_role(auth.uid(), 'admin')` |  |
| `health_scan_runs` | Admins can read health_scan_runs | SELECT | authenticated | permissive | `public.has_role(auth.uid(), 'admin')` |  |
| `alert_subscriptions` | Admins manage own alert subscriptions | ALL | authenticated | permissive | `auth.uid() = user_id AND public.has_role(auth.uid(), 'admin')` | `auth.uid() = user_id AND public.has_role(auth.uid(), 'admin')` |
| `security_definer_baseline` | Admins can view baseline | SELECT | authenticated | permissive | `public.has_role(auth.uid(), 'admin')` |  |
| `secret_rotation_schedule` | Admins manage secret rotation schedule | ALL | authenticated | permissive | `public.has_role(auth.uid(), 'admin')` | `public.has_role(auth.uid(), 'admin')` |
| `telemetry_logs` | Admins can view telemetry logs | SELECT | public | permissive | `EXISTS ( SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role::text = 'admin' )` |  |
| `telemetry_logs` | authenticated_insert_telemetry_logs | INSERT | authenticated | permissive |  | `auth.uid() = user_id` |
| `audit_logs` | Admins can view all audit logs | SELECT | authenticated | permissive | `has_role(auth.uid(), 'admin'::app_role)` |  |
| `audit_logs` | authenticated_insert_audit_logs | INSERT | authenticated | permissive |  | `tenant_in_my_group(tenant_id) AND auth.uid() IS NOT NULL` |
| `table_size_snapshots` | admins_read_table_size_snapshots | SELECT | authenticated | permissive | `public.has_role(auth.uid(), 'admin')` |  |
| `system_alerts` | Users view tenant alerts via verified mapping | SELECT | authenticated | permissive | `(tenant_id IS NOT NULL AND public.tenant_in_my_group(tenant_id)) OR (tenant_id IS NULL AND public.has_role(auth.uid(), 'admin'::app_role))` |  |
| `permissions` | Admins can view permissions | SELECT | authenticated | permissive | `public.has_role(auth.uid(), 'admin'::app_role)` |  |
| `role_permissions` | Admins can view role permissions | SELECT | authenticated | permissive | `public.has_role(auth.uid(), 'admin'::app_role)` |  |
| `allowed_countries` | Admins can view allowed countries | SELECT | authenticated | permissive | `public.has_role(auth.uid(), 'admin'::app_role)` |  |
| `pedido_itens` | tenant_isolation | ALL | authenticated | permissive | `tenant_id = public.current_tenant_id()` | `tenant_id = public.current_tenant_id()` |
| `notifications` | Users can manage own notifications | ALL | authenticated | permissive | `user_id = auth.uid()` | `user_id = auth.uid()` |
| `cron_heartbeats` | Service role manages cron heartbeats | ALL | service_role | permissive | `true` | `true` |
| `fornecedores` | supplier_select_own | SELECT | public | permissive | `auth.is_supplier() AND ( user_id = auth.uid() OR EXISTS ( SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.organization_id = fornecedores.organization_id ) )` |  |
| `cotacoes` | supplier_select_cotacoes | SELECT | public | permissive | `auth.is_supplier() AND fornecedor_id IN ( SELECT id FROM fornecedores WHERE user_id = auth.uid() )` |  |
| `pagamentos` | Finance and admin can view payments | SELECT | authenticated | permissive | `tenant_in_my_group(tenant_id) AND (has_role(auth.uid(),'admin'::app_role) OR has_role(auth.uid(),'finance'::app_role) OR has_role(auth.uid(),'coordinator'::app_role))` |  |
| `pagamentos` | Finance can manage payments | ALL | authenticated | permissive | `tenant_in_my_group(tenant_id) AND (has_role(auth.uid(),'admin'::app_role) OR has_role(auth.uid(),'finance'::app_role))` | `tenant_in_my_group(tenant_id) AND (has_role(auth.uid(),'admin'::app_role) OR has_role(auth.uid(),'finance'::app_role))` |
| `fornecedores` | Buyers coordinators admins can manage suppliers | ALL | authenticated | permissive | `tenant_in_my_group(tenant_id) AND (has_role(auth.uid(),'admin'::app_role) OR has_role(auth.uid(),'coordinator'::app_role) OR has_role(auth.uid(),'buyer'::app_role))` | `tenant_in_my_group(tenant_id) AND (has_role(auth.uid(),'admin'::app_role) OR has_role(auth.uid(),'coordinator'::app_role) OR has_role(auth.uid(),'buyer'::app_role))` |
| `fornecedores` | Role-restricted supplier access | SELECT | authenticated | permissive | `tenant_in_my_group(tenant_id) AND (has_role(auth.uid(),'admin'::app_role) OR has_role(auth.uid(),'coordinator'::app_role) OR has_role(auth.uid(),'buyer'::app_role) OR has_role(auth.uid(),'finance'::app_role))` |  |
| `cotacoes` | Buyers coordinators admins can manage quotations | ALL | authenticated | permissive | `tenant_in_my_group(tenant_id) AND (has_role(auth.uid(),'admin'::app_role) OR has_role(auth.uid(),'coordinator'::app_role) OR has_role(auth.uid(),'buyer'::app_role))` | `tenant_in_my_group(tenant_id) AND (has_role(auth.uid(),'admin'::app_role) OR has_role(auth.uid(),'coordinator'::app_role) OR has_role(auth.uid(),'buyer'::app_role))` |
| `cotacoes` | Role-restricted quotation access | SELECT | authenticated | permissive | `tenant_in_my_group(tenant_id) AND (has_role(auth.uid(),'admin'::app_role) OR has_role(auth.uid(),'coordinator'::app_role) OR has_role(auth.uid(),'buyer'::app_role) OR has_role(auth.uid(),'finance'::app_role))` |  |
| `contracts` | Admin coordinator finance can manage contracts | ALL | authenticated | permissive | `tenant_in_my_group(tenant_id) AND (has_role(auth.uid(),'admin'::app_role) OR has_role(auth.uid(),'coordinator'::app_role) OR has_role(auth.uid(),'finance'::app_role))` | `tenant_in_my_group(tenant_id) AND (has_role(auth.uid(),'admin'::app_role) OR has_role(auth.uid(),'coordinator'::app_role) OR has_role(auth.uid(),'finance'::app_role))` |
| `contracts` | Role-restricted contract access | SELECT | authenticated | permissive | `tenant_in_my_group(tenant_id) AND (has_role(auth.uid(),'admin'::app_role) OR has_role(auth.uid(),'coordinator'::app_role) OR has_role(auth.uid(),'finance'::app_role))` |  |
| `pedidos` | Buyers coordinators admins can manage orders | ALL | authenticated | permissive | `tenant_in_my_group(tenant_id) AND (has_role(auth.uid(),'admin'::app_role) OR has_role(auth.uid(),'coordinator'::app_role) OR has_role(auth.uid(),'buyer'::app_role))` | `tenant_in_my_group(tenant_id) AND (has_role(auth.uid(),'admin'::app_role) OR has_role(auth.uid(),'coordinator'::app_role) OR has_role(auth.uid(),'buyer'::app_role))` |
| `pedidos` | Role-restricted order access | SELECT | authenticated | permissive | `tenant_in_my_group(tenant_id) AND (has_role(auth.uid(),'admin'::app_role) OR has_role(auth.uid(),'coordinator'::app_role) OR has_role(auth.uid(),'buyer'::app_role) OR has_role(auth.uid(),'finance'::app_role))` |  |
| `produtos` | Admin coordinator can manage produtos | ALL | authenticated | permissive | `tenant_in_my_group(tenant_id) AND (has_role(auth.uid(),'admin'::app_role) OR has_role(auth.uid(),'coordinator'::app_role))` | `tenant_in_my_group(tenant_id) AND (has_role(auth.uid(),'admin'::app_role) OR has_role(auth.uid(),'coordinator'::app_role))` |
| `produtos` | Buyers coordinators admins can manage products | ALL | authenticated | permissive | `tenant_in_my_group(tenant_id) AND (has_role(auth.uid(),'admin'::app_role) OR has_role(auth.uid(),'coordinator'::app_role) OR has_role(auth.uid(),'buyer'::app_role))` | `tenant_in_my_group(tenant_id) AND (has_role(auth.uid(),'admin'::app_role) OR has_role(auth.uid(),'coordinator'::app_role) OR has_role(auth.uid(),'buyer'::app_role))` |
| `categorias` | Tenant users can view categories | SELECT | authenticated | permissive | `tenant_in_my_group(tenant_id)` |  |
| `xbz_credentials` | xbz_credentials_admin_manage | ALL | authenticated | permissive | `public.tenant_in_my_group(tenant_id) AND public.has_role(auth.uid(), 'admin'::app_role)` | `public.tenant_in_my_group(tenant_id) AND public.has_role(auth.uid(), 'admin'::app_role)` |
| `xbz_pedidos` | xbz_pedidos_group_read | SELECT | authenticated | permissive | `public.tenant_in_my_group(tenant_id)` |  |
| `xbz_pedido_status_history` | xbz_status_history_group_read | SELECT | authenticated | permissive | `public.tenant_in_my_group(tenant_id)` |  |
| `xbz_carrinho_log` | xbz_carrinho_log_group_read | SELECT | authenticated | permissive | `public.tenant_in_my_group(tenant_id)` |  |
| `spot_api_sync_log` | Allowed roles can view spot sync log | SELECT | authenticated | permissive | `has_role(auth.uid(),'admin'::app_role) OR has_role(auth.uid(),'coordinator'::app_role) OR has_role(auth.uid(),'buyer'::app_role)` |  |
| `active_sessions` | tenant_isolation_active_sessions | ALL | authenticated | restrictive | `public.tenant_in_my_group(tenant_id)` | `public.tenant_in_my_group(tenant_id)` |
| `approval_delegations` | tenant_isolation_approval_delegations | ALL | authenticated | restrictive | `public.tenant_in_my_group(tenant_id)` | `public.tenant_in_my_group(tenant_id)` |
| `approval_history` | tenant_isolation_approval_history | ALL | authenticated | restrictive | `public.tenant_in_my_group(tenant_id)` | `public.tenant_in_my_group(tenant_id)` |
| `approval_rules` | tenant_isolation_approval_rules | ALL | authenticated | restrictive | `public.tenant_in_my_group(tenant_id)` | `public.tenant_in_my_group(tenant_id)` |
| `audit_logs` | tenant_isolation_audit_logs | ALL | authenticated | restrictive | `public.tenant_in_my_group(tenant_id)` | `public.tenant_in_my_group(tenant_id)` |
| `categorias` | tenant_isolation_categorias | ALL | authenticated | restrictive | `public.tenant_in_my_group(tenant_id)` | `public.tenant_in_my_group(tenant_id)` |
| `category_strategies` | tenant_isolation_category_strategies | ALL | authenticated | restrictive | `public.tenant_in_my_group(tenant_id)` | `public.tenant_in_my_group(tenant_id)` |
| `contact_notes` | tenant_isolation_contact_notes | ALL | authenticated | restrictive | `public.tenant_in_my_group(tenant_id)` | `public.tenant_in_my_group(tenant_id)` |
| `contract_documents` | tenant_isolation_contract_documents | ALL | authenticated | restrictive | `public.tenant_in_my_group(tenant_id)` | `public.tenant_in_my_group(tenant_id)` |
| `contract_history` | tenant_isolation_contract_history | ALL | authenticated | restrictive | `public.tenant_in_my_group(tenant_id)` | `public.tenant_in_my_group(tenant_id)` |
| `contract_items` | tenant_isolation_contract_items | ALL | authenticated | restrictive | `public.tenant_in_my_group(tenant_id)` | `public.tenant_in_my_group(tenant_id)` |
| `contract_penalties` | tenant_isolation_contract_penalties | ALL | authenticated | restrictive | `public.tenant_in_my_group(tenant_id)` | `public.tenant_in_my_group(tenant_id)` |
| `contracts` | tenant_isolation_contracts | ALL | authenticated | restrictive | `public.tenant_in_my_group(tenant_id)` | `public.tenant_in_my_group(tenant_id)` |
| `cotacoes` | tenant_isolation_cotacoes | ALL | authenticated | restrictive | `public.tenant_in_my_group(tenant_id)` | `public.tenant_in_my_group(tenant_id)` |
| `creditos_fornecedor` | tenant_isolation_creditos_fornecedor | ALL | authenticated | restrictive | `public.tenant_in_my_group(tenant_id)` | `public.tenant_in_my_group(tenant_id)` |
| `department_budgets` | tenant_isolation_department_budgets | ALL | authenticated | restrictive | `public.tenant_in_my_group(tenant_id)` | `public.tenant_in_my_group(tenant_id)` |
| `devolucao_itens` | tenant_isolation_devolucao_itens | ALL | authenticated | restrictive | `public.tenant_in_my_group(tenant_id)` | `public.tenant_in_my_group(tenant_id)` |
| `devolucoes` | tenant_isolation_devolucoes | ALL | authenticated | restrictive | `public.tenant_in_my_group(tenant_id)` | `public.tenant_in_my_group(tenant_id)` |
| `fiscal_documents` | tenant_isolation_fiscal_documents | ALL | authenticated | restrictive | `public.tenant_in_my_group(tenant_id)` | `public.tenant_in_my_group(tenant_id)` |
| `fornecedores` | tenant_isolation_fornecedores | ALL | authenticated | restrictive | `public.tenant_in_my_group(tenant_id)` | `public.tenant_in_my_group(tenant_id)` |
| `licitacao_propostas` | tenant_isolation_licitacao_propostas | ALL | authenticated | restrictive | `public.tenant_in_my_group(tenant_id)` | `public.tenant_in_my_group(tenant_id)` |
| `licitacoes` | tenant_isolation_licitacoes | ALL | authenticated | restrictive | `public.tenant_in_my_group(tenant_id)` | `public.tenant_in_my_group(tenant_id)` |
| `order_contracts` | tenant_isolation_order_contracts | ALL | authenticated | restrictive | `public.tenant_in_my_group(tenant_id)` | `public.tenant_in_my_group(tenant_id)` |
| `pagamentos` | tenant_isolation_pagamentos | ALL | authenticated | restrictive | `public.tenant_in_my_group(tenant_id)` | `public.tenant_in_my_group(tenant_id)` |
| `payment_history` | tenant_isolation_payment_history | ALL | authenticated | restrictive | `public.tenant_in_my_group(tenant_id)` | `public.tenant_in_my_group(tenant_id)` |
| `pedido_itens` | tenant_isolation_pedido_itens | ALL | authenticated | restrictive | `public.tenant_in_my_group(tenant_id)` | `public.tenant_in_my_group(tenant_id)` |
| `pedidos` | tenant_isolation_pedidos | ALL | authenticated | restrictive | `public.tenant_in_my_group(tenant_id)` | `public.tenant_in_my_group(tenant_id)` |
| `penalty_escalation_config` | tenant_isolation_penalty_escalation_config | ALL | authenticated | restrictive | `public.tenant_in_my_group(tenant_id)` | `public.tenant_in_my_group(tenant_id)` |
| `receiving_checklists` | tenant_isolation_receiving_checklists | ALL | authenticated | restrictive | `public.tenant_in_my_group(tenant_id)` | `public.tenant_in_my_group(tenant_id)` |
| `supplier_bonifications` | tenant_isolation_supplier_bonifications | ALL | authenticated | restrictive | `public.tenant_in_my_group(tenant_id)` | `public.tenant_in_my_group(tenant_id)` |
| `profiles` | profiles_tenant_isolation | SELECT | authenticated | permissive | `public.tenant_in_my_group(tenant_id)` |  |
| `estoque` | estoque_insert_papeis | INSERT | authenticated | permissive |  | `organization_id = public.get_user_grupo_id() AND (public.has_role(auth.uid(), 'admin'::app_role) OR public.has_role(auth.uid(), 'coordinator'::app_role) OR public.has_role(auth.uid(), 'buyer'::app_role))` |
| `estoque` | estoque_update_papeis | UPDATE | authenticated | permissive | `organization_id = public.get_user_grupo_id() AND (public.has_role(auth.uid(), 'admin'::app_role) OR public.has_role(auth.uid(), 'coordinator'::app_role) OR public.has_role(auth.uid(), 'buyer'::app_role))` | `organization_id = public.get_user_grupo_id() AND (public.has_role(auth.uid(), 'admin'::app_role) OR public.has_role(auth.uid(), 'coordinator'::app_role) OR public.has_role(auth.uid(), 'buyer'::app_role))` |
| `estoque` | estoque_delete_admin_coord | DELETE | authenticated | permissive | `organization_id = public.get_user_grupo_id() AND (public.has_role(auth.uid(), 'admin'::app_role) OR public.has_role(auth.uid(), 'coordinator'::app_role))` |  |
| `categorias` | categorias_escrita_admin_coord | ALL | authenticated | permissive | `public.has_role(auth.uid(), 'admin'::app_role) OR public.has_role(auth.uid(), 'coordinator'::app_role)` | `public.has_role(auth.uid(), 'admin'::app_role) OR public.has_role(auth.uid(), 'coordinator'::app_role)` |
| `approval_rules` | approval_rules_escrita_admin_coord | ALL | authenticated | permissive | `public.has_role(auth.uid(), 'admin'::app_role) OR public.has_role(auth.uid(), 'coordinator'::app_role)` | `public.has_role(auth.uid(), 'admin'::app_role) OR public.has_role(auth.uid(), 'coordinator'::app_role)` |
| `cost_centers` | tenant_isolation_cost_centers | ALL | authenticated | restrictive | `public.tenant_in_my_group(tenant_id)` | `public.tenant_in_my_group(tenant_id)` |
| `cost_centers` | cost_centers_select_grupo | SELECT | authenticated | permissive | `public.tenant_in_my_group(tenant_id)` |  |
| `cost_centers` | cost_centers_escrita_admin_coord | ALL | authenticated | permissive | `public.has_role(auth.uid(), 'admin'::app_role) OR public.has_role(auth.uid(), 'coordinator'::app_role)` | `public.has_role(auth.uid(), 'admin'::app_role) OR public.has_role(auth.uid(), 'coordinator'::app_role)` |
| `produto_fornecedores` | produto_fornecedores_escrita_papeis | ALL | authenticated | permissive | `public.tenant_in_my_group(tenant_id) AND (public.has_role(auth.uid(), 'admin'::app_role) OR public.has_role(auth.uid(), 'coordinator'::app_role) OR public.has_role(auth.uid(), 'buyer'::app_role))` | `public.tenant_in_my_group(tenant_id) AND (public.has_role(auth.uid(), 'admin'::app_role) OR public.has_role(auth.uid(), 'coordinator'::app_role) OR public.has_role(auth.uid(), 'buyer'::app_role))` |
| `licitacoes` | licitacoes_select_comprador | SELECT | authenticated | permissive | `public.has_role(auth.uid(), 'buyer'::app_role)` |  |
| `pagamentos` | pagamentos_select_comprador | SELECT | authenticated | permissive | `public.has_role(auth.uid(), 'buyer'::app_role)` |  |
| `storage.objects` | storage_tenant_dono_insert | INSERT | authenticated | permissive |  | `bucket_id IN ('documentos', 'comprovantes') AND (storage.foldername(name))[2] = (auth.uid())::text AND CASE WHEN (storage.foldername(name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN public.user_belongs_to_tenant(auth.uid(), ((storage.foldername(name))[1])::uuid) ELS …` |
| `storage.objects` | storage_tenant_dono_delete | DELETE | authenticated | permissive | `bucket_id IN ('documentos', 'comprovantes') AND (storage.foldername(name))[2] = (auth.uid())::text AND CASE WHEN (storage.foldername(name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN public.user_belongs_to_tenant(auth.uid(), ((storage.foldername(name))[1])::uuid) ELS …` |  |
| `storage.objects` | storage_tenant_admin_delete | DELETE | authenticated | permissive | `bucket_id IN ('documentos', 'comprovantes') AND public.has_role(auth.uid(), 'admin'::public.app_role) AND CASE WHEN (storage.foldername(name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN public.user_belongs_to_tenant(auth.uid(), ((storage.foldername(name))[1])::uuid) …` |  |
| `storage.objects` | storage_fiscal_dono_select | SELECT | authenticated | permissive | `bucket_id = 'fiscal-documents' AND (storage.foldername(name))[1] = 'uploads' AND (storage.foldername(name))[2] = (auth.uid())::text` |  |
| `storage.objects` | storage_fiscal_dono_insert | INSERT | authenticated | permissive |  | `bucket_id = 'fiscal-documents' AND (storage.foldername(name))[1] = 'uploads' AND (storage.foldername(name))[2] = (auth.uid())::text` |
| `storage.objects` | storage_fiscal_dono_delete | DELETE | authenticated | permissive | `bucket_id = 'fiscal-documents' AND (storage.foldername(name))[1] = 'uploads' AND (storage.foldername(name))[2] = (auth.uid())::text` |  |
| `storage.objects` | storage_fiscal_gestor_select | SELECT | authenticated | permissive | `bucket_id = 'fiscal-documents' AND (storage.foldername(name))[1] = 'uploads' AND (public.has_role(auth.uid(), 'admin'::public.app_role) OR public.has_role(auth.uid(), 'finance'::public.app_role)) AND EXISTS ( SELECT 1 FROM public.profiles p WHERE (p.user_id)::text = (storage.foldername(objects.name) …` |  |
| `storage.objects` | storage_produtos_insert | INSERT | authenticated | permissive |  | `bucket_id = 'product-images' AND (storage.foldername(name))[1] = 'products' AND (public.has_role(auth.uid(), 'admin'::public.app_role) OR public.has_role(auth.uid(), 'coordinator'::public.app_role) OR public.has_role(auth.uid(), 'buyer'::public.app_role))` |
| `storage.objects` | storage_produtos_dono_delete | DELETE | authenticated | permissive | `bucket_id = 'product-images' AND (owner = auth.uid() OR owner_id = (auth.uid())::text)` |  |
| `user_tenants` | user_tenants_sem_insert_cliente | INSERT | anon, authenticated | permissive |  | `false` |
| `user_tenants` | user_tenants_sem_delete_cliente | DELETE | anon, authenticated | permissive | `false` |  |
| `signature_requests` | tenant_isolation_signature_requests | ALL | public | restrictive | `tenant_in_my_group(tenant_id)` | `tenant_in_my_group(tenant_id)` |
| `signature_records` | tenant_isolation_signature_records | ALL | public | restrictive | `tenant_in_my_group(tenant_id)` | `tenant_in_my_group(tenant_id)` |
| `signature_requests` | assinatura_leitura_autenticada_requests | SELECT | public | permissive | `auth.uid() IS NOT NULL` |  |
| `signature_records` | assinatura_leitura_registros | SELECT | public | permissive | `auth.uid() IS NOT NULL` |  |
| `produto_personalizacoes` | Authenticated users can view personalizacoes | SELECT | authenticated | permissive | `auth.uid() IS NOT NULL` |  |
| `pedido_ocorrencias` | pedido_ocorrencias_tenant | ALL | authenticated | restrictive | `public.tenant_in_my_group(tenant_id)` | `public.tenant_in_my_group(tenant_id)` |
| `pedido_ocorrencias` | pedido_ocorrencias_leitura | SELECT | authenticated | permissive | `public.has_role(auth.uid(), 'buyer') OR public.has_role(auth.uid(), 'coordinator') OR public.has_role(auth.uid(), 'finance') OR public.has_role(auth.uid(), 'admin')` |  |
| `produtos` | produtos_select_grupo | SELECT | authenticated | permissive | `tenant_in_my_group(tenant_id)` |  |
| `contracts` | buyer_le_contracts | SELECT | authenticated | permissive | `public.has_role(auth.uid(), 'buyer'::app_role) AND public.tenant_in_my_group(tenant_id)` |  |
| `contract_items` | buyer_le_contract_items | SELECT | authenticated | permissive | `public.has_role(auth.uid(), 'buyer'::app_role) AND public.tenant_in_my_group(tenant_id)` |  |
| `contract_documents` | buyer_le_contract_documents | SELECT | authenticated | permissive | `public.has_role(auth.uid(), 'buyer'::app_role) AND public.tenant_in_my_group(tenant_id)` |  |
| `pedidos_de_cotacao` | Compras le os pedidos de cotacao | SELECT | authenticated | permissive | `public.tenant_in_my_group(tenant_id) and (public.has_role((select auth.uid()), 'admin') or public.has_role((select auth.uid()), 'coordinator') or public.has_role((select auth.uid()), 'buyer'))` |  |
| `acesso_usuario` | acesso_usuario_ler_proprio | SELECT | authenticated | permissive | `user_id = auth.uid() or auth_user_id = auth.uid()` |  |
| `acesso_usuario` | acesso_usuario_ler_time | SELECT | authenticated | permissive | `time_id is not null and time_id = public.acesso_meu_time_id()` |  |
| `acesso_usuario` | acesso_usuario_atualizar_proprio | UPDATE | authenticated | permissive | `user_id = auth.uid() or auth_user_id = auth.uid()` | `user_id = auth.uid() or auth_user_id = auth.uid()` |
| `acesso_papeis` | acesso_papeis_ler_proprio | SELECT | authenticated | permissive | `colaborador_id = public.acesso_meu_colaborador_id()` |  |
| `tarefa_feriados` | tarefa_feriados_ler | SELECT | authenticated | permissive | `removido_em is null` |  |
| `tarefa_times_dp` | tarefa_times_dp_ler | SELECT | authenticated | permissive | `public.tarefas_meu_colaborador_id() is not null` |  |
| `tarefa_config` | tarefa_config_ler | SELECT | authenticated | permissive | `public.tarefas_meu_colaborador_id() is not null` |  |
| `tarefa_quadros` | tarefa_quadros_ler | SELECT | authenticated | permissive | `public.tarefas_pode_ver_quadro(id)` |  |
| `tarefa_colunas` | tarefa_colunas_ler | SELECT | authenticated | permissive | `public.tarefas_pode_ver_quadro(quadro_id)` |  |
| `tarefa_motivos_cancelamento` | tarefa_motivos_cancelamento_ler | SELECT | authenticated | permissive | `case when quadro_id is null then public.tarefas_meu_colaborador_id() is not null else public.tarefas_pode_ver_quadro(quadro_id) end` |  |
| `regras_tarefa` | regras_tarefa_ler | SELECT | authenticated | permissive | `public.tarefas_meu_colaborador_id() is not null` |  |
| `tarefas` | tarefas_ler | SELECT | authenticated | permissive | `public.tarefas_pode('ler', responsavel_id, criado_por_id, time_id)` |  |
| `tarefas` | tarefas_criar | INSERT | authenticated | permissive |  | `criado_por_id = public.tarefas_meu_colaborador_id() and regra_id is null and conclusao = 'manual' and (chave_idempotencia is null or starts_with(chave_idempotencia, 'tela:' \|\| criado_por_id::text \|\| ':'))` |
| `tarefas` | tarefas_editar | UPDATE | authenticated | permissive | `public.tarefas_pode('editar', responsavel_id, criado_por_id, time_id)` | `public.tarefas_pode('editar', responsavel_id, criado_por_id, time_id)` |
| `tarefa_checklist` | tarefa_checklist_ler | SELECT | authenticated | permissive | `public.tarefas_pode_na_tarefa('ler', tarefa_id)` |  |
| `tarefa_checklist` | tarefa_checklist_criar | INSERT | authenticated | permissive |  | `public.tarefas_pode_na_tarefa('editar', tarefa_id)` |
| `tarefa_checklist` | tarefa_checklist_editar | UPDATE | authenticated | permissive | `public.tarefas_pode_na_tarefa('editar', tarefa_id)` | `public.tarefas_pode_na_tarefa('editar', tarefa_id) and (feito_por_id is null or feito_por_id = public.tarefas_meu_colaborador_id())` |
| `tarefa_comentarios` | tarefa_comentarios_ler | SELECT | authenticated | permissive | `public.tarefas_pode_na_tarefa('ler', tarefa_id)` |  |
| `tarefa_comentarios` | tarefa_comentarios_criar | INSERT | authenticated | permissive |  | `autor_tipo = 'pessoa' and robo_id is null and autor_id = public.tarefas_meu_colaborador_id() and public.tarefas_pode_na_tarefa('comentar', tarefa_id)` |
| `tarefa_anexos` | tarefa_anexos_ler | SELECT | authenticated | permissive | `public.tarefas_pode_na_tarefa('ler', tarefa_id)` |  |
| `tarefa_anexos` | tarefa_anexos_criar | INSERT | authenticated | permissive |  | `enviado_por_id = public.tarefas_meu_colaborador_id() and public.tarefas_pode_na_tarefa('editar', tarefa_id)` |
| `tarefa_eventos` | tarefa_eventos_ler | SELECT | authenticated | permissive | `public.tarefas_pode_na_tarefa('ler', tarefa_id)` |  |
| `tarefa_modelos_aviso` | tarefa_modelos_aviso_ler | SELECT | authenticated | permissive | `public.tarefas_meu_colaborador_id() is not null` |  |
| `tarefa_robos` | tarefa_robos_ler | SELECT | authenticated | permissive | `quadro_id is not null and public.tarefas_pode_ver_quadro(quadro_id)` |  |
| `tarefa_robo_versoes` | tarefa_robo_versoes_ler | SELECT | authenticated | permissive | `exists (select 1 from public.tarefa_robos r where r.id = robo_id)` |  |
| `tarefa_robo_execucoes` | tarefa_robo_execucoes_ler | SELECT | authenticated | permissive | `exists (select 1 from public.tarefa_robos r where r.id = robo_id)` |  |
| `tarefa_robo_passos` | tarefa_robo_passos_ler | SELECT | authenticated | permissive | `exists (select 1 from public.tarefa_robo_execucoes e where e.id = execucao_id)` |  |
| `notifications` | tenant_isolation_notifications | ALL | authenticated | permissive | `public.tenant_in_my_group(tenant_id)` | `public.tenant_in_my_group(tenant_id)` |
| `category_strategies` | tenant_isolation | ALL | authenticated | permissive | `organization_id = public.get_my_organization()` |  |
| `sso_configurations` | SSO configurations isolated by tenant | ALL | authenticated | permissive | `public.tenant_in_my_group(tenant_id)` | `public.tenant_in_my_group(tenant_id)` |
| `scim_provisioning_log` | SCIM logs isolated by tenant | ALL | authenticated | permissive | `public.tenant_in_my_group(tenant_id)` | `public.tenant_in_my_group(tenant_id)` |
| `workflow_templates` | Tenant isolation for workflow_templates | ALL | authenticated | permissive | `public.tenant_in_my_group(tenant_id)` | `public.tenant_in_my_group(tenant_id)` |
| `workflow_sod_rules` | tenant_isolation_workflow_sod_rules | ALL | authenticated | permissive | `public.tenant_in_my_group(tenant_id)` | `public.tenant_in_my_group(tenant_id)` |
| `workflow_nodes` | Tenant isolation for workflow_nodes | ALL | authenticated | permissive | `public.tenant_in_my_group(tenant_id)` | `public.tenant_in_my_group(tenant_id)` |
| `workflow_edges` | Tenant isolation for workflow_edges | ALL | authenticated | permissive | `public.tenant_in_my_group(tenant_id)` | `public.tenant_in_my_group(tenant_id)` |
| `workflow_instances` | Tenant isolation for workflow_instances | ALL | authenticated | permissive | `public.tenant_in_my_group(tenant_id)` | `public.tenant_in_my_group(tenant_id)` |
| `workflow_approvals` | Tenant isolation for workflow_approvals | ALL | authenticated | permissive | `public.tenant_in_my_group(tenant_id)` | `public.tenant_in_my_group(tenant_id)` |
| `workflow_logs` | Tenant isolation for workflow_logs | ALL | authenticated | permissive | `public.tenant_in_my_group(tenant_id)` | `public.tenant_in_my_group(tenant_id)` |
| `workflow_audit_log` | tenant_isolation_workflow_audit_log | ALL | authenticated | permissive | `public.tenant_in_my_group(tenant_id)` | `public.tenant_in_my_group(tenant_id)` |
| `erp_sync_log` | ERP sync logs are tenant-isolated | ALL | authenticated | permissive | `public.tenant_in_my_group(tenant_id)` | `public.tenant_in_my_group(tenant_id)` |
| `fornecedor_categorias` | tenant_isolation_fornecedor_categorias | ALL | authenticated | permissive | `public.tenant_in_my_group(tenant_id)` | `public.tenant_in_my_group(tenant_id)` |
| `sourcing_pipeline` | tenant isolation sourcing_pipeline | ALL | authenticated | permissive | `public.tenant_in_my_group(tenant_id)` | `public.tenant_in_my_group(tenant_id)` |
| `savings_tracker` | tenant_isolation_savings_tracker | ALL | authenticated | permissive | `public.tenant_in_my_group(tenant_id)` | `public.tenant_in_my_group(tenant_id)` |
| `sourcing_projects` | tenant_isolation_sourcing_projects | ALL | authenticated | permissive | `public.tenant_in_my_group(tenant_id)` | `public.tenant_in_my_group(tenant_id)` |
| `sourcing_events` | tenant_isolation_sourcing_events | ALL | authenticated | permissive | `public.tenant_in_my_group(tenant_id)` | `public.tenant_in_my_group(tenant_id)` |
| `sourcing_event_criteria` | tenant_isolation_sourcing_event_criteria | ALL | authenticated | permissive | `public.tenant_in_my_group(tenant_id)` | `public.tenant_in_my_group(tenant_id)` |
| `sourcing_event_lots` | tenant_isolation_sourcing_event_lots | ALL | authenticated | permissive | `public.tenant_in_my_group(tenant_id)` | `public.tenant_in_my_group(tenant_id)` |
| `sourcing_event_questions` | tenant_isolation_sourcing_event_questions | ALL | authenticated | permissive | `public.tenant_in_my_group(tenant_id)` | `public.tenant_in_my_group(tenant_id)` |
| `sourcing_responses` | tenant_isolation_sourcing_responses | ALL | authenticated | permissive | `public.tenant_in_my_group(tenant_id)` | `public.tenant_in_my_group(tenant_id)` |
| `sourcing_response_items` | tenant_isolation_sourcing_response_items | ALL | authenticated | permissive | `public.tenant_in_my_group(tenant_id)` | `public.tenant_in_my_group(tenant_id)` |
| `sourcing_awards` | tenant_isolation_sourcing_awards | ALL | authenticated | permissive | `public.tenant_in_my_group(tenant_id)` | `public.tenant_in_my_group(tenant_id)` |
| `licitacao_lances` | tenant_isolation_licitacao_lances | ALL | authenticated | permissive | `public.tenant_in_my_group(tenant_id)` | `public.tenant_in_my_group(tenant_id)` |
| `auction_bids` | tenant_isolation_auction_bids | ALL | authenticated | permissive | `public.tenant_in_my_group(tenant_id)` | `public.tenant_in_my_group(tenant_id)` |
| `punchout_sessions` | tenant isolation punchout_sessions | ALL | authenticated | permissive | `public.tenant_in_my_group(tenant_id)` | `public.tenant_in_my_group(tenant_id)` |
| `fiscal_events` | fiscal_events tenant isolation | ALL | authenticated | permissive | `public.tenant_in_my_group(tenant_id)` | `public.tenant_in_my_group(tenant_id)` |
| `estoque_movimentacoes` | Movimentações: inserir na própria organização | INSERT | authenticated | permissive |  | `organization_id = (SELECT current_organization_id FROM public.profiles WHERE user_id = auth.uid())` |
| `approval_steps` | Approvers can update their steps | UPDATE | public | permissive | `auth.uid() = aprovador_id OR auth.uid() = aprovador_efetivo_id OR has_role(auth.uid(), 'admin'::app_role)` |  |
| `organizations` | Users can see their organizations | SELECT | public | permissive | `id IN (SELECT organization_id FROM public.user_organizations WHERE user_id = auth.uid())` |  |
| `spot_produtos` | Allowed roles can view spot produtos | SELECT | authenticated | permissive | `has_role(auth.uid(),'admin'::app_role) OR has_role(auth.uid(),'coordinator'::app_role) OR has_role(auth.uid(),'buyer'::app_role)` |  |
| `spot_skus` | Allowed roles can view spot skus | SELECT | authenticated | permissive | `has_role(auth.uid(),'admin'::app_role) OR has_role(auth.uid(),'coordinator'::app_role) OR has_role(auth.uid(),'buyer'::app_role)` |  |
| `spot_customization_options` | Allowed roles can view spot customization | SELECT | authenticated | permissive | `has_role(auth.uid(),'admin'::app_role) OR has_role(auth.uid(),'coordinator'::app_role) OR has_role(auth.uid(),'buyer'::app_role)` |  |
| `spot_estoque` | Allowed roles can view spot estoque | SELECT | authenticated | permissive | `has_role(auth.uid(),'admin'::app_role) OR has_role(auth.uid(),'coordinator'::app_role) OR has_role(auth.uid(),'buyer'::app_role)` |  |
| `xbz_produtos` | xbz_produtos_group_read | SELECT | authenticated | permissive | `public.tenant_in_my_group(tenant_id)` |  |
| `xbz_produto_fiscal` | xbz_produto_fiscal_group_read | SELECT | authenticated | permissive | `public.tenant_in_my_group(tenant_id)` |  |
| `xbz_cores` | xbz_cores_read_authenticated | SELECT | authenticated | permissive | `true` |  |
| `cron_heartbeats` | Authenticated users can read cron heartbeats | SELECT | authenticated | permissive | `true` |  |
| `entity_versions` | Authenticated can view versions | SELECT | authenticated | permissive | `true` |  |
| `entity_versions` | Authenticated can insert versions | INSERT | authenticated | permissive |  | `(changed_by IS NULL) OR (auth.uid() = changed_by)` |
| `approval_workflows` | approval_workflows_manage_tenant | ALL | authenticated | permissive | `public.tenant_in_my_group(tenant_id) AND organization_id IN ( SELECT p.current_organization_id FROM public.profiles p WHERE p.user_id = auth.uid() )` | `public.tenant_in_my_group(tenant_id) AND organization_id IN ( SELECT p.current_organization_id FROM public.profiles p WHERE p.user_id = auth.uid() )` |
| `signature_requests` | assinatura_cria_solicitacao | INSERT | public | permissive |  | `auth.uid() IS NOT NULL AND requested_by = auth.uid()` |
| `signature_requests` | assinatura_atualiza_solicitacao | UPDATE | public | permissive | `auth.uid() IS NOT NULL` | `auth.uid() IS NOT NULL` |
| `signature_records` | assinatura_insere_registro | INSERT | public | permissive |  | `auth.uid() IS NOT NULL AND signed_by = auth.uid()` |
| `rate_limit_logs` | Authenticated insert rate limit logs | INSERT | authenticated | permissive |  | `auth.uid() IS NOT NULL` |
| `geo_access_logs` | Authenticated can insert geo access logs | INSERT | public | permissive |  | `auth.uid() IS NOT NULL` |
| `profiles` | Admins can manage all profiles | ALL | authenticated | permissive | `public.has_role(auth.uid(), 'admin'::app_role)` |  |
| `profiles` | Admins can view all profiles | SELECT | authenticated | permissive | `public.has_role(auth.uid(), 'admin'::app_role)` |  |
| `profiles` | Users can view their own profile | SELECT | authenticated | permissive | `(auth.uid() = user_id) OR public.has_role(auth.uid(), 'admin'::app_role)` |  |
| `user_roles` | Admins can manage all roles | ALL | authenticated | permissive | `public.has_role(auth.uid(), 'admin'::app_role)` |  |
| `storage.objects` | storage_produtos_leitura_publica | SELECT | anon, authenticated | permissive | `bucket_id = 'product-images' and name like 'products/%'` |  |
| `aliquotas_tributarias` | Grupo ve suas aliquotas | SELECT | authenticated | permissive | `organization_id = get_user_grupo_id()` |  |
| `aliquotas_tributarias` | Admin coord gerencia aliquotas | ALL | authenticated | permissive | `organization_id = get_user_grupo_id() AND (has_role(auth.uid(),'admin'::app_role) OR has_role(auth.uid(),'coordinator'::app_role))` | `organization_id = get_user_grupo_id() AND (has_role(auth.uid(),'admin'::app_role) OR has_role(auth.uid(),'coordinator'::app_role))` |
| `approval_hierarchy` | tenant_isolation_approval_hierarchy | ALL | authenticated | permissive | `tenant_in_my_group(tenant_id)` | `tenant_in_my_group(tenant_id)` |
| `approval_hierarchy` | approval_hierarchy_select_grupo | SELECT | authenticated | permissive | `tenant_in_my_group(tenant_id)` |  |
| `approval_hierarchy` | approval_hierarchy_escrita_gestao | ALL | authenticated | permissive | `tenant_in_my_group(tenant_id) AND (has_role(auth.uid(),'admin'::app_role) OR has_role(auth.uid(),'coordinator'::app_role))` | `tenant_in_my_group(tenant_id) AND (has_role(auth.uid(),'admin'::app_role) OR has_role(auth.uid(),'coordinator'::app_role))` |
| `entity_versions` | Author or admin can view versions | SELECT | public | permissive | `changed_by = auth.uid() OR has_role(auth.uid(),'admin'::app_role)` |  |
| `entity_versions` | Author can insert own version | INSERT | public | permissive |  | `changed_by = auth.uid()` |
| `erp_field_mappings` | ERP field mappings are visible to tenant admins | ALL | authenticated | permissive | `EXISTS (SELECT 1 FROM erp_connections c WHERE c.id = erp_field_mappings.connection_id AND c.tenant_id = current_tenant_id())` |  |
| `sourcing_pipeline` | tenant_isolation_sourcing_pipeline | ALL | authenticated | permissive | `tenant_in_my_group(tenant_id)` | `tenant_in_my_group(tenant_id)` |
| `sourcing_pipeline` | sourcing_pipeline_select_grupo | SELECT | authenticated | permissive | `tenant_in_my_group(tenant_id)` |  |
| `sourcing_pipeline` | sourcing_pipeline_escrita_gestao | ALL | authenticated | permissive | `tenant_in_my_group(tenant_id) AND (has_role(auth.uid(),'admin'::app_role) OR has_role(auth.uid(),'coordinator'::app_role))` | `tenant_in_my_group(tenant_id) AND (has_role(auth.uid(),'admin'::app_role) OR has_role(auth.uid(),'coordinator'::app_role))` |
| `sourcing_response_answers` | tenant_isolation_sourcing_response_answers | ALL | authenticated | permissive | `tenant_in_my_group(tenant_id)` | `tenant_in_my_group(tenant_id)` |
| `sourcing_response_answers` | sourcing_response_answers_select_grupo | SELECT | authenticated | permissive | `tenant_in_my_group(tenant_id)` |  |
| `sourcing_response_answers` | sourcing_response_answers_escrita_ordem | ALL | authenticated | permissive | `tenant_in_my_group(tenant_id) AND (has_role(auth.uid(),'admin'::app_role) OR has_role(auth.uid(),'coordinator'::app_role) OR has_role(auth.uid(),'buyer'::app_role) OR has_role(auth.uid(),'finance'::app_role))` | `tenant_in_my_group(tenant_id) AND (has_role(auth.uid(),'admin'::app_role) OR has_role(auth.uid(),'coordinator'::app_role) OR has_role(auth.uid(),'buyer'::app_role) OR has_role(auth.uid(),'finance'::app_role))` |
| `spend_forecasts` | Tenant isolation for spend_forecasts | SELECT | public | permissive | `organization_id = get_user_grupo_id() OR organization_id IN (SELECT uo.organization_id FROM user_organizations uo WHERE uo.user_id = auth.uid()) OR tenant_in_my_group(tenant_id)` |  |
| `spend_forecasts` | tenant_isolation_spend_forecasts | ALL | authenticated | permissive | `tenant_in_my_group(tenant_id)` | `tenant_in_my_group(tenant_id)` |
| `workflow_tasks` | tenant_isolation_workflow_tasks | ALL | authenticated | permissive | `tenant_in_my_group(tenant_id)` | `tenant_in_my_group(tenant_id)` |
| `workflow_tasks` | workflow_tasks_select_grupo | SELECT | authenticated | permissive | `tenant_in_my_group(tenant_id)` |  |
| `workflow_tasks` | workflow_tasks_escrita_gestao | ALL | authenticated | permissive | `tenant_in_my_group(tenant_id) AND (has_role(auth.uid(),'admin'::app_role) OR has_role(auth.uid(),'coordinator'::app_role))` | `tenant_in_my_group(tenant_id) AND (has_role(auth.uid(),'admin'::app_role) OR has_role(auth.uid(),'coordinator'::app_role))` |
| `solicitacoes` | tenant_isolation_solicitacoes | ALL | authenticated | restrictive | `tenant_in_my_group(tenant_id)` | `tenant_in_my_group(tenant_id)` |
| `solicitacoes` | Users can create requests | INSERT | public | permissive |  | `(SELECT auth.uid()) = solicitante_id` |
| `solicitacoes` | Tenant isolation for solicitacoes | SELECT | public | permissive | `organization_id IN (SELECT organization_id FROM public.user_organizations WHERE user_id = (SELECT auth.uid()))` |  |
| `solicitacoes` | Users can view their own requests | SELECT | public | permissive | `((SELECT auth.uid()) = solicitante_id) OR has_role((SELECT auth.uid()), 'admin') OR has_role((SELECT auth.uid()), 'coordinator')` |  |
| `solicitacoes` | solicitacoes_select_grupo | SELECT | authenticated | permissive | `tenant_in_my_group(tenant_id)` |  |
| `solicitacoes` | solicitacoes_update_admin_coord | UPDATE | authenticated | permissive | `has_role((SELECT auth.uid()), 'admin') OR has_role((SELECT auth.uid()), 'coordinator')` | `has_role((SELECT auth.uid()), 'admin') OR has_role((SELECT auth.uid()), 'coordinator')` |
| `solicitacoes` | solicitacoes_update_comprador_gera_ordem | UPDATE | authenticated | permissive | `has_role((SELECT auth.uid()), 'buyer') AND status = 'aprovada'` | `has_role((SELECT auth.uid()), 'buyer') AND status = 'em_andamento'` |
| `solicitacoes` | solicitacoes_update_proprias_nao_aprovadas | UPDATE | authenticated | permissive | `(solicitante_id = (SELECT auth.uid())) AND status = ANY (ARRAY['pendente', 'rejeitada'])` | `(solicitante_id = (SELECT auth.uid())) AND status = ANY (ARRAY['pendente', 'cancelada'])` |
| `solicitacoes` | Only admins can delete requests | DELETE | public | permissive | `has_role((SELECT auth.uid()), 'admin')` |  |
| `approval_steps` | tenant_isolation_approval_steps | ALL | authenticated | restrictive | `tenant_in_my_group(tenant_id)` | `tenant_in_my_group(tenant_id)` |
| `approval_steps` | approval_steps_escrita_admin_coord | ALL | authenticated | permissive | `has_role((SELECT auth.uid()), 'admin') OR has_role((SELECT auth.uid()), 'coordinator')` | `has_role((SELECT auth.uid()), 'admin') OR has_role((SELECT auth.uid()), 'coordinator')` |
| `approval_steps` | approval_steps_insert_workflow_proprio | INSERT | authenticated | permissive |  | `EXISTS (SELECT 1 FROM public.approval_workflows w JOIN public.solicitacoes s ON s.id = w.solicitacao_id WHERE w.id = approval_steps.workflow_id AND s.solicitante_id = (SELECT auth.uid()))` |
| `approval_steps` | approval_steps_select_grupo | SELECT | authenticated | permissive | `tenant_in_my_group(tenant_id)` |  |
| `approval_steps` | approval_steps_aprovador_decide_etapa | UPDATE | authenticated | permissive | `status = 'pending' AND (((SELECT auth.uid()) = aprovador_id) OR ((SELECT auth.uid()) = aprovador_efetivo_id) OR has_role((SELECT auth.uid()), 'admin') OR has_role((SELECT auth.uid()), 'coordinator'))` | `status = ANY (ARRAY['approved', 'rejected']) AND aprovador_pode_decidir_etapa(workflow_id, etapa, status, aprovador_id, aprovador_efetivo_id, (SELECT auth.uid()))` |
| `approval_steps` | approval_steps_skip_workflow_rejeitado | UPDATE | authenticated | permissive | `status = 'pending' AND EXISTS (SELECT 1 FROM public.approval_workflows w WHERE w.id = approval_steps.workflow_id AND w.status = 'rejected')` | `status = 'skipped'` |
| `approval_workflows` | tenant_isolation_approval_workflows | ALL | authenticated | restrictive | `tenant_in_my_group(tenant_id)` | `tenant_in_my_group(tenant_id)` |
| `approval_workflows` | Admins and coordinators can create workflows | INSERT | authenticated | permissive |  | `has_role((SELECT auth.uid()), 'admin') OR has_role((SELECT auth.uid()), 'coordinator')` |
| `approval_workflows` | approval_workflows_insert_solicitacao_propria | INSERT | authenticated | permissive |  | `tenant_in_my_group(tenant_id) AND EXISTS (SELECT 1 FROM public.solicitacoes s WHERE s.id = approval_workflows.solicitacao_id AND s.solicitante_id = (SELECT auth.uid()))` |
| `approval_workflows` | Admins and coordinators can delete workflows | DELETE | authenticated | permissive | `(has_role((SELECT auth.uid()), 'admin') OR has_role((SELECT auth.uid()), 'coordinator')) AND organization_id IN (SELECT p.current_organization_id FROM public.profiles p WHERE p.user_id = (SELECT auth.uid()))` |  |
| `approval_workflows` | Role-restricted workflow access | SELECT | authenticated | permissive | `has_role((SELECT auth.uid()), 'admin') OR has_role((SELECT auth.uid()), 'coordinator') OR has_role((SELECT auth.uid()), 'finance')` |  |
| `approval_workflows` | Users can view their organization workflows | SELECT | public | permissive | `organization_id IN (SELECT current_organization_id FROM public.profiles WHERE user_id = (SELECT auth.uid()))` |  |
| `approval_workflows` | Admins and coordinators can update workflows | UPDATE | authenticated | permissive | `has_role((SELECT auth.uid()), 'admin') OR has_role((SELECT auth.uid()), 'coordinator')` |  |
| `approval_workflows` | approval_workflows_update_envolvido | UPDATE | authenticated | permissive | `tenant_in_my_group(tenant_id) AND (has_role((SELECT auth.uid()), 'admin') OR has_role((SELECT auth.uid()), 'coordinator') OR EXISTS (SELECT 1 FROM public.approval_steps st WHERE st.workflow_id = approval_workflows.id AND ((SELECT auth.uid()) = st.aprovador_id OR (SELECT auth.uid()) = st.aprovador_ef …` | `tenant_in_my_group(tenant_id) AND (has_role((SELECT auth.uid()), 'admin') OR has_role((SELECT auth.uid()), 'coordinator') OR EXISTS (SELECT 1 FROM public.approval_steps st WHERE st.workflow_id = approval_workflows.id AND ((SELECT auth.uid()) = st.aprovador_id OR (SELECT auth.uid()) = st.aprovador_ef …` |
| `storage.objects` | storage_tenant_dono_select | SELECT | authenticated | permissive | `bucket_id = ANY (ARRAY['documentos','comprovantes']) AND (storage.foldername(name))[2] = (auth.uid())::text AND CASE WHEN (storage.foldername(name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN public.user_belongs_to_tenant(auth.uid(), ((storage.foldername(name))[1]):: …` |  |
| `storage.objects` | storage_tenant_gestor_select | SELECT | authenticated | permissive | `(((bucket_id = 'documentos') AND (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'coordinator'))) OR ((bucket_id = 'comprovantes') AND (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'finance')))) AND CASE WHEN (storage.foldername(name))[1] ~* '^[0-9a-f]{8}-[0-9 …` |  |
| `solicitacoes` | sol_solicitante_le | SELECT | authenticated | permissive | `true` |  |
| `solicitacoes` | sol_solicitante_cria | INSERT | authenticated | permissive |  | `solicitante_id = auth.uid()` |
| `solicitacoes` | sol_solicitante_atualiza | UPDATE | authenticated | permissive | `solicitante_id = auth.uid() OR public.has_role(auth.uid(),'admin'::app_role)` |  |
| `approval_workflows` | wf_solicitante_cria | INSERT | authenticated | permissive |  | `true` |
| `approval_workflows` | wf_envolvido_le | SELECT | authenticated | permissive | `true` |  |
| `approval_workflows` | wf_aprovador_atualiza | UPDATE | authenticated | permissive | `true` |  |
| `approval_steps` | st_aprovador_le | SELECT | authenticated | permissive | `true` |  |
| `approval_steps` | st_aprovador_insere | INSERT | authenticated | permissive |  | `true` |
| `pedidos` | ped_comprador_le | SELECT | authenticated | permissive | `true` |  |
| `pedidos` | ped_comprador_cria | INSERT | authenticated | permissive |  | `true` |
| `exchange_rates` | exchange_rates_authenticated_read | SELECT | authenticated | permissive | `true` |  |
| `budget_transactions` | tenant_isolation_budget_transactions | ALL | authenticated | restrictive | `public.tenant_in_my_group(tenant_id)` | `public.tenant_in_my_group(tenant_id)` |
| `budget_transactions` | Budget transactions viewable by finance roles | SELECT | authenticated | permissive | `public.tenant_in_my_group(tenant_id) AND (public.has_role((SELECT auth.uid()), 'admin') OR public.has_role((SELECT auth.uid()), 'finance') OR public.has_role((SELECT auth.uid()), 'coordinator'))` |  |
| `sourcing_invitations` | sourcing_invitations_select_grupo | SELECT | authenticated | permissive | `public.tenant_in_my_group(tenant_id)` |  |
| `sourcing_invitations` | tenant_isolation_sourcing_invitations | ALL | authenticated | restrictive | `public.tenant_in_my_group(tenant_id)` | `public.tenant_in_my_group(tenant_id)` |
| `sourcing_invitations` | sourcing_invitations_escrita_ordem | ALL | authenticated | permissive | `public.tenant_in_my_group(tenant_id) AND ( public.has_role((SELECT auth.uid()), 'admin') OR public.has_role((SELECT auth.uid()), 'coordinator') OR public.has_role((SELECT auth.uid()), 'buyer') OR public.has_role((SELECT auth.uid()), 'finance'))` | `public.tenant_in_my_group(tenant_id) AND ( public.has_role((SELECT auth.uid()), 'admin') OR public.has_role((SELECT auth.uid()), 'coordinator') OR public.has_role((SELECT auth.uid()), 'buyer') OR public.has_role((SELECT auth.uid()), 'finance'))` |
| `produtos` | tenant_isolation_produtos | ALL | authenticated | restrictive | `public.tenant_in_my_group(tenant_id)` | `public.tenant_in_my_group(tenant_id)` |
| `produtos` | produtos_select | SELECT | authenticated | permissive | `true` |  |
| `sessoes` | Users can view their own sessions | SELECT | public | permissive | `auth.uid() = user_id` |  |
| `sessoes` | Users can create their own sessions | INSERT | public | permissive |  | `auth.uid() = user_id` |
| `delegacoes` | Users can view delegations they are part of | SELECT | public | permissive | `(auth.uid() = delegante_id) OR (auth.uid() = delegado_id) OR has_role(auth.uid(), 'admin'::app_role)` |  |
| `delegacoes` | Admins manage delegations | ALL | public | permissive | `(auth.uid() = delegante_id) AND has_role(auth.uid(), 'admin'::app_role)` | `(auth.uid() = delegante_id) AND has_role(auth.uid(), 'admin'::app_role)` |
| `regras` | Users can view their organization rules | SELECT | public | permissive | `organization_id IN (SELECT profiles.current_organization_id FROM profiles WHERE (profiles.user_id = auth.uid()))` |  |
| `etapas` | etapas_do_proprio_workflow | SELECT | public | permissive | `EXISTS (SELECT 1 FROM workflows w WHERE ((w.id = etapas.workflow_id) AND (w.solicitante_id = auth.uid())))` |  |
| `travas` | Users can check own lockout status | SELECT | public | permissive | `(email = auth.email()) OR has_role(auth.uid(), 'admin'::app_role)` |  |
| `travas` | tenant_isolation_travas | ALL | authenticated | restrictive | `tenant_id = (SELECT p.tenant_id FROM profiles p WHERE p.user_id = auth.uid())` | `tenant_id = (SELECT p.tenant_id FROM profiles p WHERE p.user_id = auth.uid())` |
| `mistas` | dono_ou_revisor_misto | SELECT | public | permissive | `user_id = ( SELECT auth.uid() AS uid) OR revisor_id = auth.uid()` |  |
| `webauthn_challenges` | Users can view their own challenges | SELECT | public | permissive | `(auth.uid() IS NOT NULL AND user_id = auth.uid()) OR (auth.email() IS NOT NULL AND email = auth.email())` |  |
| `webauthn_challenges` | Users can create their own challenges | INSERT | public | permissive |  | `(auth.uid() IS NOT NULL AND (user_id IS NULL OR user_id = auth.uid())) OR (auth.email() IS NOT NULL AND (email IS NULL OR email = auth.email()))` |
| `webauthn_challenges` | Users can delete their own challenges | DELETE | public | permissive | `(auth.uid() IS NOT NULL AND user_id = auth.uid()) OR (auth.email() IS NOT NULL AND email = auth.email())` |  |

## C. Restrições de dados (obrigatório / único / default / CHECK / FK / calculada)

| Tabela | Coluna | Regra |
|---|---|---|
| `saved_filters` | `id` | PK; default gen_random_uuid() |
| `saved_filters` | `user_id` | obrigatório; FK → users.id ON DELETE CASCADE |
| `saved_filters` | `entity_type` | obrigatório |
| `saved_filters` | `name` | obrigatório |
| `saved_filters` | `filters` | default '{}'::jsonb |
| `saved_filters` | `is_default` | default false |
| `saved_filters` | `created_at` | default NOW() |
| `saved_filters` | `updated_at` | default NOW() |
| `saved_filters` | `(tabela)` | CONSTRAINT unique_filter_name_per_user_entity UNIQUE (user_id, entity_type, name) |
| `solicitacoes` | `id` | PK; default gen_random_uuid() |
| `solicitacoes` | `numero` | default 'SOL' |
| `solicitacoes` | `status` | default 'pendente' |
| `solicitacoes` | `prioridade` | default 'media' |
| `solicitacoes` | `cost_center_id` | FK → cost_centers.id ON DELETE RESTRICT |
| `solicitacoes` | `quantidade` | default 1 |
| `solicitacoes` | `created_at` | default now() |
| `solicitacoes` | `updated_at` | default now() |
| `solicitacoes` | `papel_compra` | obrigatório |
| `solicitacoes` | `tipo` | obrigatório |
| `cotacoes` | `id` | PK; default gen_random_uuid() |
| `cotacoes` | `solicitacao_id` | FK → solicitacoes.id ON DELETE RESTRICT |
| `cotacoes` | `status` | default 'recebida' |
| `cotacoes` | `selecionada` | default false |
| `cotacoes` | `created_at` | obrigatório |
| `cotacoes` | `currency` | obrigatório |
| `cotacoes` | `numero` | obrigatório |
| `cotacoes` | `prazo_entrega` | obrigatório |
| `cotacoes` | `quantidade` | obrigatório |
| `cotacoes` | `tenant_id` | obrigatório |
| `cotacoes` | `tipo` | obrigatório |
| `cotacoes` | `updated_at` | obrigatório |
| `cotacoes` | `valor_total` | obrigatório |
| `cotacoes` | `valor_unitario` | obrigatório |
| `fornecedores` | `id` | PK; default gen_random_uuid() |
| `fornecedores` | `codigo` | obrigatório |
| `fornecedores` | `created_at` | obrigatório |
| `fornecedores` | `origem` | obrigatório |
| `fornecedores` | `status` | obrigatório |
| `fornecedores` | `tipo` | obrigatório |
| `fornecedores` | `updated_at` | obrigatório |
| `historico_compras` | `id` | PK; default gen_random_uuid() |
| `historico_compras` | `solicitacao_id` | FK → solicitacoes.id |
| `historico_compras` | `acao` | obrigatório |
| `historico_compras` | `created_at` | default NOW() |
| `user_roles` | `user_id` | obrigatório |
| `user_roles` | `role` | obrigatório |
| `user_roles` | `created_at` | obrigatório |
| `user_roles` | `id` | obrigatório |
| `user_roles` | `(tabela)` | PRIMARY KEY (user_id, role) |
| `profiles` | `user_id` | PK |
| `profiles` | `created_at` | obrigatório |
| `profiles` | `id` | obrigatório |
| `profiles` | `preferred_locale` | obrigatório |
| `profiles` | `updated_at` | obrigatório |
| `dashboard_filter_favorites` | `id` | PK; default gen_random_uuid() |
| `dashboard_filter_favorites` | `user_id` | obrigatório |
| `dashboard_filter_favorites` | `name` | obrigatório |
| `dashboard_filter_favorites` | `category_filter` | default 'all' |
| `dashboard_filter_favorites` | `supplier_filter` | default 'all' |
| `dashboard_filter_favorites` | `period_filter` | default '6m' |
| `dashboard_filter_favorites` | `show_comparison` | default true |
| `dashboard_filter_favorites` | `is_default` | default false |
| `dashboard_filter_favorites` | `created_at` | default now() |
| `dashboard_filter_favorites` | `updated_at` | default now() |
| `dashboard_filter_favorites` | `organization_id` | FK → organizations.id |
| `contracts` | `id` | PK; default gen_random_uuid() |
| `contracts` | `contract_number` | obrigatório; único |
| `contracts` | `title` | obrigatório |
| `contracts` | `supplier_id` | obrigatório; FK → fornecedores.id on delete restrict |
| `contracts` | `supplier_name` | obrigatório |
| `contracts` | `contract_type` | default 'service' |
| `contracts` | `status` | default 'draft' |
| `contracts` | `start_date` | obrigatório |
| `contracts` | `end_date` | obrigatório |
| `contracts` | `total_value` | default 0 |
| `contracts` | `renewal_type` | default 'manual' |
| `contracts` | `renewal_notice_days` | default 30 |
| `contracts` | `created_at` | default now() |
| `contracts` | `updated_at` | default now() |
| `contracts` | `sla_delivery_days` | default 30 |
| `contracts` | `penalty_rate_per_day` | default 0.5 |
| `contracts` | `penalty_cap_percent` | default 20 |
| `contracts` | `min_quality_score` | default 3.0 |
| `contracts` | `quality_penalty_percent` | default 10 |
| `contracts` | `return_policy` | default 'Itens |
| `contracts` | `min_supplier_score` | default 3.0 |
| `contracts` | `auto_block_below_score` | default true |
| `contracts` | `penalty_clauses` | default '[]'::jsonb |
| `contracts` | `organization_id` | FK → organizations.id |
| `contracts` | `tenant_id` | default '00000000-0000-0000-0000-000000000000'; FK → tenants.id |
| `contracts` | `currency` | default 'BRL'; FK → currencies.code |
| `contract_items` | `id` | PK; default gen_random_uuid() |
| `contract_items` | `contract_id` | obrigatório; FK → contracts.id ON DELETE CASCADE |
| `contract_items` | `item_name` | obrigatório |
| `contract_items` | `unit` | obrigatório |
| `contract_items` | `quantity` | default 0 |
| `contract_items` | `unit_price` | default 0 |
| `contract_items` | `total_price` | default 0 |
| `contract_items` | `created_at` | default now() |
| `contract_items` | `tenant_id` | default '00000000-0000-0000-0000-000000000000'; FK → tenants.id |
| `contract_documents` | `id` | PK; default gen_random_uuid() |
| `contract_documents` | `contract_id` | obrigatório; FK → contracts.id ON DELETE CASCADE |
| `contract_documents` | `file_name` | obrigatório |
| `contract_documents` | `file_url` | obrigatório |
| `contract_documents` | `created_at` | default now() |
| `contract_documents` | `tenant_id` | default '00000000-0000-0000-0000-000000000000'; FK → tenants.id |
| `contract_history` | `id` | PK; default gen_random_uuid() |
| `contract_history` | `contract_id` | obrigatório; FK → contracts.id ON DELETE CASCADE |
| `contract_history` | `action_type` | obrigatório |
| `contract_history` | `created_at` | default now() |
| `contract_history` | `tenant_id` | default '00000000-0000-0000-0000-000000000000'; FK → tenants.id |
| `order_contracts` | `id` | PK; default gen_random_uuid() |
| `order_contracts` | `order_id` | obrigatório |
| `order_contracts` | `contract_id` | obrigatório; FK → contracts.id ON DELETE CASCADE |
| `order_contracts` | `created_at` | default now() |
| `order_contracts` | `tenant_id` | default '00000000-0000-0000-0000-000000000000'; FK → tenants.id |
| `order_contracts` | `(tabela)` | UNIQUE(order_id, contract_id) |
| `push_subscriptions` | `id` | PK; default gen_random_uuid() |
| `push_subscriptions` | `user_id` | obrigatório |
| `push_subscriptions` | `endpoint` | obrigatório |
| `push_subscriptions` | `p256dh` | obrigatório |
| `push_subscriptions` | `auth` | obrigatório |
| `push_subscriptions` | `created_at` | default now() |
| `push_subscriptions` | `updated_at` | default now() |
| `push_subscriptions` | `(tabela)` | UNIQUE(user_id, endpoint) |
| `notification_preferences` | `id` | PK; default gen_random_uuid() |
| `notification_preferences` | `user_id` | obrigatório; único |
| `notification_preferences` | `sla_warnings` | default true |
| `notification_preferences` | `sla_critical` | default true |
| `notification_preferences` | `order_updates` | default true |
| `notification_preferences` | `payment_alerts` | default true |
| `notification_preferences` | `supplier_alerts` | default true |
| `notification_preferences` | `price_alerts` | default true |
| `notification_preferences` | `email_notifications` | default false |
| `notification_preferences` | `push_notifications` | default true |
| `notification_preferences` | `sound_enabled` | default true |
| `notification_preferences` | `created_at` | default now() |
| `notification_preferences` | `updated_at` | default now() |
| `notification_preferences` | `supplier_sla_config` | default '{}'::jsonb |
| `notifications` | `id` | PK; default gen_random_uuid() |
| `notifications` | `user_id` | obrigatório |
| `notifications` | `type` | obrigatório |
| `notifications` | `title` | obrigatório |
| `notifications` | `message` | obrigatório |
| `notifications` | `priority` | default 'medium' |
| `notifications` | `data` | default '{}' |
| `notifications` | `read` | default false |
| `notifications` | `tenant_id` | obrigatório |
| `notifications` | `created_at` | default now() |
| `categorias` | `id` | PK; default gen_random_uuid() |
| `categorias` | `nome` | obrigatório |
| `categorias` | `cor` | default '#6366f1' |
| `categorias` | `ativo` | default true |
| `categorias` | `created_at` | default now() |
| `categorias` | `updated_at` | default now() |
| `categorias` | `organization_id` | FK → organizations.id |
| `categorias` | `tenant_id` | obrigatório; FK → tenants.id |
| `categorias` | `codigo_unspsc` | FK → unspsc_codes.code |
| `produtos` | `id` | PK; default gen_random_uuid() |
| `produtos` | `codigo` | obrigatório |
| `produtos` | `created_at` | obrigatório |
| `produtos` | `nome` | obrigatório |
| `produtos` | `origem` | obrigatório |
| `produtos` | `tenant_id` | obrigatório |
| `produtos` | `unidade` | obrigatório |
| `produtos` | `updated_at` | obrigatório |
| `pedidos` | `id` | PK; default gen_random_uuid() |
| `pedidos` | `fornecedor_id` | FK → fornecedores.id |
| `pedidos` | `created_at` | default now() |
| `pedidos` | `currency` | obrigatório |
| `pedidos` | `data_emissao` | obrigatório |
| `pedidos` | `status` | obrigatório |
| `pedidos` | `updated_at` | obrigatório |
| `pedidos` | `valor_total` | obrigatório |
| `pedidos` | `(tabela)` | CONSTRAINT pedidos_producao_inicio_origem_check CHECK (producao_inicio_origem IS NULL OR producao_inicio_origem IN ('aceite_fornecedor', 'pagamento_confirmado')) |
| `pedido_itens` | `id` | PK; default gen_random_uuid() |
| `pedido_itens` | `pedido_id` | obrigatório; FK → pedidos.id ON DELETE CASCADE |
| `pedido_itens` | `produto_id` | FK → produtos.id |
| `pedido_itens` | `descricao` | obrigatório |
| `pedido_itens` | `quantidade` | default 1 |
| `pedido_itens` | `unidade` | default 'un' |
| `pedido_itens` | `valor_unitario` | obrigatório |
| `pedido_itens` | `valor_total` | obrigatório |
| `pedido_itens` | `quantidade_recebida` | default 0 |
| `pedido_itens` | `created_at` | default now() |
| `pedido_itens` | `tenant_id` | obrigatório; FK → tenants.id |
| `pedido_itens` | `unspsc_code` | FK → unspsc_codes.code |
| `pedido_itens` | `status_producao` | default 'pendente' |
| `pedido_itens` | `(tabela)` | constraint pedido_itens_quantidade_positiva check (quantidade > 0) |
| `pedido_itens` | `(tabela)` | constraint pedido_itens_valor_unitario_nao_negativo check (valor_unitario >= 0) |
| `pedido_itens` | `(tabela)` | constraint pedido_itens_valor_total_nao_negativo check (valor_total >= 0) |
| `pedido_itens` | `(tabela)` | constraint pedido_itens_total_bate_com_unitario check (round(valor_total::numeric, 2) = round((quantidade * valor_unitario)::numeric, 2)) |
| `pagamentos` | `id` | PK; default gen_random_uuid() |
| `pagamentos` | `numero` | default 'PAG' |
| `pagamentos` | `pedido_id` | FK → pedidos.id ON DELETE RESTRICT |
| `pagamentos` | `cost_center_id` | FK → cost_centers.id ON DELETE RESTRICT |
| `pagamentos` | `valor` | obrigatório |
| `pagamentos` | `valor_pago` | default 0 |
| `pagamentos` | `status` | default 'pendente' |
| `pagamentos` | `created_at` | default now() |
| `pagamentos` | `updated_at` | default now() |
| `pagamentos` | `data_vencimento` | obrigatório |
| `permissions` | `id` | PK; default gen_random_uuid() |
| `permissions` | `name` | obrigatório; único |
| `permissions` | `module` | obrigatório |
| `permissions` | `action` | obrigatório |
| `permissions` | `created_at` | default now() |
| `permissions` | `(tabela)` | UNIQUE(module, action) |
| `role_permissions` | `id` | PK; default gen_random_uuid() |
| `role_permissions` | `role` | obrigatório |
| `role_permissions` | `permission_id` | obrigatório; FK → permissions.id ON DELETE CASCADE |
| `role_permissions` | `created_at` | default now() |
| `role_permissions` | `created_by` | FK → users.id |
| `role_permissions` | `(tabela)` | UNIQUE(role, permission_id) |
| `mfa_settings` | `id` | PK; default gen_random_uuid() |
| `mfa_settings` | `user_id` | obrigatório; único; FK → users.id ON DELETE CASCADE |
| `mfa_settings` | `mfa_enabled` | default false |
| `mfa_settings` | `mfa_method` | default 'totp' |
| `mfa_settings` | `created_at` | default now() |
| `mfa_settings` | `updated_at` | default now() |
| `login_attempts` | `id` | PK; default gen_random_uuid() |
| `login_attempts` | `email` | obrigatório |
| `login_attempts` | `success` | default false |
| `login_attempts` | `created_at` | default now() |
| `blocked_ips` | `id` | PK; default gen_random_uuid() |
| `blocked_ips` | `ip_address` | obrigatório; único |
| `blocked_ips` | `reason` | obrigatório |
| `blocked_ips` | `blocked_by` | FK → users.id |
| `blocked_ips` | `blocked_at` | default now() |
| `blocked_ips` | `permanent` | default false |
| `blocked_ips` | `attempts_count` | default 0 |
| `ip_whitelist` | `id` | PK; default gen_random_uuid() |
| `ip_whitelist` | `ip_address` | obrigatório; único |
| `ip_whitelist` | `created_by` | FK → users.id |
| `ip_whitelist` | `created_at` | default now() |
| `rate_limit_logs` | `id` | PK; default gen_random_uuid() |
| `rate_limit_logs` | `ip_address` | obrigatório |
| `rate_limit_logs` | `endpoint` | obrigatório |
| `rate_limit_logs` | `request_count` | default 1 |
| `rate_limit_logs` | `window_start` | default now() |
| `rate_limit_logs` | `blocked` | default false |
| `rate_limit_logs` | `user_id` | FK → users.id |
| `rate_limit_logs` | `created_at` | default now() |
| `active_sessions` | `id` | PK; default gen_random_uuid() |
| `active_sessions` | `user_id` | obrigatório; FK → users.id ON DELETE CASCADE |
| `active_sessions` | `session_token` | obrigatório; único |
| `active_sessions` | `last_activity` | default now() |
| `active_sessions` | `expires_at` | obrigatório |
| `active_sessions` | `created_at` | default now() |
| `active_sessions` | `tenant_id` | obrigatório; FK → tenants.id |
| `security_logs` | `id` | PK; default gen_random_uuid() |
| `security_logs` | `user_id` | FK → users.id |
| `security_logs` | `event_type` | obrigatório |
| `security_logs` | `metadata` | default '{}' |
| `security_logs` | `severity` | default 'info' |
| `security_logs` | `created_at` | default now() |
| `webauthn_credentials` | `id` | PK; default gen_random_uuid() |
| `webauthn_credentials` | `user_id` | obrigatório; FK → users.id ON DELETE CASCADE |
| `webauthn_credentials` | `credential_id` | obrigatório; único |
| `webauthn_credentials` | `public_key` | obrigatório |
| `webauthn_credentials` | `counter` | default 0 |
| `webauthn_credentials` | `created_at` | default now() |
| `webauthn_credentials` | `updated_at` | default now() |
| `webauthn_challenges` | `id` | PK; default gen_random_uuid() |
| `webauthn_challenges` | `challenge` | obrigatório |
| `webauthn_challenges` | `type` | obrigatório |
| `webauthn_challenges` | `expires_at` | obrigatório |
| `webauthn_challenges` | `created_at` | default now() |
| `allowed_countries` | `id` | PK; default gen_random_uuid() |
| `allowed_countries` | `country_code` | obrigatório; único |
| `allowed_countries` | `country_name` | obrigatório |
| `allowed_countries` | `added_at` | default now() |
| `allowed_countries` | `added_by` | FK → users.id |
| `allowed_countries` | `is_active` | default true |
| `geo_settings` | `id` | PK; default gen_random_uuid() |
| `geo_settings` | `geo_restriction_enabled` | default false |
| `geo_settings` | `restriction_mode` | default 'whitelist'; CHECK restriction_mode IN ('whitelist', 'blacklist') |
| `geo_settings` | `updated_at` | default now() |
| `geo_settings` | `updated_by` | FK → users.id |
| `password_reset_requests` | `id` | PK; default gen_random_uuid() |
| `password_reset_requests` | `user_id` | obrigatório; FK → users.id ON DELETE CASCADE |
| `password_reset_requests` | `email` | obrigatório |
| `password_reset_requests` | `status` | default 'pending'; CHECK status IN ('pending', 'approved', 'rejected', 'completed', 'expired') |
| `password_reset_requests` | `requested_at` | default now() |
| `password_reset_requests` | `reviewed_by` | FK → users.id |
| `password_reset_requests` | `expires_at` | default (now() |
| `password_reset_requests` | `reset_token` | único |
| `account_lockouts` | `id` | PK; default gen_random_uuid() |
| `account_lockouts` | `email` | obrigatório; único |
| `account_lockouts` | `failed_attempts` | default 0 |
| `account_lockouts` | `lockout_count` | default 0 |
| `account_lockouts` | `created_at` | default now() |
| `account_lockouts` | `updated_at` | default now() |
| `user_tour_preferences` | `id` | PK; default gen_random_uuid() |
| `user_tour_preferences` | `user_id` | obrigatório; FK → users.id ON DELETE CASCADE |
| `user_tour_preferences` | `tour_key` | obrigatório |
| `user_tour_preferences` | `completed` | default false |
| `user_tour_preferences` | `skipped` | default false |
| `user_tour_preferences` | `created_at` | default now() |
| `user_tour_preferences` | `updated_at` | default now() |
| … +1359 linhas — lista completa em `context.json` | | |

## D. Automações no banco (triggers e funções — regras que rodam sozinhas)

| Trigger | Quando | Tabela | Executa | Condição |
|---|---|---|---|---|
| trigger_saved_filters_updated_at | BEFORE UPDATE | `saved_filters` | `update_saved_filters_updated_at` |  |
| trigger_single_default_filter | BEFORE INSERT OR UPDATE OF IS_DEFAULT | `saved_filters` | `ensure_single_default_filter` | `NEW.is_default = true` |
| solicitacoes_updated_at | BEFORE UPDATE | `solicitacoes` | `update_updated_at` |  |
| update_profiles_updated_at | BEFORE UPDATE | `profiles` | `update_updated_at_column` |  |
| update_push_subscriptions_updated_at | BEFORE UPDATE | `push_subscriptions` | `update_updated_at_column` |  |
| update_notification_preferences_updated_at | BEFORE UPDATE | `notification_preferences` | `update_updated_at_column` |  |
| update_categorias_updated_at | BEFORE UPDATE | `categorias` | `update_updated_at_column` |  |
| update_produtos_updated_at | BEFORE UPDATE | `produtos` | `update_updated_at_column` |  |
| update_mfa_settings_updated_at | BEFORE UPDATE | `mfa_settings` | `update_updated_at_column` |  |
| update_webauthn_credentials_updated_at | BEFORE UPDATE | `webauthn_credentials` | `update_updated_at_column` |  |
| update_user_tour_preferences_updated_at | BEFORE UPDATE | `user_tour_preferences` | `update_updated_at_column` |  |
| update_contact_notes_updated_at | BEFORE UPDATE | `contact_notes` | `update_updated_at_column` |  |
| update_approval_rules_updated_at | BEFORE UPDATE | `approval_rules` | `update_approval_updated_at` |  |
| update_approval_delegations_updated_at | BEFORE UPDATE | `approval_delegations` | `update_approval_updated_at` |  |
| update_department_budgets_updated_at | BEFORE UPDATE | `department_budgets` | `update_updated_at_column` |  |
| update_fiscal_documents_updated_at | BEFORE UPDATE | `fiscal_documents` | `update_updated_at_column` |  |
| update_repurchase_suggestions_updated_at | BEFORE UPDATE | `repurchase_suggestions` | `update_updated_at_column` |  |
| trg_auto_create_pagamento_on_delivery | AFTER UPDATE | `pedidos` | `auto_create_pagamento_on_delivery` |  |
| trg_auto_update_supplier_score | AFTER UPDATE | `pedidos` | `auto_update_supplier_score_on_delivery` |  |
| trg_update_saldo_on_pedido | AFTER INSERT OR UPDATE OR DELETE | `pedidos` | `trigger_update_saldo_on_pedido` |  |
| trg_update_saldo_on_pagamento | AFTER INSERT OR UPDATE OR DELETE | `pagamentos` | `trigger_update_saldo_on_pagamento` |  |
| trg_update_solicitacoes_updated_at | BEFORE UPDATE | `solicitacoes` | `update_updated_at_column` |  |
| trg_update_pedidos_updated_at | BEFORE UPDATE | `pedidos` | `update_updated_at_column` |  |
| trg_update_pagamentos_updated_at | BEFORE UPDATE | `pagamentos` | `update_updated_at_column` |  |
| trg_update_cotacoes_updated_at | BEFORE UPDATE | `cotacoes` | `update_updated_at_column` |  |
| trg_update_fornecedores_updated_at | BEFORE UPDATE | `fornecedores` | `update_updated_at_column` |  |
| trg_update_contracts_updated_at | BEFORE UPDATE | `contracts` | `update_updated_at_column` |  |
| trg_validate_cotacao_status | BEFORE UPDATE | `cotacoes` | `validate_cotacao_status_transition` |  |
| trg_update_contract_penalties_updated_at | BEFORE UPDATE | `contract_penalties` | `update_updated_at_column` |  |
| trg_auto_penalty_on_late_delivery | AFTER UPDATE | `pedidos` | `auto_calculate_delivery_penalty` |  |
| trg_auto_block_low_score | AFTER UPDATE | `fornecedores` | `auto_block_low_score_supplier` |  |
| trg_calc_checklist_score | BEFORE INSERT OR UPDATE | `receiving_checklists` | `calc_checklist_overall_score` |  |
| trg_apply_penalty_escalation | BEFORE INSERT | `contract_penalties` | `apply_penalty_escalation` |  |
| set_devolucoes_updated_at | BEFORE UPDATE | `devolucoes` | `update_updated_at_column` |  |
| set_creditos_updated_at | BEFORE UPDATE | `creditos_fornecedor` | `update_updated_at_column` |  |
| update_licitacoes_updated_at | BEFORE UPDATE | `licitacoes` | `update_updated_at_column` |  |
| update_licitacao_propostas_updated_at | BEFORE UPDATE | `licitacao_propostas` | `update_updated_at_column` |  |
| trg_sanitize_session_token | BEFORE INSERT | `active_sessions` | `sanitize_session_token` |  |
| update_dependency_health_updated_at | BEFORE UPDATE | `dependency_health` | `update_updated_at_column` |  |
| trg_ufp_updated_at | BEFORE UPDATE | `user_filter_preferences` | `update_updated_at_column` |  |
| tr_update_best_bid | AFTER INSERT | `licitacao_lances` | `update_licitacao_best_bid` |  |
| trigger_log_budget_changes | AFTER INSERT OR UPDATE OR DELETE | `department_budgets` | `log_budget_changes` |  |
| update_dashboard_layouts_updated_at | BEFORE UPDATE | `dashboard_layouts` | `update_updated_at_column` |  |
| trg_dashboard_filter_favorites_updated_at | BEFORE UPDATE | `dashboard_filter_favorites` | `update_updated_at_column` |  |
| trg_calculate_cotacao_scores | BEFORE INSERT OR UPDATE OF VALOR_TOTAL, PRAZO_ENTREGA, FORNECEDOR_ID | `cotacoes` | `calculate_cotacao_scores` |  |
| trg_recalculate_all_cotacoes | AFTER INSERT OR UPDATE OF VALOR_TOTAL, PRAZO_ENTREGA OR DELETE | `cotacoes` | `recalculate_all_solicitacao_cotacoes` |  |
| tr_log_cotacao_selection | AFTER UPDATE OF SELECIONADA | `cotacoes` | `log_cotacao_action` |  |
| update_tenants_updated_at | BEFORE UPDATE | `tenants` | `update_updated_at_column` |  |
| update_sso_configurations_updated_at | BEFORE UPDATE | `sso_configurations` | `update_updated_at_column` |  |
| update_punchout_catalogs_updated_at | BEFORE UPDATE | `punchout_catalogs` | `update_updated_at_column` |  |
| update_erp_connections_updated_at | BEFORE UPDATE | `erp_connections` | `update_updated_at_column` |  |
| update_fiscal_events_updated_at | BEFORE UPDATE | `fiscal_events` | `update_updated_at_column` |  |
| update_sourcing_projects_updated_at | BEFORE UPDATE | `sourcing_projects` | `update_updated_at_column` |  |
| update_savings_tracker_updated_at | BEFORE UPDATE | `savings_tracker` | `update_updated_at_column` |  |
| trigger_update_estoque_saldo | AFTER INSERT | `estoque_movimentacoes` | `update_estoque_saldo` |  |
| trigger_set_estoque_timestamp | BEFORE UPDATE | `estoque` | `update_updated_at_column` |  |
| update_produto_fornecedores_updated_at | BEFORE UPDATE | `produto_fornecedores` | `update_updated_at_column` |  |
| trg_grant_tenant_access | AFTER INSERT OR UPDATE OF ORGANIZATION_ID | `tenants` | `grant_tenant_access_on_insert` |  |
| trg_webhook_events_updated_at | BEFORE UPDATE | `webhook_events` | `update_updated_at_column` |  |
| trg_normalize_email | BEFORE INSERT OR UPDATE OF EMAIL | `login_attempts` | `normalize_email_lowercase` |  |
| trg_normalize_email | BEFORE INSERT OR UPDATE OF EMAIL | `password_reset_requests` | `normalize_email_lowercase` |  |
| trg_normalize_email | BEFORE INSERT OR UPDATE OF EMAIL | `account_lockouts` | `normalize_email_lowercase` |  |
| trg_normalize_email | BEFORE INSERT OR UPDATE OF EMAIL | `fornecedores` | `normalize_email_lowercase` |  |
| trg_normalize_email | BEFORE INSERT OR UPDATE OF EMAIL | `webauthn_challenges` | `normalize_email_lowercase` |  |
| trg_normalize_cnpj | BEFORE INSERT OR UPDATE OF CNPJ | `fornecedores` | `normalize_cnpj_digits` |  |
| trg_normalize_cnpj | BEFORE INSERT OR UPDATE OF CNPJ | `tenants` | `normalize_cnpj_digits` |  |
| trg_normalize_phone_fornecedores | BEFORE INSERT OR UPDATE OF TELEFONE | `fornecedores` | `tg_normalize_phone` |  |
| trg_normalize_phone_profiles | BEFORE INSERT OR UPDATE OF PHONE | `profiles` | `tg_normalize_phone` |  |
| trg_alert_subs_updated | BEFORE UPDATE | `alert_subscriptions` | `update_updated_at_column` |  |
| trg_secret_rotation_maintain | BEFORE INSERT OR UPDATE | `secret_rotation_schedule` | `tg_secret_rotation_maintain` |  |
| trigger_check_telemetry_alerts | AFTER INSERT | `telemetry_logs` | `check_telemetry_alerts` |  |
| trg_xbz_credentials_updated | BEFORE UPDATE | `xbz_credentials` | `update_updated_at_column` |  |
| trg_xbz_pedidos_updated | BEFORE UPDATE | `xbz_pedidos` | `update_updated_at_column` |  |
| trg_validate_cnpj | BEFORE INSERT OR UPDATE OF CNPJ | `fornecedores` | `tg_fornecedores_validate_cnpj` |  |
| trg_sanitize_audit_metadata | BEFORE INSERT | `audit_logs` | `sanitize_audit_metadata` |  |
| tr_enforce_audit_integrity | BEFORE INSERT | `audit_logs` | `enforce_audit_integrity` |  |
| trig_cleanup_telemetry | AFTER INSERT | `query_telemetry` | `cleanup_old_telemetry` |  |
| z_audit_logs_hash | BEFORE INSERT | `audit_logs` | `audit_logs_encadear_hash` |  |
| z_audit_logs_append_only | BEFORE UPDATE OR DELETE | `audit_logs` | `audit_logs_bloquear_alteracao` |  |
| z_audit_logs_no_truncate | BEFORE TRUNCATE | `audit_logs` | `audit_logs_bloquear_truncate` |  |
| a1_guard_licitacao_lance | BEFORE INSERT OR UPDATE OR DELETE | `licitacao_lances` | `guard_licitacao_lance` |  |
| trg_xbz_pedidos_sync_heartbeat | AFTER UPDATE OF LAST_SYNCED_AT | `xbz_pedidos` | `xbz_watchdog_resolve_por_tenant` |  |
| trg_system_alerts_message | BEFORE INSERT | `system_alerts` | `tg_system_alerts_preenche_message` |  |
| trg_tenants_xbz_last_sync | AFTER UPDATE OF XBZ_LAST_SYNC_AT | `tenants` | `xbz_watchdog_resolve_por_tenant_tenant` |  |
| trg_signature_requests_touch | BEFORE UPDATE | `signature_requests` | `signature_requests_touch` |  |
| trg_account_lockouts_set_updated_at | BEFORE UPDATE | `account_lockouts` | `update_updated_at_column` |  |
| trg_category_strategies_set_updated_at | BEFORE UPDATE | `category_strategies` | `update_updated_at_column` |  |
| trg_cost_centers_set_updated_at | BEFORE UPDATE | `cost_centers` | `update_updated_at_column` |  |
| trg_cron_heartbeats_set_updated_at | BEFORE UPDATE | `cron_heartbeats` | `update_updated_at_column` |  |
| trg_geo_settings_set_updated_at | BEFORE UPDATE | `geo_settings` | `update_updated_at_column` |  |
| trg_organizations_set_updated_at | BEFORE UPDATE | `organizations` | `update_updated_at_column` |  |
| trg_penalty_escalation_config_set_updated_at | BEFORE UPDATE | `penalty_escalation_config` | `update_updated_at_column` |  |
| trg_sourcing_events_set_updated_at | BEFORE UPDATE | `sourcing_events` | `update_updated_at_column` |  |
| trg_sourcing_responses_set_updated_at | BEFORE UPDATE | `sourcing_responses` | `update_updated_at_column` |  |
| trg_spot_pedidos_set_updated_at | BEFORE UPDATE | `spot_pedidos` | `update_updated_at_column` |  |
| trg_supplier_bonifications_set_updated_at | BEFORE UPDATE | `supplier_bonifications` | `update_updated_at_column` |  |
| trg_workflow_instances_set_updated_at | BEFORE UPDATE | `workflow_instances` | `update_updated_at_column` |  |
| trg_workflow_templates_set_updated_at | BEFORE UPDATE | `workflow_templates` | `update_updated_at_column` |  |
| trg_fornecedores_recusa_cadastro_manual | BEFORE INSERT | `fornecedores` | `fornecedores_recusa_cadastro_manual` |  |
| trg_update_produto_personalizacoes_updated_at | BEFORE UPDATE | `produto_personalizacoes` | `update_updated_at_column` |  |
| supply_tarefa_prazo_dias_uteis | BEFORE INSERT | `tarefas` | `supply_tarefa_prazo_dias_uteis` |  |
| forcar_papel_fornecedor | BEFORE INSERT OR UPDATE OF ROLE, EMAIL | `auth.users` | `forcar_papel_fornecedor` |  |
| tarefas_antes_de_gravar | BEFORE INSERT OR UPDATE | `tarefas` | `tarefas_antes_de_gravar` |  |
| tarefas_registrar_evento | AFTER INSERT OR UPDATE | `tarefas` | `tarefas_registrar_evento` |  |
| tarefas_conferir_checklist | BEFORE UPDATE | `tarefas` | `tarefas_conferir_checklist` |  |
| tarefas_conferir_fechamento | BEFORE INSERT OR UPDATE | `tarefas` | `tarefas_conferir_fechamento` |  |
| tarefas_conferir_coluna | BEFORE INSERT OR UPDATE | `tarefas` | `tarefas_conferir_coluna` |  |
| tarefas_robo_antes_de_gravar | BEFORE INSERT OR UPDATE | `tarefa_robos` | `tarefas_robo_antes_de_gravar` |  |
| tarefas_robo_guardar_versao | AFTER INSERT OR UPDATE | `tarefa_robos` | `tarefas_robo_guardar_versao` |  |
| tarefas_robos_disparar | AFTER INSERT OR UPDATE | `tarefas` | `tarefas_robos_disparar` |  |
| tarefas_robos_disparar_comentario | AFTER INSERT | `tarefa_comentarios` | `tarefas_robos_disparar_comentario` |  |
| trg_validate_solicitacao_status | BEFORE UPDATE | `solicitacoes` | `validate_solicitacao_status_transition` |  |
| trg_recalculate_qualification_score | AFTER INSERT OR UPDATE | `supplier_documents` | `trigger_recalculate_qualification_score` |  |
| trg_assign_numero_solicitacao | BEFORE INSERT | `solicitacoes` | `assign_numero_solicitacao` |  |
| a2_publica_compra_emitida | AFTER UPDATE OF STATUS | `pedidos` | `publicar_compra_emitida` |  |
| trg_solicitacao_quantidade_compra | BEFORE INSERT OR UPDATE OF QUANTIDADE, GRUPO_MATERIAL, GRUPO_PRODUCAO, QUANTIDADE_COMPRA | `solicitacoes` | `tg_solicitacao_quantidade_compra` |  |
| b0_recalcular_ao_informar_valor | BEFORE UPDATE OF VALOR_ESTIMADO | `solicitacoes` | `recalcular_solicitacao_ao_informar_valor` |  |
| trg_auto_approve_low_value | BEFORE INSERT | `solicitacoes` | `auto_approve_low_value_solicitacao` |  |
| a_fill_tenant_id | BEFORE INSERT | `approval_steps` | `fill_tenant_id_from_profile` |  |
| a_fill_tenant_id | BEFORE INSERT | `solicitacoes` | `fill_tenant_id_from_profile` |  |
| a_fill_tenant_id | BEFORE INSERT | `pedidos` | `fill_tenant_id_from_profile` |  |
| a_fill_tenant_id | BEFORE INSERT | `approval_workflows` | `fill_tenant_id_from_profile` |  |
| update_approval_workflows_updated_at | BEFORE UPDATE | `approval_workflows` | `update_approval_updated_at` |  |
| teste_entra_carimbado | AFTER INSERT | `evento_inbox` | `entra_carimbado` |  |
| trg_approval_steps_decisao | BEFORE UPDATE | `approval_steps` | `validar_decisao_approval_step` |  |
| a1_guard_workflow_status_legitimo | BEFORE UPDATE | `approval_workflows` | `guard_workflow_status_legitimo` |  |
| trg_workflow_approved_promotes_solicitacao | AFTER UPDATE OF STATUS | `approval_workflows` | `auto_transition_solicitacao_on_workflow_approved` | `(new.status = 'approved'::text)` |
| tr_budget_transaction_update | AFTER INSERT | `budget_transactions` | `update_cost_center_budget_totals` |  |
| trg_auto_transition_on_cotacao_approval | AFTER UPDATE | `cotacoes` | `auto_transition_solicitacao_on_cotacao_approval` |  |
| trg_cotacao_approved_status | AFTER UPDATE | `cotacoes` | `trg_cotacao_approved_transition` |  |
| a0_guard_pagamento_supply_so_pede | BEFORE INSERT OR DELETE OR UPDATE | `pagamentos` | `guard_pagamento_supply_so_pede` |  |
| trg_sync_budget_payment | AFTER INSERT OR UPDATE OF STATUS | `pagamentos` | `sync_budget_on_payment` |  |
| trg_validate_pagamento_status | BEFORE UPDATE | `pagamentos` | `validate_pagamento_status_transition` |  |
| a1_guard_pedido_exige_solicitacao_aprovada | BEFORE INSERT | `pedidos` | `guard_pedido_exige_solicitacao_aprovada` |  |
| trg_pedido_budget_sync | AFTER INSERT OR UPDATE | `pedidos` | `handle_pedido_budget_realization` |  |
| trg_pedido_created_status | AFTER INSERT | `pedidos` | `auto_transition_solicitacao_on_pedido_created` |  |
| trg_pedido_entregue_status | AFTER UPDATE | `pedidos` | `trg_pedido_entregue_transition` |  |
| validate_pedido_status | BEFORE UPDATE OF STATUS | `pedidos` | `validate_pedido_status_transition` |  |
| a0_guard_solicitacao_escrita | BEFORE INSERT OR UPDATE | `solicitacoes` | `guard_solicitacao_escrita` |  |
| guard_solicitacao_exige_orcamento | BEFORE INSERT OR UPDATE | `solicitacoes` | `guard_solicitacao_exige_orcamento` |  |
| trg_update_budget_on_solicitacao | AFTER INSERT OR DELETE OR UPDATE | `solicitacoes` | `update_budget_on_solicitacao_change` |  |
| validate_solicitacao_status | BEFORE UPDATE OF STATUS | `solicitacoes` | `validate_solicitacao_status_transition` |  |
| a0_guard_profile_org_change | BEFORE INSERT OR UPDATE OF TENANT_ID, CURRENT_ORGANIZATION_ID | `profiles` | `guard_profile_org_change` |  |
| a_fill_tenant_id | BEFORE INSERT | `profiles` | `fill_tenant_id_from_profile` |  |
| trg_normalize_email | BEFORE INSERT OR UPDATE OF EMAIL, PHONE | `profiles` | `normalize_email_lowercase` |  |
| trg_audit_user_roles | AFTER INSERT OR DELETE OR UPDATE | `user_roles` | `audit_user_roles_changes` |  |
| a_fill_tenant_id | BEFORE INSERT | `sourcing_responses` | `fill_tenant_id_from_profile` |  |
| a_fill_tenant_id | BEFORE INSERT | `sourcing_response_items` | `fill_tenant_id_from_profile` |  |
| on_auth_user_created | AFTER INSERT | `auth.users` | `handle_new_user` |  |

Erros lançados por funções SQL (`RAISE EXCEPTION` = regra de negócio no banco):

| Função | Mensagem | Origem |
|---|---|---|
| `count_legacy_storage_urls` | Forbidden: admin only | `supabase/migrations/20260619192533_d21a4e4f-4249-4d39-9182-edb3f6ed11ce.sql` |
| `get_db_health_snapshot` | access denied: admin role required | `supabase/migrations/20260713110420_3e5900b4-7895-405f-8107-826f60c20a6a.sql` |
| `tg_fornecedores_validate_cnpj` | new row for relation "fornecedores" violates check constraint "fornecedores_cnpj_valid" | `supabase/migrations/20261113123212_fornecedores_cnpj_valida_so_no_cadastro.sql` |
| `audit_logs_bloquear_alteracao` | audit_logs e append-only: UPDATE bloqueado (ISO 27001 A.8.15 / LGPD art.16) | `supabase/migrations/20261117210000_audit_logs_append_only_hash_encadeado.sql` |
| `audit_logs_bloquear_alteracao` | audit_logs e append-only: DELETE permitido apenas pela retencao legal de 5 anos (apply_lgpd_retention) | `supabase/migrations/20261117210000_audit_logs_append_only_hash_encadeado.sql` |
| `audit_logs_bloquear_truncate` | audit_logs e append-only: TRUNCATE bloqueado (ISO 27001 A.8.15) | `supabase/migrations/20261117210000_audit_logs_append_only_hash_encadeado.sql` |
| `validate_cotacao_status_transition` | Transição de status de cotação inválida: % → % | `supabase/migrations/20261125170000_matriz_transicoes_alinhada.sql` |
| `guard_licitacao_lance` | Lance de licitacao nao pode ser alterado: lance e proposta de preco, e o historico do leilao e imutavel. Para corrigir, registre um novo lance. | `supabase/migrations/20261204013000_regras_leilao_reverso_no_banco.sql` |
| `guard_licitacao_lance` | Lance de licitacao nao pode ser excluido enquanto a licitacao existir: o historico do leilao e imutavel. | `supabase/migrations/20261204013000_regras_leilao_reverso_no_banco.sql` |
| `guard_licitacao_lance` | Valor do lance tem de ser maior que zero (recebi %). | `supabase/migrations/20261204013000_regras_leilao_reverso_no_banco.sql` |
| `guard_licitacao_lance` | Lance tem de apontar para uma licitacao existente (licitacao_id vazio ou inexistente). | `supabase/migrations/20261204013000_regras_leilao_reverso_no_banco.sql` |
| `guard_licitacao_lance` | Licitacao em "%" nao esta aberta para lance: so recebe lance quando esta publicada ou em andamento. | `supabase/migrations/20261204013000_regras_leilao_reverso_no_banco.sql` |
| `guard_licitacao_lance` | Licitacao encerrada em %: nao recebe mais lance. | `supabase/migrations/20261204013000_regras_leilao_reverso_no_banco.sql` |
| `guard_licitacao_lance` | Lance de % nao melhora o leilao reverso: tem de ser menor que % (melhor lance atual). | `supabase/migrations/20261204013000_regras_leilao_reverso_no_banco.sql` |
| `xbz_api_enqueue` | xbz_api_enqueue: URL fora da API da XBZ: % | `supabase/migrations/20261204160000_xbz_api_async.sql` |
| `xbz_api_cache_put` | xbz_api_cache_put: pedido invalido: % | `supabase/migrations/20261205161500_xbz_api_cache_resultado.sql` |
| `xbz_api_result` | xbz_api_result: pedido invalido: % | `supabase/migrations/20261205161500_xbz_api_cache_resultado.sql` |
| `xbz_api_body` | xbz_api_body: pedido invalido: % | `supabase/migrations/20261205161500_xbz_api_cache_resultado.sql` |
| `xbz_api_body` | xbz_api_body: fatia invalida (from=%, len=%) | `supabase/migrations/20261205161500_xbz_api_cache_resultado.sql` |
| `assinar_documento` | assinatura exige usuario autenticado | `supabase/migrations/20261205210000_assinatura_digital_persistida.sql` |
| `assinar_documento` | desenho da assinatura vazio | `supabase/migrations/20261205210000_assinatura_digital_persistida.sql` |
| `assinar_documento` | solicitacao de assinatura inexistente | `supabase/migrations/20261205210000_assinatura_digital_persistida.sql` |
| `assinar_documento` | sem acesso a esta empresa | `supabase/migrations/20261205210000_assinatura_digital_persistida.sql` |
| `assinar_documento` | solicitacao ja esta % | `supabase/migrations/20261205210000_assinatura_digital_persistida.sql` |
| `assinar_documento` | solicitacao expirada | `supabase/migrations/20261205210000_assinatura_digital_persistida.sql` |
| `fornecedores_recusa_cadastro_manual` | Fornecedor com CNPJ e cadastrado no Singu. Selecione o fornecedor existente em vez de criar um novo. | `supabase/migrations/20261206180000_fornecedores_espelho_singu.sql` |
| `solicitar_pagamento_pedido` | Sessão obrigatória para pedir pagamento. | `supabase/migrations/20261207010000_supply_pede_pagamento_ao_finance.sql` |
| `solicitar_pagamento_pedido` | Pedido de compra não encontrado. | `supabase/migrations/20261207010000_supply_pede_pagamento_ao_finance.sql` |
| `solicitar_pagamento_pedido` | Só Compras (comprador, coordenador ou admin) pede pagamento ao Financeiro. | `supabase/migrations/20261207010000_supply_pede_pagamento_ao_finance.sql` |
| `aplicar_espelho_gifts_produtos` | organization_id obrigatorio | `supabase/migrations/20261212210000_fix_espelhos_lote.sql` |
| `aplicar_espelho_gifts_produtos` | empresa % nao tem tenant vinculado | `supabase/migrations/20261212210000_fix_espelhos_lote.sql` |
| `aplicar_espelho_singu_fornecedores` | organization_id e tenant_id sao obrigatorios | `supabase/migrations/20261212233000_singu_reativa_fornecedor_que_retorna.sql` |
| `aplicar_espelho_singu_fornecedores` | p_lote precisa ser um array json | `supabase/migrations/20261212233000_singu_reativa_fornecedor_que_retorna.sql` |
| `tarefas_varrer_prazos` | varrer_prazos_sem_data | `supabase/migrations/20261222120000_promo_tarefas_supply_compras.sql` |
| `criar_funcao_trava_acl` | apenas postgres/supabase_admin | `supabase/migrations/20261231170000_fecha_acl_espelhos_e_recusa_exposicao.sql` |
| `criar_funcao_trava_acl` | funcao % nao existe | `supabase/migrations/20261231170000_fecha_acl_espelhos_e_recusa_exposicao.sql` |
| `criar_funcao_trava_acl` | papel inesperado: % | `supabase/migrations/20261231170000_fecha_acl_espelhos_e_recusa_exposicao.sql` |
| `alerts_mttr_by_type` | auth required | `supabase/migrations/20261231175000_alerts_no_formato_do_painel_com_guarda.sql` |
| `alerts_mttr_by_type` | admin role required | `supabase/migrations/20261231175000_alerts_no_formato_do_painel_com_guarda.sql` |
| `alerts_severity_timeseries` | auth required | `supabase/migrations/20261231175000_alerts_no_formato_do_painel_com_guarda.sql` |
| `alerts_severity_timeseries` | admin role required | `supabase/migrations/20261231175000_alerts_no_formato_do_painel_com_guarda.sql` |
| `alerts_noisy_scanners` | auth required | `supabase/migrations/20261231175000_alerts_no_formato_do_painel_com_guarda.sql` |
| `alerts_noisy_scanners` | admin role required | `supabase/migrations/20261231175000_alerts_no_formato_do_painel_com_guarda.sql` |
| `supply_autorizar_coleta` | coleta_sem_pedido | `supabase/migrations/20261231190000_coleta_aceita_retorno_text_do_publicar.sql` |
| `supply_autorizar_coleta` | tipo_coleta_invalido: % (use interna ou externa) | `supabase/migrations/20261231190000_coleta_aceita_retorno_text_do_publicar.sql` |
| `supply_autorizar_coleta` | volumes_invalido: informe ao menos 1 volume | `supabase/migrations/20261231190000_coleta_aceita_retorno_text_do_publicar.sql` |
| `supply_autorizar_coleta` | peso_invalido: peso_kg nao pode ser negativo | `supabase/migrations/20261231190000_coleta_aceita_retorno_text_do_publicar.sql` |
| `supply_autorizar_coleta` | pedido_desconhecido: a OC % nao existe no Supply. | `supabase/migrations/20261231190000_coleta_aceita_retorno_text_do_publicar.sql` |
| `eventos_reenviar_janela` | janela_invalida | `supabase/promo-tarefas/promo_eventos_modelo.sql` |
| `eventos_republicar_sem_destino` | limite_invalido | `supabase/promo-tarefas/promo_eventos_modelo.sql` |
| `eventos_destino_salvar` | nome_obrigatorio | `supabase/promo-tarefas/promo_eventos_modelo.sql` |
| `eventos_destino_salvar` | url_invalida: % (https ou localhost/127.0.0.1) | `supabase/promo-tarefas/promo_eventos_modelo.sql` |
| `eventos_destino_salvar` | tipos_obrigatorios | `supabase/promo-tarefas/promo_eventos_modelo.sql` |
| `eventos_destino_salvar` | tipo_invalido: % | `supabase/promo-tarefas/promo_eventos_modelo.sql` |
| `eventos_destino_salvar` | segredo_env_invalido: % | `supabase/promo-tarefas/promo_eventos_modelo.sql` |
| `eventos_destino_salvar` | max_tentativas_invalido: % | `supabase/promo-tarefas/promo_eventos_modelo.sql` |
| `eventos_destino_ativar` | parametro_invalido | `supabase/promo-tarefas/promo_eventos_modelo.sql` |
| `eventos_destino_ativar` | destino_inexistente: % | `supabase/promo-tarefas/promo_eventos_modelo.sql` |
| `eventos_rota_testar` | origem_obrigatoria | `supabase/promo-tarefas/promo_eventos_modelo.sql` |
| `eventos_rota_testar` | destino_inexistente: % | `supabase/promo-tarefas/promo_eventos_modelo.sql` |
| `tarefas_prazo_horas_uteis` | prazo_horas_uteis_longe_demais: % horas | `supabase/promo-tarefas/promo_tarefas_modelo.sql` |
| `tarefas_horas_uteis_entre` | horas_uteis_entre_longe_demais: % a % | `supabase/promo-tarefas/promo_tarefas_modelo.sql` |
| `tarefas_proximo_dia_util` | sem_dia_util_em_10_anos: % | `supabase/promo-tarefas/promo_tarefas_modelo.sql` |
| `tarefas_ultimo_dia_util_ate` | sem_dia_util_em_10_anos: % | `supabase/promo-tarefas/promo_tarefas_modelo.sql` |
| `tarefas_andar_dias_uteis` | dias_uteis_fora_da_faixa: % (sentido %) | `supabase/promo-tarefas/promo_tarefas_modelo.sql` |
| `tarefas_andar_dias_uteis` | sem_dia_util_em_30_anos: % | `supabase/promo-tarefas/promo_tarefas_modelo.sql` |
| `tarefas_dias_uteis_entre` | dias_uteis_entre_longe_demais: % a % | `supabase/promo-tarefas/promo_tarefas_modelo.sql` |
| `tarefas_somar_horas_uteis` | horas_uteis_fora_da_faixa: % | `supabase/promo-tarefas/promo_tarefas_modelo.sql` |
| `tarefas_somar_horas_uteis` | janela_invalida: % a % (%) | `supabase/promo-tarefas/promo_tarefas_modelo.sql` |
| `tarefas_somar_horas_uteis` | horas_uteis_longe_demais: % horas | `supabase/promo-tarefas/promo_tarefas_modelo.sql` |
| `tarefas_ajustar_para_janela` | janela_invalida: % a % (%) | `supabase/promo-tarefas/promo_tarefas_modelo.sql` |
| `tarefas_antes_de_gravar` | tarefa % só conclui pelo evento % | `supabase/promo-tarefas/promo_tarefas_modelo.sql` |
| `tarefas_antes_de_gravar` | prazo da tarefa % so muda por quem criou ou pelo chefe do responsavel | `supabase/promo-tarefas/promo_tarefas_modelo.sql` |
| `tarefas_conferir_checklist` | tarefa % tem item obrigatório pendente no checklist | `supabase/promo-tarefas/promo_tarefas_modelo.sql` |
| `tarefas_conferir_fechamento` | tarefa % só cancela com motivo | `supabase/promo-tarefas/promo_tarefas_modelo.sql` |
| `tarefas_conferir_fechamento` | motivo "%" não está na lista do quadro | `supabase/promo-tarefas/promo_tarefas_modelo.sql` |
| `tarefas_conferir_fechamento` | tarefa % só conclui com o resultado escrito | `supabase/promo-tarefas/promo_tarefas_modelo.sql` |
| `tarefas_conferir_coluna` | coluna % nao pertence ao quadro % ou tem status diferente de % | `supabase/promo-tarefas/promo_tarefas_modelo.sql` |
| `tarefas_conferir_coluna` | coluna % (%) cheia: % de % cartoes | `supabase/promo-tarefas/promo_tarefas_modelo.sql` |
| `tarefas_conferir_coluna` | responsavel % ja tem % de % cartoes em andamento no quadro % | `supabase/promo-tarefas/promo_tarefas_modelo.sql` |
| `tarefas_varrer_atrasos` | varrer_atrasos_sem_data | `supabase/promo-tarefas/promo_tarefas_modelo.sql` |
| `tarefas_aplicar_colaborador` | colaborador_sem_id | `supabase/promo-tarefas/promo_tarefas_modelo.sql` |
| `tarefas_aplicar_ferias` | ferias_sem_id_ou_colaborador | `supabase/promo-tarefas/promo_tarefas_modelo.sql` |
| `tarefas_aplicar_ferias` | ferias_sem_periodo | `supabase/promo-tarefas/promo_tarefas_modelo.sql` |
| `tarefas_aplicar_acesso` | acesso_sem_colaborador_sistema_ou_perfil | `supabase/promo-tarefas/promo_tarefas_modelo.sql` |
| `tarefas_aplicar_carteira` | carteira_sem_empresa | `supabase/promo-tarefas/promo_tarefas_modelo.sql` |
| `tarefas_avaliar_folha` | operador de condição desconhecido: % | `supabase/promo-tarefas/promo_tarefas_modelo.sql` |
| `tarefas_processar_evento` | evento sem evento_id ou tipo | `supabase/promo-tarefas/promo_tarefas_modelo.sql` |
| `tarefas_processar_evento` | calendario_feriado_sem_data | `supabase/promo-tarefas/promo_tarefas_modelo.sql` |
| `tarefas_processar_evento` | calendario_feriado_alterado_sem_id | `supabase/promo-tarefas/promo_tarefas_modelo.sql` |
| `tarefas_processar_evento` | tarefa_solicitada_incompleta | `supabase/promo-tarefas/promo_tarefas_modelo.sql` |
| `tarefas_cronometro` | sem permissão na tarefa % | `supabase/promo-tarefas/promo_tarefas_modelo.sql` |
| `tarefas_cronometro` | tarefa % está fechada | `supabase/promo-tarefas/promo_tarefas_modelo.sql` |
| `tarefas_cronometro` | minutos fora de 1..1440 | `supabase/promo-tarefas/promo_tarefas_modelo.sql` |
| `tarefas_cronometro` | ação % desconhecida | `supabase/promo-tarefas/promo_tarefas_modelo.sql` |
| `tarefas_robo_antes_de_gravar` | coluna % não é do quadro % do robô | `supabase/promo-tarefas/promo_tarefas_modelo.sql` |
| `tarefas_robo_acao` | coluna % não existe ou está desligada | `supabase/promo-tarefas/promo_tarefas_modelo.sql` |
| `tarefas_robo_acao` | modelo de aviso % não aprovado | `supabase/promo-tarefas/promo_tarefas_modelo.sql` |
| `tarefas_robo_acao` | kit de eventos ausente: aviso não sai | `supabase/promo-tarefas/promo_tarefas_modelo.sql` |
| `tarefas_robo_acao` | kit de eventos ausente: pedido a % não sai | `supabase/promo-tarefas/promo_tarefas_modelo.sql` |
| `tarefas_robo_acao` | ação de robô desconhecida: % | `supabase/promo-tarefas/promo_tarefas_modelo.sql` |
| `verificar_integridade_audit_logs` | Apenas administradores podem verificar a integridade da auditoria | `supabase/rollbacks/20261126170000_revert_ancora_cadeia_audit_logs.sql` |
| `execute_read_query` | Somente EXPLAIN e permitido | `supabase/rollbacks/20261126183000_revert_dropa_sql_arbitrario.sql` |
| `execute_read_query` | EXPLAIN somente para SELECT/WITH (leitura) | `supabase/rollbacks/20261126183000_revert_dropa_sql_arbitrario.sql` |
| `get_compras_dashboard_metrics` | not authenticated | `supabase/rollbacks/20261201220000_revert_kpis_recortam_por_empresa.sql` |
| `get_compras_dashboard_metrics` | forbidden | `supabase/rollbacks/20261201220000_revert_kpis_recortam_por_empresa.sql` |
| `get_compras_sla_metrics` | not authenticated | `supabase/rollbacks/20261201220000_revert_kpis_recortam_por_empresa.sql` |
| `get_compras_sla_metrics` | forbidden | `supabase/rollbacks/20261201220000_revert_kpis_recortam_por_empresa.sql` |
| `get_pedidos_kpis` | forbidden | `supabase/rollbacks/20261201220000_revert_kpis_recortam_por_empresa.sql` |
| `get_solicitacoes_kpis` | forbidden | `supabase/rollbacks/20261201220000_revert_kpis_recortam_por_empresa.sql` |
| `get_fornecedores_kpis` | forbidden | `supabase/rollbacks/20261201220000_revert_kpis_recortam_por_empresa.sql` |
| `get_pagamentos_kpis` | forbidden | `supabase/rollbacks/20261207310000_revert_kpis_pagamentos_exige_papel.sql` |
| `record_failed_login` | e-mail invalido | `supabase/rollbacks/20261207320000_revert_record_failed_login_so_o_proprio_email.sql` |
| `resolve_alert` | auth required | `supabase/rollbacks/20261207350000_revert_resolve_alert_e_get_effective_approver_escopo_tenant.sql` |
| `resolve_alert` | admin role required | `supabase/rollbacks/20261207350000_revert_resolve_alert_e_get_effective_approver_escopo_tenant.sql` |
| `resolve_alert` | alert not found or already resolved | `supabase/rollbacks/20261207350000_revert_resolve_alert_e_get_effective_approver_escopo_tenant.sql` |
| `autorizar_coleta_pedido` | Sessão obrigatória para liberar a coleta. | `supabase/rollbacks/20261228130000_revert_trava_coleta_externa.sql` |
| `autorizar_coleta_pedido` | Pedido de compra não encontrado. | `supabase/rollbacks/20261228130000_revert_trava_coleta_externa.sql` |
| `autorizar_coleta_pedido` | Só Compras (comprador, coordenador ou admin) libera a coleta. | `supabase/rollbacks/20261228130000_revert_trava_coleta_externa.sql` |
| `autorizar_coleta_pedido` | A coleta só é liberada em ordem de compra emitida (enviada ao fornecedor). | `supabase/rollbacks/20261228130000_revert_trava_coleta_externa.sql` |
| `autorizar_coleta_pedido` | Informe o tipo de compra. | `supabase/rollbacks/20261228130000_revert_trava_coleta_externa.sql` |
| `autorizar_coleta_pedido` | Tipo de coleta deve ser interna (São Paulo) ou externa (transportadora). | `supabase/rollbacks/20261228130000_revert_trava_coleta_externa.sql` |
| `autorizar_coleta_pedido` | Informe quantos volumes o fornecedor vai entregar. | `supabase/rollbacks/20261228130000_revert_trava_coleta_externa.sql` |
| `autorizar_coleta_pedido` | Informe o peso total em kg. | `supabase/rollbacks/20261228130000_revert_trava_coleta_externa.sql` |
| `autorizar_coleta_pedido` | Importadora só libera a coleta depois do pagamento integral confirmado pelo Financeiro. | `supabase/rollbacks/20261228130000_revert_trava_coleta_externa.sql` |
| `autorizar_coleta_pedido` | Nenhum sistema está ligado para receber a liberação da coleta. Nada foi gravado. | `supabase/rollbacks/20261228130000_revert_trava_coleta_externa.sql` |
| `set_savings_goal` | Sem permissao para configurar esta empresa | `supabase/rollbacks/20270111171000_revert_meta_de_economia_por_papel.sql` |
| `set_savings_goal` | Meta mensal invalida | `supabase/rollbacks/20270111171000_revert_meta_de_economia_por_papel.sql` |
| `set_savings_goal` | Limite de alerta deve ficar entre 0 e 100 | `supabase/rollbacks/20270111171000_revert_meta_de_economia_por_papel.sql` |
| `set_savings_goal` | Empresa nao encontrada | `supabase/rollbacks/20270111171000_revert_meta_de_economia_por_papel.sql` |
| `registrar_triagem_ok` | origem_invalida: triagem.ok so e aceito do Estoki (veio %). | `supabase/rollbacks/20270111180000_revert_compra_encerrada_e_quantidade.sql` |
| `registrar_triagem_ok` | pedido_desconhecido: o evento nao trouxe supply_pedido_compra_id. | `supabase/rollbacks/20270111180000_revert_compra_encerrada_e_quantidade.sql` |
| `registrar_triagem_ok` | triagem_incompleta: o evento nao trouxe `liberacao` (total\|parcial); nada foi registrado nem liberado. | `supabase/rollbacks/20270111180000_revert_compra_encerrada_e_quantidade.sql` |
| `registrar_triagem_ok` | triagem_incompleta: `liberacao` = % nao e total nem parcial. | `supabase/rollbacks/20270111180000_revert_compra_encerrada_e_quantidade.sql` |
| `registrar_triagem_ok` | triagem_sem_aprovacao: quantidade_aprovada tem de ser maior que zero. | `supabase/rollbacks/20270111180000_revert_compra_encerrada_e_quantidade.sql` |
| `registrar_triagem_ok` | triagem_incompleta: o evento nao trouxe `quantidade_recebida`; nada foi registrado nem liberado. | `supabase/rollbacks/20270111180000_revert_compra_encerrada_e_quantidade.sql` |
| `registrar_triagem_ok` | triagem_incompleta: `quantidade_recebida` = % e negativo. | `supabase/rollbacks/20270111180000_revert_compra_encerrada_e_quantidade.sql` |
| `registrar_triagem_ok` | pedido_desconhecido: a OC % nao existe no Supply. | `supabase/rollbacks/20270111180000_revert_compra_encerrada_e_quantidade.sql` |
| `registrar_triagem_ok` | triagem_de_outro_item: o item % do evento nao e o item % da OC %; nada foi registrado nem liberado. | `supabase/rollbacks/20270111180000_revert_compra_encerrada_e_quantidade.sql` |
| `registrar_pedido_pagamento` | Pedido de compra % nÃ£o encontrado. | `supabase/rollbacks/20270111180000_revert_compra_encerrada_e_quantidade.sql` |
| `registrar_pedido_pagamento` | Pedido % estÃ¡ cancelado: nÃ£o gera pedido de pagamento. | `supabase/rollbacks/20270111180000_revert_compra_encerrada_e_quantidade.sql` |
| `registrar_pedido_pagamento` | Pedido % sem valor total: nÃ£o hÃ¡ o que pagar. | `supabase/rollbacks/20270111180000_revert_compra_encerrada_e_quantidade.sql` |
| `registrar_pedido_pagamento` | Pedido % jÃ¡ tem pagamento registrado fora do pedido de pagamento: confira com o Financeiro. | `supabase/rollbacks/20270111180000_revert_compra_encerrada_e_quantidade.sql` |
| `registrar_pedido_pagamento` | Prioridade deve ser urgente ou diaria. | `supabase/rollbacks/20270111180000_revert_compra_encerrada_e_quantidade.sql` |
| `registrar_pedido_pagamento` | Forma de pagamento invÃ¡lida: %. | `supabase/rollbacks/20270111180000_revert_compra_encerrada_e_quantidade.sql` |
| `registrar_pedido_pagamento` | Informe as parcelas. | `supabase/rollbacks/20270111180000_revert_compra_encerrada_e_quantidade.sql` |
| `registrar_pedido_pagamento` | O pedido de pagamento precisa de 1 a 12 parcelas (recebidas: %). | `supabase/rollbacks/20270111180000_revert_compra_encerrada_e_quantidade.sql` |
| `registrar_pedido_pagamento` | Percentual de parcela invÃ¡lido: %. | `supabase/rollbacks/20270111180000_revert_compra_encerrada_e_quantidade.sql` |
| `registrar_pedido_pagamento` | Gatilho de parcela invÃ¡lido: %. | `supabase/rollbacks/20270111180000_revert_compra_encerrada_e_quantidade.sql` |
| `registrar_pedido_pagamento` | As parcelas somam % por cento; precisam somar 100 por cento. | `supabase/rollbacks/20270111180000_revert_compra_encerrada_e_quantidade.sql` |
| `registrar_pedido_pagamento` | Fabricado: o sinal vai atÃ© 50%%; o saldo sÃ³ apÃ³s a triagem aprovada (DD-48). | `supabase/rollbacks/20270111180000_revert_compra_encerrada_e_quantidade.sql` |
| `registrar_pedido_pagamento` | Fornecedor do pedido % nÃ£o encontrado no cadastro. | `supabase/rollbacks/20270111180000_revert_compra_encerrada_e_quantidade.sql` |
| `registrar_pedido_pagamento` | Centro de custo nÃ£o pertence Ã empresa do pedido. | `supabase/rollbacks/20270111180000_revert_compra_encerrada_e_quantidade.sql` |
| `registrar_pedido_pagamento` | Nenhum destino ativo recebe pagamento.solicitado: o pedido de pagamento do pedido % não foi registrado (nenhuma parcela gravada). Avise o TI. | `supabase/rollbacks/20270111180000_revert_compra_encerrada_e_quantidade.sql` |
| `fechar_ocorrencia_fornecedor` | sem_sessao: e preciso estar logado para encerrar uma ocorrencia. | `supabase/rollbacks/20270111190000_revert_ocorrencia_resolvida.sql` |
| `fechar_ocorrencia_fornecedor` | ocorrencia_desconhecida: a ocorrencia % nao existe. | `supabase/rollbacks/20270111190000_revert_ocorrencia_resolvida.sql` |
| `fechar_ocorrencia_fornecedor` | ocorrencia_de_outro_tenant: voce nao pode encerrar ocorrencia do tenant %. | `supabase/rollbacks/20270111190000_revert_ocorrencia_resolvida.sql` |
| `guard_pedido_triagem_do_estoki` | A triagem e o encerramento da compra não podem ser alterados à mão no Supply. | `supabase/rollbacks/20270111190000_revert_ocorrencia_resolvida.sql` |
| `compra_fechar` | compra_ja_encerrada: a ordem % já foi encerrada. | `supabase/rollbacks/20270111190000_revert_ocorrencia_resolvida.sql` |
| `compra_fechar` | compra_sem_quantidade: a ordem % não tem quantidade informada. | `supabase/rollbacks/20270111190000_revert_ocorrencia_resolvida.sql` |
| `registrar_ocorrencia_aberta` | origem_invalida: ocorrencia.aberta so e aceito do Estoki (veio %). | `supabase/rollbacks/20270111190000_revert_ocorrencia_resolvida.sql` |
| `registrar_ocorrencia_aberta` | pedido_desconhecido: o evento nao trouxe supply_pedido_compra_id em formato uuid. | `supabase/rollbacks/20270111190000_revert_ocorrencia_resolvida.sql` |
| `registrar_ocorrencia_aberta` | ocorrencia_sem_id: o evento nao trouxe dados.ocorrencia_id. | `supabase/rollbacks/20270111190000_revert_ocorrencia_resolvida.sql` |
| `registrar_ocorrencia_aberta` | ocorrencia_sem_motivo: o evento nao trouxe o motivo da ocorrencia. | `supabase/rollbacks/20270111190000_revert_ocorrencia_resolvida.sql` |
| `registrar_ocorrencia_aberta` | pedido_desconhecido: a OC % nao existe no Supply. | `supabase/rollbacks/20270111190000_revert_ocorrencia_resolvida.sql` |
| `deve_bloquear` | NAO bloqueou: % | `supabase/tests/sql/autoaprovacao.test.sql` |
| `deve_gravar` | FALHOU: % gravou % linha(s) | `supabase/tests/sql/autoaprovacao.test.sql` |
| `desconta` | desconto ignorado calado em % | `supabase/tests/sql/ocorrencia_ao_mesmo_tempo.sql` |
| `passo` | decisao recusada: % | `supabase/tests/sql/ocorrencia_qualquer_ordem.test.sql` |
| `passo` | nao resolveu a reaberta: % | `supabase/tests/sql/ocorrencia_qualquer_ordem.test.sql` |
| `entra_carimbado` | ocorrencia.aberta entrou sem carimbo | `supabase/tests/sql/ocorrencia_resolvida.test.sql` |
| `igual` | %: veio %, esperava % | `supabase/tests/sql/ocorrencia_resolvida.test.sql` |
| `check_budget_availability` | forbidden | `supabase/tests/sql/orcamento_reserva_consumo.stub.sql` |
| `guard_pagamento_supply_so_pede` | Parcela % já pedida ao Financeiro não pode ser excluída pelo Supply. | `supabase/tests/sql/orcamento_reserva_consumo.stub.sql` |
| `guard_pagamento_supply_so_pede` | % | `supabase/tests/sql/orcamento_reserva_consumo.stub.sql` |
| `guard_pagamento_supply_so_pede` | Parcela % já pedida ao Financeiro: só o Financeiro altera. | `supabase/tests/sql/orcamento_reserva_consumo.stub.sql` |
| `guard_pagamento_supply_so_pede` | % | `supabase/tests/sql/orcamento_reserva_consumo.stub.sql` |
| `guard_pedido_exige_solicitacao_aprovada` | Solicitacao % nao encontrada para a ordem de compra | `supabase/tests/sql/orcamento_reserva_consumo.stub.sql` |
| `guard_pedido_exige_solicitacao_aprovada` | Ordem de compra exige solicitacao aprovada (solicitacao % esta em %) | `supabase/tests/sql/orcamento_reserva_consumo.stub.sql` |
| `guard_solicitacao_escrita` | Solicitação deve ser criada como pendente (recebido: %) | `supabase/tests/sql/orcamento_reserva_consumo.stub.sql` |
| `guard_solicitacao_escrita` | Organização da solicitação não é a do usuário | `supabase/tests/sql/orcamento_reserva_consumo.stub.sql` |
| `guard_solicitacao_escrita` | Sem permissão para alterar esta solicitação | `supabase/tests/sql/orcamento_reserva_consumo.stub.sql` |
| `guard_workflow_status_legitimo` | A solicitacao de um fluxo de aprovacao nao pode ser trocada | `supabase/tests/sql/orcamento_reserva_consumo.stub.sql` |
| `guard_workflow_status_legitimo` | O valor de um fluxo de aprovacao nao pode ser alterado (mudaria a alcada aplicada) | `supabase/tests/sql/orcamento_reserva_consumo.stub.sql` |
| `guard_workflow_status_legitimo` | Fluxo nao pode ser aprovado: ainda ha % etapa(s) pendente(s) | `supabase/tests/sql/orcamento_reserva_consumo.stub.sql` |
| `guard_workflow_status_legitimo` | Fluxo nao pode ser aprovado: ha % etapa(s) rejeitada(s) | `supabase/tests/sql/orcamento_reserva_consumo.stub.sql` |
| `guard_workflow_status_legitimo` | Fluxo nao pode ser aprovado: nenhuma etapa de aprovacao foi aprovada | `supabase/tests/sql/orcamento_reserva_consumo.stub.sql` |
| `guard_workflow_status_legitimo` | Fluxo nao pode ser rejeitado: nenhuma etapa foi rejeitada | `supabase/tests/sql/orcamento_reserva_consumo.stub.sql` |
| `registrar_pagamento_efetuado` | pedido_desconhecido: OC % nao existe no Supply. | `supabase/tests/sql/orcamento_reserva_consumo.stub.sql` |
| `registrar_pagamento_efetuado` | parcela_desconhecida: idempotency_key fora do padrao pagamento.efetuado:<parcela>. | `supabase/tests/sql/orcamento_reserva_consumo.stub.sql` |
| `registrar_pagamento_efetuado` | parcela_desconhecida: a OC % nao tem a parcela %. | `supabase/tests/sql/orcamento_reserva_consumo.stub.sql` |
| `registrar_pagamento_efetuado` | pagamento_divergente: supply_pagamento_id nao e o da parcela %. | `supabase/tests/sql/orcamento_reserva_consumo.stub.sql` |
| `registrar_pagamento_efetuado` | pagamento_divergente: parcela do evento difere da parcela % da OC. | `supabase/tests/sql/orcamento_reserva_consumo.stub.sql` |
| `selecionar_cotacao_vencedora` | Cotacao % inexistente ou sem permissao | `supabase/tests/sql/orcamento_reserva_consumo.stub.sql` |
| `selecionar_cotacao_vencedora` | Cotacao expirada: renove a validade com o fornecedor antes de selecionar. | `supabase/tests/sql/orcamento_reserva_consumo.stub.sql` |
| `selecionar_cotacao_vencedora` | Cotacao % nao gravada: sem permissao de escrita | `supabase/tests/sql/orcamento_reserva_consumo.stub.sql` |
| `validar_decisao_approval_step` | approval_steps: workflow_id, etapa e aprovador_id sao imutaveis (etapa %) | `supabase/tests/sql/orcamento_reserva_consumo.stub.sql` |
| `validar_decisao_approval_step` | approval_steps: etapa % ja decidida (status %) nao pode virar % | `supabase/tests/sql/orcamento_reserva_consumo.stub.sql` |
| `validar_decisao_approval_step` | approval_steps: status % invalido para a etapa % | `supabase/tests/sql/orcamento_reserva_consumo.stub.sql` |
| `validate_pagamento_status_transition` | Transição de status inválida: % → % | `supabase/tests/sql/orcamento_reserva_consumo.stub.sql` |
| `validate_pedido_status_transition` | Transição de status inválida: % → % | `supabase/tests/sql/orcamento_reserva_consumo.stub.sql` |
| `validate_solicitacao_status_transition` | Transição de status inválida: % → % | `supabase/tests/sql/orcamento_reserva_consumo.stub.sql` |
| `exige` | FALHOU % | `supabase/tests/sql/orcamento_reserva_consumo.test.sql` |
| `recusa` | FALHOU %: erro errado: % | `supabase/tests/sql/orcamento_reserva_consumo.test.sql` |
| `recusa` | FALHOU %: deveria ter recusado | `supabase/tests/sql/orcamento_reserva_consumo.test.sql` |
| `guard_profile_org_change` | Usuário sem vínculo com o tenant % | `supabase/tests/sql/portal_isolamento.stub.sql` |
| `guard_profile_org_change` | Usuário sem vínculo com a organização % | `supabase/tests/sql/portal_isolamento.stub.sql` |
| `espera_excecao` | %: excecao errada (%) | `supabase/tests/sql/prazo_prometido.test.sql` |
| `espera_excecao` | %: deveria recusar com % | `supabase/tests/sql/prazo_prometido.test.sql` |
| `confere` | %: parcela % retida=% tarefas abertas=% todas=% (esperava solto=% abertas=% todas=%) | `supabase/tests/sql/saldo_retido_tarefa.real.sql` |
| `http` | http_request.content_type is NULL | `supabase/tests/sql/xbz_api_write.stub.sql` |
| `http` | http_request.content is NULL | `supabase/tests/sql/xbz_api_write.stub.sql` |
| `http` | Couldn''t connect to % | `supabase/tests/sql/xbz_api_write.stub.sql` |

## E. Estados, máquinas de estado e transições

### E.1 Colunas de status no banco

| Tabela | Coluna | Valores permitidos (enum/CHECK) | Default |
|---|---|---|---|
| `solicitacoes` | `status` | **livre (sem enum/CHECK)** | `pendente` |
| `cotacoes` | `status` | **livre (sem enum/CHECK)** | `recebida` |
| `cotacoes` | `follow_up_status` | **livre (sem enum/CHECK)** |  |
| `fornecedores` | `status` | **livre (sem enum/CHECK)** |  |
| `contracts` | `status` | **livre (sem enum/CHECK)** | `draft` |
| `pedidos` | `status` | **livre (sem enum/CHECK)** |  |
| `pedido_itens` | `status_producao` | `pendente`, `primeira_peca`, `em_producao`, `personalizando`, `concluido` | `pendente` |
| `pagamentos` | `status` | **livre (sem enum/CHECK)** | `pendente` |
| `password_reset_requests` | `status` | `approved`, `completed`, `expired`, `pending`, `rejected` | `pending` |
| `approval_workflows` | `status` | **livre (sem enum/CHECK)** | `pending` |
| `approval_steps` | `etapa` | **livre (sem enum/CHECK)** | `1` |
| `approval_steps` | `status` | **livre (sem enum/CHECK)** | `pending` |
| `spot_pedidos` | `status` | **livre (sem enum/CHECK)** | `Submetida` |
| `fiscal_documents` | `status` | **livre (sem enum/CHECK)** | `pendente` |
| `fiscal_documents` | `reconciliation_status` | **livre (sem enum/CHECK)** | `pending` |
| `fiscal_documents` | `sefaz_status` | **livre (sem enum/CHECK)** |  |
| `repurchase_suggestions` | `status` | **livre (sem enum/CHECK)** | `sugerido` |
| `contract_penalties` | `status` | **livre (sem enum/CHECK)** | `pending` |
| `receiving_checklists` | `status` | **livre (sem enum/CHECK)** | `approved` |
| `devolucoes` | `status` | **livre (sem enum/CHECK)** | `rascunho` |
| `devolucao_itens` | `estado_item` | **livre (sem enum/CHECK)** | `pendente` |
| `creditos_fornecedor` | `status` | **livre (sem enum/CHECK)** | `ativo` |
| `licitacoes` | `status` | **livre (sem enum/CHECK)** | `rascunho` |
| `licitacao_propostas` | `status` | **livre (sem enum/CHECK)** | `submetida` |
| `sourcing_events` | `status` | `draft`, `published`, `in_progress`, `evaluation`, `awarded`, `cancelled` | `draft` |
| `sourcing_invitations` | `status` | `pending`, `viewed`, `declined`, `submitted`, `expired` | `pending` |
| `auction_bids` | `status` | `valid`, `rejected`, `withdrawn`, `winning` | `valid` |
| `tenants` | `status` | `active`, `suspended`, `trial`, `churned` |  |
| `scim_provisioning_log` | `status` | **livre (sem enum/CHECK)** |  |
| `punchout_catalogs` | `last_test_status` | **livre (sem enum/CHECK)** |  |
| `punchout_sessions` | `status` | `cancelled`, `completed`, `error`, `opened` | `opened` |
| `erp_sync_log` | `status` | `error`, `pending`, `retry`, `success` |  |
| `fiscal_events` | `status` | **livre (sem enum/CHECK)** |  |
| `sourcing_projects` | `status` | `backlog`, `planning`, `execution`, `negotiation`, `implementation`, `completed`, `cancelled` | `backlog` |
| `workflow_instances` | `status` | `pending`, `running`, `completed`, `failed`, `cancelled` | `pending` |
| `workflow_approvals` | `status` | **livre (sem enum/CHECK)** | `pending` |
| `workflow_audit_log` | `old_state` | **livre (sem enum/CHECK)** |  |
| `workflow_audit_log` | `new_state` | **livre (sem enum/CHECK)** |  |
| `system_alerts` | `dispatch_status` | **livre (sem enum/CHECK)** |  |
| `webhook_events` | `status` | `failed`, `processed`, `processing` | `processed` |
| `health_scan_runs` | `status` | **livre (sem enum/CHECK)** |  |
| `cron_heartbeats` | `last_status` | `error`, `success`, `unknown` | `unknown` |
| `xbz_pedidos` | `id_status` | **livre (sem enum/CHECK)** |  |
| `xbz_pedidos` | `status_logistico` | **livre (sem enum/CHECK)** |  |
| `xbz_pedidos` | `id_lote_debito_status` | **livre (sem enum/CHECK)** |  |
| `xbz_pedidos` | `lote_debito_status_cliente` | **livre (sem enum/CHECK)** |  |
| `xbz_pedidos` | `status_data` | **livre (sem enum/CHECK)** |  |
| `xbz_pedidos` | `status_retirada` | **livre (sem enum/CHECK)** |  |
| `xbz_carrinho_log` | `response_status` | **livre (sem enum/CHECK)** |  |
| `spot_api_sync_log` | `status` | **livre (sem enum/CHECK)** | `success` |
| `xbz_api_cache` | `status` | **livre (sem enum/CHECK)** |  |
| `signature_requests` | `status` | `expired`, `pending`, `rejected`, `signed` | `pending` |
| `outbox_entregas` | `status` | **livre (sem enum/CHECK)** |  |
| `pedido_ocorrencias` | `situacao_prazo` | **livre (sem enum/CHECK)** |  |
| `acesso_usuario` | `situacao` | **livre (sem enum/CHECK)** |  |
| `tarefa_colunas` | `status` | `backlog`, `cancelled`, `doing`, `done`, `todo`, `waiting` |  |
| `tarefas` | `status` | `backlog`, `cancelled`, `doing`, `done`, `todo`, `waiting` | `todo` |
| `tarefa_robo_execucoes` | `status` | `erro`, `ignorada`, `morta`, `ok`, `pendente` | `pendente` |
| `tarefa_robo_passos` | `status` | `desfeito`, `erro`, `ok`, `pulado`, `sem_destino` |  |
| `tarefa_ferias` | `situacao` | `cancelada`, `encerrada`, `marcada` |  |
| `pedidos_de_cotacao` | `status` | `aberto`, `cancelado`, `cotado`, `sem_fornecedor`, `substituido` | `aberto` |
| `sourcing_pipeline` | `status` | `baseline`, `cancelled`, `completed`, `execution`, `identification`, `negotiation`, `strategy` | `identification` |
| `workflow_tasks` | `status` | `cancelled`, `completed`, `pending`, `rejected` | `pending` |
| `comprovantes_fornecedor` | `envio_status` | **livre (sem enum/CHECK)** | `aguardando_arquivo` |
| `integration_outbox` | `status` | `dead`, `delivered`, `pending`, `retrying` | `pending` |
| `supplier_documents` | `status` | **livre (sem enum/CHECK)** | `pending` |
| `supplier_qualification_scores` | `qualification_status` | **livre (sem enum/CHECK)** | `pending` |
| `etapas` | `status` | **livre (sem enum/CHECK)** | `pending` |
| `workflow_dlq` | `status` | **livre (sem enum/CHECK)** |  |

### E.2 Mapas de transição declarados no código

- **fluxos** (`src/features/solicitacoes/fluxoAprovacao.ts`):
  ```ts
  
  ```
- **VALID_TRANSITIONS** (`src/hooks/useDevolucoes.ts`):
  ```ts
  rascunho: ['solicitada', 'cancelada'], solicitada: ['aprovada', 'rejeitada', 'cancelada'], aprovada: ['em_transito', 'cancelada'], em_transito: ['recebida_fornecedor'], recebida_fornecedor: ['credito_emitido', 'reposicao_enviada', 'concluida'], credito_emitido: ['concluida'], reposicao_enviada: ['concluida'], concluida: [], rejeitada: ['solicitada'], cancelada: [],
  ```
- **transitions** (`src/pages/devolucoes/DevolucoesModals.tsx`):
  ```ts
  solicitada: [{ label: "Aprovar", status: "aprovada", variant: "default" }, { label: "Rejeitar", status: "rejeitada", variant: "destructive" }], aprovada: [{ label: "Marcar em Trânsito", status: "em_transito", variant: "default" }], em_transito: [{ label: "Confirmar Recebimento", status: "recebida_fornecedor", variant: "default" }], recebida_fornecedor: [ { label: "Emitir Crédito", status: "credito_emitido", variant: "default" }, { label: "Confirmar Reposição", status: "reposicao_enviada", variant: "default" }, { label: "Concluir", status: "concluida", variant: "outline" }, ], credito_emitido: [{ label: "Concluir", status: "concluida", variant: "default" }], reposicao_enviada: [{ label: "Conc …
  ```
- **VALID_TRANSITIONS** (`src/pages/kanban/KanbanWorkflow.tsx`):
  ```ts
  pendente: ["em_cotacao", "aprovada", "rejeitada", "cancelada"], em_cotacao: ["aprovada", "rejeitada", "cancelada"], aprovada: ["em_andamento", "cancelada"], em_andamento: ["concluida", "cancelada"], rejeitada: ["pendente"], concluida: [], cancelada: [],
  ```

### E.3 Valores de status usados no código (escreve / compara / filtra)

| Campo | Valor | Uso | Onde |
|---|---|---|---|
| `type` | `ADD_TOAST` | compara, escreve | `src/hooks/use-toast.ts` |
| `type` | `Aprovação` | escreve | `src/hooks/useExecutiveDashboardData.ts` |
| `type` | `DISMISS_TOAST` | compara, escreve | `src/hooks/use-toast.ts` |
| `type` | `NFE` | escreve | `src/pages/documentos/DocumentosFiscais.tsx` |
| `type` | `NFe` | compara | `supabase/functions/fiscal-orchestrator/regras.ts` |
| `type` | `REMOVE_TOAST` | compara, escreve | `src/hooks/use-toast.ts` |
| `type` | `RFQ` | escreve | `src/pages/sourcing/RFxCreate.tsx` |
| `type` | `UPDATE_TOAST` | compara, escreve | `src/hooks/use-toast.ts` |
| `type` | `achievement` | escreve | `src/components/ui/celebration.tsx` |
| `type` | `active` | escreve | `src/features/layout/components/MainLayout.tsx` |
| `type` | `ai` | escreve | `src/stores/dashboardLayoutStore.ts` |
| `type` | `approve_step` | compara | `src/components/compras/approval/WorkflowDLQPanel.tsx`<br>`src/hooks/useApprovalWorkflow.ts` |
| `type` | `array` | escreve | `supabase/functions/ai-negotiation/index.ts` |
| `type` | `auction` | compara, escreve | `src/hooks/useSourcingWorkflow.ts`<br>`src/pages/sourcing/RFxDetails.tsx`<br>`supabase/functions/portal-fornecedor-convite/acoes.ts`<br>`supabase/functions/portal-fornecedor-convite/acoes_test.ts` |
| `type` | `authentication` | escreve, filtra | `supabase/functions/webauthn-authenticate/index.ts` |
| `type` | `buyer` | compara, escreve | `src/components/compras/ExecutiveDashboard.tsx`<br>`src/components/compras/executive/ExecutiveDrillDownModal.tsx` |
| `type` | `calendar` | escreve | `src/stores/dashboardLayoutStore.ts` |
| `type` | `category` | compara, escreve | `src/components/compras/executive/ExecutiveDrillDownModal.tsx`<br>`src/components/compras/executive/executiveDashboardData.ts` |
| `type` | `chart` | escreve | `src/stores/dashboardLayoutStore.ts` |
| `type` | `clear-filters` | escreve | `src/hooks/useClearFiltersFlow.tsx` |
| `type` | `context` | escreve | `supabase/functions/alert-dispatcher/index.ts` |
| `type` | `contract_expiring` | escreve | `supabase/functions/check-expiry-alerts/index.ts` |
| `type` | `contratos` | compara, escreve | `src/features/layout/components/AdvancedSearch.tsx`<br>`src/features/layout/components/search/SearchResultsList.tsx` |
| `type` | `cotacao_expiring` | escreve | `supabase/functions/check-expiry-alerts/index.ts` |
| `type` | `cotacao_followup` | escreve, filtra | `src/pages/pedidos/PedidoDetailsDialog.tsx`<br>`supabase/functions/check-cotacao-followup/index.ts`<br>`supabase/functions/check-expiry-alerts/index.ts`<br>`supabase/functions/cotacao-followup-request/index.ts` |
| `type` | `create` | compara, escreve | `src/hooks/useOfflineSync.ts` |
| `type` | `create_workflow` | compara | `src/hooks/useApprovalWorkflow.ts` |
| `type` | `critical` | compara | `src/components/compras/BuyerPerformanceAlerts.tsx`<br>`src/components/compras/SupplierAlertsPanel.tsx`<br>`src/hooks/useApprovalNotifications.ts` |
| `type` | `delegation` | escreve | `src/components/compras/DynamicApprovalMatrix.tsx` |
| `type` | `delete` | compara | `src/hooks/useOfflineSync.ts` |
| `type` | `delivery_delay` | escreve | `src/types/contract.ts` |
| `type` | `disabled` | escreve | `supabase/functions/_shared/ai_gateway.ts` |
| `type` | `end` | compara | `src/lib/workflowEtapas.ts` |
| `type` | `eq` | escreve | `supabase/functions/sincronizar-cadastros-singu/index.ts` |
| `type` | `error` | escreve | `src/components/ui/undo-toast.tsx` |
| `type` | `escalated` | compara | `src/hooks/useApprovalNotifications.ts` |
| `type` | `escalation` | compara, escreve | `src/hooks/useApprovalNotifications.ts`<br>`supabase/functions/check-approval-escalations/index.ts` |
| `type` | `file` | compara | `src/features/layout/components/chat/MessageBubble.tsx`<br>`src/pages/sourcing/QuestionarioRFxTab.tsx`<br>`src/pages/sourcing/RespostasDaProposta.tsx` |
| `type` | `first-input` | escreve | `src/lib/performance.ts` |
| `type` | `first-time` | escreve | `src/components/ui/celebration.tsx` |
| `type` | `fornecedores` | compara, escreve | `src/features/layout/components/AdvancedSearch.tsx`<br>`src/features/layout/components/search/SearchResultsList.tsx` |
| `type` | `function` | escreve | `supabase/functions/ai-negotiation/index.ts` |
| `type` | `image_url` | escreve | `supabase/functions/process-invoice-idp/index.ts` |
| `type` | `in` | escreve | `supabase/functions/sincronizar-cadastros-singu/index.ts` |
| `type` | `info` | compara, escreve | `src/components/compras/DashboardInsights.tsx`<br>`src/components/compras/executive/ExecutiveAIInsights.tsx`<br>`src/components/ui/undo-toast.tsx` |
| `type` | `integration_failure` | escreve | `supabase/functions/check-sla-alerts/index.ts` |
| `type` | `kpi` | compara, escreve | `src/components/compras/DraggableDashboard.tsx`<br>`src/stores/dashboardLayoutStore.ts` |
| `type` | `largest-contentful-paint` | escreve | `src/lib/performance.ts` |
| `type` | `layout-shift` | escreve | `src/lib/performance.ts` |
| `type` | `level-up` | escreve | `src/components/ui/celebration.tsx` |
| `type` | `list` | escreve | `src/stores/dashboardLayoutStore.ts` |
| `type` | `magiclink` | escreve | `supabase/functions/webauthn-authenticate/index.ts` |
| `type` | `milestone` | escreve | `src/components/ui/celebration.tsx` |
| `type` | `month` | escreve | `src/pages/historico/HistoricoCompras.tsx` |
| `type` | `mrkdwn` | escreve | `supabase/functions/alert-dispatcher/index.ts` |
| `type` | `negotiated` | escreve | `src/pages/admin/SourcingPipelineDialogs.tsx` |
| `type` | `normal` | escreve | `supabase/functions/system-simulation/index.ts` |
| `type` | `number` | escreve | `supabase/functions/ai-negotiation/index.ts` |
| `type` | `numeric` | escreve | `src/pages/sourcing/EditarEventoDialog.tsx`<br>`src/pages/sourcing/RFxCreate.tsx` |
| `type` | `object` | escreve | `supabase/functions/ai-negotiation/index.ts` |
| `type` | `opportunity` | compara, escreve | `src/components/compras/DashboardInsights.tsx`<br>`src/components/compras/executive/ExecutiveAIInsights.tsx` |
| `type` | `order_created` | escreve | `supabase/functions/check-sla-alerts/index.ts` |
| `type` | `pagamentos` | compara, escreve | `src/features/layout/components/AdvancedSearch.tsx`<br>`src/features/layout/components/search/SearchResultsList.tsx` |
| `type` | `pages` | compara, escreve | `src/features/layout/components/search/SearchResultsList.tsx`<br>`src/features/layout/components/search/searchConfig.ts` |
| `type` | `paint` | escreve | `src/lib/performance.ts` |
| `type` | `panel` | escreve | `src/stores/dashboardLayoutStore.ts` |
| `type` | `payment_due` | escreve | `supabase/functions/check-expiry-alerts/index.ts` |
| `type` | `payment_overdue` | escreve | `supabase/functions/check-expiry-alerts/index.ts`<br>`supabase/functions/check-sla-alerts/index.ts` |
| `type` | `pedidos` | compara, escreve | `src/features/layout/components/AdvancedSearch.tsx`<br>`src/features/layout/components/search/SearchResultsList.tsx` |
| `type` | `pending` | compara | `src/components/compras/executive/ExecutiveDrillDownModal.tsx` |
| `type` | `positive` | compara, escreve | `src/components/compras/executive/ExecutiveAIInsights.tsx` |
| `type` | `prazo_fornecedor_cobrado` | escreve | `supabase/functions/check-sla-alerts/prazoFornecedor.ts` |
| `type` | `prazo_fornecedor_sem_canal` | escreve | `supabase/functions/check-sla-alerts/prazoFornecedor.ts` |
| `type` | `public-key` | escreve | `src/hooks/useWebAuthn.ts`<br>`supabase/functions/webauthn-authenticate/index.ts`<br>`supabase/functions/webauthn-register/index.ts` |
| `type` | `purchase` | escreve | `src/components/ui/celebration.tsx` |
| `type` | `record` | escreve | `src/components/ui/celebration.tsx` |
| `type` | `registration` | escreve, filtra | `supabase/functions/webauthn-register/index.ts` |
| `type` | `reject_step` | compara | `src/components/compras/approval/WorkflowDLQPanel.tsx`<br>`src/hooks/useApprovalWorkflow.ts` |
| `type` | `reminder` | escreve | `supabase/functions/check-approval-escalations/index.ts` |
| `type` | `rfq` | escreve | `supabase/functions/portal-fornecedor-convite/acoes_test.ts` |
| `type` | `rule` | compara, escreve | `src/components/compras/DynamicApprovalMatrix.tsx` |
| `type` | `savings` | escreve | `src/components/ui/celebration.tsx` |
| `type` | `sawtooth` | escreve | `src/hooks/useFeedback.ts` |
| `type` | `scale_1_5` | escreve | `src/pages/sourcing/RFxCreate.tsx` |
| `type` | `section` | escreve | `supabase/functions/alert-dispatcher/index.ts` |
| `type` | `sine` | escreve | `src/hooks/useFeedback.ts` |
| `type` | `sla_warning` | escreve | `supabase/functions/check-sla-alerts/index.ts` |
| `type` | `solicitacao` | escreve | `src/components/ui/enhanced-search-helpers.ts`<br>`src/hooks/useRecentlyViewed.ts`<br>`supabase/functions/receive-os-sync/aviso-compra-existente.ts` |
| `type` | `solicitacoes` | compara, escreve | `src/features/layout/components/AdvancedSearch.tsx`<br>`src/features/layout/components/search/SearchResultsList.tsx` |
| `type` | `spring` | escreve | `src/components/animations/motionVariants.ts`<br>`src/components/compras/EnhancedPedidoTimeline.tsx`<br>`src/components/compras/StrategicQuoteTable.tsx`<br>`src/components/compras/VisualComparadorCotacoes.tsx`<br>`src/components/fornecedores/FornecedorMobileCard.tsx`<br>… +19 |
| `type` | `start` | compara, filtra | `src/lib/workflowEtapas.ts`<br>`supabase/functions/workflow-engine/index.ts` |
| `type` | `string` | escreve | `supabase/functions/ai-negotiation/index.ts` |
| `type` | `success` | compara, escreve | `src/components/compras/BuyerPerformanceAlerts.tsx`<br>`src/components/ui/celebration.tsx`<br>`src/components/ui/undo-toast.tsx` |
| `type` | `supplier` | compara, escreve | `src/components/compras/ExecutiveDashboard.tsx`<br>`src/components/compras/executive/ExecutiveDrillDownModal.tsx` |
| `type` | `system_alert` | escreve | `supabase/functions/alert-dispatcher/index.ts` |
| `type` | `text` | escreve | `src/features/layout/components/SupplierChat.tsx`<br>`src/features/layout/components/chat/ChatArea.tsx`<br>`src/features/layout/components/chat/MessageBubble.tsx`<br>`src/features/sourcing/questionario.ts`<br>`supabase/functions/process-invoice-idp/index.ts` |
| `type` | `triangle` | escreve | `src/hooks/useFeedback.ts` |
| `type` | `update` | compara | `src/hooks/useOfflineSync.ts` |
| `type` | `user-action` | escreve | `src/hooks/useGlobalUndo.ts` |
| `type` | `warning` | compara, escreve | `src/components/compras/BuyerPerformanceAlerts.tsx`<br>`src/components/compras/executive/ExecutiveAIInsights.tsx`<br>`src/components/ui/undo-toast.tsx`<br>`src/hooks/useApprovalNotifications.ts`<br>`src/stores/buyerAlertsStore.ts`<br>… +2 |
| `type` | `weekly_report` | escreve | `supabase/functions/weekly-report/index.ts`<br>`supabase/functions/weekly-summary-report/index.ts` |
| `type` | `window` | escreve | `public/push-handler.js` |
| `situacao` | `ADULTERADO` | compara | `src/components/auditoria/AuditIntegrityPanel.tsx` |
| `situacao` | `a_maior` | escreve | `src/components/pedidos/diferencaDoComprovante.ts` |
| `situacao` | `a_menor` | escreve | `src/components/pedidos/diferencaDoComprovante.ts` |
| `situacao` | `atrasado` | escreve | `src/pages/catalogo-produtos/espelhoDoGifts.ts` |
| `situacao` | `atualizado` | compara, escreve | `src/pages/documentos/DocumentosFiscais.tsx`<br>`src/pages/documentos/persistenciaFiscal.ts` |
| `situacao` | `criado` | escreve | `src/pages/documentos/persistenciaFiscal.ts` |
| `situacao` | `decidida` | compara, escreve | `src/features/aprovacoes/decidirSolicitacao.ts`<br>`src/features/solicitacoes/hooks/useSolicitacoes.ts` |
| `situacao` | `em-dia` | compara, escreve | `src/pages/catalogo-produtos/CatalogoProdutos.tsx`<br>`src/pages/catalogo-produtos/espelhoDoGifts.ts` |
| `situacao` | `erro` | compara, escreve | `src/features/aprovacoes/decidirSolicitacao.ts`<br>`src/features/solicitacoes/hooks/useSolicitacoes.ts`<br>`src/pages/admin/ManutencaoParticoesCard.tsx`<br>`src/pages/admin/manutencaoParticoes.ts`<br>`src/pages/kanban/KanbanWorkflow.tsx` |
| `situacao` | `fluxo_aberto` | compara, escreve | `src/features/aprovacoes/decidirSolicitacao.ts`<br>`src/features/solicitacoes/hooks/useSolicitacoes.ts`<br>`src/pages/kanban/KanbanWorkflow.tsx` |
| `situacao` | `ignorada` | escreve | `src/pages/admin/manutencaoParticoes.ts` |
| `situacao` | `ignorado` | compara, escreve | `src/pages/documentos/DocumentosFiscais.tsx`<br>`src/pages/documentos/persistenciaFiscal.ts` |
| `situacao` | `igual` | compara, escreve | `src/components/pedidos/diferencaDoComprovante.ts` |
| `situacao` | `liberado` | compara | `src/components/pedidos/TriagemRecebimentoCard.tsx` |
| `situacao` | `nunca` | escreve | `src/pages/catalogo-produtos/espelhoDoGifts.ts` |
| `situacao` | `ok` | compara, escreve | `src/pages/admin/ManutencaoParticoesCard.tsx`<br>`src/pages/admin/manutencaoParticoes.ts` |
| `situacao` | `retido` | compara | `src/components/pedidos/TriagemRecebimentoCard.tsx` |
| `situacao` | `sem-espelho` | compara, escreve | `src/pages/catalogo-produtos/CatalogoProdutos.tsx`<br>`src/pages/catalogo-produtos/espelhoDoGifts.ts` |
| `situacao` | `sem_permissao` | compara, escreve | `src/features/aprovacoes/decidirSolicitacao.ts`<br>`src/features/solicitacoes/hooks/useSolicitacoes.ts`<br>`src/pages/kanban/KanbanWorkflow.tsx` |
| `overall_status` | `COMPLIANT` | escreve | `src/services/rlsAuditService.ts` |
| `overall_status` | `NON_COMPLIANT` | compara | `src/components/auditoria/RlsCompliancePanel.tsx` |
| `status` | `AGUARDANDO_COTACAO` | compara, escreve | `src/components/compras/SolicitacaoCard.tsx`<br>`src/types/legacyTypes.ts` |
| `status` | `Critico` | compara | `src/components/compras/SourcingHistoryConsole.tsx` |
| `status` | `EM_COTACAO` | compara | `src/components/compras/SolicitacaoCard.tsx` |
| `status` | `EM_TRANSITO` | compara | `src/pages/acompanhamento/Acompanhamento.tsx` |
| `status` | `ENTREGUE` | compara | `src/components/compras/SolicitacaoCard.tsx`<br>`src/components/compras/SolicitacaoKanban.tsx` |
| `status` | `FORNECEDOR_SELECIONADO` | compara | `src/components/compras/SolicitacaoCard.tsx` |
| `status` | `Otimizado` | compara, escreve | `src/components/compras/SourcingHistoryConsole.tsx`<br>`src/lib/sourcingAnalytics.ts` |
| `status` | `PARCIAL` | compara | `src/components/compras/KanbanBoard.tsx` |
| `status` | `PENDENTE` | escreve | `src/types/legacyTypes.ts` |
| `status` | `PROCESSING` | escreve | `supabase/functions/spot-api/index.ts` |
| `status` | `SUBSCRIBED` | compara | `src/features/layout/components/SupplierChat.tsx` |
| `status` | `Status` | escreve | `src/pages/pagamentos/trilhaFinanceira.ts` |
| `status` | `aberto` | filtra | `src/features/cotacoes/hooks/usePedidosDeCotacao.ts` |
| `status` | `aceito` | escreve | `src/pages/recompra/RecompraInteligente.tsx` |
| `status` | `active` | compara, escreve, filtra | `src/components/compras/ContractDetailsModal.tsx`<br>`src/hooks/useExecutiveDashboardData.ts`<br>`src/pages/contratos/Contratos.tsx`<br>`src/pages/portal-fornecedor/PortalFornecedor.tsx`<br>`supabase/functions/check-expiry-alerts/contractExpiry_test.ts`<br>… +2 |
| `status` | `agendado` | compara | `src/components/pagamentos/PagamentoMobileCard.tsx`<br>`src/lib/pedidoPagamento.ts`<br>`src/pages/pagamentos/Pagamentos.tsx` |
| `status` | `analisando` | escreve | `src/features/cotacoes/hooks/useCotacoes.ts` |
| `status` | `applied` | compara, escreve, filtra | `src/components/compras/contract/ContractPenaltiesTab.tsx`<br>`src/components/compras/contract/contractPenaltyActions.ts`<br>`supabase/functions/generate-contract-pdf/index.ts` |
| `status` | `approved` | compara, escreve, filtra | `src/components/security/PasswordResetRequestsPanel.tsx`<br>`src/features/solicitacoes/fluxoAprovacao.ts`<br>`src/hooks/useApprovalWorkflow.ts`<br>`src/hooks/usePasswordResetRequests.ts`<br>`src/pages/aprovacoes/aprovacoesData.ts`<br>… +2 |
| `status` | `aprovada` | compara, escreve | `src/components/compras/NovaSolicitacaoModal.tsx`<br>`src/features/aprovacoes/decidirSolicitacao.ts`<br>`src/features/pedidos/hooks/usePedidos.ts`<br>`src/features/solicitacoes/fluxoAprovacao.ts`<br>`src/features/solicitacoes/hooks/useSolicitacoes.ts`<br>… +7 |
| `status` | `aprovado` | compara, escreve, filtra | `src/components/compras/OrderPreviewModal.tsx`<br>`src/components/pedidos/PedidoMobileCard.tsx`<br>`src/features/solicitacoes/fluxoAprovacao.ts`<br>`src/lib/pedidoPagamento.ts`<br>`src/pages/documentos/DocumentosFiscais.tsx`<br>… +3 |
| `status` | `atencao` | compara, escreve | `src/pages/acompanhamento/Acompanhamento.tsx`<br>`src/pages/acompanhamento/AcompanhamentoHelpers.ts` |
| `status` | `ativo` | compara, escreve, filtra | `src/components/compras/ContractModal.tsx`<br>`src/components/compras/DashboardInsights.tsx`<br>`src/components/compras/PriceComparator.tsx`<br>`src/components/compras/RiskHeatMap.tsx`<br>`src/components/compras/SupplierAlertsPanel.tsx`<br>… +23 |
| `status` | `atrasado` | compara, escreve | `src/lib/pedidoPagamento.ts`<br>`src/pages/acompanhamento/Acompanhamento.tsx`<br>`src/pages/acompanhamento/AcompanhamentoHelpers.ts`<br>`src/pages/pedidos/pedidosHelpers.ts`<br>`supabase/functions/check-expiry-alerts/index.ts`<br>… +1 |
| `status` | `attempt` | escreve | `supabase/functions/spot-api/index.ts` |
| `status` | `atual` | compara | `src/components/compras/EnhancedPedidoTimeline.tsx`<br>`src/components/compras/PedidoTimeline.tsx` |
| `status` | `authorized` | compara | `src/pages/admin/FiscalDashboard.tsx` |
| `status` | `auto_resolved` | compara | `src/pages/admin/HealthDashboard.tsx` |
| `status` | `awarded` | compara, escreve | `src/hooks/useSourcingWorkflow.ts`<br>`src/pages/sourcing/RFxDetails.tsx`<br>`src/pages/sourcing/Sourcing.tsx` |
| `status` | `backlog` | compara, escreve | `src/pages/admin/SourcingPipeline.tsx`<br>`src/pages/admin/SourcingPipelineDialogs.tsx` |
| `status` | `buscando` | compara | `src/components/compras/BuscaAutomatica.tsx` |
| `status` | `cancelada` | compara, escreve | `src/components/compras/PurchaseClimateWidget.tsx`<br>`src/lib/kanbanSla.ts`<br>`src/pages/licitacoes/LicitacaoDetailDialog.tsx`<br>`supabase/migrations/20260512142511_3e8db5bf-b32f-40a8-8fd9-7c7ddecc09de.sql`<br>`supabase/migrations/20261113122251_fix_gatilhos_solicitacao_pagamento_orcamento.sql`<br>… +1 |
| `status` | `cancelado` | compara, filtra | `src/components/pagamentos/PagamentoFinancialDashboard.tsx`<br>`src/components/pedidos/PedidoMobileCard.tsx`<br>`src/components/pedidos/SolicitarPagamentoDialog.tsx`<br>`src/lib/pedidoPagamento.ts`<br>`src/pages/gerar-ordem/gerarOrdemHelpers.ts`<br>… +4 |
| `status` | `cancelled` | compara, escreve | `src/components/compras/BulkPlanningConsole.tsx`<br>`src/hooks/useSourcingPipeline.ts`<br>`src/pages/admin/SourcingPipeline.tsx`<br>`src/pages/admin/WorkflowAdmin.tsx`<br>`src/pages/admin/punchoutSessions.ts`<br>… +5 |
| `status` | `completed` | compara, escreve | `src/components/compras/BulkPlanningConsole.tsx`<br>`src/components/compras/StatusTimeline.tsx`<br>`src/components/settings/TourSettingsPanel.tsx`<br>`src/components/ui/indicators/StepAndHealth.tsx`<br>`src/hooks/usePasswordResetRequests.ts`<br>… +4 |
| `status` | `concluida` | compara, escreve | `src/components/compras/PurchaseClimateWidget.tsx`<br>`src/components/compras/SolicitacaoCard.tsx`<br>`src/hooks/useDevolucoes.ts`<br>`src/lib/kanbanSla.ts`<br>`src/pages/devolucoes/DevolucoesModals.tsx`<br>… +1 |
| `status` | `concluido` | compara, escreve | `src/components/compras/EnhancedPedidoTimeline.tsx`<br>`src/components/compras/PedidoTimeline.tsx`<br>`src/components/compras/timeline/timelineConfig.ts` |
| `status` | `connecting` | compara | `src/components/ui/indicators/MiscIndicators.tsx` |
| `status` | `contested` | compara | `src/components/compras/contract/contractPenaltyActions.ts` |
| `status` | `credito_emitido` | compara, escreve | `src/hooks/useDevolucoes.ts`<br>`src/pages/devolucoes/DevolucoesModals.tsx` |
| `status` | `critical` | compara, escreve | `src/components/compras/AdvancedProcurementKPIs.tsx`<br>`src/components/compras/BuyerPerformanceAlerts.tsx`<br>`src/components/compras/PendingApprovalsList.tsx`<br>`src/components/compras/PurchaseClimateWidget.tsx`<br>`src/components/compras/pending-approvals/pendingApprovalsData.ts`<br>… +4 |
| `status` | `critico` | compara, escreve | `src/pages/acompanhamento/Acompanhamento.tsx`<br>`src/pages/acompanhamento/AcompanhamentoHelpers.ts` |
| `status` | `current` | compara | `src/components/compras/StatusTimeline.tsx`<br>`src/components/ui/indicators/StepAndHealth.tsx` |
| `status` | `dead` | compara | `src/pages/admin/filaEventos.ts` |
| `status` | `declined` | compara, filtra | `src/hooks/useSourcingWorkflow.ts`<br>`src/pages/portal/PortalConvite.tsx`<br>`src/pages/portal/PortalConvites.tsx`<br>`src/pages/sourcing/AuctionRoom.tsx`<br>`src/pages/sourcing/RFxDetails.tsx` |
| `status` | `degraded` | compara | `src/components/ui/indicators/StepAndHealth.tsx` |
| `status` | `delayed` | compara | `src/components/compras/DeliveryCalendar.tsx`<br>`src/components/compras/delivery-calendar/deliveryCalendarHelpers.ts` |
| `status` | `delivered` | compara, escreve | `src/components/compras/SourcingHistoryConsole.tsx`<br>`src/components/compras/delivery-calendar/deliveryCalendarHelpers.ts`<br>`src/hooks/usePurchaseHistory.ts`<br>`src/pages/admin/HealthDashboard.tsx`<br>`src/pages/admin/filaEventos.ts`<br>… +6 |
| `status` | `denied` | compara | `src/pages/admin/FiscalDashboard.tsx` |
| `status` | `descartada` | escreve | `src/hooks/useWorkflowDLQ.ts` |
| `status` | `descartado` | escreve | `src/pages/recompra/RecompraInteligente.tsx` |
| `status` | `down` | compara | `src/components/ui/indicators/StepAndHealth.tsx` |
| `status` | `draft` | compara, escreve | `src/components/compras/ContractModal.tsx`<br>`src/pages/sourcing/AcessoPortalCard.tsx`<br>`src/pages/sourcing/RFxDetails.tsx`<br>`src/pages/sourcing/Sourcing.tsx`<br>`supabase/functions/portal-fornecedor-convite/acoes.ts`<br>… +1 |
| `status` | `em_andamento` | compara, escreve | `src/pages/gerar-ordem/GerarOrdem.tsx`<br>`src/pages/licitacoes/LicitacaoDetailDialog.tsx` |
| `status` | `em_cotacao` | compara, filtra | `src/components/compras/NovaSolicitacaoModal.tsx`<br>`src/pages/negociacao-ia/NegociacaoIA.tsx`<br>`src/pages/solicitacoes/Solicitacoes.tsx` |
| `status` | `em_transito` | compara, escreve | `src/components/compras/delivery-calendar/deliveryCalendarHelpers.ts`<br>`src/components/pedidos/PedidoMobileCard.tsx`<br>`src/hooks/useDevolucoes.ts`<br>`src/pages/devolucoes/DevolucoesModals.tsx` |
| `status` | `empty` | compara, escreve | `src/pages/admin/DependencyHealth.tsx`<br>`supabase/functions/dependency-health/index.ts` |
| `status` | `encerrada` | compara, escreve | `src/pages/licitacoes/LicitacaoDetailDialog.tsx` |
| `status` | `encontrado` | compara, escreve | `src/components/compras/BuscaAutomatica.tsx`<br>`src/pages/cotacao/cotacaoHelpers.ts` |
| `status` | `entregue` | compara, escreve, filtra | `src/components/compras/PurchaseClimateWidget.tsx`<br>`src/components/compras/RiskHeatMap.tsx`<br>`src/components/compras/SupplierAlertsPanel.tsx`<br>`src/components/compras/SupplierRankingPanel.tsx`<br>`src/components/compras/delivery-calendar/deliveryCalendarHelpers.ts`<br>… +20 |
| `status` | `enviado` | compara | `src/components/pedidos/PedidoMobileCard.tsx` |
| `status` | `erro` | compara | `src/components/compras/EnhancedPedidoTimeline.tsx` |
| `status` | `error` | compara, escreve | `src/components/ui/indicators/StepAndHealth.tsx`<br>`src/pages/admin/DependencyHealth.tsx`<br>`src/pages/admin/FiscalDashboard.tsx`<br>`src/pages/admin/ScanRunsSlaCard.tsx`<br>`src/pages/admin/ScimProvisioningLog.tsx`<br>… +12 |
| `status` | `evaluation` | compara | `src/pages/sourcing/RFxDetails.tsx`<br>`src/pages/sourcing/Sourcing.tsx` |
| `status` | `execution` | compara | `src/pages/admin/SourcingPipeline.tsx` |
| `status` | `exhausted` | compara, escreve | `supabase/functions/alert-dispatcher/dispatchStatus.ts` |
| `status` | `expirada` | compara, escreve | `src/features/cotacoes/hooks/useCotacoes.ts`<br>`src/pages/cotacao/Cotacao.tsx`<br>`supabase/functions/check-expiry-alerts/index.ts` |
| `status` | `expired` | compara | `src/components/compras/DigitalSignature.tsx`<br>`src/pages/portal-fornecedor/PortalFornecedor.tsx`<br>`src/pages/portal/PortalConvite.tsx`<br>`src/pages/sourcing/AuctionRoom.tsx` |
| `status` | `failed` | compara, escreve | `src/pages/admin/ERPConnections.tsx`<br>`src/pages/admin/FiscalDashboard.tsx`<br>`src/pages/admin/ScanRunsSlaCard.tsx`<br>`src/pages/documentos/DocumentosFiscais.tsx`<br>`supabase/functions/_shared/idempotency.ts`<br>… +2 |
| `status` | `finalizada` | compara | `supabase/migrations/20260512142511_3e8db5bf-b32f-40a8-8fd9-7c7ddecc09de.sql`<br>`supabase/migrations/20261113122251_fix_gatilhos_solicitacao_pagamento_orcamento.sql`<br>`supabase/rollbacks/20261128230000_revert_fix_orcamento_comprometido_utilizado.sql` |
| `status` | `healthy` | compara, escreve | `src/components/compras/SupplierRiskAnalysis.tsx`<br>`src/components/ui/indicators/StepAndHealth.tsx` |
| `status` | `homologada` | compara, escreve | `src/hooks/useLicitacoes.ts`<br>`src/pages/licitacoes/LicitacaoDetailDialog.tsx`<br>`src/pages/licitacoes/Licitacoes.tsx` |
| `status` | `idle` | compara, escreve | `src/components/compras/BuscaAutomatica.tsx` |
| `status` | `implementation` | compara | `src/pages/admin/SourcingPipeline.tsx` |
| `status` | `in_progress` | compara | `src/components/compras/ActiveSourcingWidget.tsx`<br>`src/pages/admin/DependencyHealth.tsx`<br>`src/pages/portal/PortalConvite.tsx`<br>`src/pages/sourcing/AuctionRoom.tsx`<br>`src/pages/sourcing/RFxDetails.tsx`<br>… +1 |
| `status` | `in_transit` | compara | `src/components/compras/DeliveryCalendar.tsx`<br>`src/components/compras/delivery-calendar/deliveryCalendarHelpers.ts` |
| `status` | `ja_tem_acesso` | compara, escreve | `src/pages/sourcing/AcessoPortalCard.tsx`<br>`supabase/functions/portal-fornecedor-convite/acoes.ts`<br>`supabase/functions/portal-fornecedor-convite/index.ts` |
| `status` | `ja_tem_senha` | compara, escreve | `src/pages/portal/PortalEntrar.tsx`<br>`supabase/functions/portal-fornecedor-convite/acoes.ts` |
| `status` | `link` | escreve | `src/pages/sourcing/AcessoPortalCard.tsx`<br>`supabase/functions/portal-fornecedor-convite/acoes.ts`<br>`supabase/functions/portal-fornecedor-convite/index.ts` |
| `status` | `matched` | compara, escreve | `src/pages/documentos/DocumentosFiscais.tsx`<br>`src/pages/documentos/conciliacaoFiscal.ts` |
| `status` | `morto` | compara | `src/pages/admin/FilaEventosPanel.tsx`<br>`supabase/functions/_shared/promo-tarefas/eventos.ts` |
| `status` | `negotiation` | compara | `src/pages/admin/SourcingPipeline.tsx` |
| `status` | `no_prazo` | compara, escreve | `src/pages/acompanhamento/Acompanhamento.tsx`<br>`src/pages/acompanhamento/AcompanhamentoHelpers.ts` |
| `status` | `no_subscribers` | escreve | `supabase/functions/alert-dispatcher/dispatchStatus.ts` |
| `status` | `normal` | escreve | `src/components/compras/pending-approvals/pendingApprovalsData.ts` |
| `status` | `number` | compara | `src/hooks/useXbzIntegration.ts` |
| `status` | `ok` | compara, escreve | `src/components/compras/SLADistributionChart.tsx`<br>`src/pages/admin/DependencyHealth.tsx`<br>`src/pages/admin/ScanRunsSlaCard.tsx`<br>`src/pages/portal/PortalEntrar.tsx`<br>`supabase/functions/dependency-health/index.ts`<br>… +4 |
| `status` | `online` | compara, escreve | `src/components/ui/indicators/MiscIndicators.tsx` |
| `status` | `opened` | compara, escreve, filtra | `src/pages/admin/punchoutSessions.ts`<br>`supabase/functions/punchout-receive/index.ts`<br>`supabase/functions/punchout-setup/index.ts` |
| `status` | `overdue` | compara, escreve | `src/components/compras/PendingApprovalsList.tsx`<br>`src/components/compras/pending-approvals/pendingApprovalsData.ts` |
| `status` | `pago` | compara | `src/components/pagamentos/PagamentoAdvancedFilters.tsx`<br>`src/components/pagamentos/PagamentoAdvancedKPIs.tsx`<br>`src/components/pagamentos/PagamentoDetailModal.tsx`<br>`src/components/pagamentos/PagamentoMobileCard.tsx`<br>`src/lib/pedidoPagamento.ts`<br>… +6 |
| `status` | `parcial` | compara | `src/lib/pedidoPagamento.ts`<br>`src/pages/recebimento/RecebimentoOffline.tsx` |
| `status` | `partial` | compara | `src/pages/admin/HealthDashboard.tsx` |
| `status` | `pendente` | compara, escreve, filtra | `src/components/compras/BulkPlanningConsole.tsx`<br>`src/components/compras/EnhancedPedidoTimeline.tsx`<br>`src/components/compras/PedidoTimeline.tsx`<br>`src/components/mobile/BottomNavigation.tsx`<br>`src/components/pagamentos/PagamentoMobileCard.tsx`<br>… +17 |
| `status` | `pending` | compara, escreve, filtra | `src/components/compras/CriticalAlertsBar.tsx`<br>`src/components/compras/DigitalSignature.tsx`<br>`src/components/compras/PendingApprovalsList.tsx`<br>`src/components/compras/contract/ContractPenaltiesTab.tsx`<br>`src/components/compras/contract/contractPenaltyActions.ts`<br>… +23 |
| `status` | `planning` | compara | `src/pages/admin/SourcingPipeline.tsx` |
| `status` | `processed` | compara, escreve, filtra | `supabase/functions/_shared/idempotency.ts`<br>`supabase/functions/receive-os-sync/index.ts` |
| `status` | `processing` | compara, escreve | `src/components/ui/indicators/StatusIndicator.tsx`<br>`src/pages/historico/HistoricoHelpers.tsx` |
| `status` | `publicada` | compara, escreve | `src/pages/licitacoes/LicitacaoDetailDialog.tsx` |
| `status` | `published` | compara, escreve | `src/components/compras/ActiveSourcingWidget.tsx`<br>`src/pages/portal/PortalConvite.tsx`<br>`src/pages/sourcing/RFxCreate.tsx`<br>`src/pages/sourcing/RFxDetails.tsx`<br>`src/pages/sourcing/Sourcing.tsx`<br>… +1 |
| `status` | `pulada` | compara | `src/features/solicitacoes/fluxoAprovacao.ts` |
| `status` | `pulado` | compara | `src/features/solicitacoes/fluxoAprovacao.ts` |
| `status` | `queued` | compara, escreve | `src/pages/admin/DependencyHealth.tsx`<br>`supabase/functions/dependency-health/index.ts` |
| `status` | `quota_blocked` | escreve, filtra | `supabase/functions/spot-api/index.ts` |
| `status` | `rascunho` | compara, escreve | `src/pages/licitacoes/LicitacaoDetailDialog.tsx`<br>`supabase/functions/punchout-receive/solicitation.ts` |
| `status` | `read` | compara, escreve | `src/features/layout/components/SupplierChat.tsx`<br>`src/features/layout/components/chat/MessageBubble.tsx` |
| `status` | `recebida_fornecedor` | compara, escreve | `src/lib/devolucaoAceite.ts`<br>`src/pages/devolucoes/DevolucoesModals.tsx` |
| `status` | `recebido` | compara | `src/components/compras/PurchaseClimateWidget.tsx`<br>`src/components/compras/delivery-calendar/deliveryCalendarHelpers.ts` |
| `status` | `rejected` | compara, escreve | `src/components/compras/DigitalSignature.tsx`<br>`src/features/solicitacoes/fluxoAprovacao.ts`<br>`src/hooks/useApprovalWorkflow.ts`<br>`src/hooks/usePasswordResetRequests.ts`<br>`src/hooks/useSupplierQualification.ts`<br>… +5 |
| `status` | `rejeitada` | compara, escreve | `src/features/cotacoes/hooks/useCotacoes.ts`<br>`src/features/solicitacoes/fluxoAprovacao.ts`<br>`src/features/solicitacoes/hooks/useSolicitacoes.ts`<br>`src/hooks/useApprovalWorkflow.ts`<br>`src/pages/devolucoes/DevolucoesModals.tsx`<br>… +4 |
| `status` | `rejeitado` | compara | `src/features/solicitacoes/fluxoAprovacao.ts` |
| `status` | `reposicao_enviada` | escreve | `src/pages/devolucoes/DevolucoesModals.tsx` |
| `status` | `retrying` | compara | `src/pages/admin/filaEventos.ts` |
| `status` | `returned` | compara | `src/hooks/usePurchaseHistory.ts` |
| `status` | `revogado` | escreve | `supabase/functions/portal-fornecedor-convite/acoes.ts`<br>`supabase/functions/portal-fornecedor-convite/index.ts` |
| `status` | `running` | escreve, filtra | `src/pages/admin/WorkflowAdmin.tsx`<br>`supabase/functions/workflow-engine/index.ts` |
| `status` | `scheduled` | compara, escreve | `src/components/compras/delivery-calendar/deliveryCalendarHelpers.ts` |
| `status` | `searching` | compara | `src/components/compras/BuscaAutomatica.tsx` |
| `status` | `sem_prazo` | escreve | `src/pages/acompanhamento/AcompanhamentoHelpers.ts` |
| `status` | `sent` | compara, escreve | `src/features/layout/components/chat/ChatArea.tsx`<br>`src/features/layout/components/chat/MessageBubble.tsx`<br>`src/pages/admin/FiscalDashboard.tsx`<br>`src/pages/documentos/DocumentosFiscais.tsx` |
| `status` | `signed` | compara | `src/components/compras/DigitalSignature.tsx` |
| `status` | `skipped` | compara, escreve | `src/components/settings/TourSettingsPanel.tsx`<br>`src/features/solicitacoes/fluxoAprovacao.ts`<br>`src/hooks/useApprovalWorkflow.ts`<br>`src/pages/admin/DependencyHealth.tsx`<br>`supabase/functions/check-approval-escalations/index.ts`<br>… +1 |
| `status` | `slow` | compara | `supabase/functions/external-db-bridge/index.ts` |
| `status` | `solicitada` | escreve | `src/hooks/useDevolucoes.ts`<br>`src/pages/devolucoes/DevolucoesModals.tsx` |
| `status` | `string` | compara | `src/pages/catalogo-xbz/xbzEspelho.ts` |
| `status` | `submitted` | compara, escreve | `src/hooks/useSourcingWorkflow.ts`<br>`src/pages/portal/PortalConvites.tsx` |
| `status` | `succeeded` | compara | `supabase/migrations/20260711183343_43dc2b31-4f1c-4e2d-bea9-1da967fe29e5.sql` |
| `status` | `success` | compara, escreve, filtra | `src/components/compras/AdvancedProcurementKPIs.tsx`<br>`src/pages/acompanhamento/Acompanhamento.tsx`<br>`src/pages/admin-telemetria/AdminTelemetria.tsx`<br>`src/pages/admin/ERPConnections.tsx`<br>`src/pages/admin/scimProvisioningLog.ts`<br>… +14 |
| `status` | `sucess` | compara | `src/pages/acompanhamento/Acompanhamento.tsx` |
| `status` | `sucesso` | compara | `src/pages/acompanhamento/Acompanhamento.tsx` |
| `status` | `sugerido` | escreve, filtra | `src/pages/recompra/RecompraInteligente.tsx` |
| `status` | `suppressed_dedup` | compara, escreve | `src/pages/admin/HealthDashboard.tsx`<br>`supabase/functions/alert-dispatcher/index.ts` |
| `status` | `todas` | compara | `src/features/solicitacoes/hooks/useSolicitacoes.ts` |
| `status` | `todos` | compara, escreve | `src/components/pagamentos/PagamentoAdvancedFilters.tsx`<br>`src/features/cotacoes/hooks/useCotacoes.ts`<br>`src/features/pedidos/hooks/usePedidos.ts`<br>`src/hooks/useDevolucoes.ts`<br>`src/hooks/useFornecedores.ts`<br>… +2 |
| `status` | `unknown` | compara | `src/pages/admin/DependencyHealth.tsx` |
| `status` | `unmatched` | escreve | `src/pages/documentos/conciliacaoFiscal.ts` |
| `status` | `upcoming` | compara, escreve | `src/components/compras/StatusTimeline.tsx` |
| `status` | `utilizado` | escreve | `src/lib/creditoFornecedor.ts` |
| `status` | `valid` | escreve, filtra | `src/hooks/useSourcingWorkflow.ts` |
| `status` | `validada` | compara, escreve | `src/pages/documentos/DocumentosFiscais.tsx`<br>`src/pages/documentos/RevisaoDocumentoFiscalDialog.tsx` |
| `status` | `vencedora` | escreve | `src/hooks/useLicitacoes.ts` |
| `status` | `verified` | compara | `src/hooks/useMFA.ts` |
| `status` | `very_slow` | compara | `supabase/functions/external-db-bridge/index.ts` |
| `status` | `waived` | compara | `src/components/compras/ContractDetailsModal.tsx` |
| `status` | `warning` | compara, escreve | `src/components/compras/AdvancedProcurementKPIs.tsx`<br>`src/components/compras/PurchaseClimateWidget.tsx`<br>`src/components/compras/SLADistributionChart.tsx`<br>`src/pages/buyer/BuyerPerformanceDashboard.tsx`<br>`src/pages/buyer/buyerDashboardHelpers.tsx`<br>… +2 |
| `tipo` | `DISTRIBUIDORA` | compara | `src/pages/fornecedores/Fornecedores.tsx` |
| `tipo` | `IMPORTADORA` | compara, escreve | `src/components/fornecedores/FornecedorMobileCard.tsx`<br>`src/pages/cotacao/cotacaoHelpers.ts`<br>`src/pages/fornecedores/Fornecedores.tsx`<br>`src/pages/fornecedores/fornecedorHelpers.ts`<br>`src/types/legacyTypes.ts` |
| `tipo` | `PE_LISO` | escreve | `src/components/compras/NovaSolicitacaoModal.tsx`<br>`src/types/legacyTypes.ts` |
| `tipo` | `ajuste` | compara, escreve | `src/pages/estoque/GestaoEstoque.tsx`<br>`src/pages/estoque/movimentacaoEstoque.ts` |
| `tipo` | `auction` | compara | `src/pages/sourcing/AcessoPortalCard.tsx` |
| `tipo` | `bloqueado` | escreve | `src/features/layout/destinoNotificacao.ts` |
| `tipo` | `comercial` | compara, escreve | `src/features/cotacoes/hooks/useCotacoesComerciais.ts`<br>`src/pages/cotacao/CotacoesComerciais.tsx`<br>`src/pages/cotacao/cotacaoComercial.ts`<br>`supabase/functions/sincronizar-cadastros-singu/contatos.ts` |
| `tipo` | `corporativo` | compara | `supabase/functions/sincronizar-cadastros-singu/contatos.ts` |
| `tipo` | `credito_devolucao` | compara, escreve | `src/hooks/useDevolucoes.ts`<br>`src/pages/devolucoes/Devolucoes.tsx` |
| `tipo` | `date` | compara | `src/pages/portal/FormularioProposta.tsx`<br>`src/pages/sourcing/RespostasDaProposta.tsx` |
| `tipo` | `devolucao` | escreve | `src/pages/devolucoes/DevolucoesModals.tsx` |
| `tipo` | `entrada` | compara, escreve | `src/hooks/useDevolucoes.ts`<br>`src/hooks/useEstoque.ts`<br>`src/pages/estoque/GestaoEstoque.tsx`<br>`src/pages/estoque/movimentacaoEstoque.ts`<br>`src/pages/recebimento/entradaEstoque.ts` |
| `tipo` | `externo` | compara, escreve | `src/features/layout/components/RealNotificationCenter.tsx`<br>`src/features/layout/destinoNotificacao.ts` |
| `tipo` | `file` | compara | `src/pages/portal/FormularioProposta.tsx` |
| `tipo` | `financeiro` | compara | `supabase/functions/sincronizar-cadastros-singu/contatos.ts` |
| `tipo` | `garantia` | compara | `src/pages/devolucoes/Devolucoes.tsx`<br>`src/pages/devolucoes/DevolucoesModals.tsx` |
| `tipo` | `internacional` | compara | `src/pages/cotacao/cotacaoHelpers.ts`<br>`src/pages/fornecedores/fornecedorHelpers.ts` |
| `tipo` | `interno` | compara, escreve | `src/features/layout/components/RealNotificationCenter.tsx`<br>`src/features/layout/destinoNotificacao.ts` |
| `tipo` | `local` | compara | `src/pages/cotacao/cotacaoHelpers.ts`<br>`src/pages/fornecedores/fornecedorHelpers.ts` |
| `tipo` | `material` | compara, escreve | `src/lib/solicitacoesHelpers.ts`<br>`supabase/functions/punchout-receive/solicitation.ts`<br>`supabase/functions/receive-os-sync/mapping.ts` |
| `tipo` | `melhor_tecnica` | compara | `src/pages/licitacoes/licitacaoScore.ts` |
| `tipo` | `menor_preco` | escreve | `src/pages/licitacoes/Licitacoes.tsx` |
| `tipo` | `multi_choice` | compara | `src/pages/portal/FormularioProposta.tsx` |
| `tipo` | `nacional` | compara | `src/hooks/useFornecedores.ts` |
| `tipo` | `number` | compara | `src/pages/portal/FormularioProposta.tsx` |
| `tipo` | `produto` | escreve | `src/pages/acompanhamento/Acompanhamento.tsx`<br>`src/pages/gerar-ordem/GerarOrdem.tsx` |
| `tipo` | `release` | compara | `src/pages/configuracoes/ExtratoCentroCustoDialog.tsx` |
| `tipo` | `rfi` | escreve | `src/hooks/usePortalConvites.ts` |
| `tipo` | `sac` | compara | `supabase/functions/sincronizar-cadastros-singu/contatos.ts` |
| `tipo` | `saida` | compara, escreve | `src/pages/estoque/GestaoEstoque.tsx`<br>`src/pages/estoque/movimentacaoEstoque.ts` |
| `tipo` | `servico` | compara | `src/lib/solicitacoesHelpers.ts` |
| `tipo` | `servico_gravacao` | compara | `src/features/cotacoes/hooks/useCotacoesComerciais.ts`<br>`src/pages/cotacao/cotacaoComercial.ts` |
| … +56 linhas — lista completa em `context.json` | | | |

### E.4 Enums e listas de valores

| Nome | Valores | Onde |
|---|---|---|
| audit_action_type | `create`, `update`, `delete` | banco |
| audit_entity_type | `solicitacao`, `cotacao`, `pedido`, `pagamento`, `fornecedor`, `usuario`, `configuracao`, `relatorio` | banco |
| app_role | `admin`, `coordinator`, `buyer`, `finance`, `viewer` | banco |
| sourcing_type | `rfi`, `rfp`, `rfq`, `auction` | banco |
| sourcing_status | `draft`, `published`, `in_progress`, `evaluation`, `awarded`, `cancelled` | banco |
| invitation_status | `pending`, `viewed`, `declined`, `submitted`, `expired` | banco |
| question_type | `text`, `number`, `single_choice`, `multi_choice`, `file`, `date` | banco |
| bid_status | `valid`, `rejected`, `withdrawn`, `winning` | banco |
| audit_event_type | `create`, `update`, `delete`, `approve`, `reject`, `auth`, `security`, `export` | banco |
| tenant_status | `active`, `suspended`, `trial`, `churned` | banco |
| sourcing_project_status | `backlog`, `planning`, `execution`, `negotiation`, `implementation`, `completed`, `cancelled` | banco |
| saving_type | `negotiated`, `avoidance`, `process`, `specification` | banco |
| workflow_node_type | `start`, `end`, `approval`, `condition`, `action`, `delay` | banco |
| workflow_status | `pending`, `running`, `completed`, `failed`, `cancelled` | banco |
| tipo_produto_enum | `importado`, `fabricado`, `personalizado` | banco |
| status_producao_enum | `pendente`, `primeira_peca`, `em_producao`, `personalizando`, `concluido` | banco |
| log_level | `info`, `warn`, `error`, `debug` | banco |
| regime_tributario | `simples_nacional`, `lucro_presumido`, `lucro_real`, `mei` | banco |
| GravidadeDrift | ok \| medio \| alto | `src/components/auditoria/securityDefinerDrift.ts` |
| Nivel | ok \| atencao \| critico | `src/components/compras/prazoAceiteFornecedor.ts` |
| KpiColor | emerald \| orange \| blue \| purple \| green \| cyan \| red \| indigo \| teal \| violet \| fuchsia | `src/components/compras/enhanced-kpi/EnhancedKpiHelpers.tsx` |
| SortOption | prazo \| valor \| data | `src/components/compras/pending-approvals/pendingApprovalsData.ts` |
| FilterStatus | all \| urgente \| escalado \| normal | `src/components/compras/pending-approvals/pendingApprovalsData.ts` |
| SlaPeriod | 3m \| 6m \| 12m | `src/components/compras/sla-analysis/useSupplierSlaData.ts` |
| SituacaoDoValor | igual \| a_menor \| a_maior | `src/components/pedidos/diferencaDoComprovante.ts` |
| RolePermissionRole | admin \| buyer \| coordinator \| finance \| viewer | `src/components/security/permissionChanges.ts` |
| BucketVencimento | vencido \| vence_1d \| vence_7d \| vence_30d \| ok \| sem_prazo | `src/components/security/secretRotation.ts` |
| CelebrationType | success \| achievement \| milestone \| streak \| level-up \| purchase \| savings \| record \| first-time | `src/components/ui/celebration-particles.tsx` |
| StatusType | pending \| processing \| approved \| completed \| cancelled \| error \| warning \| info \| draft \| active \| inactive \| success \| neutral | `src/components/ui/indicators/StatusIndicator.tsx` |
| PapelAprovadorCompra | assistente \| coordenador_compras \| diretor | `src/features/aprovacoes/alcadaSolicitacao.ts` |
| MotivoDaAlcada | ate_limite_auto_aprovacao \| evento_ate_limite \| pedido_repetido_preco_estavel \| faixa_assistente_e_coordenador \| faixa_coordenador \| faixa_coordenador_e_diretor \| acima_do_limite_do_diretor | `src/features/aprovacoes/alcadaSolicitacao.ts` |
| DecisaoSolicitacao | aprovada \| rejeitada | `src/features/aprovacoes/decidirSolicitacao.ts` |
| AppRole | admin \| diretor \| coordinator \| assistente \| buyer \| finance \| viewer \| supplier | `src/features/auth/types/authRoles.ts` |
| TIPOS_COMERCIAIS_DB | 'comercial', 'servico_gravacao' | `src/features/cotacoes/hooks/useCotacoesComerciais.ts` |
| SearchCategory | all \| pages \| solicitacoes \| pedidos \| fornecedores \| pagamentos \| contratos | `src/features/layout/components/search/searchConfig.ts` |
| TransitionName | fade \| slide-left \| slide-right \| slide-up \| slide-down \| zoom-in \| zoom-out \| flip-x \| flip-y \| parallax \| blur-scale \| none | `src/features/layout/transitions/presets.ts` |
| StatusEtapaAprovacao | concluida \| atual \| pendente \| rejeitada \| pulada | `src/features/solicitacoes/fluxoAprovacao.ts` |
| GrupoProducao | pronta_entrega_liso \| fabricado_liso \| fabricado_personalizado \| gravacao_externa | `src/features/solicitacoes/hooks/useSolicitacoes.ts` |
| TipoDePergunta | text \| number \| single_choice \| multi_choice \| file \| date | `src/features/sourcing/questionario.ts` |
| SEVERIDADES_QUE_EXIGEM_ACAO | 'EMERGENCY', 'CRITICAL', 'HIGH' | `src/hooks/criticalAlertsSeverity.ts` |
| KRALJIC_QUERY_KEY | 'kraljic-matrix-data' | `src/hooks/useCategoryStrategies.ts` |
| CATEGORIAS_ATIVAS_QUERY_KEY | 'categorias-ativas' | `src/hooks/useCategoryStrategies.ts` |
| EnvioComprovante | aguardando_arquivo \| pendente_envio \| enviado | `src/hooks/useComprovantesFornecedor.ts` |
| FeedbackType | success \| error \| warning \| info \| notification \| click \| approval \| rejection | `src/hooks/useFeedback.ts` |
| TipoColeta | interna \| externa | `src/hooks/useLiberarColeta.ts` |
| DESFECHOS | { valor: 'reposicao', rotulo: 'Fornecedor vai repor' }, { valor: 'abatimento', rotulo: 'Ficamos com desconto', desconta: true }, { valor: 'conserto_cobrado', rotulo: 'Consertamos e cobramos', desconta: true }, { valor: 'devolucao', rotulo: 'Peça devolvida' }, { valor: 'aceito_sem_ajuste', rotulo: 'A … | `src/hooks/usePedidoOcorrencias.ts` |
| STATUS_COTACAO_PENDENTE | 'pendente', 'analisando' | `src/hooks/useSidebarBadges.ts` |
| SOURCING_PROJECTS_KEY | 'sourcing-projects' | `src/hooks/useSourcingPipeline.ts` |
| SAVINGS_TRACKER_KEY | 'savings-tracker' | `src/hooks/useSourcingPipeline.ts` |
| WorkflowDLQOperationType | create_workflow \| approve_step \| reject_step \| escalate | `src/hooks/useWorkflowDLQ.ts` |
| DeliveryEventType | delivery \| pickup \| partial | `src/lib/deliveryType.ts` |
| ESTADOS_ACEITE | "aceito", "parcial", "recusado", "avariado" | `src/lib/devolucaoAceite.ts` |
| EventoSeguranca | login \| logout | `src/lib/eventosSeguranca.ts` |
| KanbanSlaStatus | ok \| warning \| critical | `src/lib/kanbanSla.ts` |
| KraljicQuadrant | strategic \| leverage \| bottleneck \| routine | `src/lib/kraljic.ts` |
| RiskLevel | low \| medium \| high \| critical | `src/lib/kraljic.ts` |
| SpendImpact | low \| medium \| high | `src/lib/kraljic.ts` |
| GatilhoParcela | entrada \| triagem_aprovada \| recebimento_conferido \| coleta_liberada | `src/lib/pedidoPagamento.ts` |
| PrioridadePagamento | urgente \| diaria | `src/lib/pedidoPagamento.ts` |
| TipoCompra | fabricado \| liso \| importadora \| gravacao_externa | `src/lib/pedidoPagamento.ts` |
| STATUS_SO_DO_FINANCEIRO | 'aprovado', 'agendado', 'pago', 'parcial' | `src/lib/pedidoPagamento.ts` |
| ProjetoStatus | backlog \| planning \| execution \| negotiation \| implementation \| completed \| cancelled | `src/lib/sourcingPipeline.ts` |
| SavingTipo | negotiated \| avoidance \| process \| specification | `src/lib/sourcingPipeline.ts` |
| PrivateBucket | documentos \| comprovantes \| fiscal-documents | `src/lib/storageFiles.ts` |
| TipoEtapa | start \| end \| approval \| condition \| action \| delay | `src/lib/workflowEtapas.ts` |
| SLAStatus | atrasado \| critico \| atencao \| no_prazo \| entregue \| sem_prazo | `src/pages/acompanhamento/AcompanhamentoHelpers.ts` |
| EstadoRotina | ok \| atencao \| alerta | `src/pages/admin/cronHeartbeats.ts` |
| Nivel | ok \| atencao \| critico | `src/pages/admin/dbHealthSnapshot.ts` |
| StatusSaudeConexao | healthy \| degraded \| down \| checking | `src/pages/admin/erpSaudeConexoes.ts` |
| EstadoDestino | ok \| atencao \| alerta | `src/pages/admin/filaEventos.ts` |
| Nivel | ok \| atencao \| critico | `src/pages/admin/historicoSaudeBanco.ts` |
| SituacaoParticao | ok \| ignorada \| erro | `src/pages/admin/manutencaoParticoes.ts` |
| SeveridadeSessao | ok \| falha \| aberta \| neutra | `src/pages/admin/punchoutSessions.ts` |
| PAPEIS_ATRIBUIVEIS | 'admin', 'diretor', 'coordinator', 'assistente', 'buyer', 'finance', 'viewer' | `src/pages/admin/usuariosAdmin.ts` |
| SeveridadeEvento | falha \| pendente \| ok | `src/pages/admin/webhookEvents.ts` |
| FiltroEvento | todos \| falha \| pendente | `src/pages/admin/webhookEvents.ts` |
| SeverityFilter | all \| slow \| very_slow \| error | `src/pages/admin-telemetria/telemetriaHelpers.ts` |
| TimeFilter | 1h \| 6h \| 24h \| 7d \| custom | `src/pages/admin-telemetria/telemetriaHelpers.ts` |
| SituacaoDoEspelho | sem-espelho \| nunca \| atrasado \| em-dia | `src/pages/catalogo-produtos/espelhoDoGifts.ts` |
| CacheFreshness | fresh \| stale \| missing | `src/pages/catalogo-spot/useSpotCatalog.ts` |
| FiltroResultadoLog | todos \| sucesso \| erro | `src/pages/catalogo-xbz/xbzAuditoria.ts` |
| FiltroPagamentoEspelho | todos \| pago \| pendente | `src/pages/catalogo-xbz/xbzEspelho.ts` |
| PagamentoStatus | pago \| pendente \| desconhecido | `src/pages/catalogo-xbz/xbzHelpers.ts` |
| XBZ_PERIODOS | { value: 1, label: 'Recente (~2 meses)' }, { value: 2, label: 'Médio (~3 meses)' }, { value: 3, label: 'Longo (~6 meses)' }, | `src/pages/catalogo-xbz/xbzHelpers.ts` |
| XBZ_FILTROS_FINANCEIROS | { value: 0, label: 'Todos' }, { value: 2, label: 'Somente pagos' }, { value: 3, label: 'Somente pendentes' }, | `src/pages/catalogo-xbz/xbzHelpers.ts` |
| XbzNetworkLevel | collecting \| below \| warning \| healthy | `src/pages/catalogo-xbz/xbzNetworkHealth.ts` |
| XbzTrendDirection | unknown \| degrading \| stable \| improving | `src/pages/catalogo-xbz/xbzNetworkTrend.ts` |
| AcaoOrcamento | criado \| alterado \| removido \| desconhecida | `src/pages/compliance/budgetAudit.ts` |
| CAMPOS_VALOR | 'valor_total', 'valor_comprometido', 'valor_utilizado' | `src/pages/compliance/budgetAudit.ts` |
| TIPOS_COMERCIAIS | 'comercial', 'servico_gravacao' | `src/pages/cotacao/cotacaoComercial.ts` |
| TECNICAS_DE_GRAVACAO | 'Hot Stamping', 'Silk Screen', 'Serigrafia', 'Tampografia', 'Laser', 'Gravacao a fogo', 'Bordado', 'Sublimacao', 'UV Digital', 'Transfer', 'DTF', 'Plotter de recorte', 'Vinil adesivo', 'Alto relevo', 'Baixo relevo', 'Deboss', 'Emboss', 'Costura', 'Laminacao', 'Verniz localizado', 'Estampagem digital … | `src/pages/cotacao/cotacaoComercial.ts` |
| ModeloTransmissao | disponibilidade \| preco_quantidade \| estoque_cores \| proposta_rapida \| lote_sequencia \| condicoes_pagamento \| gravacao | `src/pages/cotacao/transmissaoFornecedor.ts` |
| MotivoConciliacao | vinculo-unico \| sem-candidato \| valor-em-outro-fornecedor \| ambiguo \| fornecedor-desconhecido | `src/pages/documentos/conciliacaoFiscal.ts` |
| ModoAoExistir | atualizar \| ignorar | `src/pages/documentos/persistenciaFiscal.ts` |
| TIPOS_MANUAIS | 'entrada', 'saida', 'ajuste' | `src/pages/estoque/movimentacaoEstoque.ts` |
| STATUS_FORNECEDOR | 'ativo', 'inativo', 'bloqueado', 'pendente' | `src/pages/fornecedores/statusFornecedor.ts` |
| AcaoTrilha | INSERT \| UPDATE \| DELETE \| OUTRA | `src/pages/pagamentos/trilhaFinanceira.ts` |
| SaudeDoPrazoStatus | entregue \| atrasado \| critico \| atencao \| no_prazo \| sem_prazo | `src/pages/pedidos/pedidosHelpers.ts` |
| ETAPAS_PRODUCAO | 'pendente', 'primeira_peca', 'em_producao', 'personalizando', 'concluido', | `src/pages/pedidos/previsaoProducaoItem.ts` |
| TIPOS_ACEITOS | 'application/pdf', 'image/png', 'image/jpeg', 'image/webp', | `src/pages/qualificacao/documentoQualificacao.ts` |
| ResultadoItem | pendente \| aprovado \| reprovado \| nao_se_aplica | `src/pages/qualificacao/homologacao.ts` |
| Desfecho | homologado \| nao_homologado \| provisorio | `src/pages/qualificacao/homologacao.ts` |
| CriterioChecklist | quantity_score \| packaging_score \| conformity_score \| documentation_score | `src/pages/recebimento/recebimentoChecklist.ts` |
| AuditActionType | create \| update \| delete \| view \| export \| login \| logout \| approve \| reject \| cancel \| block | `src/services/auditTypes.ts` |
| AuditEntityType | solicitacao \| cotacao \| pedido \| pagamento \| fornecedor \| usuario \| configuracao \| relatorio | `src/services/auditTypes.ts` |
| RlsSeverity | CRITICAL \| INFO \| OK | `src/services/rlsAuditService.ts` |
| CodigoContrato | contrato_invalido \| corpo_nao_e_json \| versao_de_contrato_desconhecida | `supabase/functions/_shared/contrato_erro.ts` |
| ALLOWED_OPERATIONS | "select" | `supabase/functions/_shared/external-bridge-allowlist.ts` |
| CanonicalLogLevel | info \| warn \| error \| debug | `supabase/functions/_shared/logLevel.ts` |
| LogLevel | info \| warn \| error \| debug | `supabase/functions/_shared/logger.ts` |
| SPOT_ORDER_STATUSES | "WAITING_ART_WORK", "PROCESSING", "WAITING_STOCK", "PROCESSED", "PENDING_MOCKUP_APPROVAL", "INVOICED", "SHIPPED", "CANCELED", | `supabase/functions/_shared/spot_api.ts` |
| TipoDeCompras | pedido.criado \| os.fechada | `supabase/functions/_shared/tarefasDeCompras.ts` |
| SemTarefa | gravacao_interna \| aguarda_os \| sem_regra_ativa | `supabase/functions/_shared/tarefasDeCompras.ts` |
| Role | admin \| coordinator \| buyer \| approver \| viewer | `supabase/functions/_shared/xbz_auth.ts` |
| XBZ_PERMISSION_FLAGS | "WebHabilitarAcessoPortal", "WebExibePreco", "WebExibeQuantidade", "WebIgnoraRestricoes", "WebConsultaProdutos", "WebConsultaPedidos", "WebExibePrecosPedidos", "WebCarrinhoInserir", "WebCarrinhoVisualizar", "WebPedidoEnviar", | `supabase/functions/_shared/xbz_client.ts` |
| ACOES_PROTEGIDAS | "gerarPedidos", "cancelarPedido", "portadorAutorizar", "portadorRevogar", | `supabase/functions/_shared/xbz_travas.ts` |
| MotivoAssinatura | sem_segredo \| sem_assinatura \| carimbo_invalido \| fora_da_janela \| assinatura_invalida | `supabase/functions/_shared/promo-tarefas/assinatura.ts` |
| Dialeto | kit \| corpo | `supabase/functions/_shared/promo-tarefas/assinatura.ts` |
| ModoAssinatura | estrito \| transicao | `supabase/functions/_shared/promo-tarefas/assinatura.ts` |
| TIPOS_COM_CICLO | 'os.fechada', 'triagem.ok', 'gravacao.concluida' | `supabase/functions/_shared/promo-tarefas/chaveNegocio.ts` |
| KEYWORDS_SUPORTADAS | '$schema', '$id', 'title', 'description', 'type', 'required', 'properties', 'additionalProperties', 'items', 'minItems', 'enum', 'minLength', 'minimum', 'format', | `supabase/functions/_shared/promo-tarefas/contrato.ts` |
| FORMATOS_SUPORTADOS | 'uuid', 'date-time', 'date' | `supabase/functions/_shared/promo-tarefas/contrato.ts` |
| ModoEnvelope | v1 \| v2 \| transicao | `supabase/functions/_shared/promo-tarefas/envelope.ts` |
| ModoContrato | off \| avisar \| exigir | `supabase/functions/_shared/promo-tarefas/eventos.ts` |
| MOTIVOS_DE_CAMPO | 'obrigatorio', // ausente ou null 'tipo_invalido', // veio número onde se espera texto, lista onde se espera objeto... 'vazio', // texto vazio, lista vazia 'formato_invalido', // não é uuid, data, `dominio.fato`... 'valor_invalido', // fora da lista de valores aceitos 'nao_previsto', // campo que o … | `supabase/functions/_shared/promo-tarefas/validacao.ts` |
| DispatchStatus | delivered \| partial \| failed \| exhausted \| no_subscribers | `supabase/functions/alert-dispatcher/dispatchStatus.ts` |
| SituacaoFollowUp | notificado \| so_no_sistema | `supabase/functions/check-cotacao-followup/cotacaoFollowUp.ts` |
| ContractRenewalType | automatic \| manual | `supabase/functions/check-expiry-alerts/contractExpiry.ts` |
| STATUS_DO_FORNECEDOR | "aprovado", "enviado", "em_transito" | `supabase/functions/check-sla-alerts/prazoFornecedor.ts` |
| EscalationTarget | gerencia \| comprador | `supabase/functions/escalate-solicitacao/recipients.ts` |
| ACOES_APROVACAO_VALIDAS | "created", "approved", "rejected", "escalated", "delegated", "reminder_sent", "cancelled", | `supabase/functions/escalate-solicitacao/recipients.ts` |
| AcaoDoConvite | criar \| revogar \| aceitar | `supabase/functions/portal-fornecedor-convite/chave.ts` |
| Execucao | interna \| externa | `supabase/functions/receive-os-sync/mapping.ts` |
| PapelCompra | principal \| gravacao | `supabase/functions/receive-os-sync/mapping.ts` |
| GRUPOS_PRODUCAO | "pronta_entrega_liso", "fabricado_liso", "fabricado_personalizado", "gravacao_externa", | `supabase/functions/receive-os-sync/mapping.ts` |
| ScimType | invalidValue \| invalidSyntax \| uniqueness \| mutability \| noTarget \| invalidFilter | `supabase/functions/scim-v2/contrato.ts` |
| ScimOperacao | create \| update \| deactivate \| activate \| delete | `supabase/functions/scim-v2/log.ts` |
| EVENTOS_PERMITIDOS | "login", "logout" | `supabase/functions/security-event/eventos.ts` |

## F. Validações de entrada

### F.1 Schemas Zod

- **UserProfileSchema** (`src/features/auth/schemas/auth.schemas.ts`, z.object):
  ```ts
  { id: z.string().uuid(), user_id: z.string().uuid(), full_name: z.string().nullable(), email: z.string().email().nullable(), avatar_url: z.string().url().nullable().or(z.literal('')), department: z.string().nullable(), phone: z.string().nullable(), current_organization_id: z.string().uuid().nullable(), empresa_default_id: z.string().uuid().nullable().optional(), }
  ```
- **RegimeTributarioSchema** (`src/features/auth/schemas/auth.schemas.ts`, z.enum):
  ```ts
  [ 'simples_nacional', 'lucro_presumido', 'lucro_real', 'mei', ]
  ```
- **TenantSchema** (`src/features/auth/schemas/auth.schemas.ts`, z.object):
  ```ts
  { id: z.string().uuid(), name: z.string(), slug: z.string(), cnpj: z.string().nullable().optional(), razao_social: z.string().nullable().optional(), nome_fantasia: z.string().nullable().optional(), uf: z.string().nullable().optional(), regime_tributario: RegimeTributarioSchema.nullable().optional(), cor_identificacao: z.string().nullable().optional(), empresa_codigo: z.string().nullable().optional(), organization_id: z.string().uuid().nullable().optional(), }
  ```
- **SolicitacaoStatusSchema** (`src/features/solicitacoes/schemas/solicitacao.schemas.ts`, z.enum):
  ```ts
  [ 'pendente', 'em_cotacao', 'aprovada', 'rejeitada', 'em_andamento', 'concluida', 'cancelada' ]
  ```
- **SolicitacaoPrioridadeSchema** (`src/features/solicitacoes/schemas/solicitacao.schemas.ts`, z.enum):
  ```ts
  ['baixa', 'media', 'alta', 'urgente']
  ```
- **CreateSolicitacaoSchema** (`src/features/solicitacoes/schemas/solicitacao.schemas.ts`, z.object):
  ```ts
  { titulo: z.string().min(3, "O título deve ter pelo menos 3 caracteres").max(200), descricao: z.string().optional().nullable(), tipo: z.string(), prioridade: SolicitacaoPrioridadeSchema.default('media'), valor_estimado: z.number().positive("O valor estimado deve ser positivo").optional().nullable(), quantidade: z.number().positive("A quantidade deve ser maior que zero").default(1), unidade: z.string().default('un'), data_necessidade: z.string().optional().nullable(), departamento: z.string().optional().nullable(), centro_custo: z.string().optional().nullable(), cost_center_id: z.string().uuid().optional().nullable(), justificativa: z.string().optional().nullable(), categoria_id: z.string().uuid().optional().nullable(), }
  ```
- **loginSchema** (`src/pages/auth/Auth.tsx`, z.object):
  ```ts
  { email: z.string().email('Email inválido'), password: z.string().min(1, 'Senha é obrigatória'), }
  ```
- **novaSenhaSchema** (`src/pages/auth/Auth.tsx`, z.object, encadeia refine):
  ```ts
  { password: z.string().min(8, 'A senha deve ter ao menos 8 caracteres'), confirm: z.string().min(1, 'Confirme a senha'), }
  ```
  - Regras cruzadas (refine): “As senhas não coincidem”
- **solicitacaoSchema** (`src/schemas/solicitacao.schema.ts`, z.object):
  ```ts
  { empresa: z.string().min(1, "Selecione a empresa"), vendedor: z.string().min(1, "Selecione o vendedor"), produto: z.string().min(2, "O nome do produto deve ter pelo menos 2 caracteres").max(200, "Nome do produto muito longo"), categoriaId: z.string().min(1, "Selecione a categoria"), quantidade: z.number().int().positive("A quantidade deve ser maior que zero"), tipo: z.enum(['PE_LISO', 'FAB_LISO', 'FAB_PERSONALIZADO', 'GRAVACAO_EXTERNA']), prazoEntrega: z.string().min(1, "Informe o prazo de entrega").refine((val) => { const date = parseDateValue(val); const today = new Date(); today.setHours(0, 0, 0, 0); return !isNaN(date.getTime()) && date >= today; }, "O prazo de entrega deve ser uma data futura"), observacoes: z.string().max(2000, "As observações não podem exceder 2000 caracteres").opt …
  ```
  - Regras cruzadas (refine): “O prazo de entrega deve ser uma data futura”
- **NegotiationContract** (`supabase/functions/_shared/contracts.ts`, z.object):
  ```ts
  { cotacoes: z.array(z.any()).min(1, "É necessário pelo menos uma cotação para análise"), solicitacao: z.object({ id: z.string().uuid(), titulo: z.string(), valor_estimado: z.number().optional().nullable(), quantidade: z.number().optional().nullable(), }), historico_precos: z.array(z.any()).optional().nullable(), }
  ```
- **WorkflowContract** (`supabase/functions/_shared/contracts.ts`, z.discriminatedUnion):
  ```ts
  "action", [ z.object({ action: z.literal('start_workflow'), template_id: z.string().uuid(), entity_type: ciEnum(['pedido', 'solicitacao', 'pagamento', 'fornecedor', 'cotacao', 'ordem_compra']), entity_id: z.string().uuid(), }), z.object({ action: z.literal('approve_step'), instance_id: z.string().uuid(), node_id: z.string().uuid(), /* QA-022: approver_id from body is ignored; server uses user.id from JWT. */ approver_id: z.string().uuid().optional(), comment: z.string().max(1000).optional() }), z.object({ action: z.literal('submit_decision'), instance_id: z.string().uuid(), node_id: z.string().uuid(), decision: ciEnum(['approve', 'reject']), /* QA-022: approver_id from body is ignored; server uses user.id from JWT. */ approver_id: z.string().uuid().optional(), comment: z.string().max(1000) …
  ```
- **ERPSyncContract** (`supabase/functions/_shared/contracts.ts`, z.object):
  ```ts
  { action: ciEnum(['push', 'pull', 'sync_po', 'sync_supplier', 'sync_invoice']), connectionId: z.string().uuid(), entity: z.string(), po_number: z.string().optional(), external_id: z.string().optional(), source: z.string().optional() }
  ```
- **FiscalContract** (`supabase/functions/_shared/contracts.ts`, z.object):
  ```ts
  { action: ciEnum(["send", "cancel", "query", "manifest"]), /* NFe/NFSe/CTe/MDFe são siglas com case fixo — mantemos preprocess p/ uppercase */ type: z.preprocess( (v: unknown) => (typeof v === "string" ? v.toUpperCase().trim() : v), z.enum(["NFE", "NFSE", "CTE", "MDFE"]).transform((v: string) => { const map: Record<string, string> = { NFE: "NFe", NFSE: "NFSe", CTE: "CTe", MDFE: "MDFe" }; return map[v] as "NFe" | "NFSe" | "CTe" | "MDFe"; }) ), document_id: z.string().uuid().optional(), payload: z.record(z.any()).optional(), }
  ```
- **TelemetryContract** (`supabase/functions/_shared/contracts.ts`, z.object):
  ```ts
  { /* Aceita variações (ERROR/WARNING/etc.) e normaliza para o enum log_level */ level: z.preprocess((v: unknown) => { const s = String(v ?? "info").toLowerCase().trim(); if (s === "warning") return "warn"; return ["info", "warn", "error", "debug"].includes(s) ? s : "info"; }, z.enum(["info", "warn", "error", "debug"])), message: z.string(), context: z.record(z.any()).optional(), requestId: z.string().optional(), tenantId: z.string().uuid().optional(), url: z.string().optional(), userAgent: z.string().optional(), }
  ```
- **DemandPredictionContract** (`supabase/functions/_shared/contracts.ts`, z.object):
  ```ts
  { historicalData: z.array(z.any()), category: z.string().optional(), timeframe: z.string().optional() }
  ```
- **SupplierSuggestionContract** (`supabase/functions/_shared/contracts.ts`, z.object):
  ```ts
  { productDescription: z.string().min(3), category: z.string().optional(), quantity: z.number().optional().nullable(), budget: z.number().optional().nullable(), purchaseHistory: z.array(z.any()).optional().nullable(), suppliers: z.array(z.any()).optional().nullable() }
  ```
- **textoSpot** (`supabase/functions/_shared/contracts.ts`, z.string):
  ```ts
  
  ```
- **SpotProxyContract** (`supabase/functions/_shared/contracts.ts`, z.discriminatedUnion):
  ```ts
  "action", [ z.object({ action: z.literal("addToCart"), productId: textoSpot, /* O index exige inteiro >= 1; aqui so se cobra que seja numero, para a */ /* recusa de TIPO sair 422 e a de REGRA seguir no 400 que ja existia. */ quantity: z.number(), opcional0: textoSpot.optional().nullable(), opcional1: textoSpot.optional().nullable(), }), z.object({ action: z.literal("getCart") }), z.object({ action: z.literal("removeFromCart"), groupId: textoSpot }), z.object({ action: z.literal("updateCartQty"), groupId: textoSpot, quantity: z.number(), }), z.object({ action: z.literal("orders"), /* O front manda `{ year: undefined, page: undefined }`, que o JSON some; */ /* string vazia tambem chega e o index trata como ausente. */ year: textoSpot.optional().nullable(), page: textoSpot.optional().nullable …
  ```
- **PushNotificationContract** (`supabase/functions/_shared/contracts.ts`, z.object):
  ```ts
  { title: z.string().trim().min(1, "title obrigatorio").max(200), message: z.string().trim().min(1, "message obrigatorio").max(2000), type: z.string().trim().min(1, "type obrigatorio").max(64), /* Antes qualquer string entrava em `notifications.priority`. */ priority: ciEnum(["low", "medium", "high", "critical"]).default("medium"), data: z.record(z.unknown()).optional(), /* Mesma regra do gate de gravacao (`_shared/actionUrl.ts`): so caminho do app. */ action_url: z .string() .max(512) .optional() .nullable() /* `v: unknown` explicito: `z` vem de esm.sh sob @ts-ignore, entao para o tsc */ /* o schema e `any` e o parametro cairia em TS7006 (implicit any) no CI. */ .refine((v: unknown) => validarActionUrl(v).ok, { message: "action_url deve ser caminho do app comecando com / (sem /* , % ou hos …
  ```
  - Regras cruzadas (refine): “action_url deve ser caminho do app comecando com / (sem //, % ou host externo)”
- **MigrateStoragePathsContract** (`supabase/functions/_shared/contracts.ts`, z.object):
  ```ts
  { /* Sem default: `undefined` e `false` tem o mesmo efeito (roda pra valer), e e */ /* o que o chamador atual manda quando quer migrar. */ dryRun: z.boolean().optional(), }
  ```
- **SpotApiContract** (`supabase/functions/_shared/contracts.ts`, z.discriminatedUnion):
  ```ts
  "action", [ z.object({ action: z.literal("createOrder"), payload: z.object({ /* Teto de 500: o mesmo teto que `punchout-receive` ja aplica ao carrinho */ /* cXML (punchout-receive/index.ts:69). Pedido maior que isso e engano. */ order: z.array(SpotItem).min(1, "order precisa de ao menos um item").max(500), destination: z.record(z.unknown()).refine( (o: Record<string, unknown>) => Object.keys(o).length > 0, { message: "destination nao pode ser objeto vazio" }, ), courier: z.string().trim().min(1).max(64).optional(), shippingDate: z.string().trim().max(32).optional(), /* Texto, nao booleano: e o que `CreateOrderInput.noShipping` declara */ /* (spot-api/index.ts:479) e o que vai para a SPOT em `index.ts:496`. */ /* Nenhum arquivo de `src/` chama `createOrder` (so o cron chama a edge, e */ /* …
  ```
  - Regras cruzadas (refine): “destination nao pode ser objeto vazio”
- **PunchoutSetupContract** (`supabase/functions/_shared/contracts.ts`, z.object):
  ```ts
  { catalog_id: z.string().trim().min(1, "catalog_id obrigatorio").max(128), return_url: z.string().trim().min(1, "return_url obrigatorio").max(2048), }
  ```
- **SupplierRiskContract** (`supabase/functions/_shared/contracts.ts`, z.object):
  ```ts
  { supplier: z.object({ id: z.string().min(1, "supplier.id obrigatorio") }).passthrough(), purchaseHistory: z.array(z.record(z.unknown())).max(200).optional().nullable(), marketData: z.record(z.unknown()).optional().nullable(), }
  ```
- **InteiroNaoNegativo** (`supabase/functions/_shared/contracts.ts`, z.union, encadeia optional):
  ```ts
  [z.number(), z.string()]
  ```
- **XbzProxyContractV2** (`supabase/functions/_shared/contracts.ts`, z.discriminatedUnion):
  ```ts
  "action", [ /* Acoes sem corpo proprio: so a acao. Escritas uma a uma porque */ /* `z.discriminatedUnion` exige tupla de literais, nao array mapeado. */ z.object({ action: z.literal("login") }), z.object({ action: z.literal("dashboard") }), z.object({ action: z.literal("vendedor") }), z.object({ action: z.literal("creditoLimite") }), z.object({ action: z.literal("empresasGrupo") }), z.object({ action: z.literal("carrinhoResumo") }), z.object({ action: z.literal("carrinhoListar") }), z.object({ action: z.literal("entregaTipos") }), z.object({ action: z.literal("pagamentoTipos") }), z.object({ action: z.literal("credentialsStatus") }), z.object({ action: z.literal("portadorCarregar") }), z.object({ action: z.literal("portadorRevogar") }), z.object({ action: z.literal("testConnection") }), z. …
  ```
  - Regras cruzadas (refine): “item obrigatorio” · “item obrigatorio”
- **XbzProxyContract** (`supabase/functions/_shared/contracts.ts`, z.discriminatedUnion):
  ```ts
  "action", [ z.object({ action: z.literal("pessoaToken") }), ...XbzProxyContractV2.options, ]
  ```
- **ReceiveOsSyncContract** (`supabase/functions/_shared/contracts.ts`, z.object):
  ```ts
  { event: z.string().max(120).optional().nullable(), correlation_key: z.string().max(200).optional().nullable(), payload: z.object({ os_id: z.string().trim().min(1, "payload.os_id ausente").max(200), }).passthrough(), }
  ```
- **SecretParaCifrarContract** (`supabase/functions/_shared/contracts.ts`, z.object):
  ```ts
  { secret: z.string().min(1, "secret ausente"), }
  ```
- **AdminUsuariosContract** (`supabase/functions/_shared/contracts.ts`, z.discriminatedUnion):
  ```ts
  "acao", [ z.object({ acao: z.literal("status") }), z.object({ acao: z.literal("definir_ativo"), user_id: z.string().uuid("user_id precisa ser um uuid"), ativo: z.boolean(), }), ]
  ```
- **PortalFornecedorConviteContract** (`supabase/functions/_shared/contracts.ts`, z.discriminatedUnion):
  ```ts
  "acao", [ z.object({ acao: z.literal("criar"), invitation_id: z.string().uuid("invitation_id precisa ser um uuid") }), z.object({ acao: z.literal("aceitar"), token: z.string().min(32, "token invalido").max(128, "token invalido"), senha: z.string().min(8, "a senha precisa de pelo menos 8 caracteres").max(72, "a senha passa de 72 caracteres"), }), z.object({ acao: z.literal("revogar"), vinculo_id: z.string().uuid("vinculo_id precisa ser um uuid") }), ]
  ```
- **EscalateSolicitacaoContract** (`supabase/functions/_shared/contracts.ts`, z.object):
  ```ts
  { solicitacao_id: z.string().uuid("solicitacao_id precisa ser um uuid"), target: z.enum(["comprador", "gerencia"]).optional(), }
  ```
- **CotacaoFollowupContract** (`supabase/functions/_shared/contracts.ts`, z.object):
  ```ts
  { cotacao_id: z.string().trim().uuid("cotacao_id precisa ser um uuid"), }
  ```
- **RunAuditContract** (`supabase/functions/_shared/contracts.ts`, z.object):
  ```ts
  { scan: z.literal("security_definer").optional(), }
  ```
- **SecurityEventContract** (`supabase/functions/_shared/contracts.ts`, z.object):
  ```ts
  { event_type: z.enum(["login", "logout"]), origem: z.string().regex(/^[a-z0-9-]{1,64}$/, "origem deve casar [a-z0-9-]{1,64}") .optional().nullable(), }
  ```
- **GenerateContractPdfContract** (`supabase/functions/_shared/contracts.ts`, z.object):
  ```ts
  { contract_id: z.string().uuid("contract_id precisa ser um uuid"), }
  ```
- **ProcessInvoiceIdpContract** (`supabase/functions/_shared/contracts.ts`, z.object):
  ```ts
  { filePath: z.string().min(1, "filePath ausente").max(1024), }
  ```
- **ExternalDbBridgeContract** (`supabase/functions/_shared/contracts.ts`, z.object):
  ```ts
  { operation: z.string().max(40).optional(), table: z.string().max(120).optional(), rpcName: z.string().max(120).optional(), selectColumns: z.string().max(2000).optional(), /* O index faz `Number(rawLimit) || 100` e depois trava no MAX_SELECT_LIMIT: */ /* texto numerico continua valendo, como antes. */ limit: z.union([z.number(), z.string()]).optional(), offset: z.number().int().min(0, "offset nao pode ser negativo").optional(), countMode: z.string().max(40).optional(), filters: z.record(z.unknown()).optional(), params: z.record(z.unknown()).optional(), data: z.unknown().optional(), }
  ```
- **SincronizarGiftsContract** (`supabase/functions/_shared/contracts.ts`, z.object):
  ```ts
  { organization_id: z.string().uuid("organization_id precisa ser um uuid"), dry_run: z.boolean().optional(), }
  ```
- **SincronizarSinguContract** (`supabase/functions/_shared/contracts.ts`, z.object):
  ```ts
  { organization_id: z.string().uuid("organization_id precisa ser um uuid"), tenant_id: z.string().uuid("tenant_id precisa ser um uuid"), dry_run: z.boolean().optional(), }
  ```
- **Uuid** (`supabase/functions/_shared/promo-tarefas/api.ts`, z.string):
  ```ts
  
  ```
- **PedidoListarSchema** (`supabase/functions/_shared/promo-tarefas/api.ts`, z.object):
  ```ts
  { acao: z.literal('listar'), responsavel_id: Uuid, desde_seq: z.unknown().transform((v) => (typeof v === 'number' && v >= 0 ? v : 0)), }
  ```
- **PedidoAtualizarSchema** (`supabase/functions/_shared/promo-tarefas/api.ts`, z.object):
  ```ts
  { acao: z.literal('atualizar'), tarefa_id: Uuid, autor_id: Uuid, versao: z.number().int(), patch: z.record(z.unknown()), }
  ```
- **PedidoApiSchema** (`supabase/functions/_shared/promo-tarefas/api.ts`, z.discriminatedUnion):
  ```ts
  'acao', [PedidoListarSchema, PedidoAtualizarSchema]
  ```
- **EnvelopeSchema** (`supabase/functions/_shared/promo-tarefas/eventos.ts`, z.object):
  ```ts
  { evento_id: z.string().min(1).regex(UUID), tipo: z.string().min(1).regex(TIPO), dados: z.unknown() .transform((v) => v ?? {}) .pipe(z.record(z.unknown())), ids: z.unknown() .transform((v) => v ?? {}) .pipe( z.record(z.string()).superRefine((ids, ctx) => { for (const chave of Object.keys(ids)) { if (!NOME_ID.test(chave)) ctx.addIssue({ code: z.ZodIssueCode.custom, message: chave, path: [chave] }); } }), ), ocorrido_em: z.unknown() .transform((v) => v ?? null) .pipe(z.string().refine((s) => !Number.isNaN(Date.parse(s))).nullable()), versao: z.unknown().transform((v) => (typeof v === 'number' ? v : 1)), origem: z.unknown().transform((v) => (typeof v === 'string' ? v : null)), correlacao_id: z.unknown().transform((v) => (typeof v === 'string' && v.trim() ? v.trim() : undefined)), }
  ```
- **CampoInvalidoSchema** (`supabase/functions/_shared/promo-tarefas/validacao.ts`, z.object):
  ```ts
  { campo: z.string().min(1), motivo: z.enum(MOTIVOS_DE_CAMPO), mensagem: z.string().min(1), }
  ```
- **ErroDeValidacaoSchema** (`supabase/functions/_shared/promo-tarefas/validacao.ts`, z.object, encadeia refine):
  ```ts
  { erro: z.string().regex(/^[a-z][a-z0-9_]*$/), codigo: z.string().regex(/^[a-z][a-z0-9_]*$/), mensagem: z.string().min(1), campos: z.array(CampoInvalidoSchema), }
  ```
  - Regras cruzadas (refine): “erro_e_codigo_diferentes”
- **texto** (`supabase/functions/eventos-inbox/cotacaoDoGifts.ts`, z.string):
  ```ts
  
  ```
- **instante** (`supabase/functions/eventos-inbox/cotacaoDoGifts.ts`, z.string, encadeia refine):
  ```ts
  
  ```
  - Regras cruzadas (refine): “instante invalido”
- **revisao** (`supabase/functions/eventos-inbox/cotacaoDoGifts.ts`, z.number):
  ```ts
  
  ```
- **instante** (`supabase/functions/eventos-inbox/ocorrenciaAberta.ts`, z.string, encadeia refine):
  ```ts
  
  ```
  - Regras cruzadas (refine): “instante invalido”
- **IdsSchema** (`supabase/functions/eventos-inbox/ocorrenciaAberta.ts`, z.object):
  ```ts
  { supply_pedido_compra_id: z.string().min(1), champions_item_id: z.string().min(1), singu_fornecedor_id: z.string().min(1).optional(), champions_pedido_id: z.string().min(1).optional(), }
  ```
- **DadosSchema** (`supabase/functions/eventos-inbox/ocorrenciaAberta.ts`, z.object):
  ```ts
  { ocorrencia_id: z.string().min(1), /* Nulo = o Estoque ainda nao sabe quantas pecas; o campo vem sempre. */ quantidade_divergente: z.number().nullable(), motivo: z.string().min(1), aberta_em: instante.optional(), }
  ```
- **uuid** (`supabase/functions/eventos-inbox/pagamentoEfetuado.ts`, z.string):
  ```ts
  
  ```
- **instante** (`supabase/functions/eventos-inbox/pagamentoEfetuado.ts`, z.string, encadeia refine):
  ```ts
  
  ```
  - Regras cruzadas (refine): “instante invalido”
- **IdsSchema** (`supabase/functions/eventos-inbox/pagamentoEfetuado.ts`, z.object):
  ```ts
  { supply_pedido_compra_id: uuid, supply_pagamento_id: uuid.optional(), finance_conta_pagar_id: uuid, finance_transferencia_id: uuid, }
  ```
- **DadosSchema** (`supabase/functions/eventos-inbox/pagamentoEfetuado.ts`, z.object):
  ```ts
  { idempotency_key: z.string().regex(/^pagamento\.efetuado:.+/), parcela: z.number().int().min(1).max(12), total_parcelas: z.number().int().min(1).max(12), valor: z.number().positive(), valor_solicitado: z.number().positive(), data_pagamento: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), meio: z.string().min(1), comprovante: z.object({ bucket: z.string().min(1), mime_type: z.enum(['application/pdf', 'image/png', 'image/jpeg']), tamanho_bytes: z.number().int().positive().max(LIMITE_BYTES), sha256: z.string().regex(/^[0-9a-f]{64}$/), url_assinada: z.string().url(), url_expira_em: instante, }).passthrough(), }
  ```
- **instante** (`supabase/functions/eventos-inbox/prazoIniciado.ts`, z.string, encadeia refine):
  ```ts
  
  ```
  - Regras cruzadas (refine): “instante invalido”
- **IdsSchema** (`supabase/functions/eventos-inbox/prazoIniciado.ts`, z.object):
  ```ts
  { supply_pedido_compra_id: z.string().min(1).optional(), champions_pedido_id: z.string().min(1), gifts_orcamento_id: z.string().min(1).optional(), champions_prazo_avaliacao_id: z.string().min(1).optional(), }
  ```
- **DadosSchema** (`supabase/functions/eventos-inbox/prazoIniciado.ts`, z.object):
  ```ts
  { contagem_iniciada_em: instante, entrega_prometida_ate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), despacho_limite_sugerido: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), prioridade: z.enum(['normal', 'prioridade', 'urgente']), dias_uteis_prometidos: z.number().int().min(0).optional(), }
  ```
- **texto** (`supabase/functions/eventos-inbox/tarefaDeCompras.ts`, z.string):
  ```ts
  
  ```
- **itemDoPedido** (`supabase/functions/eventos-inbox/tarefaDeCompras.ts`, z.object):
  ```ts
  { champions_item_id: texto, nome: texto, fornecimento: z.enum(['liso', 'fabricado']), quantidade: z.number().nonnegative(), personalizacoes: z.array(z.unknown()).nullish(), gravacao_externa: z.boolean().nullish(), }
  ```
- **instante** (`supabase/functions/eventos-inbox/triagemOk.ts`, z.string, encadeia refine):
  ```ts
  
  ```
  - Regras cruzadas (refine): “instante invalido”
- **IdsSchema** (`supabase/functions/eventos-inbox/triagemOk.ts`, z.object):
  ```ts
  { supply_pedido_compra_id: z.string().min(1), champions_pedido_id: z.string().min(1), champions_item_id: z.string().min(1), singu_fornecedor_id: z.string().min(1).optional(), }
  ```
- **DadosSchema** (`supabase/functions/eventos-inbox/triagemOk.ts`, z.object):
  ```ts
  { aprovado_em: instante, quantidade_aprovada: z.number().positive(), /* Obrigatorios: ausentes o banco recusa (`triagem_incompleta`). Deixar opcional aqui */ /* fazia um evento minimo virar liberacao total e quantidade recebida = aprovada. */ quantidade_recebida: z.number().min(0), liberacao: z.enum(['total', 'parcial']), lote: z.string().min(1).optional(), }
  ```
- **arquivo** (`supabase/functions/eventos-inbox/versaoDoPagamento.ts`, z.object):
  ```ts
  { bucket: z.string().min(1) }
  ```
- **PagamentoV1Schema** (`supabase/functions/eventos-inbox/versaoDoPagamento.ts`, z.object):
  ```ts
  { ids: z.object({ finance_conta_pagar_id: z.string().min(1), finance_transferencia_id: z.string().min(1), }).passthrough(), dados: z.object({ comprovante: arquivo }).passthrough(), }
  ```
- **PagamentoV2Schema** (`supabase/functions/eventos-inbox/versaoDoPagamento.ts`, z.object):
  ```ts
  { ids: z.object({ finance_titulo_id: z.string().min(1) }).passthrough(), dados: z.object({ comprovante_arquivo: arquivo }).passthrough(), }
  ```
- **requestSchema** (`supabase/functions/guided-buying-ai/index.ts`, z.object):
  ```ts
  { message: z.string().min(1), history: z.array(z.any()).optional().default([]), context: z.record(z.any()).optional().default({}), }
  ```
- **NeuralDraftContract** (`supabase/functions/process-solicitacao-neural/index.ts`, z.object):
  ```ts
  { input: z.string().min(3, "Descreva a necessidade (minimo 3 caracteres)").max(3000), }
  ```
- **ItemDoCarrinho** (`supabase/functions/punchout-receive/cxml.ts`, z.object):
  ```ts
  { name: z.string().min(1).max(500), quantity: z.number().finite().positive("quantity precisa ser maior que zero"), price: z.number().finite().min(0, "price nao pode ser negativo"), currency: z.string().min(1).max(8), supplier_part_id: z.string().max(200).optional(), unit: z.string().max(60).optional(), }
  ```
- **PunchoutCarrinhoContract** (`supabase/functions/punchout-receive/cxml.ts`, z.object):
  ```ts
  { buyerCookie: z.string().trim().min(1, "BuyerCookie ausente no PunchOutOrderMessage"), items: z.array(ItemDoCarrinho) .min(1, "carrinho PunchOut sem itens") .max(MAX_ITENS_CARRINHO, `carrinho acima de ${MAX_ITENS_CARRINHO} itens`), }
  ```
- **ScimUserPostSchema** (`supabase/functions/scim-v2/contrato.ts`, z.object, encadeia refine):
  ```ts
  { emails: z.array(z.object({ value: z.string().email(), primary: z.boolean().optional() })).min(1), displayName: z.string().min(1).optional(), name: z.object({ formatted: z.string().min(1).optional() }).optional(), }
  ```
  - Regras cruzadas (refine): “displayName or name.formatted is required”
- **ScimPatchSchema** (`supabase/functions/scim-v2/contrato.ts`, z.object):
  ```ts
  { schemas: z.array(z.string()).optional(), Operations: z.array(z.object({ op: z.enum(["Add", "Remove", "Replace", "add", "remove", "replace"]), path: z.string().optional(), value: z.unknown().optional(), })).min(1), }
  ```

### F.2 react-hook-form (register/rules)

_nenhum item encontrado_

### F.3 Restrições em inputs HTML (required/min/max/pattern)

| Campo | Restrições | Arquivo |
|---|---|---|
| `renewal_notice_days` | type=number | `src/components/compras/ContractModal.tsx` |
| `cotacao-valor-unitario` | type=number, step=0.01, min=0.01 | `src/components/compras/CotacaoManualModal.tsx` |
| `cotacao-quantidade` | type=number, min=1 | `src/components/compras/CotacaoManualModal.tsx` |
| `cotacao-prazo` | type=number, min=1 | `src/components/compras/CotacaoManualModal.tsx` |
| `cotacao-frete` | type=number, step=0.01, min=0 | `src/components/compras/CotacaoManualModal.tsx` |
| `cotacao-validade` | type=date | `src/components/compras/CotacaoManualModal.tsx` |
| `signerEmail` | type=email | `src/components/compras/DigitalSignature.tsx` |
| `requisito-nome` | max | `src/components/compras/EditarRequisitoQualificacao.tsx` |
| `requisito-descricao` | max | `src/components/compras/EditarRequisitoQualificacao.tsx` |
| `requisito-categoria` | max | `src/components/compras/EditarRequisitoQualificacao.tsx` |
| `requisito-peso` | type=number, min=PESO_MINIMO, max=PESO_MAXIMO | `src/components/compras/EditarRequisitoQualificacao.tsx` |
| `requisito-validade` | type=number, min=1, max=VALIDADE_MAXIMA_DIAS | `src/components/compras/EditarRequisitoQualificacao.tsx` |
| `doc-qualificacao-arquivo` | accept=EXTENSOES_ACEITAS | `src/components/compras/EnviarDocumentoQualificacao.tsx` |
| `doc-qualificacao-emissao` | type=date | `src/components/compras/EnviarDocumentoQualificacao.tsx` |
| `doc-qualificacao-validade` | type=date | `src/components/compras/EnviarDocumentoQualificacao.tsx` |
| `campo-filtrosavancados-start-date` | type=date | `src/components/compras/FiltrosAvancados.tsx` |
| `campo-filtrosavancados-end-date` | type=date | `src/components/compras/FiltrosAvancados.tsx` |
| `email` | type=email | `src/components/compras/FornecedorModal.tsx` |
| `campo-penaltyescalationconfigpanel-nivel` | type=number, min=1 | `src/components/compras/PenaltyEscalationConfigPanel.tsx` |
| `campo-penaltyescalationconfigpanel-min-infracoes` | min, type=number, min=1, min | `src/components/compras/PenaltyEscalationConfigPanel.tsx` |
| `campo-penaltyescalationconfigpanel-max-infracoes-vazio-ilimitado` | max, type=number, max | `src/components/compras/PenaltyEscalationConfigPanel.tsx` |
| `campo-penaltyescalationconfigpanel-multiplicador-de-multa` | type=number, step=0.1, min=1 | `src/components/compras/PenaltyEscalationConfigPanel.tsx` |
| `campo-penaltyescalationconfigpanel-dias-de-bloqueio` | type=number | `src/components/compras/PenaltyEscalationConfigPanel.tsx` |
| `qty` | type=number | `src/components/compras/PriceComparator.tsx` |
| `meta` | type=number | `src/components/compras/SavingsGoalPanel.tsx` |
| `alerta` | type=number, min=0, max=100 | `src/components/compras/SavingsGoalPanel.tsx` |
| `campo-supplierbonificationspanel-valor` | type=number, step=0.1 | `src/components/compras/SupplierBonificationsPanel.tsx` |
| `campo-supplierbonificationspanel-inicio` | type=date | `src/components/compras/SupplierBonificationsPanel.tsx` |
| `campo-supplierbonificationspanel-fim-opcional` | type=date | `src/components/compras/SupplierBonificationsPanel.tsx` |
| `transmissao-uf` | max | `src/components/compras/TransmissaoCotacaoDialog.tsx` |
| `campo-approvaldelegationmodal-data-inicio` | type=date | `src/components/compras/approval/ApprovalDelegationModal.tsx` |
| `campo-approvaldelegationmodal-data-fim` | type=date | `src/components/compras/approval/ApprovalDelegationModal.tsx` |
| `campo-approvaldelegationmodal-valor-maximo-opcional` | max, type=number | `src/components/compras/approval/ApprovalDelegationModal.tsx` |
| `campo-approvalrulemodal-valor-minimo-r` | min, type=number | `src/components/compras/approval/ApprovalRuleModal.tsx` |
| `campo-approvalrulemodal-valor-maximo-r` | max, type=number | `src/components/compras/approval/ApprovalRuleModal.tsx` |
| `campo-approvalrulemodal-tempo-limite-horas` | type=number | `src/components/compras/approval/ApprovalRuleModal.tsx` |
| `campo-contractslasection-prazo-entrega-maximo-dias` | max, type=number | `src/components/compras/contract/ContractSLASection.tsx` |
| `campo-contractslasection-multa-por-atraso-dia` | type=number, step=0.1 | `src/components/compras/contract/ContractSLASection.tsx` |
| `campo-contractslasection-teto-da-multa` | type=number | `src/components/compras/contract/ContractSLASection.tsx` |
| `campo-contractslasection-nota-minima-de-qualidade` | min, type=number, step=0.5, min=0, max=5, min | `src/components/compras/contract/ContractSLASection.tsx` |
| `campo-contractslasection-penalidade-qualidade` | type=number | `src/components/compras/contract/ContractSLASection.tsx` |
| `campo-contractslasection-nota-minima-do-fornecedor` | min, type=number, step=0.5, min=0, max=5, min | `src/components/compras/contract/ContractSLASection.tsx` |
| `quantidade` | type=number, min=1 | `src/components/compras/solicitacao/SolicitacaoFormSteps.tsx` |
| `prazoEntrega` | type=date | `src/components/compras/solicitacao/SolicitacaoFormSteps.tsx` |
| `valorEstimado` | type=number, min=0, step=0.01 | `src/components/compras/solicitacao/SolicitacaoFormSteps.tsx` |
| `file-upload` | multiple, accept=image/*,.pdf,.doc,.docx,.xls,.xlsx, disabled=isCompressing | `src/components/compras/solicitacao/SolicitacaoFormSteps.tsx` |
| `lance-valor` | type=number | `src/components/licitacoes/ReverseAuctionRoom.tsx` |
| `coleta-volumes` | type=number, min=1, step=1 | `src/components/pedidos/LiberarColetaDialog.tsx` |
| `coleta-peso` | type=number, min=0.01, step=0.01 | `src/components/pedidos/LiberarColetaDialog.tsx` |
| `coleta-disponivel` | type=date | `src/components/pedidos/LiberarColetaDialog.tsx` |
| `expires` | type=number, min=1, max=8760 | `src/components/security/BlockedIPsPanel.tsx` |
| `secret-dias` | type=number, min=DIAS_ROTACAO_MINIMO, max=DIAS_ROTACAO_MAXIMO | `src/components/security/SecretRotationPanel.tsx` |
| `secret-ultima` | type=date | `src/components/security/SecretRotationPanel.tsx` |
| `inputId` | disabled, disabled | `src/components/ui/floating-input.tsx` |
| `warning` | type=number, disabled=!editaLimites, min=1, max=30 | `src/features/layout/components/SLASettingsPanel.tsx` |
| `critical` | type=number, disabled=!editaLimites, min=1, max=30 | `src/features/layout/components/SLASettingsPanel.tsx` |
| `interval` | type=number, min=1, max=60 | `src/features/layout/components/SLASettingsPanel.tsx` |
| `cambio-teste-data` | type=date | `src/pages/admin/CambioCotacoes.tsx` |
| `cambio-data` | type=date | `src/pages/admin/CambioCotacoes.tsx` |
| `scim-de` | type=date, max=filtros.ate \|\| undefined | `src/pages/admin/ScimProvisioningLog.tsx` |
| `scim-ate` | type=date, min=filtros.de \|\| undefined | `src/pages/admin/ScimProvisioningLog.tsx` |
| `sv-data` | type=date | `src/pages/admin/SourcingPipelineDialogs.tsx` |
| `simulacao-iteracoes` | type=number, min=1, max=ITERACOES_MAXIMO | `src/pages/admin-telemetria/AdminTelemetria.tsx` |
| `xbz-pass` | type=password | `src/pages/catalogo-xbz/XbzCredenciaisDialog.tsx` |
| `campo-configuracoescentrocusto-orcamento-total-r` | type=number | `src/pages/configuracoes/ConfiguracoesCentroCusto.tsx` |
| `campo-configuracoescentrocusto-alcada-de-aprovacao-r` | type=number | `src/pages/configuracoes/ConfiguracoesCentroCusto.tsx` |
| `cc-validade` | type=date | `src/pages/cotacao/CotacoesComerciais.tsx` |
| `validade-renovacao` | type=date, min=validadeSugeridaRenovacao(new Date(), 0) | `src/pages/cotacao/CotacoesExpiradasPanel.tsx` |
| `po-validade` | type=date | `src/pages/cotacao/PedidosDoOrcamento.tsx` |
| `revisao-data` | type=date | `src/pages/documentos/RevisaoDocumentoFiscalDialog.tsx` |
| `campo-gestaoestoque-estoque-minimo` | min, type=number | `src/pages/estoque/GestaoEstoque.tsx` |
| `campo-gestaoestoque-quantidade` | type=number | `src/pages/estoque/GestaoEstoque.tsx` |
| `campo-gerarordem-item` | type=number | `src/pages/gerar-ordem/GerarOrdem.tsx` |
| `campo-gerarordem-item` | type=number | `src/pages/gerar-ordem/GerarOrdem.tsx` |
| `campo-licitacaodetaildialog-valor-r` | type=number | `src/pages/licitacoes/LicitacaoDetailDialog.tsx` |
| `campo-licitacaodetaildialog-prazo-entrega-dias` | type=number | `src/pages/licitacoes/LicitacaoDetailDialog.tsx` |
| `campo-licitacaodetaildialog-nota-tecnica-0-100` | type=number, min=0, max=100 | `src/pages/licitacoes/LicitacaoDetailDialog.tsx` |
| `campo-licitacoes-valor` | type=number | `src/pages/licitacoes/Licitacoes.tsx` |
| `campo-licitacoes-abertura` | type=datetime-local | `src/pages/licitacoes/Licitacoes.tsx` |
| `campo-licitacoes-encerramento` | type=datetime-local | `src/pages/licitacoes/Licitacoes.tsx` |
| `campo-licitacoes-decremento` | type=number | `src/pages/licitacoes/Licitacoes.tsx` |
| `campo-orcamentos-ano-2` | type=number | `src/pages/orcamentos/Orcamentos.tsx` |
| `campo-orcamentos-ano` | type=number | `src/pages/orcamentos/Orcamentos.tsx` |
| `id` | max | `src/pages/portal/FormularioProposta.tsx` |
| `observacoes` | max | `src/pages/portal/FormularioProposta.tsx` |
| `motivo-recusa` | max | `src/pages/portal/FormularioProposta.tsx` |
| `portal-senha` | type=password | `src/pages/portal/PortalEntrar.tsx` |
| `portal-confirmacao` | type=password | `src/pages/portal/PortalEntrar.tsx` |
| `lance-valor` | min | `src/pages/sourcing/AuctionRoom.tsx` |
| `editar-rfx-prazo` | type=datetime-local | `src/pages/sourcing/EditarEventoDialog.tsx` |
| `pergunta-peso` | type=number, min=0, max=PESO_MAXIMO, step=0.01 | `src/pages/sourcing/QuestionarioRFxTab.tsx` |
| `campo-rfxcreate-estimativa-de-budget` | type=number | `src/pages/sourcing/RFxCreate.tsx` |
| `campo-rfxcreate-data-de-fechamento` | type=datetime-local | `src/pages/sourcing/RFxCreate.tsx` |
| `campo-rfxcreate-descricao-instrucoes` | min | `src/pages/sourcing/RFxCreate.tsx` |

## G. Fórmulas e derivações (como valores são calculados)

### G.1 Colunas calculadas no banco

| Tabela | Coluna | Expressão |
|---|---|---|
| `savings_tracker` | `actual_saving` | `baseline_value - negotiated_value` |

### G.2 Views (consultas derivadas)

| View | SELECT |
|---|---|
| `v_system_health_overview` | `SELECT alert_type, severity, count(*) AS total_open, count(*) FILTER (WHERE created_at > now() - interval '24h') AS last_24h, count(*) FILTER (WHERE created_at > now() - interval '1h') AS last_1h, min(created_at) AS oldest_open, max(created_at) AS most_recent FROM public.system_alerts WHERE resolved …` |
| `mv_dashboard_kpis` | `SELECT p.tenant_id, date_trunc('day', p.created_at)::date AS dia, COUNT(*)::bigint AS total_pedidos, COALESCE(SUM(p.valor_total), 0)::numeric AS valor_total, COALESCE(AVG(p.valor_total), 0)::numeric AS ticket_medio, COUNT(DISTINCT p.fornecedor_id)::bigint AS fornecedores_unicos, COUNT(*) FILTER (WHE …` |
| `v_fornecedores_ativos` | `SELECT f.id, f.codigo, f.razao_social, f.nome_fantasia, f.cnpj, f.email, f.telefone, f.endereco, f.cidade, f.estado, f.cep, f.website, f.segmento, f.tipo, f.avaliacao, f.prazo_medio_entrega, f.origem, f.singu_company_id, f.singu_sincronizado_em, f.organization_id, f.tenant_id FROM public.fornecedore …` |
| `v_produtos_ativos` | `SELECT p.id, p.organization_id, p.codigo, p.nome, p.descricao, p.unidade, p.categoria_id, c.nome AS categoria_nome, p.preco_medio, p.preco_referencia, p.ultimo_preco, p.estoque_minimo, p.codigo_unspsc, p.codigo_cnae, p.codigo_ncm, p.imagem_url, p.tags, p.fornecedor_preferencial_id, p.ativo, p.gifts_ …` |
| `evento_fila_saude` | `select d.nome as destino, d.ativo, count(*) filter (where e.status = 'pendente') as pendentes, count(*) filter (where e.status in ('erro', 'enviando') and e.ultimo_erro is not null) as com_erro, count(*) filter (where e.status = 'morto') as mortos, (select count(*) from public.evento_publicacao_falh …` |
| `evento_fila_motivos` | `select 'sem_destino'::text as motivo, null::text as destino, count(*)::bigint as quantidade, min(f.criado_em) as mais_antiga from public.evento_publicacao_falha f where f.motivo = 'sem_destino' and f.republicado_em is null group by 1 union all select 'entrega_morta', e.destino, count(*), min(e.proxi …` |
| `evento_rota_saude` | `select d.nome as destino, d.ativo, case when not d.ativo then 'desligado' when t.status is null then 'sem_teste' when t.status = 'entregue' then 'ok' when t.status in ('pendente', 'enviando') and t.ultimo_erro is null then 'aguardando' else 'falhando' end as situacao, t.pedido_em as ultimo_teste_em, …` |
| `evento_rota_entrada` | `select i.origem, max(i.recebido_em) as ultimo_teste_recebido_em, count(*)::bigint as testes_recebidos from public.evento_inbox i where i.tipo = 'kit.rota.teste' group by i.origem` |
| `supplier_compliance_summary` | `select f.id as fornecedor_id, f.razao_social, f.status, f.avaliacao, coalesce(cp_agg.penalty_count, 0) as penalty_count, coalesce(cp_agg.total_penalty_value, 0) as total_penalty_value, coalesce(rc_agg.avg_quality_score, 0) as avg_quality_score, coalesce(sb_agg.bonus_count, 0) as bonus_count, coalesc …` |
| `vault.decrypted_secrets` | `SELECT id, name, description, secret AS decrypted_secret, created_at FROM vault.secrets` |
| `evento_inbox_sem_tratador` | `(definição fora das migrations — view conhecida só pelo arquivo de tipos)` |
| `prazo_aceite_por_fornecedor` | `(definição fora das migrations — view conhecida só pelo arquivo de tipos)` |
| `tarefa_inbox_sem_tratador` | `(definição fora das migrations — view conhecida só pelo arquivo de tipos)` |
| `vw_chaves_sem_dono` | `(definição fora das migrations — view conhecida só pelo arquivo de tipos)` |

### G.3 Funções de cálculo/decisão no código

- **shouldAutoRecoverVisualSettings(settings: AccessibilitySettings)** — `src/components/accessibility/accessibilityHelpers.ts`
  ```
  return ( settings.highContrast || settings.colorBlindMode !== 'none' || settings.reducedMotion );
  ```
- **computeStatus(snap: DepHealthSnapshot | null | undefined)** — `src/components/admin/DependencyHealthBadge.tsx`
  ```
  if (!snap) { return { tone: "unknown", label: "CI ?", dotClass: "bg-muted-foreground", reasons: ["Snapshot indisponível"] }; } const reasons: string[] = []; const driftedPkgs = (snap.packages ?? []).filter((p) => p.driftDetected); const lockDrift = snap.lockfileDrift?.detected === true; const risk = snap.treeShaking?.riskLevel; const smoke = snap.smokeTest?.status; const generatedAt = snap.generatedAt ? new Date(snap.generatedAt).getTime() : null; const ageMs = generatedAt ? Date.now() - generat …
  ```
- **scoreConformidadeDrift(r: { added: number; removed: number } | null)** — `src/components/auditoria/securityDefinerDrift.ts`
  ```
  if (!r) return null; const perda = Math.max(0, r.added) * 6 + Math.max(0, r.removed) * 2; return Math.max(0, Math.min(100, 100 - perda));
  ```
- **formatCurrency(value: number)** — `src/components/compras/DynamicApprovalMatrix.tsx`
  ```
  value >= 999999999 ? "∞" : new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value);
  ```
- **calcularPrazo(prazo: string)** — `src/components/compras/EnhancedPedidoTimeline.tsx`
  ```
  /* Prazo é um dia, sem hora: só atrasa quando o dia termina. */ const diasRestantes = diasAteData(prazo); const atrasado = isPastDay(prazo); if (atrasado) { return { label: `${Math.abs(diasRestantes)} dia(s) atrasado`, color: "text-destructive", bgColor: "bg-destructive/10", icon: AlertTriangle, }; } if (diasRestantes === 0) { return { label: "Vence hoje", color: "text-warning", bgColor: "bg-warning/10", icon: Timer, }; } if (diasRestantes <= 3) { return { label: `${diasRestantes} dia(s) restant …
  ```
- **applyFilter(filter: DashboardFilter)** — `src/components/compras/ExecutiveDashboard.tsx`
  ```
  setSelectedCategory(filter.category_filter ?? 'all'); setSelectedSupplier(filter.supplier_filter ?? 'all'); setSelectedPeriod(filter.period_filter ?? '6m'); setShowComparison(filter.show_comparison ?? true);
  ```
- **validateWithSchema(currentStep: number)** — `src/components/compras/NovaSolicitacaoModal.tsx`
  ```
  const result = solicitacaoSchema.safeParse(formData); if (result.success) return true; const newErrors: Partial<Record<keyof NovaSolicitacaoData, string>> = {}; result.error.issues.forEach(issue => { const path = issue.path[0] as keyof NovaSolicitacaoData; if (currentStep === 1 && (path === 'empresa' || path === 'vendedor')) { newErrors[path] = issue.message; } else if (currentStep === 2 && (path === 'produto' || path === 'quantidade' || path === 'prazoEntrega')) { newErrors[path] = issue.messag …
  ```
- **salvarValorDaCorrecao()** — `src/components/compras/NovaSolicitacaoModal.tsx`
  ```
  if (!corrigindo) return; /* "1.234,56" -> 1234.56. Remover o ponto antes da virgula virava 1,23456 */ /* (cerca de mil vezes menos que o valor digitado). */ const valor = Number(valorCorrecao.trim().replace(/\./g, '').replace(',', '.')); /* A alçada so decide com valor > 0: zero seria aprovar por R$ 0,00. */ if (!Number.isFinite(valor) || valor <= 0) { toast.error('Informe um valor maior que zero.'); return; } setSalvandoValor(true); try { /* O banco decide a alçada no UPDATE (`b0_recalcular_ao_ …
  ```
- **PriceComparator()** — `src/components/compras/PriceComparator.tsx`
  ```
  const navigate = useNavigate(); const { toast } = useToast(); const [open, setOpen] = useState(false); const [loading, setLoading] = useState(false); const [productName, setProductName] = useState(''); const [selectedProductId, setSelectedProductId] = useState<string | null>(null); const [quantity, setQuantity] = useState('100'); const [comparison, setComparison] = useState<ComparisonResult | null>(null); const [selectedQuotes, setSelectedQuotes] = useState<string[]>([]); const [pimProduto, setP …
  ```
- **PriceHistoryModal({ open, onOpenChange }: PriceHistoryModalProps)** — `src/components/compras/PriceHistoryModal.tsx`
  ```
  const { organizationId } = useAuth(); const [selectedFornecedor, setSelectedFornecedor] = useState<string>("all"); const [selectedSolicitacao, setSelectedSolicitacao] = useState<string>("all"); /* Etapa 216: lia TODAS as cotacoes para montar historico de preco. Preco de */ /* dois anos atras nao e referencia de negociacao, e a leitura crescia com a */ /* tabela ate bater o teto de fetchAllRows (que ate agora cortava em silencio). */ const { data: cotacoes = [] } = useQuery({ queryKey: ["price-hi …
  ```
- **formatCurrency(v: number | null)** — `src/components/compras/ProductSupplierManager.tsx`
  ```
  
  ```
- **Preco({ rotulo, valor }: { rotulo: string; valor: number | null })** — `src/components/compras/ProdutoPersonalizacoes.tsx`
  ```
  
  ```
- **RankingCotacoes({ cotacoes, quantidade, onSelecionar, selecionado, acoes }: RankingCotacoesProps)** — `src/components/compras/RankingCotacoes.tsx`
  ```
  const [weights, setWeights] = useState<ScoreWeights>({ preco: 60, prazo: 20, estoque: 20 }); const [justificativa, setJustificativa] = useState(""); const [showJustifyModal, setShowJustifyModal] = useState(false); const [pendingSelectionId, setPendingSelectionId] = useState<string | null>(null); const confirmSelection = () => { if (pendingSelectionId) { onSelecionar(pendingSelectionId, justificativa); setShowJustifyModal(false); setPendingSelectionId(null); setJustificativa(""); } }; const handl …
  ```
- **PriceTrendChart({ data }: { data: { date: string, price: number }[] })** — `src/components/compras/SourcingHistoryConsole.tsx`
  ```
  (
  ```
- **valorNumero(valor: number | string | null | undefined)** — `src/components/compras/kpiSeries.ts`
  ```
  if (typeof valor === 'number') return Number.isFinite(valor) ? valor : 0; if (typeof valor === 'string') { const n = Number(valor); return Number.isFinite(n) ? n : 0; } return 0;
  ```
- **podeConfirmar(()** — `src/components/compras/contract/ContractPenaltiesTab.tsx`
  ```
  if (!acao || salvando) return false; switch (acao.kind) { case "manual": case "edit": return descricao.trim().length > 0 && valorValido; case "apply": return pagamentoId !== ""; case "waived": case "contested": return motivo.trim().length > 0; case "delete": return true; }
  ```
- **aplicarMultaAoPagamento(id: string, pagamentoId: string)** — `src/components/compras/contract/contractPenaltyActions.ts`
  ```
  await atualizarMultaEmAberto(id, { status: "applied", applied_to_payment: true, pagamento_id: pagamentoId });
  ```
- **formatMoney(value: number)** — `src/components/compras/executive/ExecutiveAIInsights.tsx`
  ```
  
  ```
- **PriceVarianceAnalysis()** — `src/components/compras/executive/PriceVarianceAnalysis.tsx`
  ```
  const { data: priceVarianceData = [], isLoading } = usePriceVariance(); const top = priceVarianceData[0]; if (!isLoading && priceVarianceData.length === 0) { return ( <Card className="h-full border-white/5 bg-white/[0.03] backdrop-blur-2xl rounded-[2.5rem] overflow-hidden"> <CardHeader className="pb-2"> <CardTitle className="text-lg flex items-center gap-3 font-black text-white uppercase tracking-tight"> <div className="p-2 rounded-lg bg-violet-500/10 text-violet-400"> <GitCompare className="h-5 …
  ```
- **calculateChange(current: number, previous: number)** — `src/components/compras/executive/executiveDashboardData.ts`
  ```
  if (!previous) return 0; return ((current - previous) / previous) * 100;
  ```
- **calcularRotuloAlcadaDD135(valor: number, dados?: DadosAlcadaDD135)** — `src/components/compras/pending-approvals/pendingApprovalsData.ts`
  ```
  return rotuloInformativoAlcada( decidirAlcadaSolicitacao({ valorTotal: valor, fornecedorHomologado: dados?.fornecedorHomologado ?? true, cotacoesAnexadas: dados?.cotacoesAnexadas ?? 0, }) );
  ```
- **generateQuotesFromSuppliers(fornecedores: FornecedorLike[], productName: string, qty: number, linkedProductSuppliers: LinkedSupplierLike[] = [], quo)** — `src/components/compras/price-comparator/priceComparatorHelpers.ts`
  ```
  const quotes: PriceQuote[] = fornecedores.map((f) => { const linked = linkedProductSuppliers.find((ls) => ls.fornecedor_id === f.id); /* Etapa 216: o produto pode ter varias cotacoes por fornecedor ao longo do */ /* tempo; `find` pegava a primeira que a API devolvesse. Compara com a mais */ /* recente, que e a referencia de negociacao. */ const quoted = quotedPrices .filter((q) => q.fornecedor_id === f.id) .sort((a, b) => String(b.created_at ?? '').localeCompare(String(a.created_at ?? '')))[0]; …
  ```
- **usePriceHistoryAnalysis(cotacoes: CotacaoRecord[], filtered: CotacaoRecord[], fornecedorMap: Map<string, string>, solicitacaoMap: Map<string, st)** — `src/components/compras/price-history/priceHistoryHelpers.ts`
  ```
  const trend = useMemo(() => { if (filtered.length < 2) return null; const half = Math.ceil(filtered.length / 2); const recent = filtered.slice(half); const older = filtered.slice(0, half); const avgRecent = recent.reduce((s, c) => s + c.valor_unitario, 0) / recent.length; const avgOlder = older.reduce((s, c) => s + c.valor_unitario, 0) / older.length; const change = avgOlder > 0 ? ((avgRecent - avgOlder) / avgOlder) * 100 : 0; return { avgRecent, avgOlder, change, amostras: filtered.length }; }, …
  ```
- **round(value: number, decimals = 0)** — `src/components/compras/procurement-kpis/deriveKpiSnapshot.ts`
  ```
  const factor = 10 ** decimals; return Math.round(value * factor) / factor;
  ```
- **calcularNotaGeral(metrics: SupplierScore['metrics'])** — `src/components/compras/scorecard/supplierScorecardData.ts`
  ```
  let soma = 0; let pesos = 0; for (const chave of Object.keys(PESOS) as (keyof typeof PESOS)[]) { const valor = metrics[chave]; if (valor === null) continue; soma += valor * PESOS[chave]; pesos += PESOS[chave]; } return pesos > 0 ? Math.round(soma / pesos) : null;
  ```
- **taxaEntregaNoPrazo(orders: readonly SlaOrderInput[])** — `src/components/compras/sla-analysis/slaAnalysisData.ts`
  ```
  let comparaveis = 0; let noPrazo = 0; for (const o of orders) { const real = toDate(o.data_entrega); const prev = toDate(o.data_previsao); if (!real || !prev) continue; comparaveis += 1; if (real.getTime() <= prev.getTime()) noPrazo += 1; } if (comparaveis === 0) return null; return Math.round((noPrazo / comparaveis) * 1000) / 10;
  ```
- **ScoresTab({ selectedCotacoes, pieData, getScore }: Pick<ChartProps, 'selectedCotacoes' | 'pieData' | 'getScore'>)** — `src/components/compras/visual-comparador/ComparadorCharts.tsx`
  ```
  return ( <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="h-full"> <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 h-full"> <Card> <CardHeader className="pb-2"> <CardTitle className="text-lg flex items-center gap-2"> <Star className="w-5 h-5 text-warning" /> Pontuação Geral </CardTitle> </CardHeader> <CardContent className="h-[calc(100%-60px)]"> <ResponsiveContainer width="100%" height="100%"> <RechartsPieChart> <Pie data={pieData} cx="50%" cy …
  ```
- **validarLance(entrada: { valor: number; melhorLance: number; fornecedorId?: string | null; dataEncerramento?: string | null; agora?: D)** — `src/components/licitacoes/ReverseAuctionRoom.tsx`
  ```
  const { valor, melhorLance, fornecedorId, dataEncerramento } = entrada; const agora = entrada.agora ?? new Date(); if (!fornecedorId) { return { ok: false, motivo: 'Selecione o fornecedor que esta lancando.' }; } if (dataEncerramento) { const fim = new Date(dataEncerramento); if (!Number.isNaN(fim.getTime()) && agora > fim) { return { ok: false, motivo: 'Leilao encerrado: nao e mais possivel enviar lances.' }; } } if (!Number.isFinite(valor) || valor <= 0) { return { ok: false, motivo: 'Informe …
  ```
- **applyAdvancedFilters(pagamentos: Pagamento[], filters: PagamentoFiltersState)** — `src/components/pagamentos/PagamentoAdvancedFilters.tsx`
  ```
  let result = pagamentos; const hoje = new Date(); if (filters.search) { const term = filters.search.toLowerCase(); result = result.filter(p => p.numero.toLowerCase().includes(term) || p.fornecedor?.razao_social?.toLowerCase().includes(term) || p.numero_nf?.toLowerCase().includes(term) ); } if (filters.status !== "todos") { result = result.filter(p => p.status === filters.status); } if (filters.formaPagamento !== "todos") { result = result.filter(p => p.forma_pagamento === filters.formaPagamento) …
  ```
- **aplicarTipo(novo: TipoCompra)** — `src/components/pedidos/SolicitarPagamentoDialog.tsx`
  ```
  setTipo(novo); setParcelas(PRESETS_PARCELAS[novo].parcelas.map((p) => ({ ...p })));
  ```
- **alterarParcela(i: number, mudanca: Partial<ParcelaPedida>)** — `src/components/pedidos/SolicitarPagamentoDialog.tsx`
  ```
  
  ```
- **valorLegivel(valor: unknown)** — `src/components/pedidos/detalhesDaOcorrencia.ts`
  ```
  if (valor === null || valor === undefined) return null; if (typeof valor === 'boolean') return valor ? 'sim' : 'não'; if (typeof valor === 'number') return Number.isFinite(valor) ? valor.toLocaleString('pt-BR') : null; if (typeof valor === 'string') return valor.trim() === '' ? null : valor.trim(); if (Array.isArray(valor)) { const itens = valor.map(valorLegivel).filter((v): v is string => v !== null); return itens.length ? itens.join(', ') : null; } if (typeof valor === 'object') { const partes …
  ```
- **parcelasComDiferenca(comprovantes: Array<{ valor?: number | null; valor_solicitado?: number | null }>,)** — `src/components/pedidos/diferencaDoComprovante.ts`
  ```
  return comprovantes.filter( (c) => diferencaDoComprovante(c.valor, c.valor_solicitado).situacao !== 'igual', ).length;
  ```
- **invalidar()** — `src/components/security/SecretRotationPanel.tsx`
  ```
  void queryClient.invalidateQueries({ queryKey: ['secret-rotation-schedule'] });
  ```
- **FeedbackSettingsPanel()** — `src/components/settings/FeedbackSettingsPanel.tsx`
  ```
  const { soundEnabled, hapticEnabled, volume, setSoundEnabled, setHapticEnabled, setVolume } = useFeedbackPreferences(); const feedback = useFeedback(); const testButtons = [ { label: "Sucesso", icon: Check, action: feedback.success, color: "text-success" }, { label: "Erro", icon: X, action: feedback.error, color: "text-destructive" }, { label: "Aviso", icon: AlertTriangle, action: feedback.warning, color: "text-warning" }, { label: "Info", icon: Info, action: feedback.info, color: "text-info" }, …
  ```
- **valorValido(valor: number)** — `src/features/aprovacoes/alcadaSolicitacao.ts`
  ```
  Number.isFinite(valor) && valor > 0;
  ```
- **calcularEscalonamentoAlcada(decisao: DecisaoAlcadaSolicitacao, abertaEm: Date, agora: Date, jaRespondida = false,)** — `src/features/aprovacoes/alcadaSolicitacao.ts`
  ```
  if (decisao.modo !== 'aprovacao' || !decisao.escalonamento) { return { escalar: false, paraPapel: null, venceEm: null }; } const { paraPapel, aposHoras } = decisao.escalonamento; const venceEm = new Date(abertaEm.getTime() + aposHoras * 3_600_000); return { escalar: !jaRespondida && agora.getTime() >= venceEm.getTime(), paraPapel, venceEm };
  ```
- **pesoValido(valor: unknown)** — `src/features/sourcing/questionario.ts`
  ```
  const n = typeof valor === 'number' ? valor : Number.parseFloat(String(valor ?? '')); if (!Number.isFinite(n) || n < 0) return 0; return Math.min(PESO_MAXIMO, Math.round(n * 100) / 100);
  ```
- **totalDePaginas(total: number, porPagina: number)** — `src/hooks/catalogoPaginacao.ts`
  ```
  if (porPagina <= 0) return 1; return Math.max(1, Math.ceil(Math.max(0, total) / porPagina));
  ```
- **paginaValida(pagina: number, total: number, porPagina: number)** — `src/hooks/catalogoPaginacao.ts`
  ```
  const ultima = totalDePaginas(total, porPagina); if (!Number.isFinite(pagina)) return 1; return Math.min(Math.max(1, Math.trunc(pagina)), ultima);
  ```
- **precoMedioLegivel(valor: number | null | undefined)** — `src/hooks/catalogoPaginacao.ts`
  ```
  
  ```
- **calcularTailSpend(pedidos: PedidoRow[])** — `src/hooks/executiveDashboardDerive.ts`
  ```
  valor: number; percentual: number
  ```
- **invalidarListasDeCategoria(queryClient: ReturnType<typeof useQueryClient>)** — `src/hooks/useCategorias.ts`
  ```
  for (const chave of ['categorias', 'categorias-list', 'fornecedores-by-category', 'fornecedor-categorias']) { queryClient.invalidateQueries({ queryKey: [chave] }); }
  ```
- **calculateTrend(current: number, previous: number)** — `src/hooks/useDashboardKPIs.ts`
  ```
  if (previous === 0) return 0; return ((current - previous) / previous) * 100;
  ```
- **generateSparkline(_base: number, _count: number = 7)** — `src/hooks/useDashboardKPIs.ts`
  ```
  [];
  ```
- **roundOrNull(v: number | null)** — `src/hooks/useExecutiveDashboardData.ts`
  ```
  (v === null ? null : Math.round(v));
  ```
- **roundOrNull(v: number | null)** — `src/hooks/useExecutiveDashboardData.ts`
  ```
  (v === null ? null : Math.round(v));
  ```
- **calc(str: string, weights: number[])** — `src/hooks/useFornecedores.ts`
  ```
  
  ```
- **invalidar()** — `src/hooks/useHomologacaoFornecedor.ts`
  ```
  queryClient.invalidateQueries({ queryKey: ['homologacao-checklist'] }); queryClient.invalidateQueries({ queryKey: ['homologacao-fornecedor'] });
  ```
- **calcularLimiteAlcada({ pisoDaMatriz, limiteDoCentroDeCusto }: FontesDoLimite)** — `src/hooks/useLimiteAlcada.ts`
  ```
  const centroValido = limiteDoCentroDeCusto !== null && Number.isFinite(limiteDoCentroDeCusto) && limiteDoCentroDeCusto > 0 ? limiteDoCentroDeCusto : null; const candidatos: { valor: number; origem: LimiteAlcada["origem"] }[] = []; if (pisoDaMatriz !== null && Number.isFinite(pisoDaMatriz)) { candidatos.push({ valor: pisoDaMatriz, origem: "matriz" }); } if (centroValido !== null) { candidatos.push({ valor: centroValido, origem: "centro-de-custo" }); } candidatos.push({ valor: LIMITE_LEGADO, orige …
  ```
- **canTransition(from: string, to: string)** — `src/hooks/usePagamentos.ts`
  ```
  return transicaoPermitidaNaTela(VALID_PAGAMENTO_TRANSITIONS, from, to);
  ```
- **calcularVariacao(linhas: CotacaoLinha[])** — `src/hooks/usePriceVariance.ts`
  ```
  const porProduto = new Map<string, number[]>(); for (const linha of linhas) { const nome = linha.solicitacao?.produto?.nome?.trim(); const preco = num(linha.valor_unitario); if (!nome || preco === null) continue; const lista = porProduto.get(nome) ?? []; lista.push(preco); porProduto.set(nome, lista); } return [...porProduto.entries()] .filter(([, precos]) => precos.length > 1) .map(([item, precos]) => { const minPrice = Math.min(...precos); const maxPrice = Math.max(...precos); const avgPrice = …
  ```
- **usePriceVariance(limite = 500)** — `src/hooks/usePriceVariance.ts`
  ```
  const { tenantId, organizationId } = useAuth(); let tenant: string | null = null; try { tenant = resolverTenantId(tenantId, organizationId); } catch { tenant = null; } return useQuery({ queryKey: ['price-variance', tenant], enabled: !!tenant, staleTime: 1000 * 60 * 5, queryFn: async (): Promise<PriceVarianceItem[]> => { if (!tenant) return []; const { data, error } = await supabase .from('cotacoes') .select('valor_unitario, solicitacao:solicitacoes(produto:produtos(nome))') .eq('tenant_id', tena …
  ```
- **invalidar()** — `src/hooks/useQuestionarioRFx.ts`
  ```
  queryClient.invalidateQueries({ queryKey: chaveDoQuestionario(eventId) });
  ```
- **podeTransicionar(de: SourcingStatus, para: SourcingStatus)** — `src/hooks/useSourcingWorkflow.ts`
  ```
  return (TRANSICOES_SOURCING[de] ?? []).includes(para);
  ```
- **arredondar2(n: number)** — `src/hooks/useSourcingWorkflow.ts`
  ```
  Math.round(n * 100) / 100;
  ```
- **calcularTotalProposta(itens: PropostaItemInput[], totalDireto?: number | null,)** — `src/hooks/useSourcingWorkflow.ts`
  ```
  if (itens.length === 0) return arredondar2(totalDireto ?? 0); return arredondar2(itens.reduce((acc, i) => acc + i.precoUnitario * i.quantidade, 0));
  ```
- **generateId()** — `src/hooks/useWorkflowDLQ.ts`
  ```
  return `wdlq_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
  ```
- **validarNomeCategoria(nome: string, existentes: ReadonlyArray<{ id: string; nome: string }>, idEmEdicao?: string,)** — `src/lib/categoriasCadastro.ts`
  ```
  const normalizado = normalizarNomeCategoria(nome); if (normalizado.length < 2) return 'Informe um nome com pelo menos 2 letras.'; if (nome.trim().length > 80) return 'O nome pode ter no máximo 80 caracteres.'; const repetido = existentes.some( (c) => c.id !== idEmEdicao && normalizarNomeCategoria(c.nome) === normalizado, ); return repetido ? 'Já existe uma categoria com esse nome.' : null;
  ```
- **calcularAbatimentoCredito(credito: CreditoAtual, valorAplicado: number,)** — `src/lib/creditoFornecedor.ts`
  ```
  const valorUtilizadoAtual = Number(credito.valor_utilizado) || 0; const saldo = (Number(credito.saldo) || 0) - valorAplicado; return { valor_utilizado: valorUtilizadoAtual + valorAplicado, saldo: saldo < 0 ? 0 : saldo, status: saldo <= 0 ? 'utilizado' : 'ativo', };
  ```
- **valorCreditoDevolucao(itens: ItemAceite[], valorPedido: number)** — `src/lib/devolucaoAceite.ts`
  ```
  if (itens.length === 0) return Number(valorPedido) || 0; return resumoAceite(itens).valorAceito;
  ```
- **podeRegistrarAceite(status: string)** — `src/lib/devolucaoAceite.ts`
  ```
  return status === "recebida_fornecedor";
  ```
- **validarAceiteItem(quantidade: number, aceita: number, estado: string | null)** — `src/lib/devolucaoAceite.ts`
  ```
  const devolvida = Math.max(0, Math.floor(Number(quantidade) || 0)); const valor = Number(aceita); if (!Number.isFinite(valor)) return "Informe quantas peças o fornecedor aceitou (0 se nenhuma)."; if (!Number.isInteger(valor)) return "A quantidade aceita precisa ser um número inteiro."; if (valor < 0) return "A quantidade aceita não pode ser negativa."; if (valor > devolvida) return `A quantidade aceita não pode passar das ${devolvida} devolvidas.`; if (estado !== null && !estadoReconhecido(estad …
  ```
- **validarArquivoFoto(file: File)** — `src/lib/devolucaoFotos.ts`
  ```
  if (!file.type.startsWith('image/')) return `${file.name}: só fotos (imagem) são aceitas aqui`; if (file.size > TAMANHO_MAXIMO_FOTO_BYTES) return `${file.name}: maior que 8MB`; return null;
  ```
- **validarRastreioDevolucao(input: RastreioDevolucaoInput)** — `src/lib/devolucaoRastreio.ts`
  ```
  valores: RastreioDevolucaoGravavel; erros: RastreioDevolucaoErros;
  ```
- **formatCurrency(value: unknown)** — `src/lib/exportData.ts`
  ```
  if (value === null || value === undefined) return formatCurrencyCanonico(0); const num = Number(value); if (isNaN(num)) return ''; return formatCurrencyCanonico(num);
  ```
- **triggerFeedback(type: FeedbackType)** — `src/lib/feedbackToast.ts`
  ```
  const { soundEnabled, hapticEnabled, volume } = useFeedbackPreferences.getState(); /* Haptic feedback */ if (hapticEnabled && 'vibrate' in navigator) { navigator.vibrate(hapticPatterns[type]); } /* Sound feedback */ if (soundEnabled) { try { const audioContext = getAudioContext(); if (!audioContext) return; const config = soundConfigs[type]; const oscillator = audioContext.createOscillator(); const gainNode = audioContext.createGain(); oscillator.type = config.type; oscillator.frequency.setValue …
  ```
- **aplicar()** — `src/lib/floating-fab-layer.ts`
  ```
  if (typeof document === "undefined") return; if (supressores > 0) document.body.setAttribute(ATTR, "hidden"); else document.body.removeAttribute(ATTR);
  ```
- **calculateDimensions(originalWidth: number, originalHeight: number, maxWidth: number, maxHeight: number)** — `src/lib/imageCompression.ts`
  ```
  width: number; height: number
  ```
- **totalDePaginas(pageSize: number, totalCount: number)** — `src/lib/paginacao.ts`
  ```
  if (!Number.isFinite(totalCount) || totalCount <= 0) return 1; return Math.max(1, Math.ceil(totalCount / Math.max(1, pageSize)));
  ```
- **generateOrderPDF(data: OrderPDFData)** — `src/lib/pdfGenerator.ts`
  ```
  const company: OrderPDFCompany = { ...DEFAULT_COMPANY, ...data.company }; const doc = new jsPDF(); const pageWidth = doc.internal.pageSize.getWidth(); /* Branding Colors */ const primaryColor = [13, 148, 136]; /* Teal-600 (approx) */ const secondaryColor = [71, 85, 105]; /* Slate-600 */ /* Header Background */ doc.setFillColor(primaryColor[0], primaryColor[1], primaryColor[2]); doc.rect(0, 0, pageWidth, 40, 'F'); /* Title */ doc.setFontSize(24); doc.setTextColor(255, 255, 255); doc.setFont("helv …
  ```
- **validarParcelas(parcelas: ParcelaPedida[])** — `src/lib/pedidoPagamento.ts`
  ```
  if (parcelas.length < 1 || parcelas.length > 12) return 'O pedido de pagamento precisa de 1 a 12 parcelas.'; for (const p of parcelas) { if (!(p.percentual > 0) || p.percentual > 100) return 'Cada parcela precisa de um percentual entre 0 e 100.'; if (!(p.gatilho in GATILHOS)) return 'Escolha quando cada parcela pode ser paga.'; } const soma = parcelas.reduce((s, p) => s + p.percentual, 0); if (Math.abs(soma - 100) > 0.01) return `As parcelas somam ${formatarPercentual(soma)}; precisam somar 100% …
  ```
- **valoresDasParcelas(valorTotal: number, parcelas: ParcelaPedida[])** — `src/lib/pedidoPagamento.ts`
  ```
  /* Em centavos inteiros: 1000.01 * 50% vira 500.01, como o numeric do banco. */ const totalCentavos = Math.round(valorTotal * 100); let acumulado = 0; return parcelas.map((p, i) => { const centavos = i === parcelas.length - 1 ? totalCentavos - acumulado : Math.round((totalCentavos * p.percentual) / 100); acumulado += centavos; return centavos / 100; });
  ```
- **mascararValor(valor: unknown, profundidade = 0)** — `src/lib/sentryPrivacidade.ts`
  ```
  if (typeof valor === "string") return mascararTexto(valor); if (valor === null || typeof valor !== "object") return valor; if (profundidade >= PROFUNDIDADE_MAXIMA) return "[cortado]"; if (Array.isArray(valor)) return valor.map((item) => mascararValor(item, profundidade + 1)); const saida: Record<string, unknown> = {}; for (const [chave, item] of Object.entries(valor as Record<string, unknown>)) { saida[chave] = CHAVE_DE_SEGREDO.test(chave) ? "[oculto]" : mascararValor(item, profundidade + 1); } …
  ```
- **precoUnitario(r: SourcingRecordLike)** — `src/lib/sourcingAnalytics.ts`
  ```
  
  ```
- **round2(value: number)** — `src/lib/sourcingAnalytics.ts`
  ```
  Math.round(value * 100) / 100;
  ```
- **round1(value: number)** — `src/lib/sourcingAnalytics.ts`
  ```
  Math.round(value * 10) / 10;
  ```
- **rpcGenerateSequentialNumber(supabase: SupabaseClient, params: { prefix: string; table_name: string },)** — `src/lib/supabaseRpc.ts`
  ```
  return supabase.rpc("generate_sequential_number", params) as unknown as RpcResult<string>;
  ```
- **rpcIsAccountLocked(supabase: SupabaseClient, params: { _email: string },)** — `src/lib/supabaseRpc.ts`
  ```
  return supabase.rpc("is_account_locked", params) as unknown as RpcResult<AccountLockStatus>;
  ```
- **generateUniqueKey()** — `src/lib/utils.ts`
  ```
  const c = globalThis.crypto; if (c?.randomUUID) { try { return c.randomUUID(); } catch { /* fall through */ } } const rand = c?.getRandomValues(new Uint32Array(2)); if (rand) return `k-${Date.now().toString(36)}-${Array.from(rand, (n) => n.toString(36)).join("")}`; return `k-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  ```
- **formatCurrency(value: number | null | undefined)** — `src/lib/utils.ts`
  ```
  if (value === null || value === undefined) return 'R$ 0,00'; return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value);
  ```
- **formatCurrencyCompact(value: number | null | undefined)** — `src/lib/utils.ts`
  ```
  
  ```
- **validarGrafoParaAtivar(etapas: ReadonlyArray<EtapaGrafo>, arestas: ReadonlyArray<ArestaGrafo>,)** — `src/lib/workflowEtapas.ts`
  ```
  const problemas: string[] = []; const inicios = etapas.filter((e) => e.type === "start"); if (inicios.length === 0) { problemas.push("Falta a etapa de Início: o motor aborta com “Start node not found”."); } else if (inicios.length > 1) { problemas.push("Há mais de uma etapa de Início: o motor exige exatamente uma."); } else { const saidas = arestas.filter((a) => a.source_node_id === inicios[0].id).length; if (saidas === 0) problemas.push("A etapa de Início não tem conexão de saída."); else if (s …
  ```
- **calcularSlaMedioHoras(instancias: ReadonlyArray<{ started_at: string | null; completed_at: string | null }>,)** — `src/lib/workflowSla.ts`
  ```
  const duracoes: number[] = []; for (const inst of instancias) { if (!inst.started_at || !inst.completed_at) continue; const inicio = new Date(inst.started_at).getTime(); const fim = new Date(inst.completed_at).getTime(); if (!Number.isFinite(inicio) || !Number.isFinite(fim) || fim < inicio) continue; duracoes.push((fim - inicio) / 3_600_000); } if (duracoes.length === 0) return null; return duracoes.reduce((total, h) => total + h, 0) / duracoes.length;
  ```
- **calcularSLA(prazoEntrega: string | null | undefined, statusPedido: string)** — `src/pages/acompanhamento/AcompanhamentoHelpers.ts`
  ```
  if (statusPedido === 'ENTREGUE') { return { status: 'entregue', diasRestantes: 0, label: 'Entregue', color: 'text-success', bgColor: 'bg-success/10', icon: CheckCircle2 }; } /* Sem data de previsao nao existe prazo: inventar `hoje` fazia todo pedido sem */ /* data entrar como "Vence HOJE" e inflar o KPI de criticos (cenario J5-22). */ if (!prazoEntrega) { return { status: 'sem_prazo', diasRestantes: 0, label: 'Sem prazo definido', color: 'text-muted-foreground', bgColor: 'bg-muted/20', icon: Tim …
  ```
- **gerarEtapasPipeline(status: string, marcos: MarcosDoPipeline = {})** — `src/pages/acompanhamento/AcompanhamentoHelpers.ts`
  ```
  const todasEtapas = [ { id: 'solicitacao', nome: 'Solicitação' }, { id: 'cotacao', nome: 'Cotação' }, { id: 'pedido', nome: 'Pedido' }, { id: 'pagamento', nome: 'Pagamento' }, { id: 'transito', nome: 'Em Trânsito' }, { id: 'entregue', nome: 'Entregue' }, ]; const statusOrdem: Record<string, number> = { AGUARDANDO_COTACAO: 0, EM_COTACAO: 1, FORNECEDOR_SELECIONADO: 2, PEDIDO_GERADO: 2, AGUARDANDO_PAGAMENTO: 3, PAGO: 4, EM_TRANSITO: 4, PARCIAL: 4, ENTREGUE: 5, }; const etapaAtual = statusOrdem[stat …
  ```
- **valorNaCelula(valor: unknown)** — `src/pages/admin/AlertDetail.tsx`
  ```
  if (valor === null || valor === undefined) return "—"; if (typeof valor === "boolean") return valor ? "sim" : "nao"; if (typeof valor === "object") return JSON.stringify(valor); return String(valor);
  ```
- **converter()** — `src/pages/admin/CambioCotacoes.tsx`
  ```
  const valor = parseTaxa(teste.valor); if (!teste.de || !teste.para || !Number.isFinite(valor) || valor < 0) { toast.error("Informe valor, moeda de origem e moeda de destino."); return; } setConvertendo(true); setResultado(null); try { const { data, error } = await supabase.rpc("fx_convert", { _amount: valor, _from: teste.de, _to: teste.para, _date: teste.data, }); if (error) throw error; if (data === null || data === undefined) { setResultado(`Sem cotação ${teste.de} → ${teste.para} até ${format …
  ```
- **generateScimToken()** — `src/pages/admin/SSOConfig.tsx`
  ```
  if (!tenantId) { toast.error('Empresa não identificada'); return; } const bytes = new Uint8Array(32); crypto.getRandomValues(bytes); const token = 'scim_' + Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join(''); const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token)); const hash = Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join(''); const { error } = await supabase.from('sso_configurations').upsert({ tenant_id: tenantId, …
  ```
- **parseTaxa(texto: string)** — `src/pages/admin/cambio.ts`
  ```
  const limpo = texto.trim().replace(/\s/g, ""); if (!limpo) return NaN; const ponto = limpo.includes(",") ? limpo.replace(/\./g, "").replace(",", ".") : limpo; return /^\d+(\.\d+)?$/.test(ponto) ? Number(ponto) : NaN;
  ```
- **dataValida(iso: string)** — `src/pages/admin/cambio.ts`
  ```
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return false; const d = new Date(`${iso}T00:00:00Z`); return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === iso;
  ```
- **validarCotacao(f: CotacaoForm)** — `src/pages/admin/cambio.ts`
  ```
  if (!f.base || !f.quote) return "Escolha a moeda base e a moeda cotada."; if (normalizarMoeda(f.base) === normalizarMoeda(f.quote)) return "A moeda base e a cotada precisam ser diferentes."; const taxa = parseTaxa(f.taxa); if (!Number.isFinite(taxa) || taxa <= 0) return "Informe uma taxa maior que zero."; if (taxa >= TAXA_LIMITE_EXCLUSIVO) return "Taxa acima do limite aceito pelo banco (10 digitos inteiros)."; if (!dataValida(f.data)) return "Informe uma data valida."; return null;
  ```
- **podeReenfileirarLegado(row: OutboxLegadaRow)** — `src/pages/admin/filaEventos.ts`
  ```
  return row.status === 'dead';
  ```
- **podeReenfileirarEntrega(row: FilaTravadaRow)** — `src/pages/admin/filaEventos.ts`
  ```
  return row.status !== 'entregue';
  ```
- **validarAlteracaoDePapel(args: { atorId: string; alvoId: string; papelAtual: PapelAtribuivel | null; novoPapel: PapelAtribuivel | null; totalAdmi)** — `src/pages/admin/usuariosAdmin.ts`
  ```
  const { atorId, alvoId, papelAtual, novoPapel, totalAdmins } = args; if (papelAtual === novoPapel) return 'O usuário já está com esse papel.'; if (atorId === alvoId) return 'Você não pode alterar o seu próprio papel.'; if (papelAtual === 'admin' && novoPapel !== 'admin' && totalAdmins <= 1) { return 'Este é o último administrador: promova outro antes de tirar o papel dele.'; } return null;
  ```
- **aplicarPapel(client: Cliente, userId: string, novo: PapelAtribuivel | null)** — `src/pages/admin/usuariosAdmin.ts`
  ```
  const atuais = await client.from('user_roles').select('id, user_id, role').eq('user_id', userId); if (atuais.error) throw new Error(`Não foi possível ler o papel atual: ${atuais.error.message}`); const plano = planejarTrocaDePapel((atuais.data ?? []) as PapelLinha[], novo); if (plano.atualizar) { const r = await client.from('user_roles').update({ role: plano.atualizar.role }).eq('id', plano.atualizar.id).select('id'); if (r.error) throw new Error(`Não foi possível trocar o papel: ${r.error.messa …
  ```
- **validarPerfil(form: PerfilForm)** — `src/pages/admin/usuariosAdmin.ts`
  ```
  valores: PerfilValores; erros: Partial<Record<keyof PerfilForm, string>>
  ```
- **iteracoesValidas(valor: unknown)** — `src/pages/admin-telemetria/simulacaoHelpers.ts`
  ```
  const n = typeof valor === "number" ? valor : Number.parseInt(String(valor ?? ""), 10); if (!Number.isFinite(n)) return ITERACOES_PADRAO; return Math.min(ITERACOES_MAXIMO, Math.max(1, Math.trunc(n)));
  ```
- **computeStats(rows: TelemetryRow[])** — `src/pages/admin-telemetria/telemetriaHelpers.ts`
  ```
  const verySlow = rows.filter(r => r.severity === "very_slow").length; const slow = rows.filter(r => r.severity === "slow").length; const errors = rows.filter(r => r.severity === "error").length; const avgDuration = rows.length > 0 ? Math.round(rows.reduce((s, r) => s + r.duration_ms, 0) / rows.length) : 0; const tableStats = new Map<string, { count: number; totalMs: number; maxMs: number }>(); for (const r of rows) { const key = r.rpc_name || r.table_name || "unknown"; const prev = tableStats.ge …
  ```
- **valorDoDetalhe(detalhes: Record<string, unknown> | null | undefined)** — `src/pages/aprovacoes/aprovacoesData.ts`
  ```
  const valor = detalhes?.valor; return typeof valor === "number" && Number.isFinite(valor) ? valor : 0;
  ```
- **formatCurrency(v: number | null)** — `src/pages/catalogo-produtos/CatalogoProdutos.tsx`
  ```
  
  ```
- **priceVariation(p: Produto)** — `src/pages/catalogo-produtos/CatalogoProdutos.tsx`
  ```
  if (!p.preco_referencia || !p.ultimo_preco || p.preco_referencia === 0) return null; return ((p.ultimo_preco - p.preco_referencia) / p.preco_referencia) * 100;
  ```
- **valorHistoricoLabel(campo: string, valor: string | null | undefined)** — `src/pages/catalogo-xbz/xbzAuditoria.ts`
  ```
  if (valor === null || valor === undefined || !valor.trim()) return '—'; if (campo === 'idLoteDebitoStatus') { const n = Number(valor); const rotulo = Number.isInteger(n) ? PAGAMENTO_LABEL[pagamentoStatus(n)] : null; return rotulo ? `${rotulo} (${valor})` : `Código ${valor}`; } return statusEspelhoLinha(valor) || '—';
  ```
- **valorEspelho(valor: number | string | null | undefined)** — `src/pages/catalogo-xbz/xbzEspelho.ts`
  ```
  if (typeof valor === 'number') return Number.isFinite(valor) ? valor : null; if (typeof valor !== 'string' || !valor.trim()) return null; const n = Number(valor); return Number.isFinite(n) ? n : null;
  ```
- **validarQuantidade(quantidade: number, minimo: number, multiplo: number)** — `src/pages/catalogo-xbz/xbzHelpers.ts`
  ```
  if (!Number.isInteger(quantidade) || quantidade < 1) return 'Informe um número inteiro maior que zero.'; if (quantidade < minimo) return `A quantidade mínima é ${minimo}.`; if (multiplo > 1 && quantidade % multiplo !== 0) return `Use um múltiplo de ${multiplo}.`; return null;
  ```
- **cpfValido(valor: unknown)** — `src/pages/catalogo-xbz/xbzHelpers.ts`
  ```
  const cpf = somenteDigitos(valor); if (cpf.length !== 11 || /^(\d)\1{10}$/.test(cpf)) return false; const digito = (quantidade: number) => { let soma = 0; for (let i = 0; i < quantidade; i += 1) soma += Number(cpf[i]) * (quantidade + 1 - i); const resto = (soma * 10) % 11; return resto === 10 ? 0 : resto; }; return digito(9) === Number(cpf[9]) && digito(10) === Number(cpf[10]);
  ```
- **placaValida(valor: unknown)** — `src/pages/catalogo-xbz/xbzHelpers.ts`
  ```
  return /^[A-Z]{3}\d[A-Z0-9]\d{2}$/.test(normalizarPlaca(valor));
  ```
- **computeComplianceKPIs(data: ComplianceData[])** — `src/pages/compliance/complianceHelpers.ts`
  ```
  const infractors = data.filter(d => d.penalty_count > 0 || d.late_deliveries > 0 || d.rejected_count > 0); const compliant = data.filter(d => d.on_time_rate >= 95 && d.penalty_count === 0); const totalPenaltyValue = data.reduce((s, d) => s + Number(d.total_penalty_value), 0); const avgOnTimeRate = data.length > 0 ? data.reduce((s, d) => s + Number(d.on_time_rate), 0) / data.length : 0; return { infractors, compliant, totalPenaltyValue, avgOnTimeRate };
  ```
- **saldoExibidoDoCentroCusto(saldo: SaldoDoCentroCusto | undefined, tetoCadastrado: number | null | undefined,)** — `src/pages/configuracoes/ConfiguracoesCentroCusto.tsx`
  ```
  const teto = Number(tetoCadastrado ?? 0); if (!saldo) return { apurado: false, temOrcamento: false, teto, disponivel: null as number | null }; const temOrcamento = saldo.has_budget !== false && Number(saldo.budget_total ?? 0) > 0; return { apurado: true, temOrcamento, teto: temOrcamento ? Number(saldo.budget_total ?? 0) : teto, disponivel: temOrcamento ? Number(saldo.budget_available ?? 0) : null, };
  ```
- **valorComSinal(tipo: string, valor: number)** — `src/pages/configuracoes/ExtratoCentroCustoDialog.tsx`
  ```
  const comSinal = tipo === 'release' ? -valor : valor; return `${comSinal > 0 ? '+' : ''}${formatCurrency(comSinal)}`;
  ```
- **paraRanking(c: CotacaoComercial)** — `src/pages/cotacao/CotacoesComerciais.tsx`
  ```
  return { id: c.id, fornecedor: nomeDoFornecedor(c), tipo: c.tipo, descricao_item: c.descricao_item, tecnica: c.tecnica_gravacao, valor_total: Number(c.valor_total) || 0, prazo_entrega: Number(c.prazo_entrega) || 0, condicao_pagamento: c.condicao_pagamento, selecionada: c.selecionada, created_at: c.created_at, };
  ```
- **validarNovaProposta(p: Partial<NovaProposta>)** — `src/pages/cotacao/cotacaoComercial.ts`
  ```
  if (p.tipo !== 'comercial' && p.tipo !== 'servico_gravacao') { return { ok: false, erro: 'Escolha o tipo da cotacao: comercial ou gravacao.' }; } if (p.tipo === 'comercial' && !(p.descricao_item ?? '').trim()) { return { ok: false, erro: 'Diga qual produto esta sendo cotado (fora do catalogo).' }; } if (p.tipo === 'servico_gravacao' && !(p.tecnica ?? '').trim()) { return { ok: false, erro: 'Escolha a tecnica de gravacao cotada.' }; } if (!(p.fornecedor_id ?? '').trim()) { return { ok: false, err …
  ```
- **totalDaProposta(p: Pick<NovaProposta, 'quantidade' | 'valor_unitario' | 'valor_frete'>)** — `src/pages/cotacao/cotacaoComercial.ts`
  ```
  const total = p.valor_unitario * p.quantidade + (p.valor_frete || 0); return Math.round(total * 100) / 100;
  ```
- **podeReabrirCotacao(statusCotacao?: string | null)** — `src/pages/cotacao/cotacaoHelpers.ts`
  ```
  return statusCotacao === STATUS_COTACAO_REJEITADA;
  ```
- **telefoneValido(telefone?: string | null)** — `src/pages/cotacao/transmissaoFornecedor.ts`
  ```
  
  ```
- **rankingMaisRapido(propostas: readonly PropostaParaRanking[])** — `src/pages/cotacao/transmissaoFornecedor.ts`
  ```
  const comPrazo = propostas.filter( (p) => Number.isFinite(Number(p.prazoDias)) && Number(p.prazoDias) > 0, ); comPrazo.sort((a, b) => { const prazo = Number(a.prazoDias) - Number(b.prazoDias); if (prazo !== 0) return prazo; const precoA = Number.isFinite(Number(a.precoUnitario)) ? Number(a.precoUnitario) : Number.POSITIVE_INFINITY; const precoB = Number.isFinite(Number(b.precoUnitario)) ? Number(b.precoUnitario) : Number.POSITIVE_INFINITY; return precoA - precoB; }); const posicao = new Map(comP …
  ```
- **validar()** — `src/pages/documentos/RevisaoDocumentoFiscalDialog.tsx`
  ```
  const resultado = validarRevisaoFiscal(campos); if (!resultado.ok) { setErro(resultado.motivo); return; } setErro(null); /* Validade: a data informada tem que ser real (2026-02-31 passaria no */ /* formato AAAA-MM-DD e viraria 03/03 no banco). */ gravar.mutate({ ...resultado.campos, status: "validada", });
  ```
- **valorNumerico(valor: number | string | null | undefined)** — `src/pages/documentos/conciliacaoFiscal.ts`
  ```
  if (valor === null || valor === undefined || valor === "") return null; const numero = Number(valor); return Number.isFinite(numero) ? numero : null;
  ```
- **serieValida(valor: string)** — `src/pages/documentos/leituraXmlFiscal.ts`
  ```
  somenteDigitos(valor, 3);
  ```
- **valorMonetarioDigitado(texto: string)** — `src/pages/documentos/revisaoFiscal.ts`
  ```
  const limpo = texto.replace(/\s|R\$/g, ""); if (!limpo) return null; const normalizado = limpo.includes(",") ? limpo.replace(/\./g, "").replace(",", ".") : limpo; if (!/^\d+(\.\d{1,2})?$/.test(normalizado)) return null; const valor = Number.parseFloat(normalizado); if (!Number.isFinite(valor) || valor <= 0) return null; return Math.round(valor * 100) / 100;
  ```
- **saldoDepoisDaMovimentacao(saldoAtual: number, tipo: TipoMovimentacaoManual, quantidade: number,)** — `src/pages/estoque/movimentacaoEstoque.ts`
  ```
  if (!Number.isFinite(quantidade)) return saldoAtual; if (tipo === 'saida') return saldoAtual - Math.abs(quantidade); if (tipo === 'entrada') return saldoAtual + Math.abs(quantidade); return saldoAtual + quantidade;
  ```
- **GerarOrdem()** — `src/pages/gerar-ordem/GerarOrdem.tsx`
  ```
  const { user, tenantId, selectedEmpresaId } = useAuth(); const navigate = useNavigate(); const [searchParams] = useSearchParams(); const solicitacaoId = searchParams.get("solicitacao"); const cotacaoId = searchParams.get("cotacao"); const [copiado, setCopiado] = useState<string | null>(null); const [mensagemWhatsApp, setMensagemWhatsApp] = useState(""); const [mensagemEmail, setMensagemEmail] = useState(""); const [assuntoEmail, setAssuntoEmail] = useState(""); const [frete, setFrete] = useState …
  ```
- **gerarMensagemWhatsApp()** — `src/pages/gerar-ordem/GerarOrdem.tsx`
  ```
  setMensagemWhatsApp(buildWhatsAppMessage( { nome_fantasia: fornecedor.nome_fantasia || '', razao_social: fornecedor.razao_social }, solicitacao, numeroParaMensagem, total, frete, desconto, observacoes, condicaoPagamentoDaCotacao, ));
  ```
- **gerarMensagemEmail()** — `src/pages/gerar-ordem/GerarOrdem.tsx`
  ```
  const { assunto, corpo } = buildEmailMessage( solicitacao, numeroParaMensagem, subtotal, total, frete, desconto, observacoes, { empresa: empresaEntrega?.nome_fantasia || empresaEntrega?.razao_social || empresaEntrega?.name || null, endereco: formatarEnderecoEntrega(empresaEntrega?.endereco_fiscal), }, condicaoPagamentoDaCotacao, ); setAssuntoEmail(assunto); setMensagemEmail(corpo);
  ```
- **descontoSuperaSubtotal(desconto: number, subtotal: number)** — `src/pages/gerar-ordem/gerarOrdemHelpers.ts`
  ```
  
  ```
- **applyPeriodPreset(preset: string)** — `src/pages/historico/HistoricoCompras.tsx`
  ```
  setPeriodPreset(preset); const today = new Date(); switch (preset) { case "7d": setDateRange({ from: subDays(today, 7), to: today }); break; case "30d": setDateRange({ from: subDays(today, 30), to: today }); break; case "90d": setDateRange({ from: subDays(today, 90), to: today }); break; case "thisMonth": setDateRange({ from: startOfMonth(today), to: endOfMonth(today) }); break; case "lastMonth": { const lm = subMonths(today, 1); setDateRange({ from: startOfMonth(lm), to: endOfMonth(lm) }); brea …
  ```
- **arredondar(n: number)** — `src/pages/licitacoes/licitacaoScore.ts`
  ```
  Math.round(n * 100) / 100;
  ```
- **calcularScorePreco(valorProposta: number, valorEstimado: number | null | undefined)** — `src/pages/licitacoes/licitacaoScore.ts`
  ```
  const estimado = valorEstimado || 0; if (estimado <= 0) return 50; return arredondar(limitar(100 - (valorProposta / estimado - 1) * 100));
  ```
- **calcularScoreTotal(tipo: string | null | undefined, scorePreco: number | null | undefined, scoreTecnico: number | null | undefined,)** — `src/pages/licitacoes/licitacaoScore.ts`
  ```
  const preco = limitar(scorePreco ?? 0); const tecnico = limitar(scoreTecnico ?? 0); if (tipo === 'melhor_tecnica') return arredondar(tecnico); if (tipo === 'tecnica_preco') { return arredondar(tecnico * PESO_TECNICA_EM_TECNICA_E_PRECO + preco * (1 - PESO_TECNICA_EM_TECNICA_E_PRECO)); } return arredondar(preco);
  ```
- **valorDoPagamento(row: Pick<TrilhaRow, 'old_data' | 'new_data'>)** — `src/pages/pagamentos/trilhaFinanceira.ts`
  ```
  const novo = objetoDoSnapshot(row.new_data); const antigo = objetoDoSnapshot(row.old_data); for (const bruto of [novo?.valor, antigo?.valor]) { if (typeof bruto === 'number' && Number.isFinite(bruto)) return bruto; if (typeof bruto === 'string' && bruto.trim() !== '' && Number.isFinite(Number(bruto))) { return Number(bruto); } } return null;
  ```
- **calcularPrazo(pedido: Pedido,)** — `src/pages/pedidos/PedidoDetailsDialog.tsx`
  ```
  diasRestantes: number; totalDays: number; entregue: boolean
  ```
- **invalidarItens()** — `src/pages/pedidos/PedidoDetailsDialog.tsx`
  ```
  queryClient.invalidateQueries({ queryKey: ['pedido-itens-extended', pedido?.id] }); queryClient.invalidateQueries({ queryKey: ['dashboard-solicitacoes'] }); queryClient.invalidateQueries({ queryKey: ['dashboard-pedidos'] });
  ```
- **lerPreco(texto: string)** — `src/pages/portal/FormularioProposta.tsx`
  ```
  const n = lerNumero(texto); /* Folga acima do erro do ponto flutuante no teto de preço; uma terceira casa difere em pelo menos 0,1. */ const duasCasas = Math.abs(n * 100 - Math.round(n * 100)) < 1e-4; return n >= 0 && n <= 999_999_999 && duasCasas ? n : NaN;
  ```
- **podeHomologar(linhas: LinhaChecklist[])** — `src/pages/qualificacao/homologacao.ts`
  ```
  return desfechoPermitido(linhas) === 'homologado';
  ```
- **itensElegiveis(itens: ItemConferido[], produtoPorItem: Record<string, string> = {})** — `src/pages/recebimento/entradaEstoque.ts`
  ```
  produto_id: string
  ```
- **valorOriginalAposComplementar(valorOriginal: number, valorComplementar: number)** — `src/pages/recebimento/pedidoComplementar.ts`
  ```
  const original = Number(valorOriginal) || 0; const complementar = Number(valorComplementar) || 0; const restante = Math.round((original - complementar) * 100) / 100; return restante < 0 ? 0 : restante;
  ```
- **valorEntregueDoOriginal(itens: OrderItem[], receivedQty: Record<string, number>,)** — `src/pages/recebimento/pedidoComplementar.ts`
  ```
  return itens.reduce((soma, item) => { const recebida = receivedQty[item.id] || 0; if (recebida <= 0) return soma; return soma + recebida * (Number(item.valor_unitario) || 0); }, 0);
  ```
- **validarChecklist(draft: ChecklistDraft)** — `src/pages/recebimento/recebimentoChecklist.ts`
  ```
  if (!draft.enabled) return null; for (const { key, label } of CRITERIOS_CHECKLIST) { const nota = draft[key]; if (!Number.isInteger(nota) || nota < NOTA_MINIMA || nota > NOTA_MAXIMA) { return `Nota de ${label} deve ser de ${NOTA_MINIMA} a ${NOTA_MAXIMA}`; } } if (draft.rejected && !draft.rejection_reason.trim()) { return "Informe o motivo da rejeição da conferência de qualidade"; } return null;
  ```
- **aplicarStatusRecebimento(atualizarPedido: AtualizarPedido, pedidoId: string, statusAtual: string, alvo: 'entregue' | 'parcial', observacoes: stri)** — `src/pages/recebimento/recebimentoHelpers.ts`
  ```
  const caminho = caminhoDeStatus(statusAtual, alvo); if (!caminho) return `Transicao de status invalida: ${statusAtual} -> ${alvo}`; /* Sem transicao a aplicar, um UPDATE so para as observacoes do recebimento. */ const passos: (string | null)[] = caminho.length > 0 ? caminho : [null]; for (const [i, status] of passos.entries()) { const campos: CamposStatusPedido = {}; if (status) campos.status = status; if (i === 0 && observacoes !== null) campos.observacoes = observacoes; if (status === 'entregu …
  ```
- **validar()** — `src/pages/sourcing/EditarEventoDialog.tsx`
  ```
  if (!titulo.trim() || !prazo) return 'Preencha o título e a data de fechamento.'; if (prazo !== prazoOriginal && !(new Date(prazo).getTime() > Date.now())) { return 'A nova data de fechamento precisa ser no futuro.'; } /* CHECK `sourcing_events_dates_order`: o fechamento nao passa do prazo de avaliacao. */ const limite = original.evento.evaluation_deadline; if (prazo !== prazoOriginal && limite && new Date(prazo) > new Date(limite)) { return `A data de fechamento não pode passar do prazo de aval …
  ```
- **validarActionUrl(bruto: unknown)** — `supabase/functions/_shared/actionUrl.ts`
  ```
  if (bruto === undefined || bruto === null || bruto === "") { return { ok: true, valor: null }; } if (typeof bruto !== "string") { return { ok: false, motivo: "action_url deve ser string" }; } const valor = bruto.trim(); if (valor === "") return { ok: true, valor: null }; if (valor.length > TAMANHO_MAX) { return { ok: false, motivo: `action_url maior que ${TAMANHO_MAX} caracteres` }; } if (CONTROLE.test(valor)) { return { ok: false, motivo: "action_url tem espaco ou caractere de controle" }; } /* …
  ```
- **canRequest()** — `supabase/functions/_shared/circuit_breaker.ts`
  ```
  if (this.state === "open") { if (Date.now() - this.openedAt >= this.opts.cooldownMs) { this.state = "half_open"; return true; } return false; } return true;
  ```
- **validate(schema: z.ZodSchema, payload: any)** — `supabase/functions/_shared/contracts.ts`
  ```
  const result = schema.safeParse(payload); if (!result.success) { return { isValid: false, errors: result.error.errors.map((e: any) => `${e.path.join('.')}: ${e.message}`) }; } return { isValid: true, data: result.data };
  ```
- **generateMutations(schema: any, validBase: any)** — `supabase/functions/_shared/fuzzer.ts`
  ```
  const mutations: any[] = []; /* Support Discriminated Unions and regular Objects */ const shape = schema instanceof z.ZodObject ? schema.shape : (schema._def?.options?.[0]?.shape || schema._def?.shape || {}); const keys = Object.keys(shape); /* 1. Missing required fields */ keys.forEach(key => { const mutation = { ...validBase }; delete mutation[key]; mutations.push({ type: `missing_${key}`, payload: mutation }); }); /* 2. Wrong types for fields */ keys.forEach(key => { const mutation = { ...val …
  ```
- **defaultShouldRetry(err: unknown)** — `supabase/functions/_shared/retry.ts`
  ```
  const msg = (err as Error)?.message?.toLowerCase() ?? ""; /* Timeouts, resets, 5xx e 429 são retryable */ return /timeout|timed out|econnreset|network|fetch failed|5\d\d|429/.test(msg);
  ```
- **validateAuth(req: Request)** — `supabase/functions/_shared/security.ts`
  ```
  const authHeader = req.headers.get('Authorization'); if (!authHeader) { throw new Error('Missing Authorization header'); } return authHeader;
  ```
- **extractPriceTiers(optional: Record<string, unknown>, maxTiers = 10)** — `supabase/functions/_shared/spot_api.ts`
  ```
  minQty: number; price: number
  ```
- **priceForQuantity(tiers: ReadonlyArray<{ minQty: number; price: number }>, quantity: number,)** — `supabase/functions/_shared/spot_api.ts`
  ```
  let selected: number | null = null; for (const tier of tiers) { if (quantity >= tier.minQty) selected = tier.price; } return selected ?? (tiers.length > 0 ? tiers[0].price : null);
  ```
- **rank([stamp, order]: readonly [string, Record<string, unknown>])** — `supabase/functions/_shared/spot_api.ts`
  ```
  
  ```
- **shouldRetrySpot(error: unknown)** — `supabase/functions/_shared/spot_api.ts`
  ```
  const spot = (error as { spot?: ReturnType<typeof describeSpotError> }).spot; if (spot) return spot.retryable; return /timeout|network|fetch failed|5\d\d/i.test((error as Error)?.message ?? "");
  ```
- **gerarTarefaDeCompras(cliente: ClienteRpc, e: EventoDeCompras)** — `supabase/functions/_shared/tarefasDeCompras.ts`
  ```
  const { data, error } = await cliente.rpc("supply_processar_evento_tarefas", { p_evento_id: e.evento_id, p_tipo: e.tipo, p_origem: e.origem, p_dados: e.dados, }); if (error) throw new Error(error.message); /* A funcao do banco nao lanca: devolve `erro` para nao desfazer o evento de quem a chamou. */ const r = (data ?? {}) as { erro?: string; repetido?: boolean; sem_tratador?: boolean; criadas?: unknown[] }; if (r.erro) throw new Error(r.erro); /* Regra desligada no banco e escolha de quem admini …
  ```
- **validateMethod(req: Request, methods: string[])** — `supabase/functions/_shared/validation.ts`
  ```
  if (!methods.includes(req.method)) { throw new Error(`Method ${req.method} not allowed. Use: ${methods.join(', ')}`); }
  ```
- **bloqueioGerarPedidos(tentativas: TentativaGerarPedidos[], agoraMs: number)** — `supabase/functions/_shared/xbz_carrinho.ts`
  ```
  const dentroDe = (t: TentativaGerarPedidos, segundos: number) => agoraMs - Date.parse(t.created_at) <= segundos * 1000; if (tentativas.some((t) => t.success && dentroDe(t, DEDUP_SUCESSO_SEGUNDOS))) { return "Um pedido já foi gerado há poucos segundos. Confira a aba Pedidos antes de tentar novamente."; } if (tentativas.some((t) => t.response_status === 504 && dentroDe(t, DEDUP_INCERTO_SEGUNDOS))) { return "A última tentativa terminou sem resposta da XBZ. Confira a aba Pedidos e aguarde 5 minutos …
  ```
- **cpfValido(valor: unknown)** — `supabase/functions/_shared/xbz_portador.ts`
  ```
  const cpf = somenteDigitos(valor); if (cpf.length !== 11 || /^(\d)\1{10}$/.test(cpf)) return false; const digito = (quantidade: number) => { let soma = 0; for (let i = 0; i < quantidade; i += 1) soma += Number(cpf[i]) * (quantidade + 1 - i); const resto = (soma * 10) % 11; return resto === 10 ? 0 : resto; }; return digito(9) === Number(cpf[9]) && digito(10) === Number(cpf[10]);
  ```
- **placaValida(valor: unknown)** — `supabase/functions/_shared/xbz_portador.ts`
  ```
  return /^[A-Z]{3}\d[A-Z0-9]\d{2}$/.test(normalizarPlaca(valor));
  ```
- **iguaisEmTempoConstante(a: string, b: string)** — `supabase/functions/_shared/promo-tarefas/assinatura.ts`
  ```
  if (a.length !== b.length) return false; let diferenca = 0; for (let i = 0; i < a.length; i++) diferenca |= a.charCodeAt(i) ^ b.charCodeAt(i); return diferenca === 0;
  ```
- **validarContrato(tipo: string, versao: number, payload: unknown)** — `supabase/functions/_shared/promo-tarefas/contrato.ts`
  ```
  const esquema = ESQUEMAS[chaveDoContrato(tipo, versao)] as Esquema | undefined; if (!esquema) throw new Error(`contrato_nao_registrado: ${tipo} v${versao}`); const c: Coletor = { erros: [], falhas: [] }; conferir(esquema, payload, 'payload', c); return { ok: c.erros.length === 0, erros: c.erros, falhas: c.falhas };
  ```
- **valorNoCaminho(entrada: unknown, caminho: ReadonlyArray<string | number>)** — `supabase/functions/_shared/promo-tarefas/validacao.ts`
  ```
  let atual = entrada; for (const passo of caminho) { if (atual === null || typeof atual !== 'object') return undefined; atual = (atual as Record<string | number, unknown>)[passo]; } return atual;
  ```
- **podeDesativar(alvoEhAdmin: boolean, adminsAtivosRestantes: number)** — `supabase/functions/admin-usuarios/acoes.ts`
  ```
  return !alvoEhAdmin || adminsAtivosRestantes > 0;
  ```
- **shouldRecordDeadLetter(status: DispatchStatus, alertType: string)** — `supabase/functions/alert-dispatcher/dispatchStatus.ts`
  ```
  return status === "exhausted" && alertType !== DEAD_LETTER_ALERT_TYPE;
  ```
- **shouldSendFollowUp(cotacao: StaleCotacaoRow, solicitanteId: string | null | undefined, ultimoFollowUpIso: string | null | undefined, now: D)** — `supabase/functions/check-cotacao-followup/cotacaoFollowUp.ts`
  ```
  if (!solicitanteId) return { shouldNotify: false, reason: "sem_destinatario" }; if (ultimoFollowUpIso) { const last = Date.parse(ultimoFollowUpIso); if (!Number.isNaN(last) && now.getTime() - last < dedupeHours * 60 * 60 * 1000) { return { shouldNotify: false, reason: "recente_duplicado" }; } } return { shouldNotify: true };
  ```
- **scanTreeShakingViaGitHub(rawBase: string,)** — `supabase/functions/dependency-health/index.ts`
  ```
  if (!GITHUB_DISPATCH_TOKEN) return null; const or = deriveOwnerRepo(rawBase); if (!or) return null; const q = encodeURIComponent( `from "date-fns" repo:${or.owner}/${or.repo} path:src`, ); const url = `https://api.github.com/search/code?q=${q}&per_page=50`; try { const res = await fetch(url, { headers: { Authorization: `Bearer ${GITHUB_DISPATCH_TOKEN}`, Accept: "application/vnd.github.text-match+json",
  ```
- **computePackageHealth(pkg: any, lockText: string, entry: TrackedEntry,)** — `supabase/functions/dependency-health/index.ts`
  ```
  let spec: string = pkg?.[entry.location]?.[entry.npmName] ?? ""; if (!spec) { const altLoc: TrackedEntry["location"] = entry.location === "dependencies" ? "devDependencies" : "dependencies"; spec = pkg?.[altLoc]?.[entry.npmName] ?? ""; } const locked = resolveLockedVersion(lockText, entry.npmName) ?? ""; const installed = locked; /* edge cannot read node_modules */ const exactPinned = /^\d+\.\d+\.\d+$/.test(spec); const normalizedSpec = spec.replace(/^[\^~]/, ""); const driftDetected = Boolean(s …
  ```
- **gerar(e)** — `supabase/functions/eventos-inbox/tarefaDeCompras_test.ts`
  ```
  chamadas.push(e); if (opts.falhaNa === chamadas.length) return Promise.reject(new Error('motor fora')); if (opts.semRegra) return Promise.resolve({ repetido: false, criadas: 0, motivo: 'sem_regra_ativa' as const }); return Promise.resolve({ repetido: opts.repetido ?? false, criadas: opts.repetido ? 0 : 1 });
  ```
- **podeOperarFiscal(papeis: string[])** — `supabase/functions/fiscal-orchestrator/regras.ts`
  ```
  return papeis.some((p) => PAPEIS_FISCAIS.includes(p));
  ```
- **validarFilePathNota(filePath: unknown, userId: string)** — `supabase/functions/process-invoice-idp/filePath.ts`
  ```
  if (typeof filePath !== "string" || filePath.length === 0) { return recusa(400, "filePath inválido", "filePath ausente ou não é string"); } if (filePath.length > MAX_FILE_PATH_LEN) { return recusa(400, "filePath inválido", `filePath acima de ${MAX_FILE_PATH_LEN} caracteres`); } /* Sem `%` não existe `%2e`, `%252e`, `%2f` nem qualquer outra camada de */ /* codificação: o caminho que a edge valida é o mesmo que o storage resolve. */ if (filePath.includes("%")) { return recusa(400, "filePath inváli …
  ```
- **formatMoney(value: number, currency: string)** — `supabase/functions/punchout-receive/solicitation.ts`
  ```
  return `${currency} ${value.toFixed(2)}`;
  ```
- **valorReais(...candidatos: unknown[])** — `supabase/functions/receive-os-sync/mapping.ts`
  ```
  for (const bruto of candidatos) { const n = typeof bruto === "number" ? bruto : Number(bruto); if (Number.isFinite(n) && n > 0) return Number(n.toFixed(2)); } return null;
  ```
- **validateOsPayload(payload: OsPayload)** — `supabase/functions/receive-os-sync/mapping.ts`
  ```
  osId: string; quantidade: number
  ```
- **validarEvento(body: unknown)** — `supabase/functions/security-event/eventos.ts`
  ```
  if (typeof body !== "object" || body === null || Array.isArray(body)) { return { error: "corpo deve ser um objeto JSON" }; } const { event_type, origem } = body as { event_type?: unknown; origem?: unknown }; if (typeof event_type !== "string" || event_type.length === 0) { return { error: "event_type obrigatório" }; } if (!(EVENTOS_PERMITIDOS as readonly string[]).includes(event_type)) { return { error: `event_type fora da lista permitida (${EVENTOS_PERMITIDOS.join(", ")})` }; } if (origem === un …
  ```
- **computeIkm(authSecret: Bytes, ecdhSecret: Bytes, receiverPub: Bytes, senderPub: Bytes,)** — `supabase/functions/send-push-notification/webpush.ts`
  ```
  const info = concatBytes( new TextEncoder().encode("WebPush: info\0"), receiverPub, senderPub, ); const prk = await hmacSha256(authSecret, ecdhSecret); return hkdfExpand(prk, info, 32);
  ```
- **generateVapidAuth(endpoint: string, vapidPublicKey: string, vapidPrivateKey: string,)** — `supabase/functions/send-push-notification/webpush.ts`
  ```
  authorization: string; cryptoKey: string
  ```
- **parseTotalPages(html: string)** — `supabase/functions/spot-proxy/index.ts`
  ```
  const pageMatch = html.match(/\?p=(\d+)/g); if (pageMatch) { const pages = pageMatch.map(p => parseInt(p.replace("?p=", ""))); return Math.max(...pages, 1); } return 1;
  ```
- **formatCurrency(v: number)** — `supabase/functions/weekly-report/index.ts`
  ```
  
  ```

### G.4 Percentuais e multiplicadores no código

| Trecho | Arquivo |
|---|---|
| `0%` | `src/components/compras/AdvancedProcurementKPIs.tsx` |
| `// Delivery time weight: 30%` | `src/components/compras/ComparadorCotacoes.tsx` |
| `// Price weight: 50%` | `src/components/compras/ComparadorCotacoes.tsx` |
| `// Stock availability weight: 20%` | `src/components/compras/ComparadorCotacoes.tsx` |
| `score += prazoScore * 0.3;` | `src/components/compras/ComparadorCotacoes.tsx` |
| `score += priceScore * 0.5;` | `src/components/compras/ComparadorCotacoes.tsx` |
| `score += stockScore * 0.2;` | `src/components/compras/ComparadorCotacoes.tsx` |
| `// cai no padrão de 15% usado pelo card de insights.` | `src/components/compras/ExecutiveDashboard.tsx` |
| `// amostra comparavel devolve `null` em vez de alegar 100%.` | `src/components/compras/PurchaseClimateWidget.tsx` |
| `Sum must equal 100% for precise calculation.` | `src/components/compras/RankingCotacoes.tsx` |
| `// Sem entrega no periodo nao existe taxa de pontualidade: o 90% fixo pintava de` | `src/components/compras/RiskHeatMap.tsx` |
| `<p>Nota geral = 15% financeiro + 25% operacional + 20% qualidade + 20% entrega + 10% concentração (pesos renormalizados).</p>` | `src/components/compras/RiskHeatMap.tsx` |
| `const operationalRisk = Math.round(Math.max(15, deliveryRisk * 0.8 + qualityRisk * 0.2));` | `src/components/compras/RiskHeatMap.tsx` |
| `const overallRisk = Math.round((financialRisk * 0.15 + operationalRisk * 0.25 + qualityRisk * 0.2 + deliveryRisk * 0.2 + concentrationRisk * 0.1) / 0.9);` | `src/components/compras/RiskHeatMap.tsx` |
| `return qualidade * 0.4 + supplier.onTimeRate * 0.35 + preco * 0.25;` | `src/components/compras/SourcingHistoryConsole.tsx` |
| `.filter(f => f.limite_credito && f.saldo_comprometido && f.saldo_comprometido >= f.limite_credito * 0.8)` | `src/components/compras/SupplierAlertsPanel.tsx` |
| `// aparecia em 0%.)` | `src/components/compras/SupplierIntelligenceConsole.tsx` |
| `nenhum pedido com desconto — ausência de desconto não é desconto de 0%. SLA` | `src/components/compras/SupplierIntelligenceConsole.tsx` |
| `// Delivery time weight: 30%` | `src/components/compras/VisualComparadorCotacoes.tsx` |
| `// Price weight: 50%` | `src/components/compras/VisualComparadorCotacoes.tsx` |
| `// Stock availability weight: 20%` | `src/components/compras/VisualComparadorCotacoes.tsx` |
| `score += prazoScore * 0.3;` | `src/components/compras/VisualComparadorCotacoes.tsx` |
| `score += priceScore * 0.5;` | `src/components/compras/VisualComparadorCotacoes.tsx` |
| `score += stockScore * 0.2;` | `src/components/compras/VisualComparadorCotacoes.tsx` |
| `x: -380 + swipeState.deltaX * 0.4,` | `src/components/onboarding/OnboardingTour.tsx` |
| `x: 380 + swipeState.deltaX * 0.4,` | `src/components/onboarding/OnboardingTour.tsx` |
| `* 0.01 exato em ponto flutuante (da 0.01000000000005), entao a comparacao e'` | `src/components/pagamentos/threeWayMatch.ts` |
| `* dependerem de ponto flutuante: exatamente 5% NAO conta.` | `src/features/aprovacoes/alcadaSolicitacao.ts` |
| `* menos de 5% (para cima ou para baixo). Em centavos inteiros para 4,99% e 5% nao` | `src/features/aprovacoes/alcadaSolicitacao.ts` |
| `* pedido repetido (mesmo item e mesmo fornecedor) com preco variando MENOS de 5%` | `src/features/aprovacoes/alcadaSolicitacao.ts` |
| `* seja: 100% dos links de notificação do sistema estavam mortos, sem aviso.` | `src/features/layout/destinoNotificacao.ts` |
| `items.forEach(item => { if (!seenIds.has(item.id)) allResults.push({ ...item, score: weight * 0.3 }); });` | `src/features/layout/components/AdvancedSearch.tsx` |
| `action_url sao relativos, ou seja 100% dos links estavam mortos.` | `src/features/layout/components/RealNotificationCenter.tsx` |
| `// Snapshot dos KPIs avançados, 100% derivado do banco (sem baseline fictício).` | `src/hooks/useExecutiveDashboardData.ts` |
| `// solicitações reais (antes era um multiplicador fixo de 40%/30% do total).` | `src/hooks/useExecutiveDashboardData.ts` |
| `savings: { value: savings, target: savings * 0.8 },` | `src/hooks/useExecutiveDashboardData.ts` |
| `gainNode.gain.linearRampToValueAtTime(volume * 0.3, startTime + 0.01);` | `src/hooks/useFeedback.ts` |
| `// Explicit columns: drops ~30% payload vs `*` on wide table.` | `src/hooks/useProdutos.ts` |
| `gainNode.gain.setValueAtTime(volume * 0.3, audioContext.currentTime);` | `src/lib/feedbackToast.ts` |
| `// Em centavos inteiros: 1000.01 * 50% vira 500.01, como o numeric do banco.` | `src/lib/pedidoPagamento.ts` |
| `* sem as colunas novas. Mesma regra de `public.quantidade_a_comprar`: +3% em` | `src/lib/solicitacoesHelpers.ts` |
| `* vidro/porcelana, +2% no resto, arredondado para cima (MANUAL P21/P22).` | `src/lib/solicitacoesHelpers.ts` |
| `/** Janela de urgencia: ate 90 dias de folga cai de 100% para 0% do eixo. */` | `src/lib/solicitacoesHelpers.ts` |
| `// A quantidade a comprar vem calculada do banco (trigger), com a sobra de +3%` | `src/lib/solicitacoesHelpers.ts` |
| `const indice = Math.max(0, Math.min(100, pontualidade * 0.45 + qualidade * 0.45 + (100 - devolucao) * 0.1));` | `src/lib/sourcingAnalytics.ts` |
| `const indice = round1(qualidade * 0.4 + s.onTimeRate * 0.35 + preco * 0.25);` | `src/lib/sourcingAnalytics.ts` |
| `/** Wraparound de transacao: 100% e parada total do banco para escrita. */` | `src/pages/admin/dbHealthSnapshot.ts` |
| `const base = ultimaLinha > limite * 0.6 ? corte.slice(0, ultimaLinha) : corte;` | `src/pages/cotacao/transmissaoFornecedor.ts` |
| `const linhaFinal = ultimoEspaco > base.length * 0.9 ? base.slice(0, ultimoEspaco) : base;` | `src/pages/cotacao/transmissaoFornecedor.ts` |
| `// perdas: 2% ou 3% em vidro/porcelana, MANUAL P21/P22). O banco calcula em` | `src/pages/gerar-ordem/GerarOrdem.tsx` |
| `/** 100 no valor estimado, cai 1 ponto por 1% acima dele; abaixo do estimado nao passa de 100. */` | `src/pages/licitacoes/licitacaoScore.ts` |
| `* cada terceiro pedido a barra virava 40% ambar com o rotulo ATENCAO, sem` | `src/pages/pedidos/pedidosHelpers.ts` |
| `// Era `relatedPeds.length > 0 ? 95 : 0` com `// Mock for now`: 95% fixo` | `src/pages/relatorios/Relatorios.tsx` |
| `// ao SQL com `gte/lte` apagaria 97% da lista.` | `src/pages/solicitacoes/Solicitacoes.tsx` |
| `// Ha eventos com peso em fracao (0,4): so cobra 100% de quem mexeu nos pesos.` | `src/pages/sourcing/EditarEventoDialog.tsx` |
| `const delay = Math.min(max, base * 2 ** attempt) * (0.5 + Math.random() * 0.5);` | `supabase/functions/_shared/retry.ts` |
| `* 0.23.0: nada neste sistema usa o tipo (regra ativa, robô ou espelho). O evento fica` | `supabase/functions/_shared/promo-tarefas/banco.ts` |
| `/** 0.23.0: regra `para_cada` cuja lista não veio no evento (ex.: pedido.formalizado v1, sem itens). */` | `supabase/functions/_shared/promo-tarefas/banco.ts` |
| `* `%#COT-1 %` NAO casa `#COT-12 `. Os curingas do usuario sao escapados para` | `supabase/functions/check-cotacao-followup/cotacaoFollowUp.ts` |
| `assertEquals(dedupePattern("COT%1", "id-1"), "%#COT\\%1 %");` | `supabase/functions/check-cotacao-followup/cotacaoFollowUp_test.ts` |
| `assertEquals(p, "%#COT-1 %");` | `supabase/functions/check-cotacao-followup/cotacaoFollowUp_test.ts` |
| `const jitter = delay * (Math.random() * 0.5 - 0.25);` | `supabase/functions/dependency-health/index.ts` |
| `* porcelana; ausente, a sobra e +2%.` | `supabase/functions/receive-os-sync/mapping.ts` |
| `* tecidos, plastico flexivel/rigido). Decide a sobra de +3% em vidro e` | `supabase/functions/receive-os-sync/mapping.ts` |

## H. Parâmetros de negócio (constantes, prazos, limites)

### H.1 Constantes

| Constante | Valor | Arquivo |
|---|---|---|
| `STALE_MS` | `7 * 24 * 60 * 60 * 1000` | `src/components/admin/DependencyHealthBadge.tsx` |
| `LOTES_NA_TELA` | `20` | `src/components/compras/BulkPlanningConsole.tsx` |
| `MOTIVO_SEM_SELECAO` | `'Selecione uma solicitação para abrir a cotação.'` | `src/components/compras/BulkPlanningConsole.tsx` |
| `META_ECONOMIA_PCT` | `15` | `src/components/compras/DashboardInsights.tsx` |
| `SEM_CONTRATO` | `'__sem_contrato__'` | `src/components/compras/DigitalSignature.tsx` |
| `PRAZO_DIAS` | `7` | `src/components/compras/DigitalSignature.tsx` |
| `DAY` | `24 * 60 * 60 * 1000` | `src/components/compras/PurchaseClimateWidget.tsx` |
| `EMPTY` | `'—'` | `src/components/compras/SLABySupplierAnalysis.tsx` |
| `EMPTY` | `"—"` | `src/components/compras/SupplierIntelligenceConsole.tsx` |
| `TODOS` | `"__todos__"` | `src/components/compras/TransmissaoCotacaoDialog.tsx` |
| `DIAS_JANELA_PADRAO` | `90` | `src/components/compras/kpiSeries.ts` |
| `DIAS_SERIE_PARADA` | `7` | `src/components/compras/kpiSeries.ts` |
| `AMOSTRAS_MINIMAS` | `5` | `src/components/compras/prazoAceiteFornecedor.ts` |
| `HORAS_ATENCAO` | `24` | `src/components/compras/prazoAceiteFornecedor.ts` |
| `HORAS_CRITICO` | `72` | `src/components/compras/prazoAceiteFornecedor.ts` |
| `META_ECONOMIA_PCT_PADRAO` | `15` | `src/components/compras/executive/ExecutiveAIInsights.tsx` |
| `CENTAVOS_DE_TOLERANCIA` | `0.5` | `src/components/pagamentos/threeWayMatch.ts` |
| `SEM_VALOR` | `"__nenhum__"` | `src/components/pedidos/SolicitarPagamentoDialog.tsx` |
| `TOLERANCIA` | `0.005` | `src/components/pedidos/diferencaDoComprovante.ts` |
| `POLL_MS` | `15_000` | `src/components/security/RateLimitDashboard.tsx` |
| `DIAS_ROTACAO_PADRAO` | `90` | `src/components/security/secretRotation.ts` |
| `DIAS_ROTACAO_MINIMO` | `7` | `src/components/security/secretRotation.ts` |
| `DIAS_ROTACAO_MAXIMO` | `730` | `src/components/security/secretRotation.ts` |
| `MOTIVO_MINIMO` | `5` | `src/features/exportacao/pedidoDeExportacao.ts` |
| `MAX_VISIBLE` | `3` | `src/features/layout/components/Breadcrumbs.tsx` |
| `CLEAR_FILTERS_DESCRIPTION` | `"Limpar filtros (tela atual)"` | `src/features/layout/components/KeyboardShortcutsDialog.tsx` |
| `MAX_HISTORY_ITEMS` | `10` | `src/features/layout/components/search/searchConfig.ts` |
| `DEFAULT_TRANSITION` | `"blur-scale"` | `src/features/layout/transitions/config.ts` |
| `TENTATIVAS_NUMERO_PEDIDO` | `3` | `src/features/pedidos/hooks/usePedidos.ts` |
| `SEM_PERMISSAO` | `'sem permissão para alterar esta(s) solicitação(ões)'` | `src/features/solicitacoes/hooks/useSolicitacoes.ts` |
| `PESO_MAXIMO` | `999.99` | `src/features/sourcing/questionario.ts` |
| `SISTEMA_TAREFAS` | `"supply"` | `src/features/tarefas/registrarTarefas.ts` |
| `POR_PAGINA_PADRAO` | `48` | `src/hooks/catalogoPaginacao.ts` |
| `TETO_POSTGREST` | `1000` | `src/hooks/catalogoPaginacao.ts` |
| `WINDOW_MONTHS` | `6` | `src/hooks/executiveDashboardDerive.ts` |
| `TAIL_SPEND_LIMITE` | `5000` | `src/hooks/executiveDashboardDerive.ts` |
| `MOBILE_BREAKPOINT` | `768` | `src/hooks/use-mobile.tsx` |
| `TOAST_LIMIT` | `1` | `src/hooks/use-toast.ts` |
| `TOAST_REMOVE_DELAY` | `1000000` | `src/hooks/use-toast.ts` |
| `DEBOUNCE_MS` | `800` | `src/hooks/useAccountFilters.ts` |
| `MAX_TENTATIVAS` | `5` | `src/hooks/useAccountLockout.ts` |
| `MOTIVO_MAX` | `500` | `src/hooks/useAlcadaSemRegra.ts` |
| `UNDO_TIMEOUT_MS` | `6000` | `src/hooks/useClearFiltersFlow.tsx` |
| `LIMITE_LEGADO` | `1000` | `src/hooks/useLimiteAlcada.ts` |
| `MAX_RETRIES` | `5` | `src/hooks/useOfflineSync.ts` |
| `PREFETCH_STALE_TIME` | `30 * 1000` | `src/hooks/usePrefetch.ts` |
| `PREFETCH_CACHE_TIME` | `5 * 60 * 1000` | `src/hooks/usePrefetch.ts` |
| `DEFAULT_MAX_ITEMS` | `30` | `src/hooks/useRecentlyViewed.ts` |
| `RECENTLY_VIEWED_EVENT` | `'recently-viewed:changed'` | `src/hooks/useRecentlyViewed.ts` |
| `LIMITE_FILTROS_SALVOS` | `20` | `src/hooks/useSavedFilters.ts` |
| `IDLE_TIMEOUT_MS` | `30 * 60 * 1000` | `src/hooks/useSessionIdleTimeout.ts` |
| `THROTTLE_MS` | `60_000` | `src/hooks/useSessionIdleTimeout.ts` |
| `AUCTION_BIDS_POLL_MS` | `5_000` | `src/hooks/useSourcingWorkflow.ts` |
| `MAX_RETRIES` | `3` | `src/hooks/useWorkflowDLQ.ts` |
| `TABLE` | `'workflow_dlq'` | `src/hooks/useWorkflowDLQ.ts` |
| `XBZ_CLIENT_TIMEOUT_MS` | `45_000` | `src/hooks/useXbzIntegration.ts` |
| `RETRY_MAX_ATTEMPTS` | `2` | `src/hooks/useXbzIntegration.ts` |
| `RETRY_BASE_DELAY_MS` | `600` | `src/hooks/useXbzIntegration.ts` |
| `STATIC_CACHE_TTL_MS` | `5 * 60_000` | `src/hooks/useXbzIntegration.ts` |
| `XBZ_SLOW_MS` | `3_000` | `src/hooks/useXbzIntegration.ts` |
| `XBZ_VERY_SLOW_MS` | `8_000` | `src/hooks/useXbzIntegration.ts` |
| `CHANGE_EVENT` | `'clear-filters-shortcut-changed'` | `src/lib/clearFiltersShortcut.ts` |
| `LIMIAR_MELHOR_PRECO` | `80` | `src/lib/comprasKpis.ts` |
| `MAX_FOTOS_POR_ITEM` | `6` | `src/lib/devolucaoFotos.ts` |
| `TAMANHO_MAXIMO_FOTO_BYTES` | `8 * 1024 * 1024` | `src/lib/devolucaoFotos.ts` |
| `BOM` | `'\uFEFF'` | `src/lib/exportData.ts` |
| `ATTR` | `"data-fab-layer"` | `src/lib/floating-fab-layer.ts` |
| `MENSAGEM_EDGE_PADRAO` | `'Não foi possível concluir a operação.'` | `src/lib/invokeEdge.ts` |
| `JANELA_ANALITICA_MESES` | `12` | `src/lib/janelaAnalitica.ts` |
| `HORAS_ATENCAO_POR_IDADE` | `48` | `src/lib/kanbanSla.ts` |
| `HORAS_CRITICO_POR_IDADE` | `72` | `src/lib/kanbanSla.ts` |
| `HORAS_JANELA_CRITICA` | `48` | `src/lib/kanbanSla.ts` |
| `HORAS_JANELA_DE_AVISO` | `240` | `src/lib/kanbanSla.ts` |
| `HORAS_ATE_O_FIM_DO_DIA` | `24` | `src/lib/kanbanSla.ts` |
| `TELEMETRY_BATCH_INTERVAL_MS` | `5_000` | `src/lib/logger.ts` |
| `TELEMETRY_MAX_BATCH` | `20` | `src/lib/logger.ts` |
| `TELEMETRY_RATE_WINDOW_MS` | `60_000` | `src/lib/logger.ts` |
| `TELEMETRY_RATE_LIMIT` | `60` | `src/lib/logger.ts` |
| `MAX_SANITIZE_DEPTH` | `5` | `src/lib/logger.ts` |
| `PRIMEIRA_PAGINA` | `1` | `src/lib/paginacao.ts` |
| `TETO_LISTA_SEM_PAGINACAO` | `1000` | `src/lib/paginacao.ts` |
| `DEFAULT_MAX_ROWS` | `50_000` | `src/lib/paginatedFetch.ts` |
| `MOTIVO_BLOQUEIO_MIN` | `5` | `src/lib/qualificacaoBloqueio.ts` |
| `MOTIVO_BLOQUEIO_MAX` | `500` | `src/lib/qualificacaoBloqueio.ts` |
| `DEFAULT_STALE_TIME` | `30_000` | `src/lib/query-client.ts` |
| `REFERENCE_STALE_TIME` | `5 * 60_000` | `src/lib/query-client.ts` |
| `STATIC_STALE_TIME` | `30 * 60_000` | `src/lib/query-client.ts` |
| `DEFAULT_GC_TIME` | `10 * 60_000` | `src/lib/query-client.ts` |
| `REQUEST_ID_HEADER` | `'x-request-id'` | `src/lib/requestId.ts` |
| `ERRO_ASSINATURA_RPC` | `"PGRST202"` | `src/lib/rpcEmpresaFilter.ts` |
| `DB_VERSION` | `1` | `src/lib/secureStorage.ts` |
| `PROFUNDIDADE_MAXIMA` | `6` | `src/lib/sentryPrivacidade.ts` |
| `TETO_EVENTOS_POR_JANELA` | `20` | `src/lib/sentryPrivacidade.ts` |
| `TETO_REPETICAO_POR_ABA` | `2` | `src/lib/sentryPrivacidade.ts` |
| `JANELA_DO_TETO_MS` | `60 * 60 * 1000` | `src/lib/sentryPrivacidade.ts` |
| `MAXIMO_DE_ASSINATURAS` | `500` | `src/lib/sentryPrivacidade.ts` |
| `SEM_GESTOR` | `'Sem gestor'` | `src/lib/solicitacoesHelpers.ts` |
| `GESTOR_SEM_NOME` | `'Gestor nao identificado'` | `src/lib/solicitacoesHelpers.ts` |
| `DIAS_DE_FOLGA_TOTAL` | `90` | `src/lib/solicitacoesHelpers.ts` |
| `URGENCIA_SEM_PRAZO` | `0.35` | `src/lib/solicitacoesHelpers.ts` |
| `DAY_MS` | `86_400_000` | `src/lib/sourcingAnalytics.ts` |
| `HORAS_POR_DIA` | `24` | `src/lib/workflowSla.ts` |
| `TEXTO_MAX` | `2000` | `src/lib/zappWeb.ts` |
| `LIMITE_LISTA` | `200` | `src/pages/admin/CambioCotacoes.tsx` |
| `TODOS` | `"todos"` | `src/pages/admin/CambioCotacoes.tsx` |
| `CI_COOLDOWN_MS` | `30_000` | `src/pages/admin/DependencyHealth.tsx` |
| `DIAS` | `30` | `src/pages/admin/HistoricoSaudeBancoPanel.tsx` |
| `LIMITE` | `200` | `src/pages/admin/PunchOutSessionsPanel.tsx` |
| `LIMITE_LINHAS` | `200` | `src/pages/admin/ScimProvisioningLog.tsx` |
| `SEM_VALOR` | `'__nenhum__'` | `src/pages/admin/SourcingPipelineDialogs.tsx` |
| `SEM_PAPEL` | `"__sem_papel__"` | `src/pages/admin/Usuarios.tsx` |
| `LIMITE_INSTANCIAS` | `100` | `src/pages/admin/WorkflowAdmin.tsx` |
| `MARCACAO_VIOLACAO_SOD` | `"SoD Violation"` | `src/pages/admin/WorkflowAdmin.tsx` |
| `ESPACO_Y` | `120` | `src/pages/admin/WorkflowEtapasDialog.tsx` |
| `TAXA_LIMITE_EXCLUSIVO` | `1e10` | `src/pages/admin/cambio.ts` |
| `FONTE_MANUAL` | `"manual"` | `src/pages/admin/cambio.ts` |
| `HORAS_ATE_DEGRADAR` | `24` | `src/pages/admin/erpSaudeConexoes.ts` |
| `ATRASO_MINUTOS` | `15` | `src/pages/admin/filaEventos.ts` |
| `SPILL_MB_ATENCAO` | `100` | `src/pages/admin/historicoSaudeBanco.ts` |
| `SPILL_MB_CRITICO` | `1024` | `src/pages/admin/historicoSaudeBanco.ts` |
| `MS_POR_HORA` | `3_600_000` | `src/pages/admin/historicoSaudeBanco.ts` |
| `FILTRO_TODOS` | `'todos'` | `src/pages/admin/scimProvisioningLog.ts` |
| `ITERACOES_PADRAO` | `10` | `src/pages/admin-telemetria/simulacaoHelpers.ts` |
| `ITERACOES_MAXIMO` | `100` | `src/pages/admin-telemetria/simulacaoHelpers.ts` |
| `VERDE` | `"#10b981"` | `src/pages/aprovacoes/aprovacoesData.ts` |
| `VERMELHO` | `"#ef4444"` | `src/pages/aprovacoes/aprovacoesData.ts` |
| `AMBAR` | `"#f59e0b"` | `src/pages/aprovacoes/aprovacoesData.ts` |
| `ROXO` | `"#8b5cf6"` | `src/pages/aprovacoes/aprovacoesData.ts` |
| `LIMITE_HISTORICO_APROVACOES` | `100` | `src/pages/aprovacoes/aprovacoesData.ts` |
| `LIMITE_ETAPAS_APROVACAO` | `500` | `src/pages/aprovacoes/aprovacoesData.ts` |
| `MAX_TENTATIVAS` | `3` | `src/pages/auth/MfaDesafio.tsx` |
| `HORAS_LIMITE_DO_ESPELHO` | `30` | `src/pages/catalogo-produtos/espelhoDoGifts.ts` |
| `STOCK_STALE_MINUTES` | `45` | `src/pages/catalogo-spot/SpotCatalogTab.tsx` |
| `LIMITE` | `200` | `src/pages/catalogo-spot/SpotPedidosEspelhoPanel.tsx` |
| `SPOT_QUOTA_CATALOGO_DIA` | `22` | `src/pages/catalogo-spot/useSpotCatalog.ts` |
| `SPOT_SUPPLIER_CODE` | `'SPOT'` | `src/pages/catalogo-spot/useSpotCatalog.ts` |
| `SPOT_CATALOG_PAGE_SIZE` | `60` | `src/pages/catalogo-spot/useSpotCatalog.ts` |
| `SPOT_COLECAO_PADRAO` | `'SPOT'` | `src/pages/catalogo-spot/useSpotCatalog.ts` |
| `SPOT_BRIDGE_PAGE` | `500` | `src/pages/catalogo-spot/useSpotCatalog.ts` |
| `SPOT_BRIDGE_MAX_ROWS` | `6000` | `src/pages/catalogo-spot/useSpotCatalog.ts` |
| `REFRESH_MS` | `5_000` | `src/pages/catalogo-xbz/XbzNetworkPanel.tsx` |
| `CARRINHO_LOG_LIMITE` | `200` | `src/pages/catalogo-xbz/xbzAuditoria.ts` |
| `XBZ_SUPPLIER_CODE` | `'XBZ'` | `src/pages/catalogo-xbz/xbzCatalogoPim.ts` |
| `XBZ_PIM_LIMITE` | `200` | `src/pages/catalogo-xbz/xbzCatalogoPim.ts` |
| `XBZ_PIM_PAGINA` | `200` | `src/pages/catalogo-xbz/xbzCatalogoPim.ts` |
| `ESPELHO_HORAS_LIMITE` | `2` | `src/pages/catalogo-xbz/xbzEspelho.ts` |
| `XBZ_BUSCA_MIN` | `3` | `src/pages/catalogo-xbz/xbzHelpers.ts` |
| `MIN_SAMPLE` | `10` | `src/pages/catalogo-xbz/xbzNetworkHealth.ts` |
| `WARN_RATIO` | `0.3` | `src/pages/catalogo-xbz/xbzNetworkHealth.ts` |
| `TARGET_RATIO` | `0.5` | `src/pages/catalogo-xbz/xbzNetworkHealth.ts` |
| `TREND_WINDOW` | `12` | `src/pages/catalogo-xbz/xbzNetworkTrend.ts` |
| `TREND_MIN_SAMPLES` | `6` | `src/pages/catalogo-xbz/xbzNetworkTrend.ts` |
| `TREND_DELTA` | `0.05` | `src/pages/catalogo-xbz/xbzNetworkTrend.ts` |
| `NON_PARENT` | `"__none__"` | `src/pages/configuracoes/ConfiguracoesCentroCusto.tsx` |
| `LIMITE_LANCAMENTOS` | `100` | `src/pages/configuracoes/ExtratoCentroCustoDialog.tsx` |
| `STATUS_COTACAO_EXPIRADA` | `'expirada'` | `src/pages/cotacao/cotacaoHelpers.ts` |
| `STATUS_COTACAO_REJEITADA` | `'rejeitada'` | `src/pages/cotacao/cotacaoHelpers.ts` |
| `STATUS_COTACAO_ANALISANDO` | `'analisando'` | `src/pages/cotacao/cotacaoHelpers.ts` |
| `MOTIVO_RECUSA_MINIMO` | `10` | `src/pages/cotacao/cotacaoHelpers.ts` |
| `DIAS_VALIDADE_RENOVACAO` | `7` | `src/pages/cotacao/cotacaoHelpers.ts` |
| `FOLLOW_UP_DEDUPE_HOURS` | `24` | `src/pages/cotacao/followUpManual.ts` |
| `MOEDA_PADRAO` | `'BRL'` | `src/pages/cotacao/moedaDaCotacao.ts` |
| `TEXTO_MAX_TRANSMISSAO` | `2000` | `src/pages/cotacao/transmissaoFornecedor.ts` |
| `EMAIL_COMPRAS_PADRAO` | `"compras@promobrindes.com.br"` | `src/pages/cotacao/transmissaoFornecedor.ts` |
| `TEXTO_FRETE_COLETA` | `"por nossa conta (iremos coletar)"` | `src/pages/cotacao/transmissaoFornecedor.ts` |
| `TOLERANCIA_VALOR_CONCILIACAO` | `0.01` | `src/pages/documentos/conciliacaoFiscal.ts` |
| `TAMANHO_MAXIMO_NOTA_BYTES` | `10 * 1024 * 1024` | `src/pages/documentos/limiteArquivoFiscal.ts` |
| `MEGABYTE` | `1024 * 1024` | `src/pages/documentos/limiteArquivoFiscal.ts` |
| `CODIGO_UNIQUE_VIOLATION` | `"23505"` | `src/pages/documentos/persistenciaFiscal.ts` |
| `STATUS_FILTRO_TODOS` | `'todos'` | `src/pages/fornecedores/statusFornecedor.ts` |
| `PAGINA` | `1000` | `src/pages/kanban/KanbanWorkflow.tsx` |
| `CONTATO_PRIVACIDADE` | `"privacidade@promobrindes.com.br"` | `src/pages/legal/Legal.tsx` |
| `PESO_TECNICA_EM_TECNICA_E_PRECO` | `0.6` | `src/pages/licitacoes/licitacaoScore.ts` |
| `TETO_TRILHA` | `500` | `src/pages/pagamentos/TrilhaFinanceiraPanel.tsx` |
| `PEDIDOS_PAGE_SIZE` | `50` | `src/pages/pedidos/Pedidos.tsx` |
| `PREVISAO_MAXIMA_DIAS` | `730` | `src/pages/pedidos/previsaoProducaoItem.ts` |
| `TOTAL` | `"total"` | `src/pages/portal/FormularioProposta.tsx` |
| `TAMANHO_MAXIMO_BYTES` | `10 * 1024 * 1024` | `src/pages/qualificacao/documentoQualificacao.ts` |
| `EXTENSOES_ACEITAS` | `'.pdf,.png,.jpg,.jpeg,.webp'` | `src/pages/qualificacao/documentoQualificacao.ts` |
| `MOTIVO_RECUSA_MINIMO` | `10` | `src/pages/qualificacao/documentoQualificacao.ts` |
| `MOTIVO_RECUSA_MAXIMO` | `500` | `src/pages/qualificacao/documentoQualificacao.ts` |
| `PROVISORIO_LIMITE` | `5000` | `src/pages/qualificacao/homologacao.ts` |
| `PROVISORIO_DIAS` | `15` | `src/pages/qualificacao/homologacao.ts` |
| `NOME_MINIMO` | `3` | `src/pages/qualificacao/requisitoQualificacao.ts` |
| `NOME_MAXIMO` | `120` | `src/pages/qualificacao/requisitoQualificacao.ts` |
| `DESCRICAO_MAXIMA` | `500` | `src/pages/qualificacao/requisitoQualificacao.ts` |
| `CATEGORIA_MAXIMA` | `60` | `src/pages/qualificacao/requisitoQualificacao.ts` |
| `PESO_MINIMO` | `1` | `src/pages/qualificacao/requisitoQualificacao.ts` |
| `PESO_MAXIMO` | `100` | `src/pages/qualificacao/requisitoQualificacao.ts` |
| `VALIDADE_MAXIMA_DIAS` | `3650` | `src/pages/qualificacao/requisitoQualificacao.ts` |
| `CATEGORIA_PADRAO` | `'geral'` | `src/pages/qualificacao/requisitoQualificacao.ts` |
| `NOTA_MINIMA` | `1` | `src/pages/recebimento/recebimentoChecklist.ts` |
| `NOTA_MAXIMA` | `5` | `src/pages/recebimento/recebimentoChecklist.ts` |
| `MAX_ENTRIES_FILA` | `200` | `src/pages/recebimento/recebimentoHelpers.ts` |
| `SOLICITACOES_PAGE_SIZE` | `100` | `src/pages/solicitacoes/Solicitacoes.tsx` |
| `ORIGEM_MANUAL` | `'Manual'` | `src/pages/solicitacoes/origemDaSolicitacao.ts` |
| `DEFAULT_TTL_MS` | `5 * 60_000` | `src/stores/undoStore.ts` |
| `TAMANHO_MAX` | `512` | `supabase/functions/_shared/actionUrl.ts` |
| `STATUS_CONTRATO` | `422` | `supabase/functions/_shared/contrato_erro.ts` |
| `ENC_LABEL` | `"erpcred"` | `supabase/functions/_shared/erp_connector.ts` |
| `ENC_VERSION` | `"v1"` | `supabase/functions/_shared/erp_connector.ts` |
| `KDF_ALGO` | `"aesgcm"` | `supabase/functions/_shared/erp_connector.ts` |
| `MAX_SELECT_LIMIT` | `500` | `supabase/functions/_shared/external-bridge-allowlist.ts` |
| `DEFAULT_LEVEL` | `"info"` | `supabase/functions/_shared/logLevel.ts` |
| `MAX_MESSAGE_LENGTH` | `4000` | `supabase/functions/_shared/logLevel.ts` |
| `MAX_CONTEXT_BYTES` | `8 * 1024` | `supabase/functions/_shared/logLevel.ts` |
| `MAX_USER_AGENT_LENGTH` | `512` | `supabase/functions/_shared/logLevel.ts` |
| `MAX_REDACT_DEPTH` | `5` | `supabase/functions/_shared/logLevel.ts` |
| `MAX_LOG_MESSAGE_LEN` | `45000` | `supabase/functions/_shared/logger.ts` |
| `MAX_ERR_MESSAGE_LEN` | `500` | `supabase/functions/_shared/logger.ts` |
| `MAX_SANITIZE_DEPTH` | `8` | `supabase/functions/_shared/logger.ts` |
| `ENC_LABEL` | `"enc"` | `supabase/functions/_shared/punchout_crypto.ts` |
| `ENC_VERSION` | `"v1"` | `supabase/functions/_shared/punchout_crypto.ts` |
| `KDF_ALGO` | `"aesgcm"` | `supabase/functions/_shared/punchout_crypto.ts` |
| `REMETENTE_PADRAO` | `"Promo Supply <nao-responda@promobrindes.com.br>"` | `supabase/functions/_shared/remetente.ts` |
| `REQUEST_ID_HEADER` | `"x-request-id"` | `supabase/functions/_shared/request_id.ts` |
| `MAX_REQUEST_ID_LEN` | `200` | `supabase/functions/_shared/request_id.ts` |
| `SPOT_QUOTA_RESERVE` | `2` | `supabase/functions/_shared/spot_api.ts` |
| `SPOT_ORDERS_PAGE` | `100` | `supabase/functions/_shared/spot_api.ts` |
| `MOTOR_FALHOU` | `"motor_falhou"` | `supabase/functions/_shared/tarefasDeCompras.ts` |
| `CBOR_MAX_DEPTH` | `16` | `supabase/functions/_shared/webauthn_verify.ts` |
| `DEDUP_SUCESSO_SEGUNDOS` | `30` | `supabase/functions/_shared/xbz_carrinho.ts` |
| `DEDUP_INCERTO_SEGUNDOS` | `300` | `supabase/functions/_shared/xbz_carrinho.ts` |
| `XBZ_BASE` | `"https://api.minhaxbz.com.br:5001"` | `supabase/functions/_shared/xbz_client.ts` |
| `XBZ_NULL_DATE` | `"2000-01-01T00:00:00"` | `supabase/functions/_shared/xbz_client.ts` |
| `XBZ_RPC_WAIT_MS` | `100_000` | `supabase/functions/_shared/xbz_client.ts` |
| `XBZ_RPC_POLL_MS` | `250` | `supabase/functions/_shared/xbz_client.ts` |
| `XBZ_BODY_CHUNK` | `262_144` | `supabase/functions/_shared/xbz_client.ts` |
| `XBZ_BUSCA_MIN` | `3` | `supabase/functions/_shared/xbz_client.ts` |
| `ENC_VERSION` | `"v1"` | `supabase/functions/_shared/xbz_crypto.ts` |
| `TEXTO_MAX_ZAPP` | `4096` | `supabase/functions/_shared/zappMensagens.ts` |
| `ENVIO_TIMEOUT_MS` | `10_000` | `supabase/functions/_shared/zappMensagens.ts` |
| `JANELA_SEGUNDOS` | `300` | `supabase/functions/_shared/promo-tarefas/assinatura.ts` |
| `CABECALHO_ASSINATURA` | `'x-webhook-signature'` | `supabase/functions/_shared/promo-tarefas/assinatura.ts` |
| `CABECALHO_TIMESTAMP` | `'x-timestamp'` | `supabase/functions/_shared/promo-tarefas/assinatura.ts` |
| `VALOR` | `'[A-Za-z0-9_.-]+'` | `supabase/functions/_shared/promo-tarefas/chaveNegocio.ts` |
| `CABECALHO_CONTRATO` | `'x-evento-contrato'` | `supabase/functions/_shared/promo-tarefas/envelope.ts` |
| `CHAVE_PADRAO` | `'ativa'` | `supabase/functions/_shared/promo-tarefas/envelope.ts` |
| `MS_HORA` | `3_600_000` | `supabase/functions/_shared/promo-tarefas/horasUteis.ts` |
| `MS_DIA` | `86_400_000` | `supabase/functions/_shared/promo-tarefas/horasUteis.ts` |
| `MAX_HORAS_SOMA` | `20_000` | `supabase/functions/_shared/promo-tarefas/horasUteis.ts` |
| `MAX_DIAS` | `3700` | `supabase/functions/_shared/promo-tarefas/horasUteis.ts` |
| `STATUS_VALIDACAO` | `422` | `supabase/functions/_shared/promo-tarefas/validacao.ts` |
| `CABECALHO_DESCONTINUADO` | `'x-promo-descontinuado'` | `supabase/functions/_shared/promo-tarefas/versionamento.ts` |
| `BAN_DURATION_DESATIVADO` | `"876000h"` | `supabase/functions/admin-usuarios/acoes.ts` |
| `BAN_DURATION_ATIVO` | `"none"` | `supabase/functions/admin-usuarios/acoes.ts` |
| `POR_PAGINA` | `1000` | `supabase/functions/admin-usuarios/index.ts` |
| `MAX_PAGINAS` | `10` | `supabase/functions/admin-usuarios/index.ts` |
| `MODELO_AI_GATEWAY` | `"deepseek-flash"` | `supabase/functions/ai-negotiation/index.ts` |
| `MAX_DELIVERY_ATTEMPTS` | `5` | `supabase/functions/alert-dispatcher/dispatchStatus.ts` |
| `MAX_UNCONFIGURED_ATTEMPTS` | `30` | `supabase/functions/alert-dispatcher/dispatchStatus.ts` |
| `DEAD_LETTER_ALERT_TYPE` | `"alert_dispatch_dead_letter"` | `supabase/functions/alert-dispatcher/dispatchStatus.ts` |
| `FOLLOW_UP_AFTER_HOURS` | `48` | `supabase/functions/check-cotacao-followup/cotacaoFollowUp.ts` |
| `FOLLOW_UP_DEDUPE_HOURS` | `24` | `supabase/functions/check-cotacao-followup/cotacaoFollowUp.ts` |
| `DEFAULT_NOTICE_DAYS` | `30` | `supabase/functions/check-expiry-alerts/contractExpiry.ts` |
| `TENANT_A` | `"39838251-a1d7-4437-b47a-7329efe8f68f"` | `supabase/functions/check-expiry-alerts/destinatarios_test.ts` |
| `TENANT_B` | `"11111111-2222-3333-4444-555555555555"` | `supabase/functions/check-expiry-alerts/destinatarios_test.ts` |
| `DIA_MS` | `86_400_000` | `supabase/functions/check-expiry-alerts/diaSaoPaulo.ts` |
| `INTEGRATION_FAILURE_THRESHOLD` | `3` | `supabase/functions/check-sla-alerts/index.ts` |
| `INTEGRATION_LOOKBACK_MS` | `6 * 60 * 60 * 1000` | `supabase/functions/check-sla-alerts/index.ts` |
| `COM` | `"33333333-3333-4333-8333-333333333333"` | `supabase/functions/check-sla-alerts/limitesSla_test.ts` |
| `SEM` | `"44444444-4444-4444-8444-444444444444"` | `supabase/functions/check-sla-alerts/limitesSla_test.ts` |
| `JANELA_COBRANCA_HORAS` | `48` | `supabase/functions/check-sla-alerts/prazoFornecedor.ts` |
| `GRUPO_COMPRAS` | `"COMPRAS"` | `supabase/functions/check-sla-alerts/prazoFornecedor.ts` |
| `DIA_MS` | `86_400_000` | `supabase/functions/check-sla-alerts/prazoFornecedor.ts` |
| `FOLLOW_UP_DEDUPE_HOURS` | `24` | `supabase/functions/cotacao-followup-request/followUpRules.ts` |
| `DISPATCH_WORKFLOW_FILE` | `"dependency-health.yml"` | `supabase/functions/dependency-health/index.ts` |
| `FORBIDDEN_MESSAGE` | `"Forbidden: admin role required"` | `supabase/functions/dependency-health/index.ts` |
| `ENC_LABEL` | `"erpcred"` | `supabase/functions/erp-credential-encrypt/index.ts` |
| `ENC_VERSION` | `"v1"` | `supabase/functions/erp-credential-encrypt/index.ts` |
| `KDF_ALGO` | `"aesgcm"` | `supabase/functions/erp-credential-encrypt/index.ts` |
| `SEGREDO_NORMALIZADO` | `'conferido_no_banco:promo_eventos_cron'` | `supabase/functions/eventos-despachante/autorizacao.ts` |
| `SEGREDO` | `'segredo-do-cron-externo'` | `supabase/functions/eventos-despachante/autorizacao_test.ts` |
| `CHAVE_DE_SERVICO` | `'service-role-key-que-pode-ser-a-anon'` | `supabase/functions/eventos-despachante/autorizacao_test.ts` |
| `DO_VAULT` | `'valor-que-esta-no-vault-do-banco'` | `supabase/functions/eventos-despachante/autorizacao_test.ts` |
| `JOB_CRON` | `'eventos-despachante-1min'` | `supabase/functions/eventos-despachante/index.ts` |
| `TIPO_EVENTO` | `'ocorrencia.aberta'` | `supabase/functions/eventos-inbox/ocorrenciaAberta.ts` |
| `ORIGEM` | `'estoki'` | `supabase/functions/eventos-inbox/ocorrenciaAberta.ts` |
| `SEGREDO` | `'segredo-de-teste'` | `supabase/functions/eventos-inbox/ocorrenciaAberta_test.ts` |
| `EVENTO` | `'7d0c1e9a-3b0f-4d55-9a53-0a6f3f2b1c11'` | `supabase/functions/eventos-inbox/ocorrenciaAberta_test.ts` |
| `OCORRENCIA` | `'e21a7c34-0000-4000-8000-000000000077'` | `supabase/functions/eventos-inbox/ocorrenciaAberta_test.ts` |
| `TIPO_EVENTO` | `'pagamento.efetuado'` | `supabase/functions/eventos-inbox/pagamentoEfetuado.ts` |
| `BUCKET_COMPROVANTES` | `'comprovantes'` | `supabase/functions/eventos-inbox/pagamentoEfetuado.ts` |
| `LIMITE_BYTES` | `10 * 1024 * 1024` | `supabase/functions/eventos-inbox/pagamentoEfetuado.ts` |
| `TIMEOUT_DOWNLOAD_MS` | `20_000` | `supabase/functions/eventos-inbox/pagamentoEfetuado.ts` |
| `SEGREDO` | `'segredo-de-teste'` | `supabase/functions/eventos-inbox/pagamentoEfetuado_test.ts` |
| `EVENTO` | `'7d0c1e9a-3b0f-4d55-9a53-0a6f3f2b1c11'` | `supabase/functions/eventos-inbox/pagamentoEfetuado_test.ts` |
| `TENANT` | `'11111111-2222-4333-8444-555555555555'` | `supabase/functions/eventos-inbox/pagamentoEfetuado_test.ts` |
| `TIPO_EVENTO` | `'pedido.prazo_iniciado'` | `supabase/functions/eventos-inbox/prazoIniciado.ts` |
| `ORIGEM_ESPERADA` | `'champions'` | `supabase/functions/eventos-inbox/prazoIniciado.ts` |
| `SEGREDO` | `'segredo-de-teste'` | `supabase/functions/eventos-inbox/prazoIniciado_test.ts` |
| `EVENTO` | `'2a1d7f4c-9e33-4b18-8d02-6c5b4a3f2e10'` | `supabase/functions/eventos-inbox/prazoIniciado_test.ts` |
| `VERSAO_ENVELOPE` | `1` | `supabase/functions/eventos-inbox/recusaDeContrato.ts` |
| `SEGREDO` | `'segredo-de-teste'` | `supabase/functions/eventos-inbox/roteador_test.ts` |
| `SEGREDO` | `'segredo-de-teste'` | `supabase/functions/eventos-inbox/tarefaDeCompras_test.ts` |
| `EVENTO` | `'7d0c1e9a-3b0f-4d55-9a53-0a6f3f2b1c11'` | `supabase/functions/eventos-inbox/tarefaDeCompras_test.ts` |
| `TIPO_EVENTO` | `'triagem.ok'` | `supabase/functions/eventos-inbox/triagemOk.ts` |
| `ORIGEM` | `'estoki'` | `supabase/functions/eventos-inbox/triagemOk.ts` |
| `SEGREDO` | `'segredo-de-teste'` | `supabase/functions/eventos-inbox/triagemOk_test.ts` |
| `EVENTO` | `'7d0c1e9a-3b0f-4d55-9a53-0a6f3f2b1c11'` | `supabase/functions/eventos-inbox/triagemOk_test.ts` |
| … +75 linhas — lista completa em `context.json` | | |

### H.2 Prazos, expirações e janelas de tempo

| Trecho | Arquivo |
|---|---|
| `timeout: 120_000,` | `playwright.config.ts` |
| `('alto-2','HIGH', now() - interval '30 min', gen_random_uuid()),` | `DOCS/qa/verificacoes/20261128198000_claim_alerts_batch_validacao.sql` |
| `('baixo','LOW', now() - interval '50 min', NULL),` | `DOCS/qa/verificacoes/20261128198000_claim_alerts_batch_validacao.sql` |
| `('critico-minusculo','critical', now() - interval '20 min', gen_random_uuid()),` | `DOCS/qa/verificacoes/20261128198000_claim_alerts_batch_validacao.sql` |
| `('ja-entregue','HIGH', now() - interval '55 min', NULL);` | `DOCS/qa/verificacoes/20261128198000_claim_alerts_batch_validacao.sql` |
| `('lease-expirado','EMERGENCY', now() - interval '35 min', now() - interval '1 min');` | `DOCS/qa/verificacoes/20261128198000_claim_alerts_batch_validacao.sql` |
| `(SELECT bool_and(dispatch_lease_until > now() + interval '9 min'` | `DOCS/qa/verificacoes/20261128198000_claim_alerts_batch_validacao.sql` |
| `AND dispatch_lease_until < now() + interval '11 min') FROM public.t_lote), NULL;` | `DOCS/qa/verificacoes/20261128198000_claim_alerts_batch_validacao.sql` |
| `SELECT 'enxurrada-' \|\| g, 'CRITICAL', now() - interval '10 min' FROM generate_series(1,250) g;` | `DOCS/qa/verificacoes/20261128198000_claim_alerts_batch_validacao.sql` |
| `SELECT 'novo-' \|\| g, 'HIGH', now() - interval '5 min' FROM generate_series(1,3) g;` | `DOCS/qa/verificacoes/20261128198000_claim_alerts_batch_validacao.sql` |
| `VALUES ('alto-1','HIGH', now() - interval '40 min', gen_random_uuid()),` | `DOCS/qa/verificacoes/20261128198000_claim_alerts_batch_validacao.sql` |
| `VALUES ('lease-em-uso','EMERGENCY', now() - interval '45 min', now() + interval '5 min'),` | `DOCS/qa/verificacoes/20261128198000_claim_alerts_batch_validacao.sql` |
| `maxAge: 1000 * 60 * 60 * 24, // 24 hours` | `src/App.tsx` |
| `const STALE_MS = 7 * 24 * 60 * 60 * 1000;` | `src/components/admin/DependencyHealthBadge.tsx` |
| `6 * 60 * 60 * 1000; // 6 hours (7d)` | `src/components/admin/telemetry/TelemetryCharts.tsx` |
| `timeFilter === "1h" ? 5 * 60 * 1000 : // 5 min` | `src/components/admin/telemetry/TelemetryCharts.tsx` |
| `timeFilter === "24h" ? 60 * 60 * 1000 : // 1 hour` | `src/components/admin/telemetry/TelemetryCharts.tsx` |
| `timeFilter === "6h" ? 30 * 60 * 1000 : // 30 min` | `src/components/admin/telemetry/TelemetryCharts.tsx` |
| `staleTime: 5 * 60 * 1000,` | `src/components/auditoria/RlsCompliancePanel.tsx` |
| `staleTime: 5 * 60 * 1000,` | `src/components/auditoria/SecurityDefinerPanel.tsx` |
| `<Button variant="ghost" size="icon" onClick={() => setCurrentMonth(addMonths(currentMonth, 1))}>` | `src/components/compras/DeliveryCalendar.tsx` |
| `<Button variant="ghost" size="icon" onClick={() => setCurrentMonth(subMonths(currentMonth, 1))}>` | `src/components/compras/DeliveryCalendar.tsx` |
| `() => startOfMonth(subMonths(new Date(), 6)).toISOString(),` | `src/components/compras/DemandPredictionPanel.tsx` |
| `const date = subMonths(now, 6 - i);` | `src/components/compras/DemandPredictionPanel.tsx` |
| `const novoPrazo = new Date(Date.now() + PRAZO_DIAS * 24 * 60 * 60 * 1000).toISOString();` | `src/components/compras/DigitalSignature.tsx` |
| `staleTime: 5 * 60 * 1000,` | `src/components/compras/DynamicApprovalMatrix.tsx` |
| `staleTime: 5 * 60 * 1000,` | `src/components/compras/KpiSeriesPanel.tsx` |
| `const DAY = 24 * 60 * 60 * 1000;` | `src/components/compras/PurchaseClimateWidget.tsx` |
| `staleTime: 5 * 60 * 1000,` | `src/components/compras/approval/ApprovalDelegationModal.tsx` |
| `staleTime: 5 * 60 * 1000,` | `src/components/compras/approval/ApprovalRuleModal.tsx` |
| `const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));` | `src/components/compras/dashboard/UrgencyDetailsSheet.tsx` |
| `return new Date(anchor + 24 * 60 * 60 * 1000).toISOString();` | `src/components/compras/pending-approvals/deadlineFallback.ts` |
| `const diffHours = diffMs / (1000 * 60 * 60);` | `src/components/compras/pending-approvals/pendingApprovalsData.ts` |
| `const cutoff = new Date(Date.now() - periodDays * 24 * 60 * 60 * 1000).toISOString();` | `src/components/compras/scorecard/supplierScorecardData.ts` |
| `const diff = entrega === null ? 0 : (entrega.getTime() - new Date(p.created_at).getTime()) / (1000 * 60 * 60 * 24);` | `src/components/compras/scorecard/supplierScorecardData.ts` |
| `const cutoff = new Date(today.getTime() - periodDays * 24 * 60 * 60 * 1000);` | `src/components/compras/sla-analysis/slaAnalysisData.ts` |
| `const cutoff = new Date(Date.now() - periodDays * 24 * 60 * 60 * 1000)` | `src/components/compras/sla-analysis/useSupplierSlaData.ts` |
| `setTimeout(() => setShowSuccess(false), 1500);` | `src/components/mobile/MobileRefreshWrapper.tsx` |
| `const mesAnterior = subMonths(mesAtual, 1);` | `src/components/pagamentos/PagamentoAdvancedKPIs.tsx` |
| `refetchInterval: 50 * 60 * 1000,` | `src/components/pagamentos/PagamentoDetailModal.tsx` |
| `staleTime: 30 * 60 * 1000,` | `src/components/pagamentos/PagamentoDetailModal.tsx` |
| `const weekEnd = addWeeks(weekStart, 1);` | `src/components/pagamentos/PagamentoFinancialDashboard.tsx` |
| `: new Date(Date.now() + parseInt(expiresHours, 10) * 60 * 60 * 1000).toISOString();` | `src/components/security/BlockedIPsPanel.tsx` |
| `typingTimeoutRef.current = setTimeout(() => { setIsTyping(false); updateTypingStatus(false); }, 2000);` | `src/features/layout/components/SupplierChat.tsx` |
| `staleTime: 5 * 60 * 1000,` | `src/features/solicitacoes/hooks/useNomesDeGestor.ts` |
| `staleTime: 5 * 60 * 1000,` | `src/features/solicitacoes/hooks/usePessoasDaEmpresa.ts` |
| `staleTime: 5 * 60 * 1000,` | `src/features/tarefas/useUsuarioTarefasId.ts` |
| `const diff = entrega === null \|\| emissao === null ? 0 : (entrega.getTime() - emissao.getTime()) / (1000 * 60 * 60 * 24);` | `src/hooks/useBuyerPerformanceData.ts` |
| `const days = Math.max(0, Math.round((new Date().getTime() - new Date(w.created_at \|\| Date.now()).getTime()) / (1000 * 60 * 60 * 24)));` | `src/hooks/useExecutiveDashboardData.ts` |
| `const diff = entrega === null ? 0 : (entrega.getTime() - new Date(p.created_at).getTime()) / (1000 * 60 * 60 * 24);` | `src/hooks/useExecutiveDashboardData.ts` |
| `const diff = previsao === null ? 0 : (new Date().getTime() - previsao.getTime()) / (1000 * 60 * 60 * 24);` | `src/hooks/useExecutiveDashboardData.ts` |
| `const in30Days = formatDateBR(new Date(Date.now() + 30 * 24 * 60 * 60 * 1000), 'yyyy-MM-dd', '');` | `src/hooks/useExecutiveDashboardData.ts` |
| `const timer = setTimeout(() => { setShouldFlash(true); const resetTimer = setTimeout(() => setShouldFlash(false), 1500);` | `src/hooks/useFlashHighlight.ts` |
| `syncTimeoutRef.current = setTimeout(() => { syncPendingOperations(); }, 1000);` | `src/hooks/useOfflineSync.ts` |
| `syncTimeoutRef.current = setTimeout(syncPendingOperations, 2000);` | `src/hooks/useOfflineSync.ts` |
| `expires_at: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(), // 24h from now` | `src/hooks/usePasswordResetRequests.ts` |
| `staleTime: 5 * 60 * 1000,` | `src/hooks/usePermissions.ts` |
| `const PREFETCH_CACHE_TIME = 5 * 60 * 1000;` | `src/hooks/usePrefetch.ts` |
| `const diff = (new Date(r.deliveryDate!).getTime() - new Date(r.purchaseDate).getTime()) / (1000 * 60 * 60 * 24);` | `src/hooks/usePurchaseHistory.ts` |
| `const last24h = new Date(now.getTime() - 24 * 60 * 60 * 1000);` | `src/hooks/useSecurityLogs.ts` |
| `const lastWeek = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);` | `src/hooks/useSecurityLogs.ts` |
| `const IDLE_TIMEOUT_MS = 30 * 60 * 1000; // 30 minutes` | `src/hooks/useSessionIdleTimeout.ts` |
| `}, { timeout: 2000 } as never);` | `src/lib/routePrefetch.ts` |
| `export const JANELA_DO_TETO_MS = 60 * 60 * 1000;` | `src/lib/sentryPrivacidade.ts` |
| `.gte("created_at", new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString())` | `src/pages/admin/HealthDashboard.tsx` |
| `const cutoff = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();` | `src/pages/admin/ScanRunsSlaCard.tsx` |
| `const threshold = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();` | `src/pages/admin-telemetria/AdminTelemetria.tsx` |
| `const timer = setTimeout(async () => { const { data } = await supabase.auth.getSession(); if (!ativo) return; setEstadoSessao(data.session ? 'ok' : 'invalida'); …` | `src/pages/auth/Auth.tsx` |
| `staleTime: 5 * 60 * 1000,` | `src/pages/catalogo-spot/useSpotCatalog.ts` |
| `staleTime: 5 * 60 * 1000,` | `src/pages/catalogo-xbz/XbzCatalogoTab.tsx` |
| `staleTime: 5 * 60 * 1000,` | `src/pages/catalogo-xbz/XbzEspelhoTab.tsx` |
| `staleTime: 2 * 60 * 1000,` | `src/pages/compliance/BudgetAuditPanel.tsx` |
| `staleTime: 30 * 60 * 1000,` | `src/pages/documentos/RevisaoDocumentoFiscalDialog.tsx` |
| `const brasilia = new Date(agora.getTime() - 3 * 60 * 60 * 1000);` | `src/pages/documentos/revisaoFiscal.ts` |
| `setTimeout(() => setCopiado(null), 2000);` | `src/pages/gerar-ordem/GerarOrdem.tsx` |
| `case "30d": setDateRange({ from: subDays(today, 30), to: today }); break;` | `src/pages/historico/HistoricoCompras.tsx` |
| `case "7d": setDateRange({ from: subDays(today, 7), to: today }); break;` | `src/pages/historico/HistoricoCompras.tsx` |
| `case "90d": setDateRange({ from: subDays(today, 90), to: today }); break;` | `src/pages/historico/HistoricoCompras.tsx` |
| `case "lastMonth": { const lm = subMonths(today, 1); setDateRange({ from: startOfMonth(lm), to: endOfMonth(lm) }); break; }` | `src/pages/historico/HistoricoCompras.tsx` |
| `if (comparisonPeriod === "lastYear") return { from: subYears(from, 1), to: subYears(to, 1) };` | `src/pages/historico/HistoricoCompras.tsx` |
| `return { from: subDays(from, dias), to: subDays(from, 1) };` | `src/pages/historico/HistoricoCompras.tsx` |
| `return new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000).toISOString().split("T")[0];` | `src/pages/recebimento/recebimentoHelpers.ts` |
| `const diff = (new Date(emissao(sorted[i])!).getTime() - new Date(emissao(sorted[i - 1])!).getTime()) / (1000 * 60 * 60 * 24);` | `src/pages/recompra/RecompraInteligente.tsx` |
| `const nextDate = new Date(lastDate.getTime() + avgInterval * 24 * 60 * 60 * 1000);` | `src/pages/recompra/RecompraInteligente.tsx` |
| `if (nextDate <= new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)) {` | `src/pages/recompra/RecompraInteligente.tsx` |
| `const h = Math.floor(diff / (1000 * 60 * 60));` | `src/pages/sourcing/AuctionRoom.tsx` |
| `const m = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));` | `src/pages/sourcing/AuctionRoom.tsx` |
| `* o `SET LOCAL statement_timeout = 0` não segura o teto do pool. O service_role` | `supabase/functions/_shared/xbz_client.ts` |
| `if (!Number.isNaN(last) && now.getTime() - last < dedupeHours * 60 * 60 * 1000) {` | `supabase/functions/check-cotacao-followup/cotacaoFollowUp.ts` |
| `return new Date(now.getTime() - hours * 60 * 60 * 1000).toISOString();` | `supabase/functions/check-cotacao-followup/cotacaoFollowUp.ts` |
| `return now.getTime() - created >= hours * 60 * 60 * 1000;` | `supabase/functions/check-cotacao-followup/cotacaoFollowUp.ts` |
| `new Date(NOW.getTime() - (FOLLOW_UP_DEDUPE_HOURS + 1) * 60 * 60 * 1000).toISOString(),` | `supabase/functions/check-cotacao-followup/cotacaoFollowUp_test.ts` |
| `new Date(NOW.getTime() - 2 * 60 * 60 * 1000).toISOString(),` | `supabase/functions/check-cotacao-followup/cotacaoFollowUp_test.ts` |
| `(new Date(cotacao.validade_proposta!).getTime() - now.getTime()) / (1000 * 60 * 60 * 24)` | `supabase/functions/check-expiry-alerts/index.ts` |
| `const fortyEightHoursAgo = new Date(now.getTime() - 48 * 60 * 60 * 1000).toISOString();` | `supabase/functions/check-expiry-alerts/index.ts` |
| `assertEquals(detectConsecutiveFailures(rows, 3, 6 * 60 * 60 * 1000, Date.parse("2026-11-18T11:00:00Z")), []);` | `supabase/functions/check-sla-alerts/failures_test.ts` |
| `const result = detectConsecutiveFailures(rows, 3, 6 * 60 * 60 * 1000, Date.parse("2026-11-18T11:00:00Z"));` | `supabase/functions/check-sla-alerts/failures_test.ts` |
| `const INTEGRATION_LOOKBACK_MS = 6 * 60 * 60 * 1000; // 6h: só alerta falhas numa janela recente` | `supabase/functions/check-sla-alerts/index.ts` |
| `const res = await handler(await post(envelope(), { ts: AGORA - 10 * 60 * 1000 }));` | `supabase/functions/eventos-inbox/ocorrenciaAberta_test.ts` |
| `const res = await handler(await post(envelope(), { ts: AGORA - 10 * 60 * 1000 }));` | `supabase/functions/eventos-inbox/triagemOk_test.ts` |
| `.gte("created_at", new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString()),` | `supabase/functions/health-dashboard/index.ts` |
| `export const VALIDADE_MS = 7 * 24 * 60 * 60 * 1000;` | `supabase/functions/portal-fornecedor-convite/acoes.ts` |
| `const depois = new Date(AGORA.getTime() + 8 * 24 * 60 * 60 * 1000);` | `supabase/functions/portal-fornecedor-convite/acoes_test.ts` |
| `export const ESPERA_DESTINO_MS = 60 * 60 * 1000;` | `supabase/functions/process-outbox/destino.ts` |
| `exp: Math.floor(Date.now() / 1000) + 12 * 60 * 60,` | `supabase/functions/send-push-notification/webpush.ts` |
| `await new Promise((espera) => setTimeout(espera, 1500 * tentativa));` | `supabase/functions/sincronizar-cadastros-singu/index.ts` |
| `const SESSION_TTL_MS = 23 * 60 * 60 * 1000; // 24h com margem` | `supabase/functions/spot-api/index.ts` |
| `export const PORTAL_SESSION_TTL_MS = 30 * 60 * 1000;` | `supabase/functions/spot-proxy/sessions.ts` |
| `expires_at: new Date(Date.now() + 5 * 60 * 1000).toISOString(),` | `supabase/functions/webauthn-authenticate/index.ts` |
| `timeout: 60000,` | `supabase/functions/webauthn-authenticate/index.ts` |
| `expires_at: new Date(Date.now() + 5 * 60 * 1000).toISOString(),` | `supabase/functions/webauthn-register/index.ts` |
| `timeout: 60000,` | `supabase/functions/webauthn-register/index.ts` |
| `const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000).toISOString();` | `supabase/functions/weekly-report/index.ts` |
| `const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);` | `supabase/functions/weekly-summary-report/index.ts` |
| `return (end - start) / (1000 * 60 * 60 * 24); // days` | `supabase/functions/weekly-summary-report/index.ts` |
| `OR (resolved_at IS NULL AND created_at < now() - interval '180 days');` | `supabase/migrations/20260711183647_cb1ddb07-f7db-40d3-bb0e-d42adfb914a0.sql` |
| `WHERE (resolved_at IS NOT NULL AND resolved_at < now() - interval '60 days')` | `supabase/migrations/20260711183647_cb1ddb07-f7db-40d3-bb0e-d42adfb914a0.sql` |
| `WHERE alert_type = v_alert_type AND created_at > now() - interval '1 hour'` | `supabase/migrations/20260711183647_cb1ddb07-f7db-40d3-bb0e-d42adfb914a0.sql` |
| `WHERE alert_type = v_alert_type AND created_at > now() - interval '1 hour'` | `supabase/migrations/20260711183924_3acc4e45-ed15-45d8-b20d-15add5c34b87.sql` |
| `WHERE alert_type = v_alert_type AND created_at > now() - interval '1 hour'` | `supabase/migrations/20260711191946_872a6814-ab1c-4596-b6d7-c3e5c8379396.sql` |
| `AND created_at > now() - interval '24 hours'` | `supabase/migrations/20260712110143_e51c0b00-e688-4f8e-971f-74952f32cac7.sql` |
| `AND created_at > now() - interval '30 minutes'` | `supabase/migrations/20260712110815_762ad29c-b3f7-4e44-a0ec-f6b624174ca3.sql` |
| `AND now() - a.state_change > interval '5 minutes'` | `supabase/migrations/20260712110815_762ad29c-b3f7-4e44-a0ec-f6b624174ca3.sql` |
| `AND now() - query_start > interval '5 minutes'` | `supabase/migrations/20260712110815_762ad29c-b3f7-4e44-a0ec-f6b624174ca3.sql` |
| `AND created_at > now() - interval '7 days'` | `supabase/migrations/20260712112712_c0effbe6-98f7-4dc4-b115-df87582257b4.sql` |
| `AND created_at > now() - interval '24 hours'` | `supabase/migrations/20260712113011_18d493c9-b253-4988-abcd-8884e8753460.sql` |
| `IF v_last_vac IS NOT NULL AND v_last_vac > now() - interval '6 hours' THEN CONTINUE; END IF;` | `supabase/migrations/20260712113011_18d493c9-b253-4988-abcd-8884e8753460.sql` |
| `AND created_at > now() - interval '24 hours'` | `supabase/migrations/20260712113545_f0a64396-6f67-437e-bd31-255c48edac4d.sql` |
| `AND created_at > now() - interval '7 days'` | `supabase/migrations/20260712113809_4893d687-0207-4f7e-bec3-07d06dea7e7a.sql` |
| `AND created_at > now() - interval '7 days'` | `supabase/migrations/20260712115449_57e52849-ed52-4d53-b76d-0e9975e755d1.sql` |
| `AND created_at > now() - interval '30 days'` | `supabase/migrations/20260712141935_8b9bcc8b-e10f-4daf-9fff-34edf503ca62.sql` |
| `AND created_at > now() - interval '1 hour'` | `supabase/migrations/20260712142817_cb94f248-eabf-4053-bdd7-aa03f4bf09f1.sql` |
| `AND created_at > now() - interval '24 hours'` | `supabase/migrations/20260712161258_b21ccf6f-0300-4b08-a5a2-c4259aabcb90.sql` |
| `DELETE FROM public.wal_rate_snapshots WHERE captured_at < now() - interval '24 hours';` | `supabase/migrations/20260712184038_15ff4851-c1da-4274-bd6f-e50369c9ffe9.sql` |
| `WHERE captured_at < now() - interval '30 seconds'` | `supabase/migrations/20260712184038_15ff4851-c1da-4274-bd6f-e50369c9ffe9.sql` |
| `WHERE captured_at > now() - interval '2 hours'` | `supabase/migrations/20260712184038_15ff4851-c1da-4274-bd6f-e50369c9ffe9.sql` |
| `DELETE FROM public.checkpoint_snapshots WHERE captured_at < now() - interval '24 hours';` | `supabase/migrations/20260712184218_e45b548a-db1a-4050-9ba4-2dd1a490f896.sql` |
| `WHERE captured_at < now() - interval '30 seconds'` | `supabase/migrations/20260712184218_e45b548a-db1a-4050-9ba4-2dd1a490f896.sql` |
| `v_dedup_window interval := interval '24 hours';` | `supabase/migrations/20260712192008_74f174de-700f-4c1e-93fe-f8cea3ca8355.sql` |
| `DELETE FROM public.temp_file_snapshots WHERE captured_at < v_now - interval '24 hours';` | `supabase/migrations/20260712192153_2a9b74d6-8ba5-4308-ba55-87b4b9396331.sql` |
| `v_dedupe interval := interval '24 hours';` | `supabase/migrations/20260712192153_2a9b74d6-8ba5-4308-ba55-87b4b9396331.sql` |
| `'suggested_setting', 'ALTER TABLE ' \|\| v_rec.full_name \|\| ' SET (autovacuum_freeze_max_age = 100000000);'` | `supabase/migrations/20260712194304_ad9d9443-9507-4e9f-8751-193ff290401e.sql` |
| `v_min_stat_age interval := interval '7 days';` | `supabase/migrations/20260712194659_702ebacc-eef1-4a7a-a2fc-2a58f8ea316e.sql` |
| `AND (now() - a.xact_start) > interval '5 minutes'` | `supabase/migrations/20260712195030_ff90d369-cac2-4bc6-949e-efc30b3cb9f9.sql` |
| `AND s.created_at < now() - interval '24 hours'` | `supabase/migrations/20260712195408_36fb0763-69fd-42de-8270-201660eb8fe7.sql` |
| `DELETE FROM public.health_scan_runs WHERE started_at < now() - interval '30 days';` | `supabase/migrations/20260712195527_2f3ed84f-104a-4828-8d30-2e569a97d1e9.sql` |
| `AND s.created_at < now() - interval '24 hours'` | `supabase/migrations/20260712195709_f1641ac1-29fb-48cf-af64-04bc38fcc7ca.sql` |
| `interval '1 day'` | `supabase/migrations/20260712202305_7ead624d-983e-4fe3-80c8-ca36fd0a3f8d.sql` |
| `DELETE FROM public.audit_logs WHERE created_at < now() - interval '5 years';` | `supabase/migrations/20260712215341_6309002c-447e-4a28-8473-3fdc3c8fe92e.sql` |
| `DELETE FROM public.deadlock_snapshots WHERE created_at < now() - interval '90 days';` | `supabase/migrations/20260712215341_6309002c-447e-4a28-8473-3fdc3c8fe92e.sql` |
| `DELETE FROM public.financial_audit_logs WHERE created_at < now() - interval '5 years';` | `supabase/migrations/20260712215341_6309002c-447e-4a28-8473-3fdc3c8fe92e.sql` |
| `DELETE FROM public.geo_access_logs WHERE created_at < now() - interval '180 days';` | `supabase/migrations/20260712215341_6309002c-447e-4a28-8473-3fdc3c8fe92e.sql` |
| `DELETE FROM public.login_attempts WHERE created_at < now() - interval '180 days';` | `supabase/migrations/20260712215341_6309002c-447e-4a28-8473-3fdc3c8fe92e.sql` |
| `DELETE FROM public.query_telemetry WHERE created_at < now() - interval '90 days';` | `supabase/migrations/20260712215341_6309002c-447e-4a28-8473-3fdc3c8fe92e.sql` |
| `DELETE FROM public.rate_limit_logs WHERE created_at < now() - interval '180 days';` | `supabase/migrations/20260712215341_6309002c-447e-4a28-8473-3fdc3c8fe92e.sql` |
| `DELETE FROM public.security_logs WHERE created_at < now() - interval '5 years';` | `supabase/migrations/20260712215341_6309002c-447e-4a28-8473-3fdc3c8fe92e.sql` |
| `DELETE FROM public.telemetry_logs WHERE created_at < now() - interval '90 days';` | `supabase/migrations/20260712215341_6309002c-447e-4a28-8473-3fdc3c8fe92e.sql` |
| `DELETE FROM public.wal_rate_snapshots WHERE created_at < now() - interval '90 days';` | `supabase/migrations/20260712215341_6309002c-447e-4a28-8473-3fdc3c8fe92e.sql` |
| `WHERE created_at < now() - interval '180 days'` | `supabase/migrations/20260712215341_6309002c-447e-4a28-8473-3fdc3c8fe92e.sql` |
| `WHERE created_at < now() - interval '90 days'` | `supabase/migrations/20260712215341_6309002c-447e-4a28-8473-3fdc3c8fe92e.sql` |
| `DELETE FROM public.temp_file_snapshots WHERE captured_at < now() - interval '30 days';` | `supabase/migrations/20260712221049_be67ff27-0f0f-4271-9017-6ebe0acafe1b.sql` |
| `DELETE FROM public.wal_rate_snapshots WHERE captured_at < now() - interval '30 days';` | `supabase/migrations/20260712221049_be67ff27-0f0f-4271-9017-6ebe0acafe1b.sql` |
| `AND expires_at < now() - interval '30 days'` | `supabase/migrations/20260712222142_a253a878-d059-471c-bcd0-7a8f1ce178b9.sql` |
| `WHEN now() - latest.last_run_at > interval '24 hours' THEN 'warning'` | `supabase/migrations/20260712222142_a253a878-d059-471c-bcd0-7a8f1ce178b9.sql` |
| `WHEN now() - latest.last_run_at > interval '48 hours' THEN 'critical'` | `supabase/migrations/20260712222142_a253a878-d059-471c-bcd0-7a8f1ce178b9.sql` |
| `WHEN now() - latest.last_run_at > interval '24 hours' THEN 'warning'` | `supabase/migrations/20260712222207_ec8b6fba-2a46-417a-ad13-26580b85fcd7.sql` |
| `WHEN now() - latest.last_run_at > interval '48 hours' THEN 'critical'` | `supabase/migrations/20260712222207_ec8b6fba-2a46-417a-ad13-26580b85fcd7.sql` |
| `AND expires_at < now() - interval '30 days'` | `supabase/migrations/20260712222242_aba70476-937d-4012-9211-3ae2d08dee19.sql` |
| `WHERE next_due_at <= now() + interval '30 days'` | `supabase/migrations/20260712222404_4c5c4e92-d7a7-4548-9b05-5a5607c29869.sql` |
| `WHERE p.created_at >= (now() - interval '2 years')` | `supabase/migrations/20260712222620_110cc02b-1d32-42e6-a778-96d41f60eeb2.sql` |
| `_from date DEFAULT (now() - interval '90 days')::date,` | `supabase/migrations/20260712222620_110cc02b-1d32-42e6-a778-96d41f60eeb2.sql` |
| `_from date DEFAULT (now() - interval '90 days')::date,` | `supabase/migrations/20260712222645_719eb41d-0abd-43d2-82e9-8e0b30a01087.sql` |
| `$$SELECT public.ensure_telemetry_logs_partition((date_trunc('month', now()) + interval '1 month')::date);$$` | `supabase/migrations/20260712222930_cd4547af-7aac-44d8-8ac2-48991a40dfbf.sql` |
| `end_date date := (date_trunc('month', _month) + interval '1 month')::date;` | `supabase/migrations/20260712222930_cd4547af-7aac-44d8-8ac2-48991a40dfbf.sql` |
| `end_date date := (date_trunc('month', _month) + interval '1 month')::date;` | `supabase/migrations/20260712222955_b4a5410b-e095-4d45-860d-f754418c4d4f.sql` |
| `$$SELECT public.ensure_audit_logs_partition((date_trunc('month', now()) + interval '1 month')::date);$$` | `supabase/migrations/20260712223300_6f689f47-2c15-468b-b667-679e47facc11.sql` |
| `date_trunc('month', now()::date + interval '2 months'),` | `supabase/migrations/20260712223300_6f689f47-2c15-468b-b667-679e47facc11.sql` |
| `date_trunc('month', now()::date - interval '2 months'),` | `supabase/migrations/20260712223300_6f689f47-2c15-468b-b667-679e47facc11.sql` |
| `end_ts timestamptz := (date_trunc('month', _month) + interval '1 month');` | `supabase/migrations/20260712223300_6f689f47-2c15-468b-b667-679e47facc11.sql` |
| `interval '1 month'` | `supabase/migrations/20260712223300_6f689f47-2c15-468b-b667-679e47facc11.sql` |
| `AND created_at > now() - interval '1 hour'` | `supabase/migrations/20260713104844_2b93e809-e50c-42b3-8e4d-116073563946.sql` |
| `AND created_at > now() - interval '30 minutes') THEN` | `supabase/migrations/20260713105021_ef02f040-6e49-4cd8-b68f-8a9c06e9abdb.sql` |
| `AND query_start < now() - interval '5 minutes'` | `supabase/migrations/20260713105021_ef02f040-6e49-4cd8-b68f-8a9c06e9abdb.sql` |
| `AND created_at > now() - interval '24 hours') THEN` | `supabase/migrations/20260713105146_e80e0d55-eec6-4fb9-a279-49501a05bb70.sql` |
| `AND created_at > now() - interval '15 minutes'` | `supabase/migrations/20260713105330_daf01ebf-ca7d-477b-b37a-d968d74afc67.sql` |
| `AND captured_at <= now() - interval '10 minutes'` | `supabase/migrations/20260713105504_34c5b9f6-89bd-47ed-956a-449faeb0d993.sql` |
| `AND created_at > now() - interval '1 hour'` | `supabase/migrations/20260713105504_34c5b9f6-89bd-47ed-956a-449faeb0d993.sql` |
| `AND a.state_change < now() - interval '2 minutes'` | `supabase/migrations/20260713105624_e9839757-2d20-4362-9acb-6a4c4e20a482.sql` |
| `AND created_at > now() - interval '30 minutes'` | `supabase/migrations/20260713105624_e9839757-2d20-4362-9acb-6a4c4e20a482.sql` |
| `AND created_at > now() - interval '6 hours'` | `supabase/migrations/20260713105738_d761e68c-1321-43bc-b757-9ede7dc86517.sql` |
| `AND (resolved_at IS NULL OR resolved_at > now() - interval '12 hours')` | `supabase/migrations/20260713105907_4b197a0e-74a0-4812-9175-87b9ca7c56ba.sql` |
| `AND captured_at BETWEEN now() - interval '28 hours' AND now() - interval '20 hours'` | `supabase/migrations/20260713105907_4b197a0e-74a0-4812-9175-87b9ca7c56ba.sql` |
| `AND created_at > now() - interval '12 hours'` | `supabase/migrations/20260713105907_4b197a0e-74a0-4812-9175-87b9ca7c56ba.sql` |
| `DELETE FROM public.table_size_snapshots WHERE captured_at < now() - interval '30 days';` | `supabase/migrations/20260713105907_4b197a0e-74a0-4812-9175-87b9ca7c56ba.sql` |
| `) < now() - interval '14 days'` | `supabase/migrations/20260713110028_8ada5be7-193d-41f7-be83-9cd839c1ea56.sql` |
| `AND (resolved_at IS NULL OR resolved_at > now() - interval '7 days')` | `supabase/migrations/20260713110028_8ada5be7-193d-41f7-be83-9cd839c1ea56.sql` |
| `AND created_at > now() - interval '7 days'` | `supabase/migrations/20260713110028_8ada5be7-193d-41f7-be83-9cd839c1ea56.sql` |
| `now() - interval '30 days'` | `supabase/migrations/20260713110028_8ada5be7-193d-41f7-be83-9cd839c1ea56.sql` |
| `AND (resolved_at IS NULL OR resolved_at > now() - interval '14 days')` | `supabase/migrations/20260713110159_94ff935c-b0ce-41ae-8d40-bda6ca91f908.sql` |
| `AND created_at > now() - interval '14 days'` | `supabase/migrations/20260713110159_94ff935c-b0ce-41ae-8d40-bda6ca91f908.sql` |
| `AND (resolved_at IS NULL OR resolved_at > now() - interval '4 hours')` | `supabase/migrations/20260713110314_5a4d642f-daaa-45c3-903b-93a46d92bfa6.sql` |
| `AND created_at > now() - interval '4 hours'` | `supabase/migrations/20260713110314_5a4d642f-daaa-45c3-903b-93a46d92bfa6.sql` |
| `WHERE created_at > now() - interval '24 hours'` | `supabase/migrations/20260713110420_3e5900b4-7895-405f-8107-826f60c20a6a.sql` |
| `v_stale := v_last_success IS NULL OR v_last_success < now() - interval '2 hours';` | `supabase/migrations/20260726151043_a116a5d7-40e9-4e45-8824-3ad60a74dacc.sql` |
| `now() - interval '15 days',` | `supabase/migrations/20260806180000_seed_devolucoes_creditos.sql` |
| `now() - interval '2 days',` | `supabase/migrations/20260806180000_seed_devolucoes_creditos.sql` |
| `now() - interval '20 days',` | `supabase/migrations/20260806180000_seed_devolucoes_creditos.sql` |
| `now() - interval '5 days',` | `supabase/migrations/20260806180000_seed_devolucoes_creditos.sql` |
| `now() - interval '7 days'` | `supabase/migrations/20260806180000_seed_devolucoes_creditos.sql` |
| `WHERE next_due_at <= now() + interval '30 days'` | `supabase/migrations/20261113122251_fix_gatilhos_solicitacao_pagamento_orcamento.sql` |
| `$$delete from cron.job_run_details where end_time < now() - interval '7 days'$$` | `supabase/migrations/20261113124508_cron_limpa_historico_semanal.sql` |
| `DELETE FROM public.audit_logs WHERE created_at < now() - interval '5 years';` | `supabase/migrations/20261113180000_corrige_crons_lgpd_e_mv_kpis.sql` |
| `DELETE FROM public.deadlock_snapshots WHERE captured_at < now() - interval '90 days';` | `supabase/migrations/20261113180000_corrige_crons_lgpd_e_mv_kpis.sql` |
| `DELETE FROM public.financial_audit_logs WHERE created_at < now() - interval '5 years';` | `supabase/migrations/20261113180000_corrige_crons_lgpd_e_mv_kpis.sql` |
| `DELETE FROM public.geo_access_logs WHERE created_at < now() - interval '180 days';` | `supabase/migrations/20261113180000_corrige_crons_lgpd_e_mv_kpis.sql` |
| `DELETE FROM public.login_attempts WHERE created_at < now() - interval '180 days';` | `supabase/migrations/20261113180000_corrige_crons_lgpd_e_mv_kpis.sql` |
| `DELETE FROM public.query_telemetry WHERE created_at < now() - interval '90 days';` | `supabase/migrations/20261113180000_corrige_crons_lgpd_e_mv_kpis.sql` |
| `DELETE FROM public.rate_limit_logs WHERE created_at < now() - interval '180 days';` | `supabase/migrations/20261113180000_corrige_crons_lgpd_e_mv_kpis.sql` |
| `DELETE FROM public.security_logs WHERE created_at < now() - interval '5 years';` | `supabase/migrations/20261113180000_corrige_crons_lgpd_e_mv_kpis.sql` |
| `DELETE FROM public.telemetry_logs WHERE created_at < now() - interval '90 days';` | `supabase/migrations/20261113180000_corrige_crons_lgpd_e_mv_kpis.sql` |
| `DELETE FROM public.wal_rate_snapshots WHERE captured_at < now() - interval '90 days';` | `supabase/migrations/20261113180000_corrige_crons_lgpd_e_mv_kpis.sql` |
| `WHERE created_at < now() - interval '180 days'` | `supabase/migrations/20261113180000_corrige_crons_lgpd_e_mv_kpis.sql` |
| `WHERE created_at < now() - interval '90 days'` | `supabase/migrations/20261113180000_corrige_crons_lgpd_e_mv_kpis.sql` |
| `AND created_at > now() - interval '30 days'` | `supabase/migrations/20261117170000_corrige_alertas_sistema_e_agenda_scan_particoes.sql` |
| `OR v_last_data < now() - interval '2 hours';` | `supabase/migrations/20261122090000_corrige_watchdog_xbz_cego.sql` |
| `AND COALESCE((metadata->>'last_seen')::timestamptz, created_at) < now() - interval '24 hours'` | `supabase/migrations/20261122140000_dedupe_system_error_alerts.sql` |
| `-- faz DELETE FROM public.audit_logs WHERE created_at < now() - interval '5 years'` | `supabase/migrations/20261126170000_ancora_cadeia_audit_logs.sql` |
| `DELETE FROM public.audit_logs WHERE created_at < now() - interval '5 years';` | `supabase/migrations/20261126170000_ancora_cadeia_audit_logs.sql` |
| `DELETE FROM public.deadlock_snapshots WHERE captured_at < now() - interval '90 days';` | `supabase/migrations/20261126170000_ancora_cadeia_audit_logs.sql` |
| `DELETE FROM public.financial_audit_logs WHERE created_at < now() - interval '5 years';` | `supabase/migrations/20261126170000_ancora_cadeia_audit_logs.sql` |
| `DELETE FROM public.geo_access_logs WHERE created_at < now() - interval '180 days';` | `supabase/migrations/20261126170000_ancora_cadeia_audit_logs.sql` |
| `DELETE FROM public.login_attempts WHERE created_at < now() - interval '180 days';` | `supabase/migrations/20261126170000_ancora_cadeia_audit_logs.sql` |
| `DELETE FROM public.query_telemetry WHERE created_at < now() - interval '90 days';` | `supabase/migrations/20261126170000_ancora_cadeia_audit_logs.sql` |
| `DELETE FROM public.rate_limit_logs WHERE created_at < now() - interval '180 days';` | `supabase/migrations/20261126170000_ancora_cadeia_audit_logs.sql` |
| `DELETE FROM public.security_logs WHERE created_at < now() - interval '5 years';` | `supabase/migrations/20261126170000_ancora_cadeia_audit_logs.sql` |
| `DELETE FROM public.telemetry_logs WHERE created_at < now() - interval '90 days';` | `supabase/migrations/20261126170000_ancora_cadeia_audit_logs.sql` |
| `DELETE FROM public.wal_rate_snapshots WHERE captured_at < now() - interval '90 days';` | `supabase/migrations/20261126170000_ancora_cadeia_audit_logs.sql` |
| `WHERE a.created_at < now() - interval '5 years'` | `supabase/migrations/20261126170000_ancora_cadeia_audit_logs.sql` |
| `WHERE created_at < now() - interval '180 days'` | `supabase/migrations/20261126170000_ancora_cadeia_audit_logs.sql` |
| `WHERE created_at < now() - interval '90 days'` | `supabase/migrations/20261126170000_ancora_cadeia_audit_logs.sql` |
| `-- (resolved_at IS NOT NULL AND resolved_at < now() - interval '60 days')` | `supabase/migrations/20261127130000_retencao_system_alerts_fonte_unica.sql` |
| `-- OR (resolved_at IS NULL AND created_at < now() - interval '180 days')` | `supabase/migrations/20261127130000_retencao_system_alerts_fonte_unica.sql` |
| `v_lease interval := interval '10 minutes';` | `supabase/migrations/20261127150000_outbox_claim_atomico_e_frequencia.sql` |
| `-- id 1 cleanup-health-scan-runs 0 2 * * * DELETE ... interval '7 days'` | `supabase/migrations/20261127160000_versiona_jobs_manutencao_e_watchdog_xbz.sql` |
| `-- id 14 cleanup-checkpoint-snapshots 30 3 * * 0 DELETE ... interval '30 days'` | `supabase/migrations/20261127160000_versiona_jobs_manutencao_e_watchdog_xbz.sql` |
| `AND created_at < now() - interval '2 hours';` | `supabase/migrations/20261128120000_cron_watchdog_le_heartbeats.sql` |
| `AND v_hb.last_run > v_hb.last_run_at + interval '1 hour' THEN` | `supabase/migrations/20261128120000_cron_watchdog_le_heartbeats.sql` |
| `v_lease interval := interval '10 minutes';` | `supabase/migrations/20261128198000_claim_alerts_batch.sql` |
| `OR v_last_data < now() - interval '2 hours';` | `supabase/migrations/20261204120000_xbz_watchdog_causa_explicita_e_severidade_canonica.sql` |
| `v_deadline timestamptz := now() + interval '20 seconds';` | `supabase/migrations/20261204150000_xbz_api_via_pg_net.sql` |
| `-- transacao do PostgREST tem statement_timeout=8s, entao o loop era cancelado` | `supabase/migrations/20261204160000_xbz_api_async.sql` |
| `AND created_at < now() - interval '2 hours';` | `supabase/migrations/20261204180000_alerta_sem_mensagem_e_heartbeat_parado.sql` |
| `v_lease interval := interval '10 minutes';` | `supabase/migrations/20261204180000_alerta_sem_mensagem_e_heartbeat_parado.sql` |
| `AND greatest(p.last_synced_at, t.xbz_last_sync_at) > now() - interval '2 hours'` | `supabase/migrations/20261205100000_xbz_watchdog_por_credencial.sql` |
| `ELSIF v_last_data < now() - interval '2 hours' THEN` | `supabase/migrations/20261205100000_xbz_watchdog_por_credencial.sql` |
| `OR NEW.last_synced_at < now() - interval '2 hours' THEN` | `supabase/migrations/20261205100000_xbz_watchdog_por_credencial.sql` |
| `OR NEW.xbz_last_sync_at < now() - interval '2 hours' THEN` | `supabase/migrations/20261205100000_xbz_watchdog_por_credencial.sql` |
| `AND created_at < now() - interval '2 hours';` | `supabase/migrations/20261205103000_cron_watchdog_heartbeat_comparado_com_o_job_casado.sql` |
| `v_lease interval := interval '10 minutes';` | `supabase/migrations/20261205103000_cron_watchdog_heartbeat_comparado_com_o_job_casado.sql` |
| `WHEN v_rec.last_failed_attempt < now() - interval '15 minutes' THEN 0` | `supabase/migrations/20261205122300_hardening_workflow_lockout.sql` |
| `now() + interval '24 hours',` | `supabase/migrations/20261205140000_backfill_alcada_aprovacao.sql` |
| `DELETE FROM public.xbz_api_cache WHERE created_at < now() - interval '1 hour';` | `supabase/migrations/20261205161500_xbz_api_cache_resultado.sql` |
| `AND greatest(p.last_synced_at, t.xbz_last_sync_at) > now() - interval '2 hours'` | `supabase/migrations/20261205200000_xbz_heartbeat_por_tenant.sql` |
| `ELSIF v_last_data < now() - interval '2 hours' THEN` | `supabase/migrations/20261205200000_xbz_heartbeat_por_tenant.sql` |
| `OR NEW.xbz_last_sync_at < now() - interval '2 hours' THEN` | `supabase/migrations/20261205200000_xbz_heartbeat_por_tenant.sql` |
| `expires_at TIMESTAMPTZ NOT NULL DEFAULT (now() + interval '7 days'),` | `supabase/migrations/20261205210000_assinatura_digital_persistida.sql` |
| `AND la.created_at > now() - interval '15 minutes';` | `supabase/migrations/20261206150000_tentativas_restantes_contam_falhas_reais.sql` |
| `WHEN v_rec.last_failed_attempt < now() - interval '15 minutes' THEN 0` | `supabase/migrations/20261206150000_tentativas_restantes_contam_falhas_reais.sql` |
| `AND created_at > now() - interval '1 hour'` | `supabase/migrations/20261206170000_revive_scan_de_spill_em_disco.sql` |
| `AND s.captured_at <= now() - interval '10 minutes'` | `supabase/migrations/20261206170000_revive_scan_de_spill_em_disco.sql` |
| `AND s.captured_at >= now() - interval '3 hours'` | `supabase/migrations/20261206170000_revive_scan_de_spill_em_disco.sql` |
| `delete from public.temp_file_snapshots where captured_at < now() - interval '30 days';` | `supabase/migrations/20261206170000_revive_scan_de_spill_em_disco.sql` |
| `where captured_at < now() - interval '30 days';` | `supabase/migrations/20261206170000_revive_scan_de_spill_em_disco.sql` |
| `AND a.state_change < now() - interval '2 minutes'` | `supabase/migrations/20261206200000_alerta_sem_coluna_status.sql` |
| `AND created_at > now() - interval '1 hour'` | `supabase/migrations/20261206200000_alerta_sem_coluna_status.sql` |
| `AND created_at > now() - interval '30 minutes'` | `supabase/migrations/20261206200000_alerta_sem_coluna_status.sql` |
| `AND s.captured_at <= now() - interval '10 minutes'` | `supabase/migrations/20261206200000_alerta_sem_coluna_status.sql` |
| `AND s.captured_at >= now() - interval '3 hours'` | `supabase/migrations/20261206200000_alerta_sem_coluna_status.sql` |
| `AND created_at > now() - interval '6 hours'` | `supabase/migrations/20261206210000_scan_query_lenta_volta_a_rodar.sql` |
| `AND a.created_at > now() - interval '7 days'` | `supabase/migrations/20261206230000_fk_sem_cascata_um_alerta_por_gravidade.sql` |
| `and created_at > now() - interval '1 minute';` | `supabase/migrations/20261206230000_fk_sem_cascata_um_alerta_por_gravidade.sql` |
| `v_dedup_window interval := interval '24 hours';` | `supabase/migrations/20261206240000_scan_sem_pk_volta_a_poder_gravar.sql` |
| `AND a.created_at > now() - interval '7 days'` | `supabase/migrations/20261206260000_sugestao_de_fk_deixa_de_ser_cascade_cego.sql` |
| `and s.created_at < now() - interval '24 hours'` | `supabase/migrations/20261206290000_stale_alerts_fecha_quando_origem_resolve.sql` |
| `AND pp.sincronizado_em < now() - interval '1 minute';` | `supabase/migrations/20261206300000_produtos_espelho_gifts.sql` |
| `VALUES ('203.0.113.8', 'Auto-blocked: Too many failed login attempts', now() + interval '1 hour', NULL)` | `supabase/migrations/20261207230000_bloqueio_ip_barra_login.sql` |
| `AND created_at > now() - interval '15 minutes'` | `supabase/migrations/20261207300000_scan_locks_e_temp_file_gravam_alerta.sql` |
| `DELETE FROM public.temp_file_snapshots WHERE captured_at < v_now - interval '24 hours';` | `supabase/migrations/20261207300000_scan_locks_e_temp_file_gravam_alerta.sql` |
| `and created_at > now() - interval '15 minutes';` | `supabase/migrations/20261207300000_scan_locks_e_temp_file_gravam_alerta.sql` |
| `v_dedupe interval := interval '24 hours';` | `supabase/migrations/20261207300000_scan_locks_e_temp_file_gravam_alerta.sql` |
| `values (now() - interval '1 second', current_database(), v_curr.temp_files, v_curr.temp_bytes, v_curr.stats_reset);` | `supabase/migrations/20261207300000_scan_locks_e_temp_file_gravam_alerta.sql` |
| `-- dedupe com `created_at > now() - interval '1 hour'`. Enquanto o spill` | `supabase/migrations/20261209140000_alerta_que_vira_obsoleto_fecha_sozinho.sql` |
| `AND s.captured_at <= now() - interval '10 minutes'` | `supabase/migrations/20261209140000_alerta_que_vira_obsoleto_fecha_sozinho.sql` |
| `AND s.captured_at >= now() - interval '3 hours'` | `supabase/migrations/20261209140000_alerta_que_vira_obsoleto_fecha_sozinho.sql` |
| `delete from public.temp_file_snapshots where captured_at >= now() - interval '3 hours';` | `supabase/migrations/20261209140000_alerta_que_vira_obsoleto_fecha_sozinho.sql` |
| `values (current_database(), 1, v_bytes - 200::bigint*1024*1024, null, now() - interval '20 minutes');` | `supabase/migrations/20261209140000_alerta_que_vira_obsoleto_fecha_sozinho.sql` |
| `values (current_database(), 1, v_bytes, null, now() - interval '20 minutes');` | `supabase/migrations/20261209140000_alerta_que_vira_obsoleto_fecha_sozinho.sql` |
| `and s.created_at < now() - interval '24 hours'` | `supabase/migrations/20261209160000_stale_alerts_um_aberto_por_origem.sql` |
| `else now() + least(power(2, greatest(e.tentativas, 1) - 1)::int, 32) * interval '1 minute' end,` | `supabase/migrations/20261211160000_promo_eventos.sql` |
| `or (e.status = 'enviando' and e.reservado_em < now() - interval '5 minutes')` | `supabase/migrations/20261211160000_promo_eventos.sql` |
| … +118 linhas — lista completa em `context.json` | |

### H.3 Limites de paginação

| Limite | Arquivo |
|---|---|
| 100 | `src/components/admin/telemetry/AppLogsView.tsx` |
| 50 | `src/components/admin/telemetry/SystemAlertsView.tsx` |
| 1 | `src/components/auditoria/SecurityDefinerPanel.tsx` |
| 500 | `src/components/auditoria/SecurityDefinerPanel.tsx` |
| 200 | `src/components/compras/DynamicApprovalMatrix.tsx` |
| 500 | `src/components/compras/PrazoAceiteFornecedorPanel.tsx` |
| 50 | `src/components/compras/QualificationHistoryTimeline.tsx` |
| 20 | `src/components/compras/SourcingIntelligenceWidget.tsx` |
| 100 | `src/components/compras/SupplierBonificationsPanel.tsx` |
| 500 | `src/components/compras/SupplierEcosystemSection.tsx` |
| 10 | `src/components/compras/SupplierRiskAnalysis.tsx` |
| 200 | `src/components/compras/approval/ApprovalDelegationModal.tsx` |
| 200 | `src/components/compras/approval/ApprovalRuleModal.tsx` |
| 50 | `src/components/compras/contract/contractPenaltyActions.ts` |
| 1 | `src/components/compras/dashboard/UrgencyDetailsSheet.tsx` |
| 20 | `src/components/pagamentos/AvisoConferenciaDocumentos.tsx` |
| 20 | `src/components/pagamentos/ThreeWayMatchPanel.tsx` |
| 200 | `src/components/security/GeoAccessLogsPanel.tsx` |
| 1 | `src/components/security/SecretRotationPanel.tsx` |
| 1 | `src/features/aprovacoes/decidirSolicitacao.ts` |
| 20 | `src/features/layout/components/AdvancedSearch.tsx` |
| 1000 | `src/features/solicitacoes/hooks/useFluxosAprovacao.ts` |
| 300 | `src/features/solicitacoes/hooks/useFluxosAprovacao.ts` |
| 500 | `src/features/solicitacoes/hooks/useFluxosAprovacao.ts` |
| 200 | `src/features/solicitacoes/hooks/useNomesDeGestor.ts` |
| 200 | `src/features/solicitacoes/hooks/usePessoasDaEmpresa.ts` |
| 200 | `src/hooks/useAccountLockouts.ts` |
| 1 | `src/hooks/useAlcadaSemRegra.ts` |
| 500 | `src/hooks/useApprovalWorkflow.ts` |
| 1 | `src/hooks/useEditarEventoSourcing.ts` |
| 100 | `src/hooks/useEstoque.ts` |
| 1 | `src/hooks/useGeoRestriction.ts` |
| 1 | `src/hooks/useLimiteAlcada.ts` |
| 100 | `src/hooks/usePasswordResetRequests.ts` |
| 100 | `src/hooks/usePrefetch.ts` |
| 50 | `src/hooks/usePrefetch.ts` |
| 100 | `src/hooks/useRealPushNotifications.ts` |
| 500 | `src/hooks/useSecurityLogs.ts` |
| 1 | `src/hooks/useSourcingWorkflow.ts` |
| 200 | `src/hooks/useXbzAuditoria.ts` |
| 50 | `src/pages/acompanhamento/Acompanhamento.tsx` |
| 500 | `src/pages/admin/CronHeartbeatsPanel.tsx` |
| 10 | `src/pages/admin/ERPConnections.tsx` |
| 50 | `src/pages/admin/ERPConnections.tsx` |
| 200 | `src/pages/admin/FilaEventosPanel.tsx` |
| 20 | `src/pages/admin/FiscalDashboard.tsx` |
| 10 | `src/pages/admin/HealthDashboard.tsx` |
| 50 | `src/pages/admin/HealthDashboard.tsx` |
| 1000 | `src/pages/admin/HistoricoSaudeBancoPanel.tsx` |
| 2000 | `src/pages/admin/HistoricoSaudeBancoPanel.tsx` |
| 10 | `src/pages/admin/ScanRunsSlaCard.tsx` |
| 20 | `src/pages/admin/ScanRunsSlaCard.tsx` |
| 300 | `src/pages/admin/WebhookEventsPanel.tsx` |
| 500 | `src/pages/admin/WorkflowAdmin.tsx` |
| 50 | `src/pages/admin/alertRunbooks.ts` |
| 1000 | `src/pages/admin/usuariosAdmin.ts` |
| 2000 | `src/pages/admin/usuariosAdmin.ts` |
| 500 | `src/pages/admin-telemetria/AdminTelemetria.tsx` |
| 40 | `src/pages/catalogo-spot/useSpotCatalog.ts` |
| 500 | `src/pages/catalogo-xbz/XbzEspelhoTab.tsx` |
| 200 | `src/pages/compliance/BudgetAuditPanel.tsx` |
| 100 | `src/pages/documentos/DocumentosFiscais.tsx` |
| 200 | `src/pages/documentos/DocumentosFiscais.tsx` |
| 500 | `src/pages/documentos/DocumentosFiscais.tsx` |
| 1 | `src/pages/documentos/persistenciaFiscal.ts` |
| 200 | `src/pages/kanban/KanbanWorkflow.tsx` |
| 20 | `src/pages/negociacao-ia/NegociacaoIA.tsx` |
| 50 | `src/pages/negociacao-ia/NegociacaoIA.tsx` |
| 1 | `src/pages/pedidos/PedidoDetailsDialog.tsx` |
| 100 | `src/pages/pedidos/PedidoDetailsDialog.tsx` |
| 50 | `src/pages/portal-fornecedor/portalFornecedorData.ts` |
| 500 | `src/pages/recebimento/RecebimentoOffline.tsx` |
| 1 | `src/pages/recebimento/pedidoComplementar.ts` |
| 20 | `src/pages/recebimento/recebimentoChecklist.ts` |
| 50 | `src/pages/recompra/RecompraInteligente.tsx` |
| 500 | `src/pages/recompra/RecompraInteligente.tsx` |
| 10 | `supabase/functions/_shared/contracts.ts` |
| 1 | `supabase/functions/_shared/notifications.ts` |
| 1 | `supabase/functions/_shared/xbz_auth.ts` |
| 1 | `supabase/functions/alert-dispatcher/index.ts` |
| 1 | `supabase/functions/check-cotacao-followup/index.ts` |
| 20 | `supabase/functions/check-sla-alerts/index.ts` |
| 200 | `supabase/functions/check-sla-alerts/index.ts` |
| 1 | `supabase/functions/cotacao-followup-request/index.ts` |
| 30 | `supabase/functions/dependency-health/index.ts` |
| 1 | `supabase/functions/escalate-solicitacao/recipients.ts` |
| 1 | `supabase/functions/fiscal-orchestrator/index.ts` |
| 10 | `supabase/functions/guided-buying-ai/index.ts` |
| 20 | `supabase/functions/guided-buying-ai/index.ts` |
| 10 | `supabase/functions/health-dashboard/index.ts` |
| 20 | `supabase/functions/health-dashboard/index.ts` |
| 50 | `supabase/functions/health-dashboard/index.ts` |
| 1 | `supabase/functions/portal-fornecedor-convite/acoes.ts` |
| 1 | `supabase/functions/receive-os-sync/index.ts` |
| 2 | `supabase/functions/receive-os-sync/index.ts` |
| 1 | `supabase/functions/run-audit/index.ts` |
| 1 | `supabase/functions/scim-v2/index.ts` |
| 1 | `supabase/functions/sincronizar-cadastros-singu/index.ts` |
| 1 | `supabase/functions/spot-api/index.ts` |
| 2 | `supabase/functions/spot-api/index.ts` |
| 1 | `supabase/functions/spot-proxy/index.ts` |
| 10 | `supabase/functions/spot-proxy/index.ts` |
| 2 | `supabase/functions/spot-proxy/tenantPedido.ts` |
| 1 | `supabase/functions/webauthn-authenticate/index.ts` |
| 1 | `supabase/functions/webauthn-register/index.ts` |
| 1 | `supabase/functions/xbz-proxy/index.ts` |
| 200 | `supabase/migrations/20261127180000_perf05_indices_system_alerts_e_spot_sync_log.sql` |
| 50 | `supabase/migrations/20261127180000_perf05_indices_system_alerts_e_spot_sync_log.sql` |
| 50 | `supabase/migrations/20261128198000_claim_alerts_batch.sql` |

## I. Regras implícitas em mensagens de erro/validação

| Mensagem | Arquivo |
|---|---|
| falha fixture | `scripts/automation.unit.mjs` |
| ${rotulo} inválido:  | `scripts/db-explain-analyze.ts` |
| --out exige um diretório | `scripts/db-explain-analyze.ts` |
| EXPLAIN_RUNS inválido: mínimo 1 | `scripts/db-explain-analyze.ts` |
| argumento desconhecido: ${a} | `scripts/db-explain-analyze.ts` |
| plano sem tempo de execução | `scripts/db-explain-analyze.ts` |
| --dir exige um caminho | `scripts/realtime-audit.ts` |
| argumento desconhecido: ${a} | `scripts/realtime-audit.ts` |
| --allowlist exige um caminho | `scripts/rls-audit.ts` |
| allowlist ${arquivo} não é JSON válido | `scripts/rls-audit.ts` |
| allowlist ${arquivo}: excecoes[${i}] precisa de  | `scripts/rls-audit.ts` |
| allowlist ${arquivo}: falta o array  | `scripts/rls-audit.ts` |
| argumento desconhecido: ${a} | `scripts/rls-audit.ts` |
| nenhuma tabela encontrada em public — auditoria não comprovou nada | `scripts/rls-audit.ts` |
| resposta do banco fora do formato esperado (policies/tables) | `scripts/rls-audit.ts` |
| ${rotulo} inválido:  | `scripts/stress-test.ts` |
| --endpoint inválido:  | `scripts/stress-test.ts` |
| --endpoint precisa ser http(s):  | `scripts/stress-test.ts` |
| argumento desconhecido: ${a} | `scripts/stress-test.ts` |
| --timeout-ms exige inteiro >= 100 | `scripts/validate-bridge.ts` |
| argumento desconhecido: ${a} | `scripts/validate-bridge.ts` |
| ${msg}: esperado ${JSON.stringify(b)} obtido ${JSON.stringify(a)} | `scripts/ai-context/cenarios.mjs` |
| precisa ser um objeto JSON | `scripts/ai-context/gerar.mjs` |
| ><span role= | `scripts/ai-context/gerar.unit.mjs` |
| ${metodo} ${caminho} -> ${r.status} com corpo que nao e JSON (${e.message}) | `scripts/ci/actions-kpi.mjs` |
| ${metodo} ${caminho} -> sem resposta (${e.cause?.code ?? e.cause?.message ?? e.message}) | `scripts/ci/actions-kpi.mjs` |
| ${argv[index - 1]} exige um valor | `scripts/ci/audit-prod.mjs` |
| --level invalido: ${args.level} | `scripts/ci/audit-prod.mjs` |
| Argumento desconhecido: ${argv[index]} | `scripts/ci/audit-prod.mjs` |
| --limite-prs inválido (esperado inteiro positivo): ${JSON.stringify(saida[ | `scripts/ci/branch-podaveis.mjs` |
| PR sem headRefName | `scripts/ci/branch-podaveis.mjs` |
| a lista de PRs abertas não é um array | `scripts/ci/branch-podaveis.mjs` |
| a lista de PRs abertas veio cheia (${dados.length} >= limite ${limite}); pode haver PR que não veio | `scripts/ci/branch-podaveis.mjs` |
| argumento desconhecido: ${chave} | `scripts/ci/branch-podaveis.mjs` |
| argumento inválido: ${chave} | `scripts/ci/branch-podaveis.mjs` |
| falta --${obrigatorio} | `scripts/ci/branch-podaveis.mjs` |
| o conteúdo não é um objeto JSON | `scripts/ci/bump-toolchain.mjs` |
| ${argv[i - 1]} exige um valor | `scripts/ci/check-bundle-secrets.mjs` |
| Argumento desconhecido: ${argv[i]} | `scripts/ci/check-bundle-secrets.mjs` |
| array ${nome} nao encontrado no script | `scripts/ci/deploy-edge-no-jwt.unit.mjs` |
| Management API nao devolveu lista | `scripts/ci/ledger-drift.mjs` |
| baseline sem campo  | `scripts/ci/lint-ratchet.mjs` |
| entrada do relatorio sem warningCount numerico | `scripts/ci/lint-ratchet.mjs` |
| relatorio do eslint nao e uma lista | `scripts/ci/lint-ratchet.mjs` |
| campo repetido no bloco # docs: ${m[1]} | `scripts/ci/render-workflow-docs.mjs` |
| linha nao reconhecida no bloco # docs:  | `scripts/ci/render-workflow-docs.mjs` |
| relation  | `scripts/ci/scripts-operacionais.unit.mjs` |
| passo  | `scripts/ci/inventario-types/identidade.unit.mjs` |
| passo sem  | `scripts/ci/inventario-types/identidade.unit.mjs` |
| --entrada exige o caminho do arquivo com a resposta do banco.sql | `scripts/inventario/gerar-banco.mjs` |
| Management API ${caminho} respondeu HTTP ${res.status} | `scripts/inventario/gerar-banco.mjs` |
| a resposta nao parece ser do banco deste projeto: ${comuns} tabelas em comum com o manifesto  | `scripts/inventario/gerar-banco.mjs` |
| a resposta nao parece ser do banco deste projeto: ledger com ${registros} registros e maior versao ${max};  | `scripts/inventario/gerar-banco.mjs` |
| a resposta nao traz resumo.ledger_versao_max/ledger_registros; rode o banco.sql atual. | `scripts/inventario/gerar-banco.mjs` |
| a saida tem algo com cara de credencial; nada foi gravado. Revise banco.sql. | `scripts/inventario/gerar-banco.mjs` |
| entrada sem as chaves: ${faltando.join( | `scripts/inventario/gerar-banco.mjs` |
| entrada sem tabelas | `scripts/inventario/gerar-banco.mjs` |
| format_version ${dado.format_version} desconhecido (esperado 1) | `scripts/inventario/gerar-banco.mjs` |
| o banco consultado ${registros === null ?  | `scripts/inventario/gerar-banco.mjs` |
| sem --entrada e sem SUPABASE_ACCESS_TOKEN: nada para ler (veja o cabecalho do script). | `scripts/inventario/gerar-banco.mjs` |
| sem ref do projeto: defina SUPABASE_PROJECT_REF (ou VITE_SUPABASE_PROJECT_ID / VITE_SUPABASE_URL). | `scripts/inventario/gerar-banco.mjs` |
| sem supabase/migrations/ para conferir o ledger: nao da para garantir a origem da resposta. | `scripts/inventario/gerar-banco.mjs` |
| ripgrep (rg) falhou com exit ${status}; o inventário não foi gerado. | `scripts/inventario/gerar-repo.mjs` |
| ripgrep (rg) não encontrado; o inventário não pode ser gerado com segurança. | `scripts/inventario/gerar-repo.mjs` |
| ${arquivo}: <Route> sem fim (chaves desbalanceadas?) em  | `scripts/inventario/gerar-rotas.mjs` |
| ${arquivo}: nao achei o bloco <Routes>...</Routes> | `scripts/inventario/gerar-rotas.mjs` |
| SQL com mais de um comando ( | `scripts/lib/psql-leitura.mjs` |
| SQL vazio | `scripts/lib/psql-leitura.mjs` |
| SUPABASE_DB_URL aponta para outro projeto que não o oficial — nada foi executado | `scripts/lib/psql-leitura.mjs` |
| SUPABASE_DB_URL ausente | `scripts/lib/psql-leitura.mjs` |
| SUPABASE_DB_URL não identifica um projeto Supabase Cloud (esperado db.<ref>.supabase.co ou  | `scripts/lib/psql-leitura.mjs` |
| Somente comando de leitura (SELECT/WITH/EXPLAIN/SHOW/VALUES/TABLE) é aceito | `scripts/lib/psql-leitura.mjs` |
| psql não concluiu: ${motivo} | `scripts/lib/psql-leitura.mjs` |
| psql não devolveu nenhuma linha (esperado um documento JSON) | `scripts/lib/psql-leitura.mjs` |
| psql saiu com código ${resultado.status ?? resultado.signal}: ${detalhe \|\|  | `scripts/lib/psql-leitura.mjs` |
| saída do psql não é JSON válido (${bruto.length} bytes) | `scripts/lib/psql-leitura.mjs` |
| caminho de  | `scripts/lib/seguranca-processo.mjs` |
| comando nao encontrado no PATH:  | `scripts/lib/seguranca-processo.mjs` |
| links simbolicos em ciclo ou em cadeia longa demais:  | `scripts/lib/seguranca-processo.mjs` |
| nome de comando invalido para busca no PATH:  | `scripts/lib/seguranca-processo.mjs` |
| failed | `scripts/maintenance/lib.mjs` |
| missing_dependencies | `scripts/maintenance/lib.mjs` |
| skipped_busy | `scripts/maintenance/lib.mjs` |
| formatter fixture failed | `scripts/maintenance/maintenance.unit.mjs` |
| blocked_network_sandbox | `scripts/maintenance/run.mjs` |
| pending_patch | `scripts/maintenance/run.mjs` |
| falha ao consultar ${tabela} em ${baseUrl}: ${resp.status} ${resp.statusText} - ${await resp.text()} | `scripts/migracao/reconcilia-produtos-pim.mjs` |
| variaveis de ambiente ausentes: ${faltando.join( | `scripts/migracao/reconcilia-produtos-pim.mjs` |
| O teste offline não permite consultas ao banco | `scripts/supabase_snapshot/test_snapshot.py` |
| banco indisponível na fixture | `scripts/supabase_snapshot/test_snapshot.py` |
| catálogo indisponível na fixture | `scripts/supabase_snapshot/test_snapshot.py` |
| permission denied for schema auth | `scripts/supabase_snapshot/test_snapshot.py` |
| relation  | `scripts/supabase_snapshot/test_snapshot.py` |
| statement timeout simulado | `scripts/supabase_snapshot/test_snapshot.py` |
| view removida depois da consulta ao catálogo | `scripts/supabase_snapshot/test_snapshot.py` |
| view sem permissão na fixture | `scripts/supabase_snapshot/test_snapshot.py` |
| nenhum objeto reconhecido em ${arquivo}; formato inesperado | `scripts/types-sync/check-remocoes-destrutivas.mjs` |
| Parametros de conexao PostgreSQL invalidos ou nao suportados (detalhes omitidos) | `scripts/types-sync/identidade-banco.mjs` |
| tsc nao concluiu a medicao  | `scripts/types-sync/typecheck-ratchet.mjs` |
| useAccessibility must be used within AccessibilityProvider | `src/components/accessibility/AdvancedAccessibility.tsx` |
| HTTP ${res.status} | `src/components/admin/DateFnsUsagePanel.tsx` |
| HTTP ${res.status} | `src/components/admin/DependencyHealthBadge.tsx` |
| ; import { CheckCircle2, AlertTriangle, PackageCheck, FileLock2, RefreshCw } from  | `src/components/admin/InstallReportPanel.tsx` |
| Drift de instalação detectado | `src/components/admin/InstallReportPanel.tsx` |
| Falha ao atualizar relatório | `src/components/admin/InstallReportPanel.tsx` |
| HTTP ${res.status} | `src/components/admin/InstallReportPanel.tsx` |
| , { _alert_id: id });      if (error) {       toast.error( | `src/components/admin/telemetry/SystemAlertsView.tsx` |
| ; import { Badge } from  | `src/components/auditoria/AuditIntegrityPanel.tsx` |
| A verificação não devolveu resultado. | `src/components/auditoria/AuditIntegrityPanel.tsx` |
| ; import { ShieldCheck, ShieldAlert, RefreshCw, Lock, Search } from  | `src/components/auditoria/RlsCompliancePanel.tsx` |
| ; import { Badge } from  | `src/components/auditoria/SecurityDefinerPanel.tsx` |
| Falha ao gerar sugestao de fornecedores:  | `src/components/compras/AISupplierSuggestion.tsx` |
| Resposta invalida da edge de sugestao | `src/components/compras/AISupplierSuggestion.tsx` |
| Erro ao desfazer a operacao | `src/components/compras/BulkOperationsPreview.tsx` |
| Erro ao executar ação em massa | `src/components/compras/BulkOperationsPreview.tsx` |
| Falha ao desfazer parte da operacao | `src/components/compras/BulkOperationsPreview.tsx` |
| ; import { cn, formatCurrency } from  | `src/components/compras/BulkPlanningConsole.tsx` |
| Documento excluído da lista, mas o arquivo continua no armazenamento (só quem enviou ou um admin remove o arquivo). | `src/components/compras/ContractDetailsModal.tsx` |
| Erro ao abrir o documento | `src/components/compras/ContractDetailsModal.tsx` |
| Erro ao enviar documento | `src/components/compras/ContractDetailsModal.tsx` |
| Erro ao excluir documento | `src/components/compras/ContractDetailsModal.tsx` |
| Erro ao gerar PDF do contrato | `src/components/compras/ContractDetailsModal.tsx` |
| O navegador bloqueou a janela do PDF. Libere o pop-up para este site e gere de novo. | `src/components/compras/ContractDetailsModal.tsx` |
| Organização não identificada. Faça login novamente. | `src/components/compras/ContractDetailsModal.tsx` |
| Sem permissão para anexar documentos deste contrato. | `src/components/compras/ContractDetailsModal.tsx` |
| Sem permissão para excluir este documento. | `src/components/compras/ContractDetailsModal.tsx` |
| Somente administração, coordenação e financeiro anexam documentos do contrato. | `src/components/compras/ContractDetailsModal.tsx` |
| Preencha todos os campos obrigatórios | `src/components/compras/ContractModal.tsx` |
| Informe o prazo de entrega em dias inteiros maior que zero. | `src/components/compras/CotacaoManualModal.tsx` |
| Informe um valor unitario maior que zero. | `src/components/compras/CotacaoManualModal.tsx` |
| Informe uma quantidade inteira maior que zero. | `src/components/compras/CotacaoManualModal.tsx` |
| O fornecedor selecionado nao esta na lista de ativos. | `src/components/compras/CotacaoManualModal.tsx` |
| Quantidade cotada (${quantidadeDisponivel}) acima da pedida (${pedida}): justifique em Observações. | `src/components/compras/CotacaoManualModal.tsx` |
| Selecione um fornecedor cadastrado. Fornecedor novo precisa ser cadastrado em Fornecedores antes da cotacao. | `src/components/compras/CotacaoManualModal.tsx` |
| ; import { Button } from  | `src/components/compras/CriticalAlertsBar.tsx` |
| Erro na previsão | `src/components/compras/DemandPredictionPanel.tsx` |
| Sem dados suficientes | `src/components/compras/DemandPredictionPanel.tsx` |
| ; import { Badge } from  | `src/components/compras/DigitalSignature.tsx` |
| Assinatura necessária | `src/components/compras/DigitalSignature.tsx` |
| Campos obrigatórios | `src/components/compras/DigitalSignature.tsx` |
| Comprovante nao encontrado | `src/components/compras/DigitalSignature.tsx` |
| Erro ao cancelar solicitação | `src/components/compras/DigitalSignature.tsx` |
| Erro ao reenviar solicitação | `src/components/compras/DigitalSignature.tsx` |
| Erro ao registrar assinatura | `src/components/compras/DigitalSignature.tsx` |
| Erro ao registrar solicitação | `src/components/compras/DigitalSignature.tsx` |
| Organização não identificada | `src/components/compras/DigitalSignature.tsx` |
| Sessão expirada | `src/components/compras/DigitalSignature.tsx` |
| Solicitação não está mais pendente | `src/components/compras/DigitalSignature.tsx` |
| Solicitação não pode ser reenviada | `src/components/compras/DigitalSignature.tsx` |
| A data final precisa ser depois da data inicial | `src/components/compras/DynamicApprovalMatrix.tsx` |
| Dê um nome à regra e escolha o aprovador de cada etapa | `src/components/compras/DynamicApprovalMatrix.tsx` |
| Nao foi possivel reprocessar as solicitacoes sem aprovador | `src/components/compras/DynamicApprovalMatrix.tsx` |
| Preencha todos os campos obrigatórios | `src/components/compras/DynamicApprovalMatrix.tsx` |
| Este fornecedor já tem documento para este requisito. Dê o parecer no que existe ou peça a substituição. | `src/components/compras/EnviarDocumentoQualificacao.tsx` |
|              data-testid= | `src/components/compras/ExecutiveDashboard.tsx` |
|  className= | `src/components/compras/FornecedorModal.tsx` |
| A entrega é registrada na tela de Recebimento, com a conferência da mercadoria. | `src/components/compras/KanbanBoard.tsx` |
| ; import { Badge } from  | `src/components/compras/KpiSeriesPanel.tsx` |
| A interpretação do texto não retornou campos preenchíveis | `src/components/compras/NovaSolicitacaoModal.tsx` |
| Erro ao criar solicitação:  | `src/components/compras/NovaSolicitacaoModal.tsx` |
| Informe um valor maior que zero. | `src/components/compras/NovaSolicitacaoModal.tsx` |
| Não foi possível interpretar o texto da solicitação. | `src/components/compras/NovaSolicitacaoModal.tsx` |
| Você precisa estar logado em uma organização | `src/components/compras/NovaSolicitacaoModal.tsx` |
| Erro ao criar regra | `src/components/compras/PenaltyEscalationConfigPanel.tsx` |
|            data-testid= | `src/components/compras/PendingApprovalsList.tsx` |
|  className= | `src/components/compras/PendingApprovalsList.tsx` |
| Nao foi possivel reprocessar as solicitacoes sem aprovador | `src/components/compras/PendingApprovalsList.tsx` |
| Nenhuma regra de alcada aplicavel: cadastre a regra em Solicitacoes > Matriz de Aprovacao | `src/components/compras/PendingApprovalsList.tsx` |
| ; import { Badge } from  | `src/components/compras/PrazoAceiteFornecedorPanel.tsx` |
| Erro na comparação | `src/components/compras/PriceComparator.tsx` |
| Produto necessário | `src/components/compras/PriceComparator.tsx` |
| Quantidade inválida | `src/components/compras/PriceComparator.tsx` |
| ; import { cn, formatCurrency } from  | `src/components/compras/SavingsGoalPanel.tsx` |
| Empresa não identificada — recarregue a página | `src/components/compras/SavingsGoalPanel.tsx` |
| Informe uma meta mensal maior que zero | `src/components/compras/SavingsGoalPanel.tsx` |
| Não foi possível salvar a meta: ${err.message} | `src/components/compras/SavingsGoalPanel.tsx` |
| Não foi possível abrir o anexo. | `src/components/compras/SolicitacaoAnexos.tsx` |
| Sem base para análise | `src/components/compras/SourcingHistoryConsole.tsx` |
| Sem base para varredura | `src/components/compras/SourcingHistoryConsole.tsx` |
| Erro ao alterar a bonificação | `src/components/compras/SupplierBonificationsPanel.tsx` |
| Erro ao registrar bonificação | `src/components/compras/SupplierBonificationsPanel.tsx` |
| Usuário não autenticado | `src/components/compras/SupplierBonificationsPanel.tsx` |
| >                     <CardContent className= | `src/components/compras/SupplierRiskAnalysis.tsx` |
| Erro na análise | `src/components/compras/SupplierRiskAnalysis.tsx` |
| Fornecedor não encontrado | `src/components/compras/SupplierRiskAnalysis.tsx` |
| Selecione um fornecedor | `src/components/compras/SupplierRiskAnalysis.tsx` |
| Item sem solicitacao vinculada: abra o detalhe para notificar. | `src/components/compras/UrgentItemsList.tsx` |
|  className= | `src/components/compras/contract/ContractOrdersTab.tsx` |
| Contrato sem empresa | `src/components/compras/contract/ContractOrdersTab.tsx` |
| Erro ao desvincular o pedido | `src/components/compras/contract/ContractOrdersTab.tsx` |
| Erro ao vincular o pedido | `src/components/compras/contract/ContractOrdersTab.tsx` |
| Este pedido já está vinculado ao contrato. | `src/components/compras/contract/ContractOrdersTab.tsx` |
| Sem permissão para desvincular este pedido. | `src/components/compras/contract/ContractOrdersTab.tsx` |
| Sem permissão para vincular pedidos a este contrato. | `src/components/compras/contract/ContractOrdersTab.tsx` |
| Organização não identificada. Faça login novamente. | `src/components/compras/contract/ContractPenaltiesTab.tsx` |
| Multa não encontrada ou sem permissão para excluir. | `src/components/compras/contract/contractPenaltyActions.ts` |
| Multa não encontrada, já processada ou sem permissão para alterar. | `src/components/compras/contract/contractPenaltyActions.ts` |
| Esta solicitação tem fluxo de aprovação aberto: decida pelas etapas em Aprovações. | `src/components/compras/dashboard/UrgencyDetailsSheet.tsx` |
| Sem permissão para alterar esta solicitação. | `src/components/compras/dashboard/UrgencyDetailsSheet.tsx` |
| Solicitação não identificada. | `src/components/compras/dashboard/UrgencyDetailsSheet.tsx` |
| Status atualizado, mas a trilha de auditoria não foi gravada. | `src/components/compras/dashboard/UrgencyDetailsSheet.tsx` |
|  className= | `src/components/compras/executive/KraljicMatrix.tsx` |
|  className= | `src/components/compras/solicitacao/SolicitacaoFormSteps.tsx` |
|  className= | `src/components/fornecedores/CategoriasDialog.tsx` |
| Erro ao enviar notificação de teste. | `src/components/notifications/NotificationSettingsPanel.tsx` |
| Erro ao verificar alertas. | `src/components/notifications/NotificationSettingsPanel.tsx` |
| Permissão para notificações foi negada. | `src/components/notifications/NotificationSettingsPanel.tsx` |
| Permita as notificações primeiro. | `src/components/notifications/NotificationSettingsPanel.tsx` |
|        data-testid= | `src/components/pagamentos/AvisoConferenciaDocumentos.tsx` |
| Credito nao encontrado: recarregue a lista. | `src/components/pagamentos/PagamentoDetailModal.tsx` |
| Crédito não aplicado | `src/components/pagamentos/PagamentoDetailModal.tsx` |
| Nada foi gravado no crédito: registro inexistente, sem permissão ou saldo alterado em outra aba. | `src/components/pagamentos/PagamentoDetailModal.tsx` |
| Pagamento nao encontrado: recarregue a lista. | `src/components/pagamentos/PagamentoDetailModal.tsx` |
|  className= | `src/components/pedidos/LiberarColetaDialog.tsx` |
|  className= | `src/components/pedidos/SolicitarPagamentoDialog.tsx` |
| Sem Conexão | `src/components/pwa/PWAInstallPrompt.tsx` |
| Erro ao liberar conta:  | `src/components/security/AccountLockoutsPanel.tsx` |
| Erro ao encerrar as outras sessões | `src/components/security/ActiveSessionsPanel.tsx` |
| Erro ao encerrar sessão | `src/components/security/ActiveSessionsPanel.tsx` |
| Erro ao bloquear país | `src/components/security/BlockedCountriesPanel.tsx` |
| Erro ao desbloquear | `src/components/security/BlockedCountriesPanel.tsx` |
| País já está bloqueado | `src/components/security/BlockedCountriesPanel.tsx` |
| Erro ao bloquear IP | `src/components/security/BlockedIPsPanel.tsx` |
| Erro ao desbloquear IP | `src/components/security/BlockedIPsPanel.tsx` |
| IP inválido | `src/components/security/BlockedIPsPanel.tsx` |
| Preencha todos os campos | `src/components/security/BlockedIPsPanel.tsx` |
| ; import { toast } from  | `src/components/security/GeoWhitelistPanel.tsx` |
| Erro ao adicionar país | `src/components/security/GeoWhitelistPanel.tsx` |
| Erro ao alterar configuração | `src/components/security/GeoWhitelistPanel.tsx` |
| Erro ao alterar status | `src/components/security/GeoWhitelistPanel.tsx` |
| Erro ao remover país | `src/components/security/GeoWhitelistPanel.tsx` |
| País já está na whitelist | `src/components/security/GeoWhitelistPanel.tsx` |
| Selecione um país | `src/components/security/GeoWhitelistPanel.tsx` |
| Erro ao adicionar IP | `src/components/security/IPWhitelistPanel.tsx` |
| Erro ao remover IP | `src/components/security/IPWhitelistPanel.tsx` |
| IP inválido | `src/components/security/IPWhitelistPanel.tsx` |
| Informe o endereço IP | `src/components/security/IPWhitelistPanel.tsx` |
| ; import { toast } from  | `src/components/security/MFASettings.tsx` |
| Código inválido. Tente novamente. | `src/components/security/MFASettings.tsx` |
| Erro ao iniciar configuração MFA | `src/components/security/MFASettings.tsx` |
| Erro ao criar solicitação | `src/components/security/PasswordResetRequestsPanel.tsx` |
| Erro ao processar solicitação | `src/components/security/PasswordResetRequestsPanel.tsx` |
| Erro ao salvar permissões | `src/components/security/PermissionMatrix.tsx` |
| >         <CardContent className= | `src/components/security/RateLimitDashboard.tsx` |
| ; import { Badge } from  | `src/components/security/SecretRotationPanel.tsx` |
|  className={cn(alertVariants({ variant }), className)} {...props} /> )); Alert.displayName =  | `src/components/ui/alert.tsx` |
| useChart must be used within a <ChartContainer /> | `src/components/ui/chart.tsx` |
|                initial={{ opacity: 0, y: -10, height: 0 }}               animate={{ opacity: 1, y: 0, height:  | `src/components/ui/floating-input.tsx` |
|        aria-live= | `src/components/ui/undo-toast.tsx` |
| Acesso restrito. Você não tem permissão para acessar esta área. | `src/features/auth/components/ProtectedRoute.tsx` |
| Sua sessao expirou. Entre novamente para continuar. | `src/features/auth/hooks/useAuth.tsx` |
| Sua sessao foi encerrada em outra aba. | `src/features/auth/hooks/useAuth.tsx` |
| useAuth must be used within an AuthProvider | `src/features/auth/hooks/useAuthContext.ts` |
| Cotação expirada: renove a validade com o fornecedor antes de selecionar. | `src/features/cotacoes/hooks/useCotacoes.ts` |
| Erro ao adicionar cotação:  | `src/features/cotacoes/hooks/useCotacoes.ts` |
| Erro ao atualizar:  | `src/features/cotacoes/hooks/useCotacoes.ts` |
| Erro ao marcar em análise:  | `src/features/cotacoes/hooks/useCotacoes.ts` |
| Erro ao reabrir:  | `src/features/cotacoes/hooks/useCotacoes.ts` |
| Erro ao recusar:  | `src/features/cotacoes/hooks/useCotacoes.ts` |
| Informe o motivo da recusa: ele fica no histórico da compra. | `src/features/cotacoes/hooks/useCotacoes.ts` |
| Nada foi excluído: cotação inexistente ou sem permissão. | `src/features/cotacoes/hooks/useCotacoes.ts` |
| Nada foi gravado: cotação inexistente ou sem permissão. | `src/features/cotacoes/hooks/useCotacoes.ts` |
| Você precisa estar logado em uma organização | `src/features/cotacoes/hooks/useCotacoes.ts` |
| Cotação comercial indisponível: a atualização do banco (RB-040) ainda não foi aplicada. | `src/features/cotacoes/hooks/useCotacoesComerciais.ts` |
| Erro ao excluir:  | `src/features/cotacoes/hooks/useCotacoesComerciais.ts` |
| Erro ao salvar cotação:  | `src/features/cotacoes/hooks/useCotacoesComerciais.ts` |
| Nada foi excluído: cotação inexistente ou sem permissão. | `src/features/cotacoes/hooks/useCotacoesComerciais.ts` |
| Você precisa estar logado em uma organização | `src/features/cotacoes/hooks/useCotacoesComerciais.ts` |
| Atalho em uso | `src/features/layout/components/ClearFiltersShortcutEditor.tsx` |
| Combinação inválida | `src/features/layout/components/ClearFiltersShortcutEditor.tsx` |
| Link desta notificação bloqueado por segurança. | `src/features/layout/components/RealNotificationCenter.tsx` |
|  className= | `src/features/layout/components/SLASettingsPanel.tsx` |
| Não foi possível restaurar os limites de alerta da empresa | `src/features/layout/components/SLASettingsPanel.tsx` |
| Não foi possível salvar os limites de alerta da empresa | `src/features/layout/components/SLASettingsPanel.tsx` |
| O intervalo de verificação deve ser pelo menos 1 minuto | `src/features/layout/components/SLASettingsPanel.tsx` |
| O threshold de SLA do fornecedor deve estar entre 50% e 100% | `src/features/layout/components/SLASettingsPanel.tsx` |
| O threshold de atenção deve ser de no máximo 30 dias | `src/features/layout/components/SLASettingsPanel.tsx` |
| O threshold de atenção deve ser maior que o crítico | `src/features/layout/components/SLASettingsPanel.tsx` |
| Os thresholds devem ser pelo menos 1 dia | `src/features/layout/components/SLASettingsPanel.tsx` |
| ${arquivados} de ${ids.length} pedido(s) arquivado(s). Os demais tem checklist de recebimento, ja estavam arquivados ou fora do seu alcance. | `src/features/pedidos/hooks/usePedidos.ts` |
| ${atualizados} de ${ids.length} pedido(s) atualizado(s). Os demais não foram alterados: sem permissão. | `src/features/pedidos/hooks/usePedidos.ts` |
| ${idsPermitidos.length} de ${ids.length} pedido(s) seguem para ${newStatus}; os demais nao aceitam essa transicao. | `src/features/pedidos/hooks/usePedidos.ts` |
| Erro ao arquivar:  | `src/features/pedidos/hooks/usePedidos.ts` |
| Erro ao atualizar pedidos:  | `src/features/pedidos/hooks/usePedidos.ts` |
| Erro ao atualizar:  | `src/features/pedidos/hooks/usePedidos.ts` |
| Erro ao criar pedido:  | `src/features/pedidos/hooks/usePedidos.ts` |
| Informe o motivo do cancelamento. | `src/features/pedidos/hooks/usePedidos.ts` |
| Nao foi possivel conferir o checklist de recebimento. Nenhum pedido foi arquivado. | `src/features/pedidos/hooks/usePedidos.ts` |
| Nenhum pedido arquivado: todos tem checklist de recebimento em andamento. | `src/features/pedidos/hooks/usePedidos.ts` |
| Nenhum pedido foi arquivado: sem permissao para alterar estes pedidos. | `src/features/pedidos/hooks/usePedidos.ts` |
| Nenhum pedido foi atualizado: você não tem permissão para alterar estes pedidos. | `src/features/pedidos/hooks/usePedidos.ts` |
| Pedido ${data.numero} foi gravado, mas os ${itensToInsert.length} item(ns) NAO foram: ${itensError.message}.  | `src/features/pedidos/hooks/usePedidos.ts` |
| Pedido não encontrado | `src/features/pedidos/hooks/usePedidos.ts` |
| Pedido não foi atualizado: você não tem permissão para alterar este pedido. | `src/features/pedidos/hooks/usePedidos.ts` |
| Só é possível gerar ordem de compra de uma solicitação aprovada | `src/features/pedidos/hooks/usePedidos.ts` |
| Transicao invalida para ${newStatus}: nenhum dos pedidos selecionados pode mudar para este status. | `src/features/pedidos/hooks/usePedidos.ts` |
| Transição inválida: ${pedido.status} → ${newStatus} | `src/features/pedidos/hooks/usePedidos.ts` |
| Você precisa estar logado em uma organização | `src/features/pedidos/hooks/usePedidos.ts` |
| ${arquivadas} de ${ids.length} solicitacao(oes) arquivada(s). As demais ja estavam arquivadas ou fora do seu alcance. | `src/features/solicitacoes/hooks/useSolicitacoes.ts` |
| ${ids.length - data.length} de ${ids.length} solicitação(ões) não atualizada(s): ${motivos.join( | `src/features/solicitacoes/hooks/useSolicitacoes.ts` |
| … +629 linhas — lista completa em `context.json` | |

## J. Controle de acesso no código (checagens de perfil/permissão)

| Valor comparado | Arquivo |
|---|---|
| `coordinator` | `src/components/compras/ContractDetailsModal.tsx` |
| `coordinator` | `src/components/compras/SavingsGoalPanel.tsx` |
| `coordinator` | `src/components/compras/SupplierBonificationsPanel.tsx` |
| `granted` | `src/components/notifications/NotificationSettingsPanel.tsx` |
| `coordinator` | `src/components/pedidos/ComprovantesPagamentoPedido.tsx` |
| `coordinator` | `src/components/pedidos/LiberarColetaDialog.tsx` |
| `coordinator` | `src/components/pedidos/OcorrenciasFornecedorPedido.tsx` |
| `coordinator` | `src/components/pedidos/SolicitarPagamentoDialog.tsx` |
| `admin` | `src/components/security/PermissionMatrix.tsx` |
| `supplier` | `src/features/auth/components/ProtectedRoute.tsx` |
| `admin` | `src/features/auth/hooks/useAuth.tsx` |
| `supplier` | `src/features/auth/hooks/useAuth.tsx` |
| `admin` | `src/features/layout/components/CommandPalette.tsx` |
| `user` | `src/features/layout/components/GuidedBuyingAssistant.tsx` |
| `denied` | `src/features/layout/components/RealNotificationCenter.tsx` |
| `granted` | `src/features/layout/components/RealNotificationCenter.tsx` |
| `denied` | `src/hooks/useApprovalNotifications.ts` |
| `granted` | `src/hooks/useApprovalNotifications.ts` |
| `coordinator` | `src/hooks/useCategoryStrategies.ts` |
| `granted` | `src/hooks/useRealPushNotifications.ts` |
| `coordinator` | `src/hooks/useSlaConfig.ts` |
| `coordinator` | `src/hooks/useSourcingPipeline.ts` |
| `coordinator` | `src/pages/catalogo-xbz/CatalogoXbz.tsx` |
| `coordinator` | `src/pages/cotacao/Cotacao.tsx` |
| `finance` | `src/pages/documentos/DocumentosFiscais.tsx` |
| `coordinator` | `src/pages/pagamentos/Pagamentos.tsx` |
| `coordinator` | `src/pages/pedidos/PedidoDetailsDialog.tsx` |
| `supplier` | `src/pages/portal/PortalEntrar.tsx` |
| `supplier` | `src/pages/portal/PortalShell.tsx` |
| `coordinator` | `src/pages/qualificacao/QualificacaoFornecedores.tsx` |
| `coordinator` | `src/pages/sourcing/AcessoPortalCard.tsx` |
| `authenticated` | `supabase/functions/_shared/sessao_interna.ts` |
| `admin` | `supabase/functions/admin-usuarios/index.ts` |
| `user` | `supabase/functions/guided-buying-ai/index.ts` |
| `supplier` | `supabase/functions/portal-fornecedor-convite/acoes.ts` |
| `supplier` | `supabase/functions/portal-fornecedor-convite/acoes_test.ts` |
| `admin` | `supabase/migrations/20261128150000_neg10_sod_e_policy_approval_steps.sql` |
| `coordinator` | `supabase/migrations/20261128150000_neg10_sod_e_policy_approval_steps.sql` |
| `admin` | `supabase/migrations/20261128160000_lockout_servidor_guarda.sql` |
| `admin` | `supabase/migrations/20261207010000_supply_pede_pagamento_ao_finance.sql` |
| `buyer` | `supabase/migrations/20261207010000_supply_pede_pagamento_ao_finance.sql` |
| `coordinator` | `supabase/migrations/20261207010000_supply_pede_pagamento_ao_finance.sql` |
| `admin` | `supabase/migrations/20261210200000_pagamento_efetuado_comprovante_fornecedor.sql` |
| `buyer` | `supabase/migrations/20261210200000_pagamento_efetuado_comprovante_fornecedor.sql` |
| `coordinator` | `supabase/migrations/20261210200000_pagamento_efetuado_comprovante_fornecedor.sql` |
| `admin` | `supabase/migrations/20261215103000_ocorrencia_aberta_retem_saldo_do_fornecedor.sql` |
| `buyer` | `supabase/migrations/20261215103000_ocorrencia_aberta_retem_saldo_do_fornecedor.sql` |
| `coordinator` | `supabase/migrations/20261215103000_ocorrencia_aberta_retem_saldo_do_fornecedor.sql` |
| `finance` | `supabase/migrations/20261215103000_ocorrencia_aberta_retem_saldo_do_fornecedor.sql` |
| `admin` | `supabase/migrations/20261220090000_fila_eventos_visivel_para_admin.sql` |
| `admin` | `supabase/migrations/20261221224500_compra_coleta_autorizada.sql` |
| `buyer` | `supabase/migrations/20261221224500_compra_coleta_autorizada.sql` |
| `coordinator` | `supabase/migrations/20261221224500_compra_coleta_autorizada.sql` |
| `admin` | `supabase/migrations/20261228130000_trava_coleta_externa.sql` |
| `buyer` | `supabase/migrations/20261228130000_trava_coleta_externa.sql` |
| `coordinator` | `supabase/migrations/20261228130000_trava_coleta_externa.sql` |
| `admin` | `supabase/migrations/20261231160000_rb020_homologacao_checklist.sql` |
| `coordinator` | `supabase/migrations/20261231160000_rb020_homologacao_checklist.sql` |
| `admin` | `supabase/migrations/20261231190000_coleta_aceita_retorno_text_do_publicar.sql` |
| `buyer` | `supabase/migrations/20261231190000_coleta_aceita_retorno_text_do_publicar.sql` |
| `coordinator` | `supabase/migrations/20261231190000_coleta_aceita_retorno_text_do_publicar.sql` |
| `admin` | `supabase/migrations/20270111170000_saldo_so_com_mercadoria_aprovada.sql` |
| `buyer` | `supabase/migrations/20270111170000_saldo_so_com_mercadoria_aprovada.sql` |
| `coordinator` | `supabase/migrations/20270111170000_saldo_so_com_mercadoria_aprovada.sql` |
| `finance` | `supabase/migrations/20270111170000_saldo_so_com_mercadoria_aprovada.sql` |
| `admin` | `supabase/migrations/20270111180000_compra_encerrada_e_quantidade.sql` |
| `buyer` | `supabase/migrations/20270111180000_compra_encerrada_e_quantidade.sql` |
| `coordinator` | `supabase/migrations/20270111180000_compra_encerrada_e_quantidade.sql` |
| `admin` | `supabase/migrations/20270111190000_ocorrencia_resolvida.sql` |
| `buyer` | `supabase/migrations/20270111190000_ocorrencia_resolvida.sql` |
| `coordinator` | `supabase/migrations/20270111190000_ocorrencia_resolvida.sql` |
| `finance` | `supabase/migrations/20270111190000_ocorrencia_resolvida.sql` |
| `admin` | `supabase/migrations/20270112090000_cotacao_de_item_fora_do_catalogo.sql` |
| `buyer` | `supabase/migrations/20270112090000_cotacao_de_item_fora_do_catalogo.sql` |
| `coordinator` | `supabase/migrations/20270112090000_cotacao_de_item_fora_do_catalogo.sql` |
| `admin` | `supabase/rollbacks/20261228130000_revert_trava_coleta_externa.sql` |
| `buyer` | `supabase/rollbacks/20261228130000_revert_trava_coleta_externa.sql` |
| `coordinator` | `supabase/rollbacks/20261228130000_revert_trava_coleta_externa.sql` |
| `admin` | `supabase/rollbacks/20270111170000_revert_saldo_so_com_mercadoria_aprovada.sql` |
| `buyer` | `supabase/rollbacks/20270111170000_revert_saldo_so_com_mercadoria_aprovada.sql` |
| `coordinator` | `supabase/rollbacks/20270111170000_revert_saldo_so_com_mercadoria_aprovada.sql` |
| `finance` | `supabase/rollbacks/20270111170000_revert_saldo_so_com_mercadoria_aprovada.sql` |
| `admin` | `supabase/rollbacks/20270111190000_revert_ocorrencia_resolvida.sql` |
| `buyer` | `supabase/rollbacks/20270111190000_revert_ocorrencia_resolvida.sql` |
| `coordinator` | `supabase/rollbacks/20270111190000_revert_ocorrencia_resolvida.sql` |
| `finance` | `supabase/rollbacks/20270111190000_revert_ocorrencia_resolvida.sql` |

## K. Testes como especificação (7195 testes em 658 arquivos — nomes completos em `context.json`)

| Arquivo | Testes | Exemplos do que o sistema DEVE fazer |
|---|---|---|
| `supabase/functions/_shared/promo-tarefas/contrato.test.ts` | 75 | o registro tem os 98 contratos da espinha e dos acrescimos · cada contrato diz quem e o dono e para quem vai · tipo ou versao sem contrato registrado levanta erro (nunca passa calado) · pedido.criado com todos os ids e aprovado … |
| `src/pages/recebimento/__tests__/recebimentoHelpers.test.ts` | 69 | OFFLINE_STORAGE_KEY · is a non-empty string · equals  · uses kebab-case (no spaces, no underscores) … |
| `src/components/accessibility/__tests__/accessibilityHelpers.test.ts` | 66 | defaultSettings · has fontSize of 100 · has lineSpacing of 1.5 · has letterSpacing of 0 … |
| `src/pages/gerar-ordem/__tests__/gerarOrdemHelpers.test.ts` | 65 | getTipoLabel · maps %s → %s · returns the raw value for unknown tipo · buildWhatsAppMessage … |
| `src/pages/solicitacoes/__tests__/solicitacoesHelpers.test.ts` | 62 | mapDbStatusToLegacy · maps %s → %s · mapLegacyStatusToDb · maps %s → %s … |
| `src/tests/spot/spotApi.test.ts` | 62 | parseSpotDecimal · converte vírgula decimal (HandlingCosts  · aceita número e string com espaços · devolve null para vazio ou inválido … |
| `src/features/layout/components/search/__tests__/searchConfig.test.ts` | 61 | fuseOptions · isCaseSensitive is false · includeScore and includeMatches are true · threshold is 0.4 … |
| `src/lib/__tests__/dbMapping.test.ts` | 59 | dbMapping · nullToUndefined · converts null to undefined · passes through undefined … |
| `src/stores/__tests__/undoStore.test.ts` | 58 | undoStore · initial state · starts with empty stacks · has maxActions = 10 … |
| `supabase/functions/receive-os-sync/mapping.test.ts` | 58 | tipo material e status pendente: unicos valores aceitos pelo schema vivo · external_ref = os_id: chave de idempotencia da origem · numero e tenant vem do chamador, nao do payload · titulo cita a OS e o produto … |
| `src/lib/__tests__/clearFiltersShortcut.test.ts` | 55 | DEFAULT_CLEAR_FILTERS_SHORTCUT · uses key  · requires ctrl · requires shift … |
| `src/stores/__tests__/kpiTargetsStore.test.ts` | 53 | kpiTargetsStore · initial state · has 8 default targets · all default targets are enabled … |
| `src/hooks/__tests__/hookConstants.test.ts` | 52 | solicitacoesStatusOptions · has 7 status options · covers all expected status values · every option has value, label, color … |
| `src/pages/acompanhamento/__tests__/AcompanhamentoHelpers.test.ts` | 49 | getStatusLabel · maps %s → %s · returns the raw status for unknown values · returns empty string for empty input … |
| `src/stores/__tests__/buyerAlertsStore.test.ts` | 49 | buyerAlertsStore · initial state · starts with empty targets · starts with empty alerts … |
| `src/lib/__tests__/exportData.test.ts` | 46 | formatCurrency · formats a positive number with R$ · formats zero · returns empty string for NaN … |
| `src/features/aprovacoes/__tests__/alcadaSolicitacao.test.ts` | 45 | alcada da solicitacao - faixas por valor · R$ 2.500,00 (borda) aprova sozinha, registra e avisa o Coordenador · valor pequeno (R$ 0,01) tambem aprova sozinho · R$ 2.500,01 passa para Assistente + Coordenador (ate R$ 5.000), que sobe ao diretor em 4 h … |
| `src/lib/__tests__/sentryPrivacidade.test.ts` | 45 | mascararTexto · troca e-mail, CPF, telefone e token por marcadores · esconde o valor da chave em erro do Postgres, qualquer que seja a coluna · bateria de cenários: dado de pessoa nunca passa … |
| `src/pages/admin/__tests__/alertRunbooks.test.ts` | 41 | getRunbook · returns generic runbook for null · returns generic runbook for undefined · returns generic runbook for empty string … |
| `src/components/animations/__tests__/motionVariants.test.ts` | 39 | fadeInVariants · has hidden state with opacity 0 and y offset · has visible state with opacity 1 and y 0 · scaleVariants … |
| `src/pages/cotacao/__tests__/cotacaoHelpers.test.ts` | 38 | adaptFornecedoresToLegacy · maps a basic fornecedor row correctly · returns empty array for empty input · falls back to razao_social when nome_fantasia is null … |
| `src/features/solicitacoes/schemas/__tests__/solicitacao.schemas.test.ts` | 37 | SolicitacaoStatusSchema · has exactly 7 valid status values · rejects unknown status · rejects empty string … |
| `src/pages/devolucoes/__tests__/devolucoesData.test.ts` | 37 | STATUS_MAP · has exactly 10 status keys · covers all expected status keys · every entry has a non-empty label string … |
| `src/pages/fornecedores/__tests__/fornecedorHelpers.test.ts` | 37 | fornecedorHelpers · adaptToLegacy · maps id correctly · uses nome_fantasia when present … |
| `src/pages/pagamentos/__tests__/trilhaFinanceira.test.ts` | 37 | objetoDoSnapshot · aceita objeto · recusa null, array, numero e string · acaoDaLinha … |
| `src/components/pagamentos/__tests__/applyAdvancedFilters.test.ts` | 36 | applyAdvancedFilters — no filters · returns all items when all filters are default · returns empty array when input is empty · applyAdvancedFilters — search filter … |
| `src/components/compras/pending-approvals/__tests__/pendingApprovalsData.test.ts` | 33 | getTimeStatus · returns  · returns text-destructive color for overdue · returns bg-destructive bgColor for overdue … |
| `src/pages/admin/__tests__/usuariosAdmin.test.ts` | 33 | montarUsuarios · junta perfil, papel e estado, e ordena por nome · sem resposta da edge de status, o estado e desconhecido, nunca  · papel legado duplicado mostra o de maior privilegio; papel fora do enum e ignorado … |
| `src/pages/compliance/__tests__/complianceHelpers.test.ts` | 33 | actionTypeLabels · has entries for warning, standard_fine, double_fine, temp_block, permanent_block · each entry has label, color, and icon · warning label is  … |
| `src/components/compras/sla-analysis/__tests__/slaAnalysisData.test.ts` | 32 | SUPPLIER_COLORS · has 6 supplier entries · all values are non-empty strings · SUPPLIER_PALETTE … |
| `src/components/security/__tests__/secretRotation.test.ts` | 32 | diasAteVencer · conta dias inteiros e fica negativo depois do vencimento · sem data ou com data invalida nao devolve zero · bucketDoVencimento … |
| `src/features/auth/schemas/__tests__/auth.schemas.test.ts` | 32 | RegimeTributarioSchema · accepts simples_nacional · accepts lucro_presumido · accepts lucro_real … |
| `src/features/layout/transitions/__tests__/config.test.ts` | 32 | DEFAULT_TRANSITION · is  · is a string · ROUTE_OVERRIDES … |
| `src/lib/__tests__/filterClearReporter.test.ts` | 32 | buildClearReport · returns empty report when no fields provided · excludes field with null value · excludes field with undefined value … |
| `src/lib/__tests__/logger.test.ts` | 32 | logger · is a singleton (same instance on re-import) · getRequestId() returns a non-empty string · getRequestId() returns the same value on repeated calls … |
| `src/pages/sourcing/__tests__/RFxDetails.workflow.test.tsx` | 32 | RFxDetails — botoes decorativos (J11-10) · nao oferece mais acao sem backend: convites, chat e cobranca por WhatsApp · o comparativo mostra as propostas que o evento ja carregou · comparativo sem proposta nenhuma mostra estado vazio, nao tabela em branco … |
| `src/stores/__tests__/slaSettingsStore.test.ts` | 32 | initial state · has default warningThresholdDays of 3 · has default criticalThresholdDays of 1 · has default checkIntervalMinutes of 1 … |
| `src/pages/aprovacoes/__tests__/aprovacoesData.test.ts` | 31 | inicioDaJanela · recua o numero de meses do periodo escolhido · cai em 6 meses quando o periodo nao e conhecido · dentroDaJanela com fim recorta o periodo anterior, com o fim exclusivo … |
| `src/pages/catalogo-spot/__tests__/spotHelpers.test.ts` | 31 | STATUS_CONFIG · has 10 entries · has key  · each entry has a variant and label … |
| `src/schemas/__tests__/solicitacao.schema.test.ts` | 31 | solicitacaoSchema · accepts fully valid input · applies default observacoes as empty string · applies default centroCusto as empty string … |
| `src/stores/__tests__/dashboardLayoutStore.test.ts` | 31 | dashboardLayoutStore · initial state · has default widgets · all default widgets are visible … |
| `src/components/onboarding/__tests__/tourStepDefinitions.test.ts` | 30 | dashboardTourSteps · has 5 steps · cotacaoTourSteps · has 3 steps … |
| `supabase/functions/_shared/promo-tarefas/horasUteis.test.ts` | 30 | somarDiasUteis / subtrairDiasUteis: fim de semana não conta: sexta + 1 = segunda; sábado + 1 = segunda · somarDiasUteis / subtrairDiasUteis: feriado no meio da semana é pulado · somarDiasUteis / subtrairDiasUteis: feriado na sexta + na segunda: quinta + 1 = terça · somarDiasUteis / subtrairDiasUteis: virada de ano: 31/12 + 1 = 02/01 com 01/01 feriado … |
| `src/pages/admin/__tests__/cronHeartbeats.test.ts` | 29 | inteiro · aceita bigint vindo como string · jobDoAlerta · extrai o job dos dois prefixos que o banco usa … |
| `src/components/auditoria/__tests__/securityDefinerDrift.test.ts` | 28 | semSchema · tira o schema e mantem os argumentos · nao corta nada quando o ponto esta dentro dos argumentos · assinatura ausente vira travessao … |
| `src/components/ui/__tests__/enhanced-search-helpers.test.ts` | 28 | typeLabels · covers all 5 result types · solicitacao →  · pedido →  … |
| `src/hooks/__tests__/keyboardShortcutsData.test.ts` | 28 | getShortcutsList · is a function · returns an array · returns 4 categories … |
| `src/lib/__tests__/feedbackToast.test.ts` | 28 | toast · is defined · exposes success, error, warning, info, dismiss, promise, loading, custom · toast.success … |
| `src/lib/__tests__/utils.test.ts` | 28 | returns empty string for no arguments · joins class names · ignores falsy values · handles conditional object syntax … |
| `src/pages/admin-telemetria/__tests__/telemetriaHelpers.test.ts` | 28 | formatDuration · returns ms for durations below 1000 · returns seconds with one decimal for 1000ms · returns seconds with one decimal for values above 1000 … |
| `supabase/functions/_shared/promo-tarefas/contrato.endpoints.test.ts` | 28 | tarefas-api válido: listar e atualizar passam, com resposta de forma fixa · tarefas-api válido: desde_seq ausente, negativo ou texto vira 0 (como sempre foi) · tarefas-api válido: chave fora do contrato é descartada, não recusada · tarefas-api: acao ausente, null, tipo errado, vazia ou desconhecida → 422 acao_desconhecida … |
| `src/lib/__tests__/performance.test.ts` | 27 | performanceMonitor · is defined and is an object · exposes mark, measure, trackLCP, trackCLS, trackFID, trackFCP, initAll · has exactly 7 methods (structural completeness) … |
| `src/lib/__tests__/secureStorage.test.ts` | 27 | secureStorage · setItem + getItem round-trip · stores and retrieves a plain string · stores an empty string and retrieves it … |
| `src/lib/__tests__/supabaseRpc.test.ts` | 27 | supabaseRpc typed wrappers · rpcCurrentTenantId → rpc( · rpcGenerateSequentialNumber → correct name and params · rpcCheckBudgetAvailability → correct name and params … |
| `src/pages/recebimento/__tests__/pedidoComplementar.test.ts` | 27 | buildPendingLines · gera uma linha por item com saldo, com a quantidade restante · ignora itens totalmente recebidos · ignora item recebido acima do pedido, sem gerar saldo negativo … |
| `src/services/__tests__/auditServiceConstants.test.ts` | 27 | actionTypeLabels · has exactly 11 action types · covers all 11 expected action types · every label is a non-empty string … |
| `src/components/compras/scorecard/__tests__/supplierScorecardData.test.ts` | 26 | getScoreColor · returns  · returns  · returns  … |
| `src/features/auth/types/__tests__/authRoles.test.ts` | 25 | roleLabels · covers all 8 roles · has exactly 8 entries · all labels are non-empty strings … |
| `src/pages/pedidos/__tests__/previsaoProducaoItem.test.ts` | 25 | previsaoParaInput · sem previsao devolve campo vazio, nao a data de hoje · data invalida nao vira NaN no campo · usa o dia local, nao o dia UTC … |
| `src/pages/sourcing/__tests__/rfxCreateLancamento.test.ts` | 25 | validarRFx · aceita o lançamento completo e válido · cobra título e data de fechamento · recusa data de fechamento no passado … |
| `src/types/__tests__/legacyTypes.test.ts` | 25 | getTipoLabel · returns  · returns  · returns  … |
| `supabase/functions/_shared/promo-tarefas/envelope.test.ts` | 25 | lerChaves: vazio nao devolve chave nenhuma (fail-closed) · lerChaves: formato v1 (texto e virgula) continua valendo · lerChaves: JSON com nomes · lerChaves: JSON por sistema vira sistema.nome … |
| `src/components/compras/delivery-calendar/__tests__/deliveryCalendarHelpers.test.ts` | 24 | statusConfig · has 4 status entries · has entry for %s · each entry has label, color, textColor, and icon … |
| `src/components/compras/timeline/__tests__/timelineConfig.test.ts` | 24 | iconesPorEtapa · has 10 entries · includes solicitacao key · includes aprovacao key … |
| `src/components/ui/__tests__/chartColors.test.ts` | 24 | chartPalette · has 8 color entries · covers all expected palette keys · every entry has light and dark variants … |
| `src/hooks/__tests__/useToastReducer.test.ts` | 24 | reducer — ADD_TOAST · adds a toast to empty state · places new toast at the beginning · respects TOAST_LIMIT of 1 — oldest toast is dropped … |
| `src/lib/__tests__/creditoFornecedor.test.ts` | 24 | calcularAbatimentoCredito · acumula o valor utilizado em vez de substituir · marca o credito como utilizado quando o saldo zera · nunca deixa o saldo negativo … |
| `src/pages/portal-fornecedor/__tests__/portalFornecedorData.test.ts` | 24 | statusPedido · has 5 status keys · covers all expected status keys · every entry has a non-empty label … |
| `src/pages/qualificacao/__tests__/requisitoQualificacao.test.ts` | 24 | erroDoRequisito · aceita o formulário preenchido · cobra nome com pelo menos 3 caracteres · recusa nome repetido, porque o banco não tem UNIQUE e o peso dobraria … |
| `supabase/functions/_shared/contratos_xbz.test.ts` | 24 | xbz-proxy: payload real da tela (${corpo.action}) atravessa o v1 · xbz-proxy: toda acao de VALID_ACTIONS esta no contrato · xbz-proxy: acao inexistente reprova apontando action · xbz-proxy: acao vazia reprova apontando action, nao (vazia) em texto … |
| `src/components/compras/__tests__/kanbanTypeGuards.test.ts` | 23 | isKanbanStatus · returns true for all valid statuses · returns false for unknown string · returns false for null … |
| `src/components/compras/price-comparator/__tests__/priceComparatorHelpers.test.ts` | 23 | generateQuotesFromSuppliers · passes product name and quantity through · returns one quote per supplier · quotes are sorted by totalPrice ascending when prices exist … |
| `src/features/sourcing/__tests__/questionario.test.ts` | 23 | tipos de pergunta · cobre exatamente o enum question_type do banco · so escolha unica e multipla usam lista de opcoes · tipo desconhecido aparece cru, nao como vazio … |
| `src/hooks/__tests__/permissionsConstants.test.ts` | 23 | moduleLabels · has 11 module entries · covers all expected module keys · every label is a non-empty string … |
| `src/hooks/__tests__/useSourcingWorkflow.test.tsx` | 23 | podeTransicionar (J11-11) · aceita o caminho published -> in_progress -> evaluation -> awarded · aceita cancelamento enquanto o evento esta aberto e recusa em estado terminal · recusa pular etapa (published -> awarded) … |
| `src/lib/__tests__/paginatedFetch.test.ts` | 23 | fetchAllRows · returns all rows from a single page · calls from() with the table name · calls select() with the select string … |
| `src/lib/__tests__/queryClientConstants.test.ts` | 23 | DEFAULT_STALE_TIME · is 30 seconds in milliseconds · is a positive number · REFERENCE_STALE_TIME … |
| `src/pages/cotacao/__tests__/transmissaoFornecedor.test.ts` | 23 | montarMensagemCotacao · identifica a solicitacao, o item e a quantidade · cada um dos 6 modelos gera texto distinto · nao pede chave PIX em nenhum texto (A10) … |
| `src/components/licitacoes/__tests__/salaLeilaoLance.test.ts` | 22 | validarLance — J11-16 fornecedor explicito · sem fornecedor escolhido o lance e recusado · com fornecedor escolhido e valor menor o lance passa · validarLance — J11-19 encerramento … |
| `src/hooks/__tests__/catalogoPaginacao.test.ts` | 22 | termoDeBusca · tira o que quebra a sintaxe do filtro  · normaliza espaco e aceita vazio · limita o tamanho do termo … |
| `src/hooks/__tests__/executiveDashboardDerive.test.ts` | 22 | executiveDashboardDerive - janelas e datas · monthIndex le o AAAA-MM do texto, sem deslocar por fuso · windowBases: janela atual de 6 meses e a anterior logo antes · percentChange devolve null sem base (anterior 0 ou null), nunca 0 inventado … |
| `src/lib/__tests__/imageCompression.test.ts` | 22 | formatBytes · returns  · formats bytes under 1 KB as  · formats exactly 1 KB … |
| `src/lib/__tests__/queryClient.test.ts` | 22 | stale-time constants · DEFAULT_STALE_TIME is 30 seconds (30_000 ms) · REFERENCE_STALE_TIME is 5 minutes (300_000 ms) · STATIC_STALE_TIME is 30 minutes (1_800_000 ms) … |
| `src/pages/buyer/__tests__/buyerDashboardHelpers.test.ts` | 22 | COLORS · has 4 color values · all values are non-empty strings · first color is the CSS variable primary … |
| `src/pages/catalogo-xbz/__tests__/xbzCatalogoPim.test.ts` | 22 | mapearProdutoPim (etapa 166) · o codigo do fornecedor e o teto de linhas sao os esperados · mapeia a linha real do PIM para o produto da tela · preco vem de cost_price (compras paga o fornecedor), nunca de sale_price … |
| `src/pages/portal/__tests__/portal.test.tsx` | 22 | /portal/entrar · tira o token do endereço, cria a senha e entra no portal · não envia senha curta nem confirmação diferente · mostra a recusa da edge (link vencido ou usado) … |
| `src/components/compras/price-history/__tests__/priceHistoryHelpers.test.ts` | 21 | CHART_COLORS · has 6 color entries · all entries are non-empty strings · first color uses CSS variable syntax … |
| `src/components/compras/procurement-kpis/__tests__/deriveKpiSnapshot.test.ts` | 21 | deriveKpiSnapshot - sem dados · nao inventa valores quando o banco esta vazio · usa as metas do modulo, nao numeros fixos de tela · deriveKpiSnapshot - ROI … |
| `src/hooks/__tests__/useDevolucoes.test.tsx` | 21 | useDevolucoes · regra de transicao de status · recusa transicao fora da maquina de estados e nao grava nada · carimba a data de aprovacao ao aprovar · nao anuncia status atualizado quando o RLS barra o UPDATE … |
| `src/lib/__tests__/pdfGenerator.test.ts` | 21 | generateOrderPDF · is a function · returns a jsPDF document instance · does not throw with valid data … |
| `src/pages/devolucoes/__tests__/devolucoesModals.test.ts` | 21 | MOTIVO_LABELS · has 7 motivo entries · covers all expected motivo keys · every label is a non-empty string … |
| `supabase/functions/_shared/contratos_negocio.test.ts` | 21 | admin-usuarios: as duas acoes reais atravessam · admin-usuarios: acao desconhecida reprova apontando acao · admin-usuarios: user_id que nao e uuid reprova · admin-usuarios: ativo como texto reprova em vez de virar verdadeiro … |
| `src/components/ui/indicators/__tests__/statusConfigs.test.ts` | 20 | statusConfigs · has 13 status entries · covers all expected StatusType values · every entry has a non-empty label string … |
| `src/lib/__tests__/unicidadeCadastro.test.ts` | 20 | unicidadeCadastro (VAL-09) · normaliza CNPJ mascarado para digitos · cita o fornecedor dono do CNPJ quando o nome e conhecido · explica o codigo de centro de custo com e sem o nome do dono … |
| `supabase/functions/_shared/contratos_webhooks.test.ts` | 20 | spot-api: pedido valido atravessa e mantem os itens · spot-api: acao desconhecida reprova apontando action · spot-api: createOrder sem payload reprova em vez de virar pedido vazio · spot-api: order vazio reprova (antes virava POST /OrderV1 sem item) … |
| `supabase/functions/_shared/external-bridge-allowlist.test.ts` | 20 | assertBridgeRequest: select em view do PIM na allowlist é permitido · assertBridgeRequest: tabela fora da allowlist retorna 403 · assertBridgeRequest: insert em view do PIM retorna 403 (operação não permitida) · assertBridgeRequest: limit acima de MAX_SELECT_LIMIT retorna 400 … |
| `supabase/functions/_shared/promo-tarefas/chaveNegocio.test.ts` | 20 | todo formato declarado no registro é legível por este módulo · os 4 formatos do plano estão declarados nos tipos certos · formato mal escrito é recusado, não compilado em silêncio · {ciclo} e {k} só aceitam número; {id} aceita uuid e código … |
| `src/components/compras/__tests__/kpiSeries.test.ts` | 19 | valorNumero · converte numeric em string sem perder centavos · trata nulo, vazio e texto invalido como zero · ordenarPorDia … |
| `src/components/compras/bulk-operations/__tests__/bulkOperationsTypes.test.ts` | 19 | entityConfig · has exactly 4 entity types · covers all required entity types · each entity has a non-empty label … |
| `src/components/compras/executive/__tests__/executiveDashboardData.test.ts` | 19 | calculateChange · returns positive value when current > previous · returns negative value when current < previous · returns 0 when current equals previous … |
| `src/components/compras/pending-approvals/__tests__/deadlineFallback.test.ts` | 19 | resolveApprovalDeadline · prioriza step.prazo_limite quando presente · cai para workflow.prazo_limite quando step é nulo · usa workflow.created_at + 24h quando ambos prazos são nulos … |
| `src/components/pedidos/__tests__/ocorrenciasFornecedorPedido.test.tsx` | 19 | RN-34 · o que o Estoki apontou na ocorrencia · sem ocorrencia mostra o estado vazio · mostra o payload do Estoki alem do motivo, sem repetir o que ja esta na linha · mostra o item divergente e o pedido no sistema de origem … |
| `src/components/ui/__tests__/celebrationConfigs.test.ts` | 19 | celebrationConfigs · has 9 celebration type entries · covers all expected CelebrationType values · every entry has a defined icon … |
| `src/hooks/__tests__/useLicitacoes.integridade.test.tsx` | 19 | J11-17 - colunas que as telas de licitacoes leem · entrega titulo utilizavel na busca da lista (Licitacoes.tsx:40) · entrega as colunas do leilao ao vivo (ReverseAuctionRoom.tsx:48,49 e lista:155) · J11-23 - homologacao nao pode deixar dois vencedores … |
| `src/lib/__tests__/routePrefetch.test.ts` | 19 | prefetchRouteChunk · is a function · does not throw for a known route · does not throw for an unknown route … |
| `src/lib/__tests__/supabaseQuery.test.ts` | 19 | escapeIlike · returns empty string for empty string input · returns empty string for null-like falsy input · returns plain string unchanged … |
| `src/pages/admin/__tests__/historicoSaudeBanco.test.ts` | 19 | bytesLegiveis · escolhe a unidade e mantem o sinal da queda · crescimentoPorTabela · compara a coleta mais antiga com a mais nova e ordena pelo maior crescimento … |
| `src/pages/compliance/__tests__/budgetAudit.test.ts` | 19 | numeroOuNulo · aceita numero e numeric serializado como string · nao transforma ausencia em zero · acaoOrcamento … |
| `src/components/compras/__tests__/bulkPlanningConsoleValorReal.test.tsx` | 18 | BulkPlanningConsole - valor em reais so quando ha dado real · le as solicitacoes aguardando cotacao do banco, nao uma lista fixa no codigo · aplica o recorte do seletor de empresa na consulta (nao soma entre tenants) · sem valor estimado em nenhuma solicitacao, NAO renderiza valor monetario … |
| `src/components/compras/__tests__/contratoMultasAnexos.test.tsx` | 18 | ContractDetailsModal - multas (CRUD-05) · aplicar ao pagamento grava status, applied_to_payment e pagamento_id so em multa aberta · dispensar exige motivo e grava status waived com o motivo na descricao · lanca multa manual com tipo manual, status pending e tenant … |
| `src/components/compras/enhanced-kpi/__tests__/colorClasses.test.ts` | 18 | colorClasses · has 11 color entries · covers all KpiColor values · every entry has bg, text, border, gradient strings … |
| `src/lib/__tests__/safeTruncate.test.ts` | 18 | safeTruncate (frontend) · retorna a string original quando cabe no limite · respeita o limite em ASCII · nunca deixa lone high surrogate ao cortar entre surrogate pair … |
| `src/pages/cotacao/__tests__/cotacaoComercial.test.ts` | 18 | validarNovaProposta · aceita comercial completo · exige descricao no comercial · exige tecnica na gravacao e nao exige descricao … |
| `src/pages/cotacao/__tests__/cotacaoRecusa.test.ts` | 18 | rotuloStatusCotacao · cobre todos os valores do CHECK · sem status assume pendente e nao quebra com valor desconhecido · podeReabrirCotacao … |
| `src/pages/recebimento/__tests__/recebimentoChecklist.test.tsx` | 18 | validarChecklist · ignora o rascunho desligado · exige motivo quando rejeitado · recusa nota fora de 1 a 5 … |
| `src/pages/sourcing/__tests__/AuctionRoom.lances.test.tsx` | 18 | AuctionRoom — lances vem de auction_bids (J11-12) · pede os lances pelo id do evento de sourcing · mostra os lances de auction_bids (amount/bid_time), nao campos de licitacao · sem lance nenhum, Melhor Lance fica vazio em vez de exibir o budget … |
| `supabase/functions/_shared/contratos_ultimas.test.ts` | 18 | nota fiscal: filePath valido atravessa · nota fiscal: filePath ausente, vazio ou de outro tipo reprova · nota fiscal: a allowlist do caminho NAO foi duplicada no contrato · bridge: leitura tipica do catalogo atravessa … |
| `src/components/compras/__tests__/followUpReal.test.tsx` | 17 | descreverFollowUp · sem registro nao afirma envio · com registro usa o status e o atraso reais · sem atraso nao inventa  … |
| `src/components/compras/digital-signature/__tests__/signatureHelpers.test.ts` | 17 | statusConfig · has entries for all 4 statuses · each entry has label, color, and icon · pending label is  … |
| `src/features/aprovacoes/__tests__/pedidoProprioTelas.test.tsx` | 17 | ehPedidoProprio · so vale com usuario logado e solicitante igual · Solicitacoes: lista, lote e Kanban · na lista, so o pedido alheio oferece Aprovar e Rejeitar … |
| `src/features/solicitacoes/__tests__/fluxoAprovacao.test.ts` | 17 | statusDaEtapa · traduz os status que o banco grava · a etapa pendente na etapa_atual do workflow e a atual · etapa com decidido_em conta como concluida mesmo sem status explicito … |
| `src/pages/catalogo-xbz/__tests__/xbzEspelho.test.ts` | 17 | valorEspelho · converte numeric que o PostgREST serializa como string · nao inventa zero quando o valor nao existe · statusEspelhoLinha … |
| `src/pages/cotacao/__tests__/followUpManual.test.ts` | 17 | podeDispararFollowUp · exige cotacao registrada · libera cotacao pendente sem follow-up e usa o numero como referencia · sem numero usa o id como referencia … |
| `src/pages/fornecedores/__tests__/statusFornecedor.test.ts` | 17 | STATUS_FORNECEDOR · é exatamente o CHECK da tabela · todo status tem rótulo, classe e ação de menu · reconhece só os valores do CHECK … |
| `src/pages/qualificacao/__tests__/documentoQualificacao.test.ts` | 17 | documentoQualificacao - envio e parecer · o caminho entra sob o prefixo qualificacao, que e o que a policy alcanca · tira acento e caractere que o storage recusa do nome do arquivo · exige fornecedor, requisito e arquivo … |
| `src/pages/qualificacao/__tests__/documentoQualificacaoTela.test.tsx` | 17 | Qualificação: documento sai do papel (envio, parecer e abertura) · a aba mostra o requisito que o documento comprova · quem pode gerir ve o botao de enviar documento · quem nao pode gerir nao ve enviar nem dar parecer … |
| `supabase/functions/_shared/logLevel.test.ts` | 17 | normalizeLevel: matriz de entradas inválidas mapeia para DEFAULT_LEVEL · normalizeLevel: níveis canônicos aceitam variações case/whitespace · normalizeLevel: alias  · property: normalizeLevel é total e idempotente sobre 500 inputs aleatórios … |
| `supabase/functions/_shared/notifications.test.ts` | 17 | insertNotification resolve tenant por user_id, nao pela PK · insertNotification nao consulta profiles quando tenant_id vem na origem · insertNotification devolve sem_tenant quando o perfil nao tem tenant · insertNotificationsBatch resolve tenants por user_id … |
| `supabase/functions/scim-v2/contrato.test.ts` | 17 | POST: o payload que o Azure AD manda atravessa · POST: name.formatted substitui displayName, como o Okta manda · POST: sem emails reprova apontando o campo · POST: emails vazio reprova (o handler le emails[0].value) … |
| `src/components/compras/__tests__/prazoAceiteFornecedor.test.ts` | 16 | horasLegiveis · fala em minutos, horas e dias conforme o tamanho · sem medida mostra travessao, nao zero · nivelPorHoras … |
| `src/features/auth/__tests__/ProtectedRoute.test.tsx` | 16 | ProtectedRoute · falha de leitura dos dados da conta nao e  · com erro de leitura, nao diz que a conta esta sem empresa vinculada · oferece tentar de novo em vez de so Sair … |
| `src/features/layout/transitions/__tests__/presets.test.ts` | 16 | PRESETS · has exactly 12 entries · covers all TransitionName values · every preset has initial, animate, exit, and transition … |
| `src/features/solicitacoes/__tests__/anexos.test.ts` | 16 | buscarAnexosDaSolicitacao · chama a RPC com o id da solicitacao · devolve as linhas da RPC · erro da RPC vira excecao, nao lista vazia … |
| `src/lib/__tests__/safeDisplay.test.ts` | 16 | safeDisplay · retorna string original quando cabe no limite · trunca com ellipsis padrão respeitando o limite total · aceita ellipsis customizado … |
| `src/pages/catalogo-produtos/__tests__/espelhoDoGifts.test.ts` | 16 | idadeEmHoras · sem data nao inventa idade · conta horas inteiras e nunca negativo · rotuloDaIdade … |
| `src/pages/catalogo-xbz/__tests__/xbzCarrinho.test.ts` | 16 | validarQuantidade · exige inteiro positivo · respeita o mínimo e, só quando maior que 1, o múltiplo · normalizarItensCarrinho … |
| `src/pages/documentos/__tests__/importacaoXmlFiscal.test.tsx` | 16 | import de XML fiscal recusa arquivo que nao e NF-e (QA J7-26) · XML sem nNF nao grava nada e explica o que faltou · arquivo qualquer renomeado para .xml nao entra no acervo · XML sem chave de 44 digitos e sem valor total nao entra como validada … |
| `src/pages/pedidos/__tests__/followUpPedido.test.tsx` | 16 | montarInteracoesPedido · sem cotacao e sem notificacao devolve lista vazia, sem dialogo fabricado · cotacao sem last_follow_up_at nao gera registro de follow-up · usa a data e o status reais do follow-up gravado na cotacao … |
| `scripts/lib/seguranca-processo.test.mjs` | 15 | resolverExecutavel devolve caminho absoluto existente igual ao do shell · resolverExecutavel lanca para comando inexistente · resolverExecutavel pula diretorio homonimo e arquivo sem permissao de execucao, como o shell · resolverExecutavel devolve caminho absoluto mesmo com entrada relativa no PATH … |
| `src/hooks/__tests__/useApprovalWorkflow.escrita.test.tsx` | 15 | useApprovalWorkflow - escrita negada pelo RLS nao vira sucesso · approveStep com 0 linhas afetadas retorna false e nao comemora · aprovar a propria solicitacao e recusado e a recusa chega a audit_logs · approveStep com linha afetada registra a aprovacao … |
| `src/hooks/__tests__/useFuseSearch.test.ts` | 15 | normalizeText · lowercases and removes accents · strips special characters · collapses whitespace … |
| `src/lib/__tests__/devolucaoFotos.test.ts` | 15 | validarArquivoFoto · aceita imagem dentro do limite · rejeita arquivo que não é imagem · rejeita imagem maior que o limite … |
| `src/lib/__tests__/paginacao.test.ts` | 15 | paginacao — contrato 1-indexado dos hooks de listagem · a primeira pagina e 1, e e ela que pede a faixa 0..pageSize-1 · REGRESSAO: paginas consecutivas nunca pedem a MESMA faixa · REGRESSAO: com 296 linhas e pagina de 100, TODAS as linhas sao alcancaveis … |
| `src/lib/__tests__/statusTransitionsBanco.test.ts` | 15 | matriz de pagamentos (src/lib/statusTransitionsBanco.ts) · bate com a ultima migration que define o trigger · cobre os caminhos de pagamento parcial que o banco passou a aceitar · matriz de pedidos (src/lib/statusTransitionsBanco.ts) … |
| `src/pages/admin/__tests__/AlertDetail.test.tsx` | 15 | AlertDetail · mostra o runbook proprio do alerta de FK sem cascata, nao o generico · mostra o runbook proprio do alerta de tabela sem chave primaria · lista os passos sugeridos do runbook … |
| `src/pages/admin/__tests__/scimProvisioningLog.test.ts` | 15 | rotulos · traduz as operacoes que a edge grava e mostra o resto cru · traduz status e nao chama desconhecido de sucesso · operacaoDestrutiva … |
| `supabase/functions/_shared/contrato_erro.test.ts` | 15 | 422: a recusa traz code, message e fields · 422: campo ausente aparece em fields com o caminho dele · 422: tipo errado aparece com a regra do Zod · 422: valor vazio reprova e diz qual campo … |
| `supabase/functions/_shared/contratos_cripto.test.ts` | 15 | spot-proxy: as 8 chamadas reais do front atravessam · spot-proxy: o contrato cobre exatamente as acoes vivas da funcao · spot-proxy: acao desconhecida reprova apontando action · spot-proxy: addToCart sem productId reprova no campo certo … |
| `supabase/functions/_shared/zappMensagens.test.ts` | 15 | telefoneEntregavel: aceita E.164 e recusa o que nao e numero · emailEntregavel: aceita e-mail e recusa o que nao e e-mail · enviarPeloZapp: e-mail invalido nao chega na rede · configuracaoZapp: sem https ou com segredo curto o canal esta desligado … |
| `supabase/functions/punchout-receive/cxml.test.ts` | 15 | carrinho valido do fornecedor atravessa com item, preco e moeda · ACHADO: Identity sem atributo nao e lido como shared secret · preco zero continua valendo: brinde e cortesia sao legitimos · varios itens atravessam na ordem em que vieram … |
| `supabase/functions/receive-os-sync/create-solicitacao.test.ts` | 15 | a entrega nao manda numero: quem gera e o trigger do banco · numero em colisao e retentado: a entrega nao morre em 500 · reenvio idempotente devolve a solicitacao existente sem inserir de novo · erro que nao e colisao sobe na primeira tentativa … |
| `src/features/solicitacoes/__tests__/pessoasDaEmpresa.test.ts` | 14 | montarPessoas · usa o user_id como id, que e o valor de aprovador_id · cai para display_name e depois e-mail quando nao ha nome completo · descarta linha sem user_id: sem id nao ha o que gravar … |
| `src/lib/__tests__/categoriasCadastro.test.ts` | 14 | diffVinculos · separa o que entra e o que sai · nao mexe em nada quando o conjunto e o mesmo (mesmo em outra ordem) · desmarcar tudo remove tudo; marcar em fornecedor sem vinculo so adiciona … |
| `src/lib/__tests__/dateUtils.test.ts` | 14 | formatDateBR — data sem hora · mostra o dia gravado no banco, nao o dia anterior · aceita padrao alternativo mantendo o dia · devolve o fallback quando nao ha data … |
| `src/lib/__tests__/haptics.test.ts` | 14 | haptics · light() calls navigator.vibrate(10) · medium() calls navigator.vibrate(25) · success() calls navigator.vibrate([10, 50, 10]) … |
| `src/lib/__tests__/zappWeb.test.ts` | 14 | zappBaseUrl · usa o endereco de producao quando VITE_ZAPP_URL nao esta definida · buildZappConversaUrl · monta a rota da inbox com o telefone normalizado … |
| `src/pages/admin-telemetria/__tests__/simulacaoHelpers.test.ts` | 14 | iteracoesValidas · prende em 1..100 e cai no padrao quando nao e numero · corpoDaSimulacao · manda corpo explicito, para a edge nao usar os proprios 100x3 … |
| `src/pages/cotacao/__tests__/moedaDaCotacao.test.ts` | 14 | moeda da cotacao · prefere currency (NOT NULL, com FK para currencies) sobre a coluna legada moeda · cai para moeda quando currency vem vazia (linha antiga ou select parcial) · sem nenhuma das duas vale o padrao do banco … |
| `src/pages/recebimento/__tests__/entradaEstoque.test.ts` | 14 | itensElegiveis · deixa de fora item sem produto e item com quantidade zero · usa o produto escolhido na tela quando o item do pedido nao tem vinculo · somarPorProduto … |
| `supabase/functions/_shared/contrato_versao.test.ts` | 14 | normalizarVersao aceita 2, v2, V2 e espaco · versaoPedida: header vence o corpo · versaoPedida: sem header, le do corpo (emissor sem controle de header) · versaoPedida: nada pedido e null, e ai vale o padrao … |
| `supabase/functions/_shared/contratos_edges.test.ts` | 14 | todo contrato registrado tem payload valido conhecido neste teste · ${nome}: payload valido passa · ${nome}: campo obrigatorio ausente reprova e aponta o campo · ${nome}: tipo incorreto reprova … |
| `supabase/functions/receive-os-sync/compra-unica.test.ts` | 14 | fabricado que ja vem gravado: a O.S. externa e a MESMA compra do pedido · pedido sem o grupo de producao: na duvida nao compra de novo, e avisa quem compra · reenvio da mesma O.S. nao avisa de novo · liso com gravacao fora: sao duas compras, uma de cada … |
| `src/__tests__/e181TelasSemExcluirNemExportar.test.tsx` | 13 | E181 -- Pedidos: so arquiva, nada de excluir nem de exportar arquivo · a lista oferece Arquivar na barra em massa e nao oferece Excluir · Arquivar chama o arquivamento do hook; nao existe caminho de exclusao · o botao de exportacao pede o registro e nao baixa nada … |
| `src/components/compras/__tests__/dadosReaisScorecardPrevisaoRisco.test.tsx` | 13 | scorecard de fornecedores: sem nota inventada · fornecedor sem entrega, sem avaliacao e sem qualificacao fica  · nao existem mais metricas comunicacao/flexibilidade/preco nem tendencia · usa a avaliacao real do cadastro quando e o unico dado, e ordena sem-avaliacao por ultimo … |
| `src/components/compras/__tests__/supplierIntelligenceConsole.test.tsx` | 13 | SupplierIntelligenceConsole — nenhuma métrica inventada · não renderiza eixo de  · declara no subtítulo a conta que o código executa e diz que previsão de preço não existe · não promete mais do que garante: sem  … |
| `src/features/layout/__tests__/destinoNotificacao.test.ts` | 13 | resolverDestinoNotificacao (QA-032/033) · caminho relativo vira navegacao interna (era 100% dos links em producao) · vazio, nulo e espaco em branco nao viram destino nenhum · URL absoluta do proprio host navega por dentro, sem abrir aba … |
| `src/hooks/__tests__/useCatalogoPim.congelamento.test.ts` | 13 | buscarProdutoPorIdEstrito — codigo no fornecedor e por variante · filtra tambem por pim_variant_id quando a solicitacao tem variante · sem variante na solicitacao, nao inventa filtro de variante · variante vazia/nula nao entra como filtro … |
| `src/i18n/__tests__/locales.test.ts` | 13 | chaves que a tela do catalogo usa existem de verdade · pt, en e es trazem catalog.title, catalog.subtitle e common.new com texto real · CatalogoProdutos.tsx chama exatamente essas chaves (senao elas ficam mortas) · pt, en e es cobrem as mesmas chaves … |
| `src/lib/__tests__/logger.fuzz.test.ts` | 13 | logger (frontend) — fuzz & property · não lança para mensagens exóticas em nenhum nível válido · não lança quando o nível é chamado com API válida mas contexto exótico · níveis inválidos não quebram — chamador não deve conseguir invocar … |
| `src/lib/__tests__/rpcEmpresaFilter.test.ts` | 13 | normalizarEmpresaIds · lista vazia e nulo viram undefined (ANY( · copia a lista quando ha recorte · eErroDeAssinatura … |
| `src/pages/admin/__tests__/webhookEvents.test.ts` | 13 | fonteBase · corta o identificador que a fiscal embute no source · mantem o source simples e nomeia o ausente · severidadeEvento … |
| `src/pages/catalogo-spot/__tests__/agruparProdutosPim.test.ts` | 13 | agruparProdutosPim · junta as variantes em um produto com o menor preco e o estoque somado · produto sem estoque em nenhuma variante sai como sem estoque · uma variante com estoque basta para o produto estar em estoque … |
| `src/pages/devolucoes/__tests__/devolucaoAceite.test.ts` | 13 | triagem do aceite da devolução (J8-25) · sem triagem, o crédito é o valor pedido · aceite parcial de 1 de 2 peças derruba o crédito pela metade · item recusado zera a parte dele … |
| `src/pages/pedidos/__tests__/pedidosHelpers.test.ts` | 13 | prazoConsumido · mede o quanto da janela emissao -> previsao ja passou · devolve o piso de 5% quando o prazo acabou de comecar · nao mede nada sem as duas datas ou com janela invalida … |
| `src/pages/pedidos/__tests__/previsaoProducaoTela.test.tsx` | 13 | previsao de producao por item · o item mostra o campo de previsao de producao · sem previsao gravada nao inventa data nem rotulo · previsao gravada aparece no campo com o dia certo … |
| `src/pages/qualificacao/__tests__/homologacao.test.ts` | 13 | RB-020 checklist de homologacao · checklist incompleto nao deixa aprovar · checklist completo e sem reprovacao libera homologado · item reprovado forca nao homologado mesmo faltando conferir o resto … |
| `supabase/functions/_shared/promo-tarefas/versionamento.test.ts` | 13 | lerData: só AAAA-MM-DD de calendário vira data; o resto some (env mal escrita não vira cabeçalho) · lerModoEnvelope: v1 (padrão), v2 e transicao; qualquer outra coisa é v1 · cabeçalhos: Deprecation @epoch (RFC 9745), Sunset em data HTTP (RFC 8594), datas mais cedo vencem · registro: a marca vale só para a versão marcada; a v2 e os outros tipos seguem em dia … |
| `src/features/cotacoes/hooks/__tests__/useCotacoes.escrita.test.tsx` | 12 | useCotacoes - escrita negada pelo RLS nao vira sucesso · updateCotacao com 0 linhas afetadas retorna false e nao anuncia sucesso · updateCotacao com a linha gravada continua retornando true · deleteCotacao com 0 linhas afetadas retorna false e nao anuncia sucesso … |
| `src/hooks/__tests__/useLicitacoes.exclusao.test.tsx` | 12 | contarDependentesLicitacao · conta propostas e lances e le status/vencedor · falha fechado quando uma contagem devolve erro · falha fechado quando a contagem vem nula sem erro … |
| `src/lib/__tests__/helloWeb.test.ts` | 12 | helloBaseUrl · usa o endereco de producao quando VITE_HELLO_URL nao esta definida · buildHelloChamadaUrl · monta a rota da central com o telefone normalizado … |
| `src/lib/__tests__/negotiationOutreach.test.ts` | 12 | normalizarTelefone · prefixa 55 em celular de 11 digitos · nao duplica o 55 quando ja veio com pais · rejeita telefone curto demais … |
| `src/lib/__tests__/sourcingAnalytics.test.ts` | 12 | sourcingAnalytics · calcula intervalo médio e próxima compra a partir das datas reais · não inventa previsão quando o item tem apenas uma compra · detecta tendência de preço unitário … |
| `src/pages/documentos/__tests__/revisaoFiscal.test.ts` | 12 | valorMonetarioDigitado · aceita %s · recusa %s · validarRevisaoFiscal … |
| `src/pages/sourcing/__tests__/sourcingListaKpiAbas.test.tsx` | 12 | J11-02: KPIs do Strategic Sourcing saem dos eventos reais · conta ativos, aguardando avaliacao e adjudicados do mes a partir da lista · nao exibe mais os numeros cravados 12 / 4 / 28 / R$ 142k · zera os KPIs quando nao ha evento, em vez de mostrar 12 … |
| `src/tests/contracts-elite.test.ts` | 12 | NegotiationContract: deve validar payloads reais · NegotiationContract: deve rejeitar cotacoes vazia · WorkflowContract: deve validar ação start_workflow · WorkflowContract: deve exigir entity_type em start_workflow … |
| `supabase/functions/alert-dispatcher/dispatchStatus.test.ts` | 12 | 188: nenhum assinante e nenhum webhook global nao pode ser  · 188: zero assinantes para de reprocessar depois do teto · 182: falha total com canal configurado nao carimba dispatched_at · 182: falha total desiste depois de MAX_DELIVERY_ATTEMPTS … |
| `supabase/functions/scim-v2/auth.test.ts` | 12 | timingSafeEqual: iguais e diferentes · sha256Hex e estavel e distingue tokens · token global correto passa quando a tabela de tenants esta vazia · token global correto passa mesmo com hashes de tenant presentes … |
| `tests-e2e/xbz-network-panel.spec.ts` | 12 | Painel de rede XBZ · amostra insuficiente mantém estado neutro de coleta · economia abaixo do mínimo dispara o alerta automático · economia entre o mínimo e a meta exibe atenção sem alerta … |
| `src/components/accessibility/__tests__/reducaoMovimento.test.tsx` | 11 | o interruptor Reduzir movimento chega no framer-motion · com o app recem-aberto o framer-motion usa o padrao (sem forcar reducao) · ligar o switch no painel muda o app inteiro na hora, sem recarregar · desligar o switch devolve a animacao do sistema … |
| `src/components/compras/__tests__/supplierRiskInput.test.ts` | 11 | notaCadastrada · trata 0 (default do banco), null e lixo como sem nota · mantem nota real · montarHistoricoRisco … |
| `src/components/filtros/__tests__/savedFiltersMenu.test.tsx` | 11 | filtros salvos (saved_filters) · sem conta nao mostra o menu (a policy e por auth.uid()) · lista os filtros do usuario e aplica o escolhido na tela · sem nenhum filtro salvo diz isso em vez de menu vazio … |
| `src/features/layout/__tests__/menuPapeisCasamComRotas.test.ts` | 11 | QA-016/017 — menu e rota exigem o mesmo papel · AppRoutes.tsx usa as constantes do modulo compartilhado, nao copias locais · o menu consome PAPEIS_POR_HREF no filtro de visibilidade · toda rota guardada que o menu oferece tem os mesmos papeis no mapa … |
| `src/hooks/__tests__/usePedidoOcorrencias.test.tsx` | 11 | RN-34 · usePedidoOcorrencias · lê as ocorrências da OC, mais recentes primeiro · não consulta sem pedido · envia erro de leitura em vez de lista vazia silenciosa … |
| `src/lib/__tests__/sourcingPipeline.test.ts` | 11 | lerNumero · aceita ponto decimal e formato pt-BR · vazio vira null e lixo vira NaN · montarProjeto … |
| `src/pages/admin/__tests__/filaEventos.test.ts` | 11 | regras da fila de eventos · numero aceita o bigint que o PostgREST manda como string · entrega morta deixa o destino em alerta · destino desligado com fila acumulada e alerta … |
| `src/pages/admin/__tests__/punchoutSessions.test.ts` | 11 | rotuloSessao / severidadeSessao · rotula os 4 status do CHECK da tabela · status desconhecido aparece como veio e nunca vira sucesso · classifica severidade … |
| `src/pages/cotacao/__tests__/cotacaoExpirada.test.tsx` | 11 | cotacoes expiradas - dados · adaptCotacoesFromDB marca como expirada so a cotacao com status expirada · separarCotacoesExpiradas tira a expirada das ativas, mantendo a ordem · rotuloExpiracao formata dd/mm da validade e cai em  … |
| `src/pages/cotacao/__tests__/cotacaoSolicitacaoDoLink.test.tsx` | 11 | Cotacao - abre a solicitacao do link (QA J2-18/J2-19) · pede a solicitacao do link ao servidor, mesmo fora da primeira pagina · respeita o :id da rota /cotacao/:id · sem id nenhum pede para escolher, em vez de cotar a mais recente … |
| `supabase/functions/_shared/promo-tarefas/assinatura.compativel.test.ts` | 11 | dialeto do kit: carimbo + corpo · dialeto do corpo só passa no modo transicao · aceita hex cru, sem o prefixo sha256= · recusa corpo alterado nos dois dialetos … |
| `supabase/functions/punchout-receive/solicitation.test.ts` | 11 | usa apenas colunas reais de solicitacoes · organization_id vem do perfil, nunca do tenant_id · status respeita solicitacoes_status_check e o guard de escrita · preenche os NOT NULL sem default … |
| `supabase/functions/receive-os-sync/contrato.test.ts` | 11 | evento do Promo Design atravessa com o payload inteiro · evento do Promo Champions atravessa com os campos proprios dele · campo novo do emissor nao derruba o webhook · payload ausente reprova apontando payload, nao os_id … |
| `supabase/functions/send-push-notification/contrato.test.ts` | 11 | 021: payload real do chamador interno passa · 021: priority fora do enum e recusada (antes entrava na tabela) · 021: priority ausente assume medium em vez de gravar undefined · 021: priority em maiuscula e aceita e normalizada … |
| `src/components/accessibility/__tests__/painelAcessibilidade.test.tsx` | 10 | o corpo do painel de acessibilidade funciona fora do Sheet · mostra os controles e o botao de restaurar padroes · o switch de fonte para dislexia muda o documento pelo provider · restaurar padroes desliga o que foi ligado no documento … |
| `src/components/compras/approval/__tests__/alcadaListasReais.test.tsx` | 10 | ApprovalRuleModal usa pessoas e categorias reais · oferece profiles.user_id e nomes do banco, sem id ficticio · grava o user_id escolhido no aprovador da regra · sem pessoas visiveis avisa em vez de mostrar lista ficticia … |
| `src/features/aprovacoes/__tests__/decidirSolicitacao.test.ts` | 10 | decidirSolicitacao (QA J3-24) · com fluxo de aprovacao aberto, NAO decide pela tela · sem saldo no centro de custo, devolve o motivo do banco e nao grava trilha · sem fluxo aberto, decide E grava a trilha com origem, usuario e valor … |
| `src/features/auth/__tests__/useAuth.test.tsx` | 10 | useAuth · should throw error when used outside AuthProvider · should provide initial loading state · should sign in successfully … |
| `src/features/layout/__tests__/menuMobile.test.tsx` | 10 | o menu do celular fechado nao fica na ordem de tabulacao · o estado fechado esconde e desliga o ponteiro, nao so desloca o drawer · o drawer fechado sai da arvore de acessibilidade · a solucao nao e tabIndex -1 no container, que nao alcanca os filhos focaveis … |
| `src/features/pedidos/hooks/__tests__/usePedidos.escrita.test.tsx` | 10 | usePedidos - escrita negada pelo RLS nao vira sucesso · updatePedido com 0 linhas afetadas retorna false e nao comemora · updatePedido com linha afetada continua atualizando · bulkUpdateStatus sem nenhuma linha afetada falha e explica … |
| `src/features/solicitacoes/hooks/__tests__/useSolicitacoes.contagemEmMassa.test.tsx` | 10 | acao em massa: o aviso conta o que mudou · aprovacao parcial: um sucesso com o numero real e um aviso do que ficou · aprovacao de tudo: um aviso so · quem ja esta aprovada nao e decidida de novo nem entra na conta … |
| `src/hooks/__tests__/useExecutiveDashboardData.dadosReais.test.tsx` | 10 | useExecutiveDashboardData - dados reais, sem multiplicador fixo · fornecedor: periodo anterior, economia, conformidade vem dos pedidos (nao 0.9 / 0.08 / 90) · comprador: ciclo medio e conformidade reais; sem entrega fica null (nao 4 dias / 96%) · categoria: valor anterior real da janela anterior, null quando nao ha (nao valor * 0.92) … |
| `src/hooks/__tests__/useExecutiveDashboardData.periodo.test.tsx` | 10 | useExecutiveDashboardData - recorte de periodo no SQL (etapa 215) · empurra o corte de data de solicitacoes, fiscal_documents e savings_tracker para o SQL · nao filtra pedidos por created_at (o recorte local usa data_emissao com fallback) · sem periodo definido nenhuma tabela recebe corte de data … |
| `src/hooks/__tests__/useFornecedores.unicidade.test.tsx` | 10 | useFornecedores · createFornecedor (VAL-09) · consulta o CNPJ sem mascara e barra antes do insert quando ja existe · traduz o 23505 de CNPJ quando o conflito vem de outra empresa (RLS esconde) · mantem o cadastro funcionando quando nao ha duplicidade … |
| `src/hooks/__tests__/useMFA.fonteUnica.test.tsx` | 10 | useMFA: fonte unica do estado de 2FA · espelho dizendo false com fator verificado = ATIVO (o botao Desativar existe) · espelho dizendo true sem fator nenhum = INATIVO (espelho orfao nao prende) · fator verificado de outro tipo (webauthn) tambem conta: o AAL sobe por ele … |
| `src/hooks/__tests__/useSourcingPipeline.test.tsx` | 10 | escrita do pipeline de sourcing · projeto novo e gravado com o tenant do usuario · sem tenant nem organizacao falha em vez de gravar linha sem empresa · editar atualiza pelo id e nunca reenvia tenant_id … |
| `src/hooks/__tests__/useWorkflowDLQ.test.ts` | 10 | useWorkflowDLQ · starts with empty queue · pushToDLQ adds entry and persists to localStorage · hydrates from localStorage on mount … |
| `src/pages/admin/__tests__/SourcingPipeline.crud.test.tsx` | 10 | CRUD do Pipeline de Sourcing · admin ve os botoes de criar; leitor nao · o botao abre o formulario de projeto novo · formulario invalido nao grava e avisa o motivo … |
| `src/pages/admin/__tests__/Usuarios.test.tsx` | 10 | tela de usuarios e papeis · lista perfil, papel e estado reais; o proprio admin nao pode mexer em si · estado de erro oferece nova tentativa · falha da edge de status nao derruba a lista: mostra  … |
| `src/pages/admin/__tests__/WorkflowAdmin.monitoramento.test.tsx` | 10 | aba de monitoramento de workflows lê o banco · mostra carregando enquanto a consulta não responde · mostra o erro do banco em vez de lista vazia quando a RLS nega o SELECT · mostra vazio honesto quando a consulta volta com zero linhas … |
| `src/pages/admin/__tests__/loginLockouts.test.ts` | 10 | estaBloqueadoAgora · locked_until no futuro conta como bloqueado · locked_until no passado nao conta como bloqueado · locked_until nulo nao conta como bloqueado … |
| `src/pages/catalogo-xbz/__tests__/XbzCarrinhoTab.test.tsx` | 10 | XbzCarrinhoTab · lista os itens na resposta em formato %s, com o total com impostos · carrinho vazio e erro de leitura são telas diferentes · item só com o id não quebra e não habilita gerar pedidos … |
| `src/pages/catalogo-xbz/__tests__/xbzNetworkTrend.test.ts` | 10 | pushTrendSample · ignora leituras duplicadas (mesmo total) · reinicia a janela quando os contadores são zerados · respeita o tamanho máximo da janela … |
| `src/pages/cotacao/__tests__/cotacaoComparadores.test.ts` | 10 | fetchRegisteredQuotes · usa o mesmo recorte do hook: solicitacao + organizacao do usuario · seleciona status e validade para a tela distinguir a cotacao expirada pelo cron · sem organizacao nao consulta o banco, como o hook desabilitado … |
| `src/pages/documentos/__tests__/manifestacaoFiscal.test.tsx` | 10 | DocumentosFiscais - manifestacao do destinatario (fiscal-orchestrator) · chama a edge com action manifest, a chave da nota e chave de idempotencia · nao mostra o botao para quem nao tem o papel exigido · nota %s nao pode ser manifestada … |
| `src/pages/historico/__tests__/drilldownFilter.test.ts` | 10 | filterDrilldownByMonth · traz so as compras do mes clicado do produto selecionado · traz so as compras do mes clicado do fornecedor selecionado · mes sem compra devolve lista vazia … |
| `src/pages/qualificacao/__tests__/requisitoQualificacaoTela.test.tsx` | 10 | aba Requisitos: cadastro e desativação · mostra quanto a nota cobra por tipo, contando só requisito ativo · esconde o requisito desativado até pedirem para mostrar · cadastra requisito novo com os campos normalizados … |
| `src/pages/recebimento/__tests__/recebimentoSync.test.tsx` | 10 | J6-19 - dois conferentes no mesmo pedido · nao apaga a quantidade que o outro recebedor acabou de gravar · grava quando a quantidade no banco e a mesma que a tela abriu · J6-16 - sync offline do recebimento … |
| `src/pages/solicitacoes/__tests__/origemDaSolicitacao.test.ts` | 10 | origem da solicitacao · traduz os dois valores que a receive-os-sync grava · origem nula e solicitacao digitada aqui · origem nova que a tela ainda nao conhece aparece crua, nao some … |
| `src/pages/sourcing/__tests__/RFxDetails.editarEvento.test.tsx` | 10 | RFxDetails — editar evento · grava so o que mudou: evento, lote alterado, lote removido e criterio novo · pesos fora de 100% nao gravam nada · peso antigo em fracao e config em texto nao travam nem sao regravados … |
| `src/tests/integration/contract-validation.test.ts` | 10 | Edge Function Contract Tests · Negotiation Workflow · should pass with valid data · should reject payload without cotacoes … |
| `src/tests/integration/supabase-db.test.ts` | 10 | Supabase: schema versionado nas migrations (sem rede) · as tabelas do fluxo existem em supabase/migrations · approval_workflows declara as colunas esperadas · approval_steps declara as colunas esperadas … |
| `src/tests/security/leilao-reverso-trava-no-banco.test.ts` | 10 | leilão reverso: regras no banco (20261204013000) · cobra valor_lance > 0 por CHECK na tabela · instala o gatilho de lance nas três portas de escrita de licitacao_lances · recusa lance que não melhora o melhor atual, sem confiar no cache de licitacoes … |
| `supabase/functions/_shared/actionUrl.test.ts` | 10 | os formatos reais de producao passam · ausente, nulo e vazio viram null, nao erro · URL absoluta de host de fora e recusada na gravacao · protocolo perigoso e recusado … |
| `supabase/functions/_shared/contratos_tarefas.test.ts` | 10 | api:  · api:  · api: ${nome} -> 422 ${esperado}, nada chega ao banco · api: a recusa lista todos os campos errados de uma vez … |
| `src/components/accessibility/__tests__/skipLinks.test.tsx` | 9 | os links de pular levam a alvos que existem · so oferece conteudo principal e navegacao, sem link morto de busca · todo href de pular aponta para um id que alguma tela declara · cada breakpoint tem exatamente uma navegacao alcancavel … |
| `src/components/compras/__tests__/cotacaoManualCampos.test.tsx` | 9 | CotacaoManualModal entrega os campos que coleta · grava a condicao escolhida por extenso, sem achatar 45 e 60 dias em  · leva validade e observacoes no payload, com o fornecedor do cadastro · nao manda string vazia de validade nem de observacoes … |
| `src/components/compras/__tests__/digitalSignatureCrud.test.tsx` | 9 | DigitalSignature - cancelar, reenviar e vincular contrato · cancela a solicitacao pendente gravando status rejected so se ainda pendente · avisa quando a solicitacao ja nao esta pendente em vez de dizer que cancelou · reenviar renova o prazo, reabre a expirada e nao afirma envio de e-mail … |
| `src/components/compras/__tests__/digitalSignaturePersistida.test.tsx` | 9 | DigitalSignature ? persistencia real · nao afirma validade juridica em lugar nenhum da tela · explica que a solicitacao e a assinatura ficam gravadas no sistema · nao exibe contagem de pendencias no botao do header … |
| `src/components/compras/bulk-operations/__tests__/bulkUndo.test.ts` | 9 | montarSnapshotDeStatus · change-status com destino escolhido guarda o status anterior · change-status sem destino nao gera snapshot (nada mudou) · as cinco acoes de atalho tambem passam a ter desfazer … |
| `src/components/pagamentos/__tests__/threeWayMatch.test.ts` | 9 | compararThreeWayMatch · valores iguais e mesmo fornecedor reconciliam · diferenca de 1 centavo ja e divergencia · diferenca abaixo de 1 centavo nao e divergencia (arredondamento) … |
| `src/components/pedidos/__tests__/comprovantesPagamentoPedido.test.tsx` | 9 | RB-013 · comprovantes de pagamento na OC · sem pagamento confirmado mostra o estado vazio · comprador ve o comprovante, o aviso de enviar e marca como enviado uma vez · enviado nao oferece o botao; aguardando arquivo mostra o motivo e nao oferece envio … |
| `src/components/pedidos/__tests__/detalhesDaOcorrencia.test.ts` | 9 | detalhes da ocorrencia do Estoki · nao repete o que a linha ja mostra em coluna propria · traduz as chaves conhecidas e deduz rotulo para as demais · ordena por chave: o jsonb nao preserva a ordem do payload … |
| `src/components/pedidos/__tests__/pedidoMobileCardA11y.test.tsx` | 9 | PedidoMobileCard - mesmo vocabulario de prazo da lista do desktop · prazo vencido le ATRASADO, como a coluna Saude do SLA do desktop · prazo de hoje le CRITICO e sem previsao le SEM PRAZO · PedidoMobileCard - cartao acessivel pelo teclado (etapa 235) … |
| `src/features/auth/__tests__/activeSession.test.ts` | 9 | registerActiveSession (QA 038) · grava o token curto que o trigger sanitize_session_token nao trunca e guarda o id · atualiza a linha existente em vez de criar outra sessao · cria linha nova quando a guardada nao pertence mais ao usuario … |
| `src/features/auth/__tests__/useAuth.mfa.test.tsx` | 9 | useAuth: segundo fator no login · usuario sem fator entra normalmente (nada de passo extra) · usuario com fator verificado nao conclui o login sem o codigo · codigo errado mantem a sessao retida: revalidar com aal1 nao libera o app … |
| `src/features/documentos/__tests__/nomeArquivoFiscal.test.ts` | 9 | higienizarNomeArquivoFiscal · troca tudo que a edge recusaria por underscore · nao deixa travessia sobreviver ao nome · nunca devolve nome vazio nem iniciado por ponto … |
| `src/hooks/__tests__/useApprovalWorkflow.escalation.test.tsx` | 9 | useApprovalWorkflow · checkEscalations (HK-04 / QA J3-17) · nao marca nenhum workflow como escalado a partir do navegador · nao insere etapa de aprovacao a partir do navegador · a chamada resolve sem erro, so relendo o estado do servidor … |
| `src/hooks/__tests__/useDashboardKPIs.test.tsx` | 9 | useDashboardKPIs — parâmetro da organização · envia organizationId (grupo) como p_organization_id, nunca o tenantId · não chama a RPC sem organização no perfil · useDashboardKPIs — SLA vem da RPC, não de literal … |
| `src/hooks/__tests__/useSourcingWorkflow.registrarProposta.test.tsx` | 9 | calcularTotalProposta · soma preco unitario x quantidade e arredonda a 2 casas · sem lotes usa o total direto; sem nada, zero · registrarProposta … |
| `src/lib/__tests__/exportData.csv.test.ts` | 9 | exportToCSV — números sem formatter · inteiro sai sem casas decimais · inteiro grande usa separador de milhar pt-BR · decimal sai com vírgula e no máximo 2 casas (caso real 67.46268656716418) … |
| `src/lib/__tests__/pedidoPagamento.test.ts` | 9 | RB-008 · regras do pedido de pagamento · fabricado: 50/50 com saldo so apos triagem aprovada (DD-48) · recusa soma diferente de 100% · recusa sinal acima de 50% quando ha saldo de triagem … |
| `src/lib/__tests__/realtime.test.ts` | 9 | padrao antigo (controle) · supabase.channel com nome fixo quebra na segunda montagem · abrirCanalPostgres · nao reaproveita canal ja inscrito ao montar duas vezes … |
| `src/pages/admin/__tests__/CambioCotacoes.test.tsx` | 9 | CambioCotacoes · estado vazio: sem moedas avisa e bloqueia o cadastro · estado vazio de cotacoes explica que nao ha conversao · lista cotacoes com data e taxa formatadas … |
| `src/pages/catalogo-xbz/__tests__/xbzAuditoria.test.ts` | 9 | valorHistoricoLabel · traduz o codigo de pagamento gravado como texto · junta as linhas do status logistico e nao inventa valor para vazio · rotulos … |
| `src/pages/cotacao/__tests__/cotacaoEmAnalise.test.ts` | 9 | motivoBloqueioAnalise · libera a cotação pendente e solta · trata status ausente como pendente · avisa que já está em análise em vez de repetir a gravação … |
| `src/pages/cotacao/__tests__/pedidosDoOrcamento.test.tsx` | 9 | montarResposta · lê número brasileiro e leva o que a pessoa respondeu · em falta, diz o que falta: %o · diz como a peça vem … |
| `src/pages/dashboard/__tests__/ComprasDashboard.vencimento.test.tsx` | 9 | ComprasDashboard — vencimento das urgências · roda no fuso do Brasil (pré-condição do teste) · data_necessidade  · ComprasDashboard — distribuição de SLA … |
| `src/pages/estoque/__tests__/movimentacaoEstoque.test.ts` | 9 | movimentacaoEstoque - acerto de inventario (tipo  · os tipos manuais cabem no CHECK da tabela · separa ajuste de inventario de entrada/saida na referencia · entrada e saida continuam exigindo quantidade positiva … |
| `src/pages/gerar-ordem/__tests__/GerarOrdem.avisoHomologacao.test.tsx` | 9 | GerarOrdem - aviso de homologacao do fornecedor · sem homologacao: avisa e nao bloqueia a emissao · reprovado: avisa e nao bloqueia a emissao · provisorio vencido: avisa a data … |
| `src/pages/pedidos/__tests__/pedidosEstadosDeCarga.test.tsx` | 9 | Pedidos - falha de carga nao vira lista vazia (QA 250) · mostra o erro da consulta e o botao de nova tentativa no lugar da lista · o botao de nova tentativa chama o refetch do hook · sem erro a lista renderiza normalmente … |
| `src/pages/sourcing/__tests__/questionarioRFxTab.test.tsx` | 9 | QuestionarioRFxTab · RFx sem pergunta diz isso, em vez de aba em branco · lista a pergunta com tipo, obrigatoriedade, peso e numero de opcoes · falha de leitura nao vira  … |
| `supabase/functions/process-invoice-idp/filePath.test.ts` | 9 | aceita o caminho que o front grava · QA-023: recusa ponto codificado em percent (o desvio que passava) · QA-023: recusa percent em dupla codificacao e barra codificada · recusa travessia literal, caminho absoluto e barra invertida … |
| `src/components/compras/__tests__/anexosNaoEnviados.test.ts` | 8 | resumoAnexosNaoEnviados · um anexo que falhou sai com nome, quantidade e sem plural · varios anexos somam a quantidade e listam os nomes · sem tenant de upload o motivo e o login, nao o storage … |
| `src/components/compras/__tests__/contratoPedidosVinculados.test.tsx` | 8 | ContractDetailsModal - pedidos vinculados ao contrato · oferece só pedidos do fornecedor e da empresa do contrato ainda não vinculados · grava o vínculo com a empresa do contrato · desvincula pelo id do vínculo … |
| `src/components/compras/__tests__/formulariosRotulos.test.tsx` | 8 | Campos de formulario com nome acessivel (etapa 237) · o modal de cotacao manual associa cada rotulo ao seu campo · nenhum rotulo do modal sobra sem destino · a etapa 1 nomeia os campos, o combobox de produto e o grupo de prioridade … |
| `src/components/compras/__tests__/historicoDoFornecedor.test.ts` | 8 | historicoDoFornecedor · conta e tira media so das cotacoes do fornecedor pedido · acusa preco acima da media historica · acusa preco abaixo da media historica … |
| `src/components/compras/__tests__/matrizAlcadaListasReais.test.tsx` | 8 | DynamicApprovalMatrix mostra pessoas e categorias reais · resolve aprovador, escalação e categoria pelos dados do banco · id sem perfil aparece como nao encontrado, nao como uuid cru · categoria ausente e dita removida; regra sem categoria vale para todas … |
| `src/components/compras/__tests__/orcamentoNaoChecado.test.ts` | 8 | motivoParaNaoEnviarSolicitacao (QA J1-07) · recusa quando a consulta de saldo nao devolveu resposta · recusa quando o centro de custo nao tem saldo · libera quando o orcamento respondeu que ha saldo … |
| `src/components/compras/__tests__/solicitacaoCardSwipeEscreve.test.tsx` | 8 | SolicitacaoCard - acoes do swipe (QA J1-29) · nao oferece Aprovar, Rejeitar ou Arquivar quando nao ha handler que grave · chama o handler real de aprovacao, sem confirmar nada por conta propria · chama o handler real de rejeicao … |
| `src/components/pedidos/__tests__/diferencaDoComprovante.test.ts` | 8 | diferenca entre o pago e o solicitado no comprovante · valores iguais nao geram aviso · pagamento a menor diz quanto falta e quanto foi pedido · pagamento a maior tambem e sinalizado … |
| `src/components/pedidos/__tests__/situacaoDaCompra.test.tsx` | 8 | SituacaoDaCompra · mostra a contagem e por que o saldo está retido · o cartão da triagem segue a conta do banco, e não só o último aviso · encerra só com o motivo; quantidade e valor não saem da tela … |
| `src/features/auth/__tests__/limparCachesPrivados.test.ts` | 8 | limparCachesPrivados (etapa 019) · apaga supabase-storage-cache, onde ficam nota fiscal e contrato baixados · nao apaga asset publico nem o shell da SPA (apagar so deixaria o app lento) · apaga tambem o supabase-rest-cache legado de dispositivos antigos … |
| `src/features/layout/__tests__/AppSidebar.ativo.test.ts` | 8 | AppSidebar / isItemActive (AUT-10) · marca o Dashboard em /compras · marca o Dashboard tambem na raiz, antes do redirect · sobrevive ao href antigo  … |
| `src/features/solicitacoes/hooks/__tests__/useSolicitacoes.solicitante.test.ts` | 8 | filtro  · a consulta filtra por solicitante_id e nao por status · sem o recorte a consulta nao filtra solicitante_id · status e solicitante coexistem quando os dois vem preenchidos … |
| `src/hooks/__tests__/useAccountLockout.test.tsx` | 8 | useAccountLockout — normalizacao do e-mail e limpeza pela sessao · manda o e-mail normalizado para as RPCs de checagem e de tentativa falha · limpa o bloqueio do e-mail da sessao autenticada, e nao o do formulario · mantem o estado bloqueado quando o servidor recusa a limpeza … |
| `src/hooks/__tests__/useApprovalWorkflow.delegacaoEmLote.test.tsx` | 8 | useApprovalWorkflow.createWorkflow — delegacao resolvida em lote (QA-217) · 5 aprovadores + gestor: as 6 consultas saem na MESMA rodada, nao em fila · aprovador repetido na regra nao e consultado duas vezes · gestor que tambem esta na regra e consultado uma vez so … |
| `src/hooks/__tests__/useLimiteAlcada.test.ts` | 8 | calcularLimiteAlcada · sem Matriz e sem centro de custo, vale o legado de mil · Matriz de Alcada abaixo de mil vence o legado · centro de custo mais restritivo que a Matriz vence … |
| `src/hooks/__tests__/useXbzAuditoria.test.ts` | 8 | fetchHistoricoStatusXbz · le so o pedido pedido, do mais novo ao mais antigo · propaga o erro do banco em vez de devolver lista vazia · fetchCarrinhoLogXbz … |
| `src/hooks/__tests__/workflowSemRegraVaiParaDLQ.test.ts` | 8 | QA-073/074 — falha de alçada fica recuperável · sem regra e sem gestor, o item vai para a DLQ em vez de sumir · o aviso diz a consequencia, nao so o motivo tecnico · o retry pela DLQ nao reenfileira o mesmo item (fromDLQ respeitado) … |
| `src/lib/__tests__/devolucaoRastreio.test.ts` | 8 | validarRastreioDevolucao · campos vazios viram null e nao geram erro (todos opcionais) · normaliza: trim na NF, espacos da transportadora e rastreio em maiuscula sem espaco · rejeita NF com caractere invalido ou acima de 30 caracteres … |
| `src/lib/__tests__/invokeEdge.test.ts` | 8 | mensagemDeErroDaEdge · devolve o campo error do corpo da edge, nao a mensagem fixa em ingles · aceita corpo com a chave message quando nao ha error · cai na mensagem do proprio erro quando o corpo nao tem frase util … |
| `src/lib/__tests__/saldoComprometidoFornecedor.test.ts` | 8 | migration do credito comprometido do fornecedor · e a ultima definicao de recalculate_saldo_comprometido, senao o corpo antigo prevalece · nao filtra pedidos por status aberto: recebimento sem pagamento nao libera credito · soma pagamento sem pedido apenas, senao a mesma divida conta duas vezes … |
| `src/pages/admin/__tests__/FilaEventosPanel.test.tsx` | 8 | painel da fila de eventos de integracao · le a fila pelas RPCs de admin, nao pela tabela (RLS sem policy) · mostra o resumo por destino e marca destino com entrega morta como parada · fila vazia nao vira numero inventado … |
| `src/pages/admin/__tests__/dbHealthSnapshot.test.ts` | 8 | dbHealthSnapshot · percentualConexoes soma ativas, ociosas e idle in transaction · limiares de conexao: 70% atencao, 85% critico · wraparound: 50% atencao, 75% critico, nulo nao alerta … |
| `src/pages/admin/__tests__/erpSaudeConexoes.test.ts` | 8 | saudeDasConexoes · devolve lista vazia quando nao ha conexao · conexao desligada fica down, mesmo com sync recente · conexao ligada que nunca sincronizou fica degradada … |
| `src/pages/catalogo-produtos/__tests__/catalogoEspelhoGifts.test.tsx` | 8 | catalogo mostra a idade da copia do Promo Gifts V4 · espelho em dia: diz ha quanto tempo a copia foi atualizada · cron parado: avisa em destaque que custo e estoque podem estar velhos · produto esquecido para tras aparece como segunda linha … |
| `src/pages/catalogo-spot/__tests__/proximaQuantidadeCarrinho.test.ts` | 8 | proximaQuantidadeCarrinho (QA-165 / L03) · soma e subtrai um a um · quantidade ausente conta como 1 (o portal nem sempre informa) · nao desce abaixo de 1 — para zerar existe o botao de remover … |
| `src/pages/cotacao/__tests__/cotacaoBloqueioEdicao.test.ts` | 8 | motivoBloqueioCotacao · libera cotacao nao selecionada em solicitacao ainda em cotacao · bloqueia a cotacao selecionada (preco congelado) · bloqueia toda cotacao quando a solicitacao ja virou pedido … |
| `src/pages/devolucoes/__tests__/DevolucaoRastreioSection.test.tsx` | 8 | DevolucaoRastreioSection · exibe NF, transportadora e rastreio gravados · mostra traco quando nada foi informado e orienta o preenchimento · nao oferece edicao antes da aprovacao … |
| `src/pages/documentos/__tests__/conciliacaoFiscal.test.ts` | 8 | conciliacao de NF-e com pedido · nao casa a nota com pedido de outro fornecedor so porque o valor e igual · deixa sem vinculo quando o valor so existe em pedido de outro fornecedor · nao escolhe quando dois pedidos do mesmo fornecedor tem o mesmo valor … |
| `src/pages/solicitacoes/__tests__/solicitacaoTransicao.test.ts` | 8 | transicaoDeSolicitacaoPermitida (E051) · permite cotar uma pendente e concluir uma em andamento · recusa concluir sem passar por aprovacao · recusa reabrir cancelada, concluida ou rejeitada … |
| `src/pages/solicitacoes/__tests__/solicitacoesKpiEscopo.test.ts` | 8 | indicadoresDaLista — escopo declarado (QA J1-24) · total vem do servidor, nao do tamanho da pagina · pagina parcial declara o escopo do que foi somado na pagina · com tudo carregado nao ha escopo para declarar … |
| `src/pages/sourcing/__tests__/AcessoPortalCard.test.tsx` | 8 | AcessoPortalCard · situação de cada vínculo · não lê convite_hash e gera o link com o token no fragmento · mostra o erro da edge … |
| `supabase/functions/_shared/request_id.test.ts` | 8 | propaga o x-request-id que veio do front · gera um id quando a chamada nao manda o header · gera um id novo quando o header vem vazio ou so com espaco · recusa id que sujaria a linha de log e gera um limpo … |
| `supabase/functions/_shared/xbz_pedido_map.test.ts` | 8 | mapPedido: lê os nomes reais do consultaPedidos (80 campos) · mapPedido: campos de retirada vao para coluna propria · mapPedido: retirada agendada e pronto=true sobrevivem; ausente nao vira false · mapPedido:  … |
| `supabase/functions/_shared/promo-tarefas/contrato.receptor.test.ts` | 8 | lerModoContrato: so aceita avisar e exigir; qualquer outra coisa e off · off: nada muda — corpo fora do contrato ainda entra (como antes da etapa) · avisar: entra, mas o defeito fica no log em vez de sumir · exigir: 422 com o motivo, e a caixa de entrada nao e tocada … |
| `supabase/functions/escalate-solicitacao/recipients.test.ts` | 8 | gerencia: notifica admin e coordinator do tenant, sem vazar outro tenant · gerencia: o proprio autor da acao nao recebe a notificacao · comprador: usa o comprador do pedido quando existe · comprador: sem pedido cai nos buyers do tenant, ignorando outro tenant … |
| `supabase/functions/scim-v2/conformance.test.ts` | 8 | SCIM POST /Users — 201 with SCIM schema and Location header · SCIM GET /Users/:id — 200 with full User representation · SCIM GET /Users — ListResponse envelope conforms to RFC 7644 §3.4.2 · SCIM PATCH /Users/:id — updates displayName via Operations array … |
| `tests-rls/rls-isolation.test.ts` | 8 | RLS · anon isolation (tabelas críticas) · anon não consegue ler linhas de public.%s · anon não consegue inserir em audit_logs · anon não consegue chamar RPC administrativa count_legacy_storage_urls … |
| `src/components/compras/__tests__/bonificacaoRevogar.test.tsx` | 7 | SupplierBonificationsPanel — revogar e reativar · bonificacao ativa oferece Revogar · revogar pede confirmacao antes de gravar · confirmar desliga is_active da linha certa, sem apagar o registro … |
| `src/components/compras/__tests__/bulkDesfazerEExclusao.test.tsx` | 7 | solicitacoes: Desfazer so quando da para voltar · %s: sem botao · lote em que so parte volta: sem botao · rejeitar pendente: o botao aparece e volta para pendente … |
| … +358 linhas — lista completa em `context.json` | | |

## L. Eventos de webhook tratados (contratos com sistemas externos)

| Evento | Arquivo |
|---|---|
| `string` | `supabase/functions/receive-os-sync/index.ts` |

## M. Efeitos colaterais (e-mail, SMS, cobrança, fila — não são idempotentes por padrão)

| Chamada | Arquivo |
|---|---|
| `invoke(` | `src/components/compras/ContractDetailsModal.tsx` |
| `invoke(` | `src/components/compras/DemandPredictionPanel.tsx` |
| `invoke(` | `src/components/compras/NovaSolicitacaoModal.tsx` |
| `invoke(` | `src/components/compras/SupplierRiskAnalysis.tsx` |
| `invoke(` | `src/components/compras/UrgentItemsList.tsx` |
| `invoke(` | `src/components/compras/dashboard/UrgencyDetailsSheet.tsx` |
| `invoke(` | `src/components/notifications/NotificationSettingsPanel.tsx` |
| `sendNotification` | `src/hooks/useApprovalNotifications.ts` |
| `invoke(` | `src/hooks/useSpotIntegration.ts` |
| `invoke(` | `src/hooks/useWebAuthn.ts` |
| `invoke(` | `src/lib/eventosSeguranca.ts` |
| `invoke(` | `src/lib/logger.ts` |
| `slack.com` | `src/pages/admin/AlertSubscriptionsPanel.tsx` |
| `invoke(` | `src/pages/admin/DependencyHealth.tsx` |
| `invoke(` | `src/pages/admin/DeveloperDocs.tsx` |
| `invoke(` | `src/pages/admin/ERPConnections.tsx` |
| `invoke(` | `src/pages/admin/ManutencaoParticoesCard.tsx` |
| `invoke(` | `src/pages/admin/PunchOutCatalogs.tsx` |
| `invoke(` | `src/pages/admin/StorageMigration.tsx` |
| `invoke(` | `src/pages/admin/usuariosAdmin.ts` |
| `invoke(` | `src/pages/admin-telemetria/AdminTelemetria.tsx` |
| `invoke(` | `src/pages/admin-telemetria/simulacaoHelpers.ts` |
| `invoke(` | `src/pages/catalogo-spot/useSpotCatalog.ts` |
| `invoke(` | `src/pages/cotacao/Cotacao.tsx` |
| `invoke(` | `src/pages/documentos/DocumentosFiscais.tsx` |
| `invoke(` | `src/pages/negociacao-ia/NegociacaoIA.tsx` |
| `invoke(` | `src/pages/portal/PortalEntrar.tsx` |
| `invoke(` | `src/pages/sourcing/AcessoPortalCard.tsx` |
| `invoke(` | `src/services/rlsAuditService.ts` |
| `sendEmail` | `supabase/functions/alert-dispatcher/index.ts` |
| `notify` | `supabase/functions/send-push-notification/index.ts` |
| `sendPush` | `supabase/functions/send-push-notification/index.ts` |
| `sendPush` | `supabase/functions/send-push-notification/webpush.ts` |

## N. Regras citadas em comentários do código

| Comentário | Arquivo |
|---|---|
| mora 3-4 níveis abaixo do componente; com o default 2 a regra acusava | `eslint.config.js` |
| no-unused-vars abaixo: nao pode travar o Quality Gate numa PR de dependencia. | `eslint.config.js` |
| Quality Gate nao pode ficar vermelho em toda PR. `^_` marca descarte intencional. | `eslint.config.js` |
| __vitePreload e as libs de compressao. Sem regra propria esses modulos caem | `vite.config.ts` |
| Forms & validation | `vite.config.ts` |
| ficavam invisíveis: "2024-06-15" exibido como 14/06 e "hoje" recusado no prazo | `vitest.config.ts` |
| (createClient no topo do arquivo) quebrava a suite com "supabaseUrl is required". | `vitest.config.ts` |
| * Regras puras do inventario de funcoes com permissao elevada (SECURITY DEFINER). | `src/components/auditoria/securityDefinerDrift.ts` |
| * Funcao com permissao elevada que ninguem aprovou e' o caso grave: ela roda | `src/components/auditoria/securityDefinerDrift.ts` |
| orfa (2 pontos): a primeira e' superficie de ataque nova, a segunda e' apenas | `src/components/auditoria/securityDefinerDrift.ts` |
| Mesma regra do cancelamento individual: pedido só é cancelado com motivo (o banco recusa sem). | `src/components/compras/BulkOperationsPreview.tsx` |
| react-query (src/hooks/useApprovalWorkflow.ts:557-566, dois com limit(500) e | `src/components/compras/BulkPlanningConsole.tsx` |
| Falha de carga nao e lista vazia (mesma regra de src/pages/solicitacoes/Solicitacoes.tsx:293-308). | `src/components/compras/BulkPlanningConsole.tsx` |
| Numeric validation: reject empty/NaN; reject decimals on integer fields | `src/components/compras/CotacaoManualModal.tsx` |
| Cotar MENOS que o pedido e oferta parcial (saldo, lote minimo) e segue | `src/components/compras/CotacaoManualModal.tsx` |
| Check solicitacoes near deadline | `src/components/compras/CriticalAlertsBar.tsx` |
| O historico usado abaixo cobre no maximo 6 meses; recortar no SQL evita | `src/components/compras/DemandPredictionPanel.tsx` |
| Reenviar: nao ha envio de e-mail no sistema; reenviar renova o prazo (e reabre | `src/components/compras/DigitalSignature.tsx` |
| Solicitacoes que entraram na fila de aprovacao sem regra (regra criada depois, | `src/components/compras/DynamicApprovalMatrix.tsx` |
| ou regra gravada por SQL sem `user_id`) ficam sem etapa e ninguem aprova. | `src/components/compras/DynamicApprovalMatrix.tsx` |
| checagem a regra nascia com aprovador em branco e o insert em | `src/components/compras/DynamicApprovalMatrix.tsx` |
| Prazo é um dia, sem hora: só atrasa quando o dia termina. | `src/components/compras/EnhancedPedidoTimeline.tsx` |
| O `required` do HTML bloqueia o submit antes do estado; aqui ele marca o | `src/components/compras/FornecedorModal.tsx` |
| * Status (de UI) cujas colunas apenas exibem cards: arrastar para elas não grava nada. | `src/components/compras/KanbanBoard.tsx` |
| * A solicitacao ja foi gravada e isso continua verdade: o aviso fala apenas dos | `src/components/compras/NovaSolicitacaoModal.tsx` |
| Anexo que nao sobe nao pode passar em silencio: antes o erro ia so para o | `src/components/compras/NovaSolicitacaoModal.tsx` |
| Workflows que entraram na fila sem etapa: a regra de alcada nao existia | `src/components/compras/PendingApprovalsList.tsx` |
| quando a solicitacao foi criada (ou a regra esta sem aprovador). Antes isso | `src/components/compras/PendingApprovalsList.tsx` |
| apenas como mapa de vinculo, nao como fonte de catalogo. | `src/components/compras/PriceComparator.tsx` |
| linhas residuais e nao pode ser uma segunda verdade sobre o mesmo produto. | `src/components/compras/PriceComparator.tsx` |
| * Fornecedores de um produto: SOMENTE LEITURA. | `src/components/compras/ProductSupplierManager.tsx` |
| * Técnicas de gravação do produto (espelho do PIM). Leitura apenas: o preço de | `src/components/compras/ProdutoPersonalizacoes.tsx` |
| PRAZO (entrega <= previsao), nao "quantos ja chegaram". | `src/components/compras/PurchaseClimateWidget.tsx` |
| O indicador "SLA" se chama "Taxa de entrega no prazo", mas o valor era | `src/components/compras/PurchaseClimateWidget.tsx` |
| relacao com prazo: uma operacao com muitos pedidos em transito pontuava | `src/components/compras/PurchaseClimateWidget.tsx` |
| regra do painel de SLA e do relatorio (entrega <= previsao), e sem | `src/components/compras/PurchaseClimateWidget.tsx` |
| Sem `acoes` o comparativo nao mostra Editar/Excluir (somente leitura). */ | `src/components/compras/RankingCotacoes.tsx` |
| Risco geopolitico saiu: o cadastro nao tem pais de origem do fornecedor, e a regra | `src/components/compras/RiskHeatMap.tsx` |
| Falha de leitura nao pode aparecer como "nenhum anexo": a tela | `src/components/compras/SolicitacaoAnexos.tsx` |
| `approval_history` nao pode aparecer como "nenhum fluxo iniciado" -- a tela | `src/components/compras/SolicitacaoCard.tsx` |
| Prazo e data, nao instante: so atrasa depois que o dia do prazo termina. | `src/components/compras/SolicitacaoCard.tsx` |
| swipe passa a existir somente quando ha handler de verdade por tras dela. | `src/components/compras/SolicitacaoCard.tsx` |
| Prazo e data, nao instante: so atrasa depois que o dia do prazo termina. | `src/components/compras/SolicitacaoKanban.tsx` |
| primeiro da lista, apresentado como "Risco Minimo" sem nenhuma base. | `src/components/compras/StrategicQuoteTable.tsx` |
| desligar uma por engano muda numero que o negocio olha. | `src/components/compras/SupplierBonificationsPanel.tsx` |
| aparecia sempre vazio. As cotações reais da solicitaçao trazem preço, prazo | `src/components/compras/SupplierEcosystemSection.tsx` |
| X = pedidos entregues no prazo / pedidos entregues que tinham data de previsao E data de | `src/components/compras/SupplierIntelligenceConsole.tsx` |
| Y = media do desconto dos pedidos que tiveram desconto (hook: averageDiscountMeasured) | `src/components/compras/SupplierIntelligenceConsole.tsx` |
| (antes o eixo Y era `100 - desconto * 2`, formula sem nenhuma fonte, e quem nao tinha SLA | `src/components/compras/SupplierIntelligenceConsole.tsx` |
| * Mostra apenas interacoes registradas de verdade (follow-up do agendador em | `src/components/compras/SupplierInteractionLog.tsx` |
| * Regras puras do prazo de aceite por fornecedor. | `src/components/compras/prazoAceiteFornecedor.ts` |
| e multa: voltar o status, num sentido ou no outro, não desfaz nada disso. | `src/components/compras/bulk-operations/bulkUndo.ts` |
| Item que já estava no destino não precisa (nem deve) voltar: desfazer | `src/components/compras/bulk-operations/bulkUndo.ts` |
| Status que a multa assume: `pending` e `applied` vêm do banco; `waived` e `contested` são gravados pela tela. */ | `src/components/compras/contract/contractPenaltyActions.ts` |
| Multa ainda aberta: pode ser aplicada, dispensada ou contestada. */ | `src/components/compras/contract/contractPenaltyActions.ts` |
| Só a multa lançada à mão pode ser excluída; a automática (atraso) fica como histórico e se dispensa. */ | `src/components/compras/contract/contractPenaltyActions.ts` |
| Atualiza só multa em aberto; RLS que nega devolve 0 linhas, então 0 linhas vira erro explícito. */ | `src/components/compras/contract/contractPenaltyActions.ts` |
| Pagamentos em aberto onde a multa pode ser lançada: os do pedido da multa ou, sem pedido, os do fornecedor do contrato. */ | `src/components/compras/contract/contractPenaltyActions.ts` |
| `guard_solicitacao_escrita` recusa com 42501 quem não pode alterar a linha. | `src/components/compras/dashboard/UrgencyDetailsSheet.tsx` |
| RLS filtra a linha em silêncio (0 linhas, sem erro) quando o usuário não pode alterá-la. | `src/components/compras/dashboard/UrgencyDetailsSheet.tsx` |
| * Resolves the effective deadline for a pending approval step. | `src/components/compras/pending-approvals/deadlineFallback.ts` |
| 1. `stepPrazoLimite`   — deadline set directly on the step | `src/components/compras/pending-approvals/deadlineFallback.ts` |
| 2. `workflowPrazoLimite` — deadline inherited from the parent workflow | `src/components/compras/pending-approvals/deadlineFallback.ts` |
| suposto: nao existe coluna de homologacao em `fornecedores`, a regra DD-43 | `src/components/compras/pending-approvals/pendingApprovalsData.ts` |
| Prazo em dias: lead time contratado, prazo cadastrado ou media cotada. */ | `src/components/compras/price-comparator/priceComparatorHelpers.ts` |
| Prazo medio de entrega cadastrado no fornecedor. */ | `src/components/compras/price-comparator/priceComparatorHelpers.ts` |
| Conformidade de prazo ainda nao e coletada por este fluxo. */ | `src/components/compras/price-comparator/priceComparatorHelpers.ts` |
| Media apenas das cotacoes com preco conhecido. */ | `src/components/compras/price-comparator/priceComparatorHelpers.ts` |
| * Monta a comparacao de precos usando somente dado existente: preco contratado | `src/components/compras/price-comparator/priceComparatorHelpers.ts` |
| Entregues no prazo / entregues (null sem entrega registrada). */ | `src/components/compras/sla-analysis/slaAnalysisData.ts` |
| Entregues no prazo / pedidos com previsao ja vencida (null sem amostra). */ | `src/components/compras/sla-analysis/slaAnalysisData.ts` |
| Media de dias entre emissao e entrega; cai para o prazo cadastrado. */ | `src/components/compras/sla-analysis/slaAnalysisData.ts` |
| Conformidade media apenas dos fornecedores com amostra. */ | `src/components/compras/sla-analysis/slaAnalysisData.ts` |
| * Taxa de entrega no prazo (%) de um conjunto de pedidos, ou `null` quando não | `src/components/compras/sla-analysis/slaAnalysisData.ts` |
| * A regra é a MESMA de `buildSupplierSLAData`: só entra no cálculo o pedido que | `src/components/compras/sla-analysis/slaAnalysisData.ts` |
| tem `data_entrega` **e** `data_previsao`; está no prazo quando a entrega não | `src/components/compras/sla-analysis/slaAnalysisData.ts` |
| passou da previsão. Pedido sem previsão não vira "no prazo" nem "atrasado" — | `src/components/compras/sla-analysis/slaAnalysisData.ts` |
| taxa de entrega de cada fornecedor do ranking. Mantendo a regra neste módulo, | `src/components/compras/sla-analysis/slaAnalysisData.ts` |
| prazo de hoje ja aparecia como risco de atraso. | `src/components/compras/solicitacao/SolicitacaoFormSteps.tsx` |
| B3-478: o limite de aprovacao automatica vem do banco (Matriz de Alcada + | `src/components/compras/solicitacao/SolicitacaoFormSteps.tsx` |
| * Limite efetivo de aprovacao automatica, vindo de `useLimiteAlcada` (mesma | `src/components/compras/solicitacao/SolicitacaoReviewStep.tsx` |
| (radar / barras / prazo / donut de score) em recharts 3. | `src/components/compras/visual-comparador/VisualComparadorChartsHarness.tsx` |
| Rota registrada apenas quando `import.meta.env.DEV` e verdadeiro. | `src/components/compras/visual-comparador/VisualComparadorChartsHarness.tsx` |
| A tela só deve passar true quando não há filtro em uso: o último filtro usado | `src/components/filtros/SavedFiltersMenu.tsx` |
| (useAccountFilters) é do usuário e não pode ser atropelado pelo padrão. | `src/components/filtros/SavedFiltersMenu.tsx` |
| * J11-16/J11-19/J11-27: regra unica de aceite do lance, usada tanto pelo | `src/components/licitacoes/ReverseAuctionRoom.tsx` |
| primeiro tick) porque e' ele que bloqueia o envio, nao apenas o texto. | `src/components/licitacoes/ReverseAuctionRoom.tsx` |
| ele o prazo entra na validacao, senao a tela so reavaliaria em novo input. | `src/components/licitacoes/ReverseAuctionRoom.tsx` |
| Permission Section */} | `src/components/notifications/NotificationSettingsPanel.tsx` |
| mesma regra do Three-Way Match para a aba onde a decisao acontece. | `src/components/pagamentos/AvisoConferenciaDocumentos.tsx` |
| * Nada e bloqueado: compra com frete ou desconto tem valor de nota diferente do | `src/components/pagamentos/AvisoConferenciaDocumentos.tsx` |
| pedido e o Financeiro precisa poder pagar. O que nao pode e pagar sem saber. | `src/components/pagamentos/AvisoConferenciaDocumentos.tsx` |
| * RB-008: somente leitura do status que o Finance devolve. Aprovar, pagar e | `src/components/pagamentos/PagamentoDetailModal.tsx` |
| outro clique abatiu antes, este UPDATE encontra 0 linhas e cai no estorno. | `src/components/pagamentos/PagamentoDetailModal.tsx` |
| 0 linhas sem erro tem de disparar o MESMO estorno que um erro dispara. | `src/components/pagamentos/PagamentoDetailModal.tsx` |
| O estorno barrado pela RLS tambem devolve 0 linhas sem erro: sem esta | `src/components/pagamentos/PagamentoDetailModal.tsx` |
| Tab Status (RB-008: somente leitura) */} | `src/components/pagamentos/PagamentoDetailModal.tsx` |
| e interativo e nao deve entrar na ordem de tabulacao. | `src/components/pagamentos/PagamentoMobileCard.tsx` |
| Vencimento/Pagamento e Valor */} | `src/components/pagamentos/PagamentoMobileCard.tsx` |
| lugar onde nao muda decisao nenhuma (QA J7-30). A regra fica aqui, pura, para | `src/components/pagamentos/threeWayMatch.ts` |
| Desconto é de Compras; o Financeiro encerra sem desconto. */ | `src/components/pedidos/OcorrenciasFornecedorPedido.tsx` |
| Resolvida pelo aviso do Estoque: Compras ainda pode combinar um desconto. | `src/components/pedidos/OcorrenciasFornecedorPedido.tsx` |
| vazio ou invalido continua caindo no "Prazo invalido". | `src/components/pedidos/PedidoMobileCard.tsx` |
| Prazo e Valor */} | `src/components/pedidos/PedidoMobileCard.tsx` |
| recusa nao pode existir apenas no log do Postgres: Compras precisa ver, na propria OC, se o saldo | `src/components/pedidos/TriagemRecebimentoCard.tsx` |
| Basic IP validation | `src/components/security/BlockedIPsPanel.tsx` |
| Basic IP validation | `src/components/security/IPWhitelistPanel.tsx` |
| Fix MFA: erro de leitura nao pode virar "Inativo". Com o portao do login | `src/components/security/MFASettings.tsx` |
| Admin bypasses all permission checks | `src/components/security/PermissionGate.tsx` |
| Check single permission | `src/components/security/PermissionGate.tsx` |
| Dias inteiros até o vencimento; negativo quando já passou. */ | `src/components/security/secretRotation.ts` |
| segredo entra sem prazo e a funcao de aviso nunca o alcanca. | `src/components/security/secretRotation.ts` |
| * Funcao pura que decide QUEM aprova uma solicitacao e, quando a regra manda subir | `src/features/aprovacoes/alcadaSolicitacao.ts` |
| * Substitui a regra provisoria de 06/12 (papel unico "administrador" aprova qualquer | `src/features/aprovacoes/alcadaSolicitacao.ts` |
| acima de R$ 50.000         Coordenador + diretor, com no minimo 3 cotacoes anexadas | `src/features/aprovacoes/alcadaSolicitacao.ts` |
| Fornecedor nao homologado: segue a regra existente (DD-43) e nao e decidido aqui. | `src/features/aprovacoes/alcadaSolicitacao.ts` |
| Sem resposta do Coordenador neste prazo, sobe ao diretor. */ | `src/features/aprovacoes/alcadaSolicitacao.ts` |
| Compra de evento (limite proprio de auto-aprovacao). */ | `src/features/aprovacoes/alcadaSolicitacao.ts` |
| Fornecedor homologado? Nao homologado segue a regra DD-43 (nao decidida aqui). */ | `src/features/aprovacoes/alcadaSolicitacao.ts` |
| DD-135 nao define subida por prazo acima de R$ 50.000. | `src/features/aprovacoes/alcadaSolicitacao.ts` |
| A regra manda subir agora? */ | `src/features/aprovacoes/alcadaSolicitacao.ts` |
| Para quem sobe (null se a decisao nao escala por prazo). */ | `src/features/aprovacoes/alcadaSolicitacao.ts` |
| Instante em que a subida vence (null se nao escala por prazo). */ | `src/features/aprovacoes/alcadaSolicitacao.ts` |
| solicitacoes. Corrigir uma delas deixava as outras abertas, entao a regra mora | `src/features/aprovacoes/decidirSolicitacao.ts` |
| * Duas decisoes de negocio embutidas, as duas deliberadas: | `src/features/aprovacoes/decidirSolicitacao.ts` |
| caso em que a alcada subiu de nivel porque o prazo estourou. | `src/features/aprovacoes/decidirSolicitacao.ts` |
| `guard_solicitacao_escrita` recusa com 42501 quem nao pode alterar a linha. | `src/features/aprovacoes/decidirSolicitacao.ts` |
| A RLS filtra a linha em silencio (0 linhas, sem erro) quando nao pode alterar. | `src/features/aprovacoes/decidirSolicitacao.ts` |
| Um cache que não apaga não pode impedir os outros de apagar. | `src/features/auth/limparCachesPrivados.ts` |
| verificado: o login ainda nao terminou e o app nao deve renderizar. | `src/features/auth/hooks/AuthContext.ts` |
| atalho de superusuario do admin nao pode atravessar essa fronteira. | `src/features/auth/hooks/useAuth.tsx` |
| degradando como sempre degradou (papel nulo barra apenas as rotas com | `src/features/auth/hooks/useAuth.tsx` |
| função com a regra da edge lendo o arquivo da edge. | `src/features/documentos/nomeArquivoFiscal.ts` |
| reimplementa o formulario com regra propria. | `src/features/exportacao/estadoPedidoExportacao.ts` |
| * Etapa E181: exportacao de dado de negocio so por pedido registrado. | `src/features/exportacao/pedidoDeExportacao.ts` |
| num clique tirava o dado do sistema sem dono, sem prazo e sem quem responda | `src/features/exportacao/pedidoDeExportacao.ts` |
| O botao so libera o pedido com um motivo escrito (minimo util para quem le depois). */ | `src/features/exportacao/pedidoDeExportacao.ts` |
| * Decide para onde o botão de link de uma notificação deve levar. | `src/features/layout/destinoNotificacao.ts` |
| * Devolve `null` quando há mais de `limite` ids distintos: nesse caso o recorte | `src/features/layout/destinoNotificacao.ts` |
| Emojis de uso comum em conversa de negocio; o emoji vai como texto na propria mensagem. */ | `src/features/layout/components/chat/ChatArea.tsx` |
| * Lista de referencia usada apenas quando o cadastro de fornecedores responde vazio. | `src/features/layout/components/sla-settings/SupplierThresholdConfig.tsx` |
| Sem cadastro carregado (ou lista vazia) a tela nao pode ficar em branco: cai na | `src/features/layout/components/sla-settings/SupplierThresholdConfig.tsx` |
| * Regra de ciclo de vida da exclusao de pedido. | `src/features/pedidos/exclusaoPedido.ts` |
| * Regra única de transição de status de pedido. | `src/features/pedidos/statusTransitions.ts` |
| pedido cancelado seria mudança de regra de negócio e exigiria migration; não é | `src/features/pedidos/statusTransitions.ts` |
| Update status with transition validation | `src/features/pedidos/hooks/usePedidos.ts` |
| Validação de orçamento | `src/features/solicitacoes/hooks/useSolicitacoes.ts` |
| 'aprovada' (hoje por um limite fixo no banco); criar o workflow nesse caso deixa uma | `src/features/solicitacoes/hooks/useSolicitacoes.ts` |
| RLS filtra a linha em silêncio (0 linhas, sem erro) quando o usuário não pode alterá-la. | `src/features/solicitacoes/hooks/useSolicitacoes.ts` |
| registro de quem decidiu nem de qual valor foi autorizado. A regra mora em | `src/features/solicitacoes/hooks/useSolicitacoes.ts` |
| decidiu. Decisão de alçada vai item por item pela mesma regra das outras | `src/features/solicitacoes/hooks/useSolicitacoes.ts` |
| passa pelo MESMO mapa de transicao da acao individual e o que nao pode mudar | `src/features/solicitacoes/hooks/useSolicitacoes.ts` |
| * Este módulo tem a regra; a tela e o hook ficam ao lado. | `src/features/sourcing/questionario.ts` |
| `user_id`. Ler so `user_id` fazia a regra existir e o workflow nascer com | `src/hooks/approvalAprovadores.ts` |
| Por que a solicitacao entrou na fila sem regra de alcada nem gestor de CC. */ | `src/hooks/approvalWorkflowTypes.ts` |
| Economia da solicitação: estimado - aprovado, nunca negativa (mesma regra de metrics.savings). */ | `src/hooks/executiveDashboardDerive.ts` |
| true = entregue no prazo; null = sem previsão ou sem entrega (não entra na conta). */ | `src/hooks/executiveDashboardDerive.ts` |
| O "atual" e o "anterior" saem da mesma tabela, com a mesma regra; sem pedido na | `src/hooks/executiveDashboardDerive.ts` |
| * Limite (R$) por pedido abaixo do qual a compra conta como cauda longa. | `src/hooks/executiveDashboardDerive.ts` |
| isso virava `locked: false`, entao derrubar a RPC (rede, permissao, 500) | `src/hooks/useAccountLockout.ts` |
| Mesmo limite de `record_failed_login`: cinco falhas seguidas bloqueiam a | `src/hooks/useAccountLockout.ts` |
| Consulta que falha (rede, permissao, RPC fora do ar) nao e' bloqueio: | `src/hooks/useAccountLockout.ts` |
| o limite cheio -- sem isso a UI imprimia "undefined tentativa(s)". | `src/hooks/useAccountLockout.ts` |
| * Registra no banco a solicitacao que ficou sem regra de alcada nem gestor de | `src/hooks/useAlcadaSemRegra.ts` |
| conserto de quem ve a regra na matriz mas continua sem pendencia em | `src/hooks/useAlcadaSemRegra.ts` |
| * F-023 fix: replaced setInterval deadline-polling with Realtime subscription | `src/hooks/useApprovalNotifications.ts` |
| Business logic lives in focused sub-hooks: | `src/hooks/useApprovalWorkflow.ts` |
| Falha de leitura nao pode virar "nada pendente" (QA 251): os fetches abaixo | `src/hooks/useApprovalWorkflow.ts` |
| O nome e complemento: sem ele o card ainda mostra numero, valor e prazo. | `src/hooks/useApprovalWorkflow.ts` |
| recuperavel pelo painel de DLQ em /aprovacoes assim que existir regra | `src/hooks/useApprovalWorkflow.ts` |
| Fica pendente em /aprovacoes para o admin criar a regra e reprocessar | `src/hooks/useApprovalWorkflow.ts` |
| Regra com `id` no lugar de `user_id` (gravada por SQL/backfill) gerava | `src/hooks/useApprovalWorkflow.ts` |
| A regra existe mas nao tem aprovador utilizavel: sai da contagem de | `src/hooks/useApprovalWorkflow.ts` |
| Rule/delegation mutations | `src/hooks/useApprovalWorkflow.ts` |
| Entregues no prazo | `src/hooks/useBuyerPerformanceData.ts` |
| null = faixa aberta (sem limite superior) */ | `src/hooks/useCatalogoPim.ts` |
| origem da regra, ex: 'spot_customization' */ | `src/hooks/useCatalogoPim.ts` |
| Quem congela dado fiscal na OC (NCM, IPI, codigo do fornecedor) nao pode | `src/hooks/useCatalogoPim.ts` |
| eles a referencia difere). Filtrar so por produto com `limit: 1` congelava | `src/hooks/useCatalogoPim.ts` |
| quando a RLS barra, o UPDATE/DELETE devolve 0 linhas, e isso vira aviso de permissao. | `src/hooks/useCategorias.ts` |
| Baseado em deadline absoluto: imune a throttling de aba em background. | `src/hooks/useCooldown.ts` |
| SLA vem de RPC propria (get_compras_sla_metrics). Falha aqui nao pode | `src/hooks/useDashboardKPIs.ts` |
| ciclo. `reposicao` (fornecedor manda peca nova) e `reembolso`/`desconto_futuro` (o item | `src/hooks/useDevolucoes.ts` |
| reposicao/reembolso/desconto: nada volta ao estoque da empresa. | `src/hooks/useDevolucoes.ts` |
| Devolucao que ja gerou credito nao pode ser apagada: a FK de | `src/hooks/useDevolucoes.ts` |
| criacao; mescla com `mesclarFotos` para nao estourar o limite por item. | `src/hooks/useDevolucoes.ts` |
| So vai quando o prazo mudou. */ | `src/hooks/useEditarEventoSourcing.ts` |
| % de entregas no prazo (data_entrega <= data_previsao); null sem entrega medida. */ | `src/hooks/useExecutiveDashboardData.ts` |
| % de entregas no prazo (data_entrega <= data_previsao); null sem entrega medida. */ | `src/hooks/useExecutiveDashboardData.ts` |
| CNPJ validation helper | `src/hooks/useFornecedores.ts` |
| o papel nao pode escrever, por isso todo update confere `.select('id')`. | `src/hooks/useHomologacaoFornecedor.ts` |
| (quem chama não pode tratar falha como "zero dependentes"). | `src/hooks/useLicitacoes.ts` |
| * Limite efetivo da aprovacao automatica, lido das mesmas fontes que o gatilho | `src/hooks/useLimiteAlcada.ts` |
| Menor `valor_min` entre as regras ativas; null = nenhuma regra ativa. */ | `src/hooks/useLimiteAlcada.ts` |
| De onde veio o limite que venceu. */ | `src/hooks/useLimiteAlcada.ts` |
| O fator ja esta verificado no auth: o espelho e historico e nao pode | `src/hooks/useMFA.ts` |
| derrubar o cadastro — mas tambem nao pode sumir em silencio. | `src/hooks/useMFA.ts` |
| QA-034: geracao de backup codes removida. Era 8 caracteres com apenas 4 de | `src/hooks/useMFA.ts` |
| Check if MFA is required for this session | `src/hooks/useMFA.ts` |
| checagem no login e nao pode chamar este hook (ele depende de useAuth). | `src/hooks/useMFA.ts` |
| O desconto que vale: o combinado, só nas peças que são pagas. O banco calcula. */ | `src/hooks/usePedidoOcorrencias.ts` |
| Check if user has specific permission | `src/hooks/usePermissions.ts` |
| * Personalizacao disponivel para um produto: SOMENTE LEITURA do PIM. | `src/hooks/usePersonalizacoesDoProduto.ts` |
| * Prefetch keys must match the live query keys used by feature hooks so that | `src/hooks/usePrefetch.ts` |
| * Vinculo produto <-> fornecedor: SOMENTE LEITURA em compras. | `src/hooks/useProdutoFornecedores.ts` |
| * `docs/agentes/catalogo-e-fornecedores.md:19` e a regra do dono: o Promo Gifts | `src/hooks/useProdutoFornecedores.ts` |
| `sincronizar-produtos-gifts`. Somente leitura: cadastro e preço de personalização | `src/hooks/useProdutoPersonalizacoes.ts` |
| sem `range`), que e o que os consumidores que usam apenas `categorias` | `src/hooks/useProdutos.ts` |
| Leitura apenas: o cadastro/edição de produto vive no PIM (Promo Gifts V4). | `src/hooks/useProdutos.ts` |
| Media do desconto das LINHAS de item com desconto (campo antigo, usado em outras telas). */ | `src/hooks/usePurchaseHistory.ts` |
| Media do desconto por PEDIDO com desconto; `null` = nenhum pedido teve desconto. */ | `src/hooks/usePurchaseHistory.ts` |
| PEDIDOS distintos que tiveram desconto (denominador de `averageDiscountMeasured`). */ | `src/hooks/usePurchaseHistory.ts` |
| Os agregados de SLA e desconto sao contados por PEDIDO, nao por linha de item: | `src/hooks/usePurchaseHistory.ts` |
| Check browser notification permission | `src/hooks/useRealPushNotifications.ts` |
| Devolve true SOMENTE quando ha subscription no navegador E ela foi | `src/hooks/useRealPushNotifications.ts` |
| Request browser notification permission | `src/hooks/useRealPushNotifications.ts` |
| tables MUST be scoped to the active tenant to prevent cross-tenant leakage. | `src/hooks/useRealtimeSubscription.ts` |
| Limit to maxItems | `src/hooks/useRecentlyViewed.ts` |
| Fetch rate limit logs (admin only) | `src/hooks/useSecurityLogs.ts` |
| Mesma regra de `portal_enviar_proposta`: aberto, dentro do prazo e sem ser leilao. */ | `src/hooks/useSourcingWorkflow.ts` |
| Apenas `valid`/`winning` entram no ranking — `rejected`/`withdrawn` nao sao oferta viva. | `src/hooks/useSourcingWorkflow.ts` |
| Preco e prazo por lote das propostas do evento (`sourcing_response_items`). */ | `src/hooks/useSourcingWorkflow.ts` |
| para quem nao pode escrever, e o toast de sucesso seria mentira. | `src/hooks/useSupplierQualification.ts` |
| quando o papel nao pode escrever, e o toast de sucesso seria mentira. | `src/hooks/useSupplierQualification.ts` |
| sem erro quando o papel nao pode escrever, e o toast de sucesso seria mentira. | `src/hooks/useSupplierQualification.ts` |
| Linha do tempo de um pedido XBZ, lida de `xbz_pedido_status_history` (somente leitura). */ | `src/hooks/useXbzAuditoria.ts` |
| Auditoria das escritas no portal XBZ, lida de `xbz_carrinho_log` (somente leitura, mais recentes primeiro). */ | `src/hooks/useXbzAuditoria.ts` |
| * Tempo máximo (ms) que o cliente espera pelo `xbz-proxy`. O portal da XBZ é | `src/hooks/useXbzIntegration.ts` |
| * Ações seguras para repetir automaticamente: são somente-leitura na XBZ, logo | `src/hooks/useXbzIntegration.ts` |
| e aplica rate limit por conta. | `src/hooks/useXbzIntegration.ts` |
| uma chamada ao portal e aproximava o rate limit. | `src/hooks/useXbzIntegration.ts` |
| métrica direta de risco de rate limit e de latência percebida. | `src/hooks/useXbzIntegration.ts` |
| * Envolve `callXbz` com backoff exponencial, mas **apenas** para ações | `src/hooks/useXbzIntegration.ts` |
| Other shortcuts in the app that the user must NOT collide with. */ | `src/lib/clearFiltersShortcut.ts` |
| Must use at least one modifier — single letter shortcuts would fire while typing. | `src/lib/clearFiltersShortcut.ts` |
| * Regra unica de abatimento de credito de devolucao em pagamento. | `src/lib/creditoFornecedor.ts` |
| caso em que o abatimento deve ser abortado ANTES de debitar o credito. | `src/lib/creditoFornecedor.ts` |
| Somente transicoes diretas: quitar um pagamento `pendente` passa pela | `src/lib/creditoFornecedor.ts` |
| aprovacao, que e uma decisao de alcada e nao pode ser pulada aqui. | `src/lib/creditoFornecedor.ts` |
| tem de ser respeitada na hora de oferecer o abate. Sem validade = nao expira. | `src/lib/creditoFornecedor.ts` |
| * `true` quando o dia do prazo ja terminou (depois das 23:59:59.999 locais). | `src/lib/dateUtils.ts` |
| * Prazo e uma data, nao um instante: `isPast(meia-noite do dia do prazo)` | `src/lib/dateUtils.ts` |
| marcava "Atrasado" no proprio dia do prazo. Atrasado so a partir do dia | `src/lib/dateUtils.ts` |
| fornecedor aceitava 1 de 2 peças. Aqui ficam a regra de cálculo e a validação, | `src/lib/devolucaoAceite.ts` |
| * Soma fotos novas às já salvas no item, limitando ao máximo por item (a triagem documenta o | `src/lib/devolucaoFotos.ts` |
| * Nunca lanca: auditoria nao pode derrubar login ou logout do usuario. | `src/lib/eventosSeguranca.ts` |
| * Mesma regra da tela: delega ao formatador canonico (`lib/utils.ts`) para | `src/lib/exportData.ts` |
| "Edge Function returned a non-2xx status code". A frase de negócio que a | `src/lib/invokeEdge.ts` |
| 2. Pior, e é correção de negócio: risco de fornecedor e histórico de preço | `src/lib/janelaAnalitica.ts` |
| * Prazo do card no Kanban de solicitacoes. | `src/lib/kanbanSla.ts` |
| * A regra antiga media a IDADE do card em horas e pintava de vermelho acima de | `src/lib/kanbanSla.ts` |
| 72h / amarelo acima de 48h, ignorando `data_necessidade` -- o unico prazo que o | `src/lib/kanbanSla.ts` |
| com o prazo estourado, e um pedido sem urgencia esperando 4 dias ficava vermelho | `src/lib/kanbanSla.ts` |
| cotada, aprovada e produzida: com prazo em 48h o pedido ja vai atrasar para | `src/lib/kanbanSla.ts` |
| Vence hoje ou amanha: o pedido ja nao sai no prazo. */ | `src/lib/kanbanSla.ts` |
| * Matriz de Kraljic (`category_strategies`): vocabulário e validação do formulário. | `src/lib/kraljic.ts` |
| apenas e o app nao pode abrir. | `src/lib/mfaSessao.ts` |
| * Teto de linhas para listagem que NÃO pode paginar. | `src/lib/paginacao.ts` |
| é pior que uma consulta grande. Mas deixar a consulta sem limite nenhum faz a | `src/lib/paginacao.ts` |
| * Fetch all rows from a Supabase table, bypassing the 1000-row default limit. | `src/lib/paginatedFetch.ts` |
| Erro de validação para mostrar ao comprador, ou null se as parcelas passam. */ | `src/lib/pedidoPagamento.ts` |
| Texto do status de uma parcela vista pelo Supply (somente leitura). */ | `src/lib/pedidoPagamento.ts` |
| * Aqui o topico NAO pode mudar: ele e o endereco que une os participantes | `src/lib/realtime.ts` |
| * Então: tenta com o recorte; se e somente se a resposta for esse erro de | `src/lib/rpcEmpresaFilter.ts` |
| * Qualquer outro erro (permissão, rede, 42501) sobe sem retry: silenciar isso | `src/lib/rpcEmpresaFilter.ts` |
| - Acrescenta `ellipsis` (default: "…") somente quando houve truncamento. | `src/lib/safeDisplay.ts` |
| Se o ellipsis já não cabe, apenas trunca sem sufixo. | `src/lib/safeDisplay.ts` |
| * Trunca uma string em no máximo `maxUnits` UTF-16 code units SEM quebrar | `src/lib/safeTruncate.ts` |
| (organização `promobrindes`, dados na Europa). Regra da casa: nenhuma | `src/lib/sentryPrivacidade.ts` |
| * Limite conhecido: a máscara reconhece FORMATO (e-mail, CPF, telefone, token, | `src/lib/sentryPrivacidade.ts` |
| não é reconhecido — por isso mensagem de erro não deve carregar nome. | `src/lib/sentryPrivacidade.ts` |
| sistemas e não tem limite de taxa por projeto (isso é do plano Business). | `src/lib/sentryPrivacidade.ts` |
| * - O MESMO erro sai no máximo `tetoRepeticao` vezes enquanto a aba estiver | `src/lib/sentryPrivacidade.ts` |
| - Erros DIFERENTES saem no máximo `tetoTotal` vezes por janela; a janela zera | `src/lib/sentryPrivacidade.ts` |
| Limite de assinaturas lembradas; acima disso a aba para de enviar. */ | `src/lib/sentryPrivacidade.ts` |
| exporta o proprio hook que usa a regra de transicao daqui, e isso fechava um | `src/lib/solicitacoesHelpers.ts` |
| sem as colunas novas. Mesma regra de `public.quantidade_a_comprar`: +3% em | `src/lib/solicitacoesHelpers.ts` |
| Posicao no eixo Y (urgencia pelo prazo), em %. */ | `src/lib/solicitacoesHelpers.ts` |
| dias ou mais no rodape). Item sem prazo fica numa faixa neutra, no meio. | `src/lib/solicitacoesHelpers.ts` |
| validação dos formulários. `savings_tracker.actual_saving` é coluna GERADA | `src/lib/sourcingPipeline.ts` |
| false quando o header de IP nao chegou -- a decisao nao pode barrar nada. */ | `src/lib/supabaseRpc.ts` |
| a tela usava ids inventados ('xbz', 'stricker'...) e nenhuma regra chegava ao | `src/lib/supplierSlaRules.ts` |
| Threshold efetivo do fornecedor: regra propria > global; null quando desativado. */ | `src/lib/supplierSlaRules.ts` |
| frase de negocio. | `src/lib/unicidadeCadastro.ts` |
| exibia 14/06 para "2024-06-15" e recusava "hoje" no prazo de entrega. | `src/lib/utils.ts` |
| * Dias de calendario ate uma data de prazo: hoje = 0, ontem = -1, amanha = 1. | `src/lib/utils.ts` |
| se abria o painel -- a mesma solicitacao aparecia no prazo de manha e vencida | `src/lib/utils.ts` |
| Validacao pura do grafo de etapas de um template de workflow (sem Supabase, testavel). | `src/lib/workflowEtapas.ts` |
| Regra vem do motor: supabase/functions/workflow-engine/index.ts busca o no 'start' com | `src/lib/workflowEtapas.ts` |
| * Limite do rascunho aceito pelo Zapp na rota de entrada | `src/lib/zappWeb.ts` |
| Sem data de previsao nao existe prazo: inventar `hoje` fazia todo pedido sem | `src/pages/acompanhamento/AcompanhamentoHelpers.ts` |
| Prazo e data, nao instante: so atrasa depois que o dia do prazo termina | `src/pages/acompanhamento/AcompanhamentoHelpers.ts` |
| (`isPast` na meia-noite marcava atrasado no proprio dia do prazo). | `src/pages/acompanhamento/AcompanhamentoHelpers.ts` |
| Guardas de lista: o painel vive dentro do HealthDashboard e nao pode | `src/pages/admin/CronHeartbeatsPanel.tsx` |
| Operações Suportadas:** apenas \`select\`. \`insert\`, \`update\`, \`delete\` e | `src/pages/admin/DeveloperDocs.tsx` |
| **Validação Rigorosa:** Shared utilities para validação de esquemas \`zod\` em Edge Functions e chamadas RPC. | `src/pages/admin/DeveloperDocs.tsx` |
| **Filtro por Tenant:** Cada query no banco de dados deve incluir implicitamente ou explicitamente o \`tenant_id\` do usuário logado. | `src/pages/admin/DeveloperDocs.tsx` |
| * Somente leitura. Lista as sessões PunchOut gravadas por punchout-setup e | `src/pages/admin/PunchOutSessionsPanel.tsx` |
| Guarda de lista: o painel vive dentro do HealthDashboard e nao pode derrubar a | `src/pages/admin/WebhookEventsPanel.tsx` |
| Dialog de Adicionar/Editar Regra SoD | `src/pages/admin/WorkflowAdmin.tsx` |
| … +392 linhas — lista completa em `context.json` | |
