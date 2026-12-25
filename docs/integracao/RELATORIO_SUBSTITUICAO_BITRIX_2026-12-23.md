# Substituição do Bitrix24 — mapa de dependências e estado da migração

Medido em **23/12/2026** no repositório `Promo_Supply_V2` e no banco de produção
(`lmypcdfsrgfftzhxawao`). Toda afirmação abaixo tem a consulta ou o comando ao lado.

## 1. O que ainda depende do Bitrix24 no ecossistema

Varredura por arquivo em `~/projetos` (excluindo `node_modules`, `dist`, `.git`):

| repositório | arquivos citando Bitrix |
|---|---|
| Promo_Gifts_V4 | 813 |
| Zapp_Web_V2 | 572 |
| Promo_Finance_V2 | 536 |
| Brindes_Sicoob_V2 | 520 |
| Promo_Ecossistema | 425 |
| Promo_Champions_V2.1 | 374 |
| Fast_Gravacoes_V2 | 373 |
| Singu_V2 | 299 |
| Fator_X_V2 | 263 |
| Promo_Supply_V2 | 150 |

**O Supply não integra mais com o Bitrix24.**

```
select table_name, column_name from information_schema.columns
 where table_schema='public' and column_name ilike '%bitrix%'   -- 0 linhas
select relname from pg_class where relname ilike '%bitrix%'    -- 0 tabelas
```

No código só restam menções a **campo legado** de contrato de evento
(`bitrix_deal_id` em `contrato.test.ts`, `bitrix_contact_id` e `importacao_bitrix`
nas descrições dos contratos gerados) — campos que **outros sistemas** produzem.
Nenhuma chamada de API, nenhum webhook e nenhuma credencial do Bitrix no Supply.

### Fila de integração

```
select target, count(*) from public.integration_outbox group by 1  -- 0 linhas
```

A tabela `integration_outbox` está vazia (histórico inteiro, não só 7 dias). O
processador `supabase/functions/process-outbox/index.ts` aceita `target: 'bitrix'`
como string livre, mas **nenhum produtor no Supply enfileira para ele**.

## 2. O substituto: barramento de eventos próprio (kit `promo-eventos`)

| antes (Bitrix) | agora (nosso) |
|---|---|
| webhook do Bitrix dispara automação | `public.eventos_publicar()` grava em `public.outbox` |
| Bitrix chama de volta o site | `public.eventos_receber()` grava em `public.evento_inbox` (chave: `evento_id`) |
| regra no BizProc | `public.supply_processar_evento_tarefas()` (tarefas no quadro Compras) |
| campos do deal | `evento_destinos` (estoki, finance, singu, loggi) |

Catálogo: **55 tipos de evento** versionados em
`supabase/functions/_shared/promo-tarefas/contratos.gerado.ts`.

### Prova de funcionamento (PostgreSQL 16 descartável, 23/12/2026)

Replicado o schema real das 5 tabelas do kit e as duas funções de borda, com o
comportamento medido em produção:

| # | comportamento | resultado |
|---|---|---|
| 1 | tipo sem destino ativo -> registra em `evento_publicacao_falha` e **nao** grava na outbox | OK - `sem_destino=1`, outbox inalterada, warning `sem_destino_ativo` |
| 2 | tipo com destino ativo -> 1 linha na outbox + 1 entrega `pendente` | OK - `singu=pendente` |
| 3 | mesma `chave_unica` publicada 2x -> continua 1 evento | OK - UUID identico devolvido |
| 4 | publicacao sem chave de negocio -> recusa | OK - `chave_negocio_obrigatoria` |
| 5 | mesmo `evento_id` recebido 2x na inbox -> 1 linha | OK - `true` / `false` |

## 3. Estado da migração de dados

```
select count(*) from public.outbox;            -- 0
select count(*) from public.evento_inbox;      -- 1 (sonda e2e de 15/12)
select count(*) from public.pedidos
 where created_at > now() - interval '30 days'; -- 0
```

Nao ha **nada a migrar** no Supply para este barramento: o Supply nunca gerou
dado de pedido no periodo e a trilha antiga do Bitrix nao existe no banco. A
migracao de dado real do Bitrix pertence aos sistemas que ainda o usam
(Singu, Promo_Finance, Zapp, Promo_Gifts) - ver secao 4.

## 4. Destinos com entrega parada (pendência de outro sistema)

