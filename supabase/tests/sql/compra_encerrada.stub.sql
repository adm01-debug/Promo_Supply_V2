-- Pecas de producao que a 20270112120000 usa e o banco do triagem_ok.sh nao tem.
alter table public.solicitacoes add column if not exists quantidade numeric;
alter table public.pedido_itens add column if not exists created_at timestamptz not null default clock_timestamp();
alter table public.fornecedores add column if not exists razao_social text, add column if not exists cnpj text;
alter table public.pedidos
  add column if not exists solicitacao_id uuid, add column if not exists cotacao_id uuid, add column if not exists motivo_cancelamento text,
  add column if not exists organization_id uuid, add column if not exists currency text;
alter table public.pagamentos
  add column if not exists created_at timestamptz not null default clock_timestamp(), add column if not exists organization_id uuid,
  add column if not exists cost_center_id uuid, add column if not exists forma_pagamento text, add column if not exists created_by uuid;
create table public.cotacoes (id uuid primary key, quantidade numeric, valor_unitario numeric);
create table public.tenants (id uuid primary key, razao_social text, nome_fantasia text, cnpj text, empresa_codigo text);
create table public.cost_centers (id uuid primary key, code text, name text, tenant_id uuid);
create table public.integration_outbox (payload jsonb);
create table public.evento_destinos (nome text, tipos text[], ativo boolean);
insert into public.evento_destinos values ('finance', array['pagamento.solicitado', 'compra.encerrada'], true);
create table if not exists public.evento_publicacao_falha (tipo text, chave_negocio text, origem text, motivo text);
create table if not exists public.outbox (evento_id uuid not null default gen_random_uuid(), tipo text, chave_unica text, origem text, versao int, ids jsonb, dados jsonb,
  unique (tipo, chave_unica));
create or replace function public.generate_sequential_number(prefix text, table_name text) returns text language sql as $$ select prefix || '-' || gen_random_uuid() $$;
create or replace function public.eventos_publicar(p_tipo text, p_origem text, p_dados jsonb, p_ids jsonb, p_chave_unica text, p_versao int default 1)
returns text language sql security definer set search_path = '' as $$
  insert into public.outbox (tipo, chave_unica, origem, versao, ids, dados) values (p_tipo, p_chave_unica, p_origem, p_versao, p_ids, p_dados)
  on conflict do nothing returning evento_id::text $$;
revoke all on function public.eventos_publicar(text, text, jsonb, jsonb, text, int) from public;
