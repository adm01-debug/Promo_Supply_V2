-- Reversao de 20270107090000_promo_chaves_mestras.sql
--
-- Apaga o que a adocao do Supply criou: as 3 declaracoes de alvo, a coluna
-- singu_fornecedor_id (criada por chaves_mestras_aplicar) e, por ultimo, o
-- modelo inteiro. Nada de dado de negocio e tocado: a coluna criada era nula.
--
-- ATENCAO: so rode depois de confirmar que nenhum outro objeto depende destas
-- funcoes/views (o Singu e o Gifts nao consomem nada daqui).

delete from public.chave_mestra_alvo
 where tabela in ('public.fornecedores', 'public.fornecedor_homologacao', 'public.produtos');

drop view  if exists public.vw_chaves_sem_dono;
drop function if exists public.chaves_sem_dono();
drop function if exists public.chaves_mestras_aplicar();
drop table if exists public.chave_mestra_alvo;
drop table if exists public.chave_mestra_registro;

alter table if exists public.fornecedores drop column if exists singu_fornecedor_id;
alter table if exists public.fornecedor_homologacao drop column if exists singu_fornecedor_id;
alter table if exists public.produtos drop column if exists gifts_produto_id;