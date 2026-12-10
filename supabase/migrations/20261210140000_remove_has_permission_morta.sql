-- ============================================================================
-- Remove public.has_permission(uuid, text, text) -- redundante e sem
-- chamador, dentro do mesmo cluster que get_my_permissions()/get_user_role().
--
-- Investigacao anterior desta sessao chegou a tratar "has_permission() e
-- get_user_role()" como um RBAC paralelo morto, por engano: a busca textual
-- so' encontrou get_user_role() porque e' chamada de dentro de uma funcao
-- (recalcular_solicitacao_ao_informar_valor, trigger de solicitacoes), nao
-- por .rpc() do app, e nao foi lida com atencao antes da primeira conclusao.
--
-- Re-checado agora (10/12/2026), direto no codigo:
--   get_user_role(uuid) -> chamada por
--     recalcular_solicitacao_ao_informar_valor() (trigger real de
--     solicitacoes, decide quem recebe notificacao de triagem). NAO remover.
--   get_my_permissions() -> chamada por src/hooks/usePermissions.ts
--     (supabase.rpc('get_my_permissions')), que alimenta
--     src/components/security/PermissionGate.tsx e PermissionMatrix.tsx.
--     RBAC granular esta ATIVO, nao e' scaffolding morto -- so' nao usa
--     has_permission() por chamada: o hook busca a lista inteira uma vez e
--     confere no cliente. NAO remover (tabelas permissions/role_permissions
--     tambem ficam: get_my_permissions() as le).
--   has_permission(uuid, text, text) -> 0 grep em src/+supabase/functions/,
--     0 trigger, 0 event trigger, 0 cron, 0 policy, 0 view, 0 outra funcao
--     (confirmado de novo). E' um helper redundante que nunca foi chamado
--     por nada -- o unico dos tres genuinamente orfao. Dropar.
--
-- Idempotente: DROP FUNCTION IF EXISTS. Prova confirma que as duas vizinhas
-- (get_my_permissions, get_user_role) sobrevivem.
-- ============================================================================

DROP FUNCTION IF EXISTS public.has_permission(uuid, text, text);

DO $prova$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'has_permission' AND pronamespace = 'public'::regnamespace) THEN
    RAISE EXCEPTION 'PROVA FALHOU | has_permission ainda existe';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'get_my_permissions' AND pronamespace = 'public'::regnamespace) THEN
    RAISE EXCEPTION 'PROVA FALHOU | get_my_permissions foi removida, mas nao deveria (usada por usePermissions.ts)';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'get_user_role' AND pronamespace = 'public'::regnamespace) THEN
    RAISE EXCEPTION 'PROVA FALHOU | get_user_role foi removida, mas nao deveria (usada por recalcular_solicitacao_ao_informar_valor)';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'permissions') THEN
    RAISE EXCEPTION 'PROVA FALHOU | permissions foi dropada, mas nao deveria (get_my_permissions as le)';
  END IF;
  RAISE NOTICE 'PROVA OK | has_permission removida; get_my_permissions, get_user_role e as tabelas de permissao intactas';
END
$prova$;
