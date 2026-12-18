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
- **RBAC:** Controle de acesso baseado em perfis (Admin, Coordenador, Comprador, Financeiro, Viewer).
- **Audit Log:** Rastreabilidade total de ações críticas via `auditService`.
- **MFA (TOTP):** ativo no projeto Supabase (`mfa_totp_enroll_enabled` e `mfa_totp_verify_enabled` = true); o
  cadastro fica em `/seguranca`.
- **Passkeys:** o cadastro funciona e guarda a credencial, mas **o login por passkey está desativado**: a
  verificação da assinatura no servidor não foi escrita (`supabase/functions/webauthn-authenticate/index.ts:184`,
  que falha fechado de propósito), e o WebAuthn nativo do Supabase está desligado no projeto
  (`mfa_web_authn_enroll_enabled` e `mfa_web_authn_verify_enabled` = false). Use e-mail/senha.
- **Account Lockout (aplicado pelo navegador):** 5 falhas / 15 min → bloqueio de 1h, com o estado no banco
  (`is_account_locked`, `record_failed_login`, `clear_login_lockout`). A checagem é feita pelo cliente **antes**
  de chamar o login, então quem chama a API de autenticação direto não é barrado por ela: o hook de servidor
  `hook_password_verification_attempt` existe no banco mas está **desligado** no projeto
  (`hook_password_verification_attempt_enabled` = false) e não há captcha (`security_captcha_enabled` = false).
- **CSP & Headers:** Configurações rígidas de segurança no `index.html`.

### ⚡ Desenvolvimento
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
Status: sistema em produção ativa com evolução contínua (veja `DOCS/pendencias/_indice.md` para o catálogo de pendências e `docs/pendencias/` para detalhes).
