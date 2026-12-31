CREATE OR REPLACE FUNCTION public.guard_solicitacao_escrita()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
BEGIN
  -- Segregação de função: vale para qualquer papel, inclusive admin/coordinator, e dentro
  -- de função SECURITY DEFINER (auth.uid() continua sendo o de quem chamou).
  IF auth.uid() IS NOT NULL THEN
    IF TG_OP = 'INSERT' THEN
      IF NEW.solicitante_id = auth.uid() AND NEW.status IN ('aprovada', 'rejeitada', 'em_andamento', 'concluida') THEN
        RAISE EXCEPTION 'autoaprovacao: quem criou a solicitação não pode aprová-la nem rejeitá-la' USING ERRCODE = '42501';
      END IF;
    ELSE
      IF OLD.solicitante_id = auth.uid() AND NEW.status IS DISTINCT FROM OLD.status AND NEW.status IN ('aprovada', 'rejeitada') THEN
        RAISE EXCEPTION 'autoaprovacao: quem criou a solicitação não pode aprová-la nem rejeitá-la' USING ERRCODE = '42501';
      END IF;
      -- A alçada foi decidida sobre o valor informado: quem criou não o apaga.
      IF OLD.solicitante_id = auth.uid() AND OLD.valor_estimado IS NOT NULL AND NEW.valor_estimado IS NULL THEN
        RAISE EXCEPTION 'autoaprovacao: quem criou a solicitação não pode apagar o valor estimado dela' USING ERRCODE = '42501';
      END IF;
      -- Sem isto o criador nascia abaixo do piso (auto-aprovada) e elevava o valor depois.
      IF OLD.solicitante_id = auth.uid() AND OLD.status IN ('aprovada', 'em_andamento')
         AND (COALESCE(NEW.valor_estimado, 0) > COALESCE(OLD.valor_estimado, 0)
           OR NEW.quantidade > OLD.quantidade
           OR NEW.quantidade_compra > COALESCE(OLD.quantidade_compra, OLD.quantidade)) THEN
        RAISE EXCEPTION 'autoaprovacao: quem criou a solicitação não pode aumentar o valor nem a quantidade depois de aprovada' USING ERRCODE = '42501';
      END IF;
      IF current_user IN ('authenticated', 'anon') AND OLD.solicitante_id IS NOT NULL
         AND NEW.solicitante_id IS DISTINCT FROM OLD.solicitante_id THEN
        RAISE EXCEPTION 'O solicitante de uma solicitação não pode ser trocado' USING ERRCODE = '42501';
      END IF;
    END IF;
  END IF;

  -- Sistema (postgres/service_role, funções SECURITY DEFINER), admin e coordinator passam.
  IF current_user NOT IN ('authenticated', 'anon')
     OR public.has_role(auth.uid(), 'admin'::app_role)
     OR public.has_role(auth.uid(), 'coordinator'::app_role) THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'INSERT' THEN
    IF NEW.status IS DISTINCT FROM 'pendente' THEN
      RAISE EXCEPTION 'Solicitação deve ser criada como pendente (recebido: %)', NEW.status USING ERRCODE = '42501';
    END IF;
    IF NEW.organization_id IS NOT NULL AND NEW.organization_id IS DISTINCT FROM public.get_user_grupo_id() THEN
      RAISE EXCEPTION 'Organização da solicitação não é a do usuário' USING ERRCODE = '42501';
    END IF;
    RETURN NEW;
  END IF;

  -- UPDATE: fora da própria solicitação ainda não aprovada, só o status pode mudar.
  IF NOT (OLD.solicitante_id = auth.uid() AND OLD.status IN ('pendente', 'rejeitada'))
     AND (to_jsonb(NEW) - ARRAY['status', 'updated_at']) IS DISTINCT FROM (to_jsonb(OLD) - ARRAY['status', 'updated_at']) THEN
    RAISE EXCEPTION 'Sem permissão para alterar esta solicitação' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$function$
