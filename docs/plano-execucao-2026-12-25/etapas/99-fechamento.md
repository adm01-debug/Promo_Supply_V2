# Fechamento — E191 a E200

> Parte do [PLANO_200_ETAPAS.md](../PLANO_200_ETAPAS.md). Códigos `CP-*`, `RB-*` e `ST` estão nas Regras globais (seção 4 do plano).

**Objetivo de negócio:** provar o que mudou, dar baixa formal em cada item da auditoria e entregar ao dono um relatório único com o que foi feito, o que foi encerrado por decisão e o que continua aberto.
**Depende de:** as verificações das 8 ondas (E029, E061, E083, E109, E131, E151, E171, E190). **Paralelismo:** E191 ∥ E192; E195 ∥ E196 ∥ E197; o resto em sequência.
**Regra do fechamento:** nenhuma etapa daqui corrige código ou banco; o que aparecer de novo vai para "Achados fora de escopo".

### E191 — Reexecutar a linha de base de qualidade e comparar com o início
- **Rastreio:** estrutural (§6 Fechamento); compara com E002
- **Onda / ordem:** Fechamento · depende de: E029, E061, E083, E109, E131, E151, E171, E190 · paralelo com: E192
- **Objetivo de negócio:** mostrar em números se o sistema ficou melhor ou pior do que estava antes do plano.
- **Tipo · Risco · Esforço · Aprovação humana:** leitura · R0 · M · não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** a auditoria não reexecutou lint, testes nem guards (B5-908); E002 gravou a linha de base no início do plano.
- **Escopo — fazer:** rodar na `main` do dia os mesmos 5 comandos de E002 (typecheck, lint, testes, guards, `deno check`) e montar a tabela antes × depois.
- **Escopo — NÃO fazer:** corrigir falha encontrada; alterar configuração de lint/teste.
- **Arquivos/objetos esperados:** `docs/plano-execucao-2026-12-25/execucao/E191.md` (novo)
- **Checklist de conclusão:**
  - [ ] Os 5 comandos rodaram, com o sha da `main` usado
  - [ ] Tabela antes (E002) × depois por comando: totais e falhas
  - [ ] Cada falha nova tem a etapa de origem apontada (pelo PR que a introduziu) ou vai para "Achados fora de escopo"
  - [ ] Resultado registrado + decisão de fluxo: falha nova causada por etapa do plano reabre essa etapa
  - [ ] CP-L completo
- **Evidência a anexar:** saídas resumidas e a tabela.
- **Rollback:** RB-L
- **Se travar:** ST; se a suíte não rodar no ambiente do agente, usar o último run do workflow `main.yml` e dizer isso.

### E192 — Refotografar a produção e comparar com o início
- **Rastreio:** estrutural (§6 Fechamento); compara com E003
- **Onda / ordem:** Fechamento · depende de: E029, E061, E083, E109, E131, E151, E171, E190 · paralelo com: E191
- **Objetivo de negócio:** confirmar que toda mudança de produção feita pelo plano está registrada — e que nada mudou sem registro.
- **Tipo · Risco · Esforço · Aprovação humana:** leitura · R0 · M · não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** a auditoria foi feita sem consultar o banco; E003 gravou a fotografia inicial (rotinas agendadas, funções publicadas, migrations, contagens, configuração de Auth e nomes de secrets).
- **Escopo — fazer:** repetir as 6 leituras de E003 e listar as diferenças; casar cada diferença com a etapa e a aprovação registrada em `execucao/APROVACOES.md`.
- **Escopo — NÃO fazer:** qualquer escrita em produção; copiar valores de secrets ou dados pessoais.
- **Arquivos/objetos esperados:** `docs/plano-execucao-2026-12-25/execucao/E192.md` (novo)
- **Checklist de conclusão:**
  - [ ] As 6 listas coletadas com data e hora
  - [ ] Tabela de diferenças antes × depois, cada linha com a etapa responsável e a aprovação (para mudança R3)
  - [ ] Diferença sem etapa responsável listada à parte e levada a "Achados fora de escopo"
  - [ ] Migrations aplicadas = pasta `supabase/migrations` (diferença nomeada ou "nenhuma")
  - [ ] Resultado registrado + decisão de fluxo
  - [ ] CP-L completo
- **Evidência a anexar:** consultas usadas e tabela de diferenças.
- **Rollback:** RB-L
- **Se travar:** ST; sem acesso de leitura ao banco, usar a branch `contexto` e registrar a data dela como limite.

