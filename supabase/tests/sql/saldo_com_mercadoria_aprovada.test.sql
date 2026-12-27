-- E354: o saldo do fabricado so sai com a mercadoria aprovada. Roda pelo triagem_ok.sh, com a
-- 20270111170000 e a guarda real dos pagamentos; desfaz tudo.
BEGIN;
CREATE FUNCTION pg_temp.papel(p text) RETURNS void LANGUAGE sql AS
  $$ SELECT set_config('request.jwt.claims', json_build_object('role', p)::text, true) $$;
CREATE FUNCTION pg_temp.triar(p_ped uuid, p_triagem text, p_apr int, p_rec int, p_rep int, p_lib int DEFAULT NULL,
                              p_origem text DEFAULT NULL, p_lote text DEFAULT 'L1') RETURNS jsonb LANGUAGE sql AS $$
  SELECT public.registrar_triagem_ok(gen_random_uuid(), 'estoki', now(), jsonb_build_object('supply_pedido_compra_id', p_ped),
    jsonb_strip_nulls(jsonb_build_object('estoki_triagem_id', p_triagem, 'estoki_lote_id', p_lote, 'triagem_origem_id', p_origem, 'resultado', 'x',
      'liberacao', CASE WHEN p_rep = 0 AND coalesce(p_lib, p_apr) = p_apr THEN 'total' ELSE 'parcial' END,
      'quantidade_aprovada', p_apr, 'quantidade_recebida', p_rec, 'quantidade_reprovada', p_rep, 'quantidade_liberada', p_lib))) $$;
CREATE FUNCTION pg_temp.abrir(p_ped uuid, p_nome text) RETURNS uuid LANGUAGE sql AS $$
  SELECT (public.registrar_ocorrencia_aberta(gen_random_uuid(), 'estoki', now(), jsonb_build_object('supply_pedido_compra_id', p_ped),
    jsonb_build_object('ocorrencia_id', p_nome, 'motivo', 'avaria')) ->> 'ocorrencia_id')::uuid $$;
CREATE FUNCTION pg_temp.ordem(p_itens int DEFAULT 1) RETURNS uuid LANGUAGE plpgsql AS $$
DECLARE v uuid := gen_random_uuid(); f uuid := gen_random_uuid(); t uuid := gen_random_uuid();
BEGIN
  INSERT INTO public.fornecedores (id) VALUES (f);
  INSERT INTO public.pedidos (id, numero, fornecedor_id, status, tenant_id, valor_total) VALUES (v, left(v::text, 8), f, 'entregue', t, 1000);
  INSERT INTO public.pedido_itens (pedido_id, quantidade, tenant_id) SELECT v, 100, t FROM generate_series(1, p_itens);
  -- Ja pedida ao Financeiro, como em producao: a guarda recusa qualquer mudanca de usuario.
  INSERT INTO public.pagamentos (numero, pedido_id, fornecedor_id, valor, status, tenant_id, gatilho, parcela, percentual, idempotency_key)
    VALUES ('PG' || left(v::text, 8), v, f, 500, 'pendente', t, 'triagem_aprovada', 2, 50, v::text);
  RETURN v;
END $$;
CREATE FUNCTION pg_temp.confere(p_caso text, p_ped uuid, p_solto boolean) RETURNS void LANGUAGE plpgsql AS $$
DECLARE v record;
BEGIN
  SELECT status, parcela_retida_em IS NOT NULL selo INTO v FROM public.pagamentos WHERE pedido_id = p_ped;
  IF (v.status = 'aprovado') <> p_solto OR v.selo = p_solto THEN
    RAISE EXCEPTION '%: parcela % selo % (esperava solto=%)', p_caso, v.status, v.selo, p_solto;
  END IF;
END $$;

