-- O valor devido nao pode depender da ordem em que os avisos chegam. Cada cenario roda em TODAS as
-- ordens possiveis e e comparado com o gabarito e com a conta do Finance:
--   total - pecas nao pagas x preco - ultimo desconto publicado de cada ocorrencia.
-- Ordem de 100 pecas a R$ 10, sinal de 50% pago. Os horarios do Estoki sao fixos; so muda a chegada.
-- Cenario com muitas ordens roda uma amostra espalhada de `maximo`; `-v maximo=0` roda todas.
\if :{?maximo} \else \set maximo 40 \endif
begin;
select set_config('prova.maximo', :'maximo', true) \g /dev/null
create function pg_temp.papel(p text) returns void language sql as $$ select set_config('request.jwt.claims', json_build_object('role', p)::text, true) $$;
create function pg_temp.ordem() returns uuid language plpgsql as $$
declare v uuid := gen_random_uuid(); f uuid := gen_random_uuid(); v_ten uuid := (select id from public.tenants);
begin
  insert into public.fornecedores (id, razao_social) values (f, 'Fornecedor TESTE');
  insert into public.pedidos (id, numero, fornecedor_id, status, tenant_id, valor_total) values (v, 'OC-' || left(v::text, 8), f, 'em_transito', v_ten, 1000);
  insert into public.pedido_itens (pedido_id, quantidade, valor_unitario, tenant_id) values (v, 100, 10, v_ten);
  perform public.registrar_pedido_pagamento(v, '[{"percentual":50,"gatilho":"entrada"},{"percentual":50,"gatilho":"triagem_aprovada"}]', 'diaria', null, null, null, null);
  update public.pagamentos set status = 'aprovado' where pedido_id = v and gatilho = 'entrada';
  update public.pagamentos set status = 'pago', valor_pago = valor where pedido_id = v and gatilho = 'entrada';
  return v;
end $$;
create function pg_temp.resolver(p_oc text, p_desfecho text, p_valor numeric default null) returns text language plpgsql as $$
declare r jsonb;
begin
  perform pg_temp.papel('authenticated');
  r := public.fechar_ocorrencia_fornecedor((select o.id from public.pedido_ocorrencias o where o.ocorrencia_id = p_oc), 'combinado', p_desfecho, p_valor, true);
  perform pg_temp.papel('service_role');
  return case when (r ->> 'repetido')::boolean then 'repetido' else 'ok' end;
exception when others then perform pg_temp.papel('service_role'); return split_part(sqlerrm, ':', 1);
end $$;
-- T triagem, O aviso da ocorrencia, D decisao de Compras, E encerra a ordem (se ainda houver o que encerrar).
create function pg_temp.passo(p_ped uuid, p_x text, p jsonb) returns void language plpgsql as $$
declare v_quando timestamptz := now() - interval '1 day' + make_interval(mins => coalesce((p ->> 'min')::int, 0)); v_ids jsonb := jsonb_build_object('supply_pedido_compra_id', p_ped); r text; v_oc record;
begin
  case p ->> 'a'
  when 'T' then
    perform public.registrar_triagem_ok(gen_random_uuid(), 'estoki', v_quando, v_ids, jsonb_strip_nulls(jsonb_build_object('estoki_triagem_id', p_x || (p ->> 'id'), 'triagem_origem_id', p_x || (p ->> 'origem'),
      'triagem_raiz_id', p_x || (p ->> 'raiz'), 'estoki_lote_id', p ->> 'lote', 'resultado', 'x', 'liberacao', 'parcial', 'quantidade_aprovada', p -> 'apr', 'quantidade_recebida', p -> 'rec', 'quantidade_reprovada', p -> 'rep')));
  when 'O' then
    perform public.registrar_ocorrencia_aberta(gen_random_uuid(), 'estoki', v_quando, v_ids, jsonb_build_object('ocorrencia_id', p_x || (p ->> 'oc'), 'motivo', 'x', 'quantidade_divergente', p -> 'qtd') || coalesce(p -> 'mais', '{}'));
  when 'D' then
    r := pg_temp.resolver(p_x || (p ->> 'oc'), p ->> 'desfecho', (p ->> 'valor')::numeric);
    if r = 'desconto_sobre_falta' then r := pg_temp.resolver(p_x || (p ->> 'oc'), 'reposicao'); end if;
    if r <> 'ok' then raise exception 'decisao recusada: %', r; end if;
  when 'E' then
    for v_oc in select o.ocorrencia_id from public.pedido_ocorrencias o where o.pedido_id = p_ped and o.resolvida_em is null loop
      r := pg_temp.resolver(v_oc.ocorrencia_id, 'aceito_sem_ajuste'); if r <> 'ok' then raise exception 'nao resolveu a reaberta: %', r; end if;
    end loop;
    if public.saldo_retido_por(p_ped) is not null then
      perform pg_temp.papel('authenticated'); perform public.encerrar_compra(p_ped, 'Fornecedor sem estoque para repor'); perform pg_temp.papel('service_role');
    end if;
  end case;
