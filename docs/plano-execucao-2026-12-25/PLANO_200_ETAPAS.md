# Plano de execução em 200 etapas — Promo Supply V2

## 1. Cabeçalho

| Campo | Valor |
|---|---|
| Sistema | Promo Supply V2 · `adm01-debug/Promo_Supply_V2` · branch base `main` |
| Data do plano | 25/12/2026 |
| HEAD atual usado | `c56fba1` (25/12/2026 03:07) |
| HEAD auditado | `2a86602` (auditoria de 20/11) e `2e6555b` (revalidação de 29/11) |
| Itens em aberto | **724**: 702 linhas abertas no Anexo B da revalidação + 22 itens derivados |
| Cobertos por etapas | **468** (450 linhas + 18 derivados) |
| Excluídos com motivo | **256** (252 linhas + 4 derivados), fora as 28 linhas que a própria auditoria já dá como implementadas |
| Etapas | **200**: 5 de preparação, 185 em 8 ondas, 10 de fechamento |
| Decisões do dono | **31** (D01 a D31); seguram 60 etapas até a resposta |
| Etapas que exigem aprovação antes de aplicar (R3) | **51** |

### Auditoria usada

Há mais de uma auditoria. As três fontes abaixo foram lidas inteiras; onde divergem, vale a mais recente.

