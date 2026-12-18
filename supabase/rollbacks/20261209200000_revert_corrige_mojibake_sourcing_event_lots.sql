-- Rollback de 20261209200000_corrige_mojibake_sourcing_event_lots.sql
--
-- Restaura o texto corrompido original, letra por letra (nao reaplica a
-- transformacao de encoding ao contrario -- grava o literal exato que estava em
-- producao antes da correcao, lido por SELECT nesta sessao em 09/12/2026). So
-- rode isto se a correcao tiver introduzido um erro visivel que a comparacao
-- manual nao pegou.
begin;

update public.sourcing_event_lots set nome = 'Proposta â Copos TÃ©rmicos 500ml Kit Boas-Vindas'
  where id = '4b77703a-ad7e-450f-bec8-998229063f85';
update public.sourcing_event_lots set nome = 'CotaÃ§Ã£o RÃ¡pida â Camisetas Polo Piquet'
  where id = '533fbe25-fd47-4119-bf28-131fc79f26c1';
update public.sourcing_event_lots set nome = 'Levantamento â Materiais de EscritÃ³rio Anual'
  where id = '570d5b80-764d-4335-a2d3-84743580dde2';
update public.sourcing_event_lots set nome = 'RFP â Mochilas Corporativas Lote 2026/Q2'
  where id = '7601ca32-7893-4c40-9178-e566fe7687da';
update public.sourcing_event_lots set nome = 'LeilÃ£o Reverso â 50 Notebooks Dell Latitude 5440'
  where id = 'cb15175d-a432-43dc-a614-5a1e6509a6ea';
update public.sourcing_event_lots set nome = 'Levantamento â Canetas MetÃ¡licas Premium 2026'
  where id = 'cb86e920-8c9c-4bd1-86ec-dd564ad2a3fd';

commit;
