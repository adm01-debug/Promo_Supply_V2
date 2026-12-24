# Auditoria das 1.176 branches remotas — nenhum trabalho de agente perdido

Data: 25/12/2026 · Main auditada: `7c9591cbd`

## Método

Comparação **arquivo a arquivo por blob SHA**, não por mensagem de commit nem por
`git merge-base`. Para cada branch não mergeada, cada arquivo alterado desde o
ancestral comum foi comparado contra `origin/main:<caminho>`:

| Resultado | Significado |
|---|---|
| `igual` | byte a byte idêntico ao da main — já incorporado |
| `DIFF` | os dois lados têm o arquivo — precisa inspeção manual |
| `FALTA` | arquivo só existe na branch — trabalho novo |
| `DEL` | arquivo existe na main e não na branch — a main é mais nova |

Este método foi o mesmo que derrubou a falsa impressão de que 339 tags guardavam
trabalho perdido (ver `VARREDURA_TAGS_VEREDITO_261225.md`).

## Inventário

| Prefixo | Branches | Situação |
|---|---|---|
| `pr/*` | 1.069 | Prova byte a byte na PR #1368: todas incorporadas ou obsoletas |
| `origin-arquivo/*` | 84 | Fotos de resgate de 23/12 já cobertas pelas tags `arquivo/*` |
| `claude/*` | 8 | Auditadas abaixo |
| `copilot/*` | 8 | Auditadas abaixo |
| `resgate/*` | 5 | Auditadas abaixo |
| `contexto` | 1 | Gerada pelo `contexto.yml`; `docs/contexto/**` é ignorado pelo git por desenho |
| `main` | 1 | Linha base |

Total: **1.176**.

## As 13 branches de agente (não cobertas pela #1368)

Todas de 23–24/12, todas construídas sobre a main daquele momento. Resultado:

### Sem trabalho perdido — a main concluiu ou superou

| Branch | Veredito | Prova |
|---|---|---|
| `claude/ci-catracas-de-qualidade-261223-1837` | **Incorporada** | Entrou como #1360. O `guards.yml` da branch **não tem** o passo `check-ciclos-import`; a main tem — a main é mais nova |
| `claude/feat-homologacao-checklist-fornecedor-261223-2105` | **Superada** | Entrou como #1379. O `useHomologacaoFornecedor.ts` da branch usa `as never`; a main usa `TablesInsert<'fornecedor_homologacao_checklist'>` com comentário explicativo (mais novo) |
| `claude/fix-drift-apply-migration-261223-1837` | **Incorporada** | Entrou como #1376. A migration `20261230130000` é idêntica; o `ledger.json` da branch só não tem as entradas posteriores |
| `claude/fix-integridade-pedido-itens-261223-1837` | **Incorporada** | Entrou como #1377. A migration `20261230140000` é idêntica ao da main |
| `claude/fix-orcamento-centavos-edicao-261223-1252` | **Incorporada** | Entrou como #1348. `Orcamentos.tsx` e o teste são idênticos |
| `claude/security-privilegios-banco-261223-1837` | **Incorporada** | A migration `20261231093000` é idêntica |
| `copilot/chore-sonda-barramento-kit-261223-2250` | **Incorporada** | Workflow e docs idênticos |
| `copilot/feat-homologacao-checklist-261224-0435` | **Superada** | Mesma feature da #1379. O teste da branch calcula o provisório em milissegundos; a main usa datas de calendário — exatamente o bug corrigido na #1384. A branch carrega a versão **bugada** |
| `copilot/fix-baseline-secdef-261223-0740` | **Incorporada** | Entrou como #1346. Só a migration `20261223130000` (índice do cron) difere, e ela foi **aposentada** na #1351 |
| `copilot/fix-cron-execute-grant-261223-1930` | **Incorporada** | Entrou como #1361 |
| `copilot/fix-indice-cron-owner-261223-1400` | **Incorporada** | Entrou como #1351 (aposentadoria da migration do índice) |
| `copilot/fix-secdef-scan-fk-exposed-261223-2130` | **Incorporada** | Entrou como #1366, e a #1383 depois a destravou para produção |
| `copilot/prova-bus-ponte-tarefas-261223-2000` | **Incorporada** | Relatório idêntico (entrou como #1362) |
| `copilot/security-privilegios-banco-261224-0420` | **Incorporada** | Duplicata da `claude/security-privilegios-banco` |

Todas as `ledger.json` marcadas `DIFF` são o mesmo padrão: a branch tem as mesmas
entradas da main **menos** as que entraram depois. Nunca o contrário.

### Trabalho novo legítimo, em PR aberta

| Branch | PR | Situação |
|---|---|---|
| `claude/security-truncate-default-acl-261224-1847` | **#1386** | Migration `20270101090000` ainda **não está na main**. Correção real, medida em produção (abaixo). PR de outro agente — respeitada como somente leitura |
| `claude/fix-scanner-fecha-alerta-261225-1855` | **#1393** | Minha: gatilho de `updated_at` nas tabelas de homologação |

### Obsoletas

| Branch | Por quê |
|---|---|
| `resgate/*` (5) | O `aplicar-migration-prod.yml` da branch tem **29 linhas**; o da main tem **291** — a branch é uma foto muito antiga |
| `origin-arquivo/recuperado-*` (84) | Fotos de resgate; o conteúdo está coberto pelas 441 tags e pelo bundle da Release `arquivo-tags-2026-12-25` |

## Por que a #1386 importa — medido em produção em 25/12

```
pg_default_acl (schema public, tabelas, papel postgres):
  {postgres=arwdDxtm/postgres, authenticated=arwdDxtm/postgres, service_role=arwdDxtm/postgres}
                                                          ^^^^^^^^ 'D' = TRUNCATE
```

O `authenticated` continua nascendo com `D` (TRUNCATE) em **toda tabela nova**.
Consequência medida: depois da #1378 (que revogou TRUNCATE de 133 objetos), já
havia **2 objetos de volta** com TRUNCATE para `authenticated` — exatamente as
duas tabelas criadas pela `20261231160000` (RB-020).

**TRUNCATE não passa por RLS no Postgres.** Uma policy perfeita não impede um
usuário logado de esvaziar a tabela. A #1378 revogar objeto a objeto é um
retrato; a #1386 é a trava que fecha o furo na origem.

## Lacuna encontrada na #1386

A migration não tem arquivo de rollback em `supabase/rollbacks/`. O validador
(`check-migrations-unicas.unit.mjs`) não o exige, mas o padrão do repo é ter —
das migrations recentes de ACL, só ela não tem. Sugerido, para a branch dona:

```sql
-- Reversao de 20270101090000_truncate_fora_do_default_acl.sql.
-- Devolve o DEFAULT ACL que a migration tirou. Idempotente.
alter default privileges for role postgres in schema public
  grant truncate on tables to authenticated;
alter default privileges for role postgres in schema public
  grant truncate on tables to anon;
```

(Os objetos já existentes **não** voltam com TRUNCATE pelo rollback de propósito:
reconceder TRUNCATE a 135 tabelas de uma vez seria pior que a situação original.)

## Conclusão

**Nenhum trabalho de agente de IA está perdido.** Das 1.176 branches remotas,
duas carregam trabalho novo e ambas estão em PR aberta (#1386 e #1393). As
demais estão incorporadas, superadas por versões mais novas na main, ou são
fotos de resgate já cobertas pelo bundle das 441 tags.