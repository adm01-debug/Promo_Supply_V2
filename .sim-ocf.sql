\set ON_ERROR_STOP on
insert into public.solicitacoes(id, numero, quantidade, origem_sistema, champions_pedido_id, champions_item_id, produto_sku)
values ('15151515-1515-1515-1515-151515151515','SOL-2',5,'champions','16161616-1616-1616-1616-161616161616','17171717-1717-1717-1717-171717171717','SKU-2')
on conflict (id) do nothing;
insert into public.pedidos(id, tenant_id, numero, solicitacao_id, fornecedor_id, valor_total, status, data_previsao, comprador_id, moeda)
values ('12121212-1212-1212-1212-121212121212','99999999-9999-9999-9999-999999999999','OC-200','15151515-1515-1515-1515-151515151515','33333333-3333-3333-3333-333333333333',500,'pendente','2027-01-20','aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa','BRL')
on conflict (id) do nothing;

-- (d/g) OCF vencida (LTP 30 dias corridos da retirada em 10/11; ocorrencia em 18/12 = dia 38)
select public.registrar_ocorrencia_aberta(
  'eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee'::uuid, 'estoki', '2026-12-18T12:00:00-03:00'::timestamptz,
  '{"supply_pedido_compra_id":"88888888-8888-8888-8888-888888888888","champions_pedido_id":"66666666-6666-6666-6666-666666666666","champions_item_id":"77777777-7777-7777-7777-777777777777","singu_fornecedor_id":"22222222-2222-2222-2222-222222222222"}'::jsonb,
  '{"ocorrencia_id":"OCF-1","motivo":"faltando peca","quantidade_divergente":2,"data_marco":"2026-11-10"}'::jsonb) as ocf_vencida;
select ocorrencia_id, situacao_prazo, data_limite_reclamacao from public.pedido_ocorrencias where ocorrencia_id = 'OCF-1';

-- OCF no prazo (retirada em 28/11 -> limite 28/12; ocorrencia 18/12 = dia 20)
select public.registrar_ocorrencia_aberta(
  'e1e1e1e1-e1e1-e1e1-e1e1-e1e1e1e1e1e1'::uuid, 'estoki', '2026-12-18T12:00:00-03:00'::timestamptz,
  '{"supply_pedido_compra_id":"88888888-8888-8888-8888-888888888888","champions_pedido_id":"66666666-6666-6666-6666-666666666666","champions_item_id":"77777777-7777-7777-7777-777777777777","singu_fornecedor_id":"22222222-2222-2222-2222-222222222222"}'::jsonb,
  '{"ocorrencia_id":"OCF-2","motivo":"peca errada","quantidade_divergente":1,"data_marco":"2026-11-28"}'::jsonb) as ocf_no_prazo;
select ocorrencia_id, situacao_prazo, data_limite_reclamacao from public.pedido_ocorrencias where ocorrencia_id = 'OCF-2';

-- mesmo ocf, novo evento -> nao duplica
select public.registrar_ocorrencia_aberta(
  'e2e2e2e2-e2e2-e2e2-e2e2-e2e2e2e2e2e2'::uuid, 'estoki', '2026-12-18T12:05:00-03:00'::timestamptz,
  '{"supply_pedido_compra_id":"88888888-8888-8888-8888-888888888888"}'::jsonb,
  '{"ocorrencia_id":"OCF-2","motivo":"peca errada","quantidade_divergente":1,"data_marco":"2026-11-28"}'::jsonb) as ocf_repetida;

-- SPOT: 7 dias uteis do recebimento (marco nf): recebimento 01/12 -> limite 10/12; ocorrencia 18/12 -> vencido
select public.registrar_ocorrencia_aberta(
  'e3e3e3e3-e3e3-e3e3-e3e3-e3e3e3e3e3e3'::uuid, 'estoki', '2026-12-18T12:00:00-03:00'::timestamptz,
  '{"supply_pedido_compra_id":"12121212-1212-1212-1212-121212121212","champions_pedido_id":"16161616-1616-1616-1616-161616161616","champions_item_id":"17171717-1717-1717-1717-171717171717","singu_fornecedor_id":"44444444-4444-4444-4444-444444444444"}'::jsonb,
  '{"ocorrencia_id":"OCF-3","motivo":"laser errado","quantidade_divergente":3,"data_marco":"2026-12-01"}'::jsonb) as ocf_spot_vencida;
select ocorrencia_id, situacao_prazo, data_limite_reclamacao from public.pedido_ocorrencias where ocorrencia_id = 'OCF-3';

-- SPOT no prazo: recebimento 10/12 -> limite 21/12; ocorrencia 18/12 -> no prazo
select public.registrar_ocorrencia_aberta(
  'e4e4e4e4-e4e4-e4e4-e4e4-e4e4e4e4e4e4'::uuid, 'estoki', '2026-12-18T12:00:00-03:00'::timestamptz,
  '{"supply_pedido_compra_id":"12121212-1212-1212-1212-121212121212"}'::jsonb,
  '{"ocorrencia_id":"OCF-4","motivo":"cor errada","quantidade_divergente":1,"data_marco":"2026-12-10"}'::jsonb) as ocf_spot_no_prazo;
select ocorrencia_id, situacao_prazo, data_limite_reclamacao from public.pedido_ocorrencias where ocorrencia_id = 'OCF-4';

select tipo, titulo, status, prazo, ref_tipo, ref_id, chave_idempotencia, responsavel_id from public.tarefas where tipo = 'reclamar_fornecedor' order by created_at;
