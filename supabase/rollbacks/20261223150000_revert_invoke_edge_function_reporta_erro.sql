-- Reverte 20261223150000_invoke_edge_function_reporta_erro_http.sql
-- Remove o job e a funcao observadora. Nao reabre os SYSTEM_ERROR fechados.
do $$
begin
  if exists (select 1 from cron.job where jobname = 'edge-sync-check-respostas') then
    perform cron.unschedule('edge-sync-check-respostas');
  end if;
end $$;
drop function if exists public.edge_sync_check_respostas();
