CREATE OR REPLACE FUNCTION public.ocorrencia_resolucao_atual(p_oc pedido_ocorrencias)
 RETURNS jsonb
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO ''
AS $function$
  select jsonb_build_object('resolvida_em', p_oc.resolvida_em, 'resolvida_por', p_oc.resolvida_por, 'desfecho', p_oc.desfecho, 'ja_reprovadas', p_oc.ja_reprovadas,
                            'resolucao', p_oc.resolucao, 'automatica', p_oc.resolucao_automatica,
                            'quantidade', p_oc.quantidade_divergente, 'desconto_combinado', p_oc.desconto_combinado, 'valor_abatimento', p_oc.valor_abatimento);
$function$
