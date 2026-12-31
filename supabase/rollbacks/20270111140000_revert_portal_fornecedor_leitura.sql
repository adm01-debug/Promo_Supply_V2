-- Rollback de 20270111140000_portal_fornecedor_leitura.sql
--
-- As duas funcoes so leem convite com o hash; nao guardam dado proprio, entao
-- desfazer nao apaga nada de ninguem. O que o fornecedor ja viu pelo portal
-- continua registrado em sourcing_responses e na trilha de auditoria.
begin;

-- A assinatura tem de bater com a da migration: portal_convite(p_invitation_id
-- uuid) e portal_convites() sem argumento. Com (text) o revoke nao achava as
-- funcoes e o desfazer falhava. O to_regprocedure devolve nulo quando a funcao
-- nao existe, entao o execute nao roda e o arquivo serve tambem para uma base
-- onde ela ja tenha saido.
do $revoga$
begin
  if to_regprocedure('public.portal_convite(uuid)') is not null then
    execute 'revoke execute on function public.portal_convite(uuid) from authenticated, anon';
  end if;
  if to_regprocedure('public.portal_convites()') is not null then
    execute 'revoke execute on function public.portal_convites() from authenticated, anon';
  end if;
end
$revoga$;

drop function if exists public.portal_convite(uuid);
drop function if exists public.portal_convites();

delete from public.security_definer_baseline
 where function_signature in ('public.portal_convite(uuid)', 'public.portal_convites()');

commit;