### E193 — Conferir a matriz: cada item da auditoria com destino final e prova
- **Rastreio:** estrutural (§6 Fechamento); cobre todos os IDs da matriz
- **Onda / ordem:** Fechamento · depende de: E191, E192 · paralelo com: nenhuma
- **Objetivo de negócio:** nenhum item da auditoria fica sem resposta: feito, encerrado por decisão, bloqueado ou excluído com motivo.
- **Tipo · Risco · Esforço · Aprovação humana:** leitura · R0 · M · não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** o plano parte de 702 linhas abertas do Anexo B e 22 itens derivados; `matriz_rastreabilidade.csv` traz uma linha por ID com o destino (etapas ou código de exclusão).
- **Escopo — fazer:** para cada ID: conferir que a situação final está preenchida e que a etapa citada tem arquivo `execucao/E<NNN>.md` com a evidência; conferir por amostragem (1 em cada 10) que a evidência prova o item; listar os que seguem `aberto`, `parcial` ou `bloqueado`.
- **Escopo — NÃO fazer:** alterar a situação de um item sem evidência; reclassificar item da auditoria.
- **Arquivos/objetos esperados:** `docs/plano-execucao-2026-12-25/execucao/E193.md` (novo), `docs/plano-execucao-2026-12-25/matriz_rastreabilidade.csv` (só correção de preenchimento)
- **Checklist de conclusão:**
  - [ ] 0 IDs com a coluna `situacao` vazia
  - [ ] Contagem por situação (resolvido, parcial, encerrado por decisão, bloqueado, aberto, excluído) registrada e igual ao total de IDs
  - [ ] Amostra de 1 em cada 10 IDs resolvidos conferida contra a evidência, com o resultado
  - [ ] Resultado registrado + decisão de fluxo: item sem evidência volta para a etapa de origem
  - [ ] CP-L completo
- **Evidência a anexar:** contagem e lista da amostra.
- **Rollback:** RB-L
- **Se travar:** ST.

### E194 — Revalidar os itens "não verificáveis" que sobraram
- **Rastreio:** estrutural (§4, itens ⚠); cobre os IDs que a auditoria marcou como não verificáveis e que seguem sem veredito na matriz
- **Onda / ordem:** Fechamento · depende de: E193 · paralelo com: nenhuma
- **Objetivo de negócio:** reduzir ao mínimo o que termina o plano como "não se sabe".
- **Tipo · Risco · Esforço · Aprovação humana:** leitura · R0 · M · não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** 64 linhas do Anexo B estavam como "não verificável" porque a auditoria não tinha acesso a banco, painéis ou execução; cada uma foi atribuída a uma etapa de verificação ou excluída com evidência posterior.
- **Escopo — fazer:** listar os IDs de origem "não verificável" que não chegaram a veredito; tentar a verificação mais barata de cada um (consulta de leitura, grep, run de workflow); registrar o veredito ou o motivo exato de continuar sem.
- **Escopo — NÃO fazer:** corrigir o que a verificação revelar (vira achado ou reabre a etapa de origem).
- **Arquivos/objetos esperados:** `docs/plano-execucao-2026-12-25/execucao/E194.md` (novo)
- **Checklist de conclusão:**
  - [ ] Lista dos IDs sem veredito tirada da matriz (ou "nenhum")
  - [ ] Cada ID com: verificação tentada, saída e veredito (confirmado / não se confirma / segue não verificável, com o motivo)
  - [ ] Resultado registrado + decisão de fluxo: confirmado → "Achados fora de escopo" ou etapa de origem reaberta
  - [ ] CP-L completo
- **Evidência a anexar:** tabela dos IDs.
- **Rollback:** RB-L
- **Se travar:** ST.

### E195 — Anexo de fechamento na auditoria de origem
- **Rastreio:** estrutural (§6 Fechamento); fecha o ciclo da auditoria de 29/11
- **Onda / ordem:** Fechamento · depende de: E193, E194 · paralelo com: E196, E197
- **Objetivo de negócio:** quem abrir a auditoria no futuro vê na própria auditoria o que aconteceu com cada item.
- **Tipo · Risco · Esforço · Aprovação humana:** docs · R0 · P · não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** `docs/auditoria-revalidacao-2026-11-29.md` já recebeu anexos datados de acompanhamento (F, G e H, de 02/12 a 12/12); o costume do documento é anexar, não reescrever.
- **Escopo — fazer:** acrescentar um anexo novo e datado com a contagem final por situação, o link para a matriz e para o relatório final, e a lista dos itens que seguem abertos.
- **Escopo — NÃO fazer:** alterar linhas do Anexo B ou dos anexos anteriores (os IDs do plano dependem do número da linha).
- **Arquivos/objetos esperados:** `docs/auditoria-revalidacao-2026-11-29.md` (só acréscimo no fim do arquivo)
- **Checklist de conclusão:**
  - [ ] Diff do PR só tem linhas acrescentadas depois da última linha atual
  - [ ] `git show 3881673:docs/auditoria-revalidacao-2026-11-29.md | sed -n 263p` continua igual à linha 263 do arquivo novo (IDs preservados)
  - [ ] Contagens do anexo = contagens de E193
  - [ ] CP-R0 completo
