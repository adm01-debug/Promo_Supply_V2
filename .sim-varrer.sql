\set ON_ERROR_STOP on
-- simula tarefa com prazo maior que a data-limite (28/12) para a varredura encolher
update public.tarefas set prazo = '2026-12-31T18:00:00+00' where chave_idempotencia like '%:ocorrencia:OCF-2';
select public.tarefas_varrer_prazos('2026-12-21T12:00:00-03:00'::timestamptz) as encolhidas;
select titulo, prazo at time zone 'America/Sao_Paulo' as prazo_sp, status from public.tarefas where chave_idempotencia like '%:ocorrencia:OCF-2';
-- nao dia util (sabado 2026-12-19) -> 0
select public.tarefas_varrer_prazos('2026-12-19T12:00:00-03:00'::timestamptz) as sabado;
