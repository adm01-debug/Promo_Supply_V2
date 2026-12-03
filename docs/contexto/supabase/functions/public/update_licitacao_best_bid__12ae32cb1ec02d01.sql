CREATE OR REPLACE FUNCTION public.update_licitacao_best_bid()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_vencedor RECORD;
BEGIN
  -- Desempate explicito: menor valor; empatou, vence quem chegou primeiro
  -- (created_at); empatou tambem no instante, vence o menor id -- created_at e
  -- default now(), identico para duas linhas da mesma transacao.
  SELECT ll.id, ll.valor_lance, ll.created_at
    INTO v_vencedor
    FROM public.licitacao_lances ll
   WHERE ll.licitacao_id = NEW.licitacao_id
   ORDER BY ll.valor_lance ASC, ll.created_at ASC, ll.id ASC
   LIMIT 1;

  IF v_vencedor.id IS NULL THEN
    RETURN NEW;
  END IF;

  UPDATE public.licitacoes
     SET current_best_bid = v_vencedor.valor_lance
   WHERE id = NEW.licitacao_id
     AND current_best_bid IS DISTINCT FROM v_vencedor.valor_lance;

  RETURN NEW;
END;
$function$
