# ADR 0002: Estratégia de Autenticação e Autorização

**Status:** Aceito (revisado em 26/12/2026 para descrever o mecanismo que existe no código)
**Data original:** 2026-05-16
**Revisão:** E182 — papéis, tabelas e componentes conferidos no HEAD

## Contexto e Problema

O sistema exige controle de acesso rigoroso: Solicitante, Comprador, Aprovador e Administrador veem coisas
diferentes, e o isolamento entre organizações (multi-tenant) é obrigatório.

## Decisões

### 1. Supabase Auth

Supabase Auth mantém o ciclo de vida do usuário (cadastro, login, MFA, recuperação de senha), com Google
OAuth e passkeys (WebAuthn — cadastro em `src/components/security/PasskeyManager.tsx`, verificação COSE na
edge `webauthn-authenticate`).

### 2. Papéis: tabela `user_roles` + enum `app_role`

O papel **não** fica em `user_metadata`. A fonte da verdade é:

* `public.app_role` — enum no banco. Valores: `admin`, `coordinator`, `buyer`, `finance`, `viewer`
  (`20251216162747_….sql:56`), mais `diretor` e `assistente` acrescentados pela migration
  `20261213260000_app_role_diretor_assistente.sql` (papéis da alçada de solicitação revisada em 13/12/2026).
* `public.user_roles` — uma linha por (usuário, papel) (`20251216162747_….sql:59`). Um usuário pode ter mais
  de um papel.
* `public.has_role(uid, papel)` — a função que as policies de RLS chamam.

O front espelha o enum em `src/features/auth/types/authRoles.ts` (`AppRole`), com uma divergência conhecida e
documentada: `supplier` existe no front e **não** está no enum do banco.

### 3. RLS por tenant e por papel

Toda tabela em `public` tem RLS (171/171 no inventário de dezembro). As policies combinam:

* **tenant:** o isolamento entre organizações usa as funções de tenant (`tenant_in_my_group`, `organization_id`);
* **papel:** via `public.has_role(auth.uid(), 'papel'::app_role)`.

A régua automática é o job `Quality Gate (Lint, Typecheck, RLS Audit)` do `.github/workflows/main.yml`, que
roda `scripts/rls-audit.ts --strict` e a suíte `tests-rls/rls-isolation.test.ts`.

### 4. Controle de acesso na interface

* **Por rota:** `<ProtectedRoute requiredRole="…">` em `src/routes/AppRoutes.tsx`. No HEAD de 26/12/2026 são
  **49 rotas** com papel declarado.
* **Dentro da página:** `src/components/security/PermissionGate.tsx` e o hook `src/hooks/usePermissions.ts`
  para esconder botões, campos e ações.

Os papéis **não são hierárquicos**: não existe "Administrador > Gerente > Comprador". Cada policy e cada rota
lista os papéis que aceita; ser `admin` não concede automaticamente o que uma policy escrita só para `buyer`
concede.

### 5. Auditoria

`public.audit_logs` (particionada por mês) registra logins, aprovações e alterações de dados.

## Consequências

* **Positivas:** o papel mora no banco, então a policy e a tela leem a mesma verdade; RLS impede vazamento
  entre tenants mesmo se a aplicação esquecer um filtro.
* **Negativas:** overhead de avaliação das policies; papel novo exige migration no enum **e** atualização de
  `authRoles.ts`.

## Alternativas consideradas

* **Papel em `user_metadata` do JWT:** rejeitado — o usuário pode alterar metadata e o token fica defasado
  até expirar.
* **Autorização só na aplicação:** rejeitado — um `select` esquecido vira vazamento entre organizações.