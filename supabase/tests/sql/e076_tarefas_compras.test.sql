-- (b) pagamento.efetuado abre a R-02 no comprador, uma unica vez --------------------
begin;
do $t$
declare
  c_ev uuid := '11110000-0000-4000-8000-000000000001';
  v_res jsonb; v_t public.tarefas; v_regra uuid; v_vistos int[];
begin
  select id into v_regra from public.regras_tarefa where sistema = 'supply'
   and nome = 'R-02 Enviar comprovante ao fornecedor pelo Zapp';

  v_res := public.registrar_pagamento_efetuado(
    c_ev, 'estoki', now(),
    jsonb_build_object('supply_pedido_compra_id', 'd0000000-0000-4000-8000-000000000001',
                       'supply_pagamento_id', 'e0000000-0000-4000-8000-000000000001'),
    jsonb_build_object('idempotency_key', 'pagamento.efetuado:e0000000-0000-4000-8000-000000000001',
                       'parcela', 1, 'total_parcelas', 3, 'valor', 300, 'valor_solicitado', 300,
                       'data_pagamento', to_char(now() at time zone 'America/Sao_Paulo', 'YYYY-MM-DD'),
                       'meio', 'pix'));

  if (v_res->>'repetido')::boolean then raise exception 'b: primeira chamada marcada como repetida: %', v_res; end if;
  if v_res->>'comprovante_id' is null then raise exception 'b: sem comprovante: %', v_res; end if;

  select t.* into v_t from public.tarefas t
   where t.sistema = 'supply' and t.tipo = 'enviar_comprovante';
  if not found then raise exception 'b: R-02 nao criou tarefa'; end if;
  if v_t.responsavel_id <> 'c0000000-0000-4000-8000-000000000001' then
    raise exception 'b: responsavel % (esperado o comprador)', v_t.responsavel_id; end if;
  if v_t.titulo <> 'Enviar comprovante ao fornecedor pelo Zapp (uma vez)' then
    raise exception 'b: titulo inesperado: %', v_t.titulo; end if;
  if v_t.chave_idempotencia <> v_regra::text || ':compra:OC-E076-1:parcela:1:pagamento:e0000000-0000-4000-8000-000000000001' then
    raise exception 'b: chave de idempotencia inesperada: %', v_t.chave_idempotencia; end if;
  if v_t.prazo is null then raise exception 'b: tarefa sem prazo'; end if;
  if v_t.ref_tipo <> 'pagamento' then raise exception 'b: ref_tipo %', v_t.ref_tipo; end if;
  if v_t.regra_id <> v_regra then raise exception 'b: regra_id inesperado'; end if;

  -- Mesmo evento de novo: repetido, sem segunda tarefa.
  v_res := public.registrar_pagamento_efetuado(
    c_ev, 'estoki', now(),
    jsonb_build_object('supply_pedido_compra_id', 'd0000000-0000-4000-8000-000000000001',
                       'supply_pagamento_id', 'e0000000-0000-4000-8000-000000000001'),
    jsonb_build_object('idempotency_key', 'pagamento.efetuado:e0000000-0000-4000-8000-000000000001',
                       'parcela', 1, 'total_parcelas', 3, 'valor', 300, 'valor_solicitado', 300,
                       'data_pagamento', to_char(now() at time zone 'America/Sao_Paulo', 'YYYY-MM-DD'),
                       'meio', 'pix'));
  if not (v_res->>'repetido')::boolean then raise exception 'b: reenvio nao marcado como repetido'; end if;

  -- Evento novo para a MESMA parcela: a idempotencia e' da parcela, nao do evento.
  v_res := public.registrar_pagamento_efetuado(
    '11110000-0000-4000-8000-000000000002', 'estoki', now(),
    jsonb_build_object('supply_pedido_compra_id', 'd0000000-0000-4000-8000-000000000001',
                       'supply_pagamento_id', 'e0000000-0000-4000-8000-000000000001'),
    jsonb_build_object('idempotency_key', 'pagamento.efetuado:e0000000-0000-4000-8000-000000000001',
                       'parcela', 1, 'total_parcelas', 3, 'valor', 300, 'valor_solicitado', 300,
                       'data_pagamento', to_char(now() at time zone 'America/Sao_Paulo', 'YYYY-MM-DD'),
                       'meio', 'pix'));
  if not (v_res->>'repetido')::boolean or v_res->>'motivo' is null then
    raise exception 'b: segundo evento da mesma parcela nao foi contido: %', v_res; end if;

  select count(*) into v_vistos from (select 1) x where exists
    (select 1 from public.tarefas where tipo = 'enviar_comprovante');
  if (select count(*) from public.tarefas where tipo = 'enviar_comprovante') <> 1 then
    raise exception 'b: tarefa R-02 duplicada'; end if;

  -- Pagamento confirmado move a parcela e marca o inicio da producao da OC.
  if (select status from public.pagamentos where id = 'e0000000-0000-4000-8000-000000000001') <> 'pago' then
    raise exception 'b: parcela nao foi marcada como paga'; end if;
  if (select producao_inicio_origem from public.pedidos where id = 'd0000000-0000-4000-8000-000000000001')
     is distinct from 'pagamento_confirmado' then
    raise exception 'b: OC sem marco de inicio de producao'; end if;
end $t$;
rollback;
