-- Reverte o resgate da migration 20261216090000.
--
-- O reparo original foi aplicado direto em producao em 13/12/2026 e mudou o
-- comando para a forma sem argumento. Voltar ao comando com uuid literal
-- reintroduz o defeito (job `active` que nunca dispara), portanto este rollback
-- nao reescreve `cron.job`: apenas registra que nao ha acao segura a desfazer.
DO $do$
BEGIN
  RAISE NOTICE 'rollback cron-estatico: sem acao. Manter o comando sem argumento; '
    'voltar ao uuid literal reintroduz o defeito de 12/12.';
END;
$do$;