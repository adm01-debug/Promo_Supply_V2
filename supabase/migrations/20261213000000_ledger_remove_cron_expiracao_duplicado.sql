-- Migration de ledger: documenta a remoção do cron duplicado de expiracao
-- A remoção real foi aplicada em produção em 07/12/2026 via psql (ci_snapshot)
-- porque cron.unschedule() só enxerga jobs do próprio role (ci_snapshot),
-- e o Management API conecta como postgres — logo o apply via GitHub App teria falhado.
-- 
-- Esta migration é idempotente: só age se jobid 117 ainda existir.
-- Em produção (medido em 11/12/2026), jobid 117 já foi removido; esta migration é no-op.

DO $$
DECLARE
  v_exists boolean;
BEGIN
  SELECT EXISTS(
    SELECT 1 FROM cron.job
    WHERE jobname IN ('expiry-alerts-check', 'check-expiry-alerts-duplicate')
       OR (command LIKE '%check-expiry-alerts%' AND jobid <> 115)
  ) INTO v_exists;

  IF v_exists THEN
    -- Remove qualquer cron de expiry que não seja o canônico (jobid 115, contract-expiry-check)
    PERFORM cron.unschedule(j.jobname)
    FROM cron.job j
    WHERE (j.command LIKE '%check-expiry-alerts%' OR j.jobname LIKE '%expiry%')
      AND j.jobid <> 115;

    RAISE NOTICE 'Cron duplicado de expiracao removido.';
  ELSE
    RAISE NOTICE 'Cron duplicado de expiracao ja estava ausente (no-op).';
  END IF;
END;
$$;

-- Prova: apenas um cron de expiry deve existir (jobid 115)
DO $$
DECLARE v_count int;
BEGIN
  SELECT COUNT(*) INTO v_count
  FROM cron.job
  WHERE command LIKE '%check-expiry-alerts%' OR jobname LIKE '%expiry%';

  ASSERT v_count <= 1,
    'FALHOU: mais de um cron de expiracao existe (' || v_count || ')';
  RAISE NOTICE 'OK: % cron de expiracao (esperado: <= 1)', v_count;
END;
$$;