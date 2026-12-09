# Branches `claude/*` sem merge: auditoria de 09/12/2026

Objetivo: provar, byte a byte, que nenhum trabalho de outra sessão ficou preso
numa branch. Método: para cada branch remota `origin/claude/*` não ancestral da
`main` (squash-merge nunca torna a branch ancestral, então ancestralidade não
serve), comparar o **hash do blob** de cada arquivo tocado pela branch contra o
mesmo caminho na `main`.

- blob igual → conteúdo já está na `main`, nada a resgatar;
- blob diferente ou caminho ausente → inspeção manual do diff.

Executado com a `main` em `4bc2a60b` (merge da #999) mais o squash da #997.

## Resultado: nenhuma perda

### 1. Conteúdo idêntico na `main` (todos os arquivos, exceto `AGENTS.md`)

Descartar a branch não perde nada. `AGENTS.md` difere em todas porque carrega a
contagem de migrations, que muda a cada PR.

| Branch | Arquivos |
| --- | --- |
| `conserta-lockfiles-gate-agents-261209-0950` | 22/22 |
| `chore-baseline-tabelas-legadas-071207-1400` | 2/2 |
| `chore-migration-workflow-dlq-071207-1155` | 2/2 |
| `ci-rls-tests-061206-2310` | 2/2 |
| `fix-alertas-high-drift-fk-261208-1500` | rollbacks iguais; migration superada (ver §3) |
| `fix-fk-pai-raiz-not-valid-081208-1755` | 2/2 |
| `fix-guard-orfao-conta-teste-091209-1640` | 4/4 |
| `fix-numeracao-sequencial-261207-1200` | 2/2 |
| `fix-paridade-falso-positivo-091209-2300` | 2/2 |
| `fix-politica-fk-resolved-by-081208-2125` | 1/1 |
| `fix-prova-xbz-tenant-091209-1150` | 1/1 |
| `fix-registra-ledger-091209-1635` | 2/2 |
| `fix-rls-approval-workflows-261207-0027` | 2/2 |
| `fix-secdef-drift-prova-091209-1100` | 2/2 |
| `fix-stale-alerts-zumbi-070612-0030` | 1/1 |
| `fix-telemetry-cold-start-261208-1140` | 1/1 |
| `fix-trava-orcamento-update-261207-0032` | 4/4 |
| `infra-edge-varre-orfas-061206-2130` | 1/1 |
| `integra-resgate-supply-261209-0120` | 0 arquivos (nada a transportar) |

### 2. Migration renumerada e integrada

A versão é PK do ledger; duas PRs podem nascer com a mesma e a que entra depois
precisa renomear. Nos dois casos abaixo o conteúdo é o mesmo e o comentário da
`main` registra a renumeração.

| Branch | Nasceu como | Entrou como |
| --- | --- | --- |
| `fix-cron-expiracao-duplicado-061206-2330` | `20261206280000_remove_cron_expiracao_duplicado.sql` | `20261209000000_remove_cron_expiracao_duplicado.sql` (PR #867) |
| `fix-cron-duplicado-e-stale-orfao-07120300` | idem | idem |

### 3. Superado pela `main` (a `main` tem versão mais nova e completa)

Nenhum resgate faz sentido: trazer a branch regrediria o código.

| Branch | Arquivo | Por que a `main` é melhor |
| --- | --- | --- |
| `security-rls-approval-workflows-07121230` | `20261207123000_rls_approval_workflows_exige_papel.sql` | a `main` resolve o mesmo furo em `20261207030000_approval_workflows_escrita_por_papel.sql`, com policies separadas de INSERT/UPDATE e trigger de guarda; a branch só reescreve o `WITH CHECK` da policy `ALL` |
| `feat-politica-fk-medium-low-081208-1735` | `20261208190000_politica_explicita_em_toda_fk_sem_cascata_cego.sql` | a `main` grava `resolved_by` e o rastro de autorização; a branch não |
| `fix-alertas-high-drift-fk-261208-1500` | `20261208170000_fecha_inventario_secdef_e_fk_de_pai_raiz.sql` | a `main` tem o caminho `NOT VALID` para órfão pré-existente e o contador de constraints não validadas; a branch abortaria no primeiro órfão |
| `fix-alertas-que-nao-fecham-091209-0930` | `20261209140000_alerta_que_vira_obsoleto_fecha_sozinho.sql` | a `main` herda um `tenant_id` real na prova (a coluna é `NOT NULL`); a branch insere sem tenant e falharia |
| `fix-alertas-que-nao-fecham-091209-0930` | `src/pages/admin/alertRunbooks.ts` | a `main` cita a migration `20261209160000`, que é o estado real |
| `infra-edge-varre-orfas-071206-0630` | `.github/workflows/deploy-edge-functions.yml` | comentário mais completo (mesma lógica) |
| `feat-deep-links-notificacoes-071206-0500` | `src/pages/contratos/Contratos.tsx` | a branch remove a prop `contratos` do `DigitalSignature`; a `main` mantém — remover perderia o vínculo contrato→assinatura |
| `feat-pedido-pagamento-rb008-261206-1917` | `src/hooks/usePagamentos.ts`, teste e `automation.config.json` | a branch devolve `createPagamento` ao Supply; o RB-008 tirou a criação de pagamento do Supply de propósito e `supplySoPedePagamento.test.ts` é a guarda |

Sobre a RB-008: 27 dos 31 arquivos já estão idênticos na `main`
(`pedidoPagamento.ts`, `useSolicitarPagamento.ts`, `SolicitarPagamentoDialog`
em `src/components/pedidos/`, o kit `_shared/promo-tarefas/*`, a migration
`20261207010000_supply_pede_pagamento_ao_finance.sql` e o
`process-outbox/destino.ts`). Só os três acima divergem, e divergem porque a
`main` avançou.

### 4. Trabalho novo desta sessão (não é resgate)

`claude/feat-price-comparator-pim-091209-2030` (PR #1000),
`claude/fix-alerta-xbz-pago-sem-debito-091209-2100` (PR #995) e
`claude/infra-ledger-automatico-091209-2200` (PR #996).

## Conclusão

Nenhuma branch `claude/*` fora da `main` contém trabalho que não exista na
`main` ou que seja melhor que ela. A perda não aconteceu; o que faltava era
registro. As branches podem ser removidas do remoto sem tag de arquivo, porque
o conteúdo está versionado — o `git push --delete` segue bloqueado pelo bug de
`approved()` em `scripts/automation.mjs` (ver pendência separada).