```
nome    | tipos                                             | ativo
estoki  | compra.emitida                                    | true
finance | pagamento.solicitado, compra.coleta_autorizada   | true
loggi   | compra.coleta_autorizada, compra.emitida          | FALSE
singu   | compra.emitida                                    | FALSE
```

`loggi` e `singu` estao **desativados**. Enquanto estiverem assim,
`eventos_publicar` registra `sem_destino` e o evento nao e entregue.

> **Correcao de 26/12/2026.** A frase acima dizia que reativar dependia dos
> repositorios receptores. **Nao depende mais** — os dois ja estao prontos e
> foram conferidos em producao:
>
> | receptor | project ref | `eventos-inbox` | resposta sem assinatura |
> |---|---|---|---|
> | `Loggi_Flow_V2` | `jvfhclubfpxrtrrazrgr` | presente | `HTTP 401 {"erro":"sem_assinatura"}` |
> | `Singu_V2` | `pgxfvjmuubtbowutlide` | presente | `HTTP 401 {"erro":"sem_assinatura"}` |
>
> `401 sem_assinatura` e a resposta **correta** de quem esta de pe exigindo HMAC.
> O contrato e identico ao do Supply: HMAC-SHA256 hex sobre `${x-timestamp}.${corpo}`
> em `x-webhook-signature: sha256=<hex>`.
>
> O que falta e **so credencial**, e ela mora em dois lugares distintos:
>
> 1. no **Supply**, a env var que o despachante le — `PROMO_EVENTOS_LOGGI`
>    **existe**, `PROMO_EVENTOS_SINGU` **nao existe** (conferido em
>    `GET /v1/projects/lmypcdfsrgfftzhxawao/secrets`);
> 2. em **cada receptor**, a env var `PROMO_EVENTOS_WEBHOOK_SECRETS` que o
>    `eventos-inbox` valida (nome diferente do que o Supply envia por destino,
>    ver `supabase/functions/eventos-inbox/index.ts:24` nos dois repos).
>
> Ligar `singu` ou `loggi` sem fechar os dois lados gera `assinatura_invalida`
> na entrega. Nao e mudanca inocua: vai como migration com prova, nao como
> `update` avulso.
>
> **Atualizacao de 26/12/2026.** `singu` foi **ligado e provado ponta a ponta**
> (entrega + gravacao no inbox do receptor). O procedimento e o resultado estao na
> **secao 12**. `loggi` continua `false`: o segredo do lado `Loggi_Flow_V2` nao foi
> trocado ainda, e liga-lo agora reproduziria o `assinatura_invalida` descrito acima.
## 5. O arquivo-modelo do kit foi provado isoladamente

`supabase/promo-tarefas/promo_eventos_modelo.sql` é o que outro sistema copy-pastea
para entrar no barramento. Ele foi aplicado **sozinho** (sem nenhuma migration) em
PostgreSQL 16 descartável e provado de ponta a ponta:

| cenário | resultado |
|---|---|
| aplicação do arquivo inteiro num banco vazio | OK — 7 tabelas, 14 funções, 0 erro |
| `eventos_destino_salvar` com segredo fora do padrão `PROMO_EVENTOS_*` | recusa `segredo_env_invalido` |
| publicação com destino ativo | 1 linha na outbox + 1 entrega para `singu` |
| mesma `chave_unica` 2x | 1 linha (mesmo UUID devolvido) |
| `eventos_receber` 2x com o mesmo `evento_id` | `true` depois `false`, inbox com 1 linha |
| publicação de tipo sem destino | `sem_destino_ativo`, 1 linha em `evento_publicacao_falha` |
| destino criado depois + `eventos_republicar_sem_destino()` | 11 pendências republicadas, falhas abertas = 0 |
| `evento_fila_saude` | uma linha por destino ativo, sem pendência |

> Nota: a migration `20261222120000_promo_tarefas_supply_compras.sql` **não** fecha
> sozinha (falta `versao`/`dados`/`ids` em `evento_publicacao_falha` e o índice
> `outbox_tipo_chave_idx`), mas ela foi **superada** pela
> `20261227090000_promo_eventos_01930.sql`, que traz tudo. O arquivo-modelo está
> correto e é a referência a ser seguida.

## 9. Conferencia em producao do kit (26/12/2026)

