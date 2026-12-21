CREATE OR REPLACE FUNCTION public.tarefas_conferir_checklist()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if coalesce(current_setting('promo_tarefas.via_evento', true), '') = 'sim' then
    return new;
  end if;
  if new.status = 'done' and old.status <> 'done' and exists (
       select 1 from public.tarefa_checklist c
        where c.tarefa_id = new.id and c.obrigatorio and not c.feito) then
    raise exception 'tarefa % tem item obrigatório pendente no checklist', new.id
      using errcode = 'P0001', hint = 'checklist_obrigatorio';
  end if;
  return new;
end;
$function$
