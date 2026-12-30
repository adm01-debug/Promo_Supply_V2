-- Aceites da 20270112090000. Roda pelo cotacao_fora_do_catalogo.sh.
create function pg_temp.pedir(p_item text, p_rev int, p_extra jsonb default '{}') returns jsonb language sql as $$
  select public.registrar_cotacao_solicitada(gen_random_uuid(), 'gifts', now(),
    jsonb_build_object('gifts_orcamento_id', 'O1', 'gifts_item_id', p_item, 'dp_colaborador_id', 'V1'),
    jsonb_build_object('revisao', p_rev, 'orcamento_numero', 'ORC-7', 'descricao', 'Caixa', 'quantidade', 200) || p_extra) $$;
create function pg_temp.cancelar(p_item text, p_rev int) returns jsonb language sql as $$
  select public.registrar_cotacao_cancelada(gen_random_uuid(), 'gifts', now(),
    jsonb_build_object('gifts_orcamento_id', 'O1', 'gifts_item_id', p_item),
    jsonb_build_object('revisao', p_rev, 'motivo', 'item_removido')) $$;
create function pg_temp.responder(p_item text, p_rev int, p_resposta jsonb) returns jsonb language sql as $$
  select public.responder_pedido_de_cotacao(
    (select id from public.pedidos_de_cotacao where gifts_item_id = p_item and revisao = p_rev), p_resposta) $$;
create function pg_temp.recusa(p_codigo text, p_item text, p_rev int, p_resposta jsonb) returns void language plpgsql as $$
begin
  begin perform pg_temp.responder(p_item, p_rev, p_resposta);
  exception when others then
    if sqlerrm like p_codigo || ':%' then return; end if;
    raise exception 'esperava %, veio %', p_codigo, sqlerrm;
  end;
  raise exception 'esperava %, e foi aceito', p_codigo;
end $$;

do $t$
declare
  c_ok constant jsonb := jsonb_build_object('resultado', 'cotado', 'fornecedor_id', 'f0000000-0000-4000-8000-0000000000c1',
    'custo_unitario', 22.5, 'quantidade_cotada', 200, 'validade_ate', current_date + 30, 'prazo_entrega_dias_uteis', 10,
    'frete_incluso', true, 'ipi_incluso', false, 'gravacao_inclusa', false);
  v jsonb; t record; c text;
