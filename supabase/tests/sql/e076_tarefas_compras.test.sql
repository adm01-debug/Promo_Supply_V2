-- Aceites da E076 (20261222120000_promo_tarefas_supply_compras.sql): adocao do
-- promo-tarefas no Supply. Cada bloco que falha derruba o psql (ON_ERROR_STOP).
-- O banco e' descartavel (harness e076_tarefas_compras.sh): nada aqui apaga dado
-- de producao e o cenario criado fica para a reaplicacao da migration provar
-- idempotencia.

-- (a) o que a migration instala -----------------------------------------------------
do $t$
declare v_q uuid; v_linhas int;
begin
  select id into v_q from public.tarefa_quadros where sistema = 'supply' and slug = 'compras';
  if v_q is null then raise exception 'a: quadro supply/compras ausente'; end if;
  select count(*) into v_linhas from public.tarefa_colunas where quadro_id = v_q and ativo;
  if v_linhas <> 6 then raise exception 'a: quadro com % colunas ativas (esperado 6)', v_linhas; end if;
  select count(*) into v_linhas from public.regras_tarefa
   where sistema = 'supply' and ativa and nome in (
     'R-02 Enviar comprovante ao fornecedor pelo Zapp',
     'R-16 Cotar e comprar item do pedido',
     'R-17 Liberar compra do fabricado',
     'R-22 Comunicar OCF ao fornecedor');
  if v_linhas <> 4 then raise exception 'a: % regras ativas (esperado 4)', v_linhas; end if;
  if not exists (select 1 from cron.job where jobname = 'tarefas-varrer-prazos' and active) then
    raise exception 'a: job tarefas-varrer-prazos nao agendado';
  end if;
  if not exists (select 1 from pg_class where oid = 'public.evento_fila_saude'::regclass
                   and 'security_invoker=on' = any(reloptions)) then
    raise exception 'a: evento_fila_saude perdeu o security_invoker';
  end if;
  if exists (select 1 from public.evento_destinos where nome in ('loggi', 'singu') and ativo) then
    raise exception 'a: a E076 ligou um destino que estava desligado';
  end if;
  if not exists (select 1 from public.evento_destinos where nome = 'loggi'
                   and 'compra.coleta_autorizada' = any(tipos)) then
    raise exception 'a: destino loggi sem compra.coleta_autorizada';
  end if;
  if not exists (select 1 from public.evento_destinos where nome = 'estoki'
                   and 'compra.emitida' = any(tipos)) then
    raise exception 'a: destino estoki sem compra.emitida';
  end if;
end $t$;

-- Cenario: fornecedor, comprador, OC, parcela, colaborador com prazo de reclamacao --
insert into public.fornecedores (id, tenant_id, razao_social, singu_company_id,
                                 prazo_reclamacao_dias, marco_inicial, prazo_em_dias_uteis)
values ('f0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-00000000000a',
        'Fornecedor LTP', '55000000-0000-4000-8000-000000000001', 30, 'nf', false),
       ('f0000000-0000-4000-8000-000000000002', 'a0000000-0000-4000-8000-00000000000a',
        'Fornecedor SPOT', '55000000-0000-4000-8000-000000000002', 7, 'nf', true);
insert into public.acesso_usuario (colaborador_id, auth_user_id, email, ativo)
values ('c0000000-0000-4000-8000-000000000001', 'b0000000-0000-4000-8000-000000000001',
        'comprador@promo.test', true);
insert into public.solicitacoes (id, tenant_id, origem_sistema, champions_pedido_id, champions_item_id,
                                quantidade, produto_sku)
values ('50000000-0000-4000-8000-000000000005', 'a0000000-0000-4000-8000-00000000000a',
        'promo_champions', '77000000-0000-4000-8000-000000000077',
        '88000000-0000-4000-8000-000000000088', 10, 'CAN-001');
insert into public.pedidos (id, numero, fornecedor_id, status, comprador_id, tenant_id,
                            valor_total, data_previsao, moeda, solicitacao_id)
values ('d0000000-0000-4000-8000-000000000001', 'OC-E076-1', 'f0000000-0000-4000-8000-000000000001',
        'pendente', 'b0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-00000000000a',
        1000, current_date + 20, 'BRL', '50000000-0000-4000-8000-000000000005'),
       ('d0000000-0000-4000-8000-000000000002', 'OC-E076-2', 'f0000000-0000-4000-8000-000000000002',
        'pendente', 'b0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-00000000000a',
        500, current_date + 10, 'BRL', null);
