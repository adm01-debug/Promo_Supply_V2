-- Prova das funcoes portal_* (PR3). Roda depois de portal_isolamento.test.sql, com os mesmos
-- papeis de producao: edge = service_role, GoTrue = supabase_auth_admin, portal = supplier.
\set ON_ERROR_STOP on

-- Empresa B (outro tenant), fornecedores A e B, eventos de cada caso. Os valores que NAO podem
-- sair pela funcao sao reconheciveis no texto do retorno.
INSERT INTO public.tenants (id, name, slug, organization_id, nome_fantasia) VALUES
  ('00000000-0000-0000-0000-0000000000b2', 'Outra', 'outra', '00000000-0000-0000-0000-0000000000a1', 'Outra SA');
UPDATE public.tenants SET nome_fantasia = 'Promo Brindes' WHERE id = '00000000-0000-0000-0000-0000000000b1';
INSERT INTO public.fornecedores (id, tenant_id, razao_social, email) VALUES
  ('00000000-0000-0000-0000-0000000000f5', '00000000-0000-0000-0000-0000000000b1', 'Fornecedor A', 'a@forn.com'),
  ('00000000-0000-0000-0000-0000000000f6', '00000000-0000-0000-0000-0000000000b1', 'Fornecedor B', 'b@forn.com');
INSERT INTO public.sourcing_events (id, numero, type, status, title, closes_at, budget_estimate, metadata, tenant_id) VALUES
  ('00000000-0000-0000-0000-0000000000e1', 'RFQ-1', 'rfq', 'published', 'Canetas', now() + interval '3 days', 888888, '{"nota":"segredo-metadata"}', '00000000-0000-0000-0000-0000000000b1'),
  ('00000000-0000-0000-0000-0000000000e2', 'RFQ-2', 'rfq', 'draft', 'Rascunho', now() + interval '3 days', NULL, '{}', '00000000-0000-0000-0000-0000000000b1'),
  ('00000000-0000-0000-0000-0000000000e3', 'LEI-3', 'auction', 'published', 'Leilao', now() + interval '3 days', NULL, '{}', '00000000-0000-0000-0000-0000000000b1'),
  ('00000000-0000-0000-0000-0000000000e4', 'RFP-4', 'rfp', 'cancelled', 'Cancelado', now() + interval '1 day', NULL, '{}', '00000000-0000-0000-0000-0000000000b1'),
  ('00000000-0000-0000-0000-0000000000e5', 'RFQ-5', 'rfq', 'published', 'De outra empresa', now() + interval '3 days', NULL, '{}', '00000000-0000-0000-0000-0000000000b2');
INSERT INTO public.sourcing_event_lots (id, event_id, nome, quantidade, preco_referencia, especificacoes, tenant_id) VALUES
  ('00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-0000000000e1', 'Caneta azul', 100, 777.77, '"ponta fina"', '00000000-0000-0000-0000-0000000000b1');
INSERT INTO public.sourcing_event_questions (event_id, type, pergunta, peso, opcoes, validacao, tenant_id) VALUES
  ('00000000-0000-0000-0000-0000000000e1', 'single_choice', 'Tem estoque?', 66.66, '["sim","nao"]', '{"gabarito":"segredo-validacao"}', '00000000-0000-0000-0000-0000000000b1');
INSERT INTO public.sourcing_invitations (id, event_id, fornecedor_id, email_contato, token, status, tenant_id) VALUES
  ('00000000-0000-0000-0000-000000000a11', '00000000-0000-0000-0000-0000000000e1', '00000000-0000-0000-0000-0000000000f5', 'a@forn.com', 't1', 'pending', '00000000-0000-0000-0000-0000000000b1'),
  ('00000000-0000-0000-0000-000000000b11', '00000000-0000-0000-0000-0000000000e1', '00000000-0000-0000-0000-0000000000f6', 'b@forn.com', 't2', 'submitted', '00000000-0000-0000-0000-0000000000b1'),
  ('00000000-0000-0000-0000-000000000a12', '00000000-0000-0000-0000-0000000000e2', '00000000-0000-0000-0000-0000000000f5', 'a@forn.com', 't3', 'pending', '00000000-0000-0000-0000-0000000000b1'),
  ('00000000-0000-0000-0000-000000000a13', '00000000-0000-0000-0000-0000000000e3', '00000000-0000-0000-0000-0000000000f5', 'a@forn.com', 't4', 'pending', '00000000-0000-0000-0000-0000000000b1'),
  ('00000000-0000-0000-0000-000000000a14', '00000000-0000-0000-0000-0000000000e4', '00000000-0000-0000-0000-0000000000f5', 'a@forn.com', 't5', 'declined', '00000000-0000-0000-0000-0000000000b1'),
  ('00000000-0000-0000-0000-000000000a15', '00000000-0000-0000-0000-0000000000e5', '00000000-0000-0000-0000-0000000000f5', 'a@forn.com', 't6', 'pending', '00000000-0000-0000-0000-0000000000b2');
