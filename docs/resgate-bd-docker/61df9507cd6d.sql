-- Resgatado de volume Docker orfao (esquema 61df9507cd6d); NAO e migration.
-- Itens: FUNCTION:_seed_hotspot
-- Bancos de origem (exemplos): 94c59adee160/t (+0)

CREATE FUNCTION public._seed_hotspot(p_qid bigint) RETURNS void
    LANGUAGE plpgsql
    AS $$
declare i int;
begin
  for i in 1..60 loop
    perform * from (select 1) x;
  end loop;
end $$;
