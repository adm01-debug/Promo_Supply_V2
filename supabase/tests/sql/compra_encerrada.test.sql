-- 20270112120000: Compras encerra a ordem que nao vai completar, e o pedido de pagamento leva a
-- quantidade. Roda pelo triagem_ok.sh, com a guarda real dos pagamentos; desfaz tudo.
begin;
create function pg_temp.papel(p text) returns void language sql as $$ select set_config('request.jwt.claims', json_build_object('role', p)::text, true) $$;
create function pg_temp.triar(p_ped uuid, p_triagem text, p_apr int, p_rec int, p_rep int, p_origem text default null) returns jsonb language sql as $$
  select public.registrar_triagem_ok(gen_random_uuid(), 'estoki', clock_timestamp(), jsonb_build_object('supply_pedido_compra_id', p_ped),
    jsonb_strip_nulls(jsonb_build_object('estoki_triagem_id', p_triagem, 'estoki_lote_id', 'L1', 'triagem_origem_id', p_origem, 'resultado', 'x',
      'liberacao', case when p_rep = 0 then 'total' else 'parcial' end, 'quantidade_aprovada', p_apr, 'quantidade_recebida', p_rec, 'quantidade_reprovada', p_rep))) $$;
-- Ordem de R$ 1.000 (100 pecas a R$ 10), sinal e saldo pedidos ao Financeiro pela funcao real.
create function pg_temp.ordem(p_sinal numeric, p_pago boolean default true, p_itens jsonb default '[[100, 10]]', p_total numeric default 1000, p_cot uuid default null) returns uuid language plpgsql as $$
declare v uuid := gen_random_uuid(); f uuid := gen_random_uuid(); v_ten uuid := (select id from public.tenants);
begin
  insert into public.fornecedores (id, razao_social) values (f, 'Fornecedor TESTE');
  insert into public.pedidos (id, numero, fornecedor_id, status, tenant_id, valor_total, cotacao_id) values (v, 'OC-' || left(v::text, 8), f, 'em_transito', v_ten, p_total, p_cot);
  insert into public.pedido_itens (pedido_id, quantidade, valor_unitario, tenant_id) select v, (i ->> 0)::int, (i ->> 1)::numeric, v_ten from jsonb_array_elements(p_itens) i;
  perform public.registrar_pedido_pagamento(v, jsonb_build_array(jsonb_build_object('percentual', p_sinal, 'gatilho', 'entrada'),
    jsonb_build_object('percentual', 100 - p_sinal, 'gatilho', 'triagem_aprovada')), 'diaria', null, null, null, null);
  if p_pago then
    update public.pagamentos set status = 'aprovado' where pedido_id = v and gatilho = 'entrada';
    update public.pagamentos set status = 'pago', valor_pago = valor where pedido_id = v and gatilho = 'entrada';
  end if;
  return v;
end $$;
create function pg_temp.encerrar(p_ped uuid, p_motivo text default 'Fornecedor sem estoque para repor') returns jsonb language plpgsql as $$
declare r jsonb;
begin
  perform pg_temp.papel('authenticated'); r := public.encerrar_compra(p_ped, p_motivo); perform pg_temp.papel('service_role'); return r;
exception when others then perform pg_temp.papel('service_role'); return to_jsonb(split_part(sqlerrm, ':', 1));
end $$;
create function pg_temp.igual(p_caso text, p_veio text, p_espera text) returns void language plpgsql as $$
begin if p_veio is distinct from p_espera then raise exception '%: veio %, esperava %', p_caso, p_veio, p_espera; end if; end $$;
create function pg_temp.saldo(p_ped uuid) returns text language sql as $$
  select g.status || ' ' || g.valor from public.pagamentos g where g.pedido_id = p_ped and g.gatilho = 'triagem_aprovada' $$;
create function pg_temp.aviso(p_ped uuid) returns jsonb language sql as $$
  select o.dados from public.outbox o where o.tipo = 'compra.encerrada' and o.chave_unica = 'compra:' || p_ped || ':encerrada' $$;

