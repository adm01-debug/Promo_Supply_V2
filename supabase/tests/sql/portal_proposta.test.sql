-- Prova de portal_enviar_proposta e portal_recusar (PR4). Roda depois de portal_leitura.test.sql,
-- executando as RPCs como `supplier`, com as mesmas claims que o PostgREST poe na sessao.
\set ON_ERROR_STOP on

-- Ajuda do teste: a chamada TEM de ser recusada pela funcao, com o trecho esperado na mensagem.
CREATE FUNCTION public.t_recusa(p_sql text, p_trecho text) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  BEGIN
    EXECUTE p_sql;
  EXCEPTION WHEN raise_exception THEN
    IF position(p_trecho IN SQLERRM) = 0 THEN
      RAISE EXCEPTION 'recusou por outro motivo (esperava "%"): % | %', p_trecho, SQLERRM, p_sql;
    END IF;
    RETURN;
  END;
  RAISE EXCEPTION 'deveria ter recusado: %', p_sql;
END $$;
GRANT EXECUTE ON FUNCTION public.t_recusa(text, text) TO supplier;

-- Uma chamada de envio por linha, com o que muda em cada caso.
CREATE FUNCTION public.t_envio(
  p_convite text, p_itens text, p_respostas text DEFAULT '{}', p_obs text DEFAULT NULL, p_termos boolean DEFAULT true
) RETURNS text LANGUAGE sql AS $$
  SELECT format('SELECT public.portal_enviar_proposta(%L, %L::jsonb, %L::jsonb, %L, %L)',
                ('00000000-0000-0000-0000-000000000' || p_convite)::uuid, p_itens, p_respostas, p_obs, p_termos)
$$;
GRANT EXECUTE ON FUNCTION public.t_envio(text, text, text, text, boolean) TO supplier;

INSERT INTO public.fornecedores (id, tenant_id, razao_social, email) VALUES
  ('00000000-0000-0000-0000-0000000000f7', '00000000-0000-0000-0000-0000000000b1', 'Fornecedor C', 'c@forn.com'),
  ('00000000-0000-0000-0000-0000000000f8', '00000000-0000-0000-0000-0000000000b1', 'Fornecedor D', 'd@forn.com');

-- e6: completo | e7: casos de erro | e8: proposta registrada pelo comprador | e9: prazo vencido
-- ea: em avaliacao | eb: sem lote | ec: recusa
INSERT INTO public.sourcing_events (id, numero, type, status, title, closes_at, tenant_id)
SELECT ('00000000-0000-0000-0000-0000000000' || x.id)::uuid, 'P4-' || x.id, 'rfq', x.status::public.sourcing_status,
       x.id, now() + x.prazo, '00000000-0000-0000-0000-0000000000b1'
  FROM (VALUES
    ('e6', 'published', interval '3 days'), ('e7', 'in_progress', interval '3 days'),
    ('e8', 'published', interval '3 days'), ('e9', 'published', interval '-1 minute'),
    ('ea', 'evaluation', interval '3 days'), ('eb', 'published', interval '3 days'),
    ('ec', 'published', interval '3 days')
  ) AS x(id, status, prazo);
INSERT INTO public.sourcing_event_lots (id, event_id, nome, quantidade, tenant_id)
SELECT ('00000000-0000-0000-0000-00000000' || x.lote)::uuid, ('00000000-0000-0000-0000-0000000000' || x.evento)::uuid,
       x.lote, x.qtd, '00000000-0000-0000-0000-0000000000b1'
  FROM (VALUES
    ('c061', 'e6', 100), ('c062', 'e6', 3), ('c071', 'e7', 10), ('c072', 'e7', 5),
    ('c081', 'e8', 1), ('c091', 'e9', 1), ('c0a1', 'ea', 1), ('c0c1', 'ec', 1)
  ) AS x(lote, evento, qtd);
