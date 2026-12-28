-- R-17 ("liberar a compra do fabricado no mesmo dia util") pode cair depois das
-- 18:00, e o prazo saia no dia util SEGUINTE. A E076 (20261222120000) fazia
-- `v_dia + 1` quando passava das 18:00 e depois ainda pedia o proximo dia util:
-- o "+1" era aplicado duas vezes (o proximo dia util e' inclusive, e a soma de
-- dias uteis e' exclusiva). A prova e076 passou a ser vermelha sempre que o CI
-- roda depois das 18:00 de Sao Paulo ("i: R-17 com prazo fora do mesmo dia util").
--
-- O gatilho supply_tarefa_prazo_dias_uteis e' reescrito abaixo com o relogio
-- calculado uma vez so': fim do expediente do dia util corrente; depois das
-- 18:00, do proximo dia util. A versao anterior fica como esta.
--
-- Sem gancho de teste: o gatilho usa sempre o relogio real (o gancho anterior nao
-- funcionava, porque a configuracao local da transacao expirava antes do INSERT).
create or replace function public.supply_tarefa_prazo_dias_uteis()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  c_fuso constant text := 'America/Sao_Paulo';
  v_dias integer;
  v_agora timestamp;
  v_dia date;
  v_limite date;
begin
  if new.prazo is not null or new.regra_id is null then
    return new;
  end if;
  select r.prazo_dias_uteis into v_dias
    from public.regras_tarefa r
   where r.id = new.regra_id;
  if v_dias is null then
    return new;
  end if;
  v_agora := now() at time zone c_fuso;
  -- (O gancho de relogio que existia aqui foi retirado: `set_config(..., true)`
  -- vale so' na transacao, e o gatilho roda no INSERT do bloco seguinte, quando a
  -- configuracao ja' tinha voltado ao valor anterior -- a prova nao era adiada
  -- mesmo as 16h. A prova e076 empurra o relogio de outro jeito.)
  -- Fim do expediente do dia util corrente. Depois das 18:00 o expediente ja
  -- acabou: o relogio anda UM dia util (nunca dois).
  v_dia := public.tarefas_proximo_dia_util(v_agora::date, null);
  if v_dia = v_agora::date and v_agora::time > time '18:00' then
    v_dia := public.tarefas_somar_dias_uteis(v_dia, 1, null::date[]);
  end if;
  v_limite := public.tarefas_somar_dias_uteis(v_dia, v_dias, null::date[]);
  new.prazo := (v_limite + time '18:00') at time zone c_fuso;
  return new;
end;
$$;
revoke all on function public.supply_tarefa_prazo_dias_uteis() from public, anon, authenticated;

comment on function public.supply_tarefa_prazo_dias_uteis() is
  'Antes do insert em tarefas do Supply, converte regras_tarefa.prazo_dias_uteis no fim do expediente (18:00 America/Sao_Paulo). Depois das 18:00 conta do proximo dia util.';

-- Auto-registro no ledger, como as migrations manuais: sem a linha o proximo
-- `supabase db push` tentaria aplicar de novo. Nas provas SQL o schema
-- supabase_migrations nao existe, e ai o bloco nao faz nada.
do $ledger$
begin
  if exists (select 1 from pg_catalog.pg_namespace where nspname = 'supabase_migrations') then
    insert into supabase_migrations.schema_migrations (version, name)
      values ('20261230120000', 'r17_prazo_fim_do_expediente')
      on conflict do nothing;
  end if;
end
$ledger$;
