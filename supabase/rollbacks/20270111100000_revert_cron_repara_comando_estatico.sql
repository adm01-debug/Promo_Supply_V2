-- ------------------- volta da 20270111100000_cron_repara_comando_estatico -------------------
--
-- A migration recriou os jobs 169 e 170 SEM argumento, como os jobs
-- 112/118/121 que nunca pararam. A volta so faz sentido se a funcao voltar a
-- exigir o uuid: sem argumento, o cron chamaria a rotina antiga e falharia a
-- cada disparo. Por isso a volta recria os jobs com o uuid da organizacao
-- (mesmo formato que parou de disparar, que e o comportamento anterior).
--
-- Idempotente. Se a funcao `public._invoke_sincronizar_singu(uuid)` nao
-- existir, sai sem tocar em nada.

DO $do$
DECLARE
  v_org uuid;
BEGIN
  IF to_regprocedure('public._invoke_sincronizar_singu(uuid)') IS NOT NULL THEN
    SELECT id INTO v_org FROM public.tenants ORDER BY created_at LIMIT 1;
    IF v_org IS NULL THEN
      RAISE NOTICE 'revert-cron-repara-estatico: nenhuma organizacao em tenants, nada a fazer';
      RETURN;
    END IF;
    PERFORM cron.unschedule(169) WHERE EXISTS (SELECT 1 FROM cron.job WHERE jobid = 169);
    PERFORM cron.schedule(
      'sincronizar-fornecedores-singu',
      '10 5 * * *',
      format('SELECT public._invoke_sincronizar_singu(%L);', v_org)
    );
    RAISE NOTICE 'revert-cron-repara-estatico: 169 recriado com o uuid da organizacao %', v_org;
  END IF;

  IF to_regprocedure('public._invoke_sincronizar_produtos_gifts(uuid)') IS NOT NULL THEN
    SELECT id INTO v_org FROM public.tenants ORDER BY created_at LIMIT 1;
    IF v_org IS NULL THEN
      RAISE NOTICE 'revert-cron-repara-estatico: nenhuma organizacao em tenants, nada a fazer para 170';
      RETURN;
    END IF;
    PERFORM cron.unschedule(170) WHERE EXISTS (SELECT 1 FROM cron.job WHERE jobid = 170);
    PERFORM cron.schedule(
      'sincronizar-produtos-gifts',
      '0 6 * * *',
      format('SELECT public._invoke_sincronizar_produtos_gifts(%L);', v_org)
    );
    RAISE NOTICE 'revert-cron-repara-estatico: 170 recriado com o uuid da organizacao %', v_org;
  END IF;
END;
$do$;