insert into public.pagamentos (id, numero, pedido_id, fornecedor_id, valor, tenant_id, parcela,
                               gatilho, idempotency_key, status)
values ('e0000000-0000-4000-8000-000000000001', 'PAG-1', 'd0000000-0000-4000-8000-000000000001',
        'f0000000-0000-4000-8000-000000000001', 300, 'a0000000-0000-4000-8000-00000000000a', 1,
        'entrada', 'PAR-1', 'pendente');

-- (b) pagamento.efetuado abre a R-02 no comprador e nada duplica ---------------------
do $t$
declare
  c_ev constant uuid := '11110000-0000-4000-8000-000000000001';
  c_ids constant jsonb := '{"supply_pedido_compra_id":"d0000000-0000-4000-8000-000000000001",
                            "supply_pagamento_id":"e0000000-0000-4000-8000-000000000001",
                            "finance_conta_pagar_id":"99000000-0000-4000-8000-000000000001",
                            "finance_transferencia_id":"99000000-0000-4000-8000-000000000002"}'::jsonb;
  v_dados jsonb := jsonb_build_object('idempotency_key', 'pagamento.efetuado:PAR-1',
    'parcela', 1, 'total_parcelas', 3, 'valor', 300, 'valor_solicitado', 300,
    'data_pagamento', to_char(now() at time zone 'America/Sao_Paulo', 'YYYY-MM-DD'), 'meio', 'pix');
  v_res jsonb; v_t public.tarefas; v_regra uuid;
begin
  select id into v_regra from public.regras_tarefa
   where sistema = 'supply' and nome = 'R-02 Enviar comprovante ao fornecedor pelo Zapp';

  v_res := public.registrar_pagamento_efetuado(c_ev, 'estoki', now(), c_ids, v_dados);
  if (v_res->>'repetido')::boolean then raise exception 'b: 1a chamada marcada repetida: %', v_res; end if;
  if v_res->>'comprovante_id' is null then raise exception 'b: sem comprovante: %', v_res; end if;

  select t.* into v_t from public.tarefas t where t.sistema = 'supply' and t.tipo = 'enviar_comprovante';
  if not found then raise exception 'b: R-02 nao criou tarefa'; end if;
  if v_t.responsavel_id <> 'c0000000-0000-4000-8000-000000000001' then
    raise exception 'b: responsavel % (esperado o comprador)', v_t.responsavel_id; end if;
  if v_t.chave_idempotencia <>
     v_regra::text || ':compra:OC-E076-1:parcela:1:pagamento:e0000000-0000-4000-8000-000000000001' then
    raise exception 'b: chave de idempotencia inesperada: %', v_t.chave_idempotencia; end if;
  if v_t.regra_id <> v_regra or v_t.ref_tipo <> 'pagamento' or v_t.prazo is null then
    raise exception 'b: tarefa com regra/ref/prazo errados (%, %, %)', v_t.regra_id, v_t.ref_tipo, v_t.prazo; end if;

  -- Mesmo evento de novo: repetido.
  v_res := public.registrar_pagamento_efetuado(c_ev, 'estoki', now(), c_ids, v_dados);
  if not (v_res->>'repetido')::boolean then raise exception 'b: reenvio do mesmo evento nao foi contido'; end if;

  -- Evento novo da MESMA parcela: contido pela idempotency_key da parcela.
  v_res := public.registrar_pagamento_efetuado(
    '11110000-0000-4000-8000-000000000002', 'estoki', now(), c_ids, v_dados);
  if not (v_res->>'repetido')::boolean or v_res->>'motivo' is null then
    raise exception 'b: 2o evento da mesma parcela nao contido: %', v_res; end if;

  if (select count(*) from public.tarefas where tipo = 'enviar_comprovante') <> 1 then
    raise exception 'b: tarefa R-02 duplicada'; end if;
  if (select status from public.pagamentos where id = 'e0000000-0000-4000-8000-000000000001') <> 'pago' then
    raise exception 'b: parcela nao foi marcada como paga'; end if;
  if (select producao_inicio_origem from public.pedidos where id = 'd0000000-0000-4000-8000-000000000001')
     is distinct from 'pagamento_confirmado' then
    raise exception 'b: OC sem marco de inicio de producao'; end if;