INSERT INTO public.sourcing_event_questions (id, event_id, ordem, type, pergunta, obrigatoria, opcoes, tenant_id)
SELECT ('00000000-0000-0000-0000-00000000' || x.id)::uuid, ('00000000-0000-0000-0000-0000000000' || x.evento)::uuid,
       x.ordem, x.tipo::public.question_type, x.tipo, x.obrig, x.opcoes::jsonb, '00000000-0000-0000-0000-0000000000b1'
  FROM (VALUES
    ('d061', 'e6', 1, 'text', true, NULL), ('d062', 'e6', 2, 'number', true, NULL),
    ('d063', 'e6', 3, 'date', false, NULL), ('d064', 'e6', 4, 'single_choice', true, '["sim","nao"]'),
    ('d065', 'e6', 5, 'multi_choice', false, '["a","b","c"]'), ('d066', 'e6', 6, 'file', true, NULL),
    ('d071', 'e7', 1, 'text', true, NULL), ('d072', 'e7', 2, 'number', false, NULL),
    ('d073', 'e7', 3, 'date', false, NULL), ('d074', 'e7', 4, 'single_choice', false, '["sim","nao"]'),
    ('d075', 'e7', 5, 'multi_choice', false, '["a","b"]'), ('d076', 'e7', 6, 'file', false, NULL)
  ) AS x(id, evento, ordem, tipo, obrig, opcoes);
INSERT INTO public.sourcing_invitations (id, event_id, fornecedor_id, email_contato, token, tenant_id)
SELECT ('00000000-0000-0000-0000-000000000' || x.id)::uuid, ('00000000-0000-0000-0000-0000000000' || x.evento)::uuid,
       ('00000000-0000-0000-0000-0000000000' || x.forn)::uuid, x.forn || '@forn.com', 'p4-' || x.id,
       '00000000-0000-0000-0000-0000000000b1'
  FROM (VALUES
    ('c06', 'e6', 'f7'), ('c07', 'e7', 'f7'), ('c08', 'e8', 'f7'), ('c09', 'e9', 'f7'),
    ('c0a', 'ea', 'f7'), ('c0b', 'eb', 'f7'), ('c0c', 'ec', 'f7'), ('d06', 'e6', 'f8')
  ) AS x(id, evento, forn);
-- proposta que o comprador registrou a mao para C em e8.
INSERT INTO public.sourcing_responses (event_id, invitation_id, fornecedor_id, total_preco, tenant_id) VALUES
  ('00000000-0000-0000-0000-0000000000e8', '00000000-0000-0000-0000-000000000c08',
   '00000000-0000-0000-0000-0000000000f7', 10, '00000000-0000-0000-0000-0000000000b1');

SET SESSION AUTHORIZATION authenticator;
SET ROLE service_role;
INSERT INTO public.fornecedor_usuarios (tenant_id, fornecedor_id, email, convite_hash, convite_expira_em) VALUES
  ('00000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-0000000000f7', 'c@forn.com', 'p4c', now() + interval '7 days'),
  ('00000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-0000000000f8', 'd@forn.com', 'p4d', now() + interval '7 days');
RESET ROLE;
RESET SESSION AUTHORIZATION;
SET SESSION AUTHORIZATION supabase_auth_admin;
SET search_path = auth;
INSERT INTO auth.users (id, aud, email) VALUES
  ('00000000-0000-0000-0000-0000000000cc', 'authenticated', 'c@forn.com'),
  ('00000000-0000-0000-0000-0000000000dd', 'authenticated', 'd@forn.com');
RESET SESSION AUTHORIZATION;
RESET search_path;

-- ============================ 1. Outro fornecedor ======================================
SET SESSION AUTHORIZATION authenticator;
SET ROLE supplier;
SET request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000dd","role":"supplier"}';
SELECT public.t_recusa(public.t_envio('c06', '[{"lot_id":"00000000-0000-0000-0000-00000000c061","preco_unitario":1,"prazo_dias":1},{"lot_id":"00000000-0000-0000-0000-00000000c062","preco_unitario":1,"prazo_dias":1}]'), 'Convite não encontrado');
SELECT public.t_recusa($$SELECT public.portal_recusar('00000000-0000-0000-0000-000000000c06', 'x')$$, 'Convite não encontrado');
SELECT public.t_recusa($$SELECT public.portal_recusar(NULL, NULL)$$, 'Convite não encontrado');