INSERT INTO public.sourcing_responses (id, event_id, invitation_id, fornecedor_id, total_preco, total_score, observacoes, tenant_id) VALUES
  ('00000000-0000-0000-0000-000000000d01', '00000000-0000-0000-0000-0000000000e1', '00000000-0000-0000-0000-000000000b11', '00000000-0000-0000-0000-0000000000f6', 99999, 55.55, 'proposta do concorrente', '00000000-0000-0000-0000-0000000000b1');
INSERT INTO public.sourcing_response_items (response_id, lot_id, preco_unitario, preco_total, tenant_id) VALUES
  ('00000000-0000-0000-0000-000000000d01', '00000000-0000-0000-0000-0000000000c1', 999.99, 99999, '00000000-0000-0000-0000-0000000000b1');

-- Contas: convite pendente (edge) e depois o usuario (GoTrue).
SET SESSION AUTHORIZATION authenticator;
SET ROLE service_role;
INSERT INTO public.fornecedor_usuarios (tenant_id, fornecedor_id, email, convite_hash, convite_expira_em) VALUES
  ('00000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-0000000000f5', 'a@forn.com', 'ha', now() + interval '7 days'),
  ('00000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-0000000000f6', 'b@forn.com', 'hb', now() + interval '7 days');
RESET ROLE;
RESET SESSION AUTHORIZATION;
SET SESSION AUTHORIZATION supabase_auth_admin;
SET search_path = auth;
INSERT INTO auth.users (id, aud, email) VALUES
  ('00000000-0000-0000-0000-0000000000aa', 'authenticated', 'a@forn.com'),
  ('00000000-0000-0000-0000-0000000000bb', 'authenticated', 'b@forn.com');
RESET SESSION AUTHORIZATION;
RESET search_path;

-- ============================ 1. Uso unico e conta ja existente =======================
SET SESSION AUTHORIZATION authenticator;
SET ROLE service_role;
DO $$
DECLARE
  v_n int;
BEGIN
  -- o "consumir" da edge: uma vez so.
  UPDATE public.fornecedor_usuarios SET convite_hash = NULL, aceito_em = now()
   WHERE convite_hash = 'ha' AND ativo AND convite_expira_em > now();
  GET DIAGNOSTICS v_n = ROW_COUNT;
  IF v_n <> 1 THEN RAISE EXCEPTION 'convite valido nao foi consumido'; END IF;
  UPDATE public.fornecedor_usuarios SET convite_hash = NULL, aceito_em = now()
   WHERE convite_hash = 'ha' AND ativo AND convite_expira_em > now();
  GET DIAGNOSTICS v_n = ROW_COUNT;
  IF v_n <> 0 THEN RAISE EXCEPTION 'convite usado duas vezes'; END IF;

  -- conta que existe e nunca definiu senha: o vinculo nasce sem link e a edge pode por um depois.
  INSERT INTO public.fornecedor_usuarios (tenant_id, fornecedor_id, email, convite_hash, convite_expira_em)
    VALUES ('00000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-0000000000f1', 'b@forn.com', 'hc', now() + interval '7 days');
  IF NOT EXISTS (SELECT 1 FROM public.fornecedor_usuarios
                  WHERE email = 'b@forn.com' AND fornecedor_id = '00000000-0000-0000-0000-0000000000f1'
                    AND user_id = '00000000-0000-0000-0000-0000000000bb' AND convite_hash IS NULL) THEN
    RAISE EXCEPTION 'vinculo de conta existente nao foi ligado';
  END IF;
  UPDATE public.fornecedor_usuarios SET convite_hash = 'hd', convite_expira_em = now() + interval '7 days'
   WHERE email = 'b@forn.com' AND fornecedor_id = '00000000-0000-0000-0000-0000000000f1';
  IF NOT EXISTS (SELECT 1 FROM public.fornecedor_usuarios WHERE convite_hash = 'hd') THEN
    RAISE EXCEPTION 'link em conta que nunca definiu senha foi apagado pelo gatilho';
  END IF;
  DELETE FROM public.fornecedor_usuarios WHERE convite_hash = 'hd';
  RAISE NOTICE 'ok 9 - convite de uso unico; conta sem senha definida aceita link novo';