end $t$;

-- (c) OCF no prazo abre a R-22; repetida nao duplica; origem estranha recusada -------------
do $t$
declare
  v_res jsonb; v_t public.tarefas; v_regra uuid;
  v_hoje date := coalesce(nullif(current_setting('supplyprova.agora', true), '')::timestamptz,
                           now()) at time zone 'America/Sao_Paulo';
  v_util date;
begin
  -- O caso (e) roda a varredura num dia util (nao roda no fim de semana), mas o
  -- prazo da R-22 nasce em `now()` pela 20261230120000. Com `v_hoje - 1` o cenario
  -- so' fecha de terca a sabado; no sabado o prazo nasceria segunda e a varredura
  -- de sexta nao veria nada. A data-marco do OCF usa o ultimo dia util ate ontem:
  -- sempre "no prazo" e sempre antes do dia em que a varredura roda.
  -- `now()` e' o relogio real, mas o CI e o banco do dev nao rodam no mesmo dia da
  -- semana do cenario: aqui o relogio e' empurrado para o ultimo dia util ate ontem,
  -- o mesmo dia em que a varredura de (e) roda. Sem isso o teste passa de terca a
  -- sabado e quebra no domingo e na segunda.
  v_util := public.tarefas_ultimo_dia_util_ate(v_hoje - 1, null::date[]);
  perform set_config('supplyprova.agora', (v_util + time '10:00')::text, true);
  select id into v_regra from public.regras_tarefa
   where sistema = 'supply' and nome = 'R-22 Comunicar OCF ao fornecedor';

  -- Fora do prazo: a NF entrou ha 40 dias e a OCF so aparece agora; o fornecedor
  -- tem 30 dias corridos a partir da NF.
  v_res := public.registrar_ocorrencia_aberta(
    '22220000-0000-4000-8000-000000000001', 'estoki',
    timestamptz (v_hoje) + interval '12 hours',
    '{"supply_pedido_compra_id":"d0000000-0000-4000-8000-000000000001"}',
    jsonb_build_object('ocorrencia_id', 'OCF-VENCIDA', 'motivo', 'divergencia de cor',
                       'data_marco', to_char(v_hoje - 40, 'YYYY-MM-DD')));
  if v_res->>'aberta' <> 'true' then raise exception 'c: OCF fora do prazo nao foi registrada: %', v_res; end if;

  -- No prazo: OCF aberta no ultimo dia util com a NF daquele dia.
  v_res := public.registrar_ocorrencia_aberta(
    '22220000-0000-4000-8000-000000000002', 'estoki',
    timestamptz (v_util) + interval '12 hours',
    '{"supply_pedido_compra_id":"d0000000-0000-4000-8000-000000000001"}',
    jsonb_build_object('ocorrencia_id', 'OCF-OK', 'motivo', 'faltou peca',
                       'data_marco', to_char(v_util, 'YYYY-MM-DD')));
  if v_res->>'aberta' <> 'true' then raise exception 'c: OCF no prazo nao foi registrada: %', v_res; end if;
  if (select o.data_limite_reclamacao from public.pedido_ocorrencias o where o.ocorrencia_id = 'OCF-OK') is null then
    raise exception 'c: OCF sem data-limite de reclamacao'; end if;

  -- A situacao gravada e' o que a R-22 le para decidir.
  if (select o.situacao_prazo from public.pedido_ocorrencias o where o.ocorrencia_id = 'OCF-VENCIDA')
     is distinct from 'prazo_vencido' then
    raise exception 'c: OCF fora do prazo sem selo prazo_vencido'; end if;
  if (select o.situacao_prazo from public.pedido_ocorrencias o where o.ocorrencia_id = 'OCF-OK')
     is distinct from 'no_prazo' then
    raise exception 'c: OCF no prazo sem selo no_prazo'; end if;

  select t.* into v_t from public.tarefas t where t.tipo = 'reclamar_fornecedor';
  if not found then raise exception 'c: R-22 nao criou tarefa'; end if;
  if v_t.chave_idempotencia <> v_regra::text || ':ocorrencia:OCF-OK' then
    raise exception 'c: chave da R-22 inesperada: %', v_t.chave_idempotencia; end if;
  if v_t.responsavel_id <> 'c0000000-0000-4000-8000-000000000001' then
    raise exception 'c: R-22 sem o comprador como responsavel (%)', v_t.responsavel_id; end if;
  if v_t.ref_tipo <> 'ocorrencia' then raise exception 'c: R-22 ref_tipo %', v_t.ref_tipo; end if;

  -- A mesma OCF de novo (evento novo): a constraint idempotente segura, sem tarefa nova.
  v_res := public.registrar_ocorrencia_aberta(
    '22220000-0000-4000-8000-000000000003', 'estoki',
    timestamptz (v_hoje - 1) + interval '12 hours',
    '{"supply_pedido_compra_id":"d0000000-0000-4000-8000-000000000001"}',
    '{"ocorrencia_id":"OCF-OK","motivo":"faltou peca"}');
  if (select count(*) from public.tarefas where tipo = 'reclamar_fornecedor') <> 1 then
    raise exception 'c: R-22 duplicada'; end if;
  if (select count(*) from public.pedido_ocorrencias where ocorrencia_id = 'OCF-OK') <> 1 then
    raise exception 'c: OCF duplicada no Supply'; end if;

  -- Origem que nao e' o Estoki: recusada.
  begin
    perform public.registrar_ocorrencia_aberta(
      '22220000-0000-4000-8000-000000000004', 'champions', now(),
      '{"supply_pedido_compra_id":"d0000000-0000-4000-8000-000000000001"}',
      '{"ocorrencia_id":"OCF-X","motivo":"x"}');
    raise exception 'c: origem estranha foi aceita';
  exception when sqlstate '22023' then null;
  end;
