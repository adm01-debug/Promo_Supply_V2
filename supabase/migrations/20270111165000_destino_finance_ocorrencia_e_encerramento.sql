-- ============================================================================
-- O Finance passa a receber `ocorrencia.resolvida`.
--
-- O aviso diz quanto se deve ao fornecedor quando a ocorrencia e' resolvida: o
-- desconto combinado e as pecas que nao vieram. So entra com a migration
-- 20261229190300 ja no banco do Finance: antes dela, ele guarda o aviso como erro.
--
-- `compra.encerrada` saiu: nao e' contrato em sistema nenhum (Sentinela). Quem
-- encerra a compra e' a resolucao da ocorrencia, e e' ela que o Finance escuta.
--
-- Serve antes ou depois da 20270111190000, que emite os avisos. Antes: nada e
-- enviado ate ela entrar. Depois: o que ficou guardado como "sem destino" sai
-- agora, uma vez so.
-- ============================================================================
UPDATE public.evento_destinos d
   SET tipos = d.tipos || ARRAY(SELECT t FROM unnest(ARRAY['ocorrencia.resolvida']::text[]) t WHERE t <> ALL (d.tipos))
 WHERE d.nome = 'finance' AND NOT d.tipos @> ARRAY['ocorrencia.resolvida']::text[];

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM public.evento_destinos WHERE nome = 'finance' AND NOT tipos @> ARRAY['ocorrencia.resolvida']::text[]) THEN
    RAISE EXCEPTION 'o destino finance nao assina o aviso de ocorrencia resolvida';
  END IF;
  PERFORM public.eventos_republicar_sem_destino('ocorrencia.resolvida', 5000);
END
$$;