-- ============================ 2. Envio completo, repeticao e segundo envio =============
SET request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000cc","role":"supplier"}';
DO $$
DECLARE
  v_sql text := public.t_envio('c06',
    '[{"lot_id":"00000000-0000-0000-0000-00000000c061","preco_unitario":2.5,"prazo_dias":10,"validade_dias":30,"preco_total":1},
      {"lot_id":"00000000-0000-0000-0000-00000000c062","preco_unitario":0.105,"prazo_dias":0,"validade_dias":null}]',
    '{"00000000-0000-0000-0000-00000000d061":"  Entregamos em caixa  ",
      "00000000-0000-0000-0000-00000000d062":12.5,
      "00000000-0000-0000-0000-00000000d063":"",
      "00000000-0000-0000-0000-00000000d064":"sim",
      "00000000-0000-0000-0000-00000000d065":["c","a"]}',
    '  Frete incluso  ');
  v_r jsonb;
BEGIN
  EXECUTE v_sql INTO v_r;
  IF (v_r ->> 'total')::numeric <> 250.33 OR (v_r ->> 'repetida')::boolean THEN
    RAISE EXCEPTION 'envio errado: %', v_r;
  END IF;
  EXECUTE v_sql INTO v_r;
  IF (v_r ->> 'total')::numeric <> 250.33 OR NOT (v_r ->> 'repetida')::boolean THEN
    RAISE EXCEPTION 'repetir o mesmo envio deveria devolver a proposta gravada: %', v_r;
  END IF;
  PERFORM public.t_recusa(replace(v_sql, '2.5', '2.4'), 'Já existe uma proposta');
  PERFORM public.t_recusa(replace(v_sql, 'Frete incluso', 'Sem frete'), 'Já existe uma proposta');
  PERFORM public.t_recusa(replace(v_sql, '"sim"', '"nao"'), 'Já existe uma proposta');
  PERFORM public.t_recusa($q$SELECT public.portal_recusar('00000000-0000-0000-0000-000000000c06', 'x')$q$, 'Já existe uma proposta');

  v_r := public.portal_convite('00000000-0000-0000-0000-000000000c06');
  IF v_r ->> 'status' <> 'submitted' OR (v_r -> 'proposta' ->> 'total')::numeric <> 250.33
     OR jsonb_array_length(v_r -> 'proposta' -> 'itens') <> 2 THEN
    RAISE EXCEPTION 'o fornecedor nao ve a proposta enviada: %', v_r;
  END IF;
  RAISE NOTICE 'ok 14 - envio grava uma vez; repeticao e identica; segundo envio e recusado';
END $$;

-- ============================ 3. Validacoes ============================================
DO $$
DECLARE
  v_itens text := '[{"lot_id":"00000000-0000-0000-0000-00000000c071","preco_unitario":1,"prazo_dias":5},{"lot_id":"00000000-0000-0000-0000-00000000c072","preco_unitario":2,"prazo_dias":5}]';
  v_resp  text := '{"00000000-0000-0000-0000-00000000d071":"ok"}';
  v_caso  record;
