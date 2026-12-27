-- Para onde vai a resposta de Compras ao item fora do catalogo, e de onde vem a foto dele.
-- Nasce desligado: liga quando a senha (PROMO_EVENTOS_GIFTS) e o receptor do Promo Gifts estiverem
-- no ar. Idempotente. Volta: supabase/rollbacks/20270112100000_revert_destino_gifts_desligado.sql.
insert into public.evento_destinos (nome, url, tipos, segredo_env, ativo)
values ('gifts', 'https://doufsxqlfjyuvxuezpln.supabase.co/functions/v1/eventos-inbox',
        array['cotacao.respondida'], 'PROMO_EVENTOS_GIFTS', false)
on conflict (nome) do nothing;
