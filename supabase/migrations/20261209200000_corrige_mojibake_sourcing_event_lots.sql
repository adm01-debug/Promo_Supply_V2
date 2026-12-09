-- Corrige o nome corrompido (mojibake) de 6 lotes de sourcing em producao.
--
-- docs/prod-readiness.md Sec.9 item 8: 6 linhas de public.sourcing_event_lots tem
-- `nome` com texto ilegivel ("CotaÃ§Ã£o RÃ¡pida â ..."). Quem olha a lista de
-- lotes de licitacao/cotacao em massa ve o texto quebrado -- passa impressao de
-- sistema com erro para fornecedores e compradores.
--
-- Causa: dupla (duas corrupcoes distintas na mesma string, confirmadas por teste
-- em Postgres 16 descartavel antes de escrever este arquivo):
--   1. Os acentos simples (e, c-cedilha, a, o, a-til) foram gravados em UTF-8 e
--      depois reinterpretados como Latin-1 e regravados -- dupla codificacao
--      classica, reversivel por `convert_from(convert_to(nome,'LATIN1'),'UTF8')`.
--   2. O separador (um travessao) perdeu dois dos tres bytes da sua codificacao
--      UTF-8 em algum ponto anterior -- NAO e dupla codificacao, e perda de byte,
--      entao NAO e reversivel por decodificacao: so sobrou o caractere "â" (0xE2
--      interpretado como Latin-1) seguido de espaco. Substituido por hifen comum
--      ("-") antes da correcao de encoding -- escolha deliberada e nao destrutiva:
--      nao dava para saber com certeza se era en-dash, em-dash ou dois-pontos, e
--      hifen e visualmente correto nos 6 casos.
--
-- So toca linha que AINDA tem o padrao corrompido (`nome LIKE '%Ã%' OR nome LIKE
-- '%â%'`): reexecutar esta migration depois que ja rodou uma vez nao faz nada,
-- porque nenhuma linha corrigida casa com o filtro -- idempotente.
--
-- Dado de producao, nao schema: a regra do dono exige autorizacao explicita antes
-- do merge (aplicar.md regra 8) -- PR aberta, nao mergeada sozinha.

update public.sourcing_event_lots
set nome = convert_from(convert_to(replace(nome, 'â', '-'), 'LATIN1'), 'UTF8')
where nome like '%Ã%' or nome like '%â%';

do $prova$
declare
  v_ainda_corrompidas integer;
  v_corrigidas integer;
begin
  select count(*) into v_ainda_corrompidas
  from public.sourcing_event_lots
  where nome like '%Ã%' or nome like '%â%';

  if v_ainda_corrompidas > 0 then
    raise exception 'corrige_mojibake_sourcing_event_lots: % linha(s) ainda com nome corrompido', v_ainda_corrompidas;
  end if;

  select count(*) into v_corrigidas from public.sourcing_event_lots;
  raise notice 'corrige_mojibake_sourcing_event_lots: % lote(s) na tabela, 0 com padrao corrompido', v_corrigidas;
end $prova$;
