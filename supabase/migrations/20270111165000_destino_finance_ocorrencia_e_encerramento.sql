-- ============================================================================
-- O Finance passa a receber `ocorrencia.resolvida` e `compra.encerrada`.
--
-- Os dois avisos dizem quanto se deve ao fornecedor: o desconto combinado e as
-- pecas que nao vieram. So entra com a migration 20261229190300 ja no banco do
-- Finance: antes dela, ele guarda o aviso como erro.
--
-- Serve antes ou depois da 20270111190000, que emite os avisos. Antes: nada e
-- enviado ate ela entrar. Depois: o que ficou guardado como "sem destino" sai
-- agora, uma vez so.
-- ============================================================================
UPDATE public.evento_destinos d
   SET tipos = d.tipos || ARRAY(SELECT t FROM unnest(ARRAY['compra.encerrada', 'ocorrencia.resolvida']::text[]) t WHERE t <> ALL (d.tipos))
 WHERE d.nome = 'finance' AND NOT d.tipos @> ARRAY['compra.encerrada', 'ocorrencia.resolvida']::text[];

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM public.evento_destinos WHERE nome = 'finance' AND NOT tipos @> ARRAY['compra.encerrada', 'ocorrencia.resolvida']::text[]) THEN
    RAISE EXCEPTION 'o destino finance nao assina os dois avisos';
  END IF;
  PERFORM public.eventos_republicar_sem_destino('compra.encerrada', 5000);
  PERFORM public.eventos_republicar_sem_destino('ocorrencia.resolvida', 5000);
END
$$;
