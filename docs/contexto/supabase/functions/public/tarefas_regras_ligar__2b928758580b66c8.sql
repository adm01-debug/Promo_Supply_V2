CREATE OR REPLACE FUNCTION public.tarefas_regras_ligar(p_sistema text, p_chaves text[], p_ligar boolean DEFAULT true)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_n integer;
begin
  if coalesce(cardinality(p_chaves), 0) = 0 then
    raise exception 'chaves_obrigatorias' using errcode = '22023',
      hint = 'diga quais: tarefas_regras_ligar(''supply'', array[''R-20''])';
  end if;
  update public.regras_tarefa r set ativa = p_ligar, atualizado_em = now()
   where r.sistema = lower(btrim(p_sistema)) and r.chave_regra = any (p_chaves) and r.ativa is distinct from p_ligar;
  get diagnostics v_n = row_count;
  return v_n;
end;
$function$
