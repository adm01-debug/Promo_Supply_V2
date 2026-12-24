-- Reverte 20261230120000_r17_prazo_fim_do_expediente.sql: devolve o gatilho
-- supply_tarefa_prazo_dias_uteis a versao da E076 (20261222120000), inclusive o
-- "+1" que pulava um dia util depois das 18:00.
create or replace function public.supply_tarefa_prazo_dias_uteis()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  c_fuso constant text := 'America/Sao_Paulo';
  v_dias integer;
  v_agora timestamp;
  v_dia date;
  v_limite date;
begin
  if new.prazo is not null or new.regra_id is null then
    return new;
  end if;
  select r.prazo_dias_uteis into v_dias
    from public.regras_tarefa r
   where r.id = new.regra_id;
  if v_dias is null then
    return new;
  end if;
  v_agora := now() at time zone c_fuso;
  v_dia := v_agora::date;
  if v_agora::time > time '18:00' then
    v_dia := v_dia + 1;
  end if;
  v_limite := public.tarefas_somar_dias_uteis(public.tarefas_proximo_dia_util(v_dia, null), v_dias, null::date[]);
  new.prazo := (v_limite + time '18:00') at time zone c_fuso;
  return new;
end;
$$;
revoke all on function public.supply_tarefa_prazo_dias_uteis() from public, anon, authenticated;
