-- Porta de escrita do espelho de fornecedores (Singu) fechada para a API REST
-- =============================================================================
-- Medido em producao (lmypcdfsrgfftzhxawao) em 14/12/2026:
--   aplicar_espelho_singu_fornecedores(p_organization_id uuid, p_tenant_id uuid,
--     p_lote jsonb, p_inativar_ausentes boolean)
--   proacl = {postgres=X/postgres, authenticated=X/postgres, service_role=X/postgres}
--
-- A migration 20261206180000 concedeu so a service_role. A funcao foi recriada em
-- 20261212210000 (fix do `record "r" has no field "id"`) e, ao recriar, os
-- privilegios padrao do Supabase para funcoes de `public` voltaram: EXECUTE para
-- anon/authenticated/service_role. REVOKE antigo nao sobrevive a recriacao.
--
-- Efeito pratico: qualquer usuario logado podia chamar
--   POST /rest/v1/rpc/aplicar_espelho_singu_fornecedores
-- e reescrever ou inativar o espelho de fornecedores, porque o corpo da funcao
-- nao confere papel nenhum -- ela existe para ser chamada por
-- `sincronizar-cadastros-singu` com service role.
--
-- `aplicar_espelho_gifts_produtos` foi medida na mesma data e ja estava com ACL
-- exclusiva (postgres + service_role): nada a fazer nela.
--
-- Idempotente: REVOKE/GRANT sobre funcao existente; nao falha se a assinatura
-- nao existir (projeto novo antes da 20261206180000).

BEGIN;

DO $do$
DECLARE
  v_fn text := 'public.aplicar_espelho_singu_fornecedores(uuid, uuid, jsonb, boolean)';
BEGIN
  IF to_regprocedure(v_fn) IS NULL THEN
    RAISE WARNING 'aplicar_espelho_singu_fornecedores inexistente; nada a revogar';
    RETURN;
  END IF;

  EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC, anon, authenticated', v_fn);
  EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO service_role', v_fn);

  -- Confere o estado final e falha alto se ainda sobrar caminho pela API REST.
  IF has_function_privilege('authenticated', v_fn, 'EXECUTE')
     OR has_function_privilege('anon', v_fn, 'EXECUTE') THEN
    RAISE EXCEPTION 'ACL de % ainda alcancavel por anon/authenticated apos o REVOKE', v_fn;
  END IF;
END
$do$;

COMMIT;