O relatorio acima foi escrito a partir do repositorio. Esta secao confere o mesmo
estado **no banco de producao** (`lmypcdfsrgfftzhxawao`), fechando a lacuna entre
"esta no codigo" e "esta rodando":

| verificacao | consulta | resultado |
|---|---|---|
| tabelas do kit | `pg_tables where tablename ilike 'evento%'` | **6** presentes |
| funcoes do kit | `pg_proc` no schema `public` com prefixo `evento`/`admin_fila` | **19** presentes |
| migration do kit aplicada | `supabase_migrations.schema_migrations` | `20261227090000` **aplicada** |
| colunas/tabelas com `bitrix` no nome | `information_schema` | **0** e **0** |
| fila viva | `outbox`, `integration_outbox` | ambas **vazias** (nada parado) |
| recebidos | `evento_inbox` | **3**, todas processadas |
| saude da fila | `admin_fila_eventos_saude()` | so `sonda.barramento` com 1 nao republicada |

Nomes conferidos na mao (era facil errar): a funcao de saude e
**`admin_fila_eventos_saude()`**, nao `evento_fila_saude`; a coluna e
**`republicado_em`**, nao `resolvido_em`. `admin_fila_eventos_saude()` exige admin
(`42501: So admin ve a fila de eventos`).

**Conclusao.** A substituicao do Bitrix24 no Supply esta **completa em producao**.
O que resta nao e funcionalidade faltando: e a credencial dos dois destinos
desligados, descrita na secao 4.

## 10. Dependencia que o mapeamento anterior nao pegou: XBZ via n8n/Bitrix

`DOCS/INTEGRACOES/XBZ.md` (linhas 91, 94 e 95) registra que tres operacoes da API
da XBZ eram chamadas **em producao pelo n8n do Bitrix**: `ProdutosListar`,
`PedidoEnviar` e `PedidoCancelar`. Isso e trabalho de negocio real (emitir e
cancelar pedido de compra) passando por fora do ecossistema — precisava de
equivalente antes de qualquer desligamento.

Conferido no codigo do Supply: **as tres ja existem aqui**.

| operacao do n8n/Bitrix | equivalente no Supply | evidencia |
|---|---|---|
| `PedidoEnviar` | `WebPedidoEnviar` com permissao por portal | `_shared/xbz_client.ts:336`, `xbz-proxy/index.ts:348`, `catalogo-xbz/CatalogoXbz.tsx:37` |
| `PedidoCancelar` | `xbzCancelarPedido()` — **PUT** (a v5 documentava GET e dava 405) | `_shared/xbz_client.ts:581-583`, `xbz-proxy/index.ts:33,63,84` |
| `ProdutosListar` | `WebConsultaProdutos` + `WebConsultaPedidos` | `_shared/xbz_client.ts` (operacoes `Web*`) |

O `xbz_client` cobre **10 operacoes** `Web*`: carrinho (inserir/visualizar),
consulta de pedidos e produtos, exibicao de preco/precos/quantidade, habilitar
acesso ao portal, ignorar restricoes e enviar pedido — mais o cancelamento.
`cancelarPedido` tem rate limit proprio (5 req/60 s) por ser irreversivel
(`xbz-proxy/index.ts:84,291`).

**Conclusao:** nao ha funcionalidade de negocio perdida com a saida do n8n/Bitrix.
O caminho do Supply e mais seguro (permissao por portal, rate limit, PUT correto).

## 11. O barramento esta vivo — prova de execucao (26/12/2026)

Depois da conferencia de schema, faltava provar que o barramento **executa**. Medido em producao:

| verificacao | resultado |
|---|---|
| job do `pg_cron` | `eventos-despachante-1min`, `* * * * *`, **`active = true`** |
| comandos executados por esse job | **14.014 com `succeeded`** |
| ultima execucao | **2026-12-25 03:54:00 UTC** (o minuto anterior a medicao) |
| falhas em toda a historia do job | **1**, em 15/12 |
| segredo que o job usa | lido do Vault (`decrypted_secrets where name = 'promo_eventos_cron'`) — **existe** |
| `outbox` | 0 linhas |
| `outbox_entregas` | 0 linhas |
| `evento_inbox` | 3 recebidos, **3 processados** |

