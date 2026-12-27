# Workflows de CI — o que cada um faz

> **Gerado por `scripts/ci/render-workflow-docs.mjs`.** Não edite à mão: o CI roda
> `--check` e falha se este arquivo divergir do bloco `# docs:` de cada workflow.
> Para mudar o que está aqui, mude o bloco no YAML.

**21 workflows.**

| Workflow | Arquivo | Gatilho | O que prova | Quando falha | Quem é avisado | Custo/sem (min) | Falha (7 d) |
|---|---|---|---|---|---|---|---|
| Aplicar migration no banco de producao | [`aplicar-migration-prod.yml`](../../.github/workflows/aplicar-migration-prod.yml) | dispatch manual, exigindo o nome exato do arquivo em supabase/migrations/, a confirmacao APLICAR e o arquivo identico ao da main | o arquivo versionado roda inteiro em UMA transacao em producao (erro em qualquer ponto desfaz tudo) e a versao aplicada entra em supabase_migrations.schema_migrations no mesmo run (on conflict do nothing); o passo final le' de volta e falha se nao estiver la' | nada e' commitado no banco (rollback) e o job fica vermelho com a linha do erro do Postgres | o resumo do run mostra o antes/depois de cron.job e a lista de jobs criados | — | — |
| Automação local | [`automation-local.yml`](../../.github/workflows/automation-local.yml) | PR para main, push em main e execução manual. | Contratos estáticos e suites locais de automação em fixtures isoladas. | O job falha; nenhum patch, commit, publicação ou deploy é executado. | O check fica vermelho no GitHub para o autor da PR e mantenedores. | — | — |
| Sentinela de ponto de restauracao (semanal) | [`backup-sentinela.yml`](../../.github/workflows/backup-sentinela.yml) | toda quinta 11:37 UTC (08:37 em Sao Paulo) e dispatch manual | o projeto oficial tem ponto de restauracao gerenciado hoje — PITR ligado ou um backup do Supabase concluido nos ultimos BACKUP_MAX_DIAS dias, lido da Management API | o job fica vermelho quando a API nao responde, quando nao ha PITR e quando nenhum backup recente existe; o run NAO cria backup nenhum | abre issue com o label `backup-sentinela` (ou comenta na aberta), atribuida ao dono e com mencao a ele -- o GitHub converte isso em e-mail | — | — |
| Branch Hygiene Audit | [`branch-hygiene-audit.yml`](../../.github/workflows/branch-hygiene-audit.yml) | agendado (segunda 09:34 UTC) e dispatch | branches podaveis, PRs paradas ha mais de 7 dias, versoes da toolchain e SLA dos alertas de code scanning | SLA vencido deixa o job vermelho e publica o diagnostico se o relatorio foi gerado | issue `[branch-hygiene]` (relatorio) e issue `[kpi-actions]` (custo do Actions) | — | — |
| Contexto para agentes de IA (1h) | [`contexto.yml`](../../.github/workflows/contexto.yml) | push em main que toque código, banco, scripts das automações ou docs/contexto/regras/manual/; a cada hora (minuto 3); dispatch | branch contexto com docs/contexto/{codigo,supabase,regras}/ regerados das três fontes de verdade (código em main, banco oficial, código+migrations+manual/) e docs/contexto/00-INDEX.md montado a partir dos manifests | falha fatal de produtor reprova o workflow; fontes com artefato publicam e as demais mantêm a última versão; erro de download impede a publicação | ninguém (a branch contexto é a prova; errors.md em supabase/ e erros_do_gerador em codigo/ listam seções com falha) | — | — |
| Dependency Review | [`dependency-review.yml`](../../.github/workflows/dependency-review.yml) | PR para main. | Nenhuma dependência nova do PR tem vulnerabilidade conhecida de severidade alta ou crítica. | O job falha listando a dependência e o CVE; PRs do Dependabot e de forks são pulados. | O check fica vermelho no GitHub para o autor da PR. | — | — |
| Deploy das edge functions | [`deploy-edge-functions.yml`](../../.github/workflows/deploy-edge-functions.yml) | push em main que toque supabase/functions; dispatch (uma funcao, lista ou todas) | cada edge function alterada no push esta deployada no projeto oficial, com a versao publicada subindo, e responde ao smoke OPTIONS pelo gateway depois do deploy | o job fica vermelho e o deploy nao acontece; nenhuma funcao fica parcialmente publicada sem aviso; function publicada que nao responde ao smoke tambem deixa o run vermelho | issue [falha-main] pelo notifica-falha-main.yml e o resumo do run com a lista do que subiu | — | — |
| Guards offline do repositorio | [`guards.yml`](../../.github/workflows/guards.yml) | pull_request e push em main (jobs de node puro); o job do bundle so em push em main e dispatch | docs/ci/README.md e docs/mapa/MATRIZ_EDGE_TABELA.md batem com o repo, toda suite de scripts/ roda, nenhum componente novo de src/ nasce sem importador, nenhum ciclo de import em src/, mensagens de commit no padrao, nenhum advisory HIGH/CRITICAL em dependencia de producao e nenhum JWT service_role no bundle publicado | o check fica vermelho. A `main` TEM branch protection: o check obrigatorio e "Contratos da automacao local" (automation-local.yml); os demais o mergeador le no PR | ninguem (o resultado do check e a prova); falha em push na main abre issue pelo notifica-falha-main.yml | — | — |
| Inventário do estado real (semanal) | [`inventario-estado-semanal.yml`](../../.github/workflows/inventario-estado-semanal.yml) | agendado (seg 10:41 UTC) e dispatch | inventario/estado (banco, rotas, edges) regerado do banco do projeto e do codigo | rotas/edges quebrados deixam o job vermelho; no agendado, banco sem secret so avisa | PR automation/inventario-estado com o inventario novo | — | — |
| Ledger de migrations: repo x banco | [`ledger-drift.yml`](../../.github/workflows/ledger-drift.yml) | pull_request e push em main que tocam supabase/migrations/ ou o verificador; diario 04:41 UTC e dispatch manual para comparar com o banco | em PR, todo .sql de supabase/migrations/ tem linha no ledger.json fechado e o sha256 gravado bate com o arquivo; no banco, le supabase_migrations.schema_migrations pela Management API (somente leitura) e exige faltando_em_producao=0 e aplicada_sem_arquivo=0 | o check fica vermelho com as linhas ERRO <codigo> <detalhe> (ex.: ERRO fora_do_ledger <arquivo>, ERRO migration_imutavel <arquivo>); migration mesclada e nao aplicada acusa ERRO faltando_em_producao <versao> | ninguem (o resultado do check e a prova); o relatorio fica em relatorios/ledger-drift.json no runner e no resumo do run | — | — |
| Freight Quest CI/CD | [`main.yml`](../../.github/workflows/main.yml) | push em main/develop e pull_request para main | lint, typecheck, guard de integridade e de fatos do AGENTS.md (PR e push), trava de versao do kit promo-tarefas, Vitest do front, testes Deno das edges, prova SQL do comprovante do fornecedor (RB-013) e E2E Playwright | o check fica vermelho. A `main` TEM branch protection: o check obrigatorio e "Contratos da automacao local"; os demais o mergeador le no PR | ninguem no PR; falha na main abre issue pelo notifica-falha-main.yml | — | — |
| Notifica falha na main | [`notifica-falha-main.yml`](../../.github/workflows/notifica-falha-main.yml) | workflow_run (conclusao dos workflows deste repo na main) | issue `[falha-main]` aberta (ou comentada) quando um workflow termina em failure, startup_failure ou timed_out na main | a falha do workflow original fica sem issue de acompanhamento | o dono, pela issue `[falha-main] <workflow> falhou na main` com label `falha-main` | — | — |
| Paridade migrations x banco (semanal) | [`paridade-banco.yml`](../../.github/workflows/paridade-banco.yml) | toda segunda 09:00 UTC (06:00 em Sao Paulo), dispatch manual e push em main que toque o verificador ou a allowlist | o job roda scripts/ci/paridade-migrations-banco.sql no banco de producao e compara a saida com o que supabase/migrations/ declara | o check fica vermelho quando sobra objeto declarado que nao existe no banco e nao esta na allowlist, ou quando ha job ativo em cron.job que nenhuma migration declara | abre issue com o label `paridade-banco` (ou comenta na issue aberta) com o relatorio e o link do run, atribuida ao dono e com mencao a ele -- o GitHub converte isso em e-mail | — | — |
| Provisionar secret do webhook Promo Champions | [`provisionar-secret-champions-webhook.yml`](../../.github/workflows/provisionar-secret-champions-webhook.yml) | dispatch manual com confirmacao APLICAR; roda so quando o dono decidir publicar o segredo | a Management API responde 200/201 no POST e o GET seguinte lista PROMO_CHAMPIONS_WEBHOOK_SECRET | 403/erro da API deixa o job vermelho e nenhum valor e' gravado parcialmente (uma chamada, um payload) | o resumo do run lista apenas NOMES de secrets, nunca valores | — | — |
| Provisionar secret do webhook Promo Design | [`provisionar-secret-design-sync.yml`](../../.github/workflows/provisionar-secret-design-sync.yml) | dispatch manual com confirmacao APLICAR; roda so quando o dono decidir publicar o segredo | a Management API responde 200/201 no POST e o GET seguinte lista PROMO_DESIGN_WEBHOOK_SECRET | 403/erro da API deixa o job vermelho e nenhum valor e' gravado parcialmente (uma chamada, um payload) | o resumo do run lista apenas NOMES de secrets, nunca valores | — | — |
| Provisionar secret PROMO_EVENTOS_ESTOKI (Supply -> Estoki) | [`provisionar-secret-eventos-estoki.yml`](../../.github/workflows/provisionar-secret-eventos-estoki.yml) | dispatch manual com confirmacao APLICAR | a Management API responde 200/201 no POST e o GET seguinte lista PROMO_EVENTOS_ESTOKI | 403/erro da API deixa o job vermelho e nenhum valor e' gravado parcialmente (uma chamada, um payload) | o resumo do run lista apenas NOMES de secrets, nunca valores | — | — |
| Provisionar SPOT_API_ACCESS_KEY da edge spot-api | [`provisionar-secret-spot-api-key.yml`](../../.github/workflows/provisionar-secret-spot-api-key.yml) | dispatch manual com confirmacao APLICAR; so roda quando o dono decidir publicar a credencial | a Management API responde 200/201 no POST, o GET seguinte lista SPOT_API_ACCESS_KEY e o AuthenticateClient da SPOT devolve Token | 403/erro da API deixa o job vermelho e nenhum valor e' gravado parcialmente (uma chamada, um payload) | o resumo do run lista apenas NOMES de secrets, nunca valores | — | — |
| Provisionar VAPID na edge de push | [`provisionar-vapid.yml`](../../.github/workflows/provisionar-vapid.yml) | dispatch manual com confirmacao APLICAR; roda so quando o dono decidir publicar as chaves | a Management API responde 200 para o post de secrets e o GET seguinte lista VAPID_PUBLIC_KEY e VAPID_PRIVATE_KEY no projeto oficial | 403/erro da API deixa o job vermelho e NENHUMA chave e' gravada parcialmente (uma chamada, um payload) | o resumo do run lista os nomes das secrets publicadas (nunca os valores) e o ref do projeto | — | — |
| Teste diario barramento Supply -> Estoki | [`teste-diario-barramento-estoki.yml`](../../.github/workflows/teste-diario-barramento-estoki.yml) | agendado todo dia 10:17 UTC e dispatch manual | a compra de teste TESTE-BARRAMENTO-AAAAMMDD sai da integration_outbox com status 'delivered' | entrega nao confirmada em 3 min deixa o job vermelho e mostra o last_error da fila | as 10:47 UTC o barramento-supply-estoki.yml do Estoki_V2 confere o lote 'aguardando' e apaga o teste | — | — |
| Teste diario barramento (kit promo-eventos) | [`teste-diario-barramento-kit.yml`](../../.github/workflows/teste-diario-barramento-kit.yml) | agendado todo dia 09:53 UTC e dispatch manual | o evento de teste do tipo pedido.prazo_iniciado sai do outbox do kit promo-eventos, o cron eventos-despachante-1min o reserva e a entrega termina com status 'entregue' na sonda-eco | evento nao entregue dentro da janela de espera deixa o job vermelho e mostra o status e o erro da ultima tentativa da entrega | ninguem; o run vermelho e a prova (o teste nao cria pedido de compra nem entrega a sistema externo) | — | — |
| types-sync | [`types-sync.yml`](../../.github/workflows/types-sync.yml) | push na main que toque supabase/migrations ou scripts/types-sync; a cada hora (minuto 7); dispatch | src/integrations/supabase/types.ts gerado do banco oficial bate com o commitado (Gates 1 e 2) | PR em `automation/types-sync` ou issue `[types-sync]`; nunca passa com tipo divergente | PR de types e issue de gate | — | — |