end $t$;

-- (d) prazo de reclamacao: LTP em dias corridos, SPOT em dias uteis ------------------
do $t$
declare v_ltp record; v_spot record; v_marco date := '2026-03-02'::date;
begin
  select * into v_ltp from public.prazo_reclamacao('f0000000-0000-4000-8000-000000000001', v_marco, v_marco);
  if v_ltp.data_limite <> v_marco + 30 then
    raise exception 'd: LTP limite % (esperado % + 30)', v_ltp.data_limite, v_marco; end if;
  if v_ltp.situacao_prazo <> 'no_prazo' then
    raise exception 'd: LTP na data do marco deveria estar no prazo'; end if;

  select * into v_spot from public.prazo_reclamacao('f0000000-0000-4000-8000-000000000002', v_marco, v_marco);
  if v_spot.data_limite <> public.tarefas_somar_dias_uteis(v_marco, 7, null::date[]) then
    raise exception 'd: SPOT limite % nao e 7 dias uteis', v_spot.data_limite; end if;
  if v_spot.data_limite <= v_marco + 6 then
    raise exception 'd: SPOT em dias corridos (%)', v_spot.data_limite; end if;
end $t$;

-- (e) a varredura encolhe o prazo da R-22 ate a data-limite ------------------------
do $t$
declare
  v_t public.tarefas; v_qtd int; v_limite date; v_antigo timestamptz;
  v_marco date;