BEGIN
  FOR v_caso IN SELECT * FROM (VALUES
    ('[{"lot_id":"00000000-0000-0000-0000-00000000c071","preco_unitario":1,"prazo_dias":5}]', 'um preço para cada item'),
    (replace(v_itens, 'c072', 'c071'), 'um preço para cada item'),
    (replace(v_itens, 'c072', 'c061'), 'um preço para cada item'),
    (replace(v_itens, '"preco_unitario":2', '"preco_unitario":-1'), 'Preço inválido'),
    (replace(v_itens, '"preco_unitario":2', '"preco_unitario":"2"'), 'Preço inválido'),
    (replace(v_itens, '"preco_unitario":2', '"preco_unitario":1e12'), 'Preço inválido'),
    ('[{"lot_id":"00000000-0000-0000-0000-00000000c071","preco_unitario":0,"prazo_dias":5},{"lot_id":"00000000-0000-0000-0000-00000000c072","preco_unitario":0,"prazo_dias":5}]', 'maior que zero'),
    (replace(v_itens, ',"prazo_dias":5}]', '}]'), 'prazo de cada item'),
    (replace(v_itens, '"prazo_dias":5}]', '"prazo_dias":1.5}]'), 'prazo de cada item'),
    (replace(v_itens, '"prazo_dias":5}]', '"prazo_dias":-1}]'), 'prazo de cada item'),
    (replace(v_itens, '"prazo_dias":5}]', '"prazo_dias":5,"validade_dias":-1}]'), 'prazo de cada item'),
    ('{}', 'preço de cada item'),
    ('[1,2]', 'Preço inválido')
  ) AS c(itens, erro) LOOP
    PERFORM public.t_recusa(public.t_envio('c07', v_caso.itens, v_resp), v_caso.erro);
  END LOOP;

  FOR v_caso IN SELECT * FROM (VALUES
    ('{}', 'obrigatória: text'),
    ('{"00000000-0000-0000-0000-00000000d071":"   "}', 'obrigatória: text'),
    ('{"00000000-0000-0000-0000-00000000d071":"\n\t \r\n"}', 'obrigatória: text'),
    ('[]', 'formato inválido'),
    ('{"00000000-0000-0000-0000-00000000d071":5}', 'inválida na pergunta: text'),
    ('{"00000000-0000-0000-0000-00000000d071":"ok","00000000-0000-0000-0000-00000000d072":"12"}', 'inválida na pergunta: number'),
    ('{"00000000-0000-0000-0000-00000000d071":"ok","00000000-0000-0000-0000-00000000d073":"2027-02-30"}', 'inválida na pergunta: date'),
    ('{"00000000-0000-0000-0000-00000000d071":"ok","00000000-0000-0000-0000-00000000d073":"amanha"}', 'inválida na pergunta: date'),
    ('{"00000000-0000-0000-0000-00000000d071":"ok","00000000-0000-0000-0000-00000000d074":"talvez"}', 'inválida na pergunta: single_choice'),
    ('{"00000000-0000-0000-0000-00000000d071":"ok","00000000-0000-0000-0000-00000000d074":["sim"]}', 'inválida na pergunta: single_choice'),
    ('{"00000000-0000-0000-0000-00000000d071":"ok","00000000-0000-0000-0000-00000000d075":["a","a"]}', 'inválida na pergunta: multi_choice'),
    ('{"00000000-0000-0000-0000-00000000d071":"ok","00000000-0000-0000-0000-00000000d075":["z"]}', 'inválida na pergunta: multi_choice'),
    ('{"00000000-0000-0000-0000-00000000d071":"ok","00000000-0000-0000-0000-00000000d075":"a"}', 'inválida na pergunta: multi_choice'),
    ('{"00000000-0000-0000-0000-00000000d071":"ok","00000000-0000-0000-0000-00000000d076":"arquivo.pdf"}', 'não faz parte'),
    ('{"00000000-0000-0000-0000-00000000d071":"ok","00000000-0000-0000-0000-00000000d061":"de outro processo"}', 'não faz parte')
  ) AS c(respostas, erro) LOOP
    PERFORM public.t_recusa(public.t_envio('c07', v_itens, v_caso.respostas), v_caso.erro);
  END LOOP;

  PERFORM public.t_recusa(public.t_envio('c07', v_itens, v_resp, NULL, false), 'Confirme que os valores');
  PERFORM public.t_recusa(public.t_envio('c07', v_itens, v_resp, repeat('x', 4001)), '4000 caracteres');
  PERFORM public.t_recusa(public.t_envio('c08', '[{"lot_id":"00000000-0000-0000-0000-00000000c081","preco_unitario":1,"prazo_dias":1}]'), 'Já existe uma proposta');
  PERFORM public.t_recusa(public.t_envio('c09', '[{"lot_id":"00000000-0000-0000-0000-00000000c091","preco_unitario":1,"prazo_dias":1}]'), 'encerrou');
  PERFORM public.t_recusa(public.t_envio('c0a', '[{"lot_id":"00000000-0000-0000-0000-00000000c0a1","preco_unitario":1,"prazo_dias":1}]'), 'encerrou');
  PERFORM public.t_recusa($q$SELECT public.portal_recusar('00000000-0000-0000-0000-000000000c09', NULL)$q$, 'não está mais recebendo');
  PERFORM public.t_recusa($q$SELECT public.portal_recusar('00000000-0000-0000-0000-000000000c08', NULL)$q$, 'Já existe uma proposta');
  -- sem lote = lote unico: um so item, o valor total.
  PERFORM public.t_recusa(public.t_envio('c0b', '[{"preco_unitario":1},{"preco_unitario":2}]'), 'valor total');
  PERFORM public.t_recusa(public.t_envio('c0b', '[]'), 'valor total');
  PERFORM public.t_recusa(public.t_envio('c0b', '[{"preco_unitario":0}]'), 'maior que zero');
  EXECUTE public.t_envio('c0b', '[{"preco_unitario":1234.56}]');
  EXECUTE public.t_envio('c0b', '[{"preco_unitario":1234.56}]');
  RAISE NOTICE 'ok 15 - lote, preco, prazo, questionario, termos, prazo encerrado e envio unico';
