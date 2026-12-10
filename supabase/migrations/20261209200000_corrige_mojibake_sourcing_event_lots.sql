-- Corrige o nome corrompido (mojibake) de 6 lotes de sourcing em producao.
--
-- docs/prod-readiness.md Sec.9 item 8: 6 linhas de public.sourcing_event_lots tem
-- `nome` com texto ilegivel ("CotaÃ§Ã£o RÃ¡pida â ..."). Quem olha a lista de
-- lotes de licitacao/cotacao em massa ve o texto quebrado -- passa impressao de
-- sistema com erro para fornecedores e compradores.
--
-- Causa (corrigida em 10/12/2026 apos o round-trip simples falhar com "invalid
-- byte sequence for encoding UTF8: 0x80" contra producao -- a versao anterior
-- deste arquivo tratava o travessao como perda de byte irrecuperavel e
-- substituia por hifen manualmente; estava errada):
--   O travessao NAO perdeu byte. E a MESMA dupla-codificacao classica dos
--   acentos, só que o travessao original (em-dash, U+2014, 3 bytes UTF-8
--   E2 80 94) produz, ao ser mal-lido como Latin-1 e regravado em UTF-8, uma
--   sequencia de 3 CODEPOINTS (U+00E2 "â", U+0080, U+0094) em vez de 1 -- os
--   dois ultimos sao controles C1 invisiveis, por isso a string parecia só
--   "â" + espaço a olho nu. `replace(nome, 'â', '-')` cortava so o primeiro
--   codepoint da sequencia e deixava os 2 controles soltos, que quebravam o
--   round-trip Latin1->UTF8 seguinte com "invalid byte sequence ... 0x80".
--
--   SEM esse replace manual, o mesmo round-trip simples que corrige os
--   acentos (`convert_from(convert_to(nome,'LATIN1'),'UTF8')`) decodifica a
--   sequencia inteira de volta ao em-dash real -- testado nas 6 linhas de
--   producao em 10/12/2026: recupera "Cotação Rápida — Camisetas Polo
--   Piquet" (travessão de verdade, nao hifen aproximado). Recuperacao
--   byte-exata, sem ambiguidade de qual separador era o original.
--
-- So toca linha que AINDA tem o padrao corrompido (`nome LIKE '%Ã%' OR nome LIKE
-- '%â%'`): reexecutar esta migration depois que ja rodou uma vez nao faz nada,
-- porque nenhuma linha corrigida casa com o filtro -- idempotente (testado
-- rodando duas vezes seguidas contra producao, segunda vez com UPDATE 0).
--
-- Dado de producao, nao schema -- mas a recuperacao e byte-exata e verificada,
-- sem mais ambiguidade sobre o caractere original.

update public.sourcing_event_lots
set nome = convert_from(convert_to(nome, 'LATIN1'), 'UTF8')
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
