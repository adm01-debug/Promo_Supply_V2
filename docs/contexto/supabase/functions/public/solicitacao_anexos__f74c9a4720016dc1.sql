CREATE OR REPLACE FUNCTION public.solicitacao_anexos(p_solicitacao_id uuid)
 RETURNS TABLE(caminho text, nome text, tamanho_bytes bigint, enviado_em timestamp with time zone)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'storage', 'pg_catalog', 'pg_temp'
AS $function$
  SELECT o.name                                           AS caminho,
         -- Ultimo segmento do caminho, nao `split_part(...,5)`: o nome do
         -- arquivo e o fim do caminho, qualquer que seja a profundidade.
         (string_to_array(o.name, '/'))[array_length(string_to_array(o.name, '/'), 1)] AS nome,
         nullif((o.metadata ->> 'size'), '')::bigint      AS tamanho_bytes,
         o.created_at                                     AS enviado_em
    FROM storage.objects o
   WHERE o.bucket_id = 'documentos'
     AND (select auth.uid()) IS NOT NULL
     AND o.name LIKE '%/solicitacoes/' || p_solicitacao_id::text || '/%'
     AND EXISTS (
           SELECT 1
             FROM public.solicitacoes s
            WHERE s.id = p_solicitacao_id
              AND s.tenant_id IS NOT NULL
              AND public.user_belongs_to_tenant((select auth.uid()), s.tenant_id)
              -- O primeiro segmento do caminho tem de ser a empresa da própria
              -- solicitação: arquivo de outra empresa não vaza por aqui.
              AND (storage.foldername(o.name))[1] = s.tenant_id::text
         )
   ORDER BY o.created_at DESC;
$function$
