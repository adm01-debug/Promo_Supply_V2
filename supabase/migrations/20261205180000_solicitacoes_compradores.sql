-- Compradores responsaveis e rastreaveis das solicitacoes urgentes.
--
-- O card "Urgencias Detectadas" (ComprasDashboard -> UrgentItemsList) mostra um
-- botao "Notificar" que so dava toast.success: nada era gravado e ninguem era
-- avisado. Antes de gravar a notificacao, o front precisa saber QUEM e' o
-- comprador de cada solicitacao e o tenant dela.
--
-- Fonte real: `solicitacoes.solicitante_id` e' auth.users.id (verificado em
-- producao: 100% casa com profiles.user_id; profiles.id e' outra chave).
-- A RPC devolve apenas linhas do grupo do usuario autenticado.

CREATE OR REPLACE FUNCTION public.get_solicitacoes_compradores(p_ids uuid[])
RETURNS TABLE (
  solicitacao_id uuid,
  comprador_id uuid,
  comprador_nome text,
  tenant_id uuid
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT s.id,
         s.solicitante_id,
         p.full_name,
         s.tenant_id
  FROM public.solicitacoes s
  LEFT JOIN public.profiles p ON p.user_id = s.solicitante_id
  WHERE s.id = ANY(p_ids)
    AND public.tenant_in_my_group(s.tenant_id)
    AND s.organization_id = public.get_user_grupo_id();
$$;

REVOKE ALL ON FUNCTION public.get_solicitacoes_compradores(uuid[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_solicitacoes_compradores(uuid[]) TO authenticated, service_role;

COMMENT ON FUNCTION public.get_solicitacoes_compradores(uuid[])
  IS 'Comprador (solicitante) e tenant das solicitacoes para o botao Notificar do card de urgencias; so linhas do grupo do usuario.';

DO $prova$
DECLARE
  v_sel boolean;
  v_anon boolean;
BEGIN
  SELECT has_function_privilege('authenticated', 'public.get_solicitacoes_compradores(uuid[])', 'EXECUTE') INTO v_sel;
  SELECT has_function_privilege('anon', 'public.get_solicitacoes_compradores(uuid[])', 'EXECUTE') INTO v_anon;

  IF NOT v_sel THEN
    RAISE EXCEPTION 'authenticated sem EXECUTE em get_solicitacoes_compradores';
  END IF;
  IF v_anon THEN
    RAISE EXCEPTION 'anon ainda podendo executar get_solicitacoes_compradores';
  END IF;
END
$prova$;