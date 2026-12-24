# Auditoria das 441 tags `arquivo/` — veredito final (24/12/2026)

## Pergunta
As tags `arquivo/*` ainda são necessárias?

## Medição
- **441 tags**: 439 `arquivo/*` + 2 `arquivo-local/*`; nenhuma tag de release.
- Janela: 13 em 11/2026, 426 em 12/2026 (pico 12–15/12, última em 23/12).
- **21** apontam para commit que já está na `main`.
- **418** apontam para commit fora da `main`; destas, **339** têm algum arquivo com conteúdo diferente e **79** são idênticas (entraram por squash).
- Agregado das 339: **793 arquivos distintos**.

## Resultado do confronto com a `main`
Dos 793 arquivos, **772 existem na `main`** — as divergências são evolução (branch atrasada), não trabalho perdido.

**21 ausentes**, todos classificados:

| Arquivo | Veredito | Prova |
|---|---|---|
| `20261207123000_rls_approval_workflows_exige_papel.sql` | **Superada** | `20261207030000_approval_workflows_escrita_por_papel.sql` (na main) faz `DROP` da policy permissiva `approval_workflows_manage_tenant` e a substitui por policies por papel. Produção: `polname='approval_workflows_manage_tenant'` → **0 linhas**; RLS ligada; 294 linhas preservadas. |
| `20261213040000_cron_repara_comando_estatico.sql` | **Aplicada por outro caminho** | Jobs 169/170 com comando sem UUID e última execução em 24/12 05:10 e 06:00. |
| `20261206280000_remove_cron_expiracao_duplicado.sql` | **Aplicada** | registrada em `supabase_migrations.schema_migrations`. |
| `20261213180000_app_role_diretor_assistente.sql` | **Aplicada** | idem. |
| `20261213220000_revoga_authenticated_espelho_singu.sql` | **Aplicada** | idem; `role_table_grants` para `authenticated` no espelho Singu → vazio. |
| `20261214160000_scanner_fecha_alerta_cujo_defeito_sumiu.sql` | **Equivalente em produção** | `scan_schema_hygiene` faz `UPDATE system_alerts` + `resolved_at`; `resolve_stale_system_error_alerts` fecha `SYSTEM_ERROR` após 24h; alertas `schema_hygiene_*` abertos → **0**. |
| `20261223130000_indice_cron_job_run_details_start_time.sql` | **Retirada de propósito** | é `.retirada` na main, com `RETIRADA_20261223130000.md`. |
| `20261207123000_rollback.sql` | Rollback da migration superada | — |
| `20261223130000_revert_indice_cron_job_run_details.sql` | Rollback da retirada | — |
| `_arquivo-agentes/2026-12-15/supply-mensagens-zapp/**` (6) | Snapshot de quarentena | pasta de arquivo morto, não builda. |
| `.env` | **Segredo** | não deve ser versionado; rotacionar se exposto. |
| `supabase/functions/migrate-helper/index.ts` | **Descartada com prova** | `config.toml` da main: "segue bloqueada no script de deploy"; workflow `deploy-edge-functions.yml:152` "NUNCA publicar, nem por ação --only: migrate-helper devolve a service_role". Não existe entre as 50 funções deployadas. |
| `src/pages/historico/__tests__/HistoricoCompras.drilldown.test.tsx` | **Superado** | `__tests__/drilldownFilter.test.ts` (na main) cobre os mesmos 3 casos + 6 outros (`mesDoCliqueNoGrafico`). |
| `System.Drawing.Drawing2D.GraphicsPath`, 2 caminhos Windows | Lixo de captura de tela | — |

## Conclusão
**Nenhum trabalho de agente perdido nas 441 tags.** As tags não são necessárias como backup de código;
o único valor remanescente é o `migrate-helper`, que é deliberadamente destruído.

## Recomendação
Não apagar em lote sem antes consolidar um único ref com o bundle das 441 tags. As tags pesam no `fetch`
(1162+ refs remotas) e deixam a varredura de trabalho perdido lenta e cara.

## Alerta de segurança encontrado no caminho
`supabase/functions/migrate-helper/index.ts` em tags antigas contém uma `ACCESS_KEY` literal
e devolve `service_role` e `SUPABASE_DB_URL`. A função **não está deployada**, mas a chave ficou exposta
no histórico. Tratar como credencial vazada a ser rotacionada.
