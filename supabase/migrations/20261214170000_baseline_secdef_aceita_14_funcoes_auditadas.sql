-- ============================================
-- MIGRATION: aceita no baseline SECURITY DEFINER as 14 funcoes que o vigia aponta como drift
-- Data: 2026-12-14
--
-- Causa: public.scan_security_definer_drift() compara pg_proc com
-- public.security_definer_baseline e abre alerta HIGH enquanto houver funcao SECURITY DEFINER
-- fora do baseline. Em 12/12/2026 05:23 ele abriu o alerta 8db3731e-0c68-4dd7-896e-3b8dd656d258
-- com 14 adicoes, todas do trabalho desta serie: kit de eventos RB-004 (5 funcoes de
-- reserva/finalizacao/reprocessamento/reenvio + eventos_publicar), espelhos Gifts/Singu
-- (aplicar_espelho_gifts_produtos, aplicar_espelho_singu_fornecedores), publicar_compra_emitida,
-- os leitores de Vault (ler_segredos_singu, ler_segredos_gifts) e os wrappers de cron
-- (_invoke_sincronizar_singu, _invoke_sincronizar_produtos_gifts). O scanner esta correto
-- (dedupe de 1 aberto por tipo e fecha quando added/removed = 0); o que estava velho era o
-- inventario, congelado em 10/12.
--
-- Auditoria feita antes de aceitar (medida em 14/12/2026, pg_proc + has_function_privilege):
--   - 13 das 14 tem ACL exclusiva de postgres + service_role (anon = false, authenticated = false).
--     Sao chamadas por edge com service_role, por cron (_invoke_*) ou por outras funcoes
--     SECURITY DEFINER; nenhuma e RPC de tela.
--   - 1 delas, public.aplicar_espelho_singu_fornecedores(uuid,uuid,jsonb,boolean), estava com
--     EXECUTE para authenticated — o furo ja tratado em
--     supabase/migrations/20261213220000_revoga_authenticated_espelho_singu.sql. O REVOKE e
--     repetido aqui, de forma idempotente, para que este baseline nunca seja gravado aprovando
--     uma funcao alcancavel pela API REST, mesmo se a ordem de deploy inverter.
--   - Todas as 14 nasceram de migration revisada neste repositorio; nenhuma veio de fora do
--     controle de versao. Nao ha funcao desconhecida na lista.
--
-- Efeito: o proximo public.scan_security_definer_drift() (cron run_all_health_scans, minuto 17)
-- encontra added = 0 e fecha o alerta HIGH sozinho. O bloco DO no fim ja roda o scanner uma vez
-- e imprime o resultado, para a prova ficar registrada na aplicacao da migration.
--
-- Idempotente: REVOKE/GRANT repetiveis, INSERT condicionado a NOT EXISTS por assinatura.
-- Reversao: DELETE FROM public.security_definer_baseline WHERE approved_by =
--   'owner_authorization_20261214'; o alerta volta na rodada seguinte (comportamento esperado).
-- ============================================

-- 1) Garante que nenhuma das aceitas esta alcancavel pela API REST/anon antes de aprovar.
REVOKE EXECUTE ON FUNCTION public.aplicar_espelho_singu_fornecedores(uuid, uuid, jsonb, boolean)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.aplicar_espelho_singu_fornecedores(uuid, uuid, jsonb, boolean)
  TO service_role;

-- 2) Aceita no inventario as 14 funcoes auditadas.
DO $$
DECLARE
  r record;
  v_total int := 0;
