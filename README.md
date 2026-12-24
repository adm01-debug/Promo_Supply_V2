# Welcome to your Lovable project

## 📑 Promo Supply - Gestão de Compras

Promo Supply é um sistema completo de gestão de compras, fornecedores e contratos empresariais, focado em eficiência, transparência e blindagem operacional.

### 🚀 Tecnologias
- **Vite** + **React** + **TypeScript**
- **Tailwind CSS** + **shadcn/ui**
- **Supabase** (Auth, DB, Storage, Edge Functions)
- **TanStack Query** (Caching & State)
- **i18next** (Multi-idioma: PT-BR, EN, ES)
- **Framer Motion** (Animações fluidas)

### 🛠️ Estrutura do Projeto
- `src/components`: Componentes modulares e reutilizáveis
- `src/pages`: Páginas da aplicação e dashboards
- `src/features`: Domínios de negócio (aprovacoes, cotacoes, pedidos, solicitacoes, layout, etc.) com seus componentes e lógica
- `src/hooks`: Lógica de negócio e integração com API em hooks customizados
- `src/lib`: Utilitários, configurações de segurança e helpers globais
- `supabase`: Esquema do banco de dados, migrações e funções de borda
- `DOCS/`: Central de documentação técnica detalhada

### 📘 Documentação Técnica
Para uma compreensão profunda da arquitetura, padrões de código e decisões técnicas, consulte:
- [Guia de Arquitetura](./DOCS/ARCHITECTURE_GUIDE.md) - Mapa de pastas, fluxo de dados e contratos de API.
- [Guia de Excelência de Engenharia](./DOCS/ENGINEERING_EXCELLENCE.md) - Padrões de segurança, performance e UX.
- [Decisões de Arquitetura (ADRs)](./DOCS/ADR/) - Histórico de decisões críticas do projeto.

A documentação também está disponível dentro do sistema no painel administrativo.


### 🔒 Segurança e Compliance
- **RBAC:** Controle de acesso baseado em perfis — são **7** no enum `public.app_role` (medido em
  23/12/2026): `admin`, `coordinator`, `buyer`, `finance`, `viewer`, `diretor`, `assistente`.
- **Audit Log:** Rastreabilidade total de ações críticas via `auditService`.
- **MFA (TOTP):** ativo no projeto Supabase (`mfa_totp_enroll_enabled` e `mfa_totp_verify_enabled` = true); o
  cadastro fica em `/seguranca`.
- **Passkeys:** cadastro **e login** funcionam. A verificação criptográfica da assinatura roda no servidor
  (`supabase/functions/webauthn-authenticate/index.ts:190` chama `verifyAssertion` de
  `supabase/functions/_shared/webauthn_verify.ts`, com testes em `_shared/webauthn_verify_test.ts`); foi a
  PR #1063 que a implementou e reativou o botão de login.
- **Account Lockout (aplicado pelo navegador):** 5 falhas / 15 min → bloqueio com backoff exponencial a cada
  novo bloqueio (1, 2, 4, 8, 16 min, **teto de 30 min** — `record_failed_login`), com o estado no banco
  (`is_account_locked`, `record_failed_login`, `clear_login_lockout`). A checagem é feita pelo cliente **antes**
  de chamar o login, então quem chama a API de autenticação direto não é barrado por ela: o hook de servidor
  `hook_password_verification_attempt` existe no banco mas está **desligado** no projeto
  (`hook_password_verification_attempt_enabled` = false) e não há captcha (`security_captcha_enabled` = false).
- **CSP & Headers:** Configurações rígidas de segurança no `index.html`.

### ⚡ Desenvolvimento

**Antes de rodar qualquer coisa, leia:** `cp .env.example .env` e preencha com as credenciais do projeto
Supabase oficial (`lmypcdfsrgfftzhxawao`). **Não existe banco local e não há desvio:** o `.env` aponta para
**PRODUÇÃO**, então `bun run dev`, `npm run test:rls` e o E2E falam com o banco de produção — diagnóstico ali
é só leitura. O `.env` não é versionado (`.gitignore`); só `.env.example` entra no repo, e este repo é público.

```sh
# Instalação
bun install

# Execução (Dev)
bun run dev

# Build (Produção)
bun run build

# Testes
bun run test
```

### 🌍 Internacionalização
O sistema detecta automaticamente o idioma do navegador, persistindo a preferência do usuário no `localStorage`.

---
Status: sistema em produção ativa com evolução contínua (veja `docs/pendencias/_indice.md` para o catálogo de pendências e `docs/pendencias/` para detalhes).
