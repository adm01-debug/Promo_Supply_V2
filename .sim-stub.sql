-- STUB de simulacao (NAO faz parte da migration)
create extension if not exists pgcrypto;
create schema if not exists auth;
create schema if not exists cron;
create table if not exists cron.job (jobid bigserial primary key, jobname text, schedule text, command text, database text, active boolean default true);
create table if not exists cron.job_run_details (runid bigserial primary key, jobid bigint, start_time timestamptz, status text);
create or replace function cron.schedule(p_name text, p_sched text, p_cmd text) returns bigint language plpgsql as $$
begin if exists (select 1 from cron.job where jobname=p_name) then return (select jobid from cron.job where jobname=p_name); end if;
return nextval('cron.job_jobid_seq'); end $$;
create or replace function auth.uid() returns uuid language sql as $$ select null::uuid $$;

create table if not exists public.pedidos (
  id uuid primary key default gen_random_uuid(), tenant_id uuid, numero text, solicitacao_id uuid,
  fornecedor_id uuid, valor_total numeric, status text default 'pendente', data_previsao date,
  comprador_id uuid, aprovador_id uuid, moeda text, organization_id uuid, currency bpchar,
  producao_inicio_em timestamptz, producao_inicio_origem text, cotacao_id uuid);
create table if not exists public.solicitacoes (
  id uuid primary key default gen_random_uuid(), numero text, quantidade integer, produto_id uuid,
  origem_sistema text, champions_pedido_id uuid, champions_item_id uuid, produto_sku text);
create table if not exists public.fornecedores (id uuid primary key default gen_random_uuid(), razao_social text, cnpj text, tipo text, singu_company_id uuid);
create table if not exists public.pedido_itens (id uuid primary key default gen_random_uuid(), pedido_id uuid);
create table if not exists public.cotacoes (id uuid primary key default gen_random_uuid(), pedido_id uuid, solicitacao_id uuid, item_id uuid, produto_sku text, produto_nome text, quantidade integer, valor_unitario numeric);
create table if not exists public.pagamentos (id uuid primary key default gen_random_uuid(), pedido_id uuid, parcela int, gatilho text, status text, idempotency_key text);
create table if not exists public.integration_outbox (id uuid primary key default gen_random_uuid(), tenant_id uuid, target text, endpoint text, payload jsonb, criado_em timestamptz default now());
create table if not exists public.system_alerts (id uuid primary key default gen_random_uuid(), tipo text, payload jsonb, criado_em timestamptz default now());
create table if not exists public.comprovantes_fornecedor (
  id uuid primary key default gen_random_uuid(), tenant_id uuid, pedido_id uuid, pagamento_id uuid, fornecedor_id uuid, evento_id uuid,
  chave_idempotencia text, parcela smallint, total_parcelas smallint, valor numeric, valor_solicitado numeric, data_pagamento date,
  meio text, pago_em timestamptz, finance_conta_pagar_id uuid, finance_transferencia_id uuid, arquivo_bucket text, arquivo_caminho text,
  arquivo_mime text, arquivo_bytes bigint, arquivo_sha256 text, arquivo_baixado_em timestamptz, arquivo_erro text, envio_status text,
  enviado_em timestamptz, enviado_por uuid, envio_canal text, created_at timestamptz default now(), updated_at timestamptz default now());
create index if not exists integration_outbox_chave_idx on public.integration_outbox ((payload ->> 'idempotency_key'));
create table if not exists public.acesso_usuario (colaborador_id uuid, auth_user_id uuid, email text, ativo boolean default true, valido_ate timestamptz, departamento_id text, chefe_id uuid, atualizado_em timestamptz, cargo_id text, situacao text, dp_atualizado_em timestamptz);

