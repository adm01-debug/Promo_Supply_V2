-- Reverte 20261220150000_documento_qualificacao_visivel_para_comprador.sql.
-- Tira a leitura dos documentos de qualificação do papel `buyer`. Depois disso o
-- comprador volta a dar parecer sem conseguir abrir arquivo que não foi ele quem
-- subiu; admin e coordinator continuam lendo por `storage_tenant_gestor_select`.
DROP POLICY IF EXISTS storage_tenant_comprador_select_qualificacao ON storage.objects;
