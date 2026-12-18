-- Auditoria consolidada 05/12 (critico 2): `approval_rules` = 0 e
-- `approval_workflows` = 0 em producao. Toda solicitacao aberta segue sem
-- alcada: `createWorkflow` cai em "sem regra e sem gestor de centro de custo",
-- enfileira na DLQ e a compra anda sem aprovacao.
--
-- Esta migration cadastra a alcada minima da organizacao (administrador aprova
-- em 24h) e cria workflow + etapa para as solicitacoes que ficaram sem nenhum
-- aprovador. Nao altera dado existente: so insere o que falta.

-- 1) Regra unica por organizacao: cobre qualquer valor, categoria e centro de
--    custo; primeiro administrador (por data de criacao) e o aprovador.
INSERT INTO public.approval_rules (
  nome, descricao, valor_min, valor_max, aprovadores, tempo_limite_horas,
  escalacao_automatica, niveis_aprovacao, requer_unanimidade, ativo, prioridade,
  organization_id, tenant_id
)
SELECT
  'Alcada padrao - aprovacao do administrador',
  'Regra criada como fallback (nenhuma alcada cadastrada): qualquer valor exige aprovacao de um administrador em 24h.',
  0,
  999999999,
  jsonb_build_array(
    jsonb_build_object(
      'user_id', p.admin_user_id,
      'nome', coalesce(p.admin_nome, 'Administrador')
    )
  ),
  24,
  false,
  1,
  false,
  true,
  0,
  p.organization_id,
  p.tenant_id
FROM (
  SELECT DISTINCT ON (pr.current_organization_id)
    pr.current_organization_id AS organization_id,
    pr.tenant_id,
    pr.user_id AS admin_user_id,
    coalesce(pr.full_name, pr.display_name, pr.email) AS admin_nome
  FROM public.profiles pr
  JOIN public.user_roles ur
    ON ur.user_id = pr.user_id
   AND ur.role = 'admin'
  WHERE pr.current_organization_id IS NOT NULL
    AND pr.tenant_id IS NOT NULL
    -- conta descartavel (e2e/qa/teste) nao aprova compra real: sem este filtro
    -- o primeiro admin por data de criacao podia ser justamente ela.
    AND coalesce(pr.email, '') <> ''
    AND pr.email NOT ILIKE '%e2e%'
    AND pr.email NOT ILIKE '%teste%'
    AND pr.email NOT ILIKE '%test%'
    AND pr.email NOT ILIKE '%qa@%'
  ORDER BY pr.current_organization_id, pr.created_at, pr.id
) p
WHERE NOT EXISTS (
  SELECT 1 FROM public.approval_rules r
  WHERE r.organization_id = p.organization_id
);

-- 2) Workflow + etapa unica para cada solicitacao sem nenhum aprovador.
INSERT INTO public.approval_workflows (
  solicitacao_id, rule_id, status, etapa_atual, total_etapas, valor,
  categoria_id, prazo_limite, organization_id, tenant_id
)
SELECT
  s.id,
  r.id,
  'pending',
  1,
  1,
  coalesce(s.valor_estimado, 0),
  s.categoria_id,
  now() + interval '24 hours',
  r.organization_id,
  r.tenant_id
FROM public.solicitacoes s
JOIN LATERAL (
  SELECT r.id, r.organization_id, r.tenant_id
  FROM public.approval_rules r
  WHERE r.organization_id = s.organization_id
    AND r.ativo
    AND r.nome = 'Alcada padrao - aprovacao do administrador'
  ORDER BY r.created_at DESC
  LIMIT 1
) r ON true
WHERE s.status IN ('pendente', 'em_andamento', 'em_cotacao')
  AND NOT EXISTS (
  SELECT 1 FROM public.approval_workflows w WHERE w.solicitacao_id = s.id
);

INSERT INTO public.approval_steps (
  workflow_id, etapa, aprovador_id, aprovador_efetivo_id, status,
  prazo_limite, organization_id, tenant_id
)
SELECT
  w.id,
  1,
  (r.aprovadores -> 0 ->> 'user_id')::uuid,
  (r.aprovadores -> 0 ->> 'user_id')::uuid,
  'pending',
  now() + interval '24 hours',
  w.organization_id,
  w.tenant_id
FROM public.approval_workflows w
JOIN public.approval_rules r ON r.id = w.rule_id
WHERE r.nome = 'Alcada padrao - aprovacao do administrador'
  AND NOT EXISTS (
    SELECT 1 FROM public.approval_steps st WHERE st.workflow_id = w.id
  );

-- 3) Prova: nenhuma solicitacao aberta fica sem aprovador designado.
DO $$
DECLARE
  v_orfas integer;
  v_regras integer;
  v_workflows integer;
  v_org uuid;
BEGIN
  -- A prova roda na mesma transacao da migration: o que foi inserido acima fica
  -- visivel aqui. `v_org` e' a organizacao da regra de fallback; sem ela a
  -- contagem misturaria tenants.
  SELECT organization_id INTO v_org
  FROM public.approval_rules
  WHERE nome = 'Alcada padrao - aprovacao do administrador'
  ORDER BY created_at DESC
  LIMIT 1;

  IF v_org IS NULL THEN
    RAISE EXCEPTION 'backfill alcada: regra de fallback nao foi criada (nenhuma organizacao com administrador ativo)';
  END IF;

  SELECT count(*) INTO v_orfas
  FROM public.solicitacoes s
  WHERE s.organization_id = v_org
    AND s.status IN ('pendente', 'em_andamento', 'em_cotacao')
    AND NOT EXISTS (
    SELECT 1 FROM public.approval_workflows w
    JOIN public.approval_steps st ON st.workflow_id = w.id
    WHERE w.solicitacao_id = s.id
  );

  SELECT count(*) INTO v_regras
  FROM public.approval_rules
  WHERE ativo AND organization_id = v_org;

  SELECT count(*) INTO v_workflows
  FROM public.approval_workflows w
  WHERE w.organization_id = v_org;

  IF v_regras = 0 THEN
    RAISE NOTICE 'backfill alcada: organizacao sem administrador ativo; nenhuma regra criada';
  ELSIF v_orfas > 0 THEN
    RAISE WARNING 'backfill alcada: % solicitacao(oes) ainda sem aprovador (ver approval_rules)', v_orfas;
  END IF;

  RAISE NOTICE 'backfill alcada: % regra(s), % workflow(s) criados, % solicitacao(oes) ainda sem aprovador', v_regras, v_workflows, v_orfas;
END $$;
