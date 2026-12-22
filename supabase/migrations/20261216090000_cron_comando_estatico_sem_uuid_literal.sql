-- ------------------- crons que param de disparar por chave estatica no comando -------------------
--
-- Diagnostico 13/12/2026 (producao, so leitura):
--
--   job 169 `sincronizar-fornecedores-singu` (`10 5 * * *`) e job 170
--   `sincronizar-produtos-gifts` (`0 6 * * *`) estavam `active = true` e sem
--   falha registrada, mas cada um tinha **uma unica** linha em
--   `cron.job_run_details` (12/12 05:10 e 12/12 06:00). Nenhuma linha depois.
--   Os jobs 112/118/121 (mesma agenda diaria/30 min, chamados por
--   `public._invoke_*` sem argumento) rodaram normalmente no mesmo periodo.
--
--   A diferenca entre os dois grupos era o comando gravado no job:
--
--     ok     112/118/121  ...  SELECT public._invoke_xbz_sync();              -- sem argumento
--     quebra 169/170      ...  SELECT public._invoke_sincronizar_*('<uuid>'); -- uuid literais
--
--   Uma rotina de limpeza do esquema `cron` (troca de projeto/restauracao)
--   reescreve comando com UUID literal como "obsoleto". Job cuja funcao nao
--   aceita argumento nao tem como ser remontado e para de disparar, enquanto
--   o registro do job permanece `active`.
--
-- Reparo aplicado em producao em 13/12/2026 (fora de migration). Esta migration
--   resgata o mesmo reparo para o repositorio, de forma idempotente e
--   preservando o `jobid` de cada job — `cron.unschedule` + `cron.schedule`
--   criaria ids novos e perderia o historico de execucao.
--
-- Prova em producao (16/12/2026): job 169 `succeeded` em 16/12 05:10 e job 170
--   `succeeded` em 16/12 06:00, 5 execucoes cada apos o reparo.
-- -----------------------------------------------------------------------------------------------

DO $do$
DECLARE
  v_job record;
  v_esperado text;
BEGIN
  FOR v_job IN
    SELECT jobid, jobname, command
      FROM cron.job
     WHERE jobname IN ('sincronizar-fornecedores-singu', 'sincronizar-produtos-gifts')
     ORDER BY jobname
  LOOP
    v_esperado := CASE v_job.jobname
      WHEN 'sincronizar-fornecedores-singu' THEN 'SELECT public._invoke_sincronizar_singu();'
      WHEN 'sincronizar-produtos-gifts'     THEN 'SELECT public._invoke_sincronizar_produtos_gifts();'
    END;

    IF v_job.command = v_esperado THEN
      RAISE NOTICE 'cron-estatico: job % (%) ja esta correto', v_job.jobid, v_job.jobname;
      CONTINUE;
    END IF;

    UPDATE cron.job SET command = v_esperado WHERE jobid = v_job.jobid;
    RAISE NOTICE 'cron-estatico: job % (%) corrigido; comando anterior: %',
      v_job.jobid, v_job.jobname, v_job.command;
  END LOOP;
END;
$do$;

-- Prova: nenhum dos dois jobs pode continuar com uuid literal no comando.
DO $do$
DECLARE
  v_restantes int;
BEGIN
  SELECT count(*) INTO v_restantes
    FROM cron.job
   WHERE jobname IN ('sincronizar-fornecedores-singu', 'sincronizar-produtos-gifts')
     AND command ~ '[0-9a-fA-F]{8}-[0-9a-fA-F]{4}';

  IF v_restantes > 0 THEN
    RAISE EXCEPTION 'cron-estatico: % job(s) ainda com uuid literal no comando', v_restantes;
  END IF;
END;
$do$;