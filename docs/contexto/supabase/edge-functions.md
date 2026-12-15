# Edge Functions

URL base: `https://lmypcdfsrgfftzhxawao.supabase.co/functions/v1/<slug>`. Metadados por função em `edge-functions/<slug>/README.md`. A Management API devolve só o bundle compilado; o fonte canônico é `supabase/functions/<slug>/` no repo.

| slug | nome | status | versão | verify_jwt | entrypoint |
|---|---|---|---|---|---|
| admin-usuarios | admin-usuarios | ACTIVE | 10 | sim | file:///home/runner/work/Promo_Supply_V2/Promo_Supply_V2/supabase/functions/admin-usuarios/index.ts |
| ai-demand-prediction | ai-demand-prediction | ACTIVE | 60 | sim | file:///home/runner/work/Promo_Supply_V2/Promo_Supply_V2/supabase/functions/ai-demand-prediction/index.ts |
| ai-negotiation | ai-negotiation | ACTIVE | 61 | sim | file:///home/runner/work/Promo_Supply_V2/Promo_Supply_V2/supabase/functions/ai-negotiation/index.ts |
| ai-supplier-risk | ai-supplier-risk | ACTIVE | 49 | sim | file:///home/runner/work/Promo_Supply_V2/Promo_Supply_V2/supabase/functions/ai-supplier-risk/index.ts |
| ai-supplier-suggestion | ai-supplier-suggestion | ACTIVE | 61 | sim | file:///home/runner/work/Promo_Supply_V2/Promo_Supply_V2/supabase/functions/ai-supplier-suggestion/index.ts |
| alert-dispatcher | alert-dispatcher | ACTIVE | 49 | sim | file:///home/runner/work/Promo_Supply_V2/Promo_Supply_V2/supabase/functions/alert-dispatcher/index.ts |
| check-approval-escalations | check-approval-escalations | ACTIVE | 53 | sim | file:///home/runner/work/Promo_Supply_V2/Promo_Supply_V2/supabase/functions/check-approval-escalations/index.ts |
| check-cotacao-followup | check-cotacao-followup | ACTIVE | 53 | sim | file:///home/runner/work/Promo_Supply_V2/Promo_Supply_V2/supabase/functions/check-cotacao-followup/index.ts |
| check-expiry-alerts | check-expiry-alerts | ACTIVE | 51 | sim | file:///home/runner/work/Promo_Supply_V2/Promo_Supply_V2/supabase/functions/check-expiry-alerts/index.ts |
| check-sla-alerts | check-sla-alerts | ACTIVE | 53 | sim | file:///home/runner/work/Promo_Supply_V2/Promo_Supply_V2/supabase/functions/check-sla-alerts/index.ts |
| cotacao-followup-request | cotacao-followup-request | ACTIVE | 14 | sim | file:///home/runner/work/Promo_Supply_V2/Promo_Supply_V2/supabase/functions/cotacao-followup-request/index.ts |
| dependency-health | dependency-health | ACTIVE | 111 | não | file:///home/runner/work/Promo_Supply_V2/Promo_Supply_V2/supabase/functions/dependency-health/index.ts |
| erp-credential-encrypt | erp-credential-encrypt | ACTIVE | 29 | sim | file:///home/runner/work/Promo_Supply_V2/Promo_Supply_V2/supabase/functions/erp-credential-encrypt/index.ts |
| erp-sync | erp-sync | ACTIVE | 58 | sim | file:///home/runner/work/Promo_Supply_V2/Promo_Supply_V2/supabase/functions/erp-sync/index.ts |
| escalate-solicitacao | escalate-solicitacao | ACTIVE | 31 | sim | file:///home/runner/work/Promo_Supply_V2/Promo_Supply_V2/supabase/functions/escalate-solicitacao/index.ts |
| eventos-inbox | eventos-inbox | ACTIVE | 19 | não | file:///home/runner/work/Promo_Supply_V2/Promo_Supply_V2/supabase/functions/eventos-inbox/index.ts |
| external-db-bridge | external-db-bridge | ACTIVE | 48 | sim | file:///home/runner/work/Promo_Supply_V2/Promo_Supply_V2/supabase/functions/external-db-bridge/index.ts |
| fiscal-orchestrator | fiscal-orchestrator | ACTIVE | 59 | sim | file:///home/runner/work/Promo_Supply_V2/Promo_Supply_V2/supabase/functions/fiscal-orchestrator/index.ts |
| generate-contract-pdf | generate-contract-pdf | ACTIVE | 46 | sim | file:///home/runner/work/Promo_Supply_V2/Promo_Supply_V2/supabase/functions/generate-contract-pdf/index.ts |
| guided-buying-ai | guided-buying-ai | ACTIVE | 62 | sim | file:///home/runner/work/Promo_Supply_V2/Promo_Supply_V2/supabase/functions/guided-buying-ai/index.ts |
| health-dashboard | health-dashboard | ACTIVE | 36 | sim | file:///home/runner/work/Promo_Supply_V2/Promo_Supply_V2/supabase/functions/health-dashboard/index.ts |
| maintain-partitions | maintain-partitions | ACTIVE | 48 | sim | file:///home/runner/work/Promo_Supply_V2/Promo_Supply_V2/supabase/functions/maintain-partitions/index.ts |
| migrate-storage-paths | migrate-storage-paths | ACTIVE | 42 | sim | file:///home/runner/work/Promo_Supply_V2/Promo_Supply_V2/supabase/functions/migrate-storage-paths/index.ts |
| process-invoice-idp | process-invoice-idp | ACTIVE | 49 | sim | file:///home/runner/work/Promo_Supply_V2/Promo_Supply_V2/supabase/functions/process-invoice-idp/index.ts |
| process-outbox | process-outbox | ACTIVE | 43 | não | file:///home/runner/work/Promo_Supply_V2/Promo_Supply_V2/supabase/functions/process-outbox/index.ts |
| process-solicitacao-neural | process-solicitacao-neural | ACTIVE | 49 | sim | file:///home/runner/work/Promo_Supply_V2/Promo_Supply_V2/supabase/functions/process-solicitacao-neural/index.ts |
| punchout-encrypt | punchout-encrypt | ACTIVE | 41 | sim | file:///home/runner/work/Promo_Supply_V2/Promo_Supply_V2/supabase/functions/punchout-encrypt/index.ts |
| punchout-receive | punchout-receive | ACTIVE | 99 | não | file:///home/runner/work/Promo_Supply_V2/Promo_Supply_V2/supabase/functions/punchout-receive/index.ts |
| punchout-setup | punchout-setup | ACTIVE | 42 | sim | file:///home/runner/work/Promo_Supply_V2/Promo_Supply_V2/supabase/functions/punchout-setup/index.ts |
| receive-os-sync | receive-os-sync | ACTIVE | 80 | não | file:///home/runner/work/Promo_Supply_V2/Promo_Supply_V2/supabase/functions/receive-os-sync/index.ts |
| run-audit | run-audit | ACTIVE | 47 | não | file:///home/runner/work/Promo_Supply_V2/Promo_Supply_V2/supabase/functions/run-audit/index.ts |
| scim-v2 | scim-v2 | ACTIVE | 105 | não | file:///home/runner/work/Promo_Supply_V2/Promo_Supply_V2/supabase/functions/scim-v2/index.ts |
| security-event | security-event | ACTIVE | 9 | sim | file:///home/runner/work/Promo_Supply_V2/Promo_Supply_V2/supabase/functions/security-event/index.ts |
| send-push-notification | send-push-notification | ACTIVE | 60 | sim | file:///home/runner/work/Promo_Supply_V2/Promo_Supply_V2/supabase/functions/send-push-notification/index.ts |
| sincronizar-cadastros-singu | sincronizar-cadastros-singu | ACTIVE | 39 | não | file:///home/runner/work/Promo_Supply_V2/Promo_Supply_V2/supabase/functions/sincronizar-cadastros-singu/index.ts |
| sincronizar-produtos-gifts | sincronizar-produtos-gifts | ACTIVE | 22 | não | file:///home/runner/work/Promo_Supply_V2/Promo_Supply_V2/supabase/functions/sincronizar-produtos-gifts/index.ts |
| spot-api | spot-api | ACTIVE | 99 | não | file:///home/runner/work/Promo_Supply_V2/Promo_Supply_V2/supabase/functions/spot-api/index.ts |
| spot-proxy | spot-proxy | ACTIVE | 48 | sim | file:///home/runner/work/Promo_Supply_V2/Promo_Supply_V2/supabase/functions/spot-proxy/index.ts |
| system-simulation | system-simulation | ACTIVE | 57 | não | file:///home/runner/work/Promo_Supply_V2/Promo_Supply_V2/supabase/functions/system-simulation/index.ts |
| telemetry | telemetry | ACTIVE | 59 | não | file:///home/runner/work/Promo_Supply_V2/Promo_Supply_V2/supabase/functions/telemetry/index.ts |
| webauthn-authenticate | webauthn-authenticate | ACTIVE | 97 | não | file:///home/runner/work/Promo_Supply_V2/Promo_Supply_V2/supabase/functions/webauthn-authenticate/index.ts |
| webauthn-register | webauthn-register | ACTIVE | 42 | não | file:///home/runner/work/Promo_Supply_V2/Promo_Supply_V2/supabase/functions/webauthn-register/index.ts |
| weekly-report | weekly-report | ACTIVE | 49 | sim | file:///home/runner/work/Promo_Supply_V2/Promo_Supply_V2/supabase/functions/weekly-report/index.ts |
| weekly-summary-report | weekly-summary-report | ACTIVE | 49 | sim | file:///home/runner/work/Promo_Supply_V2/Promo_Supply_V2/supabase/functions/weekly-summary-report/index.ts |
| workflow-engine | workflow-engine | ACTIVE | 61 | sim | file:///home/runner/work/Promo_Supply_V2/Promo_Supply_V2/supabase/functions/workflow-engine/index.ts |
| xbz-proxy | xbz-proxy | ACTIVE | 57 | sim | file:///home/runner/work/Promo_Supply_V2/Promo_Supply_V2/supabase/functions/xbz-proxy/index.ts |
| xbz-sync-pedidos | xbz-sync-pedidos | ACTIVE | 58 | sim | file:///home/runner/work/Promo_Supply_V2/Promo_Supply_V2/supabase/functions/xbz-sync-pedidos/index.ts |


## Secrets (apenas nomes)

| nome |
|---|
| ALLOWED_ORIGINS |
| CRON_SECRET |
| EXTERNAL_DB_KEY |
| EXTERNAL_DB_URL |
| FINANCE_INBOX_URL |
| GIFTS_SERVICE_KEY |
| GIFTS_SUPABASE_URL |
| OPENROUTER_API_KEY |
| PROMO_CHAMPIONS_WEBHOOK_SECRET |
| PROMO_DESIGN_WEBHOOK_SECRET |
| PROMO_EVENTOS_SUPPLY |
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
