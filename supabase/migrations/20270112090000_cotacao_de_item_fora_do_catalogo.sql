-- Item fora do catalogo: o Gifts pede o custo, Compras responde, o custo volta (E709).
--
-- `cotacoes` exige preco e prazo, entao o PEDIDO tem tabela propria e a cotacao nasce
-- quando Compras responde. Cada revisao do vendedor e uma linha: nada se sobrescreve.
--
--   cotacao.solicitada v1 (Gifts)  -> registrar_cotacao_solicitada -> tarefa em Compras
--   cotacao.cancelada  v1 (Gifts)  -> registrar_cotacao_cancelada  -> fecha a tarefa
--   Compras responde na tela       -> responder_pedido_de_cotacao  -> cotacao + tarefa
--                                     fechada + cotacao.respondida v1 (Supply)
--
-- Nasce desligado: sem a senha do Gifts a `eventos-inbox` recusa os dois avisos, e sem o
-- destino do Gifts a resposta fica em `evento_publicacao_falha`, para republicar depois.
-- Idempotente. Volta: supabase/rollbacks/20270112090000_revert_cotacao_de_item_fora_do_catalogo.sql.

create table if not exists public.pedidos_de_cotacao (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  gifts_orcamento_id text not null check (btrim(gifts_orcamento_id) <> ''),
  gifts_item_id text not null check (btrim(gifts_item_id) <> ''),
  revisao integer not null check (revisao >= 1),
  orcamento_numero text not null,
  descricao text not null check (btrim(descricao) <> ''),
  quantidade numeric not null check (quantidade > 0),
  -- Como a peca tem de vir gravada: tecnica, local, cores. Nulo = lisa.
  gravacao jsonb,
  observacao text,
  -- Id do arquivo no Gifts. Nunca o endereco: quem abre pede ao Gifts na hora.
  foto_ref text,
  responder_ate timestamptz,
  vendedor_dp_colaborador_id text,
  singu_fornecedor_sugerido_id text,
  status text not null default 'aberto'
    check (status in ('aberto', 'cotado', 'sem_fornecedor', 'cancelado', 'substituido')),
  motivo text,
  cotacao_id uuid references public.cotacoes(id) on delete restrict,
  resposta jsonb,
  respondido_por uuid,
  respondido_em timestamptz,
  criado_em timestamptz not null default now(),
  unique (gifts_orcamento_id, gifts_item_id, revisao),
  check ((status = 'cotado') = (cotacao_id is not null))
);
comment on table public.pedidos_de_cotacao is
  'Pedido de custo de item fora do catalogo, vindo do Gifts. Uma linha por revisao (E709).';
create index if not exists pedidos_de_cotacao_abertos
  on public.pedidos_de_cotacao (tenant_id, criado_em) where status = 'aberto';
create index if not exists pedidos_de_cotacao_cotacao
  on public.pedidos_de_cotacao (cotacao_id) where cotacao_id is not null;

alter table public.pedidos_de_cotacao enable row level security;
drop policy if exists "Compras le os pedidos de cotacao" on public.pedidos_de_cotacao;
create policy "Compras le os pedidos de cotacao" on public.pedidos_de_cotacao
  for select to authenticated
  using (public.tenant_in_my_group(tenant_id)
         and (public.has_role((select auth.uid()), 'admin')
              or public.has_role((select auth.uid()), 'coordinator')
              or public.has_role((select auth.uid()), 'buyer')));
-- Quem grava sao as tres funcoes abaixo.
revoke all on public.pedidos_de_cotacao from public, anon, authenticated, service_role;
grant select on public.pedidos_de_cotacao to authenticated, service_role;

-- Para onde vai a resposta. Nasce desligado: liga quando a senha e o receptor do Gifts estiverem no ar.
insert into public.evento_destinos (nome, url, tipos, segredo_env, ativo)
values ('gifts', 'https://doufsxqlfjyuvxuezpln.supabase.co/functions/v1/eventos-inbox', array['cotacao.respondida'], 'PROMO_EVENTOS_GIFTS', false)
on conflict (nome) do nothing;

