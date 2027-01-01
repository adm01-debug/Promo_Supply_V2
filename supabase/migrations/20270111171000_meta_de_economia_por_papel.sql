-- Meta de economia da empresa: quem muda e o coordenador de compras ou a direcao, como na homologacao de fornecedor.
-- Quem compra continua vendo a meta. O resto da funcao nao muda; assinatura e permissoes sao as mesmas.
CREATE OR REPLACE FUNCTION public.set_savings_goal(p_tenant_id uuid, p_meta_mensal numeric, p_alerta_percentual integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_settings jsonb;
BEGIN
  IF NOT public.user_belongs_to_tenant(auth.uid(), p_tenant_id) THEN
    RAISE EXCEPTION 'Sem permissao para configurar esta empresa' USING ERRCODE = '42501';
  END IF;

  IF NOT (public.has_role(auth.uid(), 'admin'::public.app_role)
          OR public.has_role(auth.uid(), 'coordinator'::public.app_role)) THEN
    RAISE EXCEPTION 'So o coordenador de compras ou a direcao muda a meta de economia' USING ERRCODE = '42501';
  END IF;

  IF p_meta_mensal IS NULL OR p_meta_mensal < 0 THEN
    RAISE EXCEPTION 'Meta mensal invalida' USING ERRCODE = '22023';
  END IF;

  IF p_alerta_percentual IS NULL OR p_alerta_percentual < 0 OR p_alerta_percentual > 100 THEN
    RAISE EXCEPTION 'Limite de alerta deve ficar entre 0 e 100' USING ERRCODE = '22023';
  END IF;

  UPDATE public.tenants
     SET settings = coalesce(settings, '{}'::jsonb)
                  || jsonb_build_object(
                       'savings_goal',
                       jsonb_build_object(
                         'meta_mensal', p_meta_mensal,
                         'alerta_percentual', p_alerta_percentual,
                         'updated_at', now(),
                         'updated_by', auth.uid()
                       )
                     ),
         updated_at = now()
   WHERE id = p_tenant_id
   RETURNING settings INTO v_settings;

  IF v_settings IS NULL THEN
    RAISE EXCEPTION 'Empresa nao encontrada' USING ERRCODE = 'P0002';
  END IF;

  RETURN v_settings -> 'savings_goal';
END;
$function$;