END $$;
RESET ROLE;

-- ============================ 2. O que o fornecedor A recebe ===========================
SET ROLE supplier;
SET request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000aa","role":"supplier"}';
DO $$
DECLARE
  v_lista jsonb := public.portal_convites();
  v_um    jsonb;
  v_proibido text;
BEGIN
  IF (SELECT array_agg(x ->> 'numero' ORDER BY x ->> 'numero') FROM jsonb_array_elements(v_lista) x)
     <> ARRAY['RFP-4', 'RFQ-1'] THEN
    RAISE EXCEPTION 'lista errada (rascunho, leilao e outra empresa ficam de fora): %', v_lista;
  END IF;
  IF v_lista -> 1 ->> 'empresa' <> 'Promo Brindes' OR v_lista -> 1 ->> 'fornecedor' <> 'Fornecedor A' THEN
    RAISE EXCEPTION 'empresa/fornecedor errados: %', v_lista;
  END IF;

  v_um := public.portal_convite('00000000-0000-0000-0000-000000000a11');
  IF v_um -> 'evento' ->> 'numero' <> 'RFQ-1' OR v_um -> 'lotes' -> 0 ->> 'nome' <> 'Caneta azul'
     OR v_um -> 'lotes' -> 0 ->> 'especificacoes' <> 'ponta fina'
     OR v_um -> 'perguntas' -> 0 -> 'opcoes' <> '["sim","nao"]'::jsonb
     OR v_um -> 'proposta' <> 'null'::jsonb OR v_um ->> 'status' <> 'viewed' THEN
    RAISE EXCEPTION 'detalhe errado: %', v_um;
  END IF;
  FOREACH v_proibido IN ARRAY ARRAY[
    'preco_referencia', '777.77', 'budget', '888888', 'peso', '66.66', 'segredo', 'metadata',
    'criteri', 'score', '55.55', '999.99', '99999', 'concorrente', 'Fornecedor B', 'b@forn.com', 'token'
  ] LOOP
    IF position(v_proibido IN v_um::text) > 0 OR position(v_proibido IN v_lista::text) > 0 THEN
      RAISE EXCEPTION 'vazou "%": %', v_proibido, v_um;
    END IF;
  END LOOP;

  -- convite do concorrente, rascunho, leilao, outra empresa e inexistente: nada.
  IF public.portal_convite('00000000-0000-0000-0000-000000000b11') IS NOT NULL
     OR public.portal_convite('00000000-0000-0000-0000-000000000a12') IS NOT NULL
     OR public.portal_convite('00000000-0000-0000-0000-000000000a13') IS NOT NULL
     OR public.portal_convite('00000000-0000-0000-0000-000000000a15') IS NOT NULL
     OR public.portal_convite(gen_random_uuid()) IS NOT NULL
     OR public.portal_convite(NULL) IS NOT NULL THEN
    RAISE EXCEPTION 'fornecedor A abriu convite que nao e dele ou nao esta no portal';
  END IF;
  -- recusado continua recusado depois de visto.
  IF public.portal_convite('00000000-0000-0000-0000-000000000a14') ->> 'status' <> 'declined' THEN
    RAISE EXCEPTION 'visualizacao sobrescreveu o status';
  END IF;
  RAISE NOTICE 'ok 10 - fornecedor ve so os proprios convites, sem dado interno nem de concorrente';
