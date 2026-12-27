-- 20270111190000: ocorrencia encerrada com desfecho, desconto no saldo e aviso ao Financeiro.
-- Roda pelo triagem_ok.sh, depois do compra_encerrada.test.sql; desfaz tudo.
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

create function pg_temp.abrir(p_ped uuid, p_oc text, p_qtd numeric, p_quando timestamptz default now()) returns jsonb language sql as $$
  select public.registrar_ocorrencia_aberta(gen_random_uuid(), 'estoki', p_quando, jsonb_build_object('supply_pedido_compra_id', p_ped, 'champions_item_id', 'I1'),
    jsonb_build_object('ocorrencia_id', p_oc, 'motivo', 'avaria', 'quantidade_divergente', p_qtd)) $$;
create function pg_temp.resolver(p_oc text, p_desfecho text, p_valor numeric default null) returns jsonb language plpgsql as $$
declare r jsonb; v_id uuid := (select o.id from public.pedido_ocorrencias o where o.ocorrencia_id = p_oc);
begin
  perform pg_temp.papel('authenticated'); r := public.fechar_ocorrencia_fornecedor(v_id, 'combinado', p_desfecho, p_valor); perform pg_temp.papel('service_role'); return r;
exception when others then perform pg_temp.papel('service_role'); return to_jsonb(split_part(sqlerrm, ':', 1));
end $$;

