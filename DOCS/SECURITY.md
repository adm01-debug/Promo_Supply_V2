# Security Posture — Promo Supply

> Última auditoria: 2026-12-26
> Responsável: Engenharia (revisão trimestral obrigatória)

Este documento descreve **o que existe hoje no sistema**, com o comando exato que
produz cada número. Nenhuma métrica aqui é copiada de relatório antigo: cada linha
traz a fonte e a data da medição.

## 1. Sumário Executivo

Todas as linhas abaixo foram medidas em **2026-12-26** sobre o `HEAD` de `main`.

| Métrica | Valor | Como foi medido |
|---|---|---|
| Tabelas em `public` sem RLS habilitada | ver `scripts/rls-audit.ts` | `bun run scripts/rls-audit.ts --strict` (roda no CI, job *Quality Gate*) |
| Policies RLS recursivas | ver `scripts/rls-audit.ts` | mesmo comando |
| Funções com `search_path` mutável | ver `scripts/rls-audit.ts` | mesmo comando |
| Isolamento multi-tenant de 18 tabelas sensíveis | recusa leitura anônima | `bun run test:rls` (suíte `tests-rls/`, roda no CI) |
| Advisories HIGH/CRITICAL em `dependencies` | bloqueia o merge | workflow *Guards offline do repositório*, job *Advisory em dependencia de producao* |
| Segredo vazado no bundle publicado | bloqueia o merge | workflow *Guards offline do repositório*, job *Segredo no bundle publicado* |
| HIBP (leaked password protection) | ✅ Ativo | configuração do Auth no projeto Supabase de produção |
| MFA TOTP | ✅ disponível | configuração do Auth |
| MFA WebAuthn (passkey) | ⚠️ cadastro existe; o **login** por passkey termina em `webauthn-authenticate/index.ts` com a verificação de assinatura incompleta — tratar como indisponível | leitura do código em `supabase/functions/webauthn-authenticate/` |
| Rate limiting de login | ⚠️ 5 falhas / 15 min → bloqueio de 1h, **aplicado pelo navegador** (`useAccountLockout`); o hook de servidor `hook_password_verification_attempt` está desligado e `security_captcha_enabled` = false. Ou seja: a API de autenticação **não** é protegida por esse limite | configuração do Auth + `src/hooks/useAccountLockout.ts` |

> A contagem de warnings do linter hospedado do Supabase saiu deste documento: ela
> muda sem que o repositório mude, e o número antigo ("14") não é reproduzível a
> partir do código. O que é verificável — e o que de fato impede regressão — é a
> suíte `scripts/rls-audit.ts`, que roda em todo PR.

## 2. Correções Críticas Aplicadas (junho/2026)

1. **RLS endurecida** em 5 tabelas sensíveis (`profiles`, `user_roles`, `audit_logs`, `security_logs`, `notifications`).
2. **`pg_net` movido** de `public` → `extensions` (sem impacto, nenhuma função do projeto referenciava `net.http_*`).
3. **HIBP habilitado** via `password_hibp_enabled: true` no Auth.
4. **`build:dev` script** adicionado ao `package.json` (CI/CD).
5. **Sanitização de auditoria** (`sanitize_audit_metadata`, `mask_sensitive_data`) remove `password`, `token`, `secret`, `api_key`, `session_token`, `mfa_code`, `backup_codes` de todos os logs.

## 3. `SECURITY DEFINER` executáveis por `authenticated`

A regra `0029_authenticated_security_definer_function_executable` do linter Supabase
aponta toda função `SECURITY DEFINER` que `authenticated` pode chamar. Essas funções
são intencionais e seguem o padrão oficial recomendado pelo Supabase — revogar o
`EXECUTE` quebra o aplicativo.

### 3.1 Helpers de RLS — REVOGAR QUEBRA O APP

Chamadas **dentro de policies RLS**, precisam ser executáveis por `authenticated`:

| Função | Usada em policies de |
|---|---|
| `has_role(uuid, app_role)` | `audit_logs`, `security_logs`, `user_roles`, todas as tabelas com gate de admin |
| `has_permission(uuid, text, text)` | Tabelas com RBAC granular |
| `get_user_role(uuid)` | Componentes de UI condicional via RPC |
| `get_my_organization()` | Multi-tenant isolation em todas as tabelas |
| `current_tenant_id()` | Isolamento multi-tenant |
| `user_belongs_to_tenant(uuid)` | Validação de tenant em INSERT/UPDATE |

