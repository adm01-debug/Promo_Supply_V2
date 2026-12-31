-- O.S. fechada a menos de 1 hora do fim do expediente vence na manha seguinte.
--
-- A R-17 ("liberar a compra do fabricado", `prazo_dias_uteis = 0`) vence as 18:00 do mesmo
-- dia util. Fechada as 17:30, a O.S. deixava meia hora para Compras. Decisao de 27/12/2026:
-- a partir das 17:00, o prazo e o meio-dia do proximo dia util. Vale tambem depois das
-- 18:00, para quem fecha mais tarde nao ganhar prazo maior do que quem fecha as 17:30.
--
-- Desde o kit 0.23 (20270110100000) o motor ja calcula o prazo em dias uteis antes de
-- gravar, e este gatilho so agia com o prazo vazio. A regra nova roda antes desse teste.
-- O resto do gatilho fica como estava.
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
  if new.regra_id is null then
    return new;
  end if;
  select r.prazo_dias_uteis into v_dias
    from public.regras_tarefa r
   where r.id = new.regra_id;
  if v_dias is null then
    return new;
  end if;
  -- `supplyprova.agora` so existe na prova (e076), para ela nao depender da hora em que roda.
  v_agora := coalesce(nullif(current_setting('supplyprova.agora', true), '')::timestamp,
                      now() at time zone c_fuso);

  if v_dias = 0 and v_agora::time > time '17:00' and public.tarefas_eh_dia_util(v_agora::date) then
    v_dia := public.tarefas_proximo_dia_util(v_agora::date + 1, public.tarefas_feriados_do_espelho());
    new.prazo := (v_dia + time '12:00') at time zone c_fuso;
    return new;
  end if;

  if new.prazo is not null then
    return new;
  end if;
  -- Fim do expediente do dia util corrente. Depois das 18:00 o expediente ja
  -- acabou: o relogio anda UM dia util (nunca dois).
  v_dia := public.tarefas_proximo_dia_util(v_agora::date, null);
  if v_dia = v_agora::date and v_agora::time > time '18:00' then
    v_dia := public.tarefas_somar_dias_uteis(v_dia, 1, null::date[]);
  end if;
  v_limite := public.tarefas_somar_dias_uteis(v_dia, v_dias, null::date[]);
  new.prazo := (v_limite + time '18:00') at time zone c_fuso;
  return new;
end;
$$;
