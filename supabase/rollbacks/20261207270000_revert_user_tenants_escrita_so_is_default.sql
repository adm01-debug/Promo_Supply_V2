-- Reversao de 20261207270000_user_tenants_escrita_so_is_default.sql.
-- NAO e aplicada automaticamente: fica fora de supabase/migrations/ de proposito.
-- Restaura o estado do snapshot (contexto 2026-12-06): authenticated com todos os
-- privilegios de tabela em public.user_tenants (ALL = DELETE, INSERT, MAINTAIN, REFERENCES,
-- SELECT, TRIGGER, TRUNCATE, UPDATE no PG17 do Supabase). ATENCAO: reabre a brecha RLS-01
-- (usuario trocar o proprio tenant_id/role). Aplicar so se algum fluxo quebrar.

GRANT ALL ON public.user_tenants TO authenticated;
