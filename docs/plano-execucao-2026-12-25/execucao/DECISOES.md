# Decisões do dono — D01 a D31

- **Etapa:** E005 · **Data da abertura:** 2026-12-25 · **Agente:** copilot
- **Fonte:** `PLANO_200_ETAPAS.md`, seção 5
- **Regra:** nenhuma etapa que depende de escolha do dono começa por palpite de agente.

## Situação

**31 decisões, 0 respondidas, 60 etapas bloqueadas.**

Todas as colunas da tabela abaixo estão preenchidas pela leitura do plano. A coluna **Resposta** é a única que depende do dono — enquanto ela estiver vazia, a etapa correspondente segue `bloqueada` no CSV.

## Como responder

Basta dizer o número e a letra. Exemplos: `D01 (A)`, `D25 (B)`, ou `APROVADO` para aceitar todas as recomendações de uma vez. As decisões **reversíveis** (D11, D13, D14, D15, D16, D17, D26, D28, D29, D30) já têm aplicação prevista em caso de silêncio e podem ser liberadas sem discussão.

## O que muda mais o negócio

| ordem | decisão | etapas travadas | por quê |
|---|---|---|---|
| 1 | **D25** — pedido SPOT de dentro do sistema | 13 | é o maior bloco do plano. Sem resposta, 13 etapas ficam paradas. Decidir entre concluir, só limpar o robô, ou não mexer. |
| 2 | **D21** — quem aprova o quê | 7 | hoje a alçada (2.500 / 10.000 / 50.000) é só rótulo; uma regra única aprova tudo. Mexe com controle de gasto. |
| 3 | **D18** — banco de teste separado | 5 | sem ele, os testes completos continuam desligados e qualquer teste encosta em pedido real. |
| 4 | **D01** — senha exposta no histórico | 3 | a senha da conta de teste está legível no histórico público do repositório. É a única urgência real da lista. |
| 5 | **D22** — o que a devolução muda | 3 | estoque e financeiro hoje ficam manuais; o botão "Autorizar redespacho" abre outra coisa. |

## As 31 decisões

