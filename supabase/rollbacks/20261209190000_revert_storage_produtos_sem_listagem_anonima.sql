-- Rollback de 20261209190000_storage_produtos_sem_listagem_anonima.sql
--
-- Restaura a policy antiga, que dava SELECT em storage.objects (bucket
-- 'product-images', prefixo 'products/') tambem para o papel anon. So rode isto
-- se algum fluxo legitimo dependia de listagem anonima do bucket -- o grep de
-- 09/12/2026 nao achou nenhum no front.
begin;

drop policy if exists "storage_produtos_leitura_autenticada" on storage.objects;
drop policy if exists "storage_produtos_leitura_publica" on storage.objects;

create policy "storage_produtos_leitura_publica"
  on storage.objects
  for select
  to anon, authenticated
  using (bucket_id = 'product-images' and name like 'products/%');

commit;
