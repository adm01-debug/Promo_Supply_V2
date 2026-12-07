# Realtime

## Publications

| publication | all tables | insert | update | delete | truncate |
|---|---|---|---|---|---|
| supabase_realtime | não | sim | sim | sim | sim |
| supabase_realtime_messages_publication | não | sim | não | não | não |

## Tabelas publicadas (Postgres Changes)

| publication | tabela | replica identity |
|---|---|---|
| supabase_realtime | public.approval_steps | default |
| supabase_realtime | public.approval_workflows | default |
| supabase_realtime | public.auction_bids | default |
| supabase_realtime | public.contact_notes | default |
| supabase_realtime | public.contracts | default |
| supabase_realtime | public.cotacoes | default |
| supabase_realtime | public.creditos_fornecedor | default |
| supabase_realtime | public.devolucoes | default |
| supabase_realtime | public.fornecedores | default |
| supabase_realtime | public.licitacao_lances | default |
| supabase_realtime | public.notifications | default |
| supabase_realtime | public.pagamentos | default |
| supabase_realtime | public.pedidos | default |
| supabase_realtime | public.solicitacoes | default |
| supabase_realtime | public.system_alerts | default |
| supabase_realtime_messages_publication | realtime.messages |  |

## Broadcast / Presence (policies em realtime.messages)

_nenhum_
