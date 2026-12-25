# Preparação — E001 a E005

> Parte do [PLANO_200_ETAPAS.md](../PLANO_200_ETAPAS.md). Leia antes as **Regras globais de execução** (seção 4 do plano): os códigos `CP-*` (checklist padrão), `RB-*` (rollback) e `ST` (se travar) estão definidos lá.

**Objetivo:** deixar pronto o que todas as outras etapas usam: onde registrar prova, a linha de base de qualidade, a foto da produção, o mapa de PRs abertas e as respostas do dono.
**Ordem:** E001 primeiro; E002, E003 e E004 em paralelo; E005 depois de E001 e reaberta sempre que o dono responder uma decisão.

### E001 — Criar o livro de execução e fixar as referências do plano
- **Rastreio:** estrutural (§6 Preparação); sustenta todas as etapas
- **Onda / ordem:** Preparação · depende de: nenhuma · paralelo com: nenhuma
- **Objetivo de negócio:** o dono passa a ter um lugar único para ver o que foi feito, por quem e com qual prova.
- **Tipo · Risco · Esforço · Aprovação humana:** docs · R0 · P · não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** os IDs `B<seção>-<linha>` apontam para a linha de `docs/auditoria-revalidacao-2026-11-29.md` no commit `3881673`; o status de cada etapa vive em `plano_200_etapas.csv` e o de cada item em `matriz_rastreabilidade.csv`.
- **Escopo — fazer:** criar a pasta `execucao/` com `README.md` (modelo do arquivo de evidência `E<NNN>.md`) e `APROVACOES.md` (tabela: etapa, quem aprovou, quando, onde está o registro); registrar o HEAD do dia.
- **Escopo — NÃO fazer:** alterar a auditoria, o texto do plano ou qualquer código.
- **Arquivos/objetos esperados:** `docs/plano-execucao-2026-12-25/execucao/README.md`, `docs/plano-execucao-2026-12-25/execucao/APROVACOES.md` (novos)
- **Checklist de conclusão:**
  - [ ] `execucao/README.md` e `execucao/APROVACOES.md` existem na `main`
  - [ ] HEAD do dia (sha e data) registrado em `execucao/README.md`
  - [ ] `git show 3881673:docs/auditoria-revalidacao-2026-11-29.md | sed -n 263p` devolve a linha do item B1-263 (prova do esquema de IDs)
  - [ ] CP-R0 completo
- **Evidência a anexar:** link da PR e saída do comando acima.
- **Rollback:** RB-R0
- **Se travar:** ST.

### E002 — Linha de base de qualidade (typecheck, lint, testes, guards, deno)
- **Rastreio:** B5-908
- **Onda / ordem:** Preparação · depende de: E001 · paralelo com: E003, E004, E005
- **Objetivo de negócio:** saber o que já estava quebrado antes do plano, para nenhuma etapa levar culpa (ou crédito) por erro herdado.
- **Tipo · Risco · Esforço · Aprovação humana:** leitura · R0 · M · não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** a auditoria não reexecutou lint, vitest nem guards (B5-908: números do documento "0 erros/9 warnings, 2328 testes, 542 guards" sem reprodução); só o typecheck foi reproduzido.
- **Escopo — fazer:** rodar na `main` do dia: typecheck, `npx eslint .`, `npx vitest run`, `npm run guards` e `deno check` das edge functions; guardar totais e a lista de falhas herdadas.
- **Escopo — NÃO fazer:** corrigir qualquer falha encontrada; alterar configuração de lint/teste.
- **Arquivos/objetos esperados:** `docs/plano-execucao-2026-12-25/execucao/E002.md` (novo)
- **Checklist de conclusão:**
  - [ ] Os 5 comandos rodaram e a saída resumida (totais, falhas) está em `execucao/E002.md` com o sha da `main` usado
  - [ ] Lista de falhas herdadas nomeada por arquivo/teste (ou "nenhuma")
  - [ ] Resultado registrado + decisão de fluxo: falha herdada vai para "Achados fora de escopo", não para etapa do plano
  - [ ] Inventário atualizado: B5-908 → resolvido (E002)
  - [ ] CP-L completo
- **Evidência a anexar:** saída dos comandos (totais) e sha.
- **Rollback:** RB-L
- **Se travar:** ST; se a suíte não rodar no ambiente do agente, registrar o erro exato e usar o último run verde do workflow `main.yml` como base, dizendo isso.