- **Evidência a anexar:** diff.
- **Rollback:** RB-R0
- **Se travar:** ST.

### E196 — Caderno de pendências reconciliado com o resultado do plano
- **Rastreio:** estrutural (§6 Fechamento); reconcilia os itens PEN e as pendências vivas
- **Onda / ordem:** Fechamento · depende de: E193 · paralelo com: E195, E197
- **Objetivo de negócio:** o caderno do dia a dia deixa de listar como aberto o que o plano fechou — e passa a listar o que o plano deixou.
- **Tipo · Risco · Esforço · Aprovação humana:** docs · R0 · P · não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** `docs/pendencias/` é o caderno vivo (índice e arquivos por assunto, atualizado até 23/12); 14 itens dele entraram no plano como PEN-01 a PEN-14.
- **Escopo — fazer:** dar baixa no índice dos itens resolvidos, com a etapa; acrescentar os itens que o plano deixou abertos ou bloqueados por decisão; anotar a tabela sem uso apontada em E146.
- **Escopo — NÃO fazer:** apagar arquivo do caderno; mexer em pendência que não passou pelo plano.
- **Arquivos/objetos esperados:** `docs/pendencias/_indice.md`
- **Checklist de conclusão:**
  - [ ] Cada PEN-01 a PEN-14 tem no índice a situação final e a etapa
  - [ ] Itens abertos/bloqueados do plano constam do índice com o motivo
  - [ ] Nenhuma linha de pendência alheia ao plano foi alterada (conferido no diff)
  - [ ] CP-R0 completo
- **Evidência a anexar:** diff.
- **Rollback:** RB-R0
- **Se travar:** ST.

### E197 — PRs e branches do plano: nada esquecido aberto
- **Rastreio:** estrutural (§8 Regras globais); confere as regras de branch e PR
- **Onda / ordem:** Fechamento · depende de: E193 · paralelo com: E195, E196
- **Objetivo de negócio:** o repositório não termina com PR parada ou branch esquecida de etapa do plano.
- **Tipo · Risco · Esforço · Aprovação humana:** leitura · R0 · P · não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** as regras globais exigem uma branch e uma PR por etapa, com a branch apagada no merge; PR de risco R3 fica aberta até a aprovação.
- **Escopo — fazer:** listar PRs e branches cujo nome traz `-E<NNN>-`; classificar: mergeada, aberta aguardando aprovação (R3), aberta sem motivo, branch sem PR.
- **Escopo — NÃO fazer:** fechar PR, apagar branch ou mexer em PR/branch de outro agente — a etapa só lista.
- **Arquivos/objetos esperados:** `docs/plano-execucao-2026-12-25/execucao/E197.md` (novo)
- **Checklist de conclusão:**
  - [ ] Tabela etapa × PR × estado × branch existe?
  - [ ] Cada PR aberta tem o motivo (aguardando quem) e cada branch sem PR tem o dono identificado
  - [ ] Resultado registrado + decisão de fluxo: o que estiver aberto sem motivo volta para a etapa de origem
  - [ ] CP-L completo
- **Evidência a anexar:** a tabela, com data e hora da consulta.
- **Rollback:** RB-L
- **Se travar:** ST.

