alter table public.pedidos drop constraint if exists pedidos_valor_total_nao_negativo;
alter table public.pedidos drop constraint if exists pedidos_valor_frete_nao_negativo;
alter table public.pedidos drop constraint if exists pedidos_desconto_nao_negativo;
alter table public.pedidos drop constraint if exists pedidos_taxa_conversao_positiva;
