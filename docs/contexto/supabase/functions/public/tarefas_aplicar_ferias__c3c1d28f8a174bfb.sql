CREATE OR REPLACE FUNCTION public.tarefas_aplicar_ferias(p_tipo text, p_dados jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_id     text := coalesce(nullif(p_dados->>'dp_ferias_id', ''), nullif(p_dados->>'ferias_id', ''));
  v_col    uuid := coalesce(nullif(p_dados->>'dp_colaborador_id', ''), nullif(p_dados->>'colaborador_id', ''))::uuid;
  v_inicio date := nullif(p_dados->>'data_inicio', '')::date;
  v_fim    date := nullif(p_dados->>'data_fim', '')::date;
  v_em     timestamptz := coalesce(nullif(p_dados->>'ocorrido_em', '')::timestamptz, now());
  v_status text := coalesce(p_dados->>'status', '');
  v_sit    text;
  v_n      int;
begin
  if v_id is null or v_col is null then
    raise exception 'ferias_sem_id_ou_colaborador' using errcode = '22023';
  end if;
  v_sit := case
    when p_tipo = 'ferias.cancelada' or p_dados->>'cancelado' = 'true' then 'cancelada'
    when p_tipo = 'ferias.concluida' then 'encerrada'
    when p_tipo in ('ferias.aprovada', 'ferias.iniciada') then 'marcada'
    when p_tipo = 'ferias.alterada' and v_status in ('aprovada', 'agendada', 'em_gozo', 'em_andamento') then 'marcada'
    when p_tipo = 'ferias.alterada' and v_status in ('concluida', 'vencida') then 'encerrada'
    when p_tipo = 'ferias.alterada' and v_status in ('cancelada', 'rejeitada') then 'cancelada'
  end;
  if v_sit is null then
    -- Pedido ainda em análise. Se já valia e voltou para análise, deixa de valer.
    update public.tarefa_ferias set situacao = 'cancelada', ocorrido_em = v_em, atualizado_em = now()
     where dp_ferias_id = v_id and situacao = 'marcada' and ocorrido_em <= v_em and p_tipo = 'ferias.alterada';
    get diagnostics v_n = row_count;
    return jsonb_strip_nulls(jsonb_build_object('colaborador_id', v_col, 'aplicado', v_n > 0,
      'motivo', case when v_n = 0 then 'ferias_nao_aprovadas' end));
  end if;
  if v_inicio is null or v_fim is null then
    if v_sit = 'marcada' then
      raise exception 'ferias_sem_periodo' using errcode = '22023';
    end if;
    update public.tarefa_ferias set situacao = v_sit, ocorrido_em = v_em, atualizado_em = now()
     where dp_ferias_id = v_id and ocorrido_em <= v_em;
  else
    -- Cancelada que chega antes da aprovada também grava: senão a aprovada atrasada valeria.
    insert into public.tarefa_ferias (dp_ferias_id, colaborador_id, inicio, fim, situacao, ocorrido_em)
    values (v_id, v_col, v_inicio, v_fim, v_sit, v_em)
    on conflict (dp_ferias_id) do update set
      colaborador_id = excluded.colaborador_id, inicio = excluded.inicio, fim = excluded.fim,
      situacao = excluded.situacao, ocorrido_em = excluded.ocorrido_em, atualizado_em = now()
    where public.tarefa_ferias.ocorrido_em <= excluded.ocorrido_em;
  end if;
  get diagnostics v_n = row_count;
  return jsonb_strip_nulls(jsonb_build_object('colaborador_id', v_col, 'aplicado', v_n > 0, 'situacao', v_sit,
    'motivo', case when v_n = 0 then 'evento_mais_velho' end));
end;
$function$
