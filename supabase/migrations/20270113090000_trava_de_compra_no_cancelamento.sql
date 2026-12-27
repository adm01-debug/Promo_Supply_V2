-- Cancelamento em analise: o Supply diz se o item ja foi comprado e segura a compra.
--
-- O sinal do cliente so volta inteiro se nada foi comprado. O Champions pergunta por item:
--   comprado      a ordem ja foi enviada ao fornecedor, ou Compras disse que comprou por fora;
--   nao_comprado  Compras confirmou que nao comprou. Vale ate `valido_ate`;
--   sem_registro  o Supply nao conhece o item, ou Compras nao respondeu a tempo.
-- A trava comeca no pedido, dura um dia util (configuravel) e cai antes com a decisao ou
-- quando a direcao solta. Enquanto vale, a ordem daquele item nao e enviada.
--
--   pedido.cancelamento_solicitado v1 (Champions) -> registrar_cancelamento_solicitado
--   pedido.cancelamento_decidido   v1 (Champions) -> registrar_cancelamento_decidido
--   compra.situacao_informada      v1 (Supply)    <- publicada pelas funcoes abaixo
--
-- Limite: compra feita direto no site do fornecedor, sem ordem no Supply, a trava nao ve;
-- por isso a pergunta a Compras. Idempotente.
-- Volta: supabase/rollbacks/20270113090000_revert_trava_de_compra_no_cancelamento.sql.

insert into public.tarefa_config (chave, valor, descricao) values
  ('trava_compra_horas_uteis', '10'::jsonb, 'Quanto a compra fica travada por um cancelamento em análise. 10 = um dia útil.'),
  ('trava_compra_resposta_horas_uteis', '4'::jsonb, 'Prazo de Compras para dizer se já comprou por fora. Vencido, sobe à chefia e o Champions recebe sem_registro.')
on conflict (chave) do nothing;

create table if not exists public.consultas_de_cancelamento (
  id uuid primary key,  -- o evento_id da pergunta: cada pergunta e uma consulta
  tenant_id uuid not null,
  champions_cancelamento_id text not null,
  champions_pedido_id text not null,
  pedido_numero text not null,
  motivo text not null,
  solicitante_dp_colaborador_id text not null,
  situacao text not null default 'consultando'
    check (situacao in ('consultando', 'respondida', 'liberada', 'decidida', 'substituida')),
  recebida_em timestamptz not null default now(),
  responder_ate timestamptz not null,
  trava_ate timestamptz not null,
  confirmada_por uuid,
  confirmada_em timestamptz,
  liberada_por uuid,
  liberada_em timestamptz,
  liberada_motivo text,
  decisao text check (decisao in ('aprovado', 'recusado', 'desistido')),
  decidida_em timestamptz,
  avisos integer not null default 0
);
comment on table public.consultas_de_cancelamento is
  'Pergunta do Champions: o material deste pedido ja foi comprado? Segura a compra enquanto a decisao nao sai.';
create index if not exists consultas_de_cancelamento_por_cancelamento
  on public.consultas_de_cancelamento (champions_cancelamento_id);
create index if not exists consultas_de_cancelamento_ativas
  on public.consultas_de_cancelamento (tenant_id, trava_ate) where situacao in ('consultando', 'respondida');

create table if not exists public.consultas_de_cancelamento_itens (
  consulta_id uuid not null references public.consultas_de_cancelamento(id) on delete restrict,
  champions_item_id text not null,
  solicitacao_id uuid references public.solicitacoes(id) on delete restrict,
  descricao text,
  situacao text not null check (situacao in ('aguardando', 'comprado', 'nao_comprado', 'sem_registro')),
  primary key (consulta_id, champions_item_id)
);
create index if not exists consultas_de_cancelamento_itens_solicitacao
  on public.consultas_de_cancelamento_itens (solicitacao_id) where solicitacao_id is not null;