end $$;

create temp table cenario (nome text, devido numeric, avisos int, passos jsonb);
insert into cenario values
('1 aprovada antes ou depois do desconto; faltam 5', 900, 0, '[{"a":"T","id":"T1","lote":"LA","apr":85,"rec":95,"rep":10,"min":1},{"a":"O","oc":"A","qtd":10,"mais":{"quantidade_recusada":10,"estoki_lote_id":"LA"},"min":2},
  {"a":"T","id":"T2","lote":"LA","apr":10,"rec":10,"rep":0,"origem":"T1","min":3},{"a":"D","oc":"A","desfecho":"abatimento","valor":50,"apos":[2]},{"a":"O","oc":"A","qtd":0,"mais":{"zerada_por":"reposicao_aprovada"},"min":4},{"a":"E","apos":[1,2,3,4,5]}]'),
('2a mesmo lote, aprovada a de 50', 850, 0, '[{"a":"T","id":"T1","lote":"LA","apr":40,"rec":100,"rep":10,"min":1},{"a":"T","id":"T9","lote":"LA","apr":40,"rec":100,"rep":10,"min":1},{"a":"O","oc":"T1","qtd":10,"mais":{"quantidade_recusada":10,"estoki_lote_id":"LA"},"min":2},
  {"a":"O","oc":"T9","qtd":10,"mais":{"quantidade_recusada":10,"estoki_lote_id":"LA"},"min":2},{"a":"T","id":"T2","lote":"LA","apr":10,"rec":10,"rep":0,"origem":"T1","min":3},{"a":"D","oc":"T1","desfecho":"abatimento","valor":50,"apos":[3]},
  {"a":"D","oc":"T9","desfecho":"abatimento","valor":30,"apos":[4]},{"a":"E","apos":[1,2,3,4,5,6,7]}]'),
('2b mesmo lote, aprovada a de 30', 870, 0, '[{"a":"T","id":"T1","lote":"LA","apr":40,"rec":100,"rep":10,"min":1},{"a":"T","id":"T9","lote":"LA","apr":40,"rec":100,"rep":10,"min":1},{"a":"O","oc":"T1","qtd":10,"mais":{"quantidade_recusada":10,"estoki_lote_id":"LA"},"min":2},
  {"a":"O","oc":"T9","qtd":10,"mais":{"quantidade_recusada":10,"estoki_lote_id":"LA"},"min":2},{"a":"T","id":"T2","lote":"LA","apr":10,"rec":10,"rep":0,"origem":"T9","min":3},{"a":"D","oc":"T1","desfecho":"abatimento","valor":50,"apos":[3]},
  {"a":"D","oc":"T9","desfecho":"abatimento","valor":30,"apos":[4]},{"a":"E","apos":[1,2,3,4,5,6,7]}]'),
('2c mesmo lote, sem dizer de qual triagem: segura os dois e avisa', 820, 2, '[{"a":"T","id":"T1","lote":"LA","apr":40,"rec":100,"rep":10,"min":1},{"a":"T","id":"T9","lote":"LA","apr":40,"rec":100,"rep":10,"min":1},{"a":"O","oc":"A","qtd":10,"mais":{"quantidade_recusada":10,"estoki_lote_id":"LA"},"min":2},
  {"a":"O","oc":"B","qtd":10,"mais":{"quantidade_recusada":10,"estoki_lote_id":"LA"},"min":2},{"a":"T","id":"T2","lote":"LA","apr":10,"rec":10,"rep":0,"origem":"T1","min":3},{"a":"D","oc":"A","desfecho":"abatimento","valor":50,"apos":[3]},
  {"a":"D","oc":"B","desfecho":"abatimento","valor":30,"apos":[4]},{"a":"E","apos":[1,2,3,4,5,6,7]}]'),
