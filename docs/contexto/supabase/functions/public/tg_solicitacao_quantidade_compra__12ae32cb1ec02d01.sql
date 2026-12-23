CREATE OR REPLACE FUNCTION public.tg_solicitacao_quantidade_compra()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
BEGIN
  -- Quantidade fixada pelo comprador (positiva e diferente da vendida): a
  -- decisao e' dele, o gatilho nao opina. Igual a vendida = "volta ao calculo".
  -- Em UPDATE, a trava so vale quando o proprio UPDATE trouxe a coluna: se ele
  -- mudou `quantidade`/`grupo_material`, o valor guardado ficou velho e o
  -- calculo tem de rodar de novo (senao 200 pecas viram 204 de vidro em vez de
  -- 206).
  IF NEW.quantidade_compra IS NOT NULL
     AND NEW.quantidade_compra > 0
     AND NEW.quantidade_compra IS DISTINCT FROM NEW.quantidade
     AND (TG_OP = 'INSERT' OR NEW.quantidade_compra IS DISTINCT FROM OLD.quantidade_compra) THEN
    RETURN NEW;
  END IF;

  NEW.quantidade_compra := public.quantidade_a_comprar(
    NEW.grupo_material,
    NEW.quantidade,
    NEW.grupo_producao,
    NULL
  );
  RETURN NEW;
END;
$function$
