CREATE OR REPLACE FUNCTION public.admin_fila_eventos_travadas(p_limite integer DEFAULT 50)
 RETURNS TABLE(evento_id uuid, tipo text, origem text, destino text, status text, tentativas integer, proxima_tentativa_em timestamp with time zone, ultimo_erro text, ocorrido_em timestamp with time zone)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog', 'pg_temp'
AS $function$
DECLARE
  v_limite integer := least(greatest(coalesce(p_limite, 50), 1), 200);
BEGIN
  IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(), 'admin'::public.app_role) THEN
    RAISE EXCEPTION 'Só admin vê a fila de eventos.' USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
  SELECT e.evento_id, o.tipo, o.origem, e.destino, e.status, e.tentativas,
         e.proxima_tentativa_em, e.ultimo_erro, o.ocorrido_em
    FROM public.outbox_entregas e
    JOIN public.outbox o ON o.evento_id = e.evento_id
   WHERE e.status IN ('erro', 'morto')
      OR (e.status IN ('pendente', 'enviando') AND e.proxima_tentativa_em < now() - interval '15 minutes')
   ORDER BY (e.status = 'morto') DESC, o.ocorrido_em
   LIMIT v_limite;
END;
$function$
