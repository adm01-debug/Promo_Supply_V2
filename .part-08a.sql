
-- -----------------------------------------------------------------------------
-- 8. Varredura diaria de prazos + cron + saude da agenda
-- -----------------------------------------------------------------------------
-- Negocio: a tarefa de reclamar com o fornecedor (R-22) nasce com SLA de 4 h
-- uteis, mas o direito de reclamar termina na data-limite (LTP 30 dias da
-- retirada; SPOT 7 dias uteis do recebimento). Se a data-limite cair antes do
-- SLA, a tarefa vence depois do direito acabar. Esta varredura diaria, em dia
-- util, encolhe o prazo para a data-limite (meio-dia de Sao Paulo) e avisa por
-- WARNING. Idempotente: so mexe em tarefa cujo prazo ja passou da data-limite.
create or replace function public.tarefas_varrer_prazos(p_agora timestamptz default now())
returns integer
language plpgsql
security definer
set search_path = ''
as $$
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
$$;
revoke all on function public.tarefas_varrer_prazos(timestamptz) from public, anon, authenticated;
grant execute on function public.tarefas_varrer_prazos(timestamptz) to service_role;
comment on function public.tarefas_varrer_prazos(timestamptz) is
  'Varredura diaria (dias uteis) das tarefas reclamar_fornecedor: encolhe o prazo para a data-limite de reclamacao da ocorrencia. So service_role.';

do $do$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('tarefas-varrer-prazos', '35 11 * * 1-5', 'select public.tarefas_varrer_prazos()');
  end if;
end
$do$;

-- A saude da agenda passa a cobrar o job novo: se ele sumir do cron, a funcao
-- devolve agendado=false e o alerta aparece.
create or replace function public.promo_tarefas_agenda_saude()
returns table (nome text, agendado boolean, ativo boolean, ultima_execucao timestamptz, ultimo_status text)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_jobs constant text[] := array['promo-tarefas-varrer-atrasos', 'promo-tarefas-robos', 'tarefas-varrer-prazos'];
  v_historico text := 'null::timestamptz, null::text';
  v_juncao text := '';
begin
  if not exists (select 1 from pg_catalog.pg_extension e where e.extname = 'pg_cron')
     or pg_catalog.to_regclass('cron.job') is null then
    return query select u, false, false, null::timestamptz, null::text
                   from pg_catalog.unnest(v_jobs) as u;
    return;
  end if;
  if pg_catalog.to_regclass('cron.job_run_details') is not null then
    v_historico := 'r.start_time, r.status::text';
    v_juncao := 'left join lateral (select d.start_time, d.status from cron.job_run_details d
                                     where d.jobid = j.jobid order by d.runid desc limit 1) r on true';
  end if;
  return query execute
    'select u, j.jobid is not null, coalesce(j.active, false), ' || v_historico || '
       from pg_catalog.unnest($1) as u
       left join lateral (select c.jobid, c.active from cron.job c
                           where c.jobname = u and c.database = pg_catalog.current_database()
                           order by c.active desc, c.jobid desc limit 1) j on true ' || v_juncao
    using v_jobs;
end;
$$;
revoke all on function public.promo_tarefas_agenda_saude() from public, anon, authenticated;
grant execute on function public.promo_tarefas_agenda_saude() to service_role;

-- -----------------------------------------------------------------------------
-- 9. compra.emitida passa a sair tambem pelo kit (chave 'compra:{oc}')
-- -----------------------------------------------------------------------------
-- Funcao real do Supply com dois acrescimos: monta v_ids/v_dados uma vez e,
-- depois da integration_outbox legada (Estoki), publica pelo barramento do kit
-- com a chave de negocio 'compra:{oc}'. O receptor do Estoki e idempotente
-- (advisory lock por OC + ON CONFLICT DO NOTHING), entao a dupla entrega e
-- segura. Guarda de versao: so publica se eventos_publicar de 6 argumentos existe.
