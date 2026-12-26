# Runbook: Rollback de Migração

> Modelo. Duplicar como `supabase/rollbacks/<timestamp>_revert_<slug>.sql` e preencher **antes** do merge
> da migration. Reescrito em 26/12/2026 (etapa E184) para descrever o processo que o repositório tem de
> fato — a versão anterior mandava usar `supabase--linter` e anunciar em `#eng-ops`, nenhum dos dois
> existente.

## Identificação

- **Migration:** `supabase/migrations/<timestamp>_<slug>.sql`
- **Reversão:** `supabase/rollbacks/<timestamp>_revert_<slug>.sql` (mesmo timestamp)
- **Autor:** <@handle> · **Data:** YYYY-MM-DD
- **Risco:** Baixo · Médio · Alto
- **Janela recomendada:** até <N>h após a aplicação

## O que a migration faz (1 parágrafo)

<efeito no schema, em português claro>

## Impacto em produção

- Tabelas tocadas: `...`
- Policies alteradas: `...`
- Funções/triggers alterados: `...`
- Downstream a reverter junto (frontend / edge functions): `...`

## Por que a reversão fica fora de `supabase/migrations/`

`supabase/rollbacks/` existe justamente para não colidir com o histórico aplicado. O guard
`scripts/ci/check-migrations-unicas.unit.mjs` reprova arquivo que colide em versão dentro de
`migrations/` e manda movê-lo para `rollbacks/`. Hoje a pasta tem 136 arquivos `*_revert_*.sql`
que servem de modelo real.

## Como reverter

### 1. SQL de reversão

Arquivo em `supabase/rollbacks/`, com o mesmo timestamp da migration. Header obrigatório:

```sql
-- Reversao da etapa ...: devolve <objetos> ao estado anterior a <migration>.sql
-- NAO e' aplicada automaticamente: fica fora de supabase/migrations/ de proposito.
-- Aplicar somente se a migration precisar ser desfeita.
```

Corpo na ordem inversa da migration (`DROP POLICY`, `DROP TRIGGER`, `ALTER TABLE ... DROP COLUMN`,
`DROP FUNCTION`).

### 2. Aplicar a reversão em produção

A única porta de entrada para DDL em produção é o workflow
`.github/workflows/aplicar-migration-prod.yml` (`workflow_dispatch`), com dois campos:

- `migration` — caminho do arquivo (a reversão precisa estar **na `main`**: o job recusa rodar com
  arquivo que não esteja lá);
- `confirmacao` — digitar `APLICAR`.

O job faz: validação da entrada → exigência de estar na `main` → **fotografia do estado antes** → aplicação
em transação única → registro no ledger (`schema_migrations`) → **fotografia do estado depois**.
Fotografia antes e depois é o que permite provar o que a reversão mudou.

### 3. Reverter código

- `git revert <sha>` da PR que trouxe a migration e o código dependente.
- Se houver edge function afetada: `.github/workflows/deploy-edge-functions.yml`.
- Frontend: o merge em `main` dispara o deploy; conferir que subiu.

### 4. Validação pós-reversão

- [ ] `bun run test:rls` (suíte de isolamento de RLS — ver `main.yml`, job `unit-integration-tests`)
- [ ] `node scripts/ci/audit-prod.mjs` — auditoria de produção com o que o repositório oferece
- [ ] Abrir as telas afetadas e confirmar que carregam
- [ ] Conferir no banco que os objetos realmente voltaram (a fotografia "depois" do workflow)

## Dados a preservar

Se a reversão destrói coluna, exportar antes:

```sql
COPY (SELECT * FROM public.<tabela>) TO STDOUT WITH CSV HEADER;
```

## Comunicação

Não existe canal `#eng-ops`. O aviso é **ao dono, na mesma conversa em que a migration foi autorizada**,
antes de disparar o workflow, e o resultado é reportado no fim com o link do run.

## Postmortem (depois da reversão)

- Causa raiz:
- Sinal que disparou a reversão:
- Ação preventiva: