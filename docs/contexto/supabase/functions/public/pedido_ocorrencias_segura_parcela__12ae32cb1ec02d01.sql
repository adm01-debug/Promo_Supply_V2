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
$function$