## Detalhe

### Aplicar migration no banco de producao (`aplicar-migration-prod.yml`)

- **Gatilho:** dispatch manual, exigindo o nome exato do arquivo em supabase/migrations/, a confirmacao APLICAR e o arquivo identico ao da main
- **O que prova:** o arquivo versionado roda inteiro em UMA transacao em producao (erro em qualquer ponto desfaz tudo) e a versao aplicada entra em supabase_migrations.schema_migrations no mesmo run (on conflict do nothing); o passo final le' de volta e falha se nao estiver la'
- **Quando falha:** nada e' commitado no banco (rollback) e o job fica vermelho com a linha do erro do Postgres
- **Quem é avisado:** o resumo do run mostra o antes/depois de cron.job e a lista de jobs criados

### Automação local (`automation-local.yml`)

- **Gatilho:** PR para main, push em main e execução manual.
- **O que prova:** Contratos estáticos e suites locais de automação em fixtures isoladas.
- **Quando falha:** O job falha; nenhum patch, commit, publicação ou deploy é executado.
- **Quem é avisado:** O check fica vermelho no GitHub para o autor da PR e mantenedores.

### Sentinela de ponto de restauracao (semanal) (`backup-sentinela.yml`)

- **Gatilho:** toda quinta 11:37 UTC (08:37 em Sao Paulo) e dispatch manual
- **O que prova:** o projeto oficial tem ponto de restauracao gerenciado hoje — PITR ligado ou um backup do Supabase concluido nos ultimos BACKUP_MAX_DIAS dias, lido da Management API
- **Quando falha:** o job fica vermelho quando a API nao responde, quando nao ha PITR e quando nenhum backup recente existe; o run NAO cria backup nenhum
- **Quem é avisado:** abre issue com o label `backup-sentinela` (ou comenta na aberta), atribuida ao dono e com mencao a ele -- o GitHub converte isso em e-mail