| Fonte | Linhas | Bytes | Papel |
|---|---|---|---|
| `docs/auditoria-implementacao-261120.md` (PR #175) | 1.285 | 224.416 | auditoria original, 20/11 |
| `docs/auditoria-revalidacao-2026-11-29.md` | 1.312 | 447.398 | revalidação item a item; o Anexo B tem 730 linhas e é a base do inventário; Anexos F, G e H trazem fechamentos até 12/12 |
| `docs/pendencias/` (20 arquivos) | 2.607 | 226.723 | caderno vivo até 23/12: fechamentos, decisões e pendências posteriores |

Não entraram no escopo: `docs/qa/*` (já absorvido pela seção B.1 da revalidação), `docs/auditoria-design/*` (tem plano próprio), `DOCS/ESTADO/*` e `docs/prod-readiness.md` (superados) e as auditorias técnicas de dezembro (outro trabalho).

### O que mudou depois da auditoria

Entre `2e6555b` e o HEAD atual há 630 commits e 1.676 arquivos alterados. Por isso 156 etapas começam por um item `🔄` (reconfirmar a evidência). Se o item já estiver resolvido, a etapa fecha como "resolvido por terceiros", com a prova.

### Limites deste plano

- **A produção não foi consultada.** O que depende de banco, painel ou secret está marcado `🔄` ou `⚠` e começa por uma leitura.
- **21 etapas são estruturais** (preparação, verificação de onda e fechamento). Elas não resolvem um item: sustentam ou conferem os das outras, como o próprio modelo do plano pede.
- **As 200 etapas ficam em `etapas/`**, um arquivo por onda, porque um arquivo único passaria de 300 KB e ficaria ruim de abrir. A seção 6 leva a cada um.
- **Repositório público:** itens de segurança são citados pelo ID, sem detalhe além do que a auditoria já publica.

## 2. Resumo para o dono

1. **Onda 1:** fecha senha exposta, cadastro aberto e acessos sem checagem.
2. **Onda 2:** tira da tela número inventado ou errado.
3. **Onda 3:** faz alerta, rotina e integração rodarem de verdade, ou registra que estão desligados.
4. **Onda 4:** todo botão faz o que diz; o que não serve sai.
5. **Onda 5:** testes automáticos, banco de teste e cópia diária do banco fora do fornecedor.
6. **Onda 6:** alçada de aprovação, devolução e orçamento seguindo a sua regra.
7. **Onda 7:** pedido SPOT, PunchOut, portal do fornecedor e IA, cada um só se você decidir.
8. **Onda 8:** acessibilidade e documentos que hoje prometem o que não existe.
9. **Depende de você:** responder 31 decisões. As que mais liberam são D25 (13 etapas), D21 (7) e D18 (5); a mais urgente é D01.
10. **Pode começar já:** 140 etapas não esperam decisão, embora algumas venham depois de outras na fila.

## 3. Decisões pendentes

Cada resposta é gravada pela etapa E005 em `execucao/DECISOES.md`. "Prazo" está em número de etapas, porque o tempo depende de quem executa. Valores de plano ou serviço pago precisam ser confirmados no fornecedor antes de contratar.

**D01 — Trocar já a senha da conta de teste que ficou exposta e ligar a varredura de segredos do GitHub?**
- Itens afetados: B1-263, B5-970
- (A) Trocar e ligar: sem custo; 3 etapas; risco baixo, só atualizar os cofres que usam a senha. (B) Deixar como está: sem custo; a senha segue legível no histórico público.
- Recomendação: (A), hoje.
- Etapas bloqueadas: E006, E007, E008
- Se não houver resposta: a senha não é trocada e o risco fica registrado como aberto em E029; E007 ainda pode tirar o texto do arquivo, se você aprovar só isso.

**D02 — Fechar o cadastro público, deixando entrar só quem for convidado?**
- Itens afetados: B1-264, B1-265, B1-266
- (A) Só convite: sem custo; 2 etapas; quem precisar de conta pede convite. (B) Manter aberto: qualquer pessoa pode criar conta pela API.
- Recomendação: (A).
- Etapas bloqueadas: E010, E011
- Se não houver resposta: E009 mede o estado real e o item segue aberto.

**D03 — Contratar o plano que bloqueia senha errada também no servidor?**
- Itens afetados: B1-277, B2-333, B3-620
- (A) Contratar: custo mensal do plano Team ou superior da Supabase; 1 etapa; bloqueio vale por qualquer caminho. (B) Não contratar: sem custo; o bloqueio continua só na tela.
- Recomendação: (B) por enquanto, com o segundo fator dos administradores (D04) como proteção.
- Etapas bloqueadas: E012
- Se não houver resposta: vale (B) provisoriamente e o item segue aberto.

**D04 — Exigir segundo fator de login dos administradores?**
- Itens afetados: B3-484, OBS-F-02
- (A) Exigir, com data de corte: sem custo; 1 etapa; cada administrador cadastra um aplicativo no celular. (B) Deixar opcional: uma senha vazada basta para entrar como administrador.
- Recomendação: (A), com uma semana para todos cadastrarem.
- Etapas bloqueadas: E022
- Se não houver resposta: não iniciar.

**D05 — Quais rotinas de segurança e de saúde do banco devem rodar sozinhas?**
- Itens afetados: B3-640, B3-646, B4-734, B4-737, B4-751, B4-752, B4-862
- (A) Agendar um conjunto pequeno (validade de senhas de serviço, limpeza de pedidos de senha vencidos, desvio de permissões e as varreduras mais úteis): sem custo novo; 2 etapas; consome pouco do plano Free. (B) Não agendar: os problemas só aparecem quando alguém procurar.
- Recomendação: (A).
- Etapas bloqueadas: E025, E067
- Se não houver resposta: não agendar e registrar como desligadas.

**D06 — Religar o login com Google ou passar os 2 usuários para senha?**
- Itens afetados: B3-346, B3-388, OBS-F-03
- (A) Religar: sem custo; 1 etapa; mais um meio de entrada para manter. (B) Migrar os 2 e tirar o botão: sem custo; 1 etapa; os 2 recebem convite novo.
- Recomendação: (B), pela simplicidade; são só 2 pessoas.
- Etapas bloqueadas: E027
- Se não houver resposta: não iniciar; os 2 usuários seguem sem conseguir entrar.

**D07 — Restringir de onde o banco aceita conexão e exigir conexão cifrada?**
- Itens afetados: OBS-F-01
- (A) Exigir cifra agora e restringir endereços depois do levantamento: sem custo; 1 etapa; pode derrubar integração que conecta direto e não foi mapeada. (B) Manter: porta aberta a qualquer endereço.
- Recomendação: (A), nessa ordem.
- Etapas bloqueadas: E028
- Se não houver resposta: não iniciar.

**D08 — Bloquear ordem de compra quando a cotação vencedora está sem preço?**
- Itens afetados: B1-281, B1-282
- (A) Bloquear: sem custo; 1 etapa; o comprador precisa preencher o preço. (B) Continuar usando o valor estimado: a ordem pode sair com preço errado.
- Recomendação: (A).
- Etapas bloqueadas: E049
- Se não houver resposta: não iniciar.

**D09 — Ligar o envio de e-mail e o aviso no Slack?**
- Itens afetados: PEN-06
- (A) Ligar os dois: custo do serviço de e-mail conforme o volume; 1 etapa. (B) Só e-mail: mesmo custo e um canal a menos. (C) Nenhum: alertas ficam só dentro do sistema.
- Recomendação: (B); some o Slack se a equipe usar.
- Etapas bloqueadas: E065
- Se não houver resposta: não iniciar.

**D10 — Aplicar no banco as mudanças já prontas que esperam sua autorização?**
- Itens afetados: PEN-01, PEN-03
- (A) Autorizar a lista que E069 vai entregar, uma a uma: sem custo; 2 etapas; cada mudança tem caminho de volta. (B) Recusar: o código já feito continua sem efeito.
- Recomendação: (A), depois de ler a lista em linguagem de negócio.
- Etapas bloqueadas: E070, E072
- Se não houver resposta: E069 entrega a lista e nada é aplicado.

**D11 — Os painéis de dependências técnicas ficam ou saem?**
- Itens afetados: B3-496, B3-497, B3-498, B4-899
- (A) Remover os 2 que nunca têm dado: sem custo; 1 etapa. (B) Criar os geradores: mais trabalho e minutos de CI.
- Recomendação: (A).
- Etapas bloqueadas: E077
- Se não houver resposta: aplicar (A), que é reversível.

**D12 — O que fazer com pedidos XBZ pagos sem débito registrado?**
- Itens afetados: OBS-H-01
- (A) O financeiro confere a lista e corrige caso a caso: sem custo; 1 etapa. (B) O sistema passa a lançar sozinho: exige regra nova e etapa extra.
- Recomendação: (A) agora; (B) só se a lista for grande.
- Etapas bloqueadas: E081
- Se não houver resposta: a lista pode ser levantada, sem nenhum lançamento.

**D13 — No chat com fornecedor, quais botões ficam?**
- Itens afetados: B3-531, B3-596 a B3-603
- (A) Ligar perfil, cotações e desempenho; remover telefone, vídeo, anexo, emoji e bloqueio: sem custo; 1 etapa. (B) Implementar outros à sua escolha: uma entrega a mais por botão.
- Recomendação: (A).
- Etapas bloqueadas: E085
- Se não houver resposta: aplicar (A), que é reversível.

**D14 — Onde ficam os botões flutuantes no celular?**
- Itens afetados: B3-532, B5-966, B5-967
- (A) Esconder enquanto um painel estiver aberto: sem custo; 1 etapa. (B) Mudar de lugar: precisa de desenho novo.
- Recomendação: (A).
- Etapas bloqueadas: E086
- Se não houver resposta: aplicar (A).

**D15 — O leilão deve prorrogar quando há lance no último minuto?**
- Itens afetados: B3-411
- (A) Tirar o aviso que promete isso: sem custo; 1 etapa. (B) Criar a prorrogação: mudança no banco, com aprovação.
- Recomendação: (A), até o leilão ter uso real.
- Etapas bloqueadas: E093
- Se não houver resposta: aplicar (A).

**D16 — Exportar para planilha solicitações, fornecedores, cotações e pagamentos?**
- Itens afetados: B3-566, B4-816
- (A) Remover o código parado: sem custo; 1 etapa. (B) Ligar o botão nas telas que você usa: sem custo; 1 etapa e um pouco mais de teste.
- Recomendação: (B) se alguém pede planilha hoje; senão, (A).
- Etapas bloqueadas: E099
- Se não houver resposta: aplicar (A).

**D17 — O editor visual de fluxos continua na tela?**
- Itens afetados: B3-362, B3-363, B3-573, B4-770
- (A) Tirar o desenho estático e mostrar os fluxos reais: sem custo; 1 etapa. (B) Construir o editor: projeto próprio, fora deste plano.
- Recomendação: (A).
- Etapas bloqueadas: E101
- Se não houver resposta: aplicar (A).

**D18 — Criar um banco de teste separado do banco real?**
- Itens afetados: B1-318, B3-634, B3-652, B3-656, B3-668, B3-670, B3-674, B3-675, B3-684, B3-685, B3-686, B4-858, B4-859, B4-887, B4-891
- (A) Criar: pode ser gratuito ou ter custo mensal, conforme o limite da conta; 5 etapas; testes deixam de encostar em pedido real. (B) Não criar: sem custo; os testes completos continuam desligados.
- Recomendação: (A).
- Etapas bloqueadas: E110, E111, E112, E117, E118
- Se não houver resposta: não criar nada; os itens ficam bloqueados.

**D19 — Onde guardar uma cópia diária do banco fora da Supabase?**
- Itens afetados: B3-623, B3-626, B4-857, OBS-H-04
- (A) Armazenamento em nuvem da empresa, cifrado, com 30 dias de cópias: custo baixo, conforme o tamanho; 1 etapa. (B) Não guardar: perda da conta ou falha do fornecedor significa perder os dados.
- Recomendação: (A).
- Etapas bloqueadas: E129
- Se não houver resposta: não iniciar; o risco vai para o relatório final.

**D20 — Como tratar atualizações de bibliotecas e a cota de automação do GitHub?**
- Itens afetados: PEN-05, OBS-H-02
- (A) Reduzir a frequência das rotinas e aceitar só correções de segurança: sem custo; 1 etapa. (B) Pagar minutos extras: custo mensal variável. (C) Manter: as verificações param quando a cota acaba.
- Recomendação: (A); reavaliar (B) com a medição em mãos.
- Etapas bloqueadas: E130
- Se não houver resposta: entregar só a medição.

**D21 — Quem aprova o quê?**
- Itens afetados: B1-279, B1-280, B4-723, PEN-04, PEN-14
- Preciso de três respostas: quem é Coordenador, Diretor e Sócio em cada empresa; se escolher a cotação vencedora só registra o vencedor ou também aprova abaixo de um valor; e o destino das 281 solicitações importadas em 24/11 que estão paradas.
- (A) Ligar a alçada com as faixas já desenhadas (2.500, 10.000 e 50.000), escolher vencedora só registra, e arquivar as importadas depois de conferir a lista: sem custo; 7 etapas. (B) Manter como está: a alçada é só um rótulo e uma regra única aprova tudo.
- Recomendação: (A).
- Etapas bloqueadas: E132, E133, E134, E136, E137, E138, E139
- Se não houver resposta: a alçada segue como rótulo; da fila importada, só a medição.

**D22 — O que uma devolução muda no estoque, no pedido e no pagamento, e o que faz o botão "Autorizar redespacho"?**
- Itens afetados: B1-291, B3-576
- (A) Ao receber a devolução, dar baixa no estoque do local informado, marcar o pedido e abrir crédito com o fornecedor; o botão passa a se chamar "Devolução / troca", que é o que ele abre: sem custo; 3 etapas. (B) Só registrar: estoque e financeiro continuam manuais. Reenvio de mercadoria de verdade seria um projeto próprio.
- Recomendação: (A).
- Etapas bloqueadas: E141, E142, E143
- Se não houver resposta: só E143, que acerta o nome do botão; E141 e E142 não começam.

**D23 — Em que momento o orçamento do centro de custo é consumido?**
- Itens afetados: B4-731
- (A) Reservar na aprovação e consumir no pagamento: sem custo; 1 etapa; mostra o que já está comprometido. (B) Só no pagamento: mais simples, mas o saldo parece maior do que é.
- Recomendação: (A).
- Etapas bloqueadas: E145
- Se não houver resposta: entregar só a medição.

**D24 — Remover o cadastro de usuário por organização que nunca foi usado?**
- Itens afetados: B4-735
- (A) Remover, com volta preparada: sem custo; 1 etapa. (B) Passar a usar: muda como o sistema separa as empresas, fora deste plano.
- Recomendação: (A).
- Etapas bloqueadas: E147
- Se não houver resposta: manter e registrar como sem uso.

**D25 — Vale concluir o pedido SPOT feito de dentro do sistema?**
- Itens afetados: B3-394, B3-398, B3-399, B3-400, B3-636, B4-725, B5-977, B5-978, B5-984 a B5-987, B5-989 a B5-995, B5-997 a B5-1004, B5-1006
- (A) Concluir: 13 etapas, sem custo de licença conhecido; exige credencial válida e alguém para manter a extensão do navegador. (B) Só limpar: retirar o robô de login e as ações sem uso e seguir comprando pelo portal. (C) Não mexer: o robô continua podendo causar bloqueio da conta.
- Recomendação: (A) se a SPOT tem volume que justifique; senão, (B).
- Etapas bloqueadas: E152 a E164
- Se não houver resposta: todas ficam bloqueadas.

**D26 — O PunchOut deve conectar de verdade em algum fornecedor?**
- Itens afetados: B3-359, B3-391, B3-570, B4-741, B4-748
- (A) Conectar: precisa de um fornecedor que ofereça o recurso; 1 etapa. (B) Dar o nome certo ao que a tela faz: sem custo; 1 etapa.
- Recomendação: (B), até existir fornecedor interessado.
- Etapas bloqueadas: E165
- Se não houver resposta: aplicar (B).

**D27 — Abrir o portal para fornecedores entrarem por convite?**
- Itens afetados: B2-329, B3-413, B3-574, B4-740, B4-756
- (A) Ativar: sem custo; 1 etapa grande, com teste de que um fornecedor não vê dado do outro. (B) Não ativar: o botão sai da tela.
- Recomendação: (A), depois das Ondas 5 e 6.
- Etapas bloqueadas: E166
- Se não houver resposta: a etapa fica bloqueada e o convite continua desligado.

**D28 — O contrato precisa sair em PDF pelo sistema?**
- Itens afetados: B3-659, B4-875
- (A) Gerar e guardar o PDF: sem custo de licença previsto; 1 etapa. (B) Mostrar na tela e salvar em PDF pelo navegador: sem custo; 1 etapa menor.
- Recomendação: (B); (A) se o arquivo precisar ficar guardado.
- Etapas bloqueadas: E170
- Se não houver resposta: aplicar (B).

**D29 — O sistema vai ter inglês e espanhol?**
- Itens afetados: B3-650, B4-853, B4-885, B4-889
- (A) Assumir só português: sem custo; 1 etapa. (B) Traduzir: trabalho grande, tela a tela.
- Recomendação: (A).
- Etapas bloqueadas: E176
- Se não houver resposta: aplicar (A).

**D30 — Encerrar a reorganização interna de pastas que ficou pela metade?**
- Itens afetados: B3-629, B3-630, B3-631, B3-651, B3-705, B3-706, B4-872, B4-873, B4-879, B4-880, B4-886
- (A) Registrar como está e parar de cobrar: sem custo; 1 etapa. (B) Mover os 10 arquivos listados: 1 etapa maior, sem efeito para o usuário.
- Recomendação: (A).
- Etapas bloqueadas: E182
- Se não houver resposta: aplicar (A).

**D31 — As metas dos painéis são da empresa ou de cada pessoa?**
- Itens afetados: B3-412, B3-445, B3-455, B3-462, B3-569, B3-571, B4-818
- (A) Continuar por navegador: sem custo; cada pessoa vê uma meta e perde ao trocar de computador. (B) Uma meta por empresa, gravada no banco: sem custo; 1 etapa com aprovação.
- Recomendação: (B).
- Etapas bloqueadas: E044
- Se não houver resposta: entregar só a parte que não depende disso.

## 4. Regras globais de execução

### As 9 regras

1. Uma etapa por vez por agente. Marque a etapa como "em andamento — <agente> — <data/hora>" antes de começar; não pegue etapa já marcada por outro.
2. Antes de começar: liste PRs abertas no repositório. Se existir PR aberta tocando os mesmos arquivos, **pare e reporte** — não trabalhe em cima dela.
3. Branch nova a partir da base atualizada, nome único: `<prefixo>/<tipo>-E<NNN>-<slug>-<AAMMDD-HHMM>` (tipo = fix | feat | chore | infra | docs). Nunca commit na branch base. Nunca escrever em branch de outro agente.
4. Diff mínimo: só o que a etapa pede. Achou outro problema? Anote em "Achados fora de escopo" do plano. Não corrija.
5. Commits curtos com prefixo do tipo. PR com: etapa (`E<NNN>`), IDs da auditoria, o que mudou, o que foi verificado de verdade.
6. Risco R3 (DDL, deleção, RLS, segredo, CI, infra, custo, arquitetura): abrir PR e **não mergear** sem aprovação humana registrada.
7. Nunca afirmar que testou/validou algo que não rodou. Se não conseguiu verificar, marque o item como `não verificado — motivo`.
8. Ao concluir: marque os checkboxes, anexe evidências, atualize o inventário e o status da etapa (`✅ concluída` / `⛔ bloqueada — motivo` / `↩️ revertida`).
9. Respeite as RESTRIÇÕES DO DONO declaradas nos parâmetros; elas prevalecem sobre este plano.

### Restrições do dono

- Nunca commitar em `main`; toda mudança entra por PR com squash-merge, e a branch é apagada depois.
- Merge na `main` publica em produção (Vercel): depois do merge, conferir se o deploy subiu.
- Só com aprovação dele: migration em produção, CI e workflows, segredos, infraestrutura, deleção de dado, mudança de arquitetura e custo.
- Segredo nunca entra em código, commit, PR ou evidência.
- Escrita no GitHub pelo conector `GITHUB - MCP - FOREVER`.
- CI vermelha por erro que já estava na `main`: não mergear por conta própria; dizer qual verificação falhou.

### Quando uma etapa pode começar

- As etapas de "depende de" estão `concluída` ou `encerrada por decisão`. Se uma delas está bloqueada e a decisão tem "se não houver resposta", vale o que esse texto manda.
- Etapa com decisão pendente só começa quando E005 a marcar `liberada`. Nesse caso, a resposta registrada em `execucao/DECISOES.md` (quem e quando) é a aprovação humana da etapa. Se ela também for R3, a aplicação ainda pede registro próprio em `APROVACOES.md`.
- "Paralelo com" lista pares conferidos, sem arquivo ou tabela em comum. Duas etapas fora dessa lista só correm juntas se os campos "Arquivos/objetos esperados" não se cruzarem.
- A verificação de onda roda quando as etapas da onda estiverem concluídas, bloqueadas ou encerradas, e lista o que ficou aberto.

### Onde registrar

| O quê | Onde |
|---|---|
| Evidência de cada etapa | `execucao/E<NNN>.md` |
| Aprovações (etapa, quem, quando, onde está o registro) | `execucao/APROVACOES.md` |
| Respostas do dono | `execucao/DECISOES.md` |
| Status da etapa | coluna `status` de `plano_200_etapas.csv` |
| Situação do item da auditoria ("Inventário atualizado") | coluna `situacao` de `matriz_rastreabilidade.csv` |

Status da etapa, como se escreve no CSV: `liberada`, `em andamento` (com agente e data/hora na coluna `agente`), `concluída` (o ✅ da regra 8), `bloqueada (Dxx)` ou `bloqueada (motivo)` (o ⛔), `revertida` (o ↩️) e `encerrada por decisão`. Situação do item: `aberto`, `parcial`, `bloqueado (Dxx)`, `resolvido (Exxx)`, `encerrado por decisão`, `excluido`.

Quando duas etapas dividem o mesmo ID, a primeira prepara e a última dá a baixa; por isso algumas não trazem a linha "Inventário atualizado".

### Checklists padrão (`CP-*`)

O último item de cada checklist cita um destes códigos. Todos os pontos precisam estar cumpridos.

- **CP-L (leitura):** nenhuma escrita em código, banco ou serviço · comando ou consulta e a saída gravados em `execucao/E<NNN>.md`, com data · decisão de fluxo escrita (seguir para qual etapa, ou fechar o item) · o arquivo de evidência entra por PR de documentação.
- **CP-R0 (documento ou código morto):** diff só nos arquivos da etapa · PR aberta com etapa e IDs · CI verde, ou falha herdada nomeada · PR mergeada e branch apagada · CSV e matriz atualizados.
- **CP-R1 (tela e lógica):** tudo de CP-R0 · typecheck, lint e testes dos arquivos tocados sem erro novo em relação a E002 · deploy da Vercel em `Ready` (id registrado) · comportamento conferido em produção, com captura, request ou log.
- **CP-R2 (função, integração ou rotina):** tudo de CP-R1 que se aplicar · função publicada (versão registrada) · uma chamada real ou um log de execução com o resultado esperado.
- **CP-R3 (exige aprovação):** aprovação humana registrada em `execucao/APROVACOES.md` (quem e quando) **antes** de aplicar · estado anterior ou backup registrado e reversão pronta · PR não mergeada antes da aprovação · aplicação pelo canal oficial (`aplicar-migration-prod.yml` para banco; o dono no painel para configuração) · conferência depois, por consulta ou leitura real.

### Reversão (`RB-*`) e travamento (`ST`)

- **RB-L:** nada a reverter.
- **RB-R0:** reverter a PR.
- **RB-R1:** reverter a PR e conferir o novo deploy, ou promover o deploy anterior na Vercel.
- **RB-R2:** RB-R1 e publicar a versão anterior da função, ou desagendar a rotina.
- **RB-R3:** aplicar a reversão versionada em `supabase/rollbacks/` pelo mesmo canal; em configuração, voltar ao valor anterior anotado; em segredo, cadastrar outro.
- **ST:** parar, gravar o erro exato na evidência, marcar `bloqueada (motivo)` no CSV e avisar o dono se depender de decisão ou acesso. Não pular a trava, não ampliar o escopo e não começar outra etapa em cima dela.

### Sinais e códigos

- `🔄` reconfirmar a evidência no HEAD ou na produção antes de agir. `⚠` fato não confirmado por este plano.
- **R0** documento ou código morto · **R1** tela e lógica reversível · **R2** integração, função ou rotina · **R3** exige aprovação humana.
- **P**, **M**, **G**: esforço pequeno, médio e grande.
- **IDs `B<seção>-<linha>`:** seção do Anexo B e número da linha em `docs/auditoria-revalidacao-2026-11-29.md` no commit `3881673`. Para ler um item: `git show 3881673:docs/auditoria-revalidacao-2026-11-29.md | sed -n '<linha>p'`.
- **IDs derivados:** `OBS-F-*` e `OBS-H-*` vêm dos Anexos F e H; `PEN-*` vêm do caderno `docs/pendencias/` (lista na seção 7).

## 5. Mapa de ondas

| Onda | Objetivo de negócio | Etapas | Começa depois de | Em paralelo | Em sequência | R3 | Esperam decisão |
|---|---|---|---|---|---|---|---|
| Preparação | Base de comparação, foto da produção e respostas do dono | E001–E005 | — | E002, E003, E004, E005 | E001 primeiro | 0 | 0 |
| 1 — Segurança e exposição | Fechar o que expõe a empresa | E006–E029 | Preparação | trilhas de acesso, permissão e configuração | E006→E007; E009→E010/E011; E014→E015; E023→E024 | 15 | 10 |
| 2 — Número fictício na tela | Todo número vem de dado real ou sai | E030–E061 | E002 | quase todas | E034→E035; E048→E049/E060; E051→E052→E053 | 1 | 2 |
| 3 — Rotinas e integrações | O que promete rodar sozinho roda | E062–E083 | E003 | push, varreduras, migrations, inventário | E062→E063/E064; E066→E067; E069→E070/E071/E072 | 10 | 6 |
| 4 — Botões e código órfão | Todo botão visível funciona | E084–E109 | Onda 2 | uma tela por agente | E089→E090; E098→E099; E092, E097 e E106→E108 | 1 | 5 |
| 5 — Testes, CI e banco | Rede de proteção antes das regras de negócio | E110–E131 | E002, E003, E006 | testes, índices, leituras, backup | E110→E111→E112; E111→E117/E118; E121→E122 | 8 | 7 |
| 6 — Fluxo de compra e alçada | Aprovação, devolução e orçamento seguem a regra do dono | E132–E151 | Onda 5 | devolução, orçamento, limpezas | E132→E133→E134→E136→E137→E138; E141→E142 | 10 | 12 |
| 7 — Funções não iniciadas | Entregar ou encerrar por decisão | E152–E171 | Ondas 5 e 6 | PunchOut, portal, IA e PDF | E152→E156→E157→E158→E159; E157→E161→E163 | 5 | 16 |
| 8 — Documentos, acessibilidade e limpeza | Documento diz a verdade; leitor de tela funciona | E172–E190 | Ondas 1 a 7 | documentos em arquivos diferentes | E172/E173→E174→E175; E179→E180→E181→E183 | 1 | 2 |
| Fechamento | Provar, dar baixa e relatar | E191–E200 | verificações das 8 ondas | E191 e E192; E195, E196 e E197 | o restante, na ordem | 0 | 0 |

### Diagramas de dependência

Cada verificação de onda (E029, E061, E083, E109, E131, E151, E171, E190) depende de todas as etapas da sua onda; essas setas ficaram fora para o desenho ser legível.

#### Visão geral

```mermaid
graph LR
  P[Preparação] --> O1[Onda 1] & O2[Onda 2] & O3[Onda 3] & O5[Onda 5]
  O2 --> O4[Onda 4]
  O5 --> O6[Onda 6] --> O7[Onda 7]
  O1 & O3 & O4 & O7 --> O8[Onda 8] --> F[Fechamento]
```

#### Preparação

```mermaid
graph LR
  E001 --> E002 & E003 & E004 & E005
```

#### Onda 1

```mermaid
graph LR
  E001 --> E006 & E008
  E002 --> E017 & E018 & E023 & E026
  E003 --> E009 & E012 & E013 & E014 & E016 & E018 & E019 & E020 & E021 & E025 & E027 & E028
  E005 --> E012 & E022 & E025 & E027 & E028
  E006 --> E007
  E009 --> E010 & E011
  E014 --> E015
  E023 --> E024
```

#### Onda 2

```mermaid
graph LR
  E002 --> E030 & E031 & E032 & E033 & E034 & E036 & E037 & E038 & E039 & E040 & E041 & E042 & E043 & E044 & E045
  E002 --> E046 & E047 & E048 & E050 & E051 & E054 & E055 & E056 & E057 & E058 & E059
  E005 --> E044 & E049
  E034 --> E035
  E048 --> E049 & E060
  E051 --> E052 --> E053
```

#### Onda 3

```mermaid
graph LR
  E001 --> E073 & E076
  E002 --> E078 & E079 & E080
  E003 --> E062 & E065 & E066 & E068 & E069 & E074 & E075 & E081 & E082
  E005 --> E065 & E067 & E070 & E072 & E077 & E081
  E062 --> E063 & E064
  E066 --> E067
  E069 --> E070 & E071 & E072
```

#### Onda 4

```mermaid
graph LR
  E002 --> E084 & E087 & E089 & E091 & E092 & E094 & E095 & E096 & E097 & E098 & E100 & E102 & E103 & E104 & E105 & E106 & E107
  E005 --> E085 & E086 & E093 & E099 & E101
  E053 --> E088
  E089 --> E090
  E098 --> E099
  E092 & E097 & E106 --> E108
```

#### Onda 5

```mermaid
graph LR
  E002 --> E113 & E115 & E116 & E119 & E123 & E125
  E003 --> E120 & E121 & E126 & E127 & E128
  E005 --> E110 & E129 & E130
  E006 & E110 --> E111
  E111 --> E112 & E117 & E118
  E079 & E113 --> E114
  E040 --> E121 --> E122
  E097 --> E124
```

#### Onda 6

```mermaid
graph LR
  E002 --> E140
  E003 --> E139 & E144 & E145 & E150
  E005 --> E132 & E141 & E145 & E147
  E132 --> E133 & E135 & E139
  E133 --> E134 --> E136 --> E137 --> E138
  E068 --> E136
  E140 & E141 --> E142
  E141 --> E143
  E070 --> E146
  E045 & E058 --> E148
  E051 --> E149
```

#### Onda 7

```mermaid
graph LR
  E005 --> E152 & E165 & E166 & E170
  E152 --> E153 & E154 & E156 & E162
  E153 --> E155
  E156 --> E157 & E164
  E157 --> E158 & E160 & E161
  E158 --> E159
  E161 & E162 --> E163
  E092 --> E166
  E003 --> E167
  E030 --> E168
  E002 --> E169
```

#### Onda 8

```mermaid
graph LR
  E002 --> E172 & E173 & E187 & E188
  E172 & E173 --> E174 --> E175 --> E182
  E005 --> E176 & E182
  E021 & E176 --> E177
  E129 --> E178
  E112 --> E179 --> E180 --> E181 --> E183
  E076 --> E180 & E186
  E067 & E117 --> E183
  E073 --> E184
  E003 & E165 --> E185
  E108 & E188 --> E189
```

#### Fechamento

```mermaid
graph LR
  V[Verificações das 8 ondas] --> E191 & E192
  E191 & E192 --> E193
  E193 --> E194 & E196 & E197
  E194 --> E195
  E195 & E196 & E197 --> E198 --> E199 --> E200
```

## 6. As 200 etapas

Cada etapa tem rastreio, objetivo, risco, escopo (fazer e não fazer), checklist, evidência, reversão e o que fazer se travar. A lista filtrável, com título, dependências e status, está em [`plano_200_etapas.csv`](plano_200_etapas.csv).

| Faixa | Etapas | Arquivo |
|---|---|---|
| Preparação | E001–E005 | [etapas/00-preparacao.md](etapas/00-preparacao.md) |
| Onda 1 | E006–E029 | [etapas/onda-1-seguranca.md](etapas/onda-1-seguranca.md) |
| Onda 2, parte 1 | E030–E045 | [etapas/onda-2-dados-na-tela-parte-1.md](etapas/onda-2-dados-na-tela-parte-1.md) |
| Onda 2, parte 2 | E046–E061 | [etapas/onda-2-dados-na-tela-parte-2.md](etapas/onda-2-dados-na-tela-parte-2.md) |
| Onda 3 | E062–E083 | [etapas/onda-3-rotinas-integracoes.md](etapas/onda-3-rotinas-integracoes.md) |
| Onda 4 | E084–E109 | [etapas/onda-4-botoes-orfaos.md](etapas/onda-4-botoes-orfaos.md) |
| Onda 5 | E110–E131 | [etapas/onda-5-testes-ci-banco.md](etapas/onda-5-testes-ci-banco.md) |
| Onda 6 | E132–E151 | [etapas/onda-6-fluxo-de-compra.md](etapas/onda-6-fluxo-de-compra.md) |
| Onda 7 | E152–E171 | [etapas/onda-7-funcoes-novas.md](etapas/onda-7-funcoes-novas.md) |
| Onda 8 | E172–E190 | [etapas/onda-8-docs-acessibilidade-limpeza.md](etapas/onda-8-docs-acessibilidade-limpeza.md) |
| Fechamento | E191–E200 | [etapas/99-fechamento.md](etapas/99-fechamento.md) |

## 7. Matriz de rastreabilidade

A matriz completa está em [`matriz_rastreabilidade.csv`](matriz_rastreabilidade.csv): uma linha por ID, 752 no total (730 linhas do Anexo B e 22 itens derivados). Nenhum ID ficou sem destino.

| Coluna | Conteúdo |
|---|---|
| `id` | ID do item |
| `estado_auditoria` | `N` não implementado · `P` parcial · `V` não verificável · `I` implementado (vazio nos derivados) |
| `impacto` | `a` alto · `m` médio · `b` baixo, como na auditoria (vazio onde ela não informa) |
| `destino` | etapas que tratam o item, ou o código de exclusão da seção 8 |
| `situacao` | começa em `aberto` ou `excluido` e é atualizada pelas etapas |

| Grupo | Em etapas | Excluídos | Já implementados na auditoria | Total |
|---|---|---|---|---|
| Linhas do Anexo B | 450 | 252 | 28 | 730 |
| Itens derivados | 18 | 4 | — | 22 |
| **Total** | **468** | **256** | **28** | **752** |

### Itens derivados

| ID | O que é | Destino |
|---|---|---|
| OBS-F-01 | Banco aceita qualquer endereço e não exige conexão cifrada | E028 |
| OBS-F-02 | Nenhum usuário com segundo fator | E022 |
| OBS-F-03 | 2 usuários só têm login Google, que está desligado | E027 |
| OBS-F-04 | Histórico das rotinas agendadas sem limite de retenção | E082 |
| OBS-F-05 | Paginação de pagamentos e devoluções depende do filtro no servidor | E124 |
| OBS-H-01 | Pedidos XBZ pagos sem débito correspondente | E081 |
| OBS-H-02 | Cota do GitHub Actions esgotada | E130 |
| OBS-H-04 | Script de backup pronto, sem agendamento | E129 |
| PEN-01 | Migrations prontas aguardando autorização | E069, E070 |
| PEN-02 | Aposentadoria da fila antiga de integração | E071 |
| PEN-03 | Saída do barramento de eventos sem migration e sem segredo | E072 |
| PEN-04 | Alçada pronta e usada só como rótulo | E132 a E137 |
| PEN-05 | Atualizações do Dependabot paradas | E130 |
| PEN-06 | Faltam as chaves de e-mail e Slack | E065 |
| PEN-07 | Cancelamento XBZ pronto, sem tela | E080 |
| PEN-08 | Levantamento de código morto desatualizado | E189 |
| PEN-09 | Sugestão de fornecedor por IA com nome fixo | E045 |
| PEN-10 | Singu responde devagar; já contornado aqui, o resto é do Singu | excluído (XE) |
| PEN-11 | Produtos do PIM sem o código do fornecedor | excluído (XE) |
| PEN-12 | Pontos que o levantamento de 17/12 declara não verificados, sem ação definida | excluído (XN) |
| PEN-13 | Views de compras do PIM sem migration no repositório do PIM | excluído (XE) |
| PEN-14 | Solicitações importadas em 24/11 paradas | E139 |

## 8. Apêndice — Excluídos

Os números são as linhas do Anexo B: `B3: 369` é o ID `B3-369`. E193 confere uma amostra antes do fechamento.

**XOK (28) — a própria auditoria já marca como implementado.**
B1: 273, 274, 275, 284, 285, 286, 287, 300, 306, 307, 312 · B3: 351, 385, 387, 401, 414, 418, 420, 465, 480, 521, 527, 537, 538 · B4: 715, 720, 844 · B5: 945

**XF (20) — fechado pelo Anexo F (02/12), com medição.**
B1: 270, 272, 276, 283, 288, 289, 290, 292, 301, 303, 304, 309, 310, 313, 316 · B5: 910, 925, 927, 932, 1011

**XG (3) — tornado obsoleto pelo Anexo G: o catálogo vem só do PIM.**
B5: 1007, 1009, 1010

**XH (71) — já resolvido na `main`, pelo Anexo H (11 e 12/12) ou por conferência no código em 25/12.**
B1: 299, 305, 308 · B2: 338 · B3: 350, 354, 369, 403, 404, 405, 419, 443, 448, 451, 458, 464, 471, 492, 495, 500, 508, 511, 522, 525, 526, 533, 534, 543, 553, 561, 567, 577, 587, 588, 589, 605, 606, 607, 608 · B4: 729, 730, 745, 746, 754, 755, 759, 760, 762, 764, 768, 769, 774, 775, 776, 777, 783, 834, 835, 836, 840, 841, 843, 845, 846, 847, 849, 850, 852, 854, 894 · B5: 968

**XL (72) — fechado depois da auditoria e registrado no caderno `docs/pendencias/` ou no código atual.**
B2: 335, 339 · B3: 347, 361, 449, 468, 479, 485, 486, 487, 490, 491, 494, 503, 506, 507, 509, 510, 529, 542, 548, 554, 556, 557, 563, 568, 591, 595, 604, 609, 642, 653 · B4: 713, 716, 718, 724, 726, 743, 757, 761, 765, 787, 789, 790, 791, 792, 806, 813, 817, 842, 900 · B5: 906, 907, 911, 913, 914, 915, 916, 917, 919, 920, 933, 934, 935, 950, 956, 957, 958, 959, 962, 988, 1005

**XD (57) — código sem uso, ou opção mantida de propósito: o caderno registra "descartado" ou "manter" (grupos `hk-*` e `edg-07`), ou é resíduo sem efeito em produção coberto pelo mesmo critério.**
B2: 328, 332, 334 · B3: 456, 499, 501, 502, 504, 505, 512, 513, 514, 515, 516, 517, 518, 519, 520, 539, 540, 544, 545, 546, 547, 549, 560, 564, 565, 666, 688 · B4: 722, 736, 742, 744, 784, 785, 786, 788, 797, 798, 799, 800, 801, 802, 804, 805, 807, 808, 809, 810, 811, 812, 814, 815, 837, 838, 839

**XA (10) — faz parte da retirada do catálogo local, mudança de arquitetura já decidida e conduzida em trabalho próprio.**
B1: 314 · B5: 918, 922, 923, 924, 928, 930, 936, 937, 939

**XE (16) — depende de outro sistema ou repositório (PIM, Singu, n8n, extensão), fora deste.**
B5: 912, 921, 926, 929, 974, 979, 980, 981, 982, 983, 996, 1008, 1012 · PEN-10, PEN-11, PEN-13

**XN (7) — registro histórico ou inferência, sem ação que se possa executar.**
B3: 392, 695 · B4: 821, 822 · B5: 975, 976 · PEN-12

## 9. Achados fora de escopo

_Seção para os executores. Uma linha por achado: etapa em que apareceu, o que é, efeito no negócio, onde foi visto. Falha de segurança: só o efeito, sem detalhe, e aviso direto ao dono._

| Etapa | Achado | Efeito no negócio | Onde | Destino proposto (E198) |
|---|---|---|---|---|
