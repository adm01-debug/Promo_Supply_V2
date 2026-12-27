CREATE OR REPLACE FUNCTION public.tarefas_dados_por_item(p_para_cada text, p_dados jsonb)
 RETURNS SETOF jsonb
 LANGUAGE plpgsql
 IMMUTABLE
 SET search_path TO ''
AS $function$
declare
  v_lista jsonb;
begin
  if p_para_cada is null then
    return next p_dados;
    return;
  end if;
  v_lista := public.tarefas_valor(p_dados, p_para_cada);
  if jsonb_typeof(v_lista) = 'array' then
    return query select p_dados || jsonb_build_object('item', t.valor, 'item_posicao', t.ord)
                   from jsonb_array_elements(v_lista) with ordinality as t(valor, ord) order by t.ord;
  end if;
end;
$function$