### Branch Hygiene Audit (`branch-hygiene-audit.yml`)

- **Gatilho:** agendado (segunda 09:34 UTC) e dispatch
- **O que prova:** branches podaveis, PRs paradas ha mais de 7 dias, versoes da toolchain e SLA dos alertas de code scanning
- **Quando falha:** SLA vencido deixa o job vermelho e publica o diagnostico se o relatorio foi gerado
- **Quem é avisado:** issue `[branch-hygiene]` (relatorio) e issue `[kpi-actions]` (custo do Actions)

### Contexto para agentes de IA (1h) (`contexto.yml`)

- **Gatilho:** push em main que toque código, banco, scripts das automações ou docs/contexto/regras/manual/; a cada hora (minuto 3); dispatch
- **O que prova:** branch contexto com docs/contexto/{codigo,supabase,regras}/ regerados das três fontes de verdade (código em main, banco oficial, código+migrations+manual/) e docs/contexto/00-INDEX.md montado a partir dos manifests
- **Quando falha:** falha fatal de produtor reprova o workflow; fontes com artefato publicam e as demais mantêm a última versão; erro de download impede a publicação
- **Quem é avisado:** ninguém (a branch contexto é a prova; errors.md em supabase/ e erros_do_gerador em codigo/ listam seções com falha)

