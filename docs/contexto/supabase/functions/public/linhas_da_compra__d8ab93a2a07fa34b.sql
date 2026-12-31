CREATE OR REPLACE FUNCTION public.linhas_da_compra(p_pedido_id uuid)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  with compra as (select public.dados_da_compra(p_pedido_id) d),
  linhas as (select n, (l ->> 'quantidade')::numeric q, (l ->> 'preco')::numeric preco, (d ->> 'valor_total')::numeric total
               from compra, jsonb_array_elements(d -> 'linhas') with ordinality x(l, n)),
  soma as (select sum(q * preco) valor from linhas)
  select jsonb_agg(jsonb_build_object('quantidade', q, 'preco', case when soma.valor > total then trunc(preco * total / soma.valor, 4) else preco end) order by n)
    from linhas, soma;
$function$
