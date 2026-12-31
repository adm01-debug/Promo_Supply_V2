CREATE OR REPLACE FUNCTION public.ocorrencia_hora_da_resolucao(p_oc pedido_ocorrencias)
 RETURNS timestamp with time zone
 LANGUAGE sql
 SET search_path TO ''
AS $function$
  select greatest(clock_timestamp(), interval '1 millisecond' + greatest(p_oc.resolvida_em, (p_oc.historico -> -1 ->> 'resolvida_em')::timestamptz, p_oc.atualizada_em, p_oc.aberta_em));
$function$
