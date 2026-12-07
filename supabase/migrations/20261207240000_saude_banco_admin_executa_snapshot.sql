-- get_db_health_snapshot() monta o painel de saude do banco (tamanho, conexoes,
-- cache hit, risco de wraparound de transacao, crons de monitoramento, ultimos
-- scans) e checa o proprio papel: `IF NOT has_role(auth.uid(),'admin') THEN RAISE
-- 'access denied' (42501)`. Mas o EXECUTE esta so com `service_role`
-- (20261112171300_secdef_revoga_anon.sql), entao o admin logado (role
-- `authenticated`) nao consegue chama-la pelo PostgREST e nenhuma tela a usa.
--
-- Esta migration concede EXECUTE a `authenticated`. A autorizacao continua dentro
-- da funcao: nao-admin recebe 42501. `anon` e PUBLIC seguem sem acesso.
-- Idempotente (GRANT/REVOKE repetem sem efeito colateral).

REVOKE ALL ON FUNCTION public.get_db_health_snapshot() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.get_db_health_snapshot() FROM anon;
GRANT EXECUTE ON FUNCTION public.get_db_health_snapshot() TO authenticated, service_role;

DO $prova$
BEGIN
    IF NOT has_function_privilege('authenticated', 'public.get_db_health_snapshot()', 'EXECUTE') THEN
        RAISE EXCEPTION 'authenticated deveria poder executar get_db_health_snapshot';
    END IF;
    IF NOT has_function_privilege('service_role', 'public.get_db_health_snapshot()', 'EXECUTE') THEN
        RAISE EXCEPTION 'service_role perdeu EXECUTE em get_db_health_snapshot';
    END IF;
    IF has_function_privilege('anon', 'public.get_db_health_snapshot()', 'EXECUTE') THEN
        RAISE EXCEPTION 'anon NAO pode executar get_db_health_snapshot';
    END IF;
END
$prova$;