do $$
declare v_uid uuid := gen_random_uuid(); v_ten uuid := gen_random_uuid(); v uuid; r jsonb; v_forn uuid := gen_random_uuid(); v_cot uuid := gen_random_uuid(); v_cot2 uuid := gen_random_uuid(); v_campo text;
begin
  insert into public.tenants (id, razao_social) values (v_ten, 'Empresa TESTE');
  insert into public.user_roles (user_id, role) values (v_uid, 'buyer');
  insert into public.user_tenants (user_id, tenant_id) values (v_uid, v_ten);
  perform set_config('request.jwt.claim.sub', v_uid::text, true);
  perform pg_temp.papel('service_role');

  -- O pedido de pagamento leva a quantidade.
  v := pg_temp.ordem(50);
  perform pg_temp.igual('quantidade no pedido de pagamento',
    (select o.dados #>> '{compra,quantidade_total}' from public.outbox o where o.chave_unica = 'pagamento.solicitado:' || v), '100');

  -- 90 de 100, sinal de R$ 500 pago: saldo de R$ 400, e nao R$ 450.
  perform pg_temp.triar(v, 'T1', 90, 100, 10);
  perform pg_temp.papel('authenticated');
  r := public.situacao_da_compra(v);
  perform pg_temp.igual('tela: retido', r ->> 'saldo_retido_por', 'peca_reprovada');
  perform pg_temp.igual('tela: pode encerrar', r ->> 'pode_encerrar', 'true');
  perform pg_temp.papel('service_role');
  perform pg_temp.igual('sem motivo', pg_temp.encerrar(v, ' ') #>> '{}', 'motivo_obrigatorio');
  r := pg_temp.encerrar(v);
  perform pg_temp.igual('devido', r ->> 'valor_devido', '900.00');
  perform pg_temp.igual('saldo de 90 de 100', pg_temp.saldo(v), 'aprovado 400.00');
  perform pg_temp.igual('aviso', pg_temp.aviso(v)::text, jsonb_build_object('quantidade_total', 100, 'quantidade_final', 90, 'preco_unitario', 10.00,
    'motivo', 'Fornecedor sem estoque para repor', 'compra_numero', (select numero from public.pedidos where id = v))::text);
  perform pg_temp.igual('encerrar de novo', pg_temp.encerrar(v) #>> '{}', 'compra_ja_encerrada');
  -- Triagem depois de encerrada nao muda o valor: avisa Compras.
  r := pg_temp.triar(v, 'T2', 10, 10, 0, 'T1');
  perform pg_temp.igual('triagem depois', r ->> 'alerta', 'triagem_depois_de_encerrada');
  perform pg_temp.igual('valor depois da triagem', pg_temp.saldo(v) || ' ' || (select quantidade_final from public.pedidos where id = v), 'aprovado 400.00 90');

  -- Sinal maior que o devido: saldo zero e aviso do que recuperar.
  v := pg_temp.ordem(50);
  perform pg_temp.triar(v, 'T1', 40, 100, 60);
  r := pg_temp.encerrar(v);
  perform pg_temp.igual('a recuperar', r ->> 'valor_a_recuperar', '100.00');
  perform pg_temp.igual('saldo zero', pg_temp.saldo(v), 'cancelado 0.00');
  perform pg_temp.igual('aviso a Compras', (select count(*)::text from public.system_alerts where alert_type = 'compra_valor_a_recuperar' and metadata ->> 'pedido_id' = v::text), '1');

  -- Sinal ainda nao pago: ele tambem baixa para o devido.
  v := pg_temp.ordem(50, false);
  perform pg_temp.triar(v, 'T1', 40, 100, 60);
  r := pg_temp.encerrar(v);
  perform pg_temp.igual('sinal nao pago', (select string_agg(valor::text || coalesce('<' || valor_antes_do_encerramento, ''), ' ' order by parcela) from public.pagamentos where pedido_id = v),
    '400.00<500.00 0.00<500.00');
  perform pg_temp.igual('nada a recuperar', (r ->> 'valor_a_recuperar')::numeric::int::text, '0');

  -- Sinal ja agendado no Financeiro: conta inteiro, mesmo sem ter saido.
  v := pg_temp.ordem(50, false);
  update public.pagamentos set status = 'aprovado' where pedido_id = v and gatilho = 'entrada';
  update public.pagamentos set status = 'agendado' where pedido_id = v and gatilho = 'entrada';
  perform pg_temp.triar(v, 'T1', 40, 100, 60);
  r := pg_temp.encerrar(v);
  perform pg_temp.igual('sinal agendado', (r ->> 'valor_a_recuperar') || ' ' || pg_temp.saldo(v), '100.00 cancelado 0.00');

  -- Mexer na ordem ou na cotacao depois do pedido de pagamento nao muda a conta.
  insert into public.fornecedores (id) values (v_forn);
  insert into public.cotacoes values (v_cot, 100, 10), (v_cot2, 50, 1);
  v := pg_temp.ordem(50, true, '[]', 1000, v_cot);
  perform pg_temp.triar(v, 'T1', 90, 100, 10);
  update public.cotacoes set quantidade = 90, valor_unitario = 0.01 where id = v_cot;
  update public.pedidos set cotacao_id = v_cot2, valor_total = 5000 where id = v;
  perform pg_temp.igual('quantidade editada', public.saldo_retido_por(v), 'peca_reprovada');
  perform pg_temp.igual('valores editados', (pg_temp.encerrar(v) ->> 'valor_devido') || ' ' || pg_temp.saldo(v) || ' ' || (pg_temp.aviso(v) ->> 'preco_unitario'), '900.00 aprovado 400.00 10');
  update public.cotacoes set quantidade = 100, valor_unitario = 10 where id = v_cot;

  -- O que nao se encerra.
  v := pg_temp.ordem(50); perform pg_temp.triar(v, 'T1', 100, 100, 0);
  perform pg_temp.igual('completa', pg_temp.encerrar(v) #>> '{}', 'compra_completa');
  v := pg_temp.ordem(50); perform pg_temp.triar(v, 'T1', 60, 100, 40); perform pg_temp.triar(v, 'T2', 60, 100, 0);
  perform pg_temp.igual('contada duas vezes', pg_temp.encerrar(v) #>> '{}', 'triagem_repetida');
  v := pg_temp.ordem(50); update public.pedidos set status = 'entregue' where id = v;
  perform pg_temp.igual('chegou e nao foi triada', pg_temp.encerrar(v) #>> '{}', 'sem_triagem');
  v := pg_temp.ordem(50); perform pg_temp.triar(v, 'T1', 90, 100, 10);
  perform public.registrar_ocorrencia_aberta(gen_random_uuid(), 'estoki', now(), jsonb_build_object('supply_pedido_compra_id', v), '{"ocorrencia_id":"X1","motivo":"avaria"}');
  perform pg_temp.igual('com ocorrencia aberta', pg_temp.encerrar(v) #>> '{}', 'ocorrencia_aberta');
  delete from public.user_roles where user_id = v_uid;
  perform pg_temp.igual('sem papel de Compras', pg_temp.encerrar(v) #>> '{}', 'sem_permissao');
  insert into public.user_roles (user_id, role) values (v_uid, 'buyer');
  update public.user_tenants set tenant_id = gen_random_uuid() where user_id = v_uid;
  perform pg_temp.igual('de outra empresa', pg_temp.encerrar(v) #>> '{}', 'sem_permissao');
  perform pg_temp.igual('situacao de outra empresa', public.situacao_da_compra(v)::text, null);
  update public.user_tenants set tenant_id = v_ten where user_id = v_uid;

  -- Usuario nao escreve o encerramento a mao, nem chama a funcao interna.
  perform pg_temp.papel('authenticated');
  foreach v_campo in array array['encerrada_em = now()', 'encerrada_por = gen_random_uuid()', 'encerramento_motivo = ''x''', 'quantidade_final = 1', 'valor_devido = 1',
                                 'triagem_ok_em = ''2020-01-01''', 'triagem_resumo = ''{}''', 'compra_retrato = ''{"linhas":[]}'''] loop
    begin
      execute format('update public.pedidos set %s where id = %L', v_campo, v);
      raise exception 'usuario escreveu %', v_campo;
    exception when insufficient_privilege then null; end;
  end loop;
  if has_function_privilege('authenticated', 'public.compra_fechar(uuid,text,text)', 'execute') or has_function_privilege('service_role', 'public.compra_fechar(uuid,text,text)', 'execute')
     or has_function_privilege('anon', 'public.encerrar_compra(uuid,text)', 'execute') then raise exception 'funcao interna aberta'; end if;
  perform pg_temp.papel('service_role');

  -- Duas linhas: mesmo preco, calcula; precos diferentes com falta, nao da para calcular.
  v := pg_temp.ordem(50, true, '[[40, 10], [60, 10]]'); perform pg_temp.triar(v, 'T1', 90, 100, 10);
  perform pg_temp.igual('duas linhas, mesmo preco', (pg_temp.encerrar(v) ->> 'valor_devido') || ' ' || pg_temp.saldo(v), '900.00 aprovado 400.00');
  v := pg_temp.ordem(50, true, '[[50, 5], [50, 15]]'); perform pg_temp.triar(v, 'T1', 90, 100, 10);
  perform pg_temp.igual('precos diferentes: desconta pelo mais caro', (pg_temp.encerrar(v) ->> 'valor_devido') || ' ' || pg_temp.saldo(v), '850.00 aprovado 350.00');
  perform pg_temp.igual('itens fecham com o total e o final', (select sum((i ->> 'quantidade_comprada')::numeric)::int || ' ' || sum((i ->> 'quantidade_aceita')::numeric)::int
    from jsonb_array_elements(pg_temp.aviso(v) -> 'itens') i), '100 90');
  perform pg_temp.igual('avisa Compras', (select count(*)::text from public.system_alerts where alert_type = 'compra_encerrada_precos_diferentes' and metadata ->> 'pedido_id' = v::text), '1');
  v := pg_temp.ordem(50, true, '[[50, 5], [50, null]]'); perform pg_temp.triar(v, 'T1', 90, 100, 10);
  perform pg_temp.igual('linha sem preco leva o que sobra', pg_temp.encerrar(v) ->> 'valor_devido', '850.00');
  v := pg_temp.ordem(50, true, '[[40, null], [60, null]]'); perform pg_temp.triar(v, 'T1', 90, 100, 10);
  perform pg_temp.igual('sem preco nenhum: preco medio', pg_temp.encerrar(v) ->> 'valor_devido', '900.00');
  v := pg_temp.ordem(50, false, '[[50, 5], [50, 15]]');
  update public.pedidos set status = 'cancelado', motivo_cancelamento = 'x' where id = v;
  perform pg_temp.igual('precos diferentes nao impedem cancelar', (select status || ' ' || quantidade_final || ' ' || valor_devido from public.pedidos where id = v), 'cancelado 0 0');

  -- Frete de R$ 80 no total: nada aprovado, nada devido; parte aprovada, frete inteiro.
  v := pg_temp.ordem(50, false, '[[100, 10]]', 1080);
  perform pg_temp.igual('frete sem nenhuma peca', pg_temp.encerrar(v) ->> 'valor_devido', '0');
  v := pg_temp.ordem(50, false, '[[100, 10]]', 1080); perform pg_temp.triar(v, 'T1', 90, 100, 10);
  perform pg_temp.igual('frete com parte aprovada', pg_temp.encerrar(v) ->> 'valor_devido', '980.00');
  v := pg_temp.ordem(50, true, '[[50, 5], [50, 15]]'); perform pg_temp.triar(v, 'T1', 100, 100, 0);
  perform pg_temp.igual('precos diferentes, completa', (pg_temp.encerrar(v) ->> 'valor_devido') || ' ' || pg_temp.saldo(v), '1000.00 aprovado 500.00');
  perform pg_temp.igual('itens no aviso', (select sum((i ->> 'quantidade_aceita')::numeric)::int::text from jsonb_array_elements(pg_temp.aviso(v) -> 'itens') i), '100');
  perform pg_temp.igual('sem preco unico', (pg_temp.aviso(v) ? 'preco_unitario')::text, 'false');

  -- Ordem sem linha de item: a quantidade vem da cotacao, e a triagem completa libera.
  v := pg_temp.ordem(50, true, '[]', 1000, v_cot);
  perform pg_temp.triar(v, 'T1', 90, 100, 10);
  perform pg_temp.igual('sem linha, retido', public.saldo_retido_por(v), 'peca_reprovada');
  r := pg_temp.triar(v, 'T2', 10, 10, 0, 'T1');
  perform pg_temp.igual('sem linha, completa', pg_temp.saldo(v) || coalesce(r ->> 'alerta', ''), 'aprovado 500.00');

  -- Cancelar uma ordem ja pedida ao Financeiro encerra com zero; em rascunho, nao avisa ninguem.
  v := pg_temp.ordem(50, false);
  perform pg_temp.papel('authenticated');
  update public.pedidos set status = 'cancelado', motivo_cancelamento = 'Fulana pediu para cancelar' where id = v;
  perform pg_temp.papel('service_role');
  perform pg_temp.igual('cancelada', pg_temp.aviso(v) ->> 'quantidade_final', '0');
  perform pg_temp.igual('motivo digitado nao sai', pg_temp.aviso(v) ->> 'motivo', 'Compra cancelada');
  perform pg_temp.igual('parcelas caem', (select count(*)::text from public.pagamentos where pedido_id = v and status = 'cancelado' and valor = 0), '2');
  -- Com peca ja aprovada nao se cancela: encerra.
  v := pg_temp.ordem(50); perform pg_temp.triar(v, 'T1', 90, 100, 10);
  begin
    update public.pedidos set status = 'cancelado', motivo_cancelamento = 'x' where id = v;
    raise exception 'cancelou ordem com pecas aprovadas';
  exception when check_violation then null; end;
  insert into public.pedidos (id, numero, fornecedor_id, status, tenant_id, valor_total) values (gen_random_uuid(), 'RASCUNHO', v_forn, 'pendente', v_ten, 10);
  insert into public.pedido_itens (pedido_id, quantidade, valor_unitario) select id, 1, 10 from public.pedidos where numero = 'RASCUNHO';
  update public.pedidos set status = 'cancelado', motivo_cancelamento = 'x' where numero = 'RASCUNHO';
  perform pg_temp.igual('rascunho cancelado', (select (encerrada_em is null)::text from public.pedidos where numero = 'RASCUNHO'), 'true');
  raise notice 'compra_encerrada: todas as assercoes passaram';
end $$;
rollback;
