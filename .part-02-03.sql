
-- -----------------------------------------------------------------------------
-- 2. acesso_usuario ganha time_id; o DP de Compras aponta para o time Compras
-- -----------------------------------------------------------------------------
alter table public.acesso_usuario add column if not exists time_id text;
comment on column public.acesso_usuario.time_id is
  'Time do colaborador no promo-acessos (dono unico da tabela). Copia local para o de-para tarefa_times_dp; o RLS do promo-tarefas continua lendo departamento_id.';
create index if not exists acesso_usuario_time_id_idx on public.acesso_usuario (time_id) where time_id is not null;

insert into public.tarefa_times_dp (dp_departamento, time_id)
values ('compras', 'compras')
on conflict (dp_departamento) do update set time_id = excluded.time_id;

-- -----------------------------------------------------------------------------
-- 3. Prazo para reclamar com fornecedor/gravadora (LTP e SPOT)
-- -----------------------------------------------------------------------------
-- Negocio (E076): LTP = 30 dias CORRIDOS contados da retirada; SPOT = 7 dias
-- UTEIS contados do recebimento. Sem o prazo, a reclamacao vence em silencio e a
-- Promo paga a conta. Gravadora e fornecedor com tipo='local' (desvio d).
alter table public.fornecedores add column if not exists prazo_reclamacao_dias integer;
alter table public.fornecedores add column if not exists marco_inicial text;
alter table public.fornecedores add column if not exists prazo_em_dias_uteis boolean;

do $do$
begin
  if not exists (select 1 from pg_constraint where conname = 'fornecedores_prazo_reclamacao_dias_check') then
    alter table public.fornecedores
      add constraint fornecedores_prazo_reclamacao_dias_check
      check (prazo_reclamacao_dias is null or prazo_reclamacao_dias >= 0);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'fornecedores_marco_inicial_check') then
    alter table public.fornecedores
      add constraint fornecedores_marco_inicial_check
      check (marco_inicial is null or marco_inicial in ('retirada', 'entrega', 'nf'));
  end if;
end
$do$;

comment on column public.fornecedores.prazo_reclamacao_dias is
  'Dias para reclamar de ocorrencia de fornecimento. LTP: 30; SPOT: 7. Nulo = prazo nao cadastrado (R-22 ainda comunica a OCF).';
comment on column public.fornecedores.marco_inicial is
  'Fato que inicia a contagem: retirada, entrega ou nf.';
comment on column public.fornecedores.prazo_em_dias_uteis is
  'true = conta em dias uteis (SPOT: 7 uteis do recebimento); false/null = dias corridos (LTP: 30 da retirada).';

-- data_limite e situacao_prazo do prazo de reclamacao de um fornecedor.
-- Sem cadastro de prazo devolve zero linhas (data_limite nula). A conta em dias
-- uteis usa o calendario puro do kit (sem espelho de feriados, como no aceite g).
create or replace function public.prazo_reclamacao(
  p_fornecedor_id uuid,
  p_data_marco date,
  p_data_ocorrencia date
)
returns table (data_limite date, situacao_prazo text)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_dias   integer;
  v_uteis  boolean;
  v_limite date;
  v_situacao text;
begin
  if p_fornecedor_id is null or p_data_marco is null then
    return;
  end if;
  select f.prazo_reclamacao_dias, coalesce(f.prazo_em_dias_uteis, false)
    into v_dias, v_uteis
    from public.fornecedores f
   where f.id = p_fornecedor_id;
  if v_dias is null then
    return;
  end if;
  if v_uteis then
    v_limite := public.tarefas_somar_dias_uteis(p_data_marco, v_dias, null::date[]);
  else
    v_limite := p_data_marco + v_dias;
  end if;
  if p_data_ocorrencia is not null then
    v_situacao := case when p_data_ocorrencia <= v_limite then 'no_prazo' else 'prazo_vencido' end;
  end if;
  return query select v_limite, v_situacao;
end;
$$;
revoke all on function public.prazo_reclamacao(uuid,date,date) from public, anon;
grant execute on function public.prazo_reclamacao(uuid,date,date) to authenticated, service_role;
comment on function public.prazo_reclamacao(uuid,date,date) is
  'Prazo para reclamar: data_limite e situacao_prazo (no_prazo | prazo_vencido). Zero linhas quando o fornecedor nao tem prazo cadastrado.';
