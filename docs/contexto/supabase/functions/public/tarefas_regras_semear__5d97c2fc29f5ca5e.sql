CREATE OR REPLACE FUNCTION public.tarefas_regras_semear(p_sistema text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_sis     text := lower(btrim(coalesce(p_sistema, '')));
  s         jsonb;
  v_quadro  public.tarefa_quadros%rowtype;
  v_coluna  uuid;
  v_criadas text[] := '{}';
  v_havia   text[] := '{}';
  v_sem_quadro text[] := '{}';
begin
  if not exists (select 1 from public.tarefas_regras_semente(v_sis)) then
    raise exception 'sistema_sem_regra_na_semente: %', p_sistema using errcode = '22023';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('promo_tarefas:semente:' || v_sis, 0));
  for s in select x from public.tarefas_regras_semente(v_sis) as x loop
    if exists (select 1 from public.regras_tarefa r
                where r.sistema = v_sis
                  and (r.chave_regra = s->>'chave_regra'
                       or (r.chave_regra is null and r.evento = s->>'evento'
                           and starts_with(r.nome, 'R-' || lpad(s->>'regra', 2, '0') || ' ')))) then
      v_havia := v_havia || (s->>'chave_regra');
      continue;
    end if;
    v_quadro := null;
    v_coluna := null;
    select q.* into v_quadro from public.tarefa_quadros q
     where q.sistema = v_sis and q.slug = s->>'quadro' and q.ativo;
    if v_quadro.id is null then
      v_sem_quadro := v_sem_quadro || (s->>'chave_regra');
    else
      select c.id into v_coluna from public.tarefa_colunas c
       where c.quadro_id = v_quadro.id and c.ativo and c.status in ('todo', 'backlog')
       order by (c.nome = s->>'coluna') desc nulls last, (c.status = 'todo') desc, c.posicao, c.id
       limit 1;
    end if;
    insert into public.regras_tarefa (
      sistema, chave_regra, nome, evento, condicao, tipo, titulo_modelo, descricao_modelo, time_id, quadro_id, coluna_id,
      responsavel, sla_horas_uteis, prazo_dias_uteis, prazo_horas_corridas, prazo_campo, checklist_modelo, chave_negocio,
      conclusao, evento_conclusao, condicao_conclusao, para_cada, prioridade, ativa)
    values (
      v_sis, s->>'chave_regra', s->>'nome', s->>'evento',
      -- Folha sozinha vira grupo: é o formato que o check da tabela aceita.
      case when s->'condicao' ? 'campo' then jsonb_build_array(s->'condicao') else coalesce(s->'condicao', '[]'::jsonb) end,
      s->>'tipo', s->>'titulo_modelo', s->>'descricao_modelo', coalesce(v_quadro.time_id, s->>'time_id'), v_quadro.id, v_coluna,
      s->'responsavel', (s->>'sla_horas_uteis')::numeric, (s->>'prazo_dias_uteis')::integer, (s->>'prazo_horas_corridas')::numeric,
      s->>'prazo_campo', coalesce(s->'checklist_modelo', '[]'::jsonb), s->>'chave_negocio',
      s->>'conclusao', s->>'evento_conclusao',
      case when s->'condicao_conclusao' ? 'campo' then jsonb_build_array(s->'condicao_conclusao') else coalesce(s->'condicao_conclusao', '[]'::jsonb) end,
      s->>'para_cada', s->>'prioridade', false);
    v_criadas := v_criadas || (s->>'chave_regra');
  end loop;
  return jsonb_build_object('sistema', v_sis, 'criadas_desligadas', to_jsonb(v_criadas), 'ja_existiam', to_jsonb(v_havia),
                            'sem_quadro', to_jsonb(v_sem_quadro));
end;
$function$
