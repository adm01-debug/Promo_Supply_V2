-- Rotina que mantem o espelho de produtos do Promo Gifts V4 atualizado no Supply.
--
-- O dono do catalogo e o Gifts (decisao de 06/12/2026). Esta migration liga a
-- chamada periodica para `sincronizar-produtos-gifts`, que le `products`,
-- `print_area_techniques` e `tabela_preco_gravacao_oficial` no Gifts e aplica via
-- `aplicar_espelho_gifts_produtos`.
--
-- Segredo: a URL e a chave do Gifts ficam no Vault (`gifts_url`,
-- `gifts_service_key`), nunca em comando de cron nem em codigo. Enquanto nao forem
-- cadastradas, a rotina sai sem efeito e registra aviso - nao quebra nada.

-- --------------------- Leitor do Vault para a edge ---------------------

CREATE OR REPLACE FUNCTION public.ler_segredos_gifts()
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
    FROM vault.decrypted_secrets WHERE name = 'gifts_url' LIMIT 1;

  SELECT decrypted_secret INTO v_key
    FROM vault.decrypted_secrets WHERE name = 'gifts_service_key' LIMIT 1;

  RETURN jsonb_build_object(
    'gifts_url', nullif(v_url, ''),
    'gifts_service_key', nullif(v_key, '')
  );
END;
$$;

COMMENT ON FUNCTION public.ler_segredos_gifts() IS
  'Devolve gifts_url e gifts_service_key do Vault para a rotina de espelho.';

REVOKE ALL ON FUNCTION public.ler_segredos_gifts() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.ler_segredos_gifts() TO service_role;

-- ------------------- Disparo do cron para a edge -------------------

CREATE OR REPLACE FUNCTION public._invoke_sincronizar_produtos_gifts()
RETURNS bigint
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_req_id bigint;
  v_org uuid;
  v_key text;
  v_auth text;
  v_headers jsonb;
  v_body jsonb;
BEGIN
  SELECT organization_id INTO v_org
    FROM public.tenants
   WHERE organization_id IS NOT NULL
   ORDER BY created_at
   LIMIT 1;

  IF v_org IS NULL THEN
    RAISE WARNING 'nenhum tenant com organizacao: sincronizacao do Gifts nao disparada';
    RETURN NULL;
  END IF;

  SELECT decrypted_secret INTO v_key
    FROM vault.decrypted_secrets WHERE name = 'sync_cron_key' LIMIT 1;

  SELECT decrypted_secret INTO v_auth
    FROM vault.decrypted_secrets WHERE name = 'edge_invoke_service_key' LIMIT 1;

  IF v_auth IS NULL OR v_auth = '' THEN
    RAISE WARNING 'edge_invoke_service_key ausente no Vault; sincronizacao do Gifts nao chamada';
    RETURN NULL;
  END IF;

  v_headers := jsonb_build_object(
    'Content-Type', 'application/json',
    'Authorization', 'Bearer ' || v_auth,
    'x-request-id', gen_random_uuid()::text
  );
  IF v_key IS NOT NULL AND v_key <> '' THEN
    v_headers := v_headers || jsonb_build_object('x-sync-cron-key', v_key);
  END IF;

  v_body := jsonb_build_object('organization_id', v_org);

  SELECT net.http_post(
    url := 'https://lmypcdfsrgfftzhxawao.supabase.co/functions/v1/sincronizar-produtos-gifts',
    headers := v_headers,
    body := v_body,
    timeout_milliseconds := 180000
  ) INTO v_req_id;

  RETURN v_req_id;
END;
$$;

COMMENT ON FUNCTION public._invoke_sincronizar_produtos_gifts() IS
  'Dispara sincronizar-produtos-gifts (espelho de catalogo do Promo Gifts V4).';

REVOKE ALL ON FUNCTION public._invoke_sincronizar_produtos_gifts() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public._invoke_sincronizar_produtos_gifts() TO service_role;

-- Diario as 06:00 UTC (03:00 BRT), uma hora depois do espelho de fornecedores:
-- tecnica de personalizacao referencia fornecedor, entao a ordem importa.
SELECT cron.unschedule('sincronizar-produtos-gifts')
 WHERE EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'sincronizar-produtos-gifts');

SELECT cron.schedule(
  'sincronizar-produtos-gifts',
  '0 6 * * *',
  $job$SELECT public._invoke_sincronizar_produtos_gifts();$job$
);

DO $$
BEGIN
  IF to_regprocedure('public.ler_segredos_gifts()') IS NULL THEN
    RAISE EXCEPTION 'ler_segredos_gifts nao criada';
  END IF;
  IF to_regprocedure('public._invoke_sincronizar_produtos_gifts()') IS NULL THEN
    RAISE EXCEPTION '_invoke_sincronizar_produtos_gifts nao criada';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'sincronizar-produtos-gifts') THEN
    RAISE EXCEPTION 'cron sincronizar-produtos-gifts nao agendado';
  END IF;
END $$;