create or replace function public.tarefas_prazo_horas_uteis(p_inicio timestamptz, p_horas numeric) returns timestamptz language sql as $$ select p_inicio + (p_horas * interval '1 hour') $$;
create or replace function public.tarefas_eh_dia_util(p_data date) returns boolean language sql immutable as $$ select extract(isodow from p_data) between 1 and 5 $$;
create or replace function public.tarefas_proximo_dia_util(p_data date, p_feriados date[]) returns date language plpgsql immutable as $$
begin while not public.tarefas_eh_dia_util(p_data) and not coalesce(p_data = any(coalesce(p_feriados, '{}')), false) loop p_data := p_data + 1; end loop; return p_data; end $$;
create or replace function public.tarefas_somar_dias_uteis(p_inicio date, p_n integer, p_feriados date[]) returns date language plpgsql immutable as $$
declare d date := p_inicio; i int := 0; begin if p_inicio is null then return null; end if;
while i < p_n loop d := public.tarefas_proximo_dia_util(d + 1, p_feriados); i := i + 1; end loop; return d; end $$;
create or replace function public.tarefas_valor(p_dados jsonb, p_campo text) returns jsonb language sql immutable set search_path='' as $$ select p_dados #> string_to_array(p_campo, '.') $$;
create or replace function public.tarefas_preencher_modelo(p_modelo text, p_dados jsonb) returns text language plpgsql immutable set search_path='' as $$
declare v_saida text := p_modelo; v_marcador text; v_valor jsonb; begin if p_modelo is null then return null; end if;
for v_marcador in select distinct m[1] from regexp_matches(p_modelo, '\{([A-Za-z0-9_.]+)\}', 'g') as m loop
  v_valor := public.tarefas_valor(p_dados, v_marcador);
  v_saida := replace(v_saida, '{' || v_marcador || '}', coalesce(case jsonb_typeof(v_valor) when 'string' then v_valor #>> '{}' else v_valor::text end, ''));
end loop; return v_saida; end $$;
create or replace function public.tarefas_avaliar_condicao(p_condicao jsonb, p_dados jsonb) returns boolean language plpgsql stable set search_path='' as $$
declare v_itens jsonb := coalesce(p_condicao,'[]'::jsonb); v_todos boolean := true; i jsonb;
begin if jsonb_typeof(v_itens)='object' then if v_itens ? 'algum' then v_todos:=false; v_itens:=v_itens->'algum'; else v_itens:=jsonb_build_array(v_itens); end if; end if;
for i in select * from jsonb_array_elements(v_itens) loop
  if coalesce(i->>'op','')='existe' then if (p_dados ->> (i->>'campo')) is not null then if v_todos then continue; else return true; end if; end if; end if;
  if coalesce(i->>'op','')='eq' then if (p_dados ->> (i->>'campo')) = (i->>'valor') then if v_todos then continue; else return true; end if; end if; end if;
  if coalesce(i->>'op','')='vazio' then if (p_dados ->> (i->>'campo')) is null then if v_todos then continue; else return true; end if; end if; end if;
end loop; if v_todos then return true; end if; return false; end $$;

create table if not exists public.tarefa_quadros (
  id uuid primary key default gen_random_uuid(), sistema text not null, time_id text not null, nome text not null,
  ativo boolean default true, criado_em timestamptz default now(), tipo text default 'time', cargo_id text,
  departamento_id text, slug text, posicao integer, limite_por_pessoa integer, exigir_resultado text default 'regra',
  distribuicao text default 'fila');
create table if not exists public.tarefa_colunas (
  id uuid primary key default gen_random_uuid(), quadro_id uuid references public.tarefa_quadros(id), nome text, status text,
  posicao integer, limite_cartoes integer, ativo boolean default true);
create table if not exists public.tarefa_config (chave text primary key, valor jsonb);
create table if not exists public.tarefa_times_dp (dp_departamento text primary key, time_id text not null, atualizado_em timestamptz default now());
create table if not exists public.regras_tarefa (
  id uuid primary key default gen_random_uuid(), sistema text not null, nome text not null, evento text not null, condicao jsonb default '[]',
  tipo text, titulo_modelo text, descricao_modelo text, time_id text not null, quadro_id uuid, coluna_id uuid,
  responsavel jsonb default '{"tipo":"fila"}', sla_horas_uteis numeric, prazo_campo text, checklist_modelo jsonb default '[]',
  chave_negocio text, conclusao text default 'manual', evento_conclusao text, prioridade text default 'medium',
  campos_travados text[] default '{}', ativa boolean default true, criado_em timestamptz default now(), atualizado_em timestamptz default now());
create table if not exists public.tarefas (
  id uuid primary key default gen_random_uuid(), sistema text, tipo text, titulo text, descricao text, responsavel_id uuid, time_id text,
  criado_por_id uuid, quadro_id uuid, coluna_id uuid, posicao integer, status text default 'todo', prioridade text, etiquetas text[],
  prazo timestamptz, sla_horas_uteis numeric, lembrar_em timestamptz, avisado_em timestamptz, recurso_id uuid, origem_evento text,
  origem_evento_id uuid, ref_tipo text, ref_id uuid, pedido_id uuid, item_id uuid, os_id uuid, compra_id uuid, regra_id uuid,
  tarefa_mae_sistema text, tarefa_mae_id uuid, conclusao text, evento_conclusao text, campos_travados text[], versao int default 1,
  chave_idempotencia text, motivo_cancelamento text, created_at timestamptz default now(), updated_at timestamptz default now(),
  iniciada_em timestamptz, concluida_em timestamptz, status_mudou_em timestamptz, coluna_retida_id uuid, resultado text,
  estimativa_minutos integer, tempo_gasto_minutos integer, cronometro_iniciado_em timestamptz, responsavel_origem text);
create unique index if not exists tarefas_chave_idempotencia_uidx on public.tarefas(chave_idempotencia) where chave_idempotencia is not null;
create table if not exists public.tarefa_inbox (evento_id uuid primary key, tipo text, origem text, dados jsonb, recebido_em timestamptz default now(), processado_em timestamptz);

create or replace function public.tarefas_condicao_valida(p_cond jsonb, p_nivel int default 1) returns boolean language sql immutable as $$ select p_cond is null or jsonb_typeof(p_cond) in ('array','object') $$;
create or replace function public.tarefas_responsavel_valido(p_resp jsonb) returns boolean language sql immutable as $$ select jsonb_typeof(p_resp)='object' $$;
create or replace function public.tarefas_processar_evento(p_evento_id uuid, p_tipo text, p_origem text, p_dados jsonb) returns jsonb language plpgsql set search_path='' as $$
declare r record; v_chave text; v_resp uuid; v_prazo timestamptz; v_criadas int := 0;
begin
  insert into public.tarefa_inbox(evento_id, tipo, origem, dados) values (p_evento_id, p_tipo, p_origem, p_dados) on conflict (evento_id) do nothing;
  for r in select * from public.regras_tarefa where ativa and evento = p_tipo and sistema = 'supply' loop
    continue when not public.tarefas_avaliar_condicao(r.condicao, p_dados);
    v_chave := r.id::text || ':' || coalesce(nullif(public.tarefas_preencher_modelo(r.chave_negocio, p_dados), ''), p_evento_id::text);
    continue when exists (select 1 from public.tarefas t where t.chave_idempotencia = v_chave);
    v_resp := nullif(p_dados ->> (r.responsavel ->> 'campo'), '')::uuid;
    v_prazo := case when r.sla_horas_uteis is not null then public.tarefas_prazo_horas_uteis(now(), r.sla_horas_uteis) end;
    insert into public.tarefas (sistema, tipo, titulo, descricao, responsavel_id, time_id, quadro_id, coluna_id, prazo, sla_horas_uteis,
      origem_evento, origem_evento_id, ref_tipo, ref_id, pedido_id, compra_id, regra_id, conclusao, evento_conclusao, chave_idempotencia, responsavel_origem)
    values ('supply', r.tipo, public.tarefas_preencher_modelo(r.titulo_modelo, p_dados), public.tarefas_preencher_modelo(r.descricao_modelo, p_dados),
      v_resp, r.time_id, r.quadro_id, r.coluna_id, v_prazo, r.sla_horas_uteis, p_tipo, p_evento_id,
      nullif(p_dados ->> 'ref_tipo',''), nullif(p_dados ->> 'ref_id','')::uuid,
      nullif(p_dados ->> 'pedido_id','')::uuid, nullif(p_dados ->> 'compra_id','')::uuid, r.id, r.conclusao, r.evento_conclusao, v_chave, 'regra');
    v_criadas := v_criadas + 1;
  end loop;
  return jsonb_build_object('repetido', false, 'criadas', v_criadas);
end $$;

create table if not exists public.pedido_ocorrencias (
  id uuid primary key default gen_random_uuid(), tenant_id uuid, pedido_id uuid not null, origem text, ocorrencia_id text,
  motivo text, quantidade_divergente numeric, champions_item_id text, singu_fornecedor_id text, champions_pedido_id text,
  detalhes jsonb, aberta_em timestamptz default now(), recebida_em timestamptz, resolvida_em timestamptz, resolvida_por uuid,
  resolucao text, evento_id uuid);
create unique index if not exists pedido_ocorrencias_idempotente on public.pedido_ocorrencias (tenant_id, origem, ocorrencia_id);