END $$;

-- ============================ 4. Recusa =================================================
DO $$
BEGIN
  PERFORM public.t_recusa(
    format($q$SELECT public.portal_recusar('00000000-0000-0000-0000-000000000c0c', %L)$q$, repeat('x', 1001)),
    '1000 caracteres');
  IF public.portal_recusar('00000000-0000-0000-0000-000000000c0c', '  Sem estoque  ') ->> 'status' <> 'declined' THEN
    RAISE EXCEPTION 'recusa falhou';
  END IF;
  PERFORM public.portal_recusar('00000000-0000-0000-0000-000000000c0c', 'outro motivo');
  PERFORM public.t_recusa(public.t_envio('c0c', '[{"lot_id":"00000000-0000-0000-0000-00000000c0c1","preco_unitario":1,"prazo_dias":1}]'), 'recusado ou expirou');
  RAISE NOTICE 'ok 16 - recusa uma vez; depois dela nao ha proposta';
END $$;
RESET request.jwt.claims;
RESET ROLE;
RESET SESSION AUTHORIZATION;

-- ============================ 5. O que ficou gravado ====================================
DO $$
DECLARE
  v_r record;
BEGIN
  SELECT * INTO v_r FROM public.sourcing_responses
   WHERE event_id = '00000000-0000-0000-0000-0000000000e6' AND fornecedor_id = '00000000-0000-0000-0000-0000000000f7';
  IF v_r.total_preco <> 250.33 OR NOT v_r.termos_aceitos OR v_r.submitted_at IS NULL
     OR v_r.observacoes <> 'Frete incluso' OR v_r.total_score IS NOT NULL
     OR v_r.tenant_id <> '00000000-0000-0000-0000-0000000000b1'
     OR v_r.invitation_id <> '00000000-0000-0000-0000-000000000c06'
     OR v_r.respostas <> '{"00000000-0000-0000-0000-00000000d061":"  Entregamos em caixa  ",
                           "00000000-0000-0000-0000-00000000d062":12.5,
                           "00000000-0000-0000-0000-00000000d064":"sim",
                           "00000000-0000-0000-0000-00000000d065":["c","a"]}'::jsonb THEN
    RAISE EXCEPTION 'proposta gravada errada: %', to_jsonb(v_r);
  END IF;
  IF (SELECT array_agg(preco_unitario || '|' || preco_total || '|' || prazo_dias || '|' || coalesce(validade_dias::text, '-') ORDER BY lot_id)
        FROM public.sourcing_response_items WHERE response_id = v_r.id)
     <> ARRAY['2.50|250.00|10|30', '0.11|0.33|0|-'] THEN
    RAISE EXCEPTION 'itens gravados errados';
  END IF;
  IF (SELECT count(*) FROM public.sourcing_responses WHERE fornecedor_id = '00000000-0000-0000-0000-0000000000f7') <> 3
     OR (SELECT total_preco FROM public.sourcing_responses WHERE event_id = '00000000-0000-0000-0000-0000000000eb') <> 1234.56
     OR EXISTS (SELECT 1 FROM public.sourcing_responses WHERE event_id IN (
          '00000000-0000-0000-0000-0000000000e7', '00000000-0000-0000-0000-0000000000e9',
          '00000000-0000-0000-0000-0000000000ea', '00000000-0000-0000-0000-0000000000ec')) THEN
    RAISE EXCEPTION 'envio recusado deixou linha, ou faltou proposta';
  END IF;
  IF (SELECT status FROM public.sourcing_invitations WHERE id = '00000000-0000-0000-0000-000000000c06') <> 'submitted'
     OR (SELECT status FROM public.sourcing_invitations WHERE id = '00000000-0000-0000-0000-000000000c07') <> 'pending'
     OR NOT EXISTS (SELECT 1 FROM public.sourcing_invitations
                     WHERE id = '00000000-0000-0000-0000-000000000c0c' AND status = 'declined'
                       AND declined_at IS NOT NULL AND declined_reason = 'Sem estoque') THEN
    RAISE EXCEPTION 'status dos convites errado';
  END IF;
  RAISE NOTICE 'ok 17 - total calculado no banco, itens e convite gravados';