### E198 — Achados fora de escopo: consolidar e propor destino
- **Rastreio:** estrutural (§9, seção 9 do plano); reúne o que as etapas encontraram fora da auditoria
- **Onda / ordem:** Fechamento · depende de: E194, E195, E196, E197 · paralelo com: nenhuma
- **Objetivo de negócio:** o que apareceu pelo caminho vira uma lista priorizada para o dono, em vez de se perder.
- **Tipo · Risco · Esforço · Aprovação humana:** docs · R0 · P · não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** a auditoria é a única fonte de escopo do plano; tudo o que as etapas encontraram além dela foi mandado para a seção "Achados fora de escopo" do plano, sem execução.
- **Escopo — fazer:** juntar os achados registrados nos arquivos `execucao/`; eliminar repetidos; para cada um: o que é, onde foi visto, efeito no negócio e destino proposto (nova auditoria, pendência no caderno, descartar).
- **Escopo — NÃO fazer:** executar qualquer achado; detalhar falha de segurança aberta em repositório público (registrar só o efeito e avisar o dono por fora).
- **Arquivos/objetos esperados:** `docs/plano-execucao-2026-12-25/PLANO_200_ETAPAS.md` (seção 9)
- **Checklist de conclusão:**
  - [ ] Todo achado citado em `execucao/E*.md` aparece na seção 9 (contagem conferida)
  - [ ] Cada achado tem etapa de origem, efeito e destino proposto
  - [ ] Nenhum achado de segurança com detalhe explorável no texto
  - [ ] CP-R0 completo
- **Evidência a anexar:** diff.
- **Rollback:** RB-R0
- **Se travar:** ST.

### E199 — Relatório final ao dono
- **Rastreio:** estrutural (§12 Resposta final); resume o plano executado
- **Onda / ordem:** Fechamento · depende de: E198 · paralelo com: nenhuma
- **Objetivo de negócio:** o dono lê em uma página o que recebeu, o que ficou por decisão dele e o que ainda é risco.
- **Tipo · Risco · Esforço · Aprovação humana:** docs · R0 · P · não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** o plano tem 31 decisões pendentes (D01 a D31); as que ficarem sem resposta mantêm etapas bloqueadas e precisam constar do relatório.
- **Escopo — fazer:** relatório em linguagem de negócio: números finais (itens resolvidos, encerrados por decisão, bloqueados, abertos), o que mudou para o usuário por onda, decisões sem resposta com as etapas que seguram, riscos remanescentes e os próximos passos sugeridos.
- **Escopo — NÃO fazer:** afirmar como testado o que não tem evidência em `execucao/`; incluir segredo ou dado pessoal.
- **Arquivos/objetos esperados:** `docs/plano-execucao-2026-12-25/execucao/RELATORIO_FINAL.md` (novo)
- **Checklist de conclusão:**
  - [ ] Números do relatório = números de E193 (conferência registrada)
  - [ ] Cada decisão D01–D31 aparece como respondida (com a opção) ou sem resposta (com as etapas bloqueadas)
  - [ ] Cada afirmação de "funciona" cita a etapa e o arquivo de evidência
  - [ ] CP-R0 completo
- **Evidência a anexar:** link do relatório.
- **Rollback:** RB-R0
- **Se travar:** ST.

### E200 — Encerrar o plano
- **Rastreio:** estrutural (§6 Fechamento); encerra o controle do plano
- **Onda / ordem:** Fechamento · depende de: E199 · paralelo com: nenhuma
- **Objetivo de negócio:** fica registrado que o plano terminou, com o aceite do dono, e o que sobra segue por outro caminho.
- **Tipo · Risco · Esforço · Aprovação humana:** docs · R0 · P · sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** o plano é controlado por `plano_200_etapas.csv` (uma linha por etapa) e pelo cabeçalho do `PLANO_200_ETAPAS.md`.
- **Escopo — fazer:** preencher o status final das 200 linhas do CSV; gravar no cabeçalho do plano a data de encerramento e o link do relatório final; registrar o aceite do dono.
- **Escopo — NÃO fazer:** marcar como concluída etapa sem evidência; apagar a pasta do plano.
- **Arquivos/objetos esperados:** `docs/plano-execucao-2026-12-25/plano_200_etapas.csv`, `docs/plano-execucao-2026-12-25/PLANO_200_ETAPAS.md` (cabeçalho), `docs/plano-execucao-2026-12-25/execucao/APROVACOES.md`
- **Checklist de conclusão:**
  - [ ] 200 linhas do CSV com `status` final e, nas concluídas, `pr` e `data_conclusao` preenchidos
  - [ ] Cabeçalho do plano com data de encerramento e link do relatório
  - [ ] Aprovação humana registrada (quem/quando): aceite do dono ao relatório final
  - [ ] CP-R0 completo
- **Evidência a anexar:** link do PR e do registro do aceite.
- **Rollback:** RB-R0
- **Se travar:** ST; sem o aceite, o plano fica "entregue, aguardando aceite" e isso é dito no cabeçalho.