begin
  -- Prazo de reclamacao de 1 dia so aqui: a data-limite cai na vespera do ultimo
  -- dia util, que nunca e sabado nem domingo. O fornecedor LTP (30 dias) volta no
  -- fim do bloco, para nao mexer no caso (d).
  update public.fornecedores set prazo_reclamacao_dias = 1
   where id = 'f0000000-0000-4000-8000-000000000001';
  -- A ocorrencia ja nasceu no caso (c) com o prazo de 30 dias; aqui o prazo de
  -- reclamacao e' recalculado com o cadastro de 1 dia, a mesma regua do gatilho.
  update public.pedido_ocorrencias o
     set data_limite_reclamacao = (
           select pr.data_limite
             from public.prazo_reclamacao(
                    (select p.fornecedor_id from public.pedidos p where p.id = o.pedido_id),
                    (o.detalhes ->> 'data_marco')::date,
                    (o.aberta_em at time zone 'America/Sao_Paulo')::date) pr)
   where o.ocorrencia_id = 'OCF-OK';
  select t.* into v_t from public.tarefas t where t.tipo = 'reclamar_fornecedor';
  if v_t.ref_tipo is distinct from 'ocorrencia' or v_t.ref_id is null then
    raise exception 'e: tarefa R-22 sem referencia da ocorrencia (%, %)', v_t.ref_tipo, v_t.ref_id; end if;
  select o.data_limite_reclamacao into v_limite
    from public.pedido_ocorrencias o where o.id = v_t.ref_id;
  if v_limite is null then raise exception 'e: ocorrencia sem data-limite'; end if;

  -- Prazo absurdamente depois do limite: encolhe para o meio-dia de Sao Paulo do limite.
  v_antigo := (v_limite + 60)::timestamp at time zone 'America/Sao_Paulo';
  update public.tarefas set prazo = v_antigo where id = v_t.id;
  v_qtd := public.tarefas_varrer_prazos((v_limite::timestamp - interval '1 day' + interval '9 hours') at time zone 'America/Sao_Paulo');
  if v_qtd <> 1 then raise exception 'e: varredura mexeu em % tarefas (esperado 1)', v_qtd; end if;
  select t.* into v_t from public.tarefas t where t.id = v_t.id;
  if v_t.prazo <> ((v_limite::timestamp + interval '12 hours') at time zone 'America/Sao_Paulo') then
    raise exception 'e: prazo % (esperado meio-dia de %)', v_t.prazo, v_limite; end if;
  if public.tarefas_varrer_prazos((v_limite::timestamp - interval '1 day' + interval '9 hours') at time zone 'America/Sao_Paulo') <> 0 then
    raise exception 'e: segunda varredura nao foi idempotente'; end if;

  -- Fim de semana: nada e' varrido.
  update public.tarefas set prazo = v_antigo where id = v_t.id;
  if public.tarefas_varrer_prazos(timestamptz '2026-03-07 12:00:00-03') <> 0 then
    raise exception 'e: varredura rodou no sabado'; end if;

  update public.fornecedores set prazo_reclamacao_dias = 30
   where id = 'f0000000-0000-4000-8000-000000000001';
end $t$;

-- (f) compra.emitida: a E076 mantem a rota da 20261221213000 (so a outbox do kit) ----
-- A OC do cenario tem o contrato completo (Champions + Singu + itens + SKU).
do $t$
declare
  v_n int; v_idem text;
begin
  update public.pedidos set status = 'enviado' where id = 'd0000000-0000-4000-8000-000000000001';

  v_idem := 'compra.emitida:d0000000-0000-4000-8000-000000000001';
  select count(*) into v_n from public.integration_outbox o
   where o.target = 'estoki' and o.payload ->> 'idempotency_key' = v_idem;
  if v_n <> 0 then raise exception 'f: a OC voltou para a fila legada (% linhas)', v_n; end if;

  if not exists (select 1 from public.outbox o
                  where o.tipo = 'compra.emitida'
                    and o.chave_unica = v_idem and o.dados ? 'fornecedor_nome') then
    raise exception 'f: compra.emitida nao entrou no barramento';
  end if;
  if not exists (select 1 from public.outbox_entregas e
                   join public.outbox o on o.evento_id = e.evento_id
                  where o.tipo = 'compra.emitida' and e.destino = 'estoki') then
    raise exception 'f: compra.emitida sem entrega para o estoki';
  end if;

  -- Reemitir a mesma OC (volta e emite de novo) nao duplica nada.
  update public.pedidos set status = 'pendente' where id = 'd0000000-0000-4000-8000-000000000001';
  update public.pedidos set status = 'enviado' where id = 'd0000000-0000-4000-8000-000000000001';
  select count(*) into v_n from public.outbox o where o.tipo = 'compra.emitida';
  if v_n <> 1 then raise exception 'f: reemissao duplicou o evento (% linhas)', v_n; end if;
end $t$;

