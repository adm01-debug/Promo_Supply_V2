\set ON_ERROR_STOP on
-- coleta autorizada
select public.supply_autorizar_coleta(
  '88888888-8888-8888-8888-888888888888'::uuid, '2026-12-21T14:00:00-03:00'::timestamptz,
  '2026-12-22'::date, 'interna', 2, 1.5) as coleta;
-- emissao da OC (trigger publicar_compra_emitida)
update public.pedidos set status = 'enviado' where id = '88888888-8888-8888-8888-888888888888';
select tipo, chave_unica, dados from public.outbox order by tipo;
select o.tipo, e.destino, e.status from public.outbox o join public.outbox_entregas e on e.evento_id = o.evento_id order by o.tipo, e.destino;
