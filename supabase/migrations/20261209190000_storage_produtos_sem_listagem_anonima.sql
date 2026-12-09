-- Fecha a enumeracao anonima do bucket 'product-images'.
--
-- A policy `storage_produtos_leitura_publica` dava SELECT em storage.objects, para
-- bucket_id='product-images' e name LIKE 'products/%', aos papeis anon E authenticated.
-- Em `storage.objects`, a mesma policy de SELECT governa tanto "baixar um arquivo que ja
-- se conhece o nome" quanto "listar/enumerar" (POST /storage/v1/object/list com prefix):
-- qualquer visitante anonimo, sem login, conseguia listar o nome de todo arquivo do
-- bucket -- enumeracao de dado que deveria exigir sessao.
--
-- O bucket e PUBLIC (storage.buckets.public=true), entao o download por URL publica
-- (`/storage/v1/object/public/...`) nao passa por RLS nenhuma -- fechar a policy de
-- SELECT no banco nao tira a capacidade de exibir imagem publica, so a de listar.
--
-- Medido em 09/12/2026 (grep em src/): nenhum arquivo do front chama
-- `supabase.storage.from('product-images')` -- nem para `.list()` nem para `.upload()`
-- nem para URL assinada. O bucket e resquicio do catalogo proprio em extincao
-- (docs/agentes/catalogo-e-fornecedores.md); autenticado mantem a leitura, por
-- seguranca, para nao quebrar um fluxo interno que o grep nao tenha pego.

do $$
begin
  if exists (
    select 1 from pg_policies
    where schemaname = 'storage' and tablename = 'objects'
      and policyname = 'storage_produtos_leitura_publica'
  ) then
    drop policy "storage_produtos_leitura_publica" on storage.objects;
  end if;
end $$;

drop policy if exists "storage_produtos_leitura_autenticada" on storage.objects;
create policy "storage_produtos_leitura_autenticada"
  on storage.objects
  for select
  to authenticated
  using (bucket_id = 'product-images' and name like 'products/%');

do $prova$
declare
  v_anon_pode boolean;
  v_auth_pode boolean;
begin
  select exists (
    select 1 from pg_policies
    where schemaname = 'storage' and tablename = 'objects'
      and policyname = 'storage_produtos_leitura_autenticada'
      and 'anon' = any(roles)
  ) into v_anon_pode;

  select exists (
    select 1 from pg_policies
    where schemaname = 'storage' and tablename = 'objects'
      and policyname = 'storage_produtos_leitura_autenticada'
      and 'authenticated' = any(roles)
  ) into v_auth_pode;

  if v_anon_pode then
    raise exception 'storage_produtos_sem_listagem_anonima: anon ainda tem SELECT em storage.objects para product-images';
  end if;

  if not v_auth_pode then
    raise exception 'storage_produtos_sem_listagem_anonima: authenticated perdeu a leitura de product-images';
  end if;

  if exists (
    select 1 from pg_policies
    where schemaname = 'storage' and tablename = 'objects'
      and policyname = 'storage_produtos_leitura_publica'
  ) then
    raise exception 'storage_produtos_sem_listagem_anonima: a policy antiga ainda existe';
  end if;
end $prova$;
