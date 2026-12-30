-- Pecas da E076 que a 20270112140000 usa e o banco do triagem_ok.sh nao tem.
alter table public.pedido_ocorrencias add column if not exists situacao_prazo text, add column if not exists data_limite_reclamacao date;
create or replace function public.prazo_reclamacao(uuid, date, date) returns table (data_limite date, situacao_prazo text) language sql as $$ select null::date, null::text $$;
create or replace function public.supply_processar_evento_tarefas(uuid, text, text, jsonb) returns jsonb language sql as $$ select '{}'::jsonb $$;
