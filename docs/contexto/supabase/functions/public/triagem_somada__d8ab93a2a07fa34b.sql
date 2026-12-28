CREATE OR REPLACE FUNCTION public.triagem_somada(p_pedido_id uuid)
 RETURNS TABLE(avisos bigint, aprovada numeric, teve_reprovada boolean, repetida boolean)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  with triagens as (
    select distinct on (coalesce(nullif(e.dados ->> 'estoki_triagem_id', ''), 'sem_id'))
           coalesce(nullif(e.dados ->> 'estoki_lote_id', ''), 'sem_lote') lote,
           nullif(e.dados ->> 'triagem_origem_id', '') origem,
           coalesce(nullif(btrim(e.dados ->> 'quantidade_aprovada'), '')::numeric, 0) aprovada,
           coalesce(nullif(btrim(e.dados ->> 'quantidade_recebida'), '')::numeric, 0) recebida,
           coalesce(nullif(btrim(e.dados ->> 'quantidade_reprovada'), '')::numeric, 0) reprovada
      from public.evento_inbox e
     where e.tipo = 'triagem.ok' and lower(e.ids ->> 'supply_pedido_compra_id') = p_pedido_id::text
     order by coalesce(nullif(e.dados ->> 'estoki_triagem_id', ''), 'sem_id'),
              coalesce(e.ocorrido_em, e.recebido_em) desc, e.recebido_em desc
  ), lotes as (
    select count(*) n, sum(aprovada) aprovada, bool_or(reprovada > 0) teve_reprovada,
           sum(aprovada) > coalesce(max(recebida) filter (where origem is null), max(recebida)) repetida
      from triagens group by lote
  )
  select coalesce(sum(n), 0)::bigint, coalesce(sum(l.aprovada), 0),
         coalesce(bool_or(l.teve_reprovada), false), coalesce(bool_or(l.repetida), false)
    from lotes l;
$function$