alter table public.consultas_de_cancelamento enable row level security;
alter table public.consultas_de_cancelamento_itens enable row level security;
drop policy if exists "Compras e direcao leem as consultas" on public.consultas_de_cancelamento;
create policy "Compras e direcao leem as consultas" on public.consultas_de_cancelamento
  for select to authenticated
  using (public.tenant_in_my_group(tenant_id)
         and (public.has_role((select auth.uid()), 'admin') or public.has_role((select auth.uid()), 'diretor')
              or public.has_role((select auth.uid()), 'coordinator') or public.has_role((select auth.uid()), 'buyer')));
drop policy if exists "Itens seguem a consulta" on public.consultas_de_cancelamento_itens;
create policy "Itens seguem a consulta" on public.consultas_de_cancelamento_itens
  for select to authenticated
  using (exists (select 1 from public.consultas_de_cancelamento c where c.id = consulta_id));
revoke all on public.consultas_de_cancelamento, public.consultas_de_cancelamento_itens
  from public, anon, authenticated, service_role;
grant select on public.consultas_de_cancelamento, public.consultas_de_cancelamento_itens to authenticated, service_role;

insert into public.regras_tarefa (
  nome, sistema, evento, tipo, time_id, quadro_id, coluna_id, responsavel, chave_negocio,
  titulo_modelo, descricao_modelo, sla_horas_uteis, prioridade, conclusao, evento_conclusao, ativa
)
select 'Cancelamento: ja comprou por fora', r.sistema, 'pedido.cancelamento_solicitado', 'confirmar_compra_por_fora',
       r.time_id, r.quadro_id, r.coluna_id, r.responsavel, 'cancelamento:{consulta_id}',
       'Pedido {numero} em cancelamento: já comprou por fora?',
       'O cancelamento do pedido {numero} está em análise. Motivo: {motivo}. Diga, item por item, se o material foi comprado direto no fornecedor. A compra fica travada até {trava_texto}. Responder em Pedidos, no aviso de cancelamento.',
       4, 'high', 'por_evento', 'cancelamento.consulta_encerrada', true
  from public.regras_tarefa r
 where r.sistema = 'supply' and r.tipo = 'cotar_comprar'
   and not exists (select 1 from public.regras_tarefa x
                    where x.sistema = 'supply' and x.tipo = 'confirmar_compra_por_fora')
 order by r.criado_em limit 1;

-- A trava que vale agora para uma solicitacao de compra, se houver.
create or replace function public.trava_de_compra(p_solicitacao_id uuid)
returns public.consultas_de_cancelamento language sql stable security definer set search_path = '' as $$
  select c.* from public.consultas_de_cancelamento c
    join public.consultas_de_cancelamento_itens i on i.consulta_id = c.id
   where i.solicitacao_id = p_solicitacao_id and i.situacao <> 'comprado'
     and c.situacao in ('consultando', 'respondida') and c.trava_ate > now()
   order by c.trava_ate desc limit 1;
$$;

create or replace function public.guard_pedido_compra_travada()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v public.consultas_de_cancelamento;
begin
  if new.solicitacao_id is null or new.status not in ('enviado', 'em_transito', 'parcial', 'entregue') then
    return new;
  end if;
  if tg_op = 'UPDATE' and old.status in ('enviado', 'em_transito', 'parcial', 'entregue') then
    return new;
  end if;
  -- A pergunta do Champions e o envio da ordem nao se cruzam.
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('compra:' || new.solicitacao_id, 0));
  v := public.trava_de_compra(new.solicitacao_id);
  if v.id is not null then
    raise exception 'compra_travada: o pedido % está com cancelamento em análise. A compra libera em %, ou antes, com a decisão.',
      v.pedido_numero, to_char(v.trava_ate at time zone 'America/Sao_Paulo', 'DD/MM "às" HH24:MI') using errcode = 'P0001';
  end if;
  return new;
end;
$$;
drop trigger if exists a1_guard_pedido_compra_travada on public.pedidos;
create trigger a1_guard_pedido_compra_travada before insert or update of status on public.pedidos
  for each row execute function public.guard_pedido_compra_travada();