END $$;

-- ============================ 6. O comprador reabre o convite recusado =================
-- Sem DDL: a tela faz este UPDATE direto, sob as politicas de producao de sourcing_invitations.
CREATE POLICY sourcing_invitations_select_grupo ON public.sourcing_invitations
  FOR SELECT TO authenticated USING (public.tenant_in_my_group(tenant_id));
CREATE POLICY tenant_isolation_sourcing_invitations ON public.sourcing_invitations
  AS RESTRICTIVE FOR ALL TO authenticated
  USING (public.tenant_in_my_group(tenant_id)) WITH CHECK (public.tenant_in_my_group(tenant_id));
CREATE POLICY sourcing_invitations_escrita_ordem ON public.sourcing_invitations
  FOR ALL TO authenticated
  USING (public.tenant_in_my_group(tenant_id) AND (
    public.has_role((SELECT auth.uid()), 'admin') OR public.has_role((SELECT auth.uid()), 'coordinator')
    OR public.has_role((SELECT auth.uid()), 'buyer') OR public.has_role((SELECT auth.uid()), 'finance')))
  WITH CHECK (public.tenant_in_my_group(tenant_id) AND (
    public.has_role((SELECT auth.uid()), 'admin') OR public.has_role((SELECT auth.uid()), 'coordinator')
    OR public.has_role((SELECT auth.uid()), 'buyer') OR public.has_role((SELECT auth.uid()), 'finance')));
SET SESSION AUTHORIZATION supabase_auth_admin;
SET search_path = auth;
INSERT INTO auth.users (id, aud, email) VALUES
  ('00000000-0000-0000-0000-0000000000ee', 'authenticated', 'comprador@promo.com'),
  ('00000000-0000-0000-0000-0000000000ef', 'authenticated', 'leitura@promo.com');
RESET SESSION AUTHORIZATION;
RESET search_path;
UPDATE public.profiles SET current_organization_id = '00000000-0000-0000-0000-0000000000a1'
 WHERE user_id IN ('00000000-0000-0000-0000-0000000000ee', '00000000-0000-0000-0000-0000000000ef');
