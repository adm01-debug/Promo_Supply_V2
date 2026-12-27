-- Volta: corpos que estavam em producao em 27/12/2026.

CREATE OR REPLACE FUNCTION public.fechar_ocorrencia_fornecedor(p_ocorrencia_id uuid, p_resolucao text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_oc record;
  v_abertas integer := 0;
  v_liberacao text;
  v_status text;
  v_parcelas integer := 0;
  v_uid uuid := auth.uid();
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'sem_sessao: e preciso estar logado para encerrar uma ocorrencia.'
      USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_oc FROM public.pedido_ocorrencias o WHERE o.id = p_ocorrencia_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'ocorrencia_desconhecida: a ocorrencia % nao existe.', p_ocorrencia_id
      USING ERRCODE = 'P0002';
  END IF;

  IF NOT (
    public.has_role(v_uid, 'admin')
    OR (
      public.tenant_in_my_group(v_oc.tenant_id)
      AND (
        public.has_role(v_uid, 'buyer')
        OR public.has_role(v_uid, 'coordinator')
        OR public.has_role(v_uid, 'finance')
      )
    )
  ) THEN
    RAISE EXCEPTION 'ocorrencia_de_outro_tenant: voce nao pode encerrar ocorrencia do tenant %.', v_oc.tenant_id
      USING ERRCODE = '42501';
  END IF;

  IF v_oc.resolvida_em IS NOT NULL THEN
    RETURN jsonb_build_object(
      'repetido', true, 'ocorrencia_id', v_oc.id, 'pedido_id', v_oc.pedido_id, 'parcelas_liberadas', 0
    );
  END IF;

  UPDATE public.pedido_ocorrencias
     SET resolvida_em = now(),
         resolvida_por = v_uid,
         resolucao = coalesce(nullif(btrim(p_resolucao), ''), 'encerrada pelo comprador')
   WHERE id = v_oc.id;

  SELECT count(*) INTO v_abertas
    FROM public.pedido_ocorrencias o
   WHERE o.pedido_id = v_oc.pedido_id
     AND o.resolvida_em IS NULL;

  SELECT p.triagem_resumo ->> 'liberacao', p.status INTO v_liberacao, v_status
    FROM public.pedidos p
   WHERE p.id = v_oc.pedido_id;

  -- Sem outra ocorrencia aberta, com triagem total E com a OC aprovada (mesma regra da
  -- 20261219120000_triagem_ok_recusa_sem_aprovar_oc), o saldo do fabricado volta a sair.
  -- OC pendente/cancelada mantem o saldo retido.
  IF v_abertas = 0
     AND v_liberacao = 'total'
     AND v_status IN ('aprovado', 'enviado', 'em_transito', 'entregue', 'parcial') THEN
    WITH liberadas AS (
      UPDATE public.pagamentos
         SET status = 'aprovado'
       WHERE pedido_id = v_oc.pedido_id
         AND gatilho = 'triagem_aprovada'
         AND status IN ('pendente', 'atrasado')
       RETURNING 1
    )
    SELECT count(*) INTO v_parcelas FROM liberadas;
  END IF;

  RETURN jsonb_build_object(
    'repetido', false,
    'ocorrencia_id', v_oc.id,
    'pedido_id', v_oc.pedido_id,
    'ocorrencias_abertas', v_abertas,
    'liberacao', v_liberacao,
    'status_pedido', v_status,
    'parcelas_liberadas', v_parcelas
  );
END;
$function$;

CREATE OR REPLACE FUNCTION public.pedido_ocorrencias_segura_parcela()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_pedido_id uuid := coalesce(NEW.pedido_id, OLD.pedido_id);
  v_abertas integer;
  v_liberacao text;
  v_status text;
  v_libera boolean := false;
BEGIN
  SELECT count(*) INTO v_abertas
    FROM public.pedido_ocorrencias o
   WHERE o.pedido_id = v_pedido_id
     AND o.resolvida_em IS NULL;

  SELECT p.triagem_resumo ->> 'liberacao', p.status INTO v_liberacao, v_status
    FROM public.pedidos p
   WHERE p.id = v_pedido_id;

  v_libera := v_liberacao = 'total'
    AND v_status IN ('aprovado', 'enviado', 'em_transito', 'entregue', 'parcial');

  -- A parcela `triagem_aprovada` tem duas origens de retencao:
  --   a) a triagem nao liberou (liberacao parcial, OC ainda pendente): a regra da
  --      20261219120000_triagem_ok_recusa_sem_aprovar_oc manda liberar so com liberacao total
  --      em OC aprovada -> `v_libera`;
  --   b) ocorrencia de fornecedor aberta nesta OC (RN-34) -> `v_abertas = 0`.
  -- Os dois gatilhos (triagem e ocorrencia) usam exatamente o mesmo predicado abaixo, para nao
  -- existir caminho de liberacao enquanto a OC nao aprova OU enquanto ha ocorrencia aberta.
  IF v_abertas > 0 OR NOT v_libera THEN
    -- Retencao = selo com data. O status da parcela fica intocado, entao a matriz de transicao
    -- nunca e consultada e nenhuma parcela ja paga corre risco de estorno.
    UPDATE public.pagamentos
       SET parcela_retida_em = coalesce(parcela_retida_em, now())
     WHERE pedido_id = v_pedido_id
       AND gatilho = 'triagem_aprovada'
       AND parcela_retida_em IS NULL;
    RETURN NULL;
  END IF;

  -- Liberado: o selo sai e o saldo volta a contar. Parcela paga nunca tem selo.
  UPDATE public.pagamentos
     SET parcela_retida_em = NULL
   WHERE pedido_id = v_pedido_id
     AND parcela_retida_em IS NOT NULL;

  RETURN NULL;
END;
$function$;

drop function if exists public.saldo_do_fabricado_atualizar(uuid, boolean);
drop function if exists public.saldo_retido_por(uuid);