-- (f2) OC sem o dado do Champions: o evento nao sai e o rastro aparece --------------
do $t$
declare v_n int;
begin
  -- A OC 2 nao tem solicitacao: falta champions_pedido_id e os itens.
  update public.pedidos set status = 'enviado' where id = 'd0000000-0000-4000-8000-000000000002';
  select count(*) into v_n from public.integration_outbox o
   where o.payload ->> 'idempotency_key' = 'compra.emitida:d0000000-0000-4000-8000-000000000002';
  if v_n <> 0 then raise exception 'f2: OC incompleta foi publicada'; end if;
  if not exists (select 1 from public.evento_publicacao_falha
                  where motivo like 'contrato_incompleto:%'
                    and chave_negocio = 'compra.emitida:d0000000-0000-4000-8000-000000000002') then
    raise exception 'f2: falha do contrato nao ficou registrada';
  end if;
  if not exists (select 1 from public.system_alerts
                  where alert_type = 'compra_emitida_nao_publicada'
                    and metadata ->> 'pedido_id' = 'd0000000-0000-4000-8000-000000000002') then
    raise exception 'f2: falta o alerta da OC sem compra.emitida';
  end if;
  update public.pedidos set status = 'pendente' where id = 'd0000000-0000-4000-8000-000000000002';
end $t$;

-- (g) coleta autorizada: evento assinado para a Loggi, sem duplicar -----------------
do $t$
declare v_res jsonb; v_n int;
begin
  -- Em producao o destino loggi segue desligado; aqui ele liga para provar a entrega.
  update public.evento_destinos set ativo = true where nome = 'loggi';
  v_res := public.supply_autorizar_coleta(
    'd0000000-0000-4000-8000-000000000001', timestamptz '2026-03-02 09:00:00-03',
    date '2026-03-03', 'externa', 2, 12.5);
  if not (v_res ->> 'publicado')::boolean then raise exception 'g: coleta nao publicada: %', v_res; end if;
  if (v_res ->> 'chave_unica') <> 'compra:d0000000-0000-4000-8000-000000000001:coleta:20260302090000' then
    raise exception 'g: chave da coleta inesperada: %', v_res ->> 'chave_unica'; end if;
  if not exists (select 1 from public.outbox_entregas e
                   join public.outbox o on o.evento_id = e.evento_id
                  where o.tipo = 'compra.coleta_autorizada' and e.destino = 'loggi'
                    and o.chave_unica = 'compra:d0000000-0000-4000-8000-000000000001:coleta:20260302090000') then
    raise exception 'g: coleta sem entrega para a loggi';
  end if;

  -- Mesmo instante de novo: nada duplica.
  perform public.supply_autorizar_coleta(
    'd0000000-0000-4000-8000-000000000001', timestamptz '2026-03-02 09:00:00-03');
  select count(*) into v_n from public.outbox
   where tipo = 'compra.coleta_autorizada';
  if v_n <> 1 then raise exception 'g: coleta duplicou (% eventos)', v_n; end if;

  -- Validacoes.
  begin
    perform public.supply_autorizar_coleta('d0000000-0000-4000-8000-000000000001', now(), null, 'aerea');
    raise exception 'g: tipo de coleta invalido foi aceito';
  exception when sqlstate '22023' then null;
  end;
  begin
    perform public.supply_autorizar_coleta('d0000000-0000-4000-8000-000000000001', now(), null, null, 0);
    raise exception 'g: coleta com zero volumes foi aceita';
  exception when sqlstate '22023' then null;
  end;
  begin
    perform public.supply_autorizar_coleta(null);
    raise exception 'g: coleta sem pedido foi aceita';
  exception when sqlstate '22023' then null;
  end;
  begin
    perform public.supply_autorizar_coleta('f0000000-0000-4000-8000-00000000000f');
    raise exception 'g: coleta de OC inexistente foi aceita';
  exception when sqlstate 'P0002' then null;
  end;
end $t$;

