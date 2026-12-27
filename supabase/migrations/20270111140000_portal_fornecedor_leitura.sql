-- Portal do fornecedor, PR3: leitura dos convites pela conta externa.
--
-- A conta do portal (papel `supplier`, migration 20270111120000) nao tem privilegio em tabela
-- nenhuma. Estas duas funcoes sao o unico caminho dela ate os dados, e devolvem so o que o
-- fornecedor convidado precisa para montar a proposta.
--
-- REGRAS:
--   * vinculo ATIVO em `fornecedor_usuarios` do proprio `auth.uid()`, do MESMO fornecedor e da
--     MESMA empresa do convite;
--   * evento em rascunho nao aparece; leilao reverso fica fora da v1 (dono, 27/12/2026);
--   * NUNCA saem: preco de referencia, budget, pesos, criterios, metadata, score, ranking,
--     anotacao do comprador na proposta, nem nada de outro fornecedor.
--
-- SECURITY DEFINER justificado: `supplier` nao tem SELECT nas tabelas `sourcing_*`.
-- EXECUTE so para `supplier`; `search_path` vazio.

set local lock_timeout = '5s';

-- ---------------------------------------------------------------------------
-- 1. Lista de convites
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.portal_convites()
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SECURITY DEFINER
 SET search_path = ''
AS $function$
  SELECT coalesce(jsonb_agg(jsonb_build_object(
           'id', i.id,
           'status', i.status,
           'convidado_em', i.invited_at,
           'empresa', coalesce(t.nome_fantasia, t.razao_social, t.name),
           'fornecedor', coalesce(f.nome_fantasia, f.razao_social),
           'numero', e.numero,
           'titulo', e.title,
           'tipo', e.type,
           'evento_status', e.status,
           'encerra_em', e.closes_at
         ) ORDER BY e.closes_at DESC, i.id), '[]'::jsonb)
    FROM public.sourcing_invitations i
    JOIN public.sourcing_events e ON e.id = i.event_id AND e.tenant_id = i.tenant_id
    JOIN public.fornecedores f ON f.id = i.fornecedor_id
    JOIN public.tenants t ON t.id = i.tenant_id
   WHERE e.status <> 'draft' AND e.type <> 'auction'
     AND EXISTS (SELECT 1 FROM public.fornecedor_usuarios fu
                  WHERE fu.user_id = auth.uid() AND fu.ativo
                    AND fu.fornecedor_id = i.fornecedor_id AND fu.tenant_id = i.tenant_id)
$function$;

