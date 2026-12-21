CREATE OR REPLACE FUNCTION public.tarefas_antes_de_gravar()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
begin
  if current_user in ('authenticated', 'anon')
     and (tg_op = 'INSERT' or new.responsavel_id is distinct from old.responsavel_id) then
    new.responsavel_origem := 'manual';
  end if;
  if tg_op = 'UPDATE' then
    if new.status = 'done' and old.status <> 'done' and old.conclusao = 'por_evento'
       and coalesce(current_setting('promo_tarefas.via_evento', true), '') <> 'sim' then
      raise exception 'tarefa % só conclui pelo evento %', old.id, old.evento_conclusao
        using errcode = 'P0001', hint = 'conclusao_por_evento';
    end if;
    if new.prazo is distinct from old.prazo
       and current_user in ('authenticated', 'anon')
       and not public.tarefas_pode_mudar_prazo(old.responsavel_id, old.criado_por_id) then
      raise exception 'prazo da tarefa % so muda por quem criou ou pelo chefe do responsavel', old.id
        using errcode = '42501', hint = 'prazo_travado';
    end if;
    if new.status is distinct from old.status then
      new.status_mudou_em := now();
      if new.status = 'doing' and old.iniciada_em is null then new.iniciada_em := now(); end if;
      if new.status in ('done', 'cancelled') then
        if old.status in ('done', 'cancelled') and new.concluida_em is not distinct from old.concluida_em then
          new.concluida_em := now();
        end if;
        new.concluida_em := coalesce(new.concluida_em, now());
        new.lembrar_em := null;
        new.avisado_em := null;
      elsif old.status in ('done', 'cancelled') then
        new.concluida_em := null;
      end if;
      if new.status <> 'waiting' then new.motivo_espera := null; end if;
    end if;
    new.versao := old.versao + 1;
    new.updated_at := now();
  end if;
  return new;
end;
$function$
