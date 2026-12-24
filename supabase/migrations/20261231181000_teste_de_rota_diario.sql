-- =============================================================================
-- Teste de rota diário do barramento (kit 0.20.0, migration 20261231180000).
--
-- Todo dia, 06:07 de Brasília (09:07 UTC), o Supply manda um aviso de teste para
-- cada destino ATIVO de `evento_destinos`. O resultado fica em
-- `public.evento_rota_saude` (por destino: ok, falhando com o motivo, aguardando,
-- sem_teste, desligado). Rota que parou aparece no dia seguinte, sem esperar uma
-- ordem de compra real não chegar.
--
-- Só agenda uma chamada de função do próprio banco: não fala com a rede aqui (quem
-- entrega é o despachante, como em todo aviso). Destino desligado não recebe teste.
--
-- Idempotente: reagendar troca o job de mesmo nome.
-- Reversão: select cron.unschedule('promo-eventos-teste-de-rota');
-- =============================================================================
select cron.unschedule(jobid) from cron.job where jobname = 'promo-eventos-teste-de-rota';

select cron.schedule(
  'promo-eventos-teste-de-rota',
  '7 9 * * *',
  $cron$select public.eventos_rota_testar('supply')$cron$
);

do $prova$
begin
  if not exists (select 1 from cron.job where jobname = 'promo-eventos-teste-de-rota' and active) then
    raise exception 'teste de rota diario nao foi agendado';
  end if;
end
$prova$;