-- ---------------------------------------------------------------------------
-- 2. Um convite (e marca a visualizacao)
-- ---------------------------------------------------------------------------
-- NULL = nao existe OU nao e' desta conta: a resposta nao distingue os dois.
CREATE OR REPLACE FUNCTION public.portal_convite(p_invitation_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path = ''
AS $function$
DECLARE
  v_id uuid;
BEGIN
  SELECT i.id INTO v_id
    FROM public.sourcing_invitations i
    JOIN public.sourcing_events e ON e.id = i.event_id AND e.tenant_id = i.tenant_id
   WHERE i.id = p_invitation_id
     AND e.status <> 'draft' AND e.type <> 'auction'
     AND EXISTS (SELECT 1 FROM public.fornecedor_usuarios fu
                  WHERE fu.user_id = auth.uid() AND fu.ativo
                    AND fu.fornecedor_id = i.fornecedor_id AND fu.tenant_id = i.tenant_id);
  IF v_id IS NULL THEN
    RETURN NULL;
  END IF;

  UPDATE public.sourcing_invitations
     SET viewed_at = coalesce(viewed_at, now()),
         status = CASE WHEN status = 'pending' THEN 'viewed'::public.invitation_status ELSE status END
   WHERE id = v_id AND (viewed_at IS NULL OR status = 'pending');

  RETURN (
    SELECT jsonb_build_object(
      'id', i.id,
      'status', i.status,
      'convidado_em', i.invited_at,
      'empresa', coalesce(t.nome_fantasia, t.razao_social, t.name),
      'fornecedor', coalesce(f.nome_fantasia, f.razao_social),
      'evento', jsonb_build_object(
        'numero', e.numero,
        'titulo', e.title,
        'descricao', e.description,
        'tipo', e.type,
        'status', e.status,
        'moeda', e.currency,
        'inicia_em', e.starts_at,
        'encerra_em', e.closes_at
      ),
      'lotes', (
        SELECT coalesce(jsonb_agg(jsonb_build_object(
                 'id', l.id,
                 'ordem', l.ordem,
                 'codigo', l.codigo,
                 'nome', l.nome,
                 'descricao', l.descricao,
                 'quantidade', l.quantidade,
                 'unidade', l.unidade,
                 'especificacoes', l.especificacoes
               ) ORDER BY l.ordem, l.id), '[]'::jsonb)
          FROM public.sourcing_event_lots l
         WHERE l.event_id = e.id
      ),
      'perguntas', (
        SELECT coalesce(jsonb_agg(jsonb_build_object(
                 'id', q.id,
                 'ordem', q.ordem,
                 'tipo', q.type,
                 'pergunta', q.pergunta,
                 'ajuda', q.ajuda,
                 'obrigatoria', q.obrigatoria,
                 'opcoes', q.opcoes
               ) ORDER BY q.ordem, q.id), '[]'::jsonb)
          FROM public.sourcing_event_questions q
         WHERE q.event_id = e.id
      ),
      'proposta', (
        SELECT jsonb_build_object(
                 'enviada_em', coalesce(r.submitted_at, r.created_at),
                 'total', r.total_preco,
                 'itens', (
                   SELECT coalesce(jsonb_agg(jsonb_build_object(
                            'lot_id', ri.lot_id,
                            'preco_unitario', ri.preco_unitario,
                            'preco_total', ri.preco_total,
                            'prazo_dias', ri.prazo_dias,
                            'validade_dias', ri.validade_dias,
                            'marca', ri.marca,
                            'modelo', ri.modelo
                          )), '[]'::jsonb)
                     FROM public.sourcing_response_items ri
                    WHERE ri.response_id = r.id
                 )
               )
          FROM public.sourcing_responses r
         WHERE r.event_id = i.event_id AND r.fornecedor_id = i.fornecedor_id
           AND r.tenant_id = i.tenant_id
         ORDER BY r.created_at DESC
         LIMIT 1
      )
    )
    FROM public.sourcing_invitations i
    JOIN public.sourcing_events e ON e.id = i.event_id
    JOIN public.fornecedores f ON f.id = i.fornecedor_id
    JOIN public.tenants t ON t.id = i.tenant_id
   WHERE i.id = v_id
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.portal_convites(), public.portal_convite(uuid)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.portal_convites(), public.portal_convite(uuid) TO supplier;

-- ---------------------------------------------------------------------------
-- 3. Baseline das SECURITY DEFINER novas (senao o drift diario abre alerta)
-- ---------------------------------------------------------------------------
INSERT INTO public.security_definer_baseline (
  schema_name, function_name, function_signature, approved_by, approved_at, justification
)
VALUES
  ('public', 'portal_convites', 'public.portal_convites()',
   'owner_authorization_20261227', now(),
   '27/12/2026 portal do fornecedor PR3: lista os convites da propria conta externa. EXECUTE so para supplier.'),
  ('public', 'portal_convite', 'public.portal_convite(p_invitation_id uuid)',
   'owner_authorization_20261227', now(),
   '27/12/2026 portal do fornecedor PR3: um convite da propria conta externa, sem dado interno nem de outro fornecedor. EXECUTE so para supplier.')
ON CONFLICT (function_signature) DO NOTHING;

-- ---------------------------------------------------------------------------
-- 4. Prova
-- ---------------------------------------------------------------------------
DO $prova$
DECLARE
  v_fn oid;
BEGIN
  FOREACH v_fn IN ARRAY ARRAY[
    'public.portal_convites()'::regprocedure::oid,
    'public.portal_convite(uuid)'::regprocedure::oid
  ] LOOP
    IF NOT has_function_privilege('supplier', v_fn, 'EXECUTE')
       OR has_function_privilege('anon', v_fn, 'EXECUTE')
       OR has_function_privilege('authenticated', v_fn, 'EXECUTE') THEN
      RAISE EXCEPTION 'prova: % deveria ser executavel so por supplier', v_fn::regprocedure;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_catalog.pg_proc p
                    WHERE p.oid = v_fn AND p.prosecdef
                      AND 'search_path=""' = ANY (p.proconfig)) THEN
      RAISE EXCEPTION 'prova: % sem SECURITY DEFINER com search_path vazio', v_fn::regprocedure;
    END IF;
  END LOOP;

  IF (SELECT count(*) FROM public.security_definer_baseline
       WHERE function_signature IN ('public.portal_convites()',
                                    'public.portal_convite(p_invitation_id uuid)')) <> 2 THEN
    RAISE EXCEPTION 'prova: funcoes portal_* fora do security_definer_baseline';
  END IF;

  -- Sem sessao nao ha vinculo: nada sai.
  IF public.portal_convites() <> '[]'::jsonb
     OR public.portal_convite(gen_random_uuid()) IS NOT NULL THEN
    RAISE EXCEPTION 'prova: portal_* devolveu dado sem sessao';
  END IF;
END
$prova$;