-- (h) pedido.criado: R-16 cotar e comprar, uma vez por item ------------------------
do $t$
declare v_res jsonb; v_t public.tarefas;
begin
  v_res := public.supply_processar_evento_tarefas(
    '55550000-0000-4000-8000-000000000001', 'pedido.criado', 'champions',
    jsonb_build_object(
      'pedido_id', '77000000-0000-4000-8000-000000000077',
      'champions_pedido_id', '77000000-0000-4000-8000-000000000077',
      'champions_item_id', '88000000-0000-4000-8000-000000000088',
      'numero', '4471',
      'item', jsonb_build_object('descricao', 'Caneca vidro', 'quantidade', 10, 'sku', 'CAN-001')));

  select t.* into v_t from public.tarefas t where t.tipo = 'cotar_comprar';
  if not found then raise exception 'h: R-16 nao criou tarefa: %', v_res; end if;
  if position('Caneca vidro' in v_t.titulo) = 0 then
    raise exception 'h: titulo sem o item legivel: %', v_t.titulo; end if;
  if v_t.responsavel_origem is distinct from 'fila' and v_t.responsavel_id is not null then
    raise exception 'h: R-16 deveria ir para a fila do quadro (%)', v_t.responsavel_origem; end if;
  if v_t.quadro_id is distinct from (select id from public.tarefa_quadros where sistema = 'supply' and slug = 'compras') then
    raise exception 'h: R-16 fora do quadro Compras'; end if;
  if v_t.prazo is null then raise exception 'h: R-16 sem prazo'; end if;

  -- O mesmo pedido+item de novo: nem tarefa nem prazo novos.
  perform public.supply_processar_evento_tarefas(
    '55550000-0000-4000-8000-000000000002', 'pedido.criado', 'champions',
    '{"pedido_id":"77000000-0000-4000-8000-000000000077","champions_pedido_id":"77000000-0000-4000-8000-000000000077",
      "champions_item_id":"88000000-0000-4000-8000-000000000088","numero":"4471","item":{"descricao":"Caneca vidro","quantidade":10}}');
  if (select count(*) from public.tarefas where tipo = 'cotar_comprar') <> 1 then
    raise exception 'h: R-16 duplicada'; end if;
end $t$;

-- (i) os.fechada: R-17 liberar a compra do fabricado no mesmo dia util --------------
-- O prazo muda com a hora da prova: antes das 18:00 e' hoje, depois e' o proximo dia
-- util. O relogio real vale na primeira chamada; a segunda usa o gancho da
-- 20261230120000, que empurra o relogio para depois das 18:00, para a prova dos dois
-- lados nao depender da hora em que o CI roda.
do $t$
declare v_t public.tarefas; v_oid regprocedure; v_corpo text; v_molde text;
begin
  perform public.supply_processar_evento_tarefas(
    '55550000-0000-4000-8000-000000000003', 'os.fechada', 'design',
    '{"design_os_id":"OS-9001","pedido_numero":"4471","arte":"aprovada"}');

  select t.* into v_t from public.tarefas t where t.tipo = 'liberar_compra_fabricado';
  if not found then raise exception 'i: R-17 nao criou tarefa'; end if;
  if position('OS-9001' in v_t.titulo) = 0 then
    raise exception 'i: titulo sem a O.S.: %', v_t.titulo; end if;
  if v_t.prazo is null or (v_t.prazo at time zone 'America/Sao_Paulo')::date
     <> public.tarefas_proximo_dia_util(
          -- Depois das 18:00 o expediente acabou: o prazo e' o proximo dia util.
          (now() at time zone 'America/Sao_Paulo')::date
          + ((now() at time zone 'America/Sao_Paulo')::time > time '18:00')::int, null::date[]) then
    raise exception 'i: R-17 com prazo fora do mesmo dia util: %', v_t.prazo; end if;
  if (v_t.prazo at time zone 'America/Sao_Paulo')::time <> time '18:00' then
    raise exception 'i: R-17 deveria vencer no fim do expediente: %', v_t.prazo; end if;

  if not exists (select 1 from public.tarefas where chave_idempotencia like '%:os:OS-9001') then
    raise exception 'i: chave da R-17 inesperada';
  end if;

  -- Mesma regra com o relogio depois das 18:00: expediente acabado, o prazo e' o
  -- fim do expediente do proximo dia util, e um so' (o +1 duplo pulava dois).
  -- O gatilho le now() (o relogio real nao se empurra de fora: configuracao de
  -- transacao expira antes do INSERT). A prova reescreve a funcao do gatilho com
  -- o relogio literal de hoje as 18:30; o molde e' a propria funcao, com a
  -- atribuicao do v_agora trocada.
  v_oid := 'public.supply_tarefa_prazo_dias_uteis()'::regprocedure;
  select pg_get_functiondef(v_oid::oid) into v_corpo;
  v_molde := v_corpo;
  v_molde := replace(v_molde,
    'v_agora := now() at time zone c_fuso;',
    format('v_agora := %L::timestamp;', ((now() at time zone 'America/Sao_Paulo')::date + time '18:30')));
  if v_molde = v_corpo then
    raise exception 'i: corpo do gatilho mudou, molde do caso adiado quebrou';
  end if;
  execute v_molde;
  begin
    delete from public.tarefa_eventos
     where tarefa_id in (select id from public.tarefas where chave_idempotencia like '%:os:OS-9001');
    delete from public.tarefas where chave_idempotencia like '%:os:OS-9001';
    delete from public.tarefa_inbox where evento_id = '55550000-0000-4000-8000-000000000013';
    delete from public.evento_inbox where evento_id = '55550000-0000-4000-8000-000000000013';
    perform public.supply_processar_evento_tarefas(
      '55550000-0000-4000-8000-000000000013', 'os.fechada', 'design',
      '{"design_os_id":"OS-9001","pedido_numero":"4471","arte":"aprovada"}');

    select t.* into v_t from public.tarefas t
     where t.tipo = 'liberar_compra_fabricado'
     order by t.created_at desc, t.id desc limit 1;
    if not found then raise exception 'i: R-17 nao criou tarefa adiada'; end if;
    if position('OS-9001' in v_t.titulo) = 0 then
      raise exception 'i: titulo sem a O.S. adiada: %', v_t.titulo; end if;
    -- Relogio de hoje as 18:30: o prazo e' o fim do expediente do primeiro dia util
    -- DEPOIS de hoje. `tarefas_proximo_dia_util` devolve o proprio dia quando ele e'
    -- util, por isso conta de amanha: segunda da terca; sexta, sabado e domingo dao segunda.
    if (v_t.prazo at time zone 'America/Sao_Paulo')::date <>
         public.tarefas_proximo_dia_util((now() at time zone 'America/Sao_Paulo')::date + 1, null::date[]) then
      raise exception 'i: R-17 adiada deveria cair no proximo dia util, veio %', v_t.prazo; end if;
    if (v_t.prazo at time zone 'America/Sao_Paulo')::time <> time '18:00' then
      raise exception 'i: R-17 adiada deveria vencer no fim do expediente: %', v_t.prazo; end if;
  exception when others then
    execute v_corpo;
    raise;
  end;
  execute v_corpo;