### Dependency Review (`dependency-review.yml`)

- **Gatilho:** PR para main.
- **O que prova:** Nenhuma dependência nova do PR tem vulnerabilidade conhecida de severidade alta ou crítica.
- **Quando falha:** O job falha listando a dependência e o CVE; PRs do Dependabot e de forks são pulados.
- **Quem é avisado:** O check fica vermelho no GitHub para o autor da PR.

### Deploy das edge functions (`deploy-edge-functions.yml`)

- **Gatilho:** push em main que toque supabase/functions; dispatch (uma funcao, lista ou todas)
- **O que prova:** cada edge function alterada no push esta deployada no projeto oficial, com a versao publicada subindo, e responde ao smoke OPTIONS pelo gateway depois do deploy
- **Quando falha:** o job fica vermelho e o deploy nao acontece; nenhuma funcao fica parcialmente publicada sem aviso; function publicada que nao responde ao smoke tambem deixa o run vermelho
- **Quem é avisado:** issue [falha-main] pelo notifica-falha-main.yml e o resumo do run com a lista do que subiu

### Guards offline do repositorio (`guards.yml`)

- **Gatilho:** pull_request e push em main (jobs de node puro); o job do bundle so em push em main e dispatch
- **O que prova:** docs/ci/README.md e docs/mapa/MATRIZ_EDGE_TABELA.md batem com o repo, toda suite de scripts/ roda, nenhum componente novo de src/ nasce sem importador, nenhum ciclo de import em src/, mensagens de commit no padrao, nenhum advisory HIGH/CRITICAL em dependencia de producao e nenhum JWT service_role no bundle publicado
- **Quando falha:** o check fica vermelho. A `main` TEM branch protection: o check obrigatorio e "Contratos da automacao local" (automation-local.yml); os demais o mergeador le no PR
- **Quem é avisado:** ninguem (o resultado do check e a prova); falha em push na main abre issue pelo notifica-falha-main.yml

### Inventário do estado real (semanal) (`inventario-estado-semanal.yml`)

- **Gatilho:** agendado (seg 10:41 UTC) e dispatch
- **O que prova:** inventario/estado (banco, rotas, edges) regerado do banco do projeto e do codigo
- **Quando falha:** rotas/edges quebrados deixam o job vermelho; no agendado, banco sem secret so avisa
- **Quem é avisado:** PR automation/inventario-estado com o inventario novo

### Ledger de migrations: repo x banco (`ledger-drift.yml`)

- **Gatilho:** pull_request e push em main que tocam supabase/migrations/ ou o verificador; diario 04:41 UTC e dispatch manual para comparar com o banco
- **O que prova:** em PR, todo .sql de supabase/migrations/ tem linha no ledger.json fechado e o sha256 gravado bate com o arquivo; no banco, le supabase_migrations.schema_migrations pela Management API (somente leitura) e exige faltando_em_producao=0 e aplicada_sem_arquivo=0
- **Quando falha:** o check fica vermelho com as linhas ERRO <codigo> <detalhe> (ex.: ERRO fora_do_ledger <arquivo>, ERRO migration_imutavel <arquivo>); migration mesclada e nao aplicada acusa ERRO faltando_em_producao <versao>
- **Quem é avisado:** ninguem (o resultado do check e a prova); o relatorio fica em relatorios/ledger-drift.json no runner e no resumo do run

### Freight Quest CI/CD (`main.yml`)

- **Gatilho:** push em main/develop e pull_request para main
- **O que prova:** lint, typecheck, guard de integridade e de fatos do AGENTS.md (PR e push), trava de versao do kit promo-tarefas, Vitest do front, testes Deno das edges, prova SQL do comprovante do fornecedor (RB-013) e E2E Playwright
- **Quando falha:** o check fica vermelho. A `main` TEM branch protection: o check obrigatorio e "Contratos da automacao local"; os demais o mergeador le no PR
- **Quem é avisado:** ninguem no PR; falha na main abre issue pelo notifica-falha-main.yml

### Notifica falha na main (`notifica-falha-main.yml`)