| # | etapas | pergunta | recomendação do plano | se não houver resposta | etapas |
|---|---|---|---|---|---|
| D01 | 3 | Trocar já a senha da conta de teste que ficou exposta e ligar a varredura de segredos do GitHub? | (A), hoje | a senha não é trocada e o risco fica registrado como aberto em E029; E007 ainda pode tirar o texto do arquivo, se você aprovar só isso | E006, E007, E008 |
| D02 | 2 | Fechar o cadastro público, deixando entrar só quem for convidado? | (A) | E009 mede o estado real e o item segue aberto | E010, E011 |
| D03 | 1 | Contratar o plano que bloqueia senha errada também no servidor? | (B) por enquanto, com o segundo fator dos administradores (D04) como proteção | vale (B) provisoriamente e o item segue aberto | E012 |
| D04 | 1 | Exigir segundo fator de login dos administradores? | (A), com uma semana para todos cadastrarem | não iniciar | E022 |
| D05 | 2 | Quais rotinas de segurança e de saúde do banco devem rodar sozinhas? | (A) | não agendar e registrar como desligadas | E025, E067 |
| D06 | 1 | Religar o login com Google ou passar os 2 usuários para senha? | (B), pela simplicidade; são só 2 pessoas | não iniciar; os 2 usuários seguem sem conseguir entrar | E027 |
| D07 | 1 | Restringir de onde o banco aceita conexão e exigir conexão cifrada? | (A), nessa ordem | não iniciar | E028 |
| D08 | 1 | Bloquear ordem de compra quando a cotação vencedora está sem preço? | (A) | não iniciar | E049 |
| D09 | 1 | Ligar o envio de e-mail e o aviso no Slack? | (B); some o Slack se a equipe usar | não iniciar | E065 |
| D10 | 2 | Aplicar no banco as mudanças já prontas que esperam sua autorização? | (A), depois de ler a lista em linguagem de negócio | E069 entrega a lista e nada é aplicado | E070, E072 |
| D11 | 1 | Os painéis de dependências técnicas ficam ou saem? | (A) | aplicar (A), que é reversível | E077 |
| D12 | 1 | O que fazer com pedidos XBZ pagos sem débito registrado? | (A) agora; (B) só se a lista for grande | a lista pode ser levantada, sem nenhum lançamento | E081 |
| D13 | 1 | No chat com fornecedor, quais botões ficam? | (A) | aplicar (A), que é reversível | E085 |
| D14 | 1 | Onde ficam os botões flutuantes no celular? | (A) | aplicar (A) | E086 |
| D15 | 1 | O leilão deve prorrogar quando há lance no último minuto? | (A), até o leilão ter uso real | aplicar (A) | E093 |
| D16 | 1 | Exportar para planilha solicitações, fornecedores, cotações e pagamentos? | (B) se alguém pede planilha hoje; senão, (A) | aplicar (A) | E099 |
| D17 | 1 | O editor visual de fluxos continua na tela? | (A) | aplicar (A) | E101 |
| D18 | 5 | Criar um banco de teste separado do banco real? | (A) | não criar nada; os itens ficam bloqueados | E110, E111, E112, E117 (+1) |
| D19 | 1 | Onde guardar uma cópia diária do banco fora da Supabase? | (A) | não iniciar; o risco vai para o relatório final | E129 |
| D20 | 1 | Como tratar atualizações de bibliotecas e a cota de automação do GitHub? | (A); reavaliar (B) com a medição em mãos | entregar só a medição | E130 |
| D21 | 7 | Quem aprova o quê? | (A) | a alçada segue como rótulo; da fila importada, só a medição | E132, E133, E134, E136 (+3) |
| D22 | 3 | O que uma devolução muda no estoque, no pedido e no pagamento, e o que faz o botão "Autorizar redespacho"? | (A) | só E143, que acerta o nome do botão; E141 e E142 não começam | E141, E142, E143 |
| D23 | 1 | Em que momento o orçamento do centro de custo é consumido? | (A) | entregar só a medição | E145 |
| D24 | 1 | Remover o cadastro de usuário por organização que nunca foi usado? | (A) | manter e registrar como sem uso | E147 |
| D25 | 13 | Vale concluir o pedido SPOT feito de dentro do sistema? | (A) se a SPOT tem volume que justifique; senão, (B) | todas ficam bloqueadas | E152, E153, E154, E155 (+9) |
| D26 | 1 | O PunchOut deve conectar de verdade em algum fornecedor? | (B), até existir fornecedor interessado | aplicar (B) | E165 |
| D27 | 1 | Abrir o portal para fornecedores entrarem por convite? | (A), depois das Ondas 5 e 6 | a etapa fica bloqueada e o convite continua desligado | E166 |
| D28 | 1 | O contrato precisa sair em PDF pelo sistema? | (B); (A) se o arquivo precisar ficar guardado | aplicar (B) | E170 |
| D29 | 1 | O sistema vai ter inglês e espanhol? | (A) | aplicar (A) | E176 |
| D30 | 1 | Encerrar a reorganização interna de pastas que ficou pela metade? | (A) | aplicar (A) | E182 |
| D31 | 1 | As metas dos painéis são da empresa ou de cada pessoa? | (B) | entregar só a parte que não depende disso. - Nunca commitar em `main`; toda mudança entra por PR com squash-merge, e a branch é apagada depois. - Merge na `main` publica em produção (Vercel): depois do merge, conferir se o deploy subiu. - Só com aprovação dele: migration em produção, CI e workflows, segredos, infraestrutura, deleção de dado, mudança de arquitetura e custo. - Segredo nunca entra em código, commit, PR ou evidência. - Escrita no GitHub pelo conector `GITHUB - MCP - FOREVER`. - CI vermelha por erro que já estava na `main`: não mergear por conta própria; dizer qual verificação falhou. - As etapas de "depende de" estão `concluída` ou `encerrada por decisão`. Se uma delas está bloqueada e a decisão tem "se não houver resposta", vale o que esse texto manda. - Etapa com decisão pendente só começa quando E005 a marcar `liberada`. Nesse caso, a resposta registrada em `execucao/DECISOES.md` (quem e quando) é a aprovação humana da etapa. Se ela também for R3, a aplicação ainda pede registro próprio em `APROVACOES.md`. - "Paralelo com" lista pares conferidos, sem arquivo ou tabela em comum. Duas etapas fora dessa lista só correm juntas se os campos "Arquivos/objetos esperados" não se cruzarem. - A verificação de onda roda quando as etapas da onda estiverem concluídas, bloqueadas ou encerradas, e lista o que ficou aberto. - **CP-L (leitura):** nenhuma escrita em código, banco ou serviço · comando ou consulta e a saída gravados em `execucao/E<NNN>.md`, com data · decisão de fluxo escrita (seguir para qual etapa, ou fechar o item) · o arquivo de evidência entra por PR de documentação. - **CP-R0 (documento ou código morto):** diff só nos arquivos da etapa · PR aberta com etapa e IDs · CI verde, ou falha herdada nomeada · PR mergeada e branch apagada · CSV e matriz atualizados. - **CP-R1 (tela e lógica):** tudo de CP-R0 · typecheck, lint e testes dos arquivos tocados sem erro novo em relação a E002 · deploy da Vercel em `Ready` (id registrado) · comportamento conferido em produção, com captura, request ou log. - **CP-R2 (função, integração ou rotina):** tudo de CP-R1 que se aplicar · função publicada (versão registrada) · uma chamada real ou um log de execução com o resultado esperado. - **CP-R3 (exige aprovação):** aprovação humana registrada em `execucao/APROVACOES.md` (quem e quando) **antes** de aplicar · estado anterior ou backup registrado e reversão pronta · PR não mergeada antes da aprovação · aplicação pelo canal oficial (`aplicar-migration-prod.yml` para banco; o dono no painel para configuração) · conferência depois, por consulta ou leitura real. - **RB-L:** nada a reverter. - **RB-R0:** reverter a PR. - **RB-R1:** reverter a PR e conferir o novo deploy, ou promover o deploy anterior na Vercel. - **RB-R2:** RB-R1 e publicar a versão anterior da função, ou desagendar a rotina. - **RB-R3:** aplicar a reversão versionada em `supabase/rollbacks/` pelo mesmo canal; em configuração, voltar ao valor anterior anotado; em segredo, cadastrar outro. - **ST:** parar, gravar o erro exato na evidência, marcar `bloqueada (motivo)` no CSV e avisar o dono se depender de decisão ou acesso. Não pular a trava, não ampliar o escopo e não começar outra etapa em cima dela. - `🔄` reconfirmar a evidência no HEAD ou na produção antes de agir. `⚠` fato não confirmado por este plano. - **R0** documento ou código morto · **R1** tela e lógica reversível · **R2** integração, função ou rotina · **R3** exige aprovação humana. - **P**, **M**, **G**: esforço pequeno, médio e grande. - **IDs `B<seção>-<linha>`:** seção do Anexo B e número da linha em `docs/auditoria-revalidacao-2026-11-29.md` no commit `3881673`. Para ler um item: `git show 3881673:docs/auditoria-revalidacao-2026-11-29.md | sed -n '<linha>p'`. - **IDs derivados:** `OBS-F-*` e `OBS-H-*` vêm dos Anexos F e H; `PEN-*` vêm do caderno `docs/pendencias/` (lista na seção 7) | E044 |

## Respostas

| decisão | resposta | quem | quando | onde está o registro |
|---|---|---|---|---|
| — | — | — | — | nenhuma resposta registrada até 2026-12-25 |

**Preencher uma linha por decisão respondida**, com o link da mensagem ou do registro onde o dono respondeu. É essa linha que autoriza a etapa a sair de `bloqueada` para `liberada`.

## O que a etapa E005 entrega agora

| item do checklist | estado |
|---|---|
| `DECISOES.md` com uma linha por decisão D01–D31 | feito (31 linhas, todas "sem resposta") |
| Toda etapa com decisão respondida está `liberada` no CSV | não se aplica: nenhuma respondida |
| Aprovação humana registrada (quem/quando) | não se aplica: nenhuma respondida |
| CP-R0 completo | feito: diff só nos arquivos da etapa, PR de documentação |

A etapa **não está concluída** no sentido do plano — está aberta por definição, e o plano diz que E005 é reaberta sempre que o dono responder uma decisão. O que ela entrega hoje é o lugar onde as respostas serão registradas, com a conta exata do que cada uma destrava.

## Rollback

RB-R0: reverter a PR.
