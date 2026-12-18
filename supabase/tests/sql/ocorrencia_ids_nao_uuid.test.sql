-- Prova de 20261215160000_ocorrencia_ids_nao_uuid_recusa_sem_500.sql ([28]).
-- Postgres DESCARTAVEL (harness triagem_ok.sh). Tudo numa transacao fechada com ROLLBACK.
--
-- Defeito: id que nao e uuid estourava 22P02 dentro do cast, ANTES das recusas de negocio.
-- A edge do receptor so converte em 422 (para de reenviar) o que comeca com a recusa; 22P02 virava
-- 500 e retentativa eterna. Depois da correcao, id invalido cai em `pedido_desconhecido` (P0002).

BEGIN;

DO $$
DECLARE
  v_forn  uuid := gen_random_uuid();
  v_ten   uuid := gen_random_uuid();
  v_item  text := gen_random_uuid()::text;
  v_sol   uuid := gen_random_uuid();
  v_ped   uuid := gen_random_uuid();
  v_erro  text;
  v_r     jsonb;
BEGIN
  INSERT INTO public.fornecedores (id) VALUES (v_forn);
  INSERT INTO public.solicitacoes (id, champions_pedido_id, champions_item_id, tenant_id)
    VALUES (v_sol, gen_random_uuid(), v_item::uuid, v_ten);
  INSERT INTO public.pedidos (id, numero, fornecedor_id, status, solicitacao_id, tenant_id, valor_total)
    VALUES (v_ped, 'OC-ID1', v_forn, 'em_transito', v_sol, v_ten, 1000);
  INSERT INTO public.pedido_itens (pedido_id, quantidade, tenant_id) VALUES (v_ped, 100, v_ten);

  -- 1) ocorrencia.aberta com id de compra que nao e uuid: recusa de negocio, nunca 22P02.
  BEGIN
    PERFORM public.registrar_ocorrencia_aberta(
      gen_random_uuid(), 'estoki', now(),
      jsonb_build_object('supply_pedido_compra_id', 'PROVA-OC-1', 'champions_item_id', v_item),
      jsonb_build_object('ocorrencia_id', 'OCO-1', 'motivo', 'reprovado', 'quantidade_divergente', 5));
    RAISE EXCEPTION 'ocorrencia.aberta com id nao-uuid deveria ser recusada';
  EXCEPTION WHEN OTHERS THEN
    GET STACKED DIAGNOSTICS v_erro = MESSAGE_TEXT;
    IF v_erro NOT LIKE 'pedido_desconhecido%' THEN
      RAISE EXCEPTION 'ocorrencia.aberta recusou com % (esperado pedido_desconhecido)', v_erro;
    END IF;
  END;

  -- 2) mesmos ids que o Estoki realmente mandou (uuid) seguem funcionando.
  v_r := public.registrar_ocorrencia_aberta(
    gen_random_uuid(), 'estoki', now(),
    jsonb_build_object('supply_pedido_compra_id', v_ped::text, 'champions_item_id', v_item),
    jsonb_build_object('ocorrencia_id', 'OCO-2', 'motivo', 'reprovado', 'quantidade_divergente', 5));
  IF (v_r ->> 'aberta')::boolean IS NOT TRUE OR (v_r ->> 'pedido_id')::uuid <> v_ped THEN
    RAISE EXCEPTION 'ocorrencia.aberta com id uuid deixou de registrar: %', v_r;
  END IF;

  -- 3) triagem.ok com id nao-uuid: mesma recusa de negocio, sem 22P02.
  BEGIN
    PERFORM public.registrar_triagem_ok(
      gen_random_uuid(), 'estoki', now(),
      jsonb_build_object('supply_pedido_compra_id', 'PROVA-OC-2', 'champions_item_id', v_item),
      jsonb_build_object('liberacao', 'parcial', 'quantidade_aprovada', 80, 'quantidade_recebida', 88,
                         'quantidade_reprovada', 8, 'motivo', 'avariado'));
    RAISE EXCEPTION 'triagem.ok com id nao-uuid deveria ser recusada';
  EXCEPTION WHEN OTHERS THEN
    GET STACKED DIAGNOSTICS v_erro = MESSAGE_TEXT;
    IF v_erro NOT LIKE 'pedido_desconhecido%' THEN
      RAISE EXCEPTION 'triagem.ok recusou com % (esperado pedido_desconhecido)', v_erro;
    END IF;
  END;

  -- 4) triagem.ok com id uuid continua funcionando.
  v_r := public.registrar_triagem_ok(
    gen_random_uuid(), 'estoki', now(),
    jsonb_build_object('supply_pedido_compra_id', v_ped::text, 'champions_item_id', v_item),
    jsonb_build_object('liberacao', 'parcial', 'quantidade_aprovada', 80, 'quantidade_recebida', 88,
                       'quantidade_reprovada', 8, 'motivo', 'avariado'));
  IF (v_r ->> 'pedido_id')::uuid <> v_ped THEN
    RAISE EXCEPTION 'triagem.ok com id uuid deixou de registrar: %', v_r;
  END IF;
END $$;

ROLLBACK;