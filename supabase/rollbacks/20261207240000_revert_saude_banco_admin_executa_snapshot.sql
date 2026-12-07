-- Reverte 20261207240000: devolve o EXECUTE de get_db_health_snapshot() so ao
-- service_role. A tela de saude do banco passa a receber 42501/permission denied.
REVOKE EXECUTE ON FUNCTION public.get_db_health_snapshot() FROM authenticated;