O `x-cron-secret` do job vem do **Vault**, nao da env var. Por isso a ausencia de
`promo_eventos_cron_secret` **nao e defeito**: `eventos-despachante/autorizacao.ts`
documenta dois caminhos e o que esta em uso e o que confere no banco
(`eventos_despachante_autorizado` -> `promo_eventos_cron`). A env var
`PROMO_EVENTOS_CRON_SECRET` seria o caminho do Finance (RB-004); o Supply nao precisa dela.

**Nao ha defeito de barramento no Supply.** O que existe e **ausencia de trafego**:
nenhum evento publicado no momento da medicao, e por isso as filas estao vazias.
Fila vazia com despachante rodando a cada minuto e o estado saudavel, nao um alerta.

## 12. Destino `singu` LIGADO e provado ponta a ponta (26/12/2026)

A secao 4 deixou `singu = false` porque faltava credencial nos dois lados. Ela foi
fechada e o caminho inteiro foi exercitado em producao.

**O que impedia.** Nao era codigo: era o par de segredos. O Supply publicava
`PROMO_EVENTOS_SINGU` apontando para um valor que nao correspondia ao
`PROMO_EVENTOS_WEBHOOK_SECRETS` do Singu, e a entrega morria em
`http_401 {"erro":"assinatura_invalida"}`.

> **Armadilha que custou uma rodada.** A Management API do Supabase (`GET
> /v1/projects/<ref>/secrets`) devolve **sha256** do valor, nunca o valor. Todos os
> segredos voltam com exatamente 64 caracteres hex. Usar esse texto como segredo
> gera 401 permanente. O segredo nao se recupera: **gera-se um novo** e publica-se
> nos dois lados. Foi o que foi feito (`secrets.token_hex(32)`), conferido por hash
> igual nos dois projetos.

**O que mudou, por projeto**

| lado | projeto | o que |
|---|---|---|
| remetente | `lmypcdfsrgfftzhxawao` (Supply) | `PROMO_EVENTOS_SINGU` publicado (HTTP 201) |
| remetente | `lmypcdfsrgfftzhxawao` | `evento_destinos.ativo = true` para `singu` |
| receptor | `pgxfvjmuubtbowutlide` (Singu) | `PROMO_EVENTOS_WEBHOOK_SECRETS` trocado pelo valor novo |

**Prova de entrega.** Sonda `compra.emitida` publicada via `eventos_publicar()` e
despachada pelo caminho real:

| medicao | resultado |
|---|---|
| `estoki` | `entregue` na 1a tentativa |
| `singu` | `entregue` na 4a tentativa (`tentativas = 4`) |
| inbox do Singu | `compra.emitida` gravado com `ids.champions_pedido_id` preservado |
| retentativa automatica | o job `eventos-despachante-1min` retentou sozinho, com backoff |

A 4a tentativa e comportamento correto, nao defeito: as 3 primeiras aconteceram
antes do segredo novo entrar em vigor, e o backoff do despachante as cobriu.

**Destino `loggi` (mesmo procedimento, feito na sequencia).** `PROMO_EVENTOS_LOGGI`
no Supply e `PROMO_EVENTOS_WEBHOOK_SECRETS` no `Loggi_Flow_V2`
(`jvfhclubfpxrtrrazrgr`) trocados pelo mesmo valor novo, conferido por sha256 igual
dos dois lados. `evento_destinos.ativo = true`. Prova com sonda `compra.emitida`:

| medicao | resultado |
|---|---|
| `estoki` | `entregue`, `tentativas = 1` |
| `singu` | `entregue`, `tentativas = 1` |
| `loggi` | `entregue`, `tentativas = 1` |
| inbox da Loggi | `compra.emitida` de `supply-sonda` gravado |
| sonda removida | `outbox_restante = 0` no Supply, `0` no inbox da Loggi |

Com isso os **quatro destinos estao ativos** e os tres que assinam `compra.emitida`
entregaram no mesmo despacho.

**Limpeza.** A sonda foi removida dos dois bancos (`outbox_restante = 0 no Supply`,
`restantes = 0 no Singu`). O par de segredos foi registrado apenas no arquivo de
credenciais do dono, sem valor em repositorio.

**Estado final dos destinos**

| destino | ativo | observacao |
|---|---|---|
| `estoki` | true | entregando |
| `finance` | true | entregando |
| `singu` | **true** | provado ponta a ponta nesta secao |
| `loggi` | **true** | par fechado e provado em 26/12/2026: `compra.emitida` entregue na 1a tentativa e gravado no `evento_inbox` da Loggi |