-- Manda ao Champions a situacao dos itens. `completa` = nenhum item espera resposta.
create or replace function public.consulta_de_cancelamento_avisar(p_id uuid, p_situacao text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare v public.consultas_de_cancelamento; v_itens jsonb; v_completa boolean;
begin
  update public.consultas_de_cancelamento set avisos = avisos + 1 where id = p_id returning * into v;
  select jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
           'champions_item_id', i.champions_item_id,
           'situacao', case when p_situacao = 'liberado' and i.situacao <> 'comprado' then 'liberado' else i.situacao end,
           'valido_ate', case when i.situacao = 'nao_comprado' and p_situacao is null then v.trava_ate end))
           order by i.champions_item_id) filter (where i.situacao <> 'aguardando'),
         bool_and(i.situacao <> 'aguardando')
    into v_itens, v_completa
    from public.consultas_de_cancelamento_itens i where i.consulta_id = p_id;
  if v_itens is null then return; end if;
  perform public.eventos_publicar(
    p_tipo => 'compra.situacao_informada', p_origem => 'supply',
    p_ids => jsonb_build_object('champions_cancelamento_id', v.champions_cancelamento_id,
                                'champions_pedido_id', v.champions_pedido_id),
    p_dados => jsonb_build_object('em_resposta_a', v.id, 'consultado_em', now(), 'completa', v_completa, 'itens', v_itens),
    p_chave_unica => 'cancelamento:' || v.id || ':' || v.avisos, p_versao => 1);
end;
$$;