INSERT INTO public.user_roles (user_id, role) VALUES ('00000000-0000-0000-0000-0000000000ee', 'buyer');

CREATE FUNCTION public.t_reabrir() RETURNS int LANGUAGE plpgsql AS $$
DECLARE
  v_linhas int;
BEGIN
  UPDATE public.sourcing_invitations
     SET status = 'viewed', declined_at = NULL, declined_reason = NULL
   WHERE id = '00000000-0000-0000-0000-000000000c0c'
     AND event_id = '00000000-0000-0000-0000-0000000000ec' AND status = 'declined';
  GET DIAGNOSTICS v_linhas = ROW_COUNT;
  RETURN v_linhas;
END $$;
GRANT EXECUTE ON FUNCTION public.t_reabrir() TO authenticated;

SET SESSION AUTHORIZATION authenticator;
SET ROLE authenticated;
SET request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000ef","role":"authenticated"}';
DO $$
BEGIN
  IF public.t_reabrir() <> 0 THEN RAISE EXCEPTION 'viewer reabriu o convite'; END IF;
END $$;
SET request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000ee","role":"authenticated"}';
DO $$
BEGIN
  IF public.t_reabrir() <> 1 THEN RAISE EXCEPTION 'comprador nao reabriu o convite'; END IF;
END $$;
SET ROLE supplier;
SET request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000cc","role":"supplier"}';
DO $$
DECLARE
  v_r jsonb;
BEGIN
  EXECUTE public.t_envio('c0c', '[{"lot_id":"00000000-0000-0000-0000-00000000c0c1","preco_unitario":7,"prazo_dias":1}]') INTO v_r;
  IF (v_r ->> 'total')::numeric <> 7 OR public.portal_convite('00000000-0000-0000-0000-000000000c0c') ->> 'status' <> 'submitted' THEN
    RAISE EXCEPTION 'envio depois de reaberto falhou: %', v_r;
  END IF;
  RAISE NOTICE 'ok 18 - viewer nao reabre; comprador reabre e o fornecedor envia a proposta';
END $$;
RESET request.jwt.claims;
RESET ROLE;
RESET SESSION AUTHORIZATION;
DROP FUNCTION public.t_reabrir();

-- ============================ 7. Revogado e sessao interna =============================
SET SESSION AUTHORIZATION authenticator;
SET ROLE service_role;
UPDATE public.fornecedor_usuarios SET ativo = false WHERE user_id = '00000000-0000-0000-0000-0000000000cc';
RESET ROLE;
SET ROLE supplier;
SET request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000cc","role":"supplier"}';
SELECT public.t_recusa(public.t_envio('c07', '[]'), 'Convite não encontrado');
SELECT public.t_recusa($$SELECT public.portal_recusar('00000000-0000-0000-0000-000000000c07', NULL)$$, 'Convite não encontrado');
RESET request.jwt.claims;
RESET ROLE;
DO $$
DECLARE
  v_papel text;
  v_sql   text;
BEGIN
  FOREACH v_papel IN ARRAY ARRAY['anon', 'authenticated'] LOOP
    FOREACH v_sql IN ARRAY ARRAY[
      $q$SELECT public.portal_enviar_proposta('00000000-0000-0000-0000-000000000c07', '[]', '{}', NULL, true)$q$,
      $q$SELECT public.portal_recusar('00000000-0000-0000-0000-000000000c07', NULL)$q$
    ] LOOP
      EXECUTE format('SET ROLE %I', v_papel);
      BEGIN
        EXECUTE v_sql;
        RAISE EXCEPTION '% executou: %', v_papel, v_sql;
      EXCEPTION WHEN insufficient_privilege THEN NULL;
      END;
      RESET ROLE;
    END LOOP;
  END LOOP;
  RAISE NOTICE 'ok 19 - revogado nao envia; anon e authenticated nao executam';
END $$;
RESET SESSION AUTHORIZATION;
DROP FUNCTION public.t_recusa(text, text);
DROP FUNCTION public.t_envio(text, text, text, text, boolean);
