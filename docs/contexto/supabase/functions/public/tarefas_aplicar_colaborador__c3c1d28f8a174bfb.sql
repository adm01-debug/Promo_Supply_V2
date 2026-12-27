CREATE OR REPLACE FUNCTION public.tarefas_aplicar_colaborador(p_tipo text, p_dados jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  u        public.acesso_usuario%rowtype;
  v_achou  boolean;
  v_id     uuid := coalesce(nullif(p_dados->>'colaborador_id', ''), nullif(p_dados->>'dp_colaborador_id', ''))::uuid;
  v_em     timestamptz := nullif(p_dados->>'atualizado_em', '')::timestamptz;
  v_time   text;
  v_dep    text;
  v_cargo  text;
  v_chefe  uuid;
  -- Só o cargo.alterado traz o anterior; nos outros não há como saber se mudou.
  v_mudou_dep boolean := p_tipo = 'colaborador.cargo.alterado'
    and (nullif(p_dados->>'departamento_id', '') is distinct from nullif(p_dados->>'departamento_id_anterior', '')
         or lower(btrim(coalesce(p_dados->>'departamento', ''))) <> lower(btrim(coalesce(p_dados->>'departamento_anterior', ''))));
begin
  if v_id is null then
    raise exception 'colaborador_sem_id' using errcode = '22023';
  end if;
  select * into u from public.acesso_usuario where dp_colaborador_id = v_id for update;
  v_achou := found;
  if v_achou and u.dp_atualizado_em is not null and v_em is not null and v_em < u.dp_atualizado_em then
    return jsonb_build_object('colaborador_id', v_id, 'aplicado', false, 'motivo', 'evento_mais_velho');
  end if;

  select d.time_id into v_time from public.tarefa_times_dp d
   where d.dp_departamento in (nullif(p_dados->>'departamento_id', ''), nullif(p_dados->>'dp_departamento_id', ''),
                               lower(btrim(nullif(p_dados->>'departamento', ''))))
   order by (d.dp_departamento = lower(btrim(coalesce(p_dados->>'departamento', '')))), d.dp_departamento
   limit 1;
  v_dep := coalesce(v_time,
                    case when v_achou and not v_mudou_dep then u.departamento_id end,
                    nullif(p_dados->>'departamento_id', ''), nullif(p_dados->>'dp_departamento_id', ''));
  v_cargo := case when p_dados ? 'cargo_id' or p_dados ? 'dp_cargo_id'
                  then coalesce(nullif(p_dados->>'cargo_id', ''), nullif(p_dados->>'dp_cargo_id', ''))
                  else u.cargo_id end;
  if p_dados ? 'chefe_id' then
    v_chefe := nullif(p_dados->>'chefe_id', '')::uuid;   -- chefe_id e pessoa, como no DP
  else
    v_chefe := u.chefe_id;
  end if;

  insert into public.acesso_usuario (colaborador_id, dp_colaborador_id, email, ativo, departamento_id, time_id, chefe_id,
                                     cargo_id, situacao, dp_atualizado_em, atualizado_em)
  values (v_id, v_id,
          coalesce(nullif(p_dados->>'email_corporativo', ''), u.email, ''),
          case when p_tipo = 'colaborador.desligado' then false
               else coalesce((p_dados->>'ativo')::boolean, u.ativo, true) end,
          v_dep, coalesce(v_time, case when not v_mudou_dep then u.time_id end), v_chefe, v_cargo,
          case when p_tipo = 'colaborador.desligado' then 'desligado'
               else coalesce(nullif(p_dados->>'status', ''), u.situacao) end,
          coalesce(v_em, u.dp_atualizado_em), now())
  on conflict (colaborador_id) do update set
    -- Espelho, nao sobrescrita: linha da TI pode ter so `auth_user_id` (login) ou so
    -- `colaborador_id`; o evento do DP nao pode apagar o que o outro lado gravou.
    dp_colaborador_id = coalesce(excluded.dp_colaborador_id, acesso_usuario.dp_colaborador_id),
    email = excluded.email, ativo = excluded.ativo, departamento_id = excluded.departamento_id,
    time_id = excluded.time_id,
    chefe_id = excluded.chefe_id, cargo_id = excluded.cargo_id, situacao = excluded.situacao,
    dp_atualizado_em = excluded.dp_atualizado_em, atualizado_em = now();
  return jsonb_strip_nulls(jsonb_build_object('colaborador_id', v_id, 'aplicado', true,
    'aviso', case when v_time is null and coalesce(p_dados->>'departamento_id', p_dados->>'departamento') is not null
                  then 'departamento_sem_de_para' end));
end;
$function$
