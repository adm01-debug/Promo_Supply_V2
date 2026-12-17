CREATE OR REPLACE FUNCTION public.admin_fila_eventos_saude()
 RETURNS TABLE(destino text, ativo boolean, pendentes bigint, com_erro bigint, mortos bigint, sem_destino bigint, idade_minutos numeric)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog', 'pg_temp'
AS $function$
BEGIN
  IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(), 'admin'::public.app_role) THEN
    RAISE EXCEPTION 'Só admin vê a fila de eventos.' USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
  SELECT f.destino, f.ativo, f.pendentes, f.com_erro, f.mortos, f.sem_destino, f.idade_minutos
    FROM public.evento_fila_saude f
   ORDER BY f.destino;
END;
$function$
