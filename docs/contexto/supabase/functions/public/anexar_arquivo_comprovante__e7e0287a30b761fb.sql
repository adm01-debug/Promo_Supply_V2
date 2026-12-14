CREATE OR REPLACE FUNCTION public.anexar_arquivo_comprovante(p_comprovante_id uuid, p_caminho text, p_mime text, p_bytes bigint, p_sha256 text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_catalog', 'pg_temp'
AS $function$
DECLARE
  v_c public.comprovantes_fornecedor%ROWTYPE;
  v_ped record;
BEGIN
  -- O primeiro arquivo guardado vale; reprocessamento nao o troca.
  UPDATE public.comprovantes_fornecedor c
     SET arquivo_caminho = p_caminho, arquivo_mime = p_mime, arquivo_bytes = p_bytes,
         arquivo_sha256 = p_sha256, arquivo_baixado_em = now(), arquivo_erro = NULL,
         envio_status = CASE WHEN c.envio_status = 'aguardando_arquivo' THEN 'pendente_envio' ELSE c.envio_status END
   WHERE c.id = p_comprovante_id AND c.arquivo_caminho IS NULL
  RETURNING c.* INTO v_c;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('anexado', false);
  END IF;

  -- O comprovante aparece na parcela da OC (tela de pagamento).
  UPDATE public.pagamentos SET comprovante_url = p_caminho
   WHERE id = v_c.pagamento_id AND comprovante_url IS NULL;

  -- A tarefa "Enviar comprovante": um aviso ao comprador da OC, so no 1o anexo.
  SELECT p.numero, p.comprador_id INTO v_ped FROM public.pedidos p WHERE p.id = v_c.pedido_id;
  IF v_ped.comprador_id IS NOT NULL THEN
    INSERT INTO public.notifications (user_id, type, title, message, priority, data, action_url, action_label, tenant_id)
    VALUES (
      v_ped.comprador_id, 'comprovante_pagamento_a_enviar', 'Enviar comprovante ao fornecedor',
      'OC ' || v_ped.numero || ': pagamento da parcela ' || v_c.parcela || '/' || v_c.total_parcelas
        || ' confirmado pelo Financeiro. Envie o comprovante ao fornecedor pelo Zapp (uma vez) e marque como enviado na OC.',
      'high',
      jsonb_build_object('comprovante_id', v_c.id, 'pedido_id', v_c.pedido_id, 'parcela', v_c.parcela),
      '/pedidos', 'Abrir pedidos', v_c.tenant_id
    );
  END IF;

  RETURN jsonb_build_object('anexado', true, 'envio_status', v_c.envio_status);
END;
$function$
