-- 20270112140000: ocorrencia encerrada com desfecho, desconto no saldo e aviso ao Financeiro.
-- Roda pelo triagem_ok.sh, depois do compra_encerrada.test.sql; desfaz tudo.
begin;
-- Em producao um gatilho entrega ao motor de tarefas o aviso que entra sem carimbo, antes da ponte.
create function pg_temp.entra_carimbado() returns trigger language plpgsql as $$
begin
  if new.tipo = 'ocorrencia.aberta' and new.processado_em is null then raise exception 'ocorrencia.aberta entrou sem carimbo'; end if;
  return null;
end $$;
create trigger teste_entra_carimbado after insert on public.evento_inbox for each row execute function pg_temp.entra_carimbado();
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
create function pg_temp.estoki(p_ped uuid, p_oc text, p_qtd numeric, p_mais jsonb, p_quando timestamptz) returns jsonb language sql as $$
  select public.registrar_ocorrencia_aberta(gen_random_uuid(), 'estoki', p_quando, jsonb_build_object('supply_pedido_compra_id', p_ped),
    jsonb_build_object('ocorrencia_id', p_oc, 'motivo', 'mancha', 'quantidade_divergente', p_qtd) || p_mais) $$;
create function pg_temp.triar_lote(p_ped uuid, p_lote text, p_triagem text, p_apr int, p_rec int, p_rep int, p_origem text default null) returns jsonb language sql as $$
  select public.registrar_triagem_ok(gen_random_uuid(), 'estoki', clock_timestamp(), jsonb_build_object('supply_pedido_compra_id', p_ped),
    jsonb_strip_nulls(jsonb_build_object('estoki_triagem_id', p_triagem, 'estoki_lote_id', p_lote, 'triagem_origem_id', p_origem, 'resultado', 'x', 'liberacao', 'parcial',
      'quantidade_aprovada', p_apr, 'quantidade_recebida', p_rec, 'quantidade_reprovada', p_rep))) $$;
-- Dois lotes de 50, com 10 reprovadas em cada um.
create function pg_temp.dois_lotes(p_a text, p_b text, p_com_lote boolean default true) returns uuid language plpgsql as $$
declare v uuid := pg_temp.ordem(50);
begin
  perform pg_temp.triar_lote(v, 'LA', p_a || '-T1', 40, 50, 10); perform pg_temp.triar_lote(v, 'LB', p_b || '-T1', 40, 50, 10);
  perform pg_temp.estoki(v, p_a, 10, jsonb_build_object('quantidade_recusada', 10) || case when p_com_lote then '{"estoki_lote_id":"LA"}' else '{}' end::jsonb, now());
  perform pg_temp.estoki(v, p_b, 10, jsonb_build_object('quantidade_recusada', 10) || case when p_com_lote then '{"estoki_lote_id":"LB"}' else '{}' end::jsonb, now());
  return v;
end $$;
-- Um lote so de 100, triado em duas partes com 10 reprovadas cada.
create function pg_temp.mesmo_lote(p_a text, p_b text) returns uuid language plpgsql as $$
declare v uuid := pg_temp.ordem(50);
begin
  perform pg_temp.triar_lote(v, 'LA', p_a || '-T1', 40, 100, 10); perform pg_temp.triar_lote(v, 'LA', p_b || '-T1', 40, 100, 10);
  perform pg_temp.estoki(v, p_a, 10, '{"quantidade_recusada":10,"estoki_lote_id":"LA"}', now()); perform pg_temp.estoki(v, p_b, 10, '{"quantidade_recusada":10,"estoki_lote_id":"LA"}', now());
  return v;
end $$;
create function pg_temp.conferir(p_oc text) returns text language sql as $$
  select count(*)::text from public.system_alerts where alert_type = 'compra_encerrada_confira_desconto' and metadata ->> 'ocorrencia_id' = p_oc $$;
create function pg_temp.resolver(p_oc text, p_desfecho text, p_valor numeric default null, p_ja boolean default null) returns jsonb language plpgsql as $$
declare r jsonb; v_id uuid := (select o.id from public.pedido_ocorrencias o where o.ocorrencia_id = p_oc);
begin
  perform pg_temp.papel('authenticated'); r := public.fechar_ocorrencia_fornecedor(v_id, 'combinado', p_desfecho, p_valor, p_ja); perform pg_temp.papel('service_role'); return r;