### E003 — Fotografar a produção em modo leitura
- **Rastreio:** B3-390, B3-523, B5-909, B5-973
- **Onda / ordem:** Preparação · depende de: E001 · paralelo com: E002, E004, E005
- **Objetivo de negócio:** trocar "não foi possível verificar" por números reais da produção, que várias etapas usam como ponto de partida.
- **Tipo · Risco · Esforço · Aprovação humana:** leitura · R0 · M · não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** a auditoria foi feita sem falar com o banco: volume das tabelas dos painéis de Segurança/Telemetria (B3-390), "99/162 tabelas vazias" (B3-523, B5-909), paridade das edge functions e se `types.ts` está em dia com o schema (B5-973) ficaram sem confirmação.
- **Escopo — fazer:** por consulta somente leitura ao projeto `lmypcdfsrgfftzhxawao`: lista de jobs do cron (nome, agenda, ativo), lista de edge functions publicadas, migrations aplicadas × pasta `supabase/migrations`, contagem de linhas por tabela, configuração de Auth (cadastro público, provedores, MFA, Redirect URLs, hooks) e nomes dos secrets (nunca valores); comparar `types.ts` com o último run do workflow `types-sync`.
- **Escopo — NÃO fazer:** qualquer `INSERT/UPDATE/DELETE/DDL`; copiar valores de secrets ou dados pessoais para o repositório.
- **Arquivos/objetos esperados:** `docs/plano-execucao-2026-12-25/execucao/E003.md` (novo)
- **Checklist de conclusão:**
  - [ ] `execucao/E003.md` traz as 6 listas acima com data/hora da coleta
  - [ ] Diferença migrations aplicadas × repositório listada por nome de arquivo (ou "nenhuma")
  - [ ] Nenhum valor de secret, e-mail de usuário ou dado pessoal no arquivo
  - [ ] Resultado registrado + decisão de fluxo: cada divergência aponta a etapa do plano que a trata (ou vai para "Achados fora de escopo")
  - [ ] Inventário atualizado: B3-390, B3-523, B5-909, B5-973 → resolvido (E003)
  - [ ] CP-L completo
- **Evidência a anexar:** as consultas usadas e o resumo dos resultados.
- **Rollback:** RB-L
- **Se travar:** ST; sem acesso de leitura ao banco, usar o snapshot da branch `contexto` e registrar a data dele como limite da verificação.

### E004 — Mapear PRs e branches abertas que tocam arquivos do plano
- **Rastreio:** estrutural (§6 Preparação); protege as regras globais 2 e 3
- **Onda / ordem:** Preparação · depende de: E001 · paralelo com: E002, E003, E005
- **Objetivo de negócio:** evitar que dois agentes mexam no mesmo arquivo e um apague o trabalho do outro.
- **Tipo · Risco · Esforço · Aprovação humana:** leitura · R0 · P · não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** em 25/12/2026 havia PR aberta de outro agente no repositório (ex.: #1386, migration de permissões); outras sessões trabalham neste repositório ao mesmo tempo.
- **Escopo — fazer:** listar PRs abertas e seus arquivos; cruzar com o campo "Arquivos/objetos esperados" das etapas; anotar colisões.
- **Escopo — NÃO fazer:** comentar, fechar, rebasear ou mergear PR de outro agente.
- **Arquivos/objetos esperados:** `docs/plano-execucao-2026-12-25/execucao/E004.md` (novo)
- **Checklist de conclusão:**
  - [ ] Tabela PR × arquivos × etapas afetadas em `execucao/E004.md`
  - [ ] Cada etapa com colisão marcada `bloqueada` no CSV com o número da PR
  - [ ] Resultado registrado + decisão de fluxo: etapa colidida só começa após a PR alheia fechar
  - [ ] CP-L completo
- **Evidência a anexar:** lista de PRs com data/hora da consulta.
- **Rollback:** RB-L
- **Se travar:** ST.

### E005 — Registrar as respostas do dono às decisões D01–D31
- **Rastreio:** estrutural (§5 Decisões); destrava as etapas marcadas com decisão
- **Onda / ordem:** Preparação · depende de: E001 · paralelo com: E002, E003, E004
- **Objetivo de negócio:** nenhuma etapa que depende de escolha do dono começa por palpite de agente.
- **Tipo · Risco · Esforço · Aprovação humana:** docs · R0 · P · sim
- **Decisão pendente:** D01 a D31 (esta etapa só registra)
- **Contexto mínimo (da auditoria):** a auditoria marca como "decisão do dono" itens como alçada (quem é Coordenador/Diretor/Sócio), MFA obrigatório, banco de teste, backup diário e SPOT; o plano os reuniu em D01–D31 (seção 3).
- **Escopo — fazer:** para cada decisão respondida, gravar em `execucao/DECISOES.md`: opção escolhida, quem respondeu, quando e onde está a resposta; atualizar a coluna `status` das etapas destravadas ou encerradas no CSV.
- **Escopo — NÃO fazer:** escolher pelo dono; aplicar o "se não houver resposta" antes do prazo que o dono der; iniciar etapa bloqueada.
- **Arquivos/objetos esperados:** `docs/plano-execucao-2026-12-25/execucao/DECISOES.md` (novo), `docs/plano-execucao-2026-12-25/plano_200_etapas.csv` (coluna `status`)
- **Checklist de conclusão:**
  - [ ] `execucao/DECISOES.md` tem uma linha por decisão D01–D31 (respondida ou "sem resposta")
  - [ ] Toda etapa com decisão respondida está `liberada` ou `encerrada por decisão` no CSV
  - [ ] Aprovação humana registrada (quem/quando) para cada resposta
  - [ ] CP-R0 completo
- **Evidência a anexar:** link da mensagem/registro de cada resposta.
- **Rollback:** RB-R0
- **Se travar:** ST; sem resposta, as etapas seguem `bloqueada` e o relatório final (E199) lista as decisões que faltaram.
