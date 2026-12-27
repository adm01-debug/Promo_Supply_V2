CREATE OR REPLACE FUNCTION public.tarefas_meu_colaborador_id()
 RETURNS uuid
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  -- A identidade e do promo-acessos: conta -> pessoa (colaborador_id).
  select public.acesso_meu_colaborador_id()
$function$