- **Gatilho:** workflow_run (conclusao dos workflows deste repo na main)
- **O que prova:** issue `[falha-main]` aberta (ou comentada) quando um workflow termina em failure, startup_failure ou timed_out na main
- **Quando falha:** a falha do workflow original fica sem issue de acompanhamento
- **Quem é avisado:** o dono, pela issue `[falha-main] <workflow> falhou na main` com label `falha-main`

### Paridade migrations x banco (semanal) (`paridade-banco.yml`)

- **Gatilho:** toda segunda 09:00 UTC (06:00 em Sao Paulo), dispatch manual e push em main que toque o verificador ou a allowlist
- **O que prova:** o job roda scripts/ci/paridade-migrations-banco.sql no banco de producao e compara a saida com o que supabase/migrations/ declara
- **Quando falha:** o check fica vermelho quando sobra objeto declarado que nao existe no banco e nao esta na allowlist, ou quando ha job ativo em cron.job que nenhuma migration declara
- **Quem é avisado:** abre issue com o label `paridade-banco` (ou comenta na issue aberta) com o relatorio e o link do run, atribuida ao dono e com mencao a ele -- o GitHub converte isso em e-mail

### Provisionar secret do webhook Promo Champions (`provisionar-secret-champions-webhook.yml`)

- **Gatilho:** dispatch manual com confirmacao APLICAR; roda so quando o dono decidir publicar o segredo
- **O que prova:** a Management API responde 200/201 no POST e o GET seguinte lista PROMO_CHAMPIONS_WEBHOOK_SECRET
- **Quando falha:** 403/erro da API deixa o job vermelho e nenhum valor e' gravado parcialmente (uma chamada, um payload)
- **Quem é avisado:** o resumo do run lista apenas NOMES de secrets, nunca valores

### Provisionar secret do webhook Promo Design (`provisionar-secret-design-sync.yml`)

- **Gatilho:** dispatch manual com confirmacao APLICAR; roda so quando o dono decidir publicar o segredo
- **O que prova:** a Management API responde 200/201 no POST e o GET seguinte lista PROMO_DESIGN_WEBHOOK_SECRET
- **Quando falha:** 403/erro da API deixa o job vermelho e nenhum valor e' gravado parcialmente (uma chamada, um payload)
- **Quem é avisado:** o resumo do run lista apenas NOMES de secrets, nunca valores

### Provisionar secret PROMO_EVENTOS_ESTOKI (Supply -> Estoki) (`provisionar-secret-eventos-estoki.yml`)

- **Gatilho:** dispatch manual com confirmacao APLICAR
- **O que prova:** a Management API responde 200/201 no POST e o GET seguinte lista PROMO_EVENTOS_ESTOKI
- **Quando falha:** 403/erro da API deixa o job vermelho e nenhum valor e' gravado parcialmente (uma chamada, um payload)
- **Quem é avisado:** o resumo do run lista apenas NOMES de secrets, nunca valores

### Provisionar SPOT_API_ACCESS_KEY da edge spot-api (`provisionar-secret-spot-api-key.yml`)

- **Gatilho:** dispatch manual com confirmacao APLICAR; so roda quando o dono decidir publicar a credencial
- **O que prova:** a Management API responde 200/201 no POST, o GET seguinte lista SPOT_API_ACCESS_KEY e o AuthenticateClient da SPOT devolve Token
- **Quando falha:** 403/erro da API deixa o job vermelho e nenhum valor e' gravado parcialmente (uma chamada, um payload)
- **Quem é avisado:** o resumo do run lista apenas NOMES de secrets, nunca valores

### Provisionar VAPID na edge de push (`provisionar-vapid.yml`)

- **Gatilho:** dispatch manual com confirmacao APLICAR; roda so quando o dono decidir publicar as chaves
- **O que prova:** a Management API responde 200 para o post de secrets e o GET seguinte lista VAPID_PUBLIC_KEY e VAPID_PRIVATE_KEY no projeto oficial
- **Quando falha:** 403/erro da API deixa o job vermelho e NENHUMA chave e' gravada parcialmente (uma chamada, um payload)
- **Quem é avisado:** o resumo do run lista os nomes das secrets publicadas (nunca os valores) e o ref do projeto

### Teste diario barramento Supply -> Estoki (`teste-diario-barramento-estoki.yml`)

- **Gatilho:** agendado todo dia 10:17 UTC e dispatch manual
- **O que prova:** a compra de teste TESTE-BARRAMENTO-AAAAMMDD sai da integration_outbox com status 'delivered'
- **Quando falha:** entrega nao confirmada em 3 min deixa o job vermelho e mostra o last_error da fila
- **Quem é avisado:** as 10:47 UTC o barramento-supply-estoki.yml do Estoki_V2 confere o lote 'aguardando' e apaga o teste

### Teste diario barramento (kit promo-eventos) (`teste-diario-barramento-kit.yml`)

- **Gatilho:** agendado todo dia 09:53 UTC e dispatch manual
- **O que prova:** o evento de teste do tipo pedido.prazo_iniciado sai do outbox do kit promo-eventos, o cron eventos-despachante-1min o reserva e a entrega termina com status 'entregue' na sonda-eco
- **Quando falha:** evento nao entregue dentro da janela de espera deixa o job vermelho e mostra o status e o erro da ultima tentativa da entrega
- **Quem é avisado:** ninguem; o run vermelho e a prova (o teste nao cria pedido de compra nem entrega a sistema externo)

