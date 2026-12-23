CREATE OR REPLACE FUNCTION public.guard_pedido_exclusao_por_status()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
DECLARE
  v_papel TEXT;
  v_checklists INT;
BEGIN
  BEGIN
    v_papel := coalesce(auth.role(), current_user);
  EXCEPTION WHEN others THEN
    v_papel := current_user;
  END;

  IF v_papel NOT IN ('authenticated', 'anon') THEN
    RETURN OLD;
  END IF;

  -- RB-019: pedido cancelado guarda o motivo do cancelamento; so pendente
  -- pode ser excluido sem deixar rastro.
  IF OLD.status NOT IN ('pendente') THEN
    RAISE EXCEPTION 'Pedido % nao pode ser excluido no status % (apague so pendente; pedido cancelado fica registrado com o motivo)',
      OLD.numero, OLD.status
      USING ERRCODE = '42501';
  END IF;

  SELECT count(*) INTO v_checklists
    FROM public.receiving_checklists rc
   WHERE rc.pedido_id = OLD.id;

  IF v_checklists > 0 THEN
    RAISE EXCEPTION 'Pedido % tem checklist de recebimento e nao pode ser excluido: a conferencia do recebimento seria apagada junto',
      OLD.numero
      USING ERRCODE = '42501';
  END IF;

  RETURN OLD;
END;
$function$