BEGIN
  FOR r IN
    SELECT * FROM (VALUES
      ('eventos_finalizar',
       'public.eventos_finalizar(p_evento_id uuid, p_destino text, p_ok boolean, p_erro text)',
       'Kit de eventos RB-004: fecha tentativa de entrega. Chamada pela edge eventos-outbox com service_role.'),
      ('eventos_receber',
       'public.eventos_receber(p_evento_id uuid, p_tipo text, p_origem text, p_ocorrido_em timestamp with time zone, p_ids jsonb, p_dados jsonb)',
       'Kit de eventos RB-004: entrada idempotente por chave unica. Chamada pelas edges com service_role.'),
      ('eventos_reenfileirar',
       'public.eventos_reenfileirar(p_evento_id uuid, p_destino text)',
       'Kit de eventos RB-004: DLQ -> fila. Operacao de manutencao, service_role.'),
      ('eventos_reprocessar_entrada',
       'public.eventos_reprocessar_entrada(p_evento_id uuid)',
       'Kit de eventos RB-004: reprocessa evento de entrada. Manutencao, service_role.'),
      ('eventos_reenviar_janela',
       'public.eventos_reenviar_janela(p_destino text, p_de timestamp with time zone, p_ate timestamp with time zone)',
       'Kit de eventos RB-004: reenvio em lote por janela. Manutencao, service_role.'),
      ('eventos_publicar',
       'public.eventos_publicar(p_tipo text, p_origem text, p_dados jsonb, p_ids jsonb, p_chave_unica text)',
       'Kit de eventos RB-004: ponto de publicacao usado pelas edges e pelo banco. service_role.'),
      ('eventos_reservar_lote',
       'public.eventos_reservar_lote(p_limite integer)',
       'Kit de eventos RB-004: reserva lote da fila de saida (process-outbox). service_role.'),
      ('aplicar_espelho_gifts_produtos',
       'public.aplicar_espelho_gifts_produtos(p_organization_id uuid, p_lote jsonb, p_tecnicas jsonb, p_inativar_ausentes boolean, p_ids_catalogo jsonb)',
       'Espelho do catalogo Promo Gifts V4 (produtos/gravacoes/precos). Chamada por sincronizar-produtos-gifts com service_role.'),
      ('aplicar_espelho_singu_fornecedores',
       'public.aplicar_espelho_singu_fornecedores(p_organization_id uuid, p_tenant_id uuid, p_lote jsonb, p_inativar_ausentes boolean)',
       'Espelho de fornecedores do Singu. Chamada por sincronizar-cadastros-singu com service_role; EXECUTE de authenticated revogado acima e em 20261213220000.'),
      ('publicar_compra_emitida',
       'public.publicar_compra_emitida()',
       'Publica o evento de compra emitida no kit RB-004. Chamada por trigger/webhook interno, service_role.'),
      ('ler_segredos_singu',
       'public.ler_segredos_singu()',
       'Le credenciais do Singu no Vault para a edge. service_role (nao devolve segredo para authenticated).'),
      ('ler_segredos_gifts',
       'public.ler_segredos_gifts()',
       'Le credenciais do Promo Gifts V4 no Vault para a edge. service_role.'),
      ('_invoke_sincronizar_singu',
       'public._invoke_sincronizar_singu()',
       'Wrapper de cron que invoca a edge de fornecedores do Singu. service_role.'),
      ('_invoke_sincronizar_produtos_gifts',
       'public._invoke_sincronizar_produtos_gifts()',
       'Wrapper de cron que invoca a edge de catalogo do Gifts. service_role.')
    ) AS t(function_name, function_signature, justification)
  LOOP
    INSERT INTO public.security_definer_baseline
      (id, schema_name, function_name, function_signature, approved_by, approved_at, justification, created_at)
    SELECT
      gen_random_uuid(), 'public', r.function_name, r.function_signature,
      'owner_authorization_20261214', now(), r.justification, now()
    WHERE NOT EXISTS (
      SELECT 1 FROM public.security_definer_baseline b
       WHERE b.function_signature = r.function_signature
    );
    v_total := v_total + 1;
  END LOOP;

  RAISE NOTICE 'baseline: % assinaturas auditadas processadas', v_total;
END $$;

-- 3) Roda o scanner uma vez: added = 0 prova que o inventario ficou completo e o alerta fecha.
DO $$
DECLARE
  v_res jsonb;
BEGIN
  v_res := public.scan_security_definer_drift();
  RAISE NOTICE 'scan_security_definer_drift apos baseline: %', v_res;
  IF (v_res ->> 'added')::int > 0 THEN
    RAISE WARNING 'ainda ha % funcoes SECURITY DEFINER fora do baseline: %',
      (v_res ->> 'added')::int, v_res -> 'added';
  END IF;
END $$;
