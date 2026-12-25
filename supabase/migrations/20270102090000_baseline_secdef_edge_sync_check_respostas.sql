-- Fecha o alerta security_definer_drift (HIGH) incluindo no baseline a unica
-- SECURITY DEFINER criada desde 16/12:
--
--   public.edge_sync_check_respostas()
--
-- Origem: 20261226090000_edge_sync_check_respostas.sql (PR #1376, cron
-- `edge-sync-check-respostas`). O alerta nasceu porque o inventario
-- public.security_definer_baseline ainda nao conhecia a funcao:
--   {"added": ["public.edge_sync_check_respostas()"], "removed": []}
--
-- Auditoria de 25/12/2026 (leitura em producao, projeto lmypcdfsrgfftzhxawao):
--   * Dono postgres, SECURITY DEFINER.
--   * SET search_path TO 'public', 'extensions' ? fixo, nao herda do chamador.
--   * information_schema.routine_privileges devolve EXECUTE apenas para
--     postgres e service_role. Nao ha grant para anon nem authenticated, logo
--     nao e chamavel pela API REST; quem chama e o cron (pg_cron roda como
--     postgres) e o service_role.
--   * O corpo so le public.edge_function_calls e net._http_response e escreve
--     public.edge_function_calls e public.system_alerts. Nenhum parametro de
--     entrada, nenhuma interpolacao de texto vindo de fora no SQL: nao ha
--     superficie de injecao.
--   * Nao exposta em PostgREST para usuario final ? o risco que o alerta
--     protege (funcao definer alcancavel por authenticated) nao se aplica.
--
-- Padrao seguido: 20261216100100_baseline_secdef_aceita_6_funcoes_auditadas.sql.
-- Idempotente: so insere assinatura que ainda nao existe no baseline.

INSERT INTO public.security_definer_baseline (
  schema_name, function_name, function_signature, approved_by, approved_at, justification
)
SELECT 'public', 'edge_sync_check_respostas',
       'public.edge_sync_check_respostas()',
       'owner_authorization_20261225', now(),
       '25/12/2026 (PR #1376): fecha as chamadas de edge function pendentes e abre SYSTEM_ERROR quando a ultima tentativa falhou. EXECUTE so postgres+service_role; nao alcancavel pela API REST. SET search_path fixo em public, extensions. Sem parametros de entrada.'
 WHERE NOT EXISTS (
   SELECT 1 FROM public.security_definer_baseline b
    WHERE b.schema_name = 'public'
      AND b.function_signature = 'public.edge_sync_check_respostas()'
 );
