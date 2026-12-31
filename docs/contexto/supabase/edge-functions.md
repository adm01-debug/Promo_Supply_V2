# Edge Functions

URL base: `https://lmypcdfsrgfftzhxawao.supabase.co/functions/v1/<slug>`. Metadados por função em `edge-functions/<slug>/README.md`. A Management API devolve só o bundle compilado; o fonte canônico é `supabase/functions/<slug>/` no repo.

| slug | nome | status | versão | verify_jwt | entrypoint |
|---|---|---|---|---|---|
| admin-usuarios | admin-usuarios | ACTIVE | 39 | sim | file:///home/runner/work/Promo_Supply_V2/Promo_Supply_V2/supabase/functions/admin-usuarios/index.ts |
| ai-demand-prediction | ai-demand-prediction | ACTIVE | 94 | sim | file:///home/runner/work/Promo_Supply_V2/Promo_Supply_V2/supabase/functions/ai-demand-prediction/index.ts |
| ai-negotiation | ai-negotiation | ACTIVE | 96 | sim | file:///home/runner/work/Promo_Supply_V2/Promo_Supply_V2/supabase/functions/ai-negotiation/index.ts |
| ai-supplier-risk | ai-supplier-risk | ACTIVE | 80 | sim | file:///home/runner/work/Promo_Supply_V2/Promo_Supply_V2/supabase/functions/ai-supplier-risk/index.ts |
| ai-supplier-suggestion | ai-supplier-suggestion | ACTIVE | 95 | sim | file:///home/runner/work/Promo_Supply_V2/Promo_Supply_V2/supabase/functions/ai-supplier-suggestion/index.ts |
| alert-dispatcher | alert-dispatcher | ACTIVE | 77 | sim | file:///home/runner/work/Promo_Supply_V2/Promo_Supply_V2/supabase/functions/alert-dispatcher/index.ts |
| check-approval-escalations | check-approval-escalations | ACTIVE | 80 | sim | file:///home/runner/work/Promo_Supply_V2/Promo_Supply_V2/supabase/functions/check-approval-escalations/index.ts |
| check-cotacao-followup | check-cotacao-followup | ACTIVE | 82 | sim | file:///home/runner/work/Promo_Supply_V2/Promo_Supply_V2/supabase/functions/check-cotacao-followup/index.ts |
| check-expiry-alerts | check-expiry-alerts | ACTIVE | 79 | sim | file:///home/runner/work/Promo_Supply_V2/Promo_Supply_V2/supabase/functions/check-expiry-alerts/index.ts |
| check-sla-alerts | check-sla-alerts | ACTIVE | 84 | sim | file:///home/runner/work/Promo_Supply_V2/Promo_Supply_V2/supabase/functions/check-sla-alerts/index.ts |
| cotacao-followup-request | cotacao-followup-request | ACTIVE | 47 | sim | file:///home/runner/work/Promo_Supply_V2/Promo_Supply_V2/supabase/functions/cotacao-followup-request/index.ts |
| dependency-health | dependency-health | ACTIVE | 182 | não | file:///home/runner/work/Promo_Supply_V2/Promo_Supply_V2/supabase/functions/dependency-health/index.ts |
| erp-credential-encrypt | erp-credential-encrypt | ACTIVE | 60 | sim | file:///home/runner/work/Promo_Supply_V2/Promo_Supply_V2/supabase/functions/erp-credential-encrypt/index.ts |
| erp-sync | erp-sync | ACTIVE | 91 | sim | file:///home/runner/work/Promo_Supply_V2/Promo_Supply_V2/supabase/functions/erp-sync/index.ts |
| escalate-solicitacao | escalate-solicitacao | ACTIVE | 63 | sim | file:///home/runner/work/Promo_Supply_V2/Promo_Supply_V2/supabase/functions/escalate-solicitacao/index.ts |
| eventos-despachante | eventos-despachante | ACTIVE | 67 | não | file:///home/runner/work/Promo_Supply_V2/Promo_Supply_V2/supabase/functions/eventos-despachante/index.ts |
| eventos-inbox | eventos-inbox | ACTIVE | 102 | não | file:///home/runner/work/Promo_Supply_V2/Promo_Supply_V2/supabase/functions/eventos-inbox/index.ts |
| external-db-bridge | external-db-bridge | ACTIVE | 79 | sim | file:///home/runner/work/Promo_Supply_V2/Promo_Supply_V2/supabase/functions/external-db-bridge/index.ts |
| fiscal-orchestrator | fiscal-orchestrator | ACTIVE | 93 | sim | file:///home/runner/work/Promo_Supply_V2/Promo_Supply_V2/supabase/functions/fiscal-orchestrator/index.ts |
| generate-contract-pdf | generate-contract-pdf | ACTIVE | 77 | sim | file:///home/runner/work/Promo_Supply_V2/Promo_Supply_V2/supabase/functions/generate-contract-pdf/index.ts |
| guided-buying-ai | guided-buying-ai | ACTIVE | 95 | sim | file:///home/runner/work/Promo_Supply_V2/Promo_Supply_V2/supabase/functions/guided-buying-ai/index.ts |
| health-dashboard | health-dashboard | ACTIVE | 59 | sim | file:///home/runner/work/Promo_Supply_V2/Promo_Supply_V2/supabase/functions/health-dashboard/index.ts |
| maintain-partitions | maintain-partitions | ACTIVE | 74 | sim | file:///home/runner/work/Promo_Supply_V2/Promo_Supply_V2/supabase/functions/maintain-partitions/index.ts |
| migrate-storage-paths | migrate-storage-paths | ACTIVE | 72 | sim | file:///home/runner/work/Promo_Supply_V2/Promo_Supply_V2/supabase/functions/migrate-storage-paths/index.ts |
| portal-fornecedor-convite | portal-fornecedor-convite | ACTIVE | 4 | não | file:///home/runner/work/Promo_Supply_V2/Promo_Supply_V2/supabase/functions/portal-fornecedor-convite/index.ts |
| process-invoice-idp | process-invoice-idp | ACTIVE | 80 | sim | file:///home/runner/work/Promo_Supply_V2/Promo_Supply_V2/supabase/functions/process-invoice-idp/index.ts |
| process-outbox | process-outbox | ACTIVE | 89 | sim | file:///home/runner/work/Promo_Supply_V2/Promo_Supply_V2/supabase/functions/process-outbox/index.ts |
| process-solicitacao-neural | process-solicitacao-neural | ACTIVE | 83 | sim | file:///home/runner/work/Promo_Supply_V2/Promo_Supply_V2/supabase/functions/process-solicitacao-neural/index.ts |
| punchout-encrypt | punchout-encrypt | ACTIVE | 72 | sim | file:///home/runner/work/Promo_Supply_V2/Promo_Supply_V2/supabase/functions/punchout-encrypt/index.ts |
| punchout-receive | punchout-receive | ACTIVE | 170 | não | file:///home/runner/work/Promo_Supply_V2/Promo_Supply_V2/supabase/functions/punchout-receive/index.ts |
| punchout-setup | punchout-setup | ACTIVE | 73 | sim | file:///home/runner/work/Promo_Supply_V2/Promo_Supply_V2/supabase/functions/punchout-setup/index.ts |
| receive-os-sync | receive-os-sync | ACTIVE | 158 | não | file:///home/runner/work/Promo_Supply_V2/Promo_Supply_V2/supabase/functions/receive-os-sync/index.ts |
| run-audit | run-audit | ACTIVE | 97 | sim | file:///home/runner/work/Promo_Supply_V2/Promo_Supply_V2/supabase/functions/run-audit/index.ts |
| scim-v2 | scim-v2 | ACTIVE | 179 | não | file:///home/runner/work/Promo_Supply_V2/Promo_Supply_V2/supabase/functions/scim-v2/index.ts |
| security-event | security-event | ACTIVE | 40 | sim | file:///home/runner/work/Promo_Supply_V2/Promo_Supply_V2/supabase/functions/security-event/index.ts |
| send-push-notification | send-push-notification | ACTIVE | 93 | sim | file:///home/runner/work/Promo_Supply_V2/Promo_Supply_V2/supabase/functions/send-push-notification/index.ts |
| sincronizar-cadastros-singu | sincronizar-cadastros-singu | ACTIVE | 116 | não | file:///home/runner/work/Promo_Supply_V2/Promo_Supply_V2/supabase/functions/sincronizar-cadastros-singu/index.ts |
| sincronizar-produtos-gifts | sincronizar-produtos-gifts | ACTIVE | 98 | não | file:///home/runner/work/Promo_Supply_V2/Promo_Supply_V2/supabase/functions/sincronizar-produtos-gifts/index.ts |
| spot-api | spot-api | ACTIVE | 178 | não | file:///home/runner/work/Promo_Supply_V2/Promo_Supply_V2/supabase/functions/spot-api/index.ts |
| spot-proxy | spot-proxy | ACTIVE | 78 | sim | file:///home/runner/work/Promo_Supply_V2/Promo_Supply_V2/supabase/functions/spot-proxy/index.ts |
| system-simulation | system-simulation | ACTIVE | 110 | sim | file:///home/runner/work/Promo_Supply_V2/Promo_Supply_V2/supabase/functions/system-simulation/index.ts |
| tarefas-api | tarefas-api | ACTIVE | 38 | não | file:///home/runner/work/Promo_Supply_V2/Promo_Supply_V2/supabase/functions/tarefas-api/index.ts |
| tarefas-inbox | tarefas-inbox | ACTIVE | 38 | não | file:///home/runner/work/Promo_Supply_V2/Promo_Supply_V2/supabase/functions/tarefas-inbox/index.ts |
| telemetry | telemetry | ACTIVE | 111 | sim | file:///home/runner/work/Promo_Supply_V2/Promo_Supply_V2/supabase/functions/telemetry/index.ts |
| webauthn-authenticate | webauthn-authenticate | ACTIVE | 173 | não | file:///home/runner/work/Promo_Supply_V2/Promo_Supply_V2/supabase/functions/webauthn-authenticate/index.ts |
| webauthn-register | webauthn-register | ACTIVE | 79 | sim | file:///home/runner/work/Promo_Supply_V2/Promo_Supply_V2/supabase/functions/webauthn-register/index.ts |
| weekly-report | weekly-report | ACTIVE | 76 | sim | file:///home/runner/work/Promo_Supply_V2/Promo_Supply_V2/supabase/functions/weekly-report/index.ts |
| weekly-summary-report | weekly-summary-report | ACTIVE | 75 | sim | file:///home/runner/work/Promo_Supply_V2/Promo_Supply_V2/supabase/functions/weekly-summary-report/index.ts |
| workflow-engine | workflow-engine | ACTIVE | 95 | sim | file:///home/runner/work/Promo_Supply_V2/Promo_Supply_V2/supabase/functions/workflow-engine/index.ts |
| xbz-proxy | xbz-proxy | ACTIVE | 89 | sim | file:///home/runner/work/Promo_Supply_V2/Promo_Supply_V2/supabase/functions/xbz-proxy/index.ts |
| xbz-sync-pedidos | xbz-sync-pedidos | ACTIVE | 85 | sim | file:///home/runner/work/Promo_Supply_V2/Promo_Supply_V2/supabase/functions/xbz-sync-pedidos/index.ts |


