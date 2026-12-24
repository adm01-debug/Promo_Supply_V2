CREATE OR REPLACE FUNCTION public.selecionar_cotacao_vencedora(p_cotacao_id uuid, p_justificativa text DEFAULT NULL::text)
 RETURNS integer
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
DECLARE
  v_solicitacao uuid;
  v_status text;
  v_desmarcadas integer := 0;
BEGIN
  -- FOR UPDATE: duas selecoes simultaneas na mesma solicitacao serializam aqui
  -- em vez de se atropelarem. A RLS filtra a linha em silencio, por isso o
  -- NOT FOUND tambem cobre "sem permissao".
  SELECT c.solicitacao_id, c.status
    INTO v_solicitacao, v_status
    FROM public.cotacoes c
   WHERE c.id = p_cotacao_id
     FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Cotacao % inexistente ou sem permissao', p_cotacao_id
      USING ERRCODE = 'no_data_found';
  END IF;

  -- `validate_cotacao_status_transition` nao deixa sair de 'expirada': sem esta
  -- recusa, as outras cotacoes seriam desmarcadas e o UPDATE final estouraria.
  IF v_status = 'expirada' THEN
    RAISE EXCEPTION 'Cotacao expirada: renove a validade com o fornecedor antes de selecionar.'
      USING ERRCODE = 'check_violation';
  END IF;

  IF v_solicitacao IS NOT NULL THEN
    UPDATE public.cotacoes c
       SET selecionada = false
     WHERE c.solicitacao_id = v_solicitacao
       AND c.id <> p_cotacao_id
       AND c.selecionada IS TRUE;
    GET DIAGNOSTICS v_desmarcadas = ROW_COUNT;
  END IF;

  UPDATE public.cotacoes c
     SET selecionada = true,
         status = 'aprovada',
         justificativa_selecao = p_justificativa
   WHERE c.id = p_cotacao_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Cotacao % nao gravada: sem permissao de escrita', p_cotacao_id
      USING ERRCODE = 'insufficient_privilege';
  END IF;

  RETURN v_desmarcadas;
END;
$function$
