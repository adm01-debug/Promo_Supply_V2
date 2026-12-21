create unique index if not exists comprovantes_fornecedor_chave_uidx on public.comprovantes_fornecedor(chave_idempotencia);
alter table public.pagamentos add column if not exists valor_pago numeric, add column if not exists data_pagamento date;
create table if not exists public.produtos (id uuid primary key default gen_random_uuid(), codigo text);
alter table public.pedido_itens add column if not exists descricao text, add column if not exists quantidade numeric,
  add column if not exists unidade text, add column if not exists valor_unitario numeric, add column if not exists produto_id uuid,
  add column if not exists created_at timestamptz default now();
alter table public.system_alerts add column if not exists tenant_id uuid, add column if not exists alert_type text,
  add column if not exists severity text, add column if not exists title text, add column if not exists description text,
  add column if not exists source text, add column if not exists metadata jsonb;
drop trigger if exists trg_publicar_compra_emitida on public.pedidos;
create trigger trg_publicar_compra_emitida after insert or update of status on public.pedidos
  for each row execute function public.publicar_compra_emitida();
create or replace function cron.schedule(p_name text, p_sched text, p_cmd text) returns bigint language plpgsql as $$
declare v_id bigint; begin
  select jobid into v_id from cron.job where jobname = p_name;
  if v_id is null then insert into cron.job(jobname, schedule, command, active) values (p_name, p_sched, p_cmd, true) returning jobid into v_id;
  else update cron.job set schedule = p_sched, command = p_cmd, active = true where jobid = v_id; end if;
  return v_id; end $$;
