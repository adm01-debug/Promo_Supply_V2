CREATE OR REPLACE FUNCTION public.triagens_da_compra(p_pedido_id uuid)
 RETURNS TABLE(id text, lote text, raiz text, refeita boolean, aprovada numeric, reprovada numeric)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  with recursive vivas as (
    select distinct on (coalesce(nullif(e.dados ->> 'estoki_triagem_id', ''), 'sem_id'))
           coalesce(nullif(e.dados ->> 'estoki_triagem_id', ''), 'sem_id') id, nullif(e.dados ->> 'estoki_lote_id', '') lote,
           nullif(e.dados ->> 'triagem_origem_id', '') origem, nullif(e.dados ->> 'triagem_raiz_id', '') raiz_dita,
           coalesce(public.numero_do_aviso(e.dados ->> 'quantidade_aprovada'), 0) aprovada, coalesce(public.numero_do_aviso(e.dados ->> 'quantidade_reprovada'), 0) reprovada
      from public.evento_inbox e
     where e.tipo = 'triagem.ok' and lower(e.ids ->> 'supply_pedido_compra_id') = p_pedido_id::text
     order by coalesce(nullif(e.dados ->> 'estoki_triagem_id', ''), 'sem_id'), coalesce(e.ocorrido_em, e.recebido_em) desc, e.recebido_em desc
  ), sobe as (
    select v.id, coalesce(v.origem, v.id) topo, 0 passo from vivas v
    union all
    select s.id, v.origem, s.passo + 1 from sobe s join vivas v on v.id = s.topo where v.origem is not null and s.passo < 50
  )
  select v.id, v.lote, coalesce(v.raiz_dita, (select s.topo from sobe s where s.id = v.id order by s.passo desc limit 1)), v.origem is not null, v.aprovada, v.reprovada
    from vivas v where not exists (select 1 from public.pedidos p where p.id = p_pedido_id and p.encerramento_triagens is not null)
  union all
  select x.id, x.lote, x.raiz, x.refeita, x.aprovada, x.reprovada
    from public.pedidos p, jsonb_to_recordset(p.encerramento_triagens) x(id text, lote text, raiz text, refeita boolean, aprovada numeric, reprovada numeric)
   where p.id = p_pedido_id and p.encerramento_triagens is not null;
$function$
