-- Rotina que mantem o espelho de fornecedores do Singu V2 atualizado no Supply.
--
-- O dono do cadastro e o Singu (decisao de 06/12/2026). Esta migration liga a
-- chamada periodica para `sincronizar-cadastros-singu`, que le `vw_companies_completo`
-- no Singu e aplica via `aplicar_espelho_singu_fornecedores`.
--
-- Segredo: a URL e a chave do Singu ficam no Vault (`singu_url`,
-- `singu_service_key`), nunca em comando de cron nem em codigo. Enquanto nao forem
-- cadastradas, a rotina sai sem efeito e registra aviso - nao quebra nada.
--
-- Empresa alvo: a unica organizacao existente em producao. Quando houver mais de
-- uma, basta chamar a function com outro organization_id/tenant_id.

-- --------------------- Leitor do Vault para a edge ---------------------
--
-- SECURITY DEFINER com GRANT so para service_role: a edge function chama com a
-- chave de servico e recebe apenas estes dois nomes.

CREATE OR REPLACE FUNCTION public.ler_segredos_singu()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_url text;
  v_key text;
BEGIN
  SELECT decrypted_secret INTO v_url
    FROM vault.decrypted_secrets WHERE name = 'singu_url' LIMIT 1;

  SELECT decrypted_secret INTO v_key
    FROM vault.decrypted_secrets WHERE name = 'singu_service_key' LIMIT 1;

  RETURN jsonb_build_object(
    'singu_url', nullif(v_url, ''),
    'singu_service_key', nullif(v_key, '')
  );
END;
$$;

COMMENT ON FUNCTION public.ler_segredos_singu() IS
  'Devolve singu_url e singu_service_key do Vault para a rotina de espelho.';

REVOKE ALL ON FUNCTION public.ler_segredos_singu() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.ler_segredos_singu() TO service_role;

-- ------------------- Disparo do cron para a edge -------------------

CREATE OR REPLACE FUNCTION public._invoke_sincronizar_singu()
RETURNS bigint
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_req_id bigint;
  v_org uuid;
  v_tenant uuid;
  v_key text;
  v_auth text;
  v_headers jsonb;
  v_body jsonb;
BEGIN
  -- uma organizacao por vez; hoje existe uma so. `tenants.organization_id` e o
  -- vinculo direto entre a empresa do grupo e o tenant usado por fornecedores.
  SELECT organization_id, id INTO v_org, v_tenant
    FROM public.tenants
   WHERE organization_id IS NOT NULL
   ORDER BY created_at
   LIMIT 1;

  IF v_org IS NULL OR v_tenant IS NULL THEN
    RAISE WARNING 'nenhum tenant com organizacao: sincronizacao do Singu nao disparada';
    RETURN NULL;
  END IF;

  SELECT decrypted_secret INTO v_key
    FROM vault.decrypted_secrets WHERE name = 'sync_cron_key' LIMIT 1;

  SELECT decrypted_secret INTO v_auth
    FROM vault.decrypted_secrets WHERE name = 'edge_invoke_service_key' LIMIT 1;

  v_headers := jsonb_build_object(
    'Content-Type', 'application/json',
    'x-request-id', gen_random_uuid()::text
  );
  IF v_key IS NOT NULL AND v_key <> '' THEN
    v_headers := v_headers || jsonb_build_object('x-sync-cron-key', v_key);
  END IF;
  IF v_auth IS NOT NULL AND v_auth <> '' THEN
    v_headers := v_headers || jsonb_build_object('Authorization', 'Bearer ' || v_auth);
  ELSE
    RAISE WARNING 'edge_invoke_service_key ausente no Vault; sincronizacao do Singu nao chamada';
    RETURN NULL;
  END IF;

  v_body := jsonb_build_object('organization_id', v_org, 'tenant_id', v_tenant);

  SELECT net.http_post(
    url := 'https://lmypcdfsrgfftzhxawao.supabase.co/functions/v1/sincronizar-cadastros-singu',
    headers := v_headers,
    body := v_body,
    timeout_milliseconds := 120000
  ) INTO v_req_id;

  RETURN v_req_id;
END;
$$;

COMMENT ON FUNCTION public._invoke_sincronizar_singu() IS
  'Dispara sincronizar-cadastros-singu (espelho de fornecedores do Singu V2).';

REVOKE ALL ON FUNCTION public._invoke_sincronizar_singu() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public._invoke_sincronizar_singu() TO service_role;

-- Diario as 05:10 UTC (02:10 BRT): o Singu atualiza empresas ao longo do dia;
-- o espelho nao precisa ser em tempo real para seletor e relatorio.
SELECT cron.unschedule('sincronizar-fornecedores-singu')
 WHERE EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'sincronizar-fornecedores-singu');

SELECT cron.schedule(
  'sincronizar-fornecedores-singu',
  '10 5 * * *',
  $job$SELECT public._invoke_sincronizar_singu();$job$
);