create or replace function public.consulta_de_cancelamento_fechar_tarefa(p_id uuid, p_desfecho text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_ret jsonb;
begin
  update public.tarefas t set resultado = p_desfecho
    from public.regras_tarefa r
   where r.sistema = 'supply' and r.tipo = 'confirmar_compra_por_fora' and t.regra_id = r.id
     and t.chave_idempotencia = r.id::text || ':cancelamento:' || p_id and t.status not in ('done', 'cancelled');
  if not found then return; end if;
  v_ret := public.supply_processar_evento_tarefas(gen_random_uuid(), 'cancelamento.consulta_encerrada', 'supply',
    jsonb_build_object('consulta_id', p_id));
  if v_ret ? 'erro' then raise exception 'tarefa_nao_fechou: %', v_ret ->> 'erro'; end if;
end;
$$;

create or replace function public.registrar_cancelamento_solicitado(
  p_evento_id uuid, p_origem text, p_ocorrido_em timestamptz, p_ids jsonb, p_dados jsonb
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_canc text := p_ids ->> 'champions_cancelamento_id';
  v_tenant uuid;
  v_antiga uuid;
  v_nova public.consultas_de_cancelamento;
  v_item text;
  v_sol record;
  v_ret jsonb;
begin
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('cancelamento:' || v_canc, 0));
  insert into public.evento_inbox (evento_id, tipo, origem, ocorrido_em, ids, dados, processado_em)
  values (p_evento_id, 'pedido.cancelamento_solicitado', p_origem, p_ocorrido_em, p_ids, p_dados, now())
  on conflict (evento_id) do nothing;
  if exists (select 1 from public.consultas_de_cancelamento where id = p_evento_id) then
    return jsonb_build_object('repetido', true);
  end if;
  -- A decisao chegou antes da pergunta: nao ha o que travar.
  if exists (select 1 from public.consultas_de_cancelamento
              where champions_cancelamento_id = v_canc and situacao = 'decidida') then
    return jsonb_build_object('repetido', true, 'motivo', 'ja_decidido');
  end if;

  select ut.tenant_id into v_tenant from public.user_tenants ut where ut.is_default order by ut.joined_at limit 1;
  if v_tenant is null then
    raise exception 'sem_empresa: nenhuma empresa padrao no Supply' using errcode = 'P0002';
  end if;

  -- Perguntou de novo: a consulta anterior sai, com a tarefa dela.
  for v_antiga in
    update public.consultas_de_cancelamento set situacao = 'substituida'
     where champions_cancelamento_id = v_canc and situacao in ('consultando', 'respondida', 'liberada') returning id
  loop
    perform public.consulta_de_cancelamento_fechar_tarefa(v_antiga, 'O Champions perguntou de novo: vale a tarefa nova.');
  end loop;

  insert into public.consultas_de_cancelamento (
    id, tenant_id, champions_cancelamento_id, champions_pedido_id, pedido_numero, motivo,
    solicitante_dp_colaborador_id, responder_ate, trava_ate
  ) values (
    p_evento_id, v_tenant, v_canc, p_ids ->> 'champions_pedido_id', p_dados ->> 'numero', p_dados ->> 'motivo',
    p_ids ->> 'dp_colaborador_id',
    public.tarefas_prazo_horas_uteis(now(), (public.tarefas_config('trava_compra_resposta_horas_uteis', '4'::jsonb) #>> '{}')::numeric),
    public.tarefas_prazo_horas_uteis(now(), (public.tarefas_config('trava_compra_horas_uteis', '10'::jsonb) #>> '{}')::numeric)
  ) returning * into v_nova;

  for v_item in select distinct x ->> 'champions_item_id' from jsonb_array_elements(p_dados -> 'itens') x loop
    select s.id, s.titulo into v_sol from public.solicitacoes s
     where s.champions_item_id::text = lower(v_item) order by s.created_at desc limit 1;
    if v_sol.id is not null then
      perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('compra:' || v_sol.id, 0));
    end if;
    insert into public.consultas_de_cancelamento_itens (consulta_id, champions_item_id, solicitacao_id, descricao, situacao)
    values (v_nova.id, v_item, v_sol.id, v_sol.titulo, case
      when v_sol.id is null then 'sem_registro'
      when exists (select 1 from public.pedidos p where p.solicitacao_id = v_sol.id
                    and p.status in ('enviado', 'em_transito', 'parcial', 'entregue')) then 'comprado'
      else 'aguardando' end);
  end loop;

  if exists (select 1 from public.consultas_de_cancelamento_itens where consulta_id = v_nova.id and situacao = 'aguardando') then
    v_ret := public.supply_processar_evento_tarefas(p_evento_id, 'pedido.cancelamento_solicitado', p_origem,
      jsonb_build_object('consulta_id', v_nova.id, 'numero', v_nova.pedido_numero, 'motivo', v_nova.motivo,
        'trava_texto', to_char(v_nova.trava_ate at time zone 'America/Sao_Paulo', 'DD/MM "às" HH24:MI')));
    if v_ret ? 'erro' then raise exception 'tarefa_nao_criada: %', v_ret ->> 'erro'; end if;
    update public.tarefas set prazo = v_nova.responder_ate where origem_evento_id = p_evento_id;
  else
    update public.consultas_de_cancelamento set situacao = 'respondida' where id = v_nova.id;
  end if;
  perform public.consulta_de_cancelamento_avisar(v_nova.id);
  return jsonb_build_object('repetido', false, 'trava_ate', v_nova.trava_ate);
end;
$$;

create or replace function public.registrar_cancelamento_decidido(
  p_evento_id uuid, p_origem text, p_ocorrido_em timestamptz, p_ids jsonb, p_dados jsonb
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_canc text := p_ids ->> 'champions_cancelamento_id'; v_id uuid; v_n integer := 0;
begin
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('cancelamento:' || v_canc, 0));
  insert into public.evento_inbox (evento_id, tipo, origem, ocorrido_em, ids, dados, processado_em)
  values (p_evento_id, 'pedido.cancelamento_decidido', p_origem, p_ocorrido_em, p_ids, p_dados, now())
  on conflict (evento_id) do nothing;
  for v_id in
    update public.consultas_de_cancelamento
       set situacao = 'decidida', decisao = p_dados ->> 'resultado', decidida_em = coalesce(p_ocorrido_em, now())
     where champions_cancelamento_id = v_canc and situacao in ('consultando', 'respondida', 'liberada') returning id
  loop
    v_n := v_n + 1;
    perform public.consulta_de_cancelamento_fechar_tarefa(v_id, 'O cancelamento foi decidido: ' || (p_dados ->> 'resultado') || '.');
  end loop;
  return jsonb_build_object('repetido', v_n = 0);
end;
$$;

-- Compras diz, item por item, se comprou por fora. Aceita tambem depois de vencido o prazo
-- de resposta, enquanto o cancelamento nao foi decidido.
create or replace function public.responder_compra_por_fora(p_consulta_id uuid, p_comprados jsonb, p_nao_comprados jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := auth.uid(); v public.consultas_de_cancelamento; v_faltam integer;
begin
  select * into v from public.consultas_de_cancelamento where id = p_consulta_id for update;
  if v_uid is null or v.id is null or not (public.tenant_in_my_group(v.tenant_id)
     and (public.has_role(v_uid, 'admin') or public.has_role(v_uid, 'coordinator') or public.has_role(v_uid, 'buyer'))) then
    raise exception 'sem_permissao: só Compras responde se já comprou' using errcode = '42501';
  end if;
  if v.confirmada_em is not null or v.situacao not in ('consultando', 'respondida')
     or not exists (select 1 from public.consultas_de_cancelamento_itens i where i.consulta_id = v.id
                     and i.solicitacao_id is not null and i.situacao in ('aguardando', 'sem_registro')) then
    raise exception 'consulta_encerrada: esta consulta já foi respondida ou o cancelamento já foi decidido' using errcode = 'P0001';
  end if;
  if v.trava_ate <= now() then
    raise exception 'consulta_vencida: a trava já caiu; o Champions vai perguntar de novo' using errcode = 'P0001';
  end if;
  update public.consultas_de_cancelamento_itens i
     set situacao = case when coalesce(p_comprados, '[]') ? i.champions_item_id then 'comprado' else 'nao_comprado' end
   where i.consulta_id = v.id and i.solicitacao_id is not null and i.situacao in ('aguardando', 'sem_registro')
     and (coalesce(p_comprados, '[]') ? i.champions_item_id) <> (coalesce(p_nao_comprados, '[]') ? i.champions_item_id);
  select count(*) into v_faltam from public.consultas_de_cancelamento_itens i
   where i.consulta_id = v.id and i.solicitacao_id is not null and i.situacao in ('aguardando', 'sem_registro');
  if v_faltam > 0 then
    raise exception 'falta_item: responda todos os itens, cada um uma vez' using errcode = 'P0001';
  end if;
  update public.consultas_de_cancelamento
     set situacao = 'respondida', confirmada_por = v_uid, confirmada_em = now() where id = v.id;
  perform public.consulta_de_cancelamento_fechar_tarefa(v.id, 'Compras respondeu: ' || (
    select string_agg(coalesce(i.descricao, i.champions_item_id) || ' ' ||
             case i.situacao when 'comprado' then 'já comprado' else 'não comprado' end, '; ' order by i.descricao)
      from public.consultas_de_cancelamento_itens i where i.consulta_id = v.id and i.solicitacao_id is not null) || '.');
  perform public.consulta_de_cancelamento_avisar(v.id);
  return jsonb_build_object('trava_ate', v.trava_ate);
end;
$$;

-- A direcao solta a compra antes da hora, com motivo.
create or replace function public.soltar_trava_de_compra(p_consulta_id uuid, p_motivo text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := auth.uid(); v public.consultas_de_cancelamento;
begin
  select * into v from public.consultas_de_cancelamento where id = p_consulta_id for update;
  if v_uid is null or v.id is null or not (public.tenant_in_my_group(v.tenant_id)
     and (public.has_role(v_uid, 'admin') or public.has_role(v_uid, 'diretor'))) then
    raise exception 'sem_permissao: só a direção solta a trava' using errcode = '42501';
  end if;
  if nullif(btrim(p_motivo), '') is null then
    raise exception 'falta_motivo: diga por que a compra pode seguir' using errcode = 'P0001';
  end if;
  if v.situacao not in ('consultando', 'respondida') then
    raise exception 'consulta_encerrada: a trava já caiu' using errcode = 'P0001';
  end if;
  update public.consultas_de_cancelamento
     set situacao = 'liberada', liberada_por = v_uid, liberada_em = now(), liberada_motivo = btrim(p_motivo) where id = v.id;
  -- Sem resposta de Compras: quem ainda esperava sai como liberado, nao como nao_comprado.
  update public.consultas_de_cancelamento_itens set situacao = 'sem_registro' where consulta_id = v.id and situacao = 'aguardando';
  perform public.consulta_de_cancelamento_fechar_tarefa(v.id, 'A direção soltou a trava: ' || btrim(p_motivo));
  perform public.consulta_de_cancelamento_avisar(v.id, 'liberado');
end;
$$;

-- Compras nao respondeu a tempo: o Champions recebe sem_registro (a direcao decide), a tarefa
-- sobe para a chefia e a trava continua ate a hora dela.
create or replace function public.varrer_consultas_de_cancelamento()
returns integer language plpgsql security definer set search_path = '' as $$
declare v public.consultas_de_cancelamento; v_chefe jsonb; v_n integer := 0;
begin
  for v in select * from public.consultas_de_cancelamento
            where situacao = 'consultando' and responder_ate <= now() for update skip locked loop
    update public.consultas_de_cancelamento_itens set situacao = 'sem_registro' where consulta_id = v.id and situacao = 'aguardando';
    update public.consultas_de_cancelamento set situacao = 'respondida' where id = v.id;
    update public.tarefas t
       set prioridade = 'urgent',
           responsavel_id = coalesce(nullif(public.tarefas_resolver_responsavel(jsonb_build_object('tipo', 'papel',
             'papel', public.tarefas_config('papel_coordenador', '"coordenador"'::jsonb) #>> '{}', 'departamento_id', t.time_id),
             '{}'::jsonb, t.time_id) ->> 'colaborador_id', '')::uuid, t.responsavel_id)
      from public.regras_tarefa r
     where r.sistema = 'supply' and r.tipo = 'confirmar_compra_por_fora' and t.regra_id = r.id
       and t.chave_idempotencia = r.id::text || ':cancelamento:' || v.id and t.status not in ('done', 'cancelled');
    perform public.consulta_de_cancelamento_avisar(v.id);
    v_n := v_n + 1;
  end loop;
  return v_n;
end;
$$;

revoke all on function public.trava_de_compra(uuid), public.guard_pedido_compra_travada(),
  public.consulta_de_cancelamento_avisar(uuid, text), public.consulta_de_cancelamento_fechar_tarefa(uuid, text),
  public.varrer_consultas_de_cancelamento() from public, anon, authenticated, service_role;
revoke all on function public.registrar_cancelamento_solicitado(uuid, text, timestamptz, jsonb, jsonb),
  public.registrar_cancelamento_decidido(uuid, text, timestamptz, jsonb, jsonb) from public, anon, authenticated;
grant execute on function public.registrar_cancelamento_solicitado(uuid, text, timestamptz, jsonb, jsonb),
  public.registrar_cancelamento_decidido(uuid, text, timestamptz, jsonb, jsonb) to service_role;
revoke all on function public.responder_compra_por_fora(uuid, jsonb, jsonb), public.soltar_trava_de_compra(uuid, text)
  from public, anon, service_role;
grant execute on function public.responder_compra_por_fora(uuid, jsonb, jsonb), public.soltar_trava_de_compra(uuid, text) to authenticated;

-- A cada 10 minutos, no expediente (8h as 18h de Sao Paulo).
select cron.schedule('consultas-de-cancelamento-vencidas', '*/10 11-21 * * 1-5', 'select public.varrer_consultas_de_cancelamento()');
