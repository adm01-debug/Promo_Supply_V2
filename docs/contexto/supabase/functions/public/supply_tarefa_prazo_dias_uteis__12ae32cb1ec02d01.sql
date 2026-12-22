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
  -- Depois das 18:00 o expediente ja acabou: o relogio comeca no proximo dia util.
  if v_agora::time > time '18:00' then
    v_dia := v_dia + 1;
  end if;
  v_limite := public.tarefas_somar_dias_uteis(public.tarefas_proximo_dia_util(v_dia, null), v_dias, null::date[]);
  new.prazo := (v_limite + time '18:00') at time zone c_fuso;
  return new;
end;
$function$
