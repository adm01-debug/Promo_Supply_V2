-- ============================================================================
-- Cinco telas "ao vivo" assinam postgres_changes em tabelas que NAO estao na
-- publication supabase_realtime: nenhum evento chega e a tela so atualiza no F5.
--
-- Medido no snapshot do banco oficial (lmypcdfsrgfftzhxawao), branch `contexto`,
-- docs/contexto/supabase/realtime.md: supabase_realtime tem 10 tabelas
-- (approval_steps, approval_workflows, contracts, cotacoes, fornecedores,
-- licitacao_lances, pagamentos, pedidos, solicitacoes, system_alerts). Em
-- docs/contexto/supabase/tables/public/<tabela>.md as cinco abaixo trazem
-- `realtime (publication) | nao`:
--
--   auction_bids        src/hooks/useSourcingWorkflow.ts:66-73 (sala de leilao
--                       /sourcing/:id/auction, badge AO VIVO); o useQuery de lances
--                       nao tem refetchInterval.
--   notifications       src/hooks/useApprovalNotifications.ts:89-100 e
--                       src/hooks/useRealPushNotifications.ts:419-424 (INSERT filtrado
--                       por user_id): sino, toast e push de escalonamento/SLA.
--   devolucoes          src/hooks/useDevolucoes.ts:456 (useRealtimeSubscription).
--   creditos_fornecedor src/hooks/useDevolucoes.ts:541.
--   contact_notes       src/hooks/useContactNotes.ts:150 (chat do fornecedor).
--
-- Realtime entrega o evento so a quem passa na RLS de SELECT, entao publicar nao
-- abre dado novo; cada tabela tem policy de SELECT escopada (snapshot, secao
-- "Policies (RLS)"):
--   auction_bids         auction_bids_select_grupo = tenant_in_my_group(tenant_id)
--                        + tenant_isolation_auction_bids (RESTRICTIVE, por tenant)
--   notifications        "Users can view their own notifications" = auth.uid() = user_id
--                        + tenant_isolation_notifications (RESTRICTIVE)
--   devolucoes           papeis admin/coordinator/buyer/finance
--                        + tenant_isolation_devolucoes (RESTRICTIVE, por tenant)
--   creditos_fornecedor  papeis admin/coordinator/finance/buyer
--                        + tenant_isolation_creditos_fornecedor (RESTRICTIVE)
--   contact_notes        autor, admin ou coordinator
--                        + tenant_isolation_contact_notes (RESTRICTIVE)
--
-- FICOU DE FORA de proposito: public.rate_limit_logs (painel de bloqueios,
-- src/components/security/RateLimitDashboard.tsx:31-37). A tabela nao tem
-- tenant_id nem user escopando o SELECT: a unica policy de leitura e
-- "Admins can view rate limit logs" (has_role admin, sem tenant), ou seja, um admin
-- de qualquer tenant veria IP e endpoint de todos. E uma tabela de log de
-- requisicoes (tende a alto volume de escrita). Publicar espalharia isso por
-- push; decisao do dono (tenant_id + policy, ou trocar o painel por polling).
--
-- REPLICA IDENTITY: nao alterada. Nenhum consumidor le payload.old (o unico
-- `payload.old` do front e o fallback de checagem de tenant em
-- src/hooks/useRealtimeSubscription.ts:149, que tolera ausencia); contact_notes
-- chama fetchNotes() sem olhar o payload, e as demais invalidam a query. INSERT e
-- UPDATE filtrados por tenant_id/user_id/event_id usam a linha NOVA e (esperado) funcionam com
-- a identity default. Limite esperado (nao medido aqui): com identity default o DELETE so traz a PK,
-- entao o filtro `tenant_id=eq.<x>` nao casa e o DELETE feito por OUTRO usuario nao
-- dispara refetch ate o proximo fetch -- o lado de quem apagou ja atualiza a propria
-- lista. FULL em notifications (jsonb `data`) e nas demais incharia o WAL; so vale
-- se o negocio quiser DELETE ao vivo.
--
-- Idempotente: so adiciona o que falta; tabela inexistente ou publication ausente
-- (ambiente sem Realtime) nao falha. NAO aplicada por este autor: o apply e do
-- merge para a `main` (GitHub App do Supabase).
-- ============================================================================

DO $realtime$
DECLARE
  v_tabela TEXT;
  v_tabelas TEXT[] := ARRAY[
    'auction_bids',
    'notifications',
    'devolucoes',
    'creditos_fornecedor',
    'contact_notes'
  ];
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    RAISE NOTICE 'publication supabase_realtime nao existe neste banco: nada a publicar';
    RETURN;
  END IF;

  FOREACH v_tabela IN ARRAY v_tabelas LOOP
    IF to_regclass(format('public.%I', v_tabela)) IS NULL THEN
      RAISE NOTICE 'public.% nao existe: ignorada', v_tabela;
    ELSIF NOT EXISTS (
      SELECT 1 FROM pg_publication_tables
       WHERE pubname = 'supabase_realtime'
         AND schemaname = 'public'
         AND tablename = v_tabela
    ) THEN
      EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I', v_tabela);
    END IF;
  END LOOP;
END
$realtime$;

-- Prova: toda tabela que existe aqui tem de estar na publication.
DO $prova$
DECLARE
  v_tabela TEXT;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    RETURN;
  END IF;

  FOREACH v_tabela IN ARRAY ARRAY[
    'auction_bids', 'notifications', 'devolucoes', 'creditos_fornecedor', 'contact_notes'
  ] LOOP
    IF to_regclass(format('public.%I', v_tabela)) IS NOT NULL AND NOT EXISTS (
      SELECT 1 FROM pg_publication_tables
       WHERE pubname = 'supabase_realtime'
         AND schemaname = 'public'
         AND tablename = v_tabela
    ) THEN
      RAISE EXCEPTION 'public.% nao entrou na publication supabase_realtime', v_tabela;
    END IF;
  END LOOP;
END
$prova$;
