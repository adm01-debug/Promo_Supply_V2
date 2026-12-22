CREATE OR REPLACE FUNCTION public.tarefas_varrer_prazos(p_agora timestamp with time zone DEFAULT now())
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  c_fuso constant text := 'America/Sao_Paulo';
  v_hoje date;
  v_limite date;
  v_novo timestamptz;
  v_qtd integer := 0;
  t record;
begin
  if p_agora is null then
    raise exception 'varrer_prazos_sem_data' using errcode = '22023';
  end if;
  v_hoje := (p_agora at time zone c_fuso)::date;
  if not public.tarefas_eh_dia_util(v_hoje) then
    return 0;
  end if;

  for t in
    select x.id, x.prazo, x.ref_id
      from public.tarefas x
     where x.sistema = 'supply'
       and x.tipo = 'reclamar_fornecedor'
       and x.status not in ('done', 'cancelled')
       and x.ref_tipo = 'ocorrencia'
       and x.ref_id is not null
       and x.prazo is not null
       and isfinite(x.prazo)
     order by x.prazo, x.id
  loop
    select o.data_limite_reclamacao into v_limite
      from public.pedido_ocorrencias o
     where o.id = t.ref_id;
    continue when v_limite is null;
    continue when (t.prazo at time zone c_fuso)::date <= v_limite;
    v_novo := (v_limite + time '12:00') at time zone c_fuso;
    begin
      update public.tarefas set prazo = v_novo where id = t.id;
      raise warning 'promo-tarefas: prazo da tarefa % (reclamar fornecedor) ajustado para a data-limite de reclamacao %', t.id, v_limite;
      v_qtd := v_qtd + 1;
    exception when others then
      raise warning 'promo-tarefas: prazo da tarefa % nao ajustado: %', t.id, sqlerrm;
    end;
  end loop;
  return v_qtd;
end;
$function$