-- A regra da tarefa usa o quadro, a coluna e o time da "R-16 Cotar e comprar".
insert into public.regras_tarefa (
  nome, sistema, evento, tipo, time_id, quadro_id, coluna_id, responsavel, chave_negocio,
  titulo_modelo, descricao_modelo, sla_horas_uteis, prioridade, conclusao, evento_conclusao, ativa
)
select 'Cotar item fora do catalogo', r.sistema, 'cotacao.solicitada', 'cotar_item_fora_catalogo',
       r.time_id, r.quadro_id, r.coluna_id, r.responsavel,
       'cotacao:{gifts_orcamento_id}:{gifts_item_id}:r{revisao}',
       'Cotar item fora do catálogo: {descricao} ({quantidade} un)',
       'Orçamento {orcamento_numero}: o vendedor precisa do custo de {quantidade} un de {descricao}. {como_vem} Responder em Cotações comerciais.',
       8, r.prioridade, 'por_evento', 'cotacao.encerrada', true
  from public.regras_tarefa r
 where r.sistema = 'supply' and r.tipo = 'cotar_comprar'
   and not exists (select 1 from public.regras_tarefa x
                    where x.sistema = 'supply' and x.tipo = 'cotar_item_fora_catalogo')
 order by r.criado_em limit 1;

