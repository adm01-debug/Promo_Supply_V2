CREATE OR REPLACE FUNCTION public.alcada_deve_subir(p_rule_id uuid, p_prazo_limite timestamp with time zone, p_aprovador uuid DEFAULT NULL::uuid)
 RETURNS uuid
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  r public.approval_rules;
  v_papel text;
  v_destino uuid;
begin
  select * into r from public.approval_rules where id = p_rule_id;
  if r.id is null then return null; end if;
  if r.ativo is not true then return null; end if;
  if r.escalacao_automatica is not true then return null; end if;
  if p_prazo_limite is null or p_prazo_limite > now() then return null; end if;
  if coalesce(r.valor_min, 0) > 50000 then return null; end if;
  v_papel := public.alcada_papel_do_destino(r.valor_min, r.valor_max);
  if v_papel is null then return null; end if;
  v_destino := public.alcada_destino_por_papel(v_papel);
  if v_destino is null or v_destino = p_aprovador then return null; end if;
  return v_destino;
end
$function$
