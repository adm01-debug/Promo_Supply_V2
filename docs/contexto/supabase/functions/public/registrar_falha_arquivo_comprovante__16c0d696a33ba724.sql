CREATE OR REPLACE FUNCTION public.registrar_falha_arquivo_comprovante(p_comprovante_id uuid, p_erro text)
 RETURNS void
 LANGUAGE sql
 SET search_path TO 'public', 'pg_catalog', 'pg_temp'
AS $function$
  UPDATE public.comprovantes_fornecedor
     SET arquivo_erro = left(COALESCE(p_erro, 'desconhecido'), 500)
   WHERE id = p_comprovante_id AND arquivo_caminho IS NULL;
$function$