exception when others then perform pg_temp.papel('service_role'); return to_jsonb(split_part(sqlerrm, ':', 1));
end $$;

create function pg_temp.tirar(p_oc text, p_motivo text default 'Fornecedor repôs tudo') returns jsonb language plpgsql as $$
declare r jsonb; v_id uuid := (select o.id from public.pedido_ocorrencias o where o.ocorrencia_id = p_oc);
begin
  perform pg_temp.papel('authenticated'); r := public.tirar_desconto_da_ocorrencia(v_id, p_motivo); perform pg_temp.papel('service_role'); return r;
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

  -- Ficar com as 10 reprovadas, com desconto: so se paga depois que o Estoque aprova na nova triagem.
  perform pg_temp.abrir(v, 'OC3', 10);
  r := pg_temp.resolver('OC3', 'abatimento', 50);
  perform pg_temp.igual('espera o Estoque', (r ->> 'aguarda_aprovacao_de') || ' ' || public.saldo_retido_por(v) || ' ' || pg_temp.saldo(v), '10 aguarda_estoque_aprovar pendente 450.00');
  perform pg_temp.triar(v, 'T2', 6, 10, 4, 'T1');
  perform pg_temp.igual('aprovou so uma parte', public.saldo_retido_por(v), 'aguarda_estoque_aprovar');
  perform pg_temp.triar(v, 'T3', 4, 4, 0, 'T2');
  perform pg_temp.igual('aprovou todas: paga 950', pg_temp.saldo(v) || ' ' || public.aceitas_sem_aprovacao(v), 'aprovado 450.00 0');
  -- Encerrada sem essa aprovacao: as pecas nao sao pagas e o desconto delas cai, com aviso ao Finance.
  v := pg_temp.ordem(50); perform pg_temp.triar(v, 'T1', 90, 100, 10); perform pg_temp.abrir(v, 'OC19', 10); perform pg_temp.resolver('OC19', 'abatimento', 50);
  perform pg_temp.igual('encerrada sem aprovar', (pg_temp.encerrar(v) ->> 'valor_devido') || ' ' || pg_temp.saldo(v), '900.00 aprovado 400.00');
  perform pg_temp.igual('desconto cai no aviso', (select o.dados ->> 'valor_abatimento' from public.outbox o where o.chave_unica = 'ocorrencia:OC19:resolvida:r2'), '0');
  -- Aceitar sem desconto tambem nao aprova nada; e lote todo reprovado chega so pela ocorrencia.
  v := pg_temp.ordem(50); perform pg_temp.estoki(v, 'OC20', 40, '{"quantidade_recusada":40}', now());
  perform pg_temp.triar(v, 'T1', 60, 60, 0);
  r := pg_temp.resolver('OC20', 'aceito_sem_ajuste');
  perform pg_temp.igual('aceite nao aprova', (r ->> 'aguarda_aprovacao_de') || ' ' || public.saldo_retido_por(v), '40 aguarda_estoque_aprovar');

  -- Dois lotes: a aprovacao de um nao serve ao aceite do outro.
  v := pg_temp.dois_lotes('OC30', 'OC31'); perform pg_temp.resolver('OC30', 'abatimento', 50); perform pg_temp.resolver('OC31', 'reposicao');
  perform pg_temp.triar_lote(v, 'LB', 'OC31-T2', 10, 10, 0, 'OC31-T1');
  perform pg_temp.igual('aceite num lote, reposicao no outro', public.aceitas_sem_aprovacao(v) || ' ' || (pg_temp.encerrar(v) ->> 'valor_devido'), '10 900.00');
  v := pg_temp.dois_lotes('OC32', 'OC33'); perform pg_temp.resolver('OC32', 'abatimento', 30); perform pg_temp.resolver('OC33', 'abatimento', 50);
  perform pg_temp.triar_lote(v, 'LA', 'OC32-T2', 10, 10, 0, 'OC32-T1');
  perform pg_temp.igual('dois aceites, um aprovado', pg_temp.encerrar(v) ->> 'valor_devido', '870.00');
  -- O Estoque aprova 6 das 10: o desconto fica na proporcao.
  v := pg_temp.ordem(50); perform pg_temp.triar_lote(v, 'LA', 'OC34-T1', 90, 100, 10); perform pg_temp.estoki(v, 'OC34', 10, '{"quantidade_recusada":10,"estoki_lote_id":"LA"}', now());
  perform pg_temp.resolver('OC34', 'abatimento', 50); perform pg_temp.triar_lote(v, 'LA', 'OC34-T2', 6, 10, 4, 'OC34-T1');
  perform pg_temp.igual('aprovou 6 de 10', public.aceitas_sem_aprovacao(v) || ' ' || (pg_temp.encerrar(v) ->> 'valor_devido'), '4 930.00');
  perform pg_temp.igual('desconto proporcional avisado', (select (o.dados ->> 'valor_abatimento')::numeric::numeric(10,2)::text from public.outbox o where o.chave_unica = 'ocorrencia:OC34:resolvida:r2'), '30.00');
  -- Sem o lote, com outra ocorrencia na ordem: nao adivinha, mantem o desconto e avisa.
  v := pg_temp.dois_lotes('OC35', 'OC36', false); perform pg_temp.resolver('OC35', 'abatimento', 50); perform pg_temp.resolver('OC36', 'reposicao');
  perform pg_temp.triar_lote(v, 'LB', 'OC36-T2', 10, 10, 0, 'OC36-T1');
  perform pg_temp.igual('sem lote', pg_temp.encerrar(v) ->> 'valor_devido', '850.00');
  perform pg_temp.igual('sem lote avisa', pg_temp.conferir('OC35'), '1');
  -- Nenhuma aprovacao: nao ha o que adivinhar, o desconto cai.
  v := pg_temp.dois_lotes('OC37', 'OC38', false); perform pg_temp.resolver('OC37', 'abatimento', 50); perform pg_temp.resolver('OC38', 'reposicao');
  perform pg_temp.igual('sem lote e sem aprovacao', (pg_temp.encerrar(v) ->> 'valor_devido') || ' ' || pg_temp.conferir('OC37'), '800.00 0');
  -- Duas triagens reprovadas no MESMO lote, as duas aceitas, e o Estoque aprova so uma: nao adivinha.
  v := pg_temp.mesmo_lote('OC40', 'OC41'); perform pg_temp.resolver('OC40', 'abatimento', 30); perform pg_temp.resolver('OC41', 'abatimento', 50);
  perform pg_temp.triar_lote(v, 'LA', 'OC40-T2', 10, 10, 0, 'OC40-T1');
  perform pg_temp.igual('mesmo lote, uma aprovada', public.aceitas_sem_aprovacao(v) || ' ' || (pg_temp.encerrar(v) ->> 'valor_devido'), '10 820.00');
  perform pg_temp.igual('mesmo lote avisa nas duas', pg_temp.conferir('OC40') || pg_temp.conferir('OC41'), '11');
  -- Aprovadas as duas: paga com os dois descontos, sem aviso.
  v := pg_temp.mesmo_lote('OC42', 'OC43'); perform pg_temp.resolver('OC42', 'abatimento', 30); perform pg_temp.resolver('OC43', 'abatimento', 50);
  perform pg_temp.triar_lote(v, 'LA', 'OC42-T2', 10, 10, 0, 'OC42-T1'); perform pg_temp.triar_lote(v, 'LA', 'OC43-T2', 10, 10, 0, 'OC43-T1');
  perform pg_temp.igual('mesmo lote, as duas aprovadas', public.aceitas_sem_aprovacao(v) || ' ' || pg_temp.saldo(v)
    || ' ' || (select bool_and(d.certo)::text from public.descontos_da_compra(v) d), '0 aprovado 420.00 true');
  -- A segunda foi aceita depois da aprovacao: a hora do aceite nao diz de quem foi a aprovacao. Segura e avisa.
  v := pg_temp.mesmo_lote('OC44', 'OC45'); perform pg_temp.resolver('OC44', 'abatimento', 30);
  perform pg_temp.triar_lote(v, 'LA', 'OC44-T2', 10, 10, 0, 'OC44-T1'); perform pg_temp.resolver('OC45', 'abatimento', 50);
  perform pg_temp.igual('aceita depois', public.aceitas_sem_aprovacao(v) || ' ' || (pg_temp.encerrar(v) ->> 'valor_devido') || ' ' || pg_temp.conferir('OC44') || pg_temp.conferir('OC45'), '10 820.00 11');
  -- Reprovada e falta no mesmo lote: a falta nao passa por nova triagem e nao deixa duvida.
  v := pg_temp.ordem(50); perform pg_temp.triar_lote(v, 'LA', 'OC46-T1', 80, 90, 10); perform pg_temp.estoki(v, 'OC46', 10, '{"quantidade_recusada":10,"estoki_lote_id":"LA"}', now());
  perform pg_temp.estoki(v, 'OC47', 10, '{"quantidade_em_falta":10,"estoki_lote_id":"LA"}', now());
  perform pg_temp.resolver('OC46', 'abatimento', 50); perform pg_temp.resolver('OC47', 'reposicao'); perform pg_temp.triar_lote(v, 'LA', 'OC46-T2', 6, 10, 4, 'OC46-T1');
  perform pg_temp.igual('falta no mesmo lote', (pg_temp.encerrar(v) ->> 'valor_devido') || ' ' || pg_temp.conferir('OC46'), '830.00 0');

  -- Reposicao aprovada: o Estoki manda zero com o motivo, e a ocorrencia se resolve sozinha.
  v := pg_temp.ordem(50); perform pg_temp.triar(v, 'T1', 90, 100, 10); perform pg_temp.estoki(v, 'OC21', 10, '{"quantidade_recusada":10}', now() - interval '2 hours');
  perform pg_temp.triar(v, 'T2', 10, 10, 0, 'T1');
  perform pg_temp.igual('aprovada, mas a ocorrencia segura', public.saldo_retido_por(v), 'ocorrencia_aberta');
  r := pg_temp.estoki(v, 'OC21', 0, '{"zerada_por":"reposicao_aprovada"}', now() - interval '1 hour');
  perform pg_temp.igual('resolveu sozinha', concat_ws(' ', r ->> 'aberta', pg_temp.saldo(v), (select concat_ws(' ', o.desfecho, o.resolucao_automatica, o.resolvida_por is null) from public.pedido_ocorrencias o where o.ocorrencia_id = 'OC21'),
    (select concat_ws(' ', o.dados ->> 'desfecho', o.dados ? 'valor_abatimento', (o.dados ->> 'resolvida_em')::timestamptz > now() - interval '1 hour') from public.outbox o where o.chave_unica = 'ocorrencia:OC21:resolvida')),
    'false aprovado 500.00 reposicao t t reposicao f t');
  perform pg_temp.igual('sem alerta sobrando', (select count(*)::text from public.system_alerts where metadata ->> 'ocorrencia_id' = 'OC21' and resolved_at is null), '0');
  -- Zero sem motivo, com desconto registrado, ou depois de uma pessoa resolver: nao resolve sozinha.
  v := pg_temp.ordem(50); perform pg_temp.estoki(v, 'OC22', 10, '{}', now() - interval '3 hours');
  r := pg_temp.estoki(v, 'OC22', 0, '{}', now() - interval '2 hours'); perform pg_temp.igual('zero sem motivo', r ->> 'aberta', 'true');
  r := pg_temp.estoki(v, 'OC22', 0, '{"zerada_por":"chegada"}', now() - interval '1 hour'); perform pg_temp.igual('zero de novo, agora com motivo', r ->> 'aberta', 'false');
  perform pg_temp.estoki(v, 'OC23', 5, '{}', now() - interval '3 hours'); perform pg_temp.resolver('OC23', 'abatimento', 20);
  perform pg_temp.estoki(v, 'OC23', 6, '{}', now() + interval '1 hour');
  r := pg_temp.estoki(v, 'OC23', 0, '{"zerada_por":"recontagem"}', now() + interval '2 hours'); perform pg_temp.igual('com desconto', r ->> 'aberta', 'true');
  perform pg_temp.resolver('OC23', 'aceito_sem_ajuste');
  r := pg_temp.estoki(v, 'OC23', 1, '{}', now() + interval '3 hours'); perform pg_temp.resolver('OC23', 'aceito_sem_ajuste');
  r := pg_temp.estoki(v, 'OC23', 0, '{"zerada_por":"recontagem"}', now() + interval '4 hours'); perform pg_temp.igual('ja resolvida por pessoa', r ->> 'aberta', 'true');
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
  perform pg_temp.igual('zerou', pg_temp.saldo(v), 'aprovado 0.00');
  perform pg_temp.igual('a recuperar', (select metadata ->> 'valor_a_recuperar' from public.system_alerts where alert_type = 'compra_valor_a_recuperar' and metadata ->> 'pedido_id' = v::text), '100.00');

  -- Devolucao depois de tudo aprovado: retem, e o encerramento paga so o que ficou.
  v := pg_temp.ordem(50); perform pg_temp.abrir(v, 'OC7', 10); perform pg_temp.triar(v, 'T1', 100, 100, 0);
  r := pg_temp.resolver('OC7', 'devolucao');  -- tudo aprovado: nao ha o que perguntar
  perform pg_temp.igual('devolvidas retem', (r ->> 'saldo_retido_por') || ' ' || pg_temp.saldo(v), 'peca_devolvida pendente 500.00');
  r := pg_temp.encerrar(v);
  perform pg_temp.igual('paga 90', (r ->> 'quantidade_final') || ' ' || pg_temp.saldo(v), '90 aprovado 400.00');
  -- O Estoki corrige para 15 depois do encerramento: reabre, retem, avisa, e so as 5 novas descontam.
  r := pg_temp.abrir(v, 'OC7', 15, now() + interval '1 hour');
  perform pg_temp.igual('reabriu', (r ->> 'aberta') || ' ' || public.saldo_retido_por(v) || ' ' || (select parcela_retida_em is not null from public.pagamentos where pedido_id = v and gatilho = 'triagem_aprovada')
    || ' ' || (select count(*) from public.system_alerts where alert_type = 'ocorrencia_reaberta' and metadata ->> 'ocorrencia_id' = 'OC7'), 'true ocorrencia_aberta true 1');
  perform pg_temp.igual('historico', (select historico #>> '{0,desfecho}' || ' ' || (historico #>> '{0,quantidade}')::numeric::int from public.pedido_ocorrencias where ocorrencia_id = 'OC7'), 'devolucao 10');
  perform pg_temp.resolver('OC7', 'devolucao', null, false);
  perform pg_temp.igual('so as 5 novas', pg_temp.saldo(v) || ' ' || (select o.dados ->> 'valor_abatimento' from public.outbox o where o.chave_unica = 'ocorrencia:OC7:resolvida:r2')
    || ' ' || (select valor_devido from public.pedidos where id = v), 'aprovado 350.00 50.00 850.00');
  -- Corrige para 12: o desconto acompanha. Para 8, menos do que saiu no encerramento: Compras e avisada.
  perform pg_temp.abrir(v, 'OC7', 12, now() + interval '2 hours'); perform pg_temp.resolver('OC7', 'devolucao');
  perform pg_temp.igual('corrigida para 12', pg_temp.saldo(v) || ' ' || (select o.dados ->> 'valor_abatimento' from public.outbox o where o.chave_unica = 'ocorrencia:OC7:resolvida:r3'), 'aprovado 380.00 20.00');
  perform pg_temp.abrir(v, 'OC7', 8, now() + interval '3 hours'); perform pg_temp.resolver('OC7', 'devolucao');
  perform pg_temp.igual('corrigida para 8', pg_temp.saldo(v) || ' ' || (select o.dados ->> 'valor_abatimento' from public.outbox o where o.chave_unica = 'ocorrencia:OC7:resolvida:r4')
    || ' ' || (select count(*) || ' ' || max(metadata ->> 'pecas')::numeric::int from public.system_alerts where alert_type = 'compra_encerrada_descontou_a_mais'), 'aprovado 400.00 0 1 2');

  -- As reprovadas devolvidas nao descontam duas vezes; corrigidas para 12, so as 2 aprovadas descontam.
  v := pg_temp.ordem(50); perform pg_temp.triar(v, 'T1', 90, 100, 10); perform pg_temp.abrir(v, 'OC8', 10);
  perform pg_temp.igual('tem de dizer se ja eram reprovadas', pg_temp.resolver('OC8', 'devolucao') #>> '{}', 'falta_resposta');
  perform pg_temp.resolver('OC8', 'devolucao', null, true);
  perform pg_temp.igual('reprovadas devolvidas', pg_temp.encerrar(v) ->> 'valor_devido', '900.00');
  perform pg_temp.abrir(v, 'OC8', 12, now() + interval '1 hour'); perform pg_temp.resolver('OC8', 'devolucao', null, true);
  perform pg_temp.igual('10 reprovadas e 2 aprovadas', (select valor_devido::text from public.pedidos where id = v), '880.00');
  -- Encerrada com 90, e so depois chega a ocorrencia das 10 reprovadas.
  v := pg_temp.ordem(50); perform pg_temp.triar(v, 'T1', 90, 100, 10); perform pg_temp.encerrar(v);
  perform pg_temp.abrir(v, 'OC9', 10); perform pg_temp.resolver('OC9', 'devolucao', null, true);
  perform pg_temp.igual('reprovadas depois de encerrar', (select valor_devido::text from public.pedidos where id = v) || ' ' || (select trim_scale((o.dados ->> 'valor_abatimento')::numeric)::text from public.outbox o where o.chave_unica = 'ocorrencia:OC9:resolvida'), '900.00 0');
  -- 10 reprovadas sem reposicao e, depois, 5 aprovadas devolvidas.
  v := pg_temp.ordem(50); perform pg_temp.triar(v, 'T1', 90, 100, 10); perform pg_temp.abrir(v, 'OC12', 5); perform pg_temp.resolver('OC12', 'devolucao', null, false);
  perform pg_temp.igual('reprovadas e devolvidas', pg_temp.encerrar(v) ->> 'valor_devido', '850.00');
  -- Dizer "ja reprovadas" quando tudo foi aprovado nao tira a devolucao da conta.
  v := pg_temp.ordem(50); perform pg_temp.triar(v, 'T1', 100, 100, 0); perform pg_temp.abrir(v, 'OC13', 10); perform pg_temp.resolver('OC13', 'devolucao', null, true);
  perform pg_temp.igual('resposta que nao confere', public.saldo_retido_por(v) || ' ' || (pg_temp.encerrar(v) ->> 'valor_devido'), 'peca_devolvida 900.00');

  v := pg_temp.ordem(50); perform pg_temp.abrir(v, 'OC10', null);
  perform pg_temp.igual('devolucao sem quantidade', pg_temp.resolver('OC10', 'devolucao', null, false) #>> '{}', 'quantidade_desconhecida');
  perform pg_temp.abrir(v, 'OC14', 500);
  perform pg_temp.igual('mais do que a ordem', pg_temp.resolver('OC14', 'devolucao', null, false) #>> '{}', 'quantidade_maior_que_a_ordem');

  -- O valor digitado substitui o anterior; reposicao mantem o desconto e avisa; Compras tira, e a parcela volta.
  v := pg_temp.ordem(50); perform pg_temp.triar(v, 'T1', 100, 100, 0); perform pg_temp.abrir(v, 'OC15', 5); perform pg_temp.resolver('OC15', 'abatimento', 100);
  perform pg_temp.abrir(v, 'OC15', 8, now() + interval '1 hour'); perform pg_temp.resolver('OC15', 'abatimento', 50);
  perform pg_temp.igual('desconto substitui', pg_temp.saldo(v) || ' ' || (select o.dados ->> 'valor_abatimento' from public.outbox o where o.chave_unica = 'ocorrencia:OC15:resolvida:r2'), 'aprovado 450.00 50.00');
  perform pg_temp.abrir(v, 'OC15', 9, now() + interval '2 hours'); perform pg_temp.resolver('OC15', 'reposicao');
  perform pg_temp.igual('desconto mantido', pg_temp.saldo(v) || ' ' || (select o.dados ->> 'valor_abatimento' from public.outbox o where o.chave_unica = 'ocorrencia:OC15:resolvida:r3')
    || ' ' || (select count(*) from public.system_alerts where alert_type = 'ocorrencia_desconto_mantido' and metadata ->> 'ocorrencia_id' = 'OC15'), 'aprovado 450.00 50.00 1');
  update public.user_roles set role = 'finance' where user_id = v_uid;
  perform pg_temp.igual('financeiro nao tira', pg_temp.tirar('OC15') #>> '{}', 'sem_permissao');
  update public.user_roles set role = 'buyer' where user_id = v_uid;
  perform pg_temp.igual('tirar pede motivo', pg_temp.tirar('OC15', ' ') #>> '{}', 'motivo_obrigatorio');
  perform pg_temp.tirar('OC15');
  perform pg_temp.igual('desconto tirado', pg_temp.saldo(v) || ' ' || (select (o.dados ->> 'desfecho') || ' ' || (o.dados ->> 'valor_abatimento') from public.outbox o where o.chave_unica = 'ocorrencia:OC15:resolvida:r4')
    || ' ' || (select count(*) from public.system_alerts where alert_type = 'ocorrencia_desconto_mantido' and metadata ->> 'ocorrencia_id' = 'OC15' and resolved_at is null), 'aprovado 500.00 reposicao 0 0');
  perform pg_temp.igual('nao ha mais o que tirar', pg_temp.tirar('OC15') #>> '{}', 'sem_desconto');
  -- Desconto trocado por devolucao: a peca sai da conta no encerramento, sem descontar duas vezes.
  v := pg_temp.ordem(50); perform pg_temp.triar(v, 'T1', 100, 100, 0); perform pg_temp.abrir(v, 'OC18', 5); perform pg_temp.resolver('OC18', 'abatimento', 100);
  perform pg_temp.abrir(v, 'OC18', 8, now() + interval '1 hour'); perform pg_temp.resolver('OC18', 'devolucao');
  perform pg_temp.igual('desconto virou devolucao', pg_temp.encerrar(v) ->> 'valor_devido', '920.00');

  -- O Estoki mudou as 10h, Compras resolveu as 11h e o aviso chegou ao meio-dia: reabre assim mesmo.
  v := pg_temp.ordem(50); perform pg_temp.abrir(v, 'OC16', 10, now() - interval '3 hours'); perform pg_temp.resolver('OC16', 'reposicao');
  perform pg_temp.igual('aviso que atrasou no caminho', pg_temp.abrir(v, 'OC16', 15, now() - interval '1 hour') ->> 'aberta', 'true');
  -- Zerada depois de devolvida: reabre e avisa, como no Finance.
  v := pg_temp.ordem(50); perform pg_temp.abrir(v, 'OC17', 10); perform pg_temp.resolver('OC17', 'devolucao', null, false);
  r := pg_temp.abrir(v, 'OC17', 0, now() + interval '1 hour');
  perform pg_temp.igual('zerada depois', (r ->> 'aberta') || ' ' || (select count(*) from public.system_alerts where alert_type = 'ocorrencia_reaberta' and metadata ->> 'ocorrencia_id' = 'OC17'), 'true 1');

  -- Desconto e de Compras; o Financeiro encerra sem desconto.
  update public.user_roles set role = 'finance' where user_id = v_uid;
  perform pg_temp.igual('financeiro nao desconta', pg_temp.resolver('OC10', 'abatimento', 10) #>> '{}', 'sem_permissao');
  perform pg_temp.igual('financeiro encerra', pg_temp.resolver('OC10', 'aceito_sem_ajuste') ->> 'repetido', 'false');
  update public.user_roles set role = 'buyer' where user_id = v_uid;
  -- Ocorrencia aberta sem quantidade avisa Compras; o mesmo numero em outra ordem e recusado.
  perform pg_temp.igual('sem quantidade', (select count(*)::text from public.system_alerts where alert_type = 'ocorrencia_sem_quantidade' and metadata ->> 'ocorrencia_id' = 'OC10'), '1');
  begin
    perform pg_temp.abrir(pg_temp.ordem(50), 'OC10', 77, now() + interval '2 hours');
    raise exception 'aceitou o numero de outra ordem';
  exception when invalid_parameter_value then null; end;

  -- Desconto dado no total da ordem (R$ 950 por 100 pecas de R$ 10): o preco pago e 9,50.
  v := pg_temp.ordem(50, false, '[[100, 10]]', 950); perform pg_temp.triar(v, 'T1', 90, 100, 10);
  r := pg_temp.encerrar(v);
  perform pg_temp.igual('desconto no total', (r ->> 'valor_devido') || ' ' || trim_scale((pg_temp.aviso(v) ->> 'preco_unitario')::numeric), '855.00 9.5');
  -- Devolucao em ordem encerrada que nao deve mais nada leva valor zero.
  v := pg_temp.ordem(50, false); perform pg_temp.encerrar(v); perform pg_temp.abrir(v, 'OC11', 2); perform pg_temp.resolver('OC11', 'devolucao', null, false);
  perform pg_temp.igual('devolucao com valor zero', (select trim_scale((o.dados ->> 'valor_abatimento')::numeric)::text from public.outbox o where o.chave_unica = 'ocorrencia:OC11:resolvida'), '0');

  -- Juro pago nao e mercadoria: resolver sem desconto nao mexe na parcela.
  v := pg_temp.ordem(50); update public.pagamentos set valor_pago = 510 where pedido_id = v and gatilho = 'entrada';
  perform pg_temp.triar(v, 'T1', 100, 100, 0); perform pg_temp.abrir(v, 'OC24', 5); perform pg_temp.resolver('OC24', 'reposicao');
  perform pg_temp.igual('juro nao vira desconto', pg_temp.saldo(v), 'aprovado 500.00');
  -- Desconto tirado depois de o saldo estar agendado: ninguem muda a parcela, mas alguem fica sabendo.
  v := pg_temp.ordem(50); perform pg_temp.triar(v, 'T1', 100, 100, 0); perform pg_temp.abrir(v, 'OC25', 5); perform pg_temp.resolver('OC25', 'abatimento', 100);
  update public.pagamentos set status = 'agendado' where pedido_id = v and gatilho = 'triagem_aprovada';
  perform pg_temp.tirar('OC25');
  perform pg_temp.igual('falta pagar', pg_temp.saldo(v) || ' ' || (select metadata ->> 'valor' from public.system_alerts where alert_type = 'compra_falta_pagar' and metadata ->> 'pedido_id' = v::text and resolved_at is null), 'agendado 400.00 100.00');
  -- Ocorrencia mista: 15 pecas, 10 ainda reprovadas. Espera o Estoque aprovar as 10.
  v := pg_temp.ordem(50); perform pg_temp.triar(v, 'T1', 90, 100, 10); perform pg_temp.abrir(v, 'OC26', 15);
  perform pg_temp.igual('mista espera as reprovadas', pg_temp.resolver('OC26', 'abatimento', 150) ->> 'aguarda_aprovacao_de', '10');

  -- A mesma ocorrencia de novo: vale a mais recente; zero avisa Compras, sem encerrar.
  v := pg_temp.ordem(50); perform pg_temp.abrir(v, 'OC6', 10, now());
  perform pg_temp.abrir(v, 'OC6', 4, now() + interval '2 hours');
  perform pg_temp.abrir(v, 'OC6', 8, now() + interval '1 hour');
  perform pg_temp.igual('quantidade corrigida', (select trunc(quantidade_divergente)::text from public.pedido_ocorrencias where ocorrencia_id = 'OC6'), '4');
  perform pg_temp.abrir(v, 'OC6', 0, now() + interval '3 hours'); perform pg_temp.abrir(v, 'OC6', 0, now() + interval '4 hours');
  perform pg_temp.igual('zero avisa uma vez e nao encerra', (select count(*) || ' ' || public.ocorrencias_abertas_do_pedido(v) from public.system_alerts where alert_type = 'ocorrencia_sem_divergencia' and metadata ->> 'ocorrencia_id' = 'OC6'), '1 1');

  if has_function_privilege('authenticated', 'public.compra_recalcular(uuid,uuid)', 'execute') or has_function_privilege('service_role', 'public.compra_recalcular(uuid,uuid)', 'execute')
     or has_function_privilege('authenticated', 'public.ocorrencia_publicar_resolvida(uuid,boolean)', 'execute') or has_function_privilege('anon', 'public.tirar_desconto_da_ocorrencia(uuid,text)', 'execute')
     or has_function_privilege('anon', 'public.fechar_ocorrencia_fornecedor(uuid,text,text,numeric,boolean)', 'execute')
     or to_regprocedure('public.fechar_ocorrencia_fornecedor(uuid,text)') is not null then raise exception 'permissao sobrando'; end if;
  raise notice 'ocorrencia_resolvida: todas as assercoes passaram';
end $$;
rollback;
