CREATE OR REPLACE FUNCTION public.evento_inbox_processar(p_evento_id uuid, p_processar text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  i         public.evento_inbox%rowtype;
  v_fn      text := coalesce(nullif(btrim(coalesce(p_processar, '')), ''), 'public.tarefas_processar_evento');
  v_ret     jsonb;
begin
  select * into i from public.evento_inbox where evento_id = p_evento_id;
  if not found or i.processado_em is not null then
    return null;
  end if;
  -- Sem a funcao (sistema sem tratador em SQL, ou copia do kit sem o tarefas):
  -- o evento fica na inbox para o tratador futuro. Nao e erro do emissor.
  if to_regprocedure(v_fn || '(uuid)') is null then
    return null;
  end if;
  begin
    if v_fn = 'public.tarefas_processar_evento' then
      v_ret := public.tarefas_processar_evento(p_evento_id);
    else
      execute format('select to_jsonb(%s($1))', v_fn) into v_ret using p_evento_id;
    end if;
  exception when others then
    insert into public.evento_inbox_erros (evento_id, tipo, erro)
    values (i.evento_id, i.tipo, left(SQLERRM, 2000))
    on conflict (evento_id) do update
      set erro = excluded.erro,
          tentativas = public.evento_inbox_erros.tentativas + 1,
          ultimo_em = now(),
          resolvido_em = null;
    return null;
  end;
  update public.evento_inbox set processado_em = now() where evento_id = p_evento_id;
  update public.evento_inbox_erros set resolvido_em = now()
   where evento_id = p_evento_id and resolvido_em is null;
  return v_ret;
end;
$function$
