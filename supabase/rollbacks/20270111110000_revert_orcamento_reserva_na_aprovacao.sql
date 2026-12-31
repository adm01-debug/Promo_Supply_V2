-- Rollback de 20270111110000_orcamento_reserva_na_aprovacao_consumo_no_pagamento.sql
--
-- Desfaz a troca da regra de orcamento: os gatilhos novos (trg_orcamento_*) saem
-- e os antigos voltam a apontar sua funcao. As 3 funcoes antigas foram deixadas
-- sem efeito (corpo vazio) pela migration; aqui o corpo delas NAO e reescrito,
-- porque o texto original vive nas migrations de 2026 e reescreve-lo aqui seria
-- uma copia que envelhece. Por isso o rollback restaura o gatilho apontando para
-- a funcao se ela ainda tiver corpo, e aborta se o razao ja tiver linha: desfazer
-- com historico de orcamento gravado deixaria os saldos sem rastro.
begin;

do $guarda$
declare
  v_linhas bigint;
begin
  if to_regclass('public.budget_transactions') is not null then
    execute 'select count(*) from public.budget_transactions' into v_linhas;
    if v_linhas > 0 then
      raise exception 'budget_transactions tem % linha(s): desfazer apagaria o razao do orcamento. Decida antes.', v_linhas;
    end if;
  end if;
end
$guarda$;

drop trigger if exists trg_orcamento_solicitacoes on public.solicitacoes;
drop trigger if exists trg_orcamento_pedidos on public.pedidos;
drop trigger if exists trg_orcamento_pagamentos on public.pagamentos;
drop trigger if exists trg_orcamento_saldo_inicial on public.department_budgets;
drop trigger if exists trg_approval_steps_fecha_fluxo on public.approval_steps;

-- Os nomes e assinaturas voltam a existir; o corpo volta pela migration de origem.
create or replace function public.update_budget_on_solicitacao_change()
returns trigger language plpgsql set search_path = public as $f$
begin
  return coalesce(new, old);
end
$f$;

create trigger trg_update_budget_on_solicitacao
  after insert or update or delete on public.solicitacoes
  for each row execute function public.update_budget_on_solicitacao_change();

create trigger trg_pedido_budget_sync
  after insert or update or delete on public.pedidos
  for each row execute function public.handle_pedido_budget_realization();

create trigger sync_budget_payment_trigger
  after insert or update or delete on public.pagamentos
  for each row execute function public.sync_budget_on_payment();

commit;