-- Fecha a tarefa do pedido com o desfecho escrito.
create or replace function public.pedido_de_cotacao_fechar_tarefa(p public.pedidos_de_cotacao, p_desfecho text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_ret jsonb;
begin
  update public.tarefas t set resultado = p_desfecho
    from public.regras_tarefa r
   where r.sistema = 'supply' and r.tipo = 'cotar_item_fora_catalogo' and t.regra_id = r.id
     and t.chave_idempotencia = r.id::text || ':cotacao:' || p.gifts_orcamento_id || ':' || p.gifts_item_id || ':r' || p.revisao
     and t.status not in ('done', 'cancelled');
  if not found then return; end if;
  v_ret := public.supply_processar_evento_tarefas(gen_random_uuid(), 'cotacao.encerrada', 'supply',
    jsonb_build_object('gifts_orcamento_id', p.gifts_orcamento_id, 'gifts_item_id', p.gifts_item_id, 'revisao', p.revisao));
  if v_ret ? 'erro' then raise exception 'tarefa_nao_fechou: %', v_ret ->> 'erro'; end if;
end;
$$;

create or replace function public.registrar_cotacao_solicitada(
  p_evento_id uuid, p_origem text, p_ocorrido_em timestamptz, p_ids jsonb, p_dados jsonb
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_orc text := p_ids ->> 'gifts_orcamento_id';
  v_item text := p_ids ->> 'gifts_item_id';
  v_rev integer := (p_dados ->> 'revisao')::integer;
  v_grav jsonb := case when jsonb_typeof(p_dados -> 'gravacao') = 'object' then p_dados -> 'gravacao' end;
  v_como text;
  v_tenant uuid;
  v_atual integer;
  v_antigo public.pedidos_de_cotacao;
  v_novo public.pedidos_de_cotacao;
  v_ret jsonb;
begin
  -- Dois avisos do mesmo item nao se atropelam.
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('cotacao:' || v_orc || ':' || v_item, 0));

  -- Ja carimbado: o gatilho da evento_inbox entrega ao motor toda linha sem carimbo.
  insert into public.evento_inbox (evento_id, tipo, origem, ocorrido_em, ids, dados, processado_em)
  values (p_evento_id, 'cotacao.solicitada', p_origem, p_ocorrido_em, p_ids, p_dados, now())
  on conflict (evento_id) do nothing;

  select max(revisao) into v_atual from public.pedidos_de_cotacao
   where gifts_orcamento_id = v_orc and gifts_item_id = v_item;
  if v_atual >= v_rev then
    return jsonb_build_object('repetido', true, 'revisao_atual', v_atual);
  end if;

  select ut.tenant_id into v_tenant from public.user_tenants ut
   where ut.is_default order by ut.joined_at limit 1;
  if v_tenant is null then
    raise exception 'sem_empresa: nenhuma empresa padrao no Supply' using errcode = 'P0002';
  end if;

  for v_antigo in
    update public.pedidos_de_cotacao set status = 'substituido', motivo = 'revisao ' || v_rev
     where gifts_orcamento_id = v_orc and gifts_item_id = v_item and status = 'aberto' returning *
  loop
    perform public.pedido_de_cotacao_fechar_tarefa(v_antigo, 'O vendedor mudou o pedido: vale a revisão ' || v_rev || '.');
  end loop;

  insert into public.pedidos_de_cotacao (
    tenant_id, gifts_orcamento_id, gifts_item_id, revisao, orcamento_numero, descricao, quantidade,
    gravacao, observacao, foto_ref, responder_ate, vendedor_dp_colaborador_id, singu_fornecedor_sugerido_id
  ) values (
    v_tenant, v_orc, v_item, v_rev, p_dados ->> 'orcamento_numero', btrim(p_dados ->> 'descricao'),
    (p_dados ->> 'quantidade')::numeric, v_grav, nullif(btrim(p_dados ->> 'observacao'), ''),
    nullif(btrim(p_dados ->> 'foto_ref'), ''), (p_dados ->> 'responder_ate')::timestamptz,
    p_ids ->> 'dp_colaborador_id', p_ids ->> 'singu_fornecedor_id'
  ) returning * into v_novo;

  v_como := case when v_grav is null then 'Peça lisa.'
                 else 'Peça gravada: ' || coalesce(nullif(concat_ws(', ', v_grav ->> 'tecnica', v_grav ->> 'local',
                        case when v_grav ? 'cores' then (v_grav ->> 'cores') || ' cor(es)' end), ''), 'ver o orçamento') || '.' end;
  v_ret := public.supply_processar_evento_tarefas(p_evento_id, 'cotacao.solicitada', p_origem,
    p_dados || jsonb_build_object('gifts_orcamento_id', v_orc, 'gifts_item_id', v_item, 'revisao', v_rev,
                                  'descricao', v_novo.descricao, 'como_vem', v_como));
  -- Sem tarefa ninguem em Compras saberia: desfaz tudo e o Gifts manda de novo.
  if v_ret ? 'erro' or coalesce(jsonb_array_length(v_ret -> 'criadas'), 0) = 0 then
    raise exception 'tarefa_nao_criada: %', coalesce(v_ret ->> 'erro', 'a regra de Compras está desligada');
  end if;

  -- O cliente espera antes das 8 horas uteis: vale o que vencer primeiro.
  if v_novo.responder_ate > now() then
    update public.tarefas set prazo = v_novo.responder_ate
     where origem_evento_id = p_evento_id and prazo > v_novo.responder_ate;
  end if;

  return jsonb_build_object('repetido', false, 'pedido_id', v_novo.id, 'revisao_atual', v_rev,
                            'tarefas_criadas', coalesce(jsonb_array_length(v_ret -> 'criadas'), 0));
end;
$$;

create or replace function public.registrar_cotacao_cancelada(
  p_evento_id uuid, p_origem text, p_ocorrido_em timestamptz, p_ids jsonb, p_dados jsonb
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_orc text := p_ids ->> 'gifts_orcamento_id';
  v_item text := p_ids ->> 'gifts_item_id';
  v_ultimo public.pedidos_de_cotacao;
begin
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('cotacao:' || v_orc || ':' || v_item, 0));
  select * into v_ultimo from public.pedidos_de_cotacao
   where gifts_orcamento_id = v_orc and gifts_item_id = v_item order by revisao desc limit 1;
  -- O cancelamento chegou antes do pedido, ou de uma revisao que ainda nao chegou: o
  -- emissor tenta de novo.
  if v_ultimo.id is null or (p_dados ->> 'revisao')::integer > v_ultimo.revisao then
    raise exception 'pedido_desconhecido: o pedido de cotacao ainda nao chegou' using errcode = 'P0002';
  end if;

  insert into public.evento_inbox (evento_id, tipo, origem, ocorrido_em, ids, dados, processado_em)
  values (p_evento_id, 'cotacao.cancelada', p_origem, p_ocorrido_em, p_ids, p_dados, now())
  on conflict (evento_id) do nothing;

  -- Ja respondido, ja cancelado, ou cancelamento de revisao antiga: nada a fechar.
  if v_ultimo.status <> 'aberto' or (p_dados ->> 'revisao')::integer < v_ultimo.revisao then
    return jsonb_build_object('repetido', true, 'status', v_ultimo.status, 'revisao_atual', v_ultimo.revisao);
  end if;
  update public.pedidos_de_cotacao set status = 'cancelado', motivo = p_dados ->> 'motivo' where id = v_ultimo.id;
  perform public.pedido_de_cotacao_fechar_tarefa(v_ultimo, 'O Gifts cancelou o pedido: ' ||
    case p_dados ->> 'motivo' when 'item_removido' then 'item removido do orçamento'
      when 'orcamento_perdido' then 'orçamento perdido' when 'orcamento_vencido' then 'orçamento vencido'
      else p_dados ->> 'motivo' end || '.');
  return jsonb_build_object('repetido', false, 'status', 'cancelado', 'revisao_atual', v_ultimo.revisao);
end;
$$;

-- Compras responde pela tela: a cotacao, a tarefa e o aviso ao Gifts saem juntos ou nao saem.
create or replace function public.responder_pedido_de_cotacao(p_pedido_id uuid, p_resposta jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_ped public.pedidos_de_cotacao;
  v_dp text;
  v_forn record;
  v_cot_id uuid;
  v_cot_numero text;
  v_desfecho text;
  v_custo numeric := (p_resposta ->> 'custo_unitario')::numeric;
  v_qtd numeric := (p_resposta ->> 'quantidade_cotada')::numeric;
  v_prazo integer := (p_resposta ->> 'prazo_entrega_dias_uteis')::integer;
  v_validade date := (p_resposta ->> 'validade_ate')::date;
  v_motivo text := nullif(btrim(p_resposta ->> 'motivo'), '');
  v_ids jsonb;
  v_dados jsonb;
  v_envio text;
begin
  select * into v_ped from public.pedidos_de_cotacao where id = p_pedido_id for update;
  if v_uid is null or v_ped.id is null or not (
    public.tenant_in_my_group(v_ped.tenant_id)
    and (public.has_role(v_uid, 'admin') or public.has_role(v_uid, 'coordinator') or public.has_role(v_uid, 'buyer'))
  ) then
    raise exception 'sem_permissao: só Compras responde pedido de cotação' using errcode = '42501';
  end if;
  if v_ped.status <> 'aberto' then
    raise exception 'pedido_fechado: %', case v_ped.status
      when 'substituido' then 'o vendedor mudou o pedido; responda a revisão nova'
      when 'cancelado' then 'o pedido foi cancelado no orçamento'
      else 'este pedido já foi respondido' end using errcode = 'P0001';
  end if;
  select coalesce(a.dp_colaborador_id, a.colaborador_id)::text into v_dp
    from public.acesso_usuario a where a.auth_user_id = v_uid and a.ativo limit 1;
  if v_dp is null then
    raise exception 'sem_colaborador: seu acesso ainda não está ligado ao Departamento Pessoal' using errcode = 'P0001';
  end if;

  v_ids := jsonb_build_object('gifts_orcamento_id', v_ped.gifts_orcamento_id, 'gifts_item_id', v_ped.gifts_item_id,
                              'dp_colaborador_id', v_dp);
  if p_resposta ->> 'resultado' = 'sem_fornecedor' then
    if v_motivo is null then
      raise exception 'falta_motivo: diga por que não há fornecedor' using errcode = 'P0001';
    end if;
    v_desfecho := 'Sem fornecedor: ' || v_motivo;
    v_dados := jsonb_build_object('resultado', 'sem_fornecedor', 'motivo', v_motivo, 'revisao', v_ped.revisao);
    update public.pedidos_de_cotacao
       set status = 'sem_fornecedor', motivo = v_motivo, resposta = v_dados, respondido_por = v_uid, respondido_em = now()
     where id = v_ped.id;
  elsif p_resposta ->> 'resultado' = 'cotado' then
    select f.id, f.singu_company_id, coalesce(nullif(btrim(f.nome_fantasia), ''), f.razao_social) nome into v_forn
      from public.fornecedores f
     where f.id = (p_resposta ->> 'fornecedor_id')::uuid and public.tenant_in_my_group(f.tenant_id);
    if v_forn.id is null then
      raise exception 'falta_fornecedor: escolha quem passou o preço' using errcode = 'P0001';
    elsif v_forn.singu_company_id is null then
      raise exception 'fornecedor_sem_singu: % ainda não tem cadastro no Singu', v_forn.nome using errcode = 'P0001';
    -- Teto junto do piso: `NaN` e infinito sao maiores que qualquer numero e passariam.
    elsif not coalesce(v_custo > 0 and v_custo < 1e9 and v_qtd > 0 and v_qtd < 1e9 and v_prazo > 0, false) then
      raise exception 'valor_invalido: confira o custo, a quantidade e o prazo; precisam ser maiores que zero' using errcode = 'P0001';
    elsif v_validade is null or v_validade < (now() at time zone 'America/Sao_Paulo')::date then
      raise exception 'validade_invalida: a proposta precisa valer até hoje ou depois' using errcode = 'P0001';
    elsif jsonb_typeof(p_resposta -> 'frete_incluso') is distinct from 'boolean'
       or jsonb_typeof(p_resposta -> 'ipi_incluso') is distinct from 'boolean'
       or jsonb_typeof(p_resposta -> 'gravacao_inclusa') is distinct from 'boolean' then
      raise exception 'falta_detalhe: diga se o custo já inclui frete, IPI e gravação' using errcode = 'P0001';
    end if;
    insert into public.cotacoes (
      numero, solicitacao_id, tipo, descricao_item, fornecedor_id, valor_unitario, quantidade, valor_total,
      valor_frete, prazo_entrega, validade_proposta, observacoes, tenant_id, organization_id
    ) values (
      public.generate_sequential_number('COT', 'cotacoes'), null, 'comercial', v_ped.descricao, v_forn.id, v_custo,
      ceil(v_qtd)::integer, round(v_custo * v_qtd, 2), 0, v_prazo, v_validade,
      'Orçamento ' || v_ped.orcamento_numero || ' do Gifts, revisão ' || v_ped.revisao || '.',
      v_ped.tenant_id, public.get_user_grupo_id()
    ) returning id, numero into v_cot_id, v_cot_numero;
    v_ids := v_ids || jsonb_build_object('supply_cotacao_id', v_cot_id::text, 'singu_fornecedor_id', v_forn.singu_company_id::text);
    v_desfecho := 'Cotado em ' || v_cot_numero || ', com ' || v_forn.nome || '.';
    v_dados := jsonb_build_object(
      'resultado', 'cotado', 'revisao', v_ped.revisao, 'custo_unitario', v_custo, 'quantidade_cotada', v_qtd,
      'validade_ate', v_validade, 'prazo_entrega_dias_uteis', v_prazo, 'frete_incluso', p_resposta -> 'frete_incluso',
      'ipi_incluso', p_resposta -> 'ipi_incluso', 'gravacao_inclusa', p_resposta -> 'gravacao_inclusa');
    update public.pedidos_de_cotacao
       set status = 'cotado', cotacao_id = v_cot_id, resposta = v_dados, respondido_por = v_uid, respondido_em = now()
     where id = v_ped.id;
  else
    raise exception 'resultado_invalido: cotado ou sem_fornecedor' using errcode = '22023';
  end if;

  perform public.pedido_de_cotacao_fechar_tarefa(v_ped, v_desfecho);
  v_envio := public.eventos_publicar(
    p_tipo => 'cotacao.respondida', p_origem => 'supply', p_dados => v_dados, p_ids => v_ids,
    p_chave_unica => 'cotacao:' || v_ped.gifts_orcamento_id || ':' || v_ped.gifts_item_id || ':r' || v_ped.revisao,
    p_versao => 1);
  return jsonb_build_object('status', v_dados ->> 'resultado', 'cotacao_id', v_cot_id, 'cotacao_numero', v_cot_numero,
                            'enviado', v_envio <> 'sem_destino_ativo');
end;
$$;

revoke all on function public.pedido_de_cotacao_fechar_tarefa(public.pedidos_de_cotacao, text) from public, anon, authenticated, service_role;
revoke all on function public.registrar_cotacao_solicitada(uuid, text, timestamptz, jsonb, jsonb) from public, anon, authenticated;
revoke all on function public.registrar_cotacao_cancelada(uuid, text, timestamptz, jsonb, jsonb) from public, anon, authenticated;
revoke all on function public.responder_pedido_de_cotacao(uuid, jsonb) from public, anon, service_role;
grant execute on function public.registrar_cotacao_solicitada(uuid, text, timestamptz, jsonb, jsonb) to service_role;
grant execute on function public.registrar_cotacao_cancelada(uuid, text, timestamptz, jsonb, jsonb) to service_role;
grant execute on function public.responder_pedido_de_cotacao(uuid, jsonb) to authenticated;
