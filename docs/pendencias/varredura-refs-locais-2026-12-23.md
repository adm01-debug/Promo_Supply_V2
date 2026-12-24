# Varredura das refs locais de arquivo morto (23/12/2026)

Escopo: provar, byte a byte, se alguma das 2.282 refs locais de arquivo morto do
clone oficial (`refs/remotes/pr/*` e `refs/remotes/origin-arquivo/*`) carregava
trabalho que nunca chegou à `main`.

## Metodo

Comparacao de `sha256` do conteudo de cada arquivo da branch contra o mesmo
caminho na `main`, nao o diff inteiro (branch atras mostra o que a `main` tem a
mais) e nao `git cherry` (squash merge nao e detectado). `git cherry` so foi
usado como triagem inicial.

## Resultado

| Grupo | Refs | Trabalho nao incorporado |
|---|---|---|
| `refs/remotes/pr/*` | 1.069 | **0 arquivos** |
| `refs/remotes/origin-arquivo/*` | 1.213 | **0 arquivos** |

### Por que 935 branches `pr/*` divergem da `main`

O arquivo existe na `main` mas com conteudo diferente. Isso e o **esperado**:
sao PRs de maio-novembro, e o arquivo evoluiu depois. Nenhum arquivo dessas
branches esta ausente da `main`.

### Os 28 caminhos "ausentes" e o que sao

Todos tem equivalente na `main`, foram arquivos temporarios ou contrariam
regra de negocio vigente:

- **Renomeados com deslocamento de timestamp na `main`** (todos conferidos):
  `20261113180000`→`20261113180001_storage_policies_por_bucket`,
  `20261127130000`→`20261127131500_rls_update_user_tenants_e_system_alerts`,
  `20261128170000`→`20261128170500_bucket_product_images_config`,
  `20261206280000`→`20261209000000_remove_cron_expiracao_duplicado` (+ `20261213000000_ledger_...`).
- **Reverts com o alvo ja presente**: `20261126150000_revert_remove_trigger_duplicado_...`
  e `20261126151000_revert_admin_scan_runs_sla_...` — as migrations `20261126150000`
  e `20261126151000` (alvo do revert) estao na `main`.
- **Temporarios, marcados como nao mergeaveis no proprio cabecalho**:
  `20261124150000_prova_numero_atomico.sql` ("PROVA EM PRODUCAO, arquivo
  temporario, nao deve ser mergeado") e `functions/test-auto-delete-reprova`
  ("Dummy de prova: sera publicada e depois removida"). O que se queria provar
  ja esta em producao (`trg_assign_numero_sequencial` ativo).
- **Removidos por seguranca**: `functions/migrate-helper` vazava `service_role`
  e a URL do banco; removido na #158. A chave SPOT que ele carrega **nao** existe
  mais na `main` (`git log -S` mostra a remocao).
- **Superados por solucao melhor**: `20261117205000_pausa_crons_spot_sem_credencial`
  foi absorvida pela #620, que desagendou os crons do catalogo SPOT.
- **Proibido por teste da propria `main`**: `PagamentoScheduleModal.tsx` falha o
  teste `supplySoPedePagamento.test.ts:25`, que exige que ele **nao** seja usado.
- **Vazios**: `status-indicators.tsx`, `xbz_catalog_cache.ts`, `xbz_fiscal_cache.ts`
  e os testes correspondentes tem 0 bytes nas branches.

## Incidente e recuperacao

Durante a limpeza das refs `origin-arquivo/*`, `git update-ref` removeu os
ponteiros antes de falhar no lock da ref `pr/1021` (deixado por outra sessao).

Nenhum objeto foi perdido: os commits continuavam no pack. Recuperacao feita:

- 84 refs recriadas a partir de `git fsck --lost-found` como
  `refs/remotes/origin-arquivo/recuperado-<sha>`.
- Historico completo empacotado e verificado (`git bundle verify` → "complete
  history") em `~/projetos/_arquivo-morto/Promo_Supply_V2-20261223.bundle`
  (16 MB, sha256 em `.sha256`), fora da pasta descartavel.
- As refs `pr/*` **nao** foram tocadas (lock de outra sessao): seguem intactas.

## Guarda contra regressao

O backup saiu do clone. `git gc` agressivo ou remocao do clone nao pode apagar o
que o bundle carrega. Para restaurar:

```
git fetch Promo_Supply_V2-20261223.bundle 'refs/remotes/origin-arquivo/*:refs/arquivo/*'
```
