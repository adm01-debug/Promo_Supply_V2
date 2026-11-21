-- Prova de fumaca: invoca pela MESMA funcao que os crons usam as 5 edges de
-- negocio que nunca exercitaram o guard verifyCronSecret em producao.
-- Nao cria DDL, nao altera dados de negocio: apenas enfileira o trabalho que o
-- cron ja fara no proximo horario agendado. O heartbeat (cron_heartbeats) e a
-- prova de execucao real - lido depois por REST.

DO $do$
DECLARE
  v_nome text;
  v_id bigint;
  v_falhas int := 0;
BEGIN
  FOR v_nome IN
    SELECT unnest(ARRAY[
      'check-expiry-alerts',
      'check-cotacao-followup',
      'weekly-report',
      'weekly-summary-report',
      'maintain-partitions'
    ])
  LOOP
    SELECT public._invoke_edge_function(v_nome) INTO v_id;
    IF v_id IS NULL THEN
      v_falhas := v_falhas + 1;
      RAISE NOTICE 'edge % NAO invocada (req_id nulo)', v_nome;
    ELSE
      RAISE NOTICE 'edge % enfileirada (req_id %)', v_nome, v_id;
    END IF;
  END LOOP;

  IF v_falhas > 0 THEN
    RAISE EXCEPTION '% de 5 edges nao foram enfileiradas', v_falhas;
  END IF;
END;
$do$;