END $$;
RESET request.jwt.claims;
RESET ROLE;
RESET SESSION AUTHORIZATION;

DO $$
BEGIN
  IF (SELECT count(*) FROM public.sourcing_invitations WHERE viewed_at IS NOT NULL) <> 2
     OR (SELECT status FROM public.sourcing_invitations WHERE id = '00000000-0000-0000-0000-000000000a11') <> 'viewed' THEN
    RAISE EXCEPTION 'visualizacao deveria marcar so os dois convites abertos por A';
  END IF;
  RAISE NOTICE 'ok 11 - visualizacao marcada so no convite aberto';
END $$;

-- Proposta registrada pelo comprador em nome de A: A ve valores, nunca a anotacao.
INSERT INTO public.sourcing_responses (id, event_id, invitation_id, fornecedor_id, total_preco, total_score, observacoes, submitted_at, tenant_id) VALUES
  ('00000000-0000-0000-0000-000000000d02', '00000000-0000-0000-0000-0000000000e1', '00000000-0000-0000-0000-000000000a11', '00000000-0000-0000-0000-0000000000f5', 150, 55.55, 'anotacao-do-comprador', now(), '00000000-0000-0000-0000-0000000000b1');
INSERT INTO public.sourcing_response_items (response_id, lot_id, preco_unitario, preco_total, prazo_dias, metadata, tenant_id) VALUES
  ('00000000-0000-0000-0000-000000000d02', '00000000-0000-0000-0000-0000000000c1', 1.5, 150, 10, '{"x":"segredo-item"}', '00000000-0000-0000-0000-0000000000b1');

SET SESSION AUTHORIZATION authenticator;
SET ROLE supplier;
SET request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000aa","role":"supplier"}';
DO $$
DECLARE
  v_um jsonb := public.portal_convite('00000000-0000-0000-0000-000000000a11');
BEGIN
  IF (v_um -> 'proposta' ->> 'total')::numeric <> 150
     OR (v_um -> 'proposta' -> 'itens' -> 0 ->> 'prazo_dias')::int <> 10
     OR position('anotacao' IN v_um::text) > 0 OR position('segredo' IN v_um::text) > 0
     OR position('999.99' IN v_um::text) > 0 THEN
    RAISE EXCEPTION 'propria proposta errada: %', v_um;
  END IF;
  RAISE NOTICE 'ok 12 - propria proposta sem anotacao interna';
END $$;
RESET ROLE;
RESET SESSION AUTHORIZATION;

-- ============================ 3. Revogado e sessao interna ============================
SET SESSION AUTHORIZATION authenticator;
SET ROLE service_role;
UPDATE public.fornecedor_usuarios SET ativo = false WHERE user_id = '00000000-0000-0000-0000-0000000000aa';
RESET ROLE;
SET ROLE supplier;
DO $$
BEGIN
  IF public.portal_convites() <> '[]'::jsonb
     OR public.portal_convite('00000000-0000-0000-0000-000000000a11') IS NOT NULL THEN
    RAISE EXCEPTION 'vinculo revogado continuou enxergando';
  END IF;
END $$;
RESET request.jwt.claims;
RESET ROLE;
DO $$
DECLARE
  v_papel text;
BEGIN
  FOREACH v_papel IN ARRAY ARRAY['anon', 'authenticated'] LOOP
    EXECUTE format('SET ROLE %I', v_papel);
    BEGIN
      PERFORM public.portal_convites();
      RAISE EXCEPTION '% executou portal_convites', v_papel;
    EXCEPTION WHEN insufficient_privilege THEN NULL;
    END;
    BEGIN
      PERFORM public.portal_convite('00000000-0000-0000-0000-000000000a11');
      RAISE EXCEPTION '% executou portal_convite', v_papel;
    EXCEPTION WHEN insufficient_privilege THEN NULL;
    END;
    RESET ROLE;
  END LOOP;
  RAISE NOTICE 'ok 13 - revogado nao ve nada; anon e authenticated nao executam portal_*';
END $$;
RESET SESSION AUTHORIZATION;
