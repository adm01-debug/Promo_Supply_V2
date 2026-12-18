-- Desfaz 20261220140000_anexos_da_solicitacao_visiveis.sql.
-- Depois disto o comprador volta a NAO enxergar o anexo da solicitacao.
DROP POLICY IF EXISTS storage_tenant_comprador_select_solicitacoes ON storage.objects;
DROP FUNCTION IF EXISTS public.solicitacao_anexos(uuid);
DELETE FROM public.security_definer_baseline
 WHERE schema_name = 'public' AND function_name = 'solicitacao_anexos';
