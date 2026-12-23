CREATE OR REPLACE FUNCTION public.quantidade_a_comprar(p_grupo_material text, p_quantidade integer, p_grupo_producao text DEFAULT NULL::text, p_tem_gravacao boolean DEFAULT NULL::boolean)
 RETURNS integer
 LANGUAGE plpgsql
 IMMUTABLE PARALLEL SAFE
AS $function$
DECLARE
  -- `translate` dobra acento sem depender de unaccent (que exige extensao) e
  -- `_` vira espaco para "plastico_flexivel" tambem casar.
  v_material text := lower(translate(coalesce(p_grupo_material, ''),
                     'áàâãäéèêëíìîïóòôõöúùûüçñÁÀÂÃÄÉÈÊËÍÌÎÏÓÒÔÕÖÚÙÛÜÇÑ',
                     'aaaaaeeeeiiiiooooouuuucnAAAAAEEEEIIIIOOOOOUUUUCN'));
  v_compra integer;
  v_minimo integer;
BEGIN
  IF p_quantidade IS NULL OR p_quantidade <= 0 THEN
    RETURN NULL;
  END IF;

  v_compra := ceil(
    p_quantidade * CASE
                     WHEN v_material LIKE '%vidro%' OR v_material LIKE '%porcelana%' THEN 1.03
                     ELSE 1.02
                   END
  )::integer;

  -- "Com no minimo 1 peca a mais quando ha gravacao" (MANUAL P21). Sem valor
  -- explicito, a gravacao e a gravacao externa (a tecnica so e conhecida na
  -- O.S., que chega depois da solicitacao).
  IF coalesce(p_tem_gravacao, p_grupo_producao = 'gravacao_externa') THEN
    v_minimo := p_quantidade + 1;
    IF v_compra < v_minimo THEN
      v_compra := v_minimo;
    END IF;
  END IF;

  RETURN v_compra;
END;
$function$
