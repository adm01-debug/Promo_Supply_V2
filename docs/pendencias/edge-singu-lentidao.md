# edge-singu-lentidao - o Singu responde devagar e a sincronizacao vive no fio do timeout

- **Estado:** MITIGADO no Supply / **AGUARDANDO DONO DO SINGU** (lentidao na origem)
- **Data:** 2026-12-12
- **Camadas:** edge (`sincronizar-cadastros-singu`) + banco do Singu (`pgxfvjmuubtbowutlide`)
- **Evidencia (medida no Singu em 12/12/2026, nao e suposicao):**
  - `GET /rest/v1/` respondeu **500 depois de 52 s** (e 91 s numa segunda tentativa);
  - `auth/v1/health` respondeu em 7 s;
  - `external-data` select em `vw_companies_completo` (500 linhas) -> **HTTP 500 `statement_timeout` em 53,8 s**;
  - `external-data` select em `companies` com 1 coluna (1 linha) -> **HTTP 200**;
  - `companies` tem **1944** linhas com `is_supplier = true`.
- **Evidencia (no Supply, `net._http_response` + `audit_logs.entity_id='espelho_singu'`):**
  - antes das correcoes: 500 `Singu external-data 500` e depois `canceling statement due to statement timeout`; trilha **nao existia** (2 de 4 rodadas de 12/12 deram 500 sem rastro);
  - rodada `152774`: HTTP 200, `duracao_ms 13582`, `leitura_ms 5096`;
  - rodada `152789` (caminho do cron, `_invoke_sincronizar_singu`): HTTP 200, `duracao_ms 68151`, `leitura_ms 60485` — **89% do tempo era a leitura**, com 4 paginas de 500 em serie a ~15 s cada;
  - rodada `152964` (apos #1103): HTTP 200, `duracao_ms 20783`, `leitura_ms 11999`, `atualizados 1944`, `inativados 0`.
- **O que ja foi feito no Supply (main):** #1101 (leitura usa `companies`, nunca a view), #1102 (toda rodada grava trilha em `audit_logs` com `metadata.sucesso`/`leitura_ms`), #1103 (paginas do Singu em blocos de 2 em paralelo). #1100 (inativacao sem refazer o upsert do lote inteiro) tem a migration **aplicada em producao** e a PR aberta por ser DDL.
- **O que falta do lado do Singu (dono da origem, projeto `pgxfvjmuubtbowutlide`):**
  1. `vw_companies_completo` e `company_addresses` devolvem 500 em **qualquer** select — o Supply parou de usar as duas, mas ninguem mais consegue ler essas tabelas pela `external-data`;
  2. `countMethod: exact|planned` estoura timeout; o Supply usa `none` e depende do `count` que o handler devolve;
  3. a filtragem por `is_supplier` + `range` leva ~15 s por pagina de 500 (sem indice, provavel);
  4. `/rest/v1/` inteiro levando 52-91 s e degradacao geral do projeto, nao so da `external-data`.
- **Decisao (dev-senior):** o Supply nao pode depender de um banco que responde em 60 s para rodar em 120 s de timeout. As tres correcoes acima derrubaram a rodada de 68 s para 21 s sem tocar o Singu. Ainda assim, a folga e de ~5x e nao de 20x: se o Singu piorar 5x, a rodada volta a cortar. Nada mais pode ser feito deste lado sem mudar o desenho (cache local do cadastro + reconciliacao), o que e decisao de arquitetura, nao de fix.
- **Regra de negocio:** o Singu **e a origem** do cadastro de fornecedor (todos os fornecedores vem do Singu). Uma rodada que falha nao corrompe o espelho (a escrita so acontece no fim), mas o espelho envelhece em silencio — foi exatamente o que a trilha em `audit_logs` passou a impedir.
- **Criterio de validacao:** `leitura_ms` abaixo de 5 s e `duracao_ms` abaixo de 30 s numa rodada sem `dry_run`, com `inativados: 0`, sem tocar no Singu.
- **Raio de impacto:** fornecedores desatualizados = fornecedor novo nao aparece na cotacao e fornecedor desativado continua selecionavel. Nenhum dado de pedido, cotacao ou preco depende desta rotina.