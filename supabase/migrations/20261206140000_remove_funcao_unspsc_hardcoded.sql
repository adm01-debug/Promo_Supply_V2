-- Remove public.suggest_unspsc_code(text): classificacao UNSPSC chumbada no codigo,
-- sem nenhum chamador.
--
-- O corpo tinha 5 ILIKE fixos (notebook, computador, mouse, teclado, caneta) e
-- devolvia NULL para qualquer outro item. Nao classifica catalogo de verdade:
-- ligar isso numa tela seria entregar sugestao falsa de codigo fiscal/merceologico.
--
-- Medido em 06/12/2026, producao lmypcdfsrgfftzhxawao:
--   app:        0 ocorrencias em src/ (fora de integrations/supabase/types.ts, gerado)
--   edges:      0 ocorrencias em supabase/functions/
--   banco:      0 outras funcoes citam o nome, 0 constraints, 0 politicas de RLS,
--               0 defaults de coluna
--   drop em transacao revertida: "antes=1 depois=0 (sem erro de dependencia)"
--
-- Classificacao de produto nasce no Promo Gifts V4 (PIM), nao aqui
-- (docs/agentes/catalogo-e-fornecedores.md): se um dia Compras precisar sugerir
-- UNSPSC, a fonte e o PIM pela edge external-db-bridge, nao um CASE no banco.

drop function if exists public.suggest_unspsc_code(text);

do $$
declare v_qtd integer;
begin
  select count(*) into v_qtd
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and p.proname = 'suggest_unspsc_code';

  if v_qtd <> 0 then
    raise exception 'public.suggest_unspsc_code continua no schema (% assinaturas)', v_qtd;
  end if;

  raise notice 'public.suggest_unspsc_code removida';
end $$;
