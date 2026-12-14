CREATE OR REPLACE FUNCTION public.guard_pedido_exige_solicitacao_aprovada()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_status TEXT;
  v_papel  TEXT;
BEGIN
  IF NEW.solicitacao_id IS NULL THEN
    RETURN NEW;
  END IF;

  -- auth.role() le request.jwt.claims. A definicao oficial do Supabase protege o
  -- cast com nullif, mas se ela for substituida por uma versao que estoura sem
  -- JWT, um erro aqui bloquearia TODA escrita em pedidos. O bloco abaixo cai em
  -- current_user nesse caso -- que para requisicao da API ainda e
  -- 'authenticated', entao a checagem continua valendo onde importa.
  BEGIN
    v_papel := coalesce(auth.role(), current_user);
  EXCEPTION WHEN others THEN
    v_papel := current_user;
  END;

  -- Escrita de sistema (psql, migration, cron, service_role) passa; usuario que
  -- vem pela API (authenticated/anon) e verificado.
  IF v_papel NOT IN ('authenticated', 'anon') THEN
    RETURN NEW;
  END IF;

  SELECT s.status INTO v_status
  FROM public.solicitacoes s
  WHERE s.id = NEW.solicitacao_id;

  IF v_status IS NULL THEN
    RAISE EXCEPTION 'Solicitacao % nao encontrada para a ordem de compra', NEW.solicitacao_id
      USING ERRCODE = '23503';
  END IF;

  IF v_status NOT IN ('aprovada', 'em_andamento') THEN
    RAISE EXCEPTION 'Ordem de compra exige solicitacao aprovada (solicitacao % esta em %)',
      NEW.solicitacao_id, v_status
      USING ERRCODE = '42501';
  END IF;

  RETURN NEW;
END;
$function$