DO $$
DECLARE v_uid uuid := gen_random_uuid(); v_ped uuid; v_oc uuid; v_oc2 uuid; v_r jsonb; c record;
BEGIN
  INSERT INTO public.user_roles (user_id, role) VALUES (v_uid, 'admin');
  PERFORM set_config('request.jwt.claim.sub', v_uid::text, true);

  -- Encerrar a ocorrencia: so solta com a mercadoria aprovada, e diz por que nao.
  FOR c IN SELECT * FROM (VALUES
    ('peca reprovada',          1,  90, 100, 10, NULL, 'peca_reprovada'),
    ('faltou peca',             1,  90,  90,  0, NULL, 'quantidade_menor'),
    ('aprovada, liberada em parte', 1, 100, 100, 0, 40, NULL),
    ('ordem com dois itens',    2, 200, 200,  0, NULL, 'conferir_quantidade'),
    ('sem triagem',             1,   0,   0,  0, NULL, 'sem_triagem'),
    ('tudo aprovado',           1, 100, 100,  0, NULL, NULL)
  ) t(caso, itens, apr, rec, rep, lib, retido) LOOP
    PERFORM pg_temp.papel('service_role');
    v_ped := pg_temp.ordem(c.itens);
    v_oc := pg_temp.abrir(v_ped, c.caso);
    IF c.apr > 0 THEN PERFORM pg_temp.triar(v_ped, c.caso, c.apr, c.rec, c.rep, c.lib); END IF;
    PERFORM pg_temp.confere(c.caso || ', com ocorrencia aberta', v_ped, false);
    PERFORM pg_temp.papel('authenticated');
    v_r := public.fechar_ocorrencia_fornecedor(v_oc, 'encerrada');
    IF v_r ->> 'saldo_retido_por' IS DISTINCT FROM c.retido THEN RAISE EXCEPTION '%: %', c.caso, v_r; END IF;
    IF current_setting('request.jwt.claim.role', true) = 'service_role' THEN RAISE EXCEPTION 'o papel do servidor ficou na sessao'; END IF;
    PERFORM pg_temp.confere(c.caso, v_ped, c.retido IS NULL);
    -- O usuario continua sem poder aprovar parcela por conta propria.
    BEGIN
      UPDATE public.pagamentos SET status = 'agendado' WHERE pedido_id = v_ped;
      RAISE EXCEPTION 'usuario mexeu na parcela';
    EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  END LOOP;

  -- Os campos de triagem do pedido sao do Estoki, e a conta nao os le.
  PERFORM pg_temp.papel('service_role');
  v_ped := pg_temp.ordem();
  v_oc := pg_temp.abrir(v_ped, 'campo escrito a mao');
  PERFORM pg_temp.papel('authenticated');
  BEGIN
    UPDATE public.pedidos SET triagem_resumo = '{"liberacao":"total","quantidade_aprovada":100,"quantidade_recebida":100}' WHERE id = v_ped;
    RAISE EXCEPTION 'usuario escreveu a triagem';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  UPDATE public.pedidos SET numero = numero || '-x' WHERE id = v_ped;  -- o resto do pedido segue editavel
  PERFORM pg_temp.papel('service_role');
  UPDATE public.pedidos SET triagem_resumo = '{"liberacao":"total","quantidade_aprovada":100,"quantidade_recebida":100}' WHERE id = v_ped;
  PERFORM pg_temp.papel('authenticated');
  v_r := public.fechar_ocorrencia_fornecedor(v_oc, 'encerrada');
  PERFORM pg_temp.confere('sem aviso do Estoki', v_ped, false);

  -- Reposicao: o Estoki manda so as pecas novas. 90 + 6 + 4 fecha a ordem de 100.
  PERFORM pg_temp.papel('service_role');
  v_ped := pg_temp.ordem();
  v_oc := pg_temp.abrir(v_ped, 'reposicao');
  PERFORM pg_temp.triar(v_ped, 'T1', 90, 100, 10);
  PERFORM pg_temp.papel('authenticated');
  PERFORM public.fechar_ocorrencia_fornecedor(v_oc, 'fornecedor vai repor');
  PERFORM pg_temp.papel('service_role');
  v_r := pg_temp.triar(v_ped, 'T2', 6, 10, 4, NULL, 'T1');
  PERFORM pg_temp.triar(v_ped, 'T2', 6, 10, 4, NULL, 'T1');  -- a mesma triagem de novo nao soma duas vezes
  PERFORM pg_temp.confere('reposicao em parte', v_ped, false);
  v_r := pg_temp.triar(v_ped, 'T3', 4, 4, 0, NULL, 'T2');
  PERFORM pg_temp.confere('reposicao completa', v_ped, true);
  IF v_r ->> 'alerta' IS NOT NULL OR (v_r ->> 'parcelas_liberadas')::int <> 1 THEN RAISE EXCEPTION 'reposicao completa: %', v_r; END IF;

  -- Reposicao aprovada com a ocorrencia ainda aberta: quem solta e o encerramento.
  v_ped := pg_temp.ordem();
  v_oc := pg_temp.abrir(v_ped, 'a'); v_oc2 := pg_temp.abrir(v_ped, 'b');
  PERFORM pg_temp.triar(v_ped, 'T1', 90, 100, 10);
  PERFORM pg_temp.triar(v_ped, 'T2', 10, 10, 0, NULL, 'T1');
  PERFORM pg_temp.papel('authenticated');
  PERFORM public.fechar_ocorrencia_fornecedor(v_oc, 'x');
  PERFORM pg_temp.confere('falta encerrar uma', v_ped, false);
  PERFORM public.fechar_ocorrencia_fornecedor(v_oc2, 'x');
  PERFORM pg_temp.confere('encerrou as duas', v_ped, true);

  -- Chegada em partes: dois lotes da mesma ordem somam.
  PERFORM pg_temp.papel('service_role');
  v_ped := pg_temp.ordem();
  PERFORM pg_temp.triar(v_ped, 'T1', 60, 60, 0);
  UPDATE public.pagamentos SET parcela_retida_em = now() WHERE pedido_id = v_ped AND parcela_retida_em IS NULL;
  PERFORM pg_temp.confere('chegou so uma parte', v_ped, false);
  PERFORM pg_temp.triar(v_ped, 'T2', 40, 40, 0, NULL, NULL, 'L2');
  PERFORM pg_temp.confere('chegou o resto', v_ped, true);

  -- Duas triagens novas do mesmo lote: 60 + 60 num lote de 100 e peca contada duas vezes.
  v_ped := pg_temp.ordem();
  PERFORM pg_temp.triar(v_ped, 'T1', 60, 100, 0);
  v_r := pg_temp.triar(v_ped, 'T2', 60, 100, 0);
  PERFORM pg_temp.confere('triagem repetida', v_ped, false);
  IF public.saldo_retido_por(v_ped) <> 'triagem_repetida' OR v_r ->> 'alerta' IS NULL THEN RAISE EXCEPTION 'triagem repetida sem aviso: %', v_r; END IF;
  RAISE NOTICE 'saldo_com_mercadoria_aprovada: todas as assercoes passaram';
END;
$$;
ROLLBACK;