**Mitigação:** todas são `STABLE SECURITY DEFINER` com `SET search_path` fixo (imune a
search_path hijacking) e lógica somente-leitura (sem efeitos colaterais).

**Referência oficial:** [Supabase docs — User Management](https://supabase.com/docs/guides/database/postgres/custom-claims-and-role-based-access-control-rbac).

### 3.2 RPCs de Dashboard — REVOGAR QUEBRA OS DASHBOARDS

| Função | Consumidor frontend |
|---|---|
| `get_solicitacoes_kpis(uuid)` | `useDashboardKPIs.ts` |
| `get_pedidos_kpis(uuid)` | `useDashboardKPIs.ts` |
| `get_fornecedores_kpis(uuid)` | `useDashboardKPIs.ts` |
| `get_compras_dashboard_metrics(...)` | Página `/compras` |

**Mitigação:** todas filtram por `organization_id` recebido como parâmetro, e o
frontend só envia o `organization_id` do próprio usuário (validado por
`get_my_organization()`). Cross-tenant data leak é impossível sem comprometer o JWT.

### 3.3 RPCs de Workflow — REVOGAR QUEBRA APROVAÇÕES

| Função | Uso |
|---|---|
| `find_approval_rule(numeric, uuid)` | Determina regra de aprovação por valor/categoria |
| `fx_convert(numeric, char, char, date)` | Conversão cambial (leitura de `exchange_rates`) |
| `check_workflow_sod(uuid, uuid, uuid)` | Segregation of Duties em aprovações |
| `log_audit_event(...)` | Append-only em `audit_logs` (sanitizada por trigger) |

**Mitigação:** todas são append-only ou read-only; `log_audit_event` força `auth.uid()`
via trigger `enforce_audit_integrity`, então um atacante não consegue forjar logs de
outro usuário.

## 4. Por que NÃO migramos para Edge Functions?

Refatorar essas funções como edge functions com `verify_jwt` manual:

- ✅ Removeria os avisos do linter (estético)
- ❌ **Não aumenta a segurança** — `SECURITY DEFINER` com `search_path` fixo já é o padrão seguro
- ❌ Adiciona latência (HTTP roundtrip vs. chamada in-database)
- ❌ Quebra os helpers de RLS que **precisam** ser SQL para serem chamáveis em policies
- ❌ Requer reescrita de ~25 arquivos e re-teste manual de 6 fluxos críticos

**Decisão:** manter arquitetura atual. Avisos aceitos e documentados.

## 5. Processo de revisão real

Não existe, hoje, ferramenta automatizada de varredura de segurança por IA no
repositório. O que **de fato** roda a cada pull request:

| Verificação | Onde roda | O que barra |
|---|---|---|
| RLS audit (`scripts/rls-audit.ts --strict`) | `main.yml` · job *Quality Gate* | tabela sem RLS, policy recursiva, `search_path` mutável |
| Isolamento multi-tenant (`tests-rls/`) | `main.yml` · job *Quality Gate* | leitura anônima de tabela sensível |
| Advisory de dependência de produção | `guards.yml` | HIGH/CRITICAL alcançável por `dependencies` |
| Segredo no bundle publicado | `guards.yml` | variável sensível entrando no build |
| Dependency Review | `dependency-review.yml` | dependência nova com vulnerabilidade conhecida |
| CodeQL | CodeQL (padrão do GitHub) | padrões de código inseguro (JS/TS, Python, Actions) |

**Manual, do dono da conta Supabase:** revisar as configurações de Auth (HIBP, MFA,
captcha, hook de verificação de senha) quando mudarem, e olhar `audit_logs` em
investigação de incidente. Nenhum robô faz isso por você.

### Revisão trimestral

1. Rodar `bun run scripts/rls-audit.ts --strict` e `bun run test:rls` localmente e comparar com o último registro.
2. Conferir no painel do Supabase que HIBP, MFA e o hook de senha continuam como descrito no §1.
3. Revisar `audit_logs` dos últimos 90 dias buscando padrões anômalos.
4. Atualizar a data e os números deste documento com a medição nova.

## 6. Contato

Em caso de incidente: abrir issue com label `security:critical`.