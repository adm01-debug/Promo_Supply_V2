-- E354: o saldo do fabricado so sai com a mercadoria aprovada, tambem ao encerrar a
-- ocorrencia. Roda pelo triagem_ok.sh, com a 20270111170000 aplicada; desfaz tudo.
BEGIN;
DO $$
DECLARE
  v_forn uuid := gen_random_uuid(); v_ten uuid := gen_random_uuid(); v_uid uuid := gen_random_uuid(); v_ped uuid; v_r jsonb; v_oc uuid;
  c record; v_st text; v_selo timestamptz;
BEGIN
  INSERT INTO public.fornecedores (id) VALUES (v_forn);
  INSERT INTO public.user_roles (user_id, role) VALUES (v_uid, 'admin');
  PERFORM set_config('request.jwt.claim.sub', v_uid::text, true);
  FOR c IN SELECT * FROM (VALUES
    -- caso, itens, aprovada, recebida, reprovada, liberacao, retido por
    ('peca reprovada',        1, 90, 100, 10, 'total',   'peca_reprovada'),
    ('faltou peca',           1, 90,  90,  0, 'total',   'quantidade_menor'),
    ('triagem parcial',       1, 50, 100,  0, 'parcial', 'triagem_parcial'),
    ('ordem com dois itens',  2, 200, 200, 0, 'total',   'conferir_quantidade'),
    ('tudo aprovado',         1, 100, 100, 0, 'total',   NULL)
  ) t(caso, itens, aprovada, recebida, reprovada, liberacao, retido) LOOP
    -- Como na API: quem avisa e o servidor, e quem encerra e um usuario logado. A guarda dos
    -- pagamentos olha o papel da sessao.
    PERFORM set_config('request.jwt.claims', '{"role":"service_role"}', true);
    v_ped := gen_random_uuid();
    INSERT INTO public.pedidos (id, numero, fornecedor_id, status, tenant_id, valor_total)
      VALUES (v_ped, 'OC-' || left(v_ped::text, 8), v_forn, 'entregue', v_ten, 1000);
    INSERT INTO public.pedido_itens (pedido_id, quantidade, tenant_id) SELECT v_ped, 100, v_ten FROM generate_series(1, c.itens);
    -- Ja pedida ao Financeiro, como em producao: a guarda recusa qualquer mudanca de usuario.
    INSERT INTO public.pagamentos (numero, pedido_id, fornecedor_id, valor, status, tenant_id, gatilho, parcela, percentual, idempotency_key)
      VALUES ('PG-' || left(v_ped::text, 8), v_ped, v_forn, 500, 'pendente', v_ten, 'triagem_aprovada', 2, 50, v_ped::text);
    v_r := public.registrar_ocorrencia_aberta(gen_random_uuid(), 'estoki', now(),
      jsonb_build_object('supply_pedido_compra_id', v_ped::text), jsonb_build_object('ocorrencia_id', c.caso, 'motivo', 'avaria'));
    v_oc := (v_r ->> 'ocorrencia_id')::uuid;
    PERFORM public.registrar_triagem_ok(gen_random_uuid(), 'estoki', now(), jsonb_build_object('supply_pedido_compra_id', v_ped::text),
      jsonb_build_object('resultado', 'aprovado', 'liberacao', c.liberacao, 'quantidade_aprovada', c.aprovada,
                         'quantidade_recebida', c.recebida, 'quantidade_reprovada', c.reprovada));
    PERFORM set_config('request.jwt.claims', '{"role":"authenticated"}', true);
    v_r := public.fechar_ocorrencia_fornecedor(v_oc, 'encerrada');
    IF current_setting('request.jwt.claim.role', true) = 'service_role' THEN RAISE EXCEPTION 'o papel do sistema vazou para a sessao'; END IF;
    -- O usuario continua sem poder aprovar parcela por conta propria.
    BEGIN
      UPDATE public.pagamentos SET status = 'agendado' WHERE pedido_id = v_ped;
      RAISE EXCEPTION 'usuario mexeu na parcela';
    EXCEPTION WHEN insufficient_privilege THEN NULL; END;
    PERFORM set_config('request.jwt.claims', '{"role":"service_role"}', true);
    SELECT status, parcela_retida_em INTO v_st, v_selo FROM public.pagamentos WHERE pedido_id = v_ped;
    IF v_r ->> 'saldo_retido_por' IS DISTINCT FROM c.retido
       OR v_st <> (CASE WHEN c.retido IS NULL THEN 'aprovado' ELSE 'pendente' END)
       OR (v_selo IS NULL) <> (c.retido IS NULL) THEN
      RAISE EXCEPTION '%: saldo % (selo %), resposta %', c.caso, v_st, v_selo, v_r;
    END IF;
    -- A reposicao chega e e aprovada: a triagem nova libera.
    IF c.caso = 'peca reprovada' THEN
      PERFORM public.registrar_triagem_ok(gen_random_uuid(), 'estoki', now(), jsonb_build_object('supply_pedido_compra_id', v_ped::text),
        '{"resultado":"aprovado","liberacao":"total","quantidade_aprovada":100,"quantidade_recebida":100,"quantidade_reprovada":0}');
      SELECT status INTO v_st FROM public.pagamentos WHERE pedido_id = v_ped;
      IF v_st <> 'aprovado' THEN RAISE EXCEPTION 'reposicao aprovada nao liberou o saldo (%)', v_st; END IF;
    END IF;
  END LOOP;
  RAISE NOTICE 'saldo_com_mercadoria_aprovada: todas as assercoes passaram';
END;
$$;
ROLLBACK;
