insert into public.fornecedores(id, razao_social, cnpj, tipo, singu_company_id, prazo_reclamacao_dias, marco_inicial, prazo_em_dias_uteis) values
 ('11111111-1111-1111-1111-111111111111','Fornecedor LTP','00000000000191','fornecedor','22222222-2222-2222-2222-222222222222',30,'retirada',false),
 ('33333333-3333-3333-3333-333333333333','Gravadora SPOT','00000000000272','local','44444444-4444-4444-4444-444444444444',7,'recebimento',true)
on conflict (id) do nothing;
insert into public.solicitacoes(id, numero, quantidade, origem_sistema, champions_pedido_id, champions_item_id, produto_sku) values
 ('55555555-5555-5555-5555-555555555555','SOL-1',10,'champions','66666666-6666-6666-6666-666666666666','77777777-7777-7777-7777-777777777777','SKU-1')
on conflict (id) do nothing;
insert into public.pedidos(id, tenant_id, numero, solicitacao_id, fornecedor_id, valor_total, status, data_previsao, comprador_id, moeda) values
 ('88888888-8888-8888-8888-888888888888','99999999-9999-9999-9999-999999999999','OC-100','55555555-5555-5555-5555-555555555555','11111111-1111-1111-1111-111111111111',1000,'pendente','2027-01-15','aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa','BRL')
on conflict (id) do nothing;
insert into public.acesso_usuario(colaborador_id, auth_user_id, email, ativo, departamento_id) values
 ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb','aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa','comprador@promo.com',true,'compras')
on conflict do nothing;
insert into public.pagamentos(id, pedido_id, parcela, gatilho, status, idempotency_key) values
 ('cccccccc-cccc-cccc-cccc-cccccccccccc','88888888-8888-8888-8888-888888888888',1,'entrada','pendente','88888888-8888-8888-8888-888888888888:1')
on conflict (id) do nothing;
