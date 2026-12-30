-- Rollback de 20270111100000_cron_repara_comando_estatico.sql
--
-- A migration recriou os jobs 169 (sincronizar-fornecedores-singu) e 170
-- (sincronizar-produtos-gifts) sem nenhum uuid literal no comando. Desfazer
-- aqui significa devolver a agenda e a acao ao que eram antes.
--
-- O comando anterior NAO fica guardado no repositorio (tem uuid de organizacao
-- no texto). A migration o imprime no NOTICE ao aplicar ("comando anterior:
-- ..."); e' de la que se copia o texto para o lugar abaixo. Sem esse texto, o
-- desfazer nao inventa um: apenas recoloca a agenda e avisa.
--
-- Idempotente: se o job nao existir, nao faz nada.

DO $do$
DECLARE
  v_comando_169 text := null;  -- cole aqui o comando original, se tiver
  v_comando_170 text := null;  -- cole aqui o comando original, se tiver
BEGIN
  IF EXISTS (SELECT 1 FROM cron.job WHERE jobid = 169) THEN
    PERFORM cron.unschedule(169);
    PERFORM cron.schedule(
      'sincronizar-fornecedores-singu',
      '10 5 * * *',
      coalesce(v_comando_169, 'SELECT public._invoke_sincronizar_singu();')
    );
    IF v_comando_169 IS NULL THEN
      RAISE NOTICE 'rollback: 169 volta sem uuid (comando original nao guardado); confira o NOTICE da migration';
    ELSE
      RAISE NOTICE 'rollback: 169 restaurado com o comando original';
    END IF;
  END IF;

  IF EXISTS (SELECT 1 FROM cron.job WHERE jobid = 170) THEN
    PERFORM cron.unschedule(170);
    PERFORM cron.schedule(
      'sincronizar-produtos-gifts',
      '0 6 * * *',
      coalesce(v_comando_170, 'SELECT public._invoke_sincronizar_produtos_gifts();')
    );
    IF v_comando_170 IS NULL THEN
      RAISE NOTICE 'rollback: 170 volta sem uuid (comando original nao guardado); confira o NOTICE da migration';
    ELSE
      RAISE NOTICE 'rollback: 170 restaurado com o comando original';
    END IF;
  END IF;
END;
$do$;
