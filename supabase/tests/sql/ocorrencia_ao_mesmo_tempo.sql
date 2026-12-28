-- Apoio do triagem_ok.sh: um lote, duas triagens com 10 reprovadas cada, desconto de R$ 50 numa e de
-- R$ 30 na outra. O Estoque aprova so a de R$ 50, enquanto Compras digita e a ordem encerra. Cada
-- passo vai numa conexao; seja qual for a que chegar primeiro, o devido e 900 - 50 = R$ 850.
create schema prova;
insert into public.tenants (id, razao_social) values ('a1000000-0000-4000-8000-000000000001', 'Empresa TESTE');
insert into public.user_roles (user_id, role) values ('c1000000-0000-4000-8000-000000000001', 'buyer');
insert into public.user_tenants (user_id, tenant_id) values ('c1000000-0000-4000-8000-000000000001', 'a1000000-0000-4000-8000-000000000001');
create function prova.sou(p_papel text) returns void language sql as $$
  select set_config('request.jwt.claim.sub', 'c1000000-0000-4000-8000-000000000001', true), set_config('request.jwt.claims', json_build_object('role', p_papel)::text, true) $$;
create function prova.id(p_n text) returns uuid language sql immutable as $$ select md5(p_n)::uuid $$;
create function prova.triagem(p_n text, p_id text, p_apr int, p_rec int, p_rep int, p_origem text, p_min int) returns jsonb language sql as $$
  select public.registrar_triagem_ok(gen_random_uuid(), 'estoki', now() - interval '1 day' + make_interval(mins => p_min), jsonb_build_object('supply_pedido_compra_id', prova.id(p_n)),
    jsonb_strip_nulls(jsonb_build_object('estoki_triagem_id', p_n || p_id, 'triagem_origem_id', p_n || p_origem, 'estoki_lote_id', p_n || 'LA', 'resultado', 'x', 'liberacao', 'parcial',
      'quantidade_aprovada', p_apr, 'quantidade_recebida', p_rec, 'quantidade_reprovada', p_rep))) $$;
create function prova.aviso(p_n text, p_oc text, p_qtd int, p_mais jsonb, p_min int) returns jsonb language sql as $$
  select public.registrar_ocorrencia_aberta(gen_random_uuid(), 'estoki', now() - interval '1 day' + make_interval(mins => p_min), jsonb_build_object('supply_pedido_compra_id', prova.id(p_n)),
    jsonb_build_object('ocorrencia_id', p_n || p_oc, 'motivo', 'x', 'quantidade_divergente', p_qtd, 'quantidade_recusada', p_qtd, 'estoki_lote_id', p_n || 'LA') || p_mais) $$;
create function prova.comeca(p_n text) returns void language plpgsql as $$
declare f uuid := gen_random_uuid();
begin
  perform prova.sou('service_role');
  insert into public.fornecedores (id, razao_social) values (f, 'Fornecedor TESTE');
  insert into public.pedidos (id, numero, fornecedor_id, status, tenant_id, valor_total) values (prova.id(p_n), 'OC-' || p_n, f, 'em_transito', 'a1000000-0000-4000-8000-000000000001', 1000);
  insert into public.pedido_itens (pedido_id, quantidade, valor_unitario, tenant_id) values (prova.id(p_n), 100, 10, 'a1000000-0000-4000-8000-000000000001');
  perform public.registrar_pedido_pagamento(prova.id(p_n), '[{"percentual":50,"gatilho":"entrada"},{"percentual":50,"gatilho":"triagem_aprovada"}]', 'diaria', null, null, null, null);
  perform prova.triagem(p_n, '-T1', 40, 100, 10, null, 1); perform prova.triagem(p_n, '-T9', 40, 100, 10, null, 1);
  perform prova.aviso(p_n, '-T1', 10, '{}', 2); perform prova.aviso(p_n, '-T9', 10, '{}', 2);
end $$;
create function prova.aprova(p_n text) returns void language plpgsql as $$ begin perform prova.sou('service_role'); perform prova.triagem(p_n, '-T2', 10, 10, 0, '-T1', 3); end $$;
create function prova.zera(p_n text) returns void language plpgsql as $$ begin perform prova.sou('service_role'); perform prova.aviso(p_n, '-T1', 0, '{"zerada_por":"reposicao_aprovada"}', 4); end $$;
create function prova.desconta(p_oc text, p_valor numeric) returns void language plpgsql as $$
begin
  perform prova.sou('authenticated');
  if (public.fechar_ocorrencia_fornecedor((select id from public.pedido_ocorrencias where ocorrencia_id = p_oc), 'combinado', 'abatimento', p_valor) ->> 'repetido')::boolean then
    raise exception 'desconto ignorado calado em %', p_oc; end if;
end $$;
create function prova.encerra(p_n text) returns void language plpgsql as $$ begin perform prova.sou('authenticated'); perform public.encerrar_compra(prova.id(p_n), 'Fornecedor sem estoque para repor'); end $$;
create function prova.confere(p_n text, p_devido numeric) returns void language plpgsql as $$
declare v_supply numeric; v_finance numeric;
begin
  select p.valor_devido, p.quantidade_final * 10 - (select sum(valor) from (select distinct on (b.dados ->> 'ocorrencia_id') coalesce((b.dados ->> 'valor_abatimento')::numeric, 0) valor from public.outbox b
           where b.tipo = 'ocorrencia.resolvida' and b.ids ->> 'supply_pedido_compra_id' = p.id::text order by b.dados ->> 'ocorrencia_id', (b.dados ->> 'resolvida_em')::timestamptz desc) u)
    into v_supply, v_finance from public.pedidos p where p.id = prova.id(p_n);
  if v_supply is distinct from p_devido or v_finance is distinct from p_devido then raise exception '%: devido %, Supply %, Finance %', p_n, p_devido, v_supply, v_finance; end if;
end $$;