('3 desconto sobre 10 que faltaram, dito antes ou depois', 900, 0, '[{"a":"T","id":"T1","lote":"LA","apr":90,"rec":90,"rep":0,"min":1},{"a":"O","oc":"A","qtd":10,"min":2},{"a":"O","oc":"A","qtd":10,"mais":{"quantidade_em_falta":10},"min":3},
  {"a":"D","oc":"A","desfecho":"abatimento","valor":100,"apos":[2]},{"a":"E","apos":[1,2,4]}]'),
('4a ocorrencia so depois de a ordem encerrar', 900, 0, '[{"a":"T","id":"T1","lote":"LA","apr":90,"rec":100,"rep":10,"min":1},{"a":"E","apos":[1]},{"a":"O","oc":"T1","qtd":10,"mais":{"quantidade_recusada":10,"estoki_lote_id":"LA"},"min":2,"apos":[2]},
  {"a":"D","oc":"T1","desfecho":"conserto_cobrado","valor":50,"apos":[3]}]'),
('4b a mesma, resolvida antes de encerrar', 900, 0, '[{"a":"T","id":"T1","lote":"LA","apr":90,"rec":100,"rep":10,"min":1},{"a":"O","oc":"T1","qtd":10,"mais":{"quantidade_recusada":10,"estoki_lote_id":"LA"},"min":2},
  {"a":"D","oc":"T1","desfecho":"conserto_cobrado","valor":50,"apos":[2]},{"a":"E","apos":[1,3]}]'),
('5 aprovou 6 de 10 e o Estoki reenviou as 4', 930, 0, '[{"a":"T","id":"T1","lote":"LA","apr":90,"rec":100,"rep":10,"min":1},{"a":"O","oc":"T1","qtd":10,"mais":{"quantidade_recusada":10,"estoki_lote_id":"LA","estoki_triagem_id":"xT1"},"min":2},
  {"a":"T","id":"T2","lote":"LA","apr":6,"rec":10,"rep":4,"origem":"T1","min":3},{"a":"O","oc":"T1","qtd":4,"mais":{"quantidade_recusada":4,"estoki_lote_id":"LA"},"min":4},{"a":"D","oc":"T1","desfecho":"abatimento","valor":50,"apos":[2]},{"a":"E","apos":[1,2,3,4,5]}]'),
('6 aprovadas em tres rodadas, ordem completa', 950, 0, '[{"a":"T","id":"T1","lote":"LA","apr":90,"rec":100,"rep":10,"min":1},{"a":"O","oc":"T1","qtd":10,"mais":{"quantidade_recusada":10,"estoki_lote_id":"LA"},"min":2},{"a":"T","id":"T2","lote":"LA","apr":2,"rec":10,"rep":8,"origem":"T1","min":3},
  {"a":"T","id":"T3","lote":"LA","apr":8,"rec":8,"rep":0,"origem":"T2","min":5},{"a":"D","oc":"T1","desfecho":"abatimento","valor":50,"apos":[2]}]'),
('7 lote todo reprovado: so a ocorrencia e a terceira triagem chegam', 560, 0, '[{"a":"T","id":"T1","lote":"LA","apr":50,"rec":50,"rep":0,"min":1},{"a":"O","oc":"T5","qtd":50,"mais":{"quantidade_recusada":50,"estoki_lote_id":"LB"},"min":2},
  {"a":"T","id":"T7","lote":"LB","apr":10,"rec":50,"rep":40,"origem":"T6","raiz":"T5","min":4},{"a":"D","oc":"T5","desfecho":"abatimento","valor":200,"apos":[2]},{"a":"E","apos":[1,2,3,4]}]'),
('8 dois lotes, um desconto em cada, uma aprovada', 870, 0, '[{"a":"T","id":"T1","lote":"LA","apr":40,"rec":50,"rep":10,"min":1},{"a":"T","id":"T9","lote":"LB","apr":40,"rec":50,"rep":10,"min":1},{"a":"O","oc":"A","qtd":10,"mais":{"quantidade_recusada":10,"estoki_lote_id":"LA"},"min":2},
  {"a":"O","oc":"B","qtd":10,"mais":{"quantidade_recusada":10,"estoki_lote_id":"LB"},"min":2},{"a":"T","id":"T2","lote":"LA","apr":10,"rec":10,"rep":0,"origem":"T1","min":3},{"a":"D","oc":"A","desfecho":"abatimento","valor":30,"apos":[3]},
  {"a":"D","oc":"B","desfecho":"abatimento","valor":50,"apos":[4]},{"a":"E","apos":[1,2,3,4,5,6,7]}]'),
