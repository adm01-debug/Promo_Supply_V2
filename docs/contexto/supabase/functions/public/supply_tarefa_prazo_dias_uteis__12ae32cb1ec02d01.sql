CREATE OR REPLACE FUNCTION public.supply_tarefa_prazo_dias_uteis()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
$function$
