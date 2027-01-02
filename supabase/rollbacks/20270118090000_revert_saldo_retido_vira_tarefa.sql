-- Desfaz 20270118090000_saldo_retido_vira_tarefa.sql (E354). Nada e apagado: a regra fica
-- desligada e as tarefas ja criadas continuam no quadro.
-- Rodar com psql -v ON_ERROR_STOP=1 -1.
update public.regras_tarefa set ativa = false
 where sistema = 'supply' and nome = 'E354 Resolver saldo retido do fabricante';

create or replace function public.saldo_do_fabricado_atualizar(p_pedido_id uuid, p_aprovar boolean)
returns integer language plpgsql security definer set search_path = '' as $$
declare
  v_n integer := 0;
  v_papel text := coalesce(current_setting('request.jwt.claim.role', true), '');
begin
  perform set_config('request.jwt.claim.role', 'service_role', true);
  if public.saldo_retido_por(p_pedido_id) is not null then
    update public.pagamentos set parcela_retida_em = now()
     where pedido_id = p_pedido_id and gatilho = 'triagem_aprovada' and parcela_retida_em is null;
  else
    update public.pagamentos set parcela_retida_em = null
     where pedido_id = p_pedido_id and parcela_retida_em is not null;
    if p_aprovar then
      update public.pagamentos set status = 'aprovado'
       where pedido_id = p_pedido_id and gatilho = 'triagem_aprovada' and status in ('pendente', 'atrasado');
      get diagnostics v_n = row_count;
    end if;
  end if;
  perform set_config('request.jwt.claim.role', v_papel, true);
  return v_n;
end;
$$;
revoke all on function public.saldo_do_fabricado_atualizar(uuid, boolean) from public, anon, authenticated, service_role;

drop function if exists public.saldo_retido_tarefa(uuid);