('9 defeito achado em peca aprovada, com reprovada em outra ocorrencia', 860, 0, '[{"a":"T","id":"T1","lote":"LA","apr":90,"rec":100,"rep":10,"min":1},{"a":"O","oc":"T1","qtd":10,"mais":{"quantidade_recusada":10,"estoki_lote_id":"LA"},"min":2},{"a":"O","oc":"B","qtd":3,"mais":{"estoki_lote_id":"LA"},"min":2},
  {"a":"D","oc":"T1","desfecho":"abatimento","valor":50,"apos":[2]},{"a":"D","oc":"B","desfecho":"abatimento","valor":40,"apos":[3]},{"a":"E","apos":[1,2,3,4,5]}]');

do $$
declare c record; o record; v uuid; x text; i int; n int := 0; k int := 0; v_deu numeric; v_finance numeric; v_avisos int; v_uid uuid := gen_random_uuid(); v_ten uuid := gen_random_uuid(); v_passo jsonb;
begin
  insert into public.tenants (id, razao_social) values (v_ten, 'Empresa TESTE');
  insert into public.user_roles (user_id, role) values (v_uid, 'buyer'); insert into public.user_tenants (user_id, tenant_id) values (v_uid, v_ten);
  perform set_config('request.jwt.claim.sub', v_uid::text, true); perform pg_temp.papel('service_role');
  for c in select * from cenario loop
    k := 0;
    for o in with recursive e as (select p.passo, p.n::int n, array(select jsonb_array_elements_text(coalesce(p.passo -> 'apos', '[]'))::int) apos from jsonb_array_elements(c.passos) with ordinality p(passo, n)),
                  ordens as (select '{}'::int[] feitos union all select ordens.feitos || e.n from ordens join e on not e.n = any (ordens.feitos) and e.apos <@ ordens.feitos)
             select feitos from (select feitos, row_number() over (order by feitos) r, count(*) over () total from ordens where cardinality(feitos) = jsonb_array_length(c.passos)) x
              where r % greatest(total / nullif(current_setting('prova.maximo')::int, 0), 1) = 0 order by feitos loop
      n := n + 1; k := k + 1; x := 'S' || n || '-'; v := pg_temp.ordem();
      foreach i in array o.feitos loop
        v_passo := replace((c.passos -> (i - 1))::text, '"xT1"', to_jsonb(x || 'T1')::text)::jsonb;
        begin perform pg_temp.passo(v, x, v_passo);
        exception when others then raise exception '% na ordem %, passo %: %', c.nome, o.feitos, i, sqlerrm; end;
      end loop;
      select coalesce(p.valor_devido, (select sum(g.valor) from public.pagamentos g where g.pedido_id = v and g.status <> 'cancelado')),
             1000 - (100 - coalesce(p.quantidade_final, 100)) * 10 - coalesce((select sum(valor) from (
               select distinct on (b.ids ->> 'supply_pedido_compra_id', b.dados ->> 'ocorrencia_id') coalesce((b.dados ->> 'valor_abatimento')::numeric, 0) valor from public.outbox b
                where b.tipo = 'ocorrencia.resolvida' and b.ids ->> 'supply_pedido_compra_id' = v::text order by b.ids ->> 'supply_pedido_compra_id', b.dados ->> 'ocorrencia_id', (b.dados ->> 'resolvida_em')::timestamptz desc) u), 0)
        into v_deu, v_finance from public.pedidos p where p.id = v;
      select count(*) into v_avisos from public.system_alerts a where a.metadata ->> 'pedido_id' = v::text and a.alert_type = 'compra_encerrada_confira_desconto' and a.resolved_at is null;
      if v_deu is distinct from c.devido or v_finance is distinct from c.devido or v_avisos <> c.avisos then
        raise exception '% na ordem %: devido %, Supply %, Finance %, avisos % (esperava %)', c.nome, o.feitos, c.devido, v_deu, v_finance, v_avisos, c.avisos;
      end if;
    end loop;
    raise notice '% | % ordens de chegada | R$ %', c.nome, k, c.devido;
  end loop;

  -- Reaberta, a ocorrencia nao publica nada: o Finance entenderia que esta resolvida e soltaria o saldo.
  v := pg_temp.ordem(); perform pg_temp.passo(v, 'R-', '{"a":"T","id":"T1","apr":85,"rec":95,"rep":10,"min":1}'); perform pg_temp.passo(v, 'R-', '{"a":"O","oc":"A","qtd":10,"min":2}');
  perform pg_temp.passo(v, 'R-', '{"a":"D","oc":"A","desfecho":"abatimento","valor":50}'); perform pg_temp.passo(v, 'R-', '{"a":"E"}');
  perform pg_temp.passo(v, 'R-', '{"a":"O","oc":"A","qtd":9,"min":3000}'); perform pg_temp.passo(v, 'R-', '{"a":"O","oc":"A","qtd":9,"mais":{"quantidade_em_falta":9},"min":3001}');
  if (select concat_ws(' ', count(*), (select o2.resolvida_em is null and o2.valor_abatimento is null from public.pedido_ocorrencias o2 where o2.ocorrencia_id = 'R-A')) from public.outbox where tipo = 'ocorrencia.resolvida' and dados ->> 'ocorrencia_id' = 'R-A') <> '1 t' then
    raise exception 'reaberta publicou, ou o desconto da falta ficou'; end if;
  -- O Estoki corrige de 5 para 8 as 10h, Compras resolve as 11h sem ter visto, e a correcao chega depois:
  -- o aviso diz ate onde ela tinha visto. Correcao mais velha que chega atrasada nao muda nada.
  v := pg_temp.ordem(); perform pg_temp.passo(v, 'Q-', '{"a":"T","id":"T1","apr":100,"rec":100,"rep":0,"min":1}'); perform pg_temp.passo(v, 'Q-', '{"a":"O","oc":"A","qtd":5,"min":2}');
  perform pg_temp.passo(v, 'Q-', '{"a":"D","oc":"A","desfecho":"abatimento","valor":50}'); perform pg_temp.passo(v, 'Q-', '{"a":"O","oc":"A","qtd":8,"min":10}'); perform pg_temp.passo(v, 'Q-', '{"a":"O","oc":"A","qtd":6,"min":4}');
  if public.saldo_retido_por(v) is distinct from 'ocorrencia_aberta' then raise exception 'a correcao que atrasou nao reabriu'; end if;
  perform pg_temp.passo(v, 'Q-', '{"a":"D","oc":"A","desfecho":"abatimento","valor":80}'); perform pg_temp.passo(v, 'Q-', '{"a":"O","oc":"A","qtd":0,"mais":{"zerada_por":"reposicao_aprovada"},"min":20}');
  if (select string_agg(concat_ws('/', dados ->> 'quantidade_considerada', (dados ->> 'valor_abatimento')::numeric::int), ' ' order by (dados ->> 'resolvida_em')::timestamptz) from public.outbox
       where tipo = 'ocorrencia.resolvida' and dados ->> 'ocorrencia_id' = 'Q-A') is distinct from '5/50 8/80 0/80' then raise exception 'quantidade considerada errada'; end if;
  v := pg_temp.ordem(); perform pg_temp.passo(v, 'N-', '{"a":"O","oc":"A","qtd":null,"min":2}'); perform pg_temp.passo(v, 'N-', '{"a":"D","oc":"A","desfecho":"reposicao"}');
  if (select dados ? 'quantidade_considerada' and dados ->> 'quantidade_considerada' is null from public.outbox where tipo = 'ocorrencia.resolvida' and dados ->> 'ocorrencia_id' = 'N-A') is not true then
    raise exception 'quantidade desconhecida tem de ir nula, e nao sumir'; end if;
  -- O Financeiro nao tira, com uma devolucao, o desconto que Compras combinou.
  v := pg_temp.ordem(); perform pg_temp.passo(v, 'F-', '{"a":"T","id":"T1","apr":100,"rec":100,"rep":0,"min":1}'); perform pg_temp.passo(v, 'F-', '{"a":"O","oc":"A","qtd":5,"min":2}');
  perform pg_temp.passo(v, 'F-', '{"a":"D","oc":"A","desfecho":"abatimento","valor":50}'); perform pg_temp.passo(v, 'F-', '{"a":"O","oc":"A","qtd":6,"min":3000}');
  update public.user_roles set role = 'finance' where user_id = v_uid;
  if pg_temp.resolver('F-A', 'devolucao') <> 'sem_permissao' or pg_temp.resolver('F-A', 'reposicao') <> 'ok' or (select valor_abatimento from public.pedido_ocorrencias where ocorrencia_id = 'F-A') <> 50 then
    raise exception 'o Financeiro derrubou o desconto, ou nao conseguiu encerrar sem mexer nele'; end if;
  raise notice 'ocorrencia_qualquer_ordem: % ordens de chegada, todas no gabarito', n;
end $$;
rollback;
