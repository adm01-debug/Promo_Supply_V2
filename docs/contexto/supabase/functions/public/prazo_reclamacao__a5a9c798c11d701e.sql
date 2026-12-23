CREATE OR REPLACE FUNCTION public.prazo_reclamacao(p_fornecedor_id uuid, p_data_marco date, p_data_ocorrencia date)
 RETURNS TABLE(data_limite date, situacao_prazo text)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_dias   integer;
  v_uteis  boolean;
  v_limite date;
  v_situacao text;
begin
  if p_fornecedor_id is null or p_data_marco is null then
    return;
  end if;
  select f.prazo_reclamacao_dias, coalesce(f.prazo_em_dias_uteis, false)
    into v_dias, v_uteis
    from public.fornecedores f
   where f.id = p_fornecedor_id;
  if v_dias is null then
    return;
  end if;
  if v_uteis then
    v_limite := public.tarefas_somar_dias_uteis(p_data_marco, v_dias, null::date[]);
  else
    v_limite := p_data_marco + v_dias;
  end if;
  if p_data_ocorrencia is not null then
    v_situacao := case when p_data_ocorrencia <= v_limite then 'no_prazo' else 'prazo_vencido' end;
  end if;
  return query select v_limite, v_situacao;
end;
$function$
