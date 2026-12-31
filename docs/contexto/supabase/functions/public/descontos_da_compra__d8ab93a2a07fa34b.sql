CREATE OR REPLACE FUNCTION public.descontos_da_compra(p_pedido_id uuid)
 RETURNS TABLE(ocorrencia uuid, tipo text, efetivo numeric, certo boolean, pecas numeric, minimo numeric, ligada boolean, lote text, aprovadas_no_lote numeric)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  with t as materialized (select * from public.triagens_da_compra(p_pedido_id)),
  avisos as materialized (
    select btrim(e.dados ->> 'ocorrencia_id') numero,
           max(public.numero_do_aviso(e.dados ->> 'quantidade_recusada')) recusada, bool_or(e.dados ? 'quantidade_recusada') tem_recusada,
           max(public.numero_do_aviso(e.dados ->> 'quantidade_em_falta')) falta, bool_or(e.dados ? 'quantidade_em_falta') tem_falta,
           max(public.numero_do_aviso(e.dados ->> 'quantidade_divergente')) divergente, max(nullif(e.dados ->> 'estoki_lote_id', '')) lote,
           coalesce(array_agg(e.dados ->> 'estoki_triagem_id') filter (where nullif(e.dados ->> 'estoki_triagem_id', '') is not null), '{}') triagens
      from public.evento_inbox e
     where e.tipo = 'ocorrencia.aberta' and lower(e.ids ->> 'supply_pedido_compra_id') = p_pedido_id::text
     group by 1
  ), oc as materialized (
    select o.id, coalesce(o.desconto_combinado, 0) combinado, a.lote, a.recusada, a.falta, coalesce(nullif(o.quantidade_divergente, 0), a.divergente) divergente,
           case when a.tem_recusada then 'recusada' when a.tem_falta then 'falta' end tipo,
           coalesce((select min(t.raiz) from t where t.id = any (a.triagens) or t.raiz = any (a.triagens) or t.id = o.ocorrencia_id or t.raiz = o.ocorrencia_id),
                    (select min(x) from unnest(a.triagens) x)) raiz
      from public.pedido_ocorrencias o left join avisos a on a.numero = o.ocorrencia_id where o.pedido_id = p_pedido_id
  ), ordem as materialized (
    select p.encerrada_em is not null encerrada, x.*, greatest(public.quantidade_da_compra(p.id) - x.aprovada, 0) sem_pagar,
           greatest(public.quantidade_da_compra(p.id) - x.aprovada - greatest(x.reprovada - x.reaprovada, 0), 0) sumidas,
           coalesce((select bool_or(oc.tipo is not null) from oc), false) tem_tipo, coalesce((select sum(oc.falta) from oc where oc.tipo = 'falta'), 0) faltas_ditas
      from public.pedidos p cross join (select coalesce(sum(t.aprovada), 0) aprovada, coalesce(sum(t.reprovada) filter (where not t.refeita), 0) reprovada,
                                               coalesce(sum(t.aprovada) filter (where t.refeita), 0) reaprovada from t) x
     where p.id = p_pedido_id
  ), classe as materialized (
    -- Aviso antigo, que nao diz se a peca faltou ou foi reprovada: vale como reprovada so quando toda a
    -- diferenca da ordem e de reprovadas. Se o Estoki disse o tipo de outra, esta nao veio da triagem.
    select oc.*, case when oc.tipo is not null then oc.tipo when ordem.tem_tipo then 'outra'
                      when ordem.reprovada > 0 and ordem.sumidas = 0 and coalesce(oc.divergente, 0) <= ordem.reprovada then 'recusada' else 'duvida' end classe
      from oc, ordem
  ), ligadas as materialized (
    select c.id, c.raiz from classe c where c.classe = 'recusada' and c.raiz is not null
  ), pecas as materialized (
    select c.*, l.id is not null ligada,
           case when l.id is not null then coalesce((select nullif(t.reprovada, 0) from t where t.id = l.raiz), c.recusada, c.divergente)
                when c.classe = 'recusada' or (c.classe = 'duvida' and s.reprovada > 0)
                  then case when s.reprovada > 0 then least(coalesce(c.recusada, c.divergente, s.reprovada), s.reprovada) else coalesce(c.recusada, c.divergente) end end pecas,
           coalesce((select sum(t.aprovada) from t where t.refeita and t.raiz = l.raiz), 0) da_cadeia, s.aprovada no_lote, s.reprovada reprovadas_no_lote,
           -- Nova triagem de uma anterior que o Supply nunca viu: pode ser desta.
           coalesce((select sum(t.aprovada) from t where t.refeita and t.raiz <> l.raiz and not exists (select 1 from t r where r.id = t.raiz)
                        and not exists (select 1 from ligadas k where k.raiz = t.raiz) and (c.lote is null or t.lote is null or t.lote = c.lote)), 0) soltas
      from classe c left join ligadas l on l.id = c.id
      cross join lateral (select coalesce(sum(t.aprovada) filter (where t.refeita), 0) aprovada, coalesce(sum(t.reprovada) filter (where not t.refeita), 0) reprovada from t
                           where (c.lote is null or t.lote is null or t.lote = c.lote) and not exists (select 1 from ligadas k where k.raiz = t.raiz)) s
  ), faixa as (
    select p.*, x.minimo, x.maximo from pecas p
      cross join lateral (select coalesce(sum(q.pecas), 0) pecas, coalesce(bool_or(q.pecas is null), false) sem_conta from pecas q
                           where q.id <> p.id and q.classe = 'recusada' and not q.ligada and (p.lote is null or q.lote is null or q.lote = p.lote)) outras
      cross join lateral (select
        case when p.ligada then least(p.da_cadeia, p.pecas)
             when p.no_lote = 0 then 0
             when p.reprovadas_no_lote > 0 and p.no_lote >= p.reprovadas_no_lote then p.pecas
             when outras.sem_conta then 0
             else least(greatest(p.no_lote - greatest(outras.pecas, p.reprovadas_no_lote - p.pecas), 0), p.pecas) end minimo,
        case when p.ligada then least(p.da_cadeia + p.soltas, p.pecas) else least(p.no_lote, p.pecas) end maximo) x
  ), conta as (
    select f.*, ordem.encerrada, ordem.sem_pagar,
           case when f.combinado = 0 or f.classe = 'falta' then true when not ordem.encerrada or ordem.sem_pagar = 0 then true
                when f.classe = 'outra' then ordem.sumidas <= ordem.faltas_ditas
                when f.classe = 'recusada' then coalesce(f.minimo = f.maximo, false) and (f.minimo = 0 or f.pecas > 0) else false end certo
      from faixa f, ordem
  )
  select c.id, c.tipo,
         case when c.combinado = 0 or c.classe = 'falta' then 0
              when not c.encerrada or c.sem_pagar = 0 or c.classe <> 'recusada' or not c.certo then c.combinado
              when c.minimo = 0 then 0 else round(c.combinado * c.minimo / c.pecas, 2) end,
         c.certo, c.pecas, c.minimo, c.ligada, c.lote, case when c.ligada then c.da_cadeia else c.no_lote end
    from conta c;
$function$
