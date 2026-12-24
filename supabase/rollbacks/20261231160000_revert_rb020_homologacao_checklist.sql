-- Reversao de `20261231160000_rb020_homologacao_checklist.sql`.
-- Desfaz apenas o que aquela migration criou. Nao toca em nada existente.

drop function if exists public.homologar_fornecedor(uuid, text, text, numeric, date);
drop function if exists public.fill_tenant_id_from_fornecedor_homologacao();

drop table if exists public.fornecedor_homologacao_checklist;
drop table if exists public.fornecedor_homologacao;