### types-sync (`types-sync.yml`)

- **Gatilho:** push na main que toque supabase/migrations ou scripts/types-sync; a cada hora (minuto 7); dispatch
- **O que prova:** src/integrations/supabase/types.ts gerado do banco oficial bate com o commitado (Gates 1 e 2)
- **Quando falha:** PR em `automation/types-sync` ou issue `[types-sync]`; nunca passa com tipo divergente
- **Quem é avisado:** PR de types e issue de gate

## O que NÃO é bug

> Comportamentos que parecem erros mas são design intencional.
> Cada item vem do bloco `# nao-e-bug:` do YAML do workflow.

| Workflow | Situação | Por quê não é bug |
|---|---|---|
| [`aplicar-migration-prod.yml`](../../.github/workflows/aplicar-migration-prod.yml) | **transacao-unica** | migration nao roda em pedacos de proposito; meio aplicado seria pior que nao aplicado |
| [`aplicar-migration-prod.yml`](../../.github/workflows/aplicar-migration-prod.yml) | **arquivo-nao-versionado** | arquivo fora de supabase/migrations/ ou com alteracao nao commitada e' recusado; o canal so aplica o que o git conhece |
| [`aplicar-migration-prod.yml`](../../.github/workflows/aplicar-migration-prod.yml) | **branch-nao-mergeada** | o blob do arquivo no ref dispatchado precisa ser identico ao da main; dispatch aceita qualquer ref, entao sem isso uma branch rodava DDL sem nunca ter passado por PR |
| [`aplicar-migration-prod.yml`](../../.github/workflows/aplicar-migration-prod.yml) | **aprovacao-de-environment** | o job `aplicar` pede aprovacao no environment `banco-producao`; aprovacao registrada e' o segundo par de olhos do DDL |
| [`aplicar-migration-prod.yml`](../../.github/workflows/aplicar-migration-prod.yml) | **secret-ausente** | sem SUPABASE_DB_URL o job falha fechado -- aplicar DDL "no escuro" nao e' opcao |
| [`backup-sentinela.yml`](../../.github/workflows/backup-sentinela.yml) | **nao-faz-backup** | a sentinela so LE a Management API; criar backup exige credencial e decisao de custo do dono (plano com PITR ou destino off-site) |
| [`backup-sentinela.yml`](../../.github/workflows/backup-sentinela.yml) | **nao-prova-offsite** | backup gerenciado mora na propria Supabase; a sentinela nao prova copia fora dela, nem que scripts/backup/backup-db.sh rodou, nem que alguem ja restaurou um dump |
| [`backup-sentinela.yml`](../../.github/workflows/backup-sentinela.yml) | **pitr-ligado-passa** | com pitr_enabled=true o job sai verde sem exigir snapshot na lista, porque o PITR e' um ponto de restauracao continuo |
| [`branch-hygiene-audit.yml`](../../.github/workflows/branch-hygiene-audit.yml) | **code-scanning-vazio** | este repo nao tem code scanning ligado, entao a consulta devolve 403 "Code scanning is not enabled for this repository", o passo avisa e segue (o SLA passa a valer no dia em que o dono ligar) |
| [`branch-hygiene-audit.yml`](../../.github/workflows/branch-hygiene-audit.yml) | **nada-podavel** | relatorio sem nenhuma branch listada significa que nao ha branch patch-equivalente a main com mais de 7 dias |
| [`contexto.yml`](../../.github/workflows/contexto.yml) | **sem-commit** | "nada mudou" no publicar significa que nenhuma das três fontes mudou desde a última publicação |
| [`contexto.yml`](../../.github/workflows/contexto.yml) | **metricas** | métricas/manifests do banco aguardam 60 min desde a coleta publicada; commits de código não reiniciam o prazo; data ausente/inválida/futura e mudanças de saúde/estado do índice publicam sem espera |
| [`contexto.yml`](../../.github/workflows/contexto.yml) | **banco-pulado** | sem o secret SUPABASE_DB_URL o job do banco sai verde com aviso e a pasta supabase/ fica como estava |
| [`deploy-edge-functions.yml`](../../.github/workflows/deploy-edge-functions.yml) | **nada-a-deployar** | push que so mexe em supabase/functions/tests/ ou em arquivo solto sai VERDE sem deployar (nao sao functions; function e pasta com index.ts) |
| [`deploy-edge-functions.yml`](../../.github/workflows/deploy-edge-functions.yml) | **deploy-total** | mudanca em supabase/functions/_shared/ deploya TODAS as functions de proposito, porque o codigo compartilhado entra no bundle de cada uma |
| [`deploy-edge-functions.yml`](../../.github/workflows/deploy-edge-functions.yml) | **smoke-4xx** | no smoke, HTTP 401/403/405/400 conta como RESPONDEU — prova que a function bootou e a rota existe; so 5xx, sem resposta e 404 'not found' do gateway reprovam |
| [`deploy-edge-functions.yml`](../../.github/workflows/deploy-edge-functions.yml) | **smoke-nao-testa-regra** | o smoke manda OPTIONS e nao exercita autenticacao nem regra de negocio; function que responde pode continuar errada por dentro |
| [`guards.yml`](../../.github/workflows/guards.yml) | **doc-desatualizada** | `--check` vermelho significa que o YAML mudou e a doc gerada nao foi regerada; rode o gerador e comite, nao edite o .md |
| [`guards.yml`](../../.github/workflows/guards.yml) | **suite-orfa** | check-test-inventory vermelho significa que uma suite nova de scripts/ nao tem passo que a execute em nenhum workflow |
| [`guards.yml`](../../.github/workflows/guards.yml) | **componente-orfao** | check-orfaos-componentes vermelho significa que um .tsx novo de src/ nao e importado por ninguem; ligue-o ou (se for trabalho em curso) registre na baseline docs/qa/baseline-orfaos-componentes.json |
| [`guards.yml`](../../.github/workflows/guards.yml) | **ciclo-de-import** | check-ciclos-import vermelho significa que dois ou mais modulos de src/ se importam em circulo; mova o tipo/constante compartilhado para um modulo fora do ciclo |
| [`guards.yml`](../../.github/workflows/guards.yml) | **bundle-so-na-main** | o job do bundle precisa de `bun run build` (minutos de Actions em repo privado), entao roda no push que vai para producao, nao em cada PR |
| [`ledger-drift.yml`](../../.github/workflows/ledger-drift.yml) | **ledger-fechado** | migration nova exige linha no ledger.json; rode `node scripts/ci/ledger-drift.mjs --registrar` e commite o ledger junto |
| [`ledger-drift.yml`](../../.github/workflows/ledger-drift.yml) | **imutavel** | alterar byte de migration ja gravada reprova com ERRO migration_imutavel; crie uma migration nova em vez de editar a antiga |
| [`ledger-drift.yml`](../../.github/workflows/ledger-drift.yml) | **secret-ausente** | sem SUPABASE_ACCESS_TOKEN o job falha fechado de proposito -- afirmar paridade sem ler o banco seria mentira |
| [`main.yml`](../../.github/workflows/main.yml) | **nome-do-arquivo** | o `name:` ainda e "Freight Quest CI/CD", herdado de outro projeto; renomear quebraria a lista de `workflows:` do notifica-falha-main.yml, que casa por nome |
| [`main.yml`](../../.github/workflows/main.yml) | **deno-faixa-flutuante** | `deno-version: v2.x` nao e versao fixa de proposito, e por isso deno NAO esta em .github/toolchain.json. A faixa precisa ser v2.x: o runtime das edge functions e Deno 2.x e o codigo usa tipagem de TS >= 5.7 (Uint8Array generico), que o Deno 1.x rejeita com TS2315 |
| [`main.yml`](../../.github/workflows/main.yml) | **rascunho-sem-bateria** | PR em rascunho roda so o Quality Gate. A suite e o E2E ficam pulados e o GitHub publica o job pulado com o nome cru (com `${{ '' }}`), entao o check obrigatorio "Unit & Integration Tests (Frontend + Edge)" fica AUSENTE e a PR nao entra. Sair do rascunho (ready_for_review) roda tudo. Nao tire o `${{ '' }}` do nome: sem ele o job pulado contaria como verde |
| [`main.yml`](../../.github/workflows/main.yml) | **e2e-com-placeholder** | sem os secrets VITE_*, o E2E sobe o dev server com valores de placeholder e falha nos fluxos logados |
| [`notifica-falha-main.yml`](../../.github/workflows/notifica-falha-main.yml) | **sem-comentario** | falha repetida do mesmo workflow dentro de 6 h nao gera comentario novo (a issue aberta ja aponta o problema); a janela existe para o contexto.yml, que roda a cada 10 min, nao transformar a issue em 144 comentarios por dia |
| [`notifica-falha-main.yml`](../../.github/workflows/notifica-falha-main.yml) | **issue-aberta-depois-do-verde** | a issue nao fecha sozinha; quem corrigiu fecha a issue (nenhum workflow sabe dizer que a causa raiz foi resolvida) |
| [`paridade-banco.yml`](../../.github/workflows/paridade-banco.yml) | **objeto-renomeado** | politica/indice que mudou de nome nao esta "faltando"; registre a excecao na allowlist com o nome novo como motivo |
| [`paridade-banco.yml`](../../.github/workflows/paridade-banco.yml) | **secret-ausente** | sem SUPABASE_DB_URL o job falha fechado de proposito -- relatar paridade sem ler o banco seria mentira |
| [`provisionar-secret-champions-webhook.yml`](../../.github/workflows/provisionar-secret-champions-webhook.yml) | **sem-eco-de-valor** | o segredo chega por secret do repositorio e nunca aparece no log |
| [`provisionar-secret-champions-webhook.yml`](../../.github/workflows/provisionar-secret-champions-webhook.yml) | **sem-geracao** | gerar o valor aqui invalidaria o segredo configurado no lado emissor (Promo Champions) |
| [`provisionar-secret-design-sync.yml`](../../.github/workflows/provisionar-secret-design-sync.yml) | **sem-eco-de-valor** | o segredo chega por secret do repositorio e nunca aparece no log |
| [`provisionar-secret-design-sync.yml`](../../.github/workflows/provisionar-secret-design-sync.yml) | **sem-geracao** | gerar o valor aqui invalidaria o segredo configurado no lado emissor (Promo Design) |
| [`provisionar-secret-eventos-estoki.yml`](../../.github/workflows/provisionar-secret-eventos-estoki.yml) | **sem-eco-de-valor** | o segredo chega por secret do repositorio e nunca aparece no log |
| [`provisionar-secret-eventos-estoki.yml`](../../.github/workflows/provisionar-secret-eventos-estoki.yml) | **sem-geracao** | o mesmo valor vai para PROMO_EVENTOS_WEBHOOK_SECRETS do Estoki; gerar aqui quebraria o HMAC |
| [`provisionar-secret-spot-api-key.yml`](../../.github/workflows/provisionar-secret-spot-api-key.yml) | **sem-eco-de-valor** | o segredo chega por secret do repositorio e nunca aparece no log |
| [`provisionar-secret-spot-api-key.yml`](../../.github/workflows/provisionar-secret-spot-api-key.yml) | **sem-geracao** | gerar o valor aqui invalidaria a credencial emitida pela SPOT; o valor nasce no lado emissor |
| [`provisionar-secret-spot-api-key.yml`](../../.github/workflows/provisionar-secret-spot-api-key.yml) | **credencial-nao-e-cron** | publicar SPOT_API_ACCESS_KEY nao cria nem reativa job nenhum; a chamada agendada ja existe e passa a funcionar na proxima rodada |
| [`provisionar-vapid.yml`](../../.github/workflows/provisionar-vapid.yml) | **sem-eco-de-valor** | a chave privada nunca aparece no log; o workflow imprime apenas nomes |
| [`provisionar-vapid.yml`](../../.github/workflows/provisionar-vapid.yml) | **sem-rotacao** | reprovisionar a MESMA chave e' idempotente; rotacionar exige publicar de novo e reinstalar o PWA em cada dispositivo, por isso nao roda sozinho |
| [`provisionar-vapid.yml`](../../.github/workflows/provisionar-vapid.yml) | **secret-ausente** | sem SUPABASE_ACCESS_TOKEN/VITE_SUPABASE_PROJECT_ID e sem os valores VAPID o job falha fechado |
| [`teste-diario-barramento-estoki.yml`](../../.github/workflows/teste-diario-barramento-estoki.yml) | **linha-apagada** | a linha de teste sai da fila no fim do job, entregue ou nao, para nao ser reenviada |
| [`teste-diario-barramento-estoki.yml`](../../.github/workflows/teste-diario-barramento-estoki.yml) | **sem-oc-real** | o teste nao cria pedido de compra; poe na fila o mesmo payload que publicar_compra_emitida() gera |
| [`teste-diario-barramento-estoki.yml`](../../.github/workflows/teste-diario-barramento-estoki.yml) | **management-api** | SUPABASE_DB_URL e' o usuario so leitura de CI (ci_snapshot); a escrita na fila vai pela Management API |
| [`teste-diario-barramento-kit.yml`](../../.github/workflows/teste-diario-barramento-kit.yml) | **destino-de-eco** | a sonda usa o destino `sonda-eco`, que aponta para o proprio receptor do Supply (edge `eventos-inbox`); nao entra em loggi/singu/estoki/finance e e removido no fim do job |
| [`teste-diario-barramento-kit.yml`](../../.github/workflows/teste-diario-barramento-kit.yml) | **tipo-com-contrato** | o tipo e `pedido.prazo_iniciado` com o envelope do Promo Champions (prazoIniciado.ts), porque o receptor valida contrato e recusa tipo inventado |
| [`teste-diario-barramento-kit.yml`](../../.github/workflows/teste-diario-barramento-kit.yml) | **sem-pedido-real** | o teste nao cria pedido de compra nem toca em dado de negocio; publica so o evento sintetico e apaga a entrega no fim, entregue ou nao |
| [`types-sync.yml`](../../.github/workflows/types-sync.yml) | **banco-pulado** | sem o secret SUPABASE_ACCESS_TOKEN o job sai VERDE com aviso no agendamento e no push; no workflow_dispatch falha de proposito, para a pessoa ver |
| [`types-sync.yml`](../../.github/workflows/types-sync.yml) | **sem-pr-novo** | "nada mudou" quando o PR de sync ja esta aberto com o mesmo types.ts — create-pull-request nao cria commit identico |
| [`types-sync.yml`](../../.github/workflows/types-sync.yml) | **debounce** | se o PR de sync tem commit com menos de 20 min, o run e pulado (cadencia horaria + push nao deve empilhar commit) |
| [`types-sync.yml`](../../.github/workflows/types-sync.yml) | **TYPES_SYNC_PR_TOKEN ausente** | esperado — o workflow usa GITHUB_TOKEN; o passo "Destravar os checks" aprova os runs com actions:write |
