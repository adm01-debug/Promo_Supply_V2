-- Volta da 20270112090000: desliga a entrada e a resposta.
-- A tabela, as cotacoes e as tarefas ja criadas FICAM: nada se apaga.
-- Para religar: aplicar a migration de novo e voltar a regra para `ativa = true`.
update public.regras_tarefa set ativa = false where sistema = 'supply' and tipo = 'cotar_item_fora_catalogo';
drop function if exists public.responder_pedido_de_cotacao(uuid, jsonb);
drop function if exists public.registrar_cotacao_cancelada(uuid, text, timestamptz, jsonb, jsonb);
drop function if exists public.registrar_cotacao_solicitada(uuid, text, timestamptz, jsonb, jsonb);
drop function if exists public.pedido_de_cotacao_fechar_tarefa(public.pedidos_de_cotacao, text);
