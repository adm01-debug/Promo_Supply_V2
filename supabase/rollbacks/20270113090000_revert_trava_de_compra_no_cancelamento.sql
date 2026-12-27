-- Volta da 20270113090000: solta toda trava e desliga a entrada.
-- As consultas, os itens e as tarefas ja criadas FICAM: nada se apaga.
select cron.unschedule('consultas-de-cancelamento-vencidas');
drop trigger if exists a1_guard_pedido_compra_travada on public.pedidos;
update public.regras_tarefa set ativa = false where sistema = 'supply' and tipo = 'confirmar_compra_por_fora';
drop function if exists public.varrer_consultas_de_cancelamento();
drop function if exists public.soltar_trava_de_compra(uuid, text);
drop function if exists public.responder_compra_por_fora(uuid, jsonb, jsonb);
drop function if exists public.registrar_cancelamento_decidido(uuid, text, timestamptz, jsonb, jsonb);
drop function if exists public.registrar_cancelamento_solicitado(uuid, text, timestamptz, jsonb, jsonb);
drop function if exists public.consulta_de_cancelamento_fechar_tarefa(uuid, text);
drop function if exists public.consulta_de_cancelamento_avisar(uuid, text);
drop function if exists public.guard_pedido_compra_travada();
drop function if exists public.trava_de_compra(uuid);