do $$
declare v_uid uuid := gen_random_uuid(); v_ten uuid := gen_random_uuid(); v uuid; r jsonb; v_errado record;
begin
  insert into public.tenants (id, razao_social) values (v_ten, 'Empresa TESTE');
  insert into public.user_roles (user_id, role) values (v_uid, 'buyer');
  insert into public.user_tenants (user_id, tenant_id) values (v_uid, v_ten);
  perform set_config('request.jwt.claim.sub', v_uid::text, true);
  perform pg_temp.papel('service_role');

  -- Desfecho e valor sao conferidos; a recusa nao encerra nada.
  v := pg_temp.ordem(50); perform pg_temp.triar(v, 'T1', 100, 100, 0); perform pg_temp.abrir(v, 'OC1', 5);
  for v_errado in select * from (values (null, null::numeric, 'desfecho_obrigatorio'), ('qualquer', null, 'desfecho_obrigatorio'), ('abatimento', null, 'valor_invalido'),
      ('reposicao', 300, 'valor_sem_desconto'), ('abatimento', 0, 'valor_invalido'), ('abatimento', -5, 'valor_invalido'), ('conserto_cobrado', 1000.01, 'valor_invalido'), ('abatimento', 'NaN', 'valor_invalido')) x(d, n, erro) loop
    perform pg_temp.igual('recusa ' || coalesce(v_errado.d, 'sem desfecho'), pg_temp.resolver('OC1', v_errado.d, v_errado.n) #>> '{}', v_errado.erro);
  end loop;
  perform pg_temp.igual('continua aberta', public.saldo_retido_por(v), 'ocorrencia_aberta');

  -- Desconto de R$ 50: o saldo de R$ 500 sai com R$ 450, e o aviso leva o valor.
  r := pg_temp.resolver('OC1', 'abatimento', 50);
  perform pg_temp.igual('desconto no saldo', pg_temp.saldo(v), 'aprovado 450.00');
  perform pg_temp.igual('aviso', (select concat_ws(' ', o.ids ->> 'supply_pedido_compra_id' = v::text, o.ids ->> 'champions_item_id', o.dados ->> 'ocorrencia_id', o.dados ->> 'desfecho', o.dados ->> 'valor_abatimento',
      (o.dados ->> 'resolvida_em')::timestamptz is not null) from public.outbox o where o.chave_unica = 'ocorrencia:OC1:resolvida'), 't I1 OC1 abatimento 50.00 t');
  perform pg_temp.igual('encerrar de novo nao desconta de novo', (pg_temp.resolver('OC1', 'abatimento', 50) ->> 'repetido') || ' ' || pg_temp.saldo(v), 'true aprovado 450.00');

  -- Reposicao: segue segurando o saldo.
  v := pg_temp.ordem(50); perform pg_temp.triar(v, 'T1', 90, 100, 10); perform pg_temp.abrir(v, 'OC2', 10);
  r := pg_temp.resolver('OC2', 'reposicao');
  perform pg_temp.igual('reposicao', (r ->> 'saldo_retido_por') || ' ' || pg_temp.saldo(v), 'peca_reprovada pendente 500.00');
  perform pg_temp.igual('sem valor no aviso', (select (o.dados ? 'valor_abatimento')::text from public.outbox o where o.chave_unica = 'ocorrencia:OC2:resolvida'), 'false');

  -- Desconto por peca que o Estoque ainda reprova seria contado duas vezes com o encerramento.
  perform pg_temp.abrir(v, 'OC3', 10);
  perform pg_temp.igual('desconto em peca reprovada', pg_temp.resolver('OC3', 'abatimento', 50) #>> '{}', 'peca_ainda_reprovada');
  perform pg_temp.resolver('OC3', 'reposicao');
  -- Aprovadas 90, 10 faltaram, desconto por defeito em pecas aprovadas: 900 - 50 - 500 pagos = 350.
  v := pg_temp.ordem(50); perform pg_temp.triar(v, 'T1', 90, 90, 0);
  perform pg_temp.abrir(v, 'OC3B', 1); perform pg_temp.resolver('OC3B', 'conserto_cobrado', 50);
  r := pg_temp.encerrar(v);
  perform pg_temp.igual('desconto + encerramento', (r ->> 'valor_devido') || ' ' || pg_temp.saldo(v), '850.00 aprovado 350.00');
  perform pg_temp.igual('valor original guardado', (select valor_antes_do_encerramento::text from public.pagamentos where pedido_id = v and gatilho = 'triagem_aprovada'), '500.00');
  -- E o contrario: ocorrencia nova na ordem ja encerrada.
  perform pg_temp.abrir(v, 'OC4', 1); perform pg_temp.resolver('OC4', 'abatimento', 20);
  perform pg_temp.igual('encerramento + desconto', (select valor_devido::text from public.pedidos where id = v) || ' ' || pg_temp.saldo(v), '830.00 aprovado 330.00');

  -- Desconto maior que o que falta pagar: a parcela zera e a diferenca vira aviso.
  v := pg_temp.ordem(50); perform pg_temp.triar(v, 'T1', 100, 100, 0); perform pg_temp.abrir(v, 'OC5', 5);
  perform pg_temp.resolver('OC5', 'abatimento', 600);
  perform pg_temp.igual('zerou', pg_temp.saldo(v), 'cancelado 0.00');
  perform pg_temp.igual('a recuperar', (select metadata ->> 'valor_a_recuperar' from public.system_alerts where alert_type = 'compra_valor_a_recuperar' and metadata ->> 'pedido_id' = v::text), '100.00');

  -- Devolucao depois de tudo aprovado: retem, e o encerramento paga so o que ficou.
  v := pg_temp.ordem(50); perform pg_temp.abrir(v, 'OC7', 5); perform pg_temp.triar(v, 'T1', 100, 100, 0);
  r := pg_temp.resolver('OC7', 'devolucao');
  perform pg_temp.igual('devolvidas retem', (r ->> 'saldo_retido_por') || ' ' || pg_temp.saldo(v), 'peca_devolvida pendente 500.00');
  r := pg_temp.encerrar(v);
  perform pg_temp.igual('paga 95', (r ->> 'quantidade_final') || ' ' || pg_temp.saldo(v), '95 aprovado 450.00');
  -- Devolver as reprovadas nao desconta duas vezes.
  v := pg_temp.ordem(50); perform pg_temp.triar(v, 'T1', 90, 100, 10); perform pg_temp.abrir(v, 'OC8', 10); perform pg_temp.resolver('OC8', 'devolucao');
  perform pg_temp.igual('reprovadas devolvidas', pg_temp.encerrar(v) ->> 'quantidade_final', '90');
  -- Ordem ja encerrada: desconta na hora, pelo preco da ordem, e o aviso leva o valor.
  perform pg_temp.abrir(v, 'OC9', 3); perform pg_temp.resolver('OC9', 'devolucao');
  perform pg_temp.igual('devolucao depois de encerrada', pg_temp.saldo(v) || ' ' || (select o.dados ->> 'valor_abatimento' from public.outbox o where o.chave_unica = 'ocorrencia:OC9:resolvida'), 'aprovado 370.00 30.00');
  -- O Estoki corrige para 5 pecas depois de resolvida: reabre, retem, avisa; resolver de novo desconta so a diferenca.
  r := pg_temp.abrir(v, 'OC9', 5, now() + interval '1 hour');
  perform pg_temp.igual('reabriu', (r ->> 'aberta') || ' ' || public.saldo_retido_por(v) || ' ' || (select parcela_retida_em is not null from public.pagamentos where pedido_id = v and gatilho = 'triagem_aprovada')
    || ' ' || (select count(*) from public.system_alerts where alert_type = 'ocorrencia_reaberta'), 'true ocorrencia_aberta true 1');
  perform pg_temp.igual('historico', (select historico #>> '{0,desfecho}' || ' ' || (historico #>> '{0,quantidade}')::numeric::int from public.pedido_ocorrencias where ocorrencia_id = 'OC9'), 'devolucao 3');
  perform pg_temp.resolver('OC9', 'devolucao');
  perform pg_temp.igual('so a diferenca', pg_temp.saldo(v) || ' ' || (select o.dados ->> 'valor_abatimento' from public.outbox o where o.chave_unica = 'ocorrencia:OC9:resolvida:r2')
    || ' ' || (select valor_devido from public.pedidos where id = v), 'aprovado 350.00 20.00 850.00');
  v := pg_temp.ordem(50); perform pg_temp.abrir(v, 'OC10', null);
  perform pg_temp.igual('devolucao sem quantidade', pg_temp.resolver('OC10', 'devolucao') #>> '{}', 'quantidade_desconhecida');

  -- Desconto e de Compras; o Financeiro encerra sem desconto.
  update public.user_roles set role = 'finance' where user_id = v_uid;
  perform pg_temp.igual('financeiro nao desconta', pg_temp.resolver('OC10', 'abatimento', 10) #>> '{}', 'sem_permissao');
  perform pg_temp.igual('financeiro encerra', pg_temp.resolver('OC10', 'aceito_sem_ajuste') ->> 'repetido', 'false');
  update public.user_roles set role = 'buyer' where user_id = v_uid;
  -- Zero depois de resolvida nao reabre; o mesmo numero em outra ordem e recusado.
  perform pg_temp.igual('zero depois de resolvida', pg_temp.abrir(v, 'OC10', 0, now() + interval '1 hour') ->> 'aberta', 'false');
  begin
    perform pg_temp.abrir(pg_temp.ordem(50), 'OC10', 77, now() + interval '2 hours');
    raise exception 'aceitou o numero de outra ordem';
  exception when invalid_parameter_value then null; end;

  -- Desconto dado no total da ordem (R$ 950 por 100 pecas de R$ 10): o preco pago e 9,50.
  v := pg_temp.ordem(50, false, '[[100, 10]]', 950); perform pg_temp.triar(v, 'T1', 90, 100, 10);
  r := pg_temp.encerrar(v);
  perform pg_temp.igual('desconto no total', (r ->> 'valor_devido') || ' ' || trim_scale((pg_temp.aviso(v) ->> 'preco_unitario')::numeric), '855.00 9.5');
  -- Devolucao em ordem encerrada que nao deve mais nada leva valor zero.
  v := pg_temp.ordem(50, false); perform pg_temp.encerrar(v); perform pg_temp.abrir(v, 'OC11', 2); perform pg_temp.resolver('OC11', 'devolucao');
  perform pg_temp.igual('devolucao com valor zero', (select o.dados ->> 'valor_abatimento' from public.outbox o where o.chave_unica = 'ocorrencia:OC11:resolvida'), '0');

  -- A mesma ocorrencia de novo: vale a mais recente; zero avisa Compras, sem encerrar.
  v := pg_temp.ordem(50); perform pg_temp.abrir(v, 'OC6', 10, now());
  perform pg_temp.abrir(v, 'OC6', 4, now() + interval '2 hours');
  perform pg_temp.abrir(v, 'OC6', 8, now() + interval '1 hour');
  perform pg_temp.igual('quantidade corrigida', (select trunc(quantidade_divergente)::text from public.pedido_ocorrencias where ocorrencia_id = 'OC6'), '4');
  perform pg_temp.abrir(v, 'OC6', 0, now() + interval '3 hours'); perform pg_temp.abrir(v, 'OC6', 0, now() + interval '4 hours');
  perform pg_temp.igual('zero avisa uma vez e nao encerra', (select count(*) || ' ' || public.ocorrencias_abertas_do_pedido(v) from public.system_alerts where alert_type = 'ocorrencia_sem_divergencia'), '1 1');

  if has_function_privilege('authenticated', 'public.saldo_abater(uuid,numeric)', 'execute') or has_function_privilege('service_role', 'public.saldo_abater(uuid,numeric)', 'execute')
     or has_function_privilege('anon', 'public.fechar_ocorrencia_fornecedor(uuid,text,text,numeric)', 'execute')
     or to_regprocedure('public.fechar_ocorrencia_fornecedor(uuid,text)') is not null then raise exception 'permissao sobrando'; end if;
  raise notice 'ocorrencia_resolvida: todas as assercoes passaram';
end $$;
rollback;