## Secrets (apenas nomes)

| nome |
|---|
| ALLOWED_ORIGINS |
| CRON_SECRET |
| DEEPSEEK_API_KEY |
| EXTERNAL_DB_KEY |
| EXTERNAL_DB_URL |
| FINANCE_INBOX_URL |
| GIFTS_SERVICE_KEY |
| GIFTS_SUPABASE_URL |
| OPENROUTER_API_KEY |
| PROMO_CHAMPIONS_WEBHOOK_SECRET |
| PROMO_DESIGN_WEBHOOK_SECRET |
| PROMO_EVENTOS_ESTOKI |
| PROMO_EVENTOS_LOGGI |
| PROMO_EVENTOS_SINGU |
| PROMO_EVENTOS_SUPPLY |
| PROMO_EVENTOS_SUPPLY_ESTOKI |
| PROMO_EVENTOS_WEBHOOK_SECRET_FINANCE |
| PSV2_ENCRYPTION_KEY |
| SCIM_BEARER_TOKEN |
| SINGU_SERVICE_KEY |
| SINGU_SUPABASE_URL |
| SPOT_API_ACCESS_KEY |
| SPOT_CRON_KEY |
| SPOT_PASSWORD |
| SPOT_USERNAME |
| SUPABASE_ANON_KEY |
| SUPABASE_DB_URL |
| SUPABASE_JWKS |
| SUPABASE_PUBLISHABLE_KEYS |
| SUPABASE_SECRET_KEYS |
| SUPABASE_SERVICE_ROLE_KEY |
| SUPABASE_URL |
| SYNC_CRON_KEY |
| VAPID_PRIVATE_KEY |
| VAPID_PUBLIC_KEY |
| XBZ_ENCRYPTION_KEY |
| ZAPP_MENSAGENS_SECRET |
| ZAPP_MENSAGENS_URL |
