-- ------------------- crons que pararam de disparar por chave estatica no comando -------------------
--
-- Diagnostico 13/12/2026 (producao, so leitura):
--
--   job 169 `sincronizar-fornecedores-singu` (`10 5 * * *`) e job 170
--   `sincronizar-produtos-gifts` (`0 6 * * *`) estao `active = true` e nao tem
--   falha registrada, mas cada um tem **uma unica** linha em
--   `cron.job_run_details`: 12/12 05:10 e 12/12 06:00. Nenhuma linha depois.
--   No mesmo periodo os jobs 112/118/121 (mesma agenda diaria/30 min, chamados
--   por `public._invoke_*` sem argumento) rodaram normalmente hoje.
--
--   A diferenca entre os dois grupos e o comando gravado no job:
--
--     ok     112/118/121  ...  SELECT public._invoke_xbz_sync();          -- sem argumento
--     quebra 169/170      ...  SELECT public._invoke_sincronizar_*('<uuid>'); -- uuid literais
--
--   Uma rotina de limpeza do esquema `cron` (troca de projeto/restauracao)
--   costuma reescrever comando com UUID literal como "obsoleto". Job cuja
--   funcao nao aceita argumento nao tem como ser remontado e para de disparar,
--   enquanto o registro do job permanece `active`. NAO VERIFICADO qual
--   processo apagou as chamadas -- o que esta provado e que a funcao
--   `public._invoke_sincronizar_singu()` executa normalmente quando chamada
--   agora (23:27 de 12/12: `status_code 200`, `atualizados 1944`,
--   `inativados 0`), prova de que o problema e o agendamento, nao a rotina.
--
-- Correcao: recriar os dois jobs SEM argumento, como o grupo que continuou
-- funcionando. A funcao resolve organizacao/tenant sozinha a cada execucao
-- (le `public.tenants` e o Vault), entao nenhum uuid precisa estar no comando.
--
-- Idempotente: se o job existir, sai do ar antes de recriar; se a funcao nao
-- existir, nao faz nada. A agenda e a acao sao as mesmas de antes.

DO $do$
DECLARE
  v_antigo_169 text;
  v_antigo_170 text;
BEGIN
  IF to_regprocedure('public._invoke_sincronizar_singu()') IS NULL THEN
    RAISE NOTICE 'cron-repara-estatico: _invoke_sincronizar_singu() ausente, nada a fazer';
    RETURN;
  END IF;

  -- Por NOME, nunca por jobid: cron.schedule gera id novo e o 169 fixo
  -- duplicava o job a cada execucao (o id antigo deixava de existir).
  SELECT command INTO v_antigo_169 FROM cron.job
   WHERE jobname = 'sincronizar-fornecedores-singu' ORDER BY jobid LIMIT 1;

  PERFORM cron.unschedule(jobid) FROM cron.job
   WHERE jobname = 'sincronizar-fornecedores-singu';

  PERFORM cron.schedule(
    'sincronizar-fornecedores-singu',
    '10 5 * * *',
    'SELECT public._invoke_sincronizar_singu();'
  );

  RAISE NOTICE 'cron-repara-estatico: 169 recriado; comando anterior: %', coalesce(v_antigo_169, '<ausente>');

  IF to_regprocedure('public._invoke_sincronizar_produtos_gifts()') IS NULL THEN
    RAISE NOTICE 'cron-repara-estatico: _invoke_sincronizar_produtos_gifts() ausente, nada a fazer para 170';
    RETURN;
  END IF;

  SELECT command INTO v_antigo_170 FROM cron.job
   WHERE jobname = 'sincronizar-produtos-gifts' ORDER BY jobid LIMIT 1;

  PERFORM cron.unschedule(jobid) FROM cron.job
   WHERE jobname = 'sincronizar-produtos-gifts';

  PERFORM cron.schedule(
    'sincronizar-produtos-gifts',
    '0 6 * * *',
    'SELECT public._invoke_sincronizar_produtos_gifts();'
  );

  RAISE NOTICE 'cron-repara-estatico: 170 recriado; comando anterior: %', coalesce(v_antigo_170, '<ausente>');
END;
$do$;

-- Verificacao (deve devolver 2 linhas, ambas `active`, comando SEM uuid literal):
--   SELECT jobid, jobname, schedule, active, command FROM cron.job
--    WHERE jobname IN ('sincronizar-fornecedores-singu', 'sincronizar-produtos-gifts');