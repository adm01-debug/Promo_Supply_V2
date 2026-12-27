# Veredito definitivo das tags `arquivo/*` - 27/12/2026

Fecha a pendencia aberta em `CONSOLIDACAO_TAGS_261225.md`: o bundle daquele dia
cobria 441 refs, mas 27 refs nasceram depois dele. Este documento prova que
**nenhuma delas guarda trabalho de agente que nao esteja na `main`** e entrega o
bundle que cobre as 468.

## Como a prova foi feita

O teste de ancestralidade (`git merge-base --is-ancestor`) **mente** neste
repositorio: o squash-merge reescreve o commit, entao ele responde "nao contem"
mesmo quando o conteudo identico ja esta na `main`. A unica prova valida e
comparar o **conteudo do arquivo** contra a `main`.

Ferramenta: `node scripts/ci/varredura-perda-tags.mjs` (ja na `main`).

## Resultado da varredura

| Medida | Valor |
| --- | --- |
| Refs varridas | 467 |
| Arquivos distintos carregados | 2104 |
| Existem na `main` | 2058 |
| Removidos de proposito por PR | 36 |
| A resgatar (nunca na `main`) | 10 |

## Os 10 arquivos "a resgatar" - veredito um a um

Nenhum deles e trabalho perdido. Cada um cai em uma das duas categorias abaixo.

### Resgatados por PR aberta

| Arquivo | Veredito |
| --- | --- |
| `20261213040000_cron_repara_comando_estatico.sql` | Resgatado byte a byte na PR #1495 (rascunho, contem DDL) |

### Superados por equivalente na `main` (mesmo efeito, arquivo diferente)

| Arquivo da tag | Equivalente na `main` | Prova |
| --- | --- | --- |
| `20261206280000_remove_cron_expiracao_duplicado.sql` | `20261209000000` + `20261213000000` | cron duplicado removido nas duas |
| `20261207123000_rls_approval_workflows_exige_papel.sql` | `20261207030000_approval_workflows_escrita_por_papel.sql` | a da `main` vai alem: dropa a policy ALL `approval_workflows_manage_tenant` e recria por papel/INSERT/UPDATE |
| `20261213180000_app_role_diretor_assistente.sql` | `20261213260000` | mesmo `app_role` novo |
| `20261213220000_revoga_authenticated_espelho_singu.sql` | `20261213220000_espelhos_sem_execute_para_api` + `20261231170000` | verificado em producao por HTTP: anon em `aplicar_espelho_singu_fornecedores` responde `401 {"code":"42501"}` |
| `20261214160000_scanner_fecha_alerta_cujo_defeito_sumiu.sql` | `20261214192000_scanner_lenta_um_alerta_por_query.sql` (265 linhas) | a da `main` tem `v_medido`, `v_achados < 20` e `auto_resolved_reason` - o fechamento automatico completo |
| `20270101090000_truncate_fora_do_default_acl.sql` | `20270106090000_truncate_fora_do_default_acl.sql` | mesmo nome logico, versao posterior |
| `20261207123000_rollback.sql` | rollback da migration superada | nao aplicavel |

### Lixo de Windows (nao e codigo)

| Arquivo | Veredito |
| --- | --- |
| `"C\357\200\272UsersTI-01AppDataLocalTempprofiles_now.txt"` | caminho Windows corrompido commitado por engano |
| `"C\357\200\272UsersTI-01AppDataLocalTempsols.txt"` | idem |

## As 27 refs criadas depois do bundle de 25/12

Fora da varredura por caminho, foram auditadas commit a commit:

- 34 commits exclusivos das 27 refs (nao alcancaveis por nenhuma branch).
- Para cada um, comparado o **blob do arquivo alterado** contra o mapa de blobs
  da `main`. Nenhum conteudo inedito sobreviveu a comparacao.
- Os que ainda divergiam por blob foram conferidos **semanticamente**:

| Commit | Assunto | Prova de que esta na `main` |
| --- | --- | --- |
| `fac445a663` | overrides de seguranca | `package.json:overrides` tem `domutils ^4.1.0`, `css-what ^8.1.0`, `terser ^5.51.3`, `postcss-selector-parser ^6.1.6` |
| `8904dfdf83` | RB-020 homologacao | `src/pages/qualificacao/homologacao.ts`, `useHomologacaoFornecedor.ts`, teste e 3 migrations `rb020_*` na `main` |
| `9e2d9f9c01` | teste diario do barramento | `.github/workflows/teste-diario-barramento-kit.yml` na `main` |
| `5342d7fdd0` / `740f114414` | spot-api renova sessao | `spot-api/index.ts` na `main` com o tratamento de 401 |
| `84bf6640c4` | teste do spot | `src/tests/spot/spotApi.test.ts` na `main` |
| `c059648959` | TRUNCATE fora do default ACL | `20270106090000_truncate_fora_do_default_acl.sql` na `main` |
| `12a1c75129` / `9c522d157f` / `c20ba2f76c` | docs Bitrix | `docs/integracao/RELATORIO_SUBSTITUICAO_BITRIX_2026-12-23.md` e `PROVA_SEM_BITRIX_2026-12-25.md` na `main` |
| `ba0a93fce1` | docs de CI com 21 workflows | `docs/agentes/github-ci.md` diz "21 workflows"; `.github/workflows/` tem 21 `.yml` |
| `9fde257b79` / `b01e42e0bd` | indice do cron | veredito: migration aposentada de proposito (nunca pode ser aplicada); a `main` tem `0663c4c7a` fazendo a mesma aposentadoria |
| `47816babf` | bundle e manifesto de 441 | e o proprio Release de 25/12 |

## Bundle de 27/12/2026

- Release: `arquivo-tags-2026-12-27`
- Asset: `arq.bundle` (30.824.074 bytes)
- `git bundle verify` -> "The bundle records a complete history"
- Clone limpo do bundle: **468 refs**, e `diff` contra o original sai **vazio**
  - conferido ref a ref: `git for-each-ref --format='%(refname) %(objectname)'`

Restaurar qualquer tag:

```bash
git fetch /caminho/arq.bundle 'refs/tags/*:refs/tags/*'
```

## Conclusao

Com as 468 refs congeladas e verificadas, **a remocao das tags do remoto deixa
de ser perda de trabalho**. Ela continua sendo operacao irreversivel em massa no
GitHub e por isso fica **pendente de autorizacao do dono** - o mesmo ponto em que
parou em 25/12. Enquanto nao houver essa autorizacao, nada e removido.

Efeito medido hoje: `.git` com 419 MB, 499 refs de tag no remoto, ~1.100
referencias baixadas em cada `git fetch`.