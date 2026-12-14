-- Drift de ACL em producao: `aplicar_espelho_singu_fornecedores` (SECURITY DEFINER,
-- a unica porta de escrita do espelho de fornecedores) ficou com EXECUTE para
-- `authenticated`. Medido em 13/12/2026 no banco lmypcdfsrgfftzhxawao:
--   proacl = {postgres=X/postgres,authenticated=X/postgres,service_role=X/postgres}
--
-- A migration 20261206180000 concedeu so a `service_role` (linha 177). A funcao foi
-- recriada em 20261212210000 e os privilegios padrao do Supabase para funcoes de
-- `public` (EXECUTE para anon/authenticated/service_role) voltaram a valer -- o
-- REVOKE anterior daquela migration nao protege uma recriacao posterior.
--
-- Efeito pratico: qualquer usuario logado podia chamar
-- POST /rest/v1/rpc/aplicar_espelho_singu_fornecedores e reescrever o espelho
-- (inclusive inativar fornecedores), porque o corpo nao checa papel.
--
-- Idempotente: REVOKE/GRANT sobre funcao existente.

BEGIN;

REVOKE ALL ON FUNCTION public.aplicar_espelho_singu_fornecedores(uuid, uuid, jsonb, boolean)
  FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.aplicar_espelho_singu_fornecedores(uuid, uuid, jsonb, boolean)
  TO service_role;

COMMIT;
