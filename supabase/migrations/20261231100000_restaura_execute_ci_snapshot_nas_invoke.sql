-- 20261231100000_restaura_execute_ci_snapshot_nas_invoke.sql
--
-- PROBLEMA (medido em producao, lmypcdfsrgfftzhxawao, 23/12/2026 19:18 UTC)
--
--   select jobid, jobname, username from cron.job where username <> 'postgres'
--   -> 113 alert-dispatcher-1min, 114 approval-escalation-check,
--      115 contract-expiry-check, 116 cotacao-followup-check,
--      118 sla-alerts-check, 119 weekly-procurement-report,
--      120 weekly-summary-report-job        (todos username = ci_snapshot)
--
--   cron.job_run_details (3h): job 113 failed=138, job 114 failed=10,
--                              job 118 failed=5
--   return_message: ERROR: permission denied for function _invoke_edge_function
--   primeira falha de 113/114/118: 2026-12-23 17:00:00Z (ultimo sucesso 16:59)
--
-- CAUSA
--
--   Esses 7 jobs rodam como o role ci_snapshot (o cron.schedule grava o role
--   da conexao que o criou; nao ha como trocar -- cron.alter_job(username)
--   exige superusuario). Para eles funcionarem, 20261121180000_fix_owner_crons_negocio.sql
--   concedeu:
--       GRANT EXECUTE ON FUNCTION public._invoke_edge_function(text) TO ci_snapshot;
--
--   20261223150000_invoke_edge_function_reporta_erro_http.sql recriou a funcao
--   (create or replace) e, ao fechar a superficie de ataque, rodou
--       revoke all ... from public, anon, authenticated;
--       grant execute ... to service_role;
--   O create or replace preserva o ACL do objeto, mas o `revoke all from public`
--   nao repoe o grant nominal de ci_snapshot -- e ele nunca foi reemitido.
--   A funcao ficou executavel apenas por postgres e service_role, quebrando
--   os 7 jobs de negocio a partir das 17:00Z.
--
--   Efeito no negocio: despacho de alertas a cada minuto, escalonamento de
--   aprovacao, alertas de SLA, aviso de contrato vencendo e relatorios
--   semanais de compras pararam sem aviso. O unico sinal visivel seria o
--   proprio alerta... que parou de ser despachado.
--
-- CORRECAO
--
--   Restaura o grant nominal, sem afrouxar nada: continua revogado de
--   public, anon e authenticated (nenhum usuario de navegador executa a
--   funcao). ci_snapshot e role de CI/servico, nao role de aplicacao.
--   Idempotente e seguro se o role nao existir (ambiente de teste).
--
-- Reversao: REVOKE EXECUTE ON FUNCTION public._invoke_edge_function(text) FROM ci_snapshot;

do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'ci_snapshot') then
    raise notice 'ci_snapshot inexistente neste ambiente; nada a conceder';
    return;
  end if;

  -- as cinco funcoes _invoke_* tem o mesmo desenho e o mesmo modo de falha
  if to_regprocedure('public._invoke_edge_function(text)') is not null then
    grant execute on function public._invoke_edge_function(text) to ci_snapshot;
  end if;
  if to_regprocedure('public._invoke_spot_sync()') is not null then
    grant execute on function public._invoke_spot_sync() to ci_snapshot;
  end if;
  if to_regprocedure('public._invoke_xbz_sync()') is not null then
    grant execute on function public._invoke_xbz_sync() to ci_snapshot;
  end if;
  if to_regprocedure('public._invoke_sincronizar_singu()') is not null then
    grant execute on function public._invoke_sincronizar_singu() to ci_snapshot;
  end if;
  if to_regprocedure('public._invoke_sincronizar_produtos_gifts()') is not null then
    grant execute on function public._invoke_sincronizar_produtos_gifts() to ci_snapshot;
  end if;

  -- guarda: o grant precisa ter VALIDO de fato
  if not has_function_privilege('ci_snapshot',
        'public._invoke_edge_function(text)', 'EXECUTE') then
    raise exception 'GRANT nao teve efeito: ci_snapshot continua sem EXECUTE em _invoke_edge_function';
  end if;

  raise notice 'ok: ci_snapshot pode executar _invoke_edge_function';
end
$$;

-- nenhuma concessao nova para anon/authenticated: o fechamento de superficie
-- feito em 20261223150000 permanece integral
revoke all on function public._invoke_edge_function(text) from public, anon, authenticated;
