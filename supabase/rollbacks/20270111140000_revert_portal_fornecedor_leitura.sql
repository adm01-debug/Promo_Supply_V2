-- Rollback de 20270111140000_portal_fornecedor_leitura.sql
--
-- As duas funcoes so leem convite com o hash; nao guardam dado proprio, entao
-- desfazer nao apaga nada de ninguem. O que o fornecedor ja viu pelo portal
-- continua registrado em sourcing_responses e na trilha de auditoria.
begin;

revoke execute on function public.portal_convite(text) from authenticated, anon;
revoke execute on function public.portal_convites(text) from authenticated, anon;
drop function if exists public.portal_convite(text);
drop function if exists public.portal_convites(text);

delete from public.security_definer_baseline
 where function_signature in ('public.portal_convite(text)', 'public.portal_convites(text)');

commit;