end $t$;esma regra com o relogio depois das 18:00: expediente acabado, o prazo e' o
  -- fim do expediente do proximo dia util, e um so' (o +1 duplo pulava dois).
  -- O mesmo evento e' processado uma vez so' (tres travas de idempotencia): o
  -- caso adiado desfaz o fato e o registro das travas, e reemite o evento.
  delete from public.tarefa_eventos
   where tarefa_id in (select id from public.tarefas where chave_idempotencia like '%:os:OS-9001');
  delete from public.tarefas where chave_idempotencia like '%:os:OS-9001';
  delete from public.tarefa_inbox where evento_id = '55550000-0000-4000-8000-000000000003';
  delete from public.evento_inbox where evento_id = '55550000-0000-4000-8000-000000000003';
  perform set_config('supplyprova.r17_adiado', 'sim', true);
  perform public.supply_processar_evento_tarefas(
    '55550000-0000-4000-8000-000000000003', 'os.fechada', 'design',
    '{"design_os_id":"OS-9001","pedido_numero":"4471","arte":"aprovada"}');

  select t.* into v_t from public.tarefas t where t.tipo = 'liberar_compra_fabricado';
  if not found then raise exception 'i: R-17 nao criou tarefa adiada'; end if;
  if position('OS-9001' in v_t.titulo) = 0 then
    raise exception 'i: titulo sem a O.S. adiada: %', v_t.titulo; end if;
  -- O relogio adiado e' o de hoje as 18:30: o prazo e' o fim do expediente do primeiro
  -- dia util DEPOIS de hoje. `tarefas_proximo_dia_util` devolve o proprio dia quando ele
  -- e' util, por isso conta de amanha: segunda da terca; sexta, sabado e domingo dao segunda.
  if (v_t.prazo at time zone 'America/Sao_Paulo')::date <>
       public.tarefas_proximo_dia_util((now() at time zone 'America/Sao_Paulo')::date + 1, null::date[]) then
    raise exception 'i: R-17 adiada deveria cair no proximo dia util, veio %', v_t.prazo; end if;
  if (v_t.prazo at time zone 'America/Sao_Paulo')::time <> time '18:00' then
    raise exception 'i: R-17 adiada deveria vencer no fim do expediente: %', v_t.prazo; end if;
  perform set_config('supplyprova.r17_adiado', '', true);
end $t$;
