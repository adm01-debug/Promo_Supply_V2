CREATE OR REPLACE FUNCTION public.guard_pedido_exclusao_por_status()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
DECLARE
  v_papel TEXT;
BEGIN
  -- Mesmo cuidado de 20261201210000: erro ao ler o papel nao pode bloquear a
  -- exclusao de sistema; para requisicao da API current_user ja e 'authenticated'.
  BEGIN
    v_papel := coalesce(auth.role(), current_user);
  EXCEPTION WHEN others THEN
    v_papel := current_user;
  END;

  -- Escrita de sistema passa; usuario que vem pela API e verificado.
  IF v_papel NOT IN ('authenticated', 'anon') THEN
    RETURN OLD;
  END IF;

  IF OLD.status NOT IN ('pendente', 'cancelado') THEN
    RAISE EXCEPTION 'Pedido % nao pode ser excluido no status % (apague so pendente ou cancelado; cancele o pedido antes)',
      OLD.numero, OLD.status
      USING ERRCODE = '42501';
  END IF;

  RETURN OLD;
END;
$function$