begin
  -- Um pedido por revisao; revisao igual ou antiga nao muda nada.
  if (pg_temp.pedir('I1', 1) ->> 'tarefas_criadas')::int <> 1 then raise exception 'revisao 1 sem tarefa'; end if;
  if not (pg_temp.pedir('I1', 1) ->> 'repetido')::boolean then raise exception 'revisao repetida criou pedido'; end if;
  perform pg_temp.pedir('I1', 2, '{"gravacao":{"tecnica":"laser","local":"tampa"}}');
  if not (pg_temp.pedir('I1', 1) ->> 'repetido')::boolean then raise exception 'revisao antiga voltou'; end if;
  select string_agg(revisao || status, ',' order by revisao) into c from public.pedidos_de_cotacao;
  if c <> '1substituido,2aberto' then raise exception 'revisoes: %', c; end if;
  select string_agg(status || ':' || coalesce(resultado, ''), ' | ' order by status) into c
    from public.tarefas where tipo = 'cotar_item_fora_catalogo';
  if c not like 'done:O vendedor mudou o pedido%| todo:' then raise exception 'tarefas da revisao: %', c; end if;
  if not exists (select 1 from public.tarefas where descricao like '%Peça gravada: laser, tampa.%') then
    raise exception 'a tarefa nao diz como a peca vem gravada'; end if;

  -- So Compras, da empresa, com ligacao ao DP.
  perform set_config('teste.empresa', 'a0000000-0000-4000-8000-00000000000a', true),
          set_config('request.jwt.claim.sub', 'aaaaaaaa-0000-4000-8000-000000000001', true),
          set_config('teste.papel', 'finance', true);
  perform pg_temp.recusa('sem_permissao', 'I1', 2, c_ok);
  perform set_config('teste.papel', 'buyer', true), set_config('teste.empresa', 'outra', true);
  perform pg_temp.recusa('sem_permissao', 'I1', 2, c_ok);
  perform set_config('teste.empresa', 'a0000000-0000-4000-8000-00000000000a', true),
          set_config('request.jwt.claim.sub', 'aaaaaaaa-0000-4000-8000-000000000009', true);
  perform pg_temp.recusa('sem_colaborador', 'I1', 2, c_ok);
  perform set_config('request.jwt.claim.sub', 'aaaaaaaa-0000-4000-8000-000000000001', true);

  -- Resposta incompleta nao passa.
  perform pg_temp.recusa('pedido_fechado', 'I1', 1, c_ok);
  perform pg_temp.recusa('fornecedor_sem_singu', 'I1', 2, c_ok || '{"fornecedor_id":"f0000000-0000-4000-8000-0000000000c2"}');
  perform pg_temp.recusa('valor_invalido', 'I1', 2, c_ok || '{"custo_unitario":0}');
  perform pg_temp.recusa('valor_invalido', 'I1', 2, c_ok || '{"custo_unitario":"NaN"}');
  perform pg_temp.recusa('valor_invalido', 'I1', 2, c_ok || '{"quantidade_cotada":"NaN"}');
  perform pg_temp.recusa('valor_invalido', 'I1', 2, c_ok || '{"custo_unitario":"Infinity"}');
  perform pg_temp.recusa('validade_invalida', 'I1', 2, c_ok || jsonb_build_object('validade_ate', current_date - 2));
  perform pg_temp.recusa('falta_detalhe', 'I1', 2, c_ok - 'ipi_incluso');
  if exists (select 1 from public.cotacoes where tipo = 'comercial') then raise exception 'recusa deixou cotacao'; end if;

  -- Resposta certa: cotacao, tarefa fechada e aviso, uma vez so.
  v := pg_temp.responder('I1', 2, c_ok);
  if v ->> 'status' <> 'cotado' then raise exception 'resposta: %', v; end if;
  perform pg_temp.recusa('pedido_fechado', 'I1', 2, c_ok);
  if not exists (select 1 from public.tarefas where status = 'done' and resultado like 'Cotado em COT-%, com Marcenaria.') then
    raise exception 'tarefa nao fechou com o desfecho'; end if;
  select ids, dados into t from public.evento_publicacao_falha where tipo = 'cotacao.respondida';
  if t.ids ->> 'singu_fornecedor_id' <> '51515151-0000-4000-8000-000000000001' or t.ids ->> 'supply_cotacao_id' is null
     or (t.dados ->> 'custo_unitario')::numeric <> 22.5 or (t.dados ->> 'revisao')::int <> 2 then
    raise exception 'aviso ao Gifts: % %', t.ids, t.dados; end if;
  -- A 20270111172000 (uma compra por item), ja' em producao, liga a cotacao respondida a
  -- pedidos_de_cotacao com FK RESTRICT. O esqueleto da E076 nao a tem, e e' ela que prova o
  -- "respondida nao e' apagada": recriada aqui, so' no cluster descartavel.
  if not exists (select 1 from pg_constraint where conname = 'pedidos_de_cotacao_cotacao_id_fkey') then
    alter table public.pedidos_de_cotacao
      add constraint pedidos_de_cotacao_cotacao_id_fkey
      foreign key (cotacao_id) references public.cotacoes(id);
  end if;
  begin
    delete from public.cotacoes where tipo = 'comercial';
    raise exception 'cotacao respondida foi apagada';
  exception when foreign_key_violation then null; end;

  -- Cancelamento: antes do pedido o Gifts repete; depois fecha a tarefa; ja respondido fica.
  if pg_temp.cancelar('I1', 2) ->> 'status' <> 'cotado' then raise exception 'cancelou o que ja estava respondido'; end if;
  begin
    perform pg_temp.cancelar('I9', 1);
    raise exception 'cancelou pedido que nao existe';
  exception when others then if sqlerrm not like 'pedido_desconhecido:%' then raise; end if; end;
  perform pg_temp.pedir('I2', 1);
  perform pg_temp.cancelar('I2', 1);
  perform pg_temp.pedir('I2', 2);
  perform pg_temp.recusa('falta_motivo', 'I2', 2, '{"resultado":"sem_fornecedor"}');
  perform pg_temp.responder('I2', 2, '{"resultado":"sem_fornecedor","motivo":"ninguem faz"}');
  select string_agg(revisao || status, ',' order by revisao) into c from public.pedidos_de_cotacao where gifts_item_id = 'I2';
  if c <> '1cancelado,2sem_fornecedor' then raise exception 'I2: %', c; end if;
  if exists (select 1 from public.tarefas where tipo = 'cotar_item_fora_catalogo' and status <> 'done') then
    raise exception 'sobrou tarefa aberta'; end if;
  if exists (select 1 from public.evento_inbox where processado_em is null) then raise exception 'evento sem carimbo'; end if;
end $t$;

do $t$ begin
  if has_table_privilege('authenticated', 'public.pedidos_de_cotacao', 'INSERT, UPDATE, DELETE, TRUNCATE')
     or has_table_privilege('service_role', 'public.pedidos_de_cotacao', 'INSERT, UPDATE, DELETE, TRUNCATE')
     or has_table_privilege('anon', 'public.pedidos_de_cotacao', 'SELECT')
     or has_function_privilege('authenticated', 'public.registrar_cotacao_solicitada(uuid,text,timestamptz,jsonb,jsonb)', 'EXECUTE')
     or has_function_privilege('authenticated', 'public.registrar_cotacao_cancelada(uuid,text,timestamptz,jsonb,jsonb)', 'EXECUTE')
     or has_function_privilege('anon', 'public.responder_pedido_de_cotacao(uuid,jsonb)', 'EXECUTE') then
    raise exception 'permissao sobrando';
  end if;
end $t$;

-- Regra desligada: erro e nada gravado, para o reenvio criar a tarefa quando ela voltar.
do $t$
declare v_recusou boolean := true;
begin
  update public.regras_tarefa set ativa = false where tipo = 'cotar_item_fora_catalogo';
  begin
    perform pg_temp.pedir('I-SEM-REGRA', 1);
    v_recusou := false;
  exception when others then
    if sqlerrm not like 'tarefa_nao_criada:%' then raise; end if;
  end;
  if not v_recusou then raise exception 'pedido gravado sem tarefa'; end if;
  if exists (select 1 from public.pedidos_de_cotacao where gifts_item_id = 'I-SEM-REGRA') then raise exception 'pedido ficou gravado'; end if;
  update public.regras_tarefa set ativa = true where tipo = 'cotar_item_fora_catalogo';
  if (pg_temp.pedir('I-SEM-REGRA', 1) ->> 'tarefas_criadas')::int <> 1 then raise exception 'o reenvio nao criou a tarefa'; end if;
end $t$;
