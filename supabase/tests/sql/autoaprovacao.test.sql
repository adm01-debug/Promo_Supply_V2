-- Prova de 20270111100500_bloqueia_autoaprovacao.sql. Roda num Postgres DESCARTÁVEL
-- (autoaprovacao.sh), dentro de uma transação fechada com ROLLBACK.
-- Pessoas: a1 admin (cria), b2 admin, d4 coordinator, c3 comprador; e5 admin banido e f6 admin
-- excluído (os de login mais recente); a7 admin, único da OUTRA organização.
\o /dev/null
BEGIN;

CREATE FUNCTION public.deve_bloquear(q text, nome text, padrao text DEFAULT 'autoaprovacao:%')
RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  BEGIN
    EXECUTE q;
  EXCEPTION WHEN insufficient_privilege THEN
    IF SQLERRM LIKE padrao THEN
      RAISE NOTICE 'OK bloqueado: %', nome;
      RETURN;
    END IF;
    RAISE;
  END;
  RAISE EXCEPTION 'NAO bloqueou: %', nome;
END $$;

-- Grava e exige exatamente 1 linha: a RLS filtraria em silêncio.
CREATE FUNCTION public.deve_gravar(q text, nome text) RETURNS void LANGUAGE plpgsql AS $$
DECLARE n integer;
BEGIN
  EXECUTE q;
  GET DIAGNOSTICS n = ROW_COUNT;
  IF n <> 1 THEN
    RAISE EXCEPTION 'FALHOU: % gravou % linha(s)', nome, n;
  END IF;
  RAISE NOTICE 'OK gravou: %', nome;
END $$;

CREATE FUNCTION public.confere(ok boolean, nome text) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  IF ok IS NOT TRUE THEN
    RAISE EXCEPTION 'FALHOU: %', nome;
  END IF;
  RAISE NOTICE 'OK: %', nome;
END $$;

INSERT INTO auth.users (id, last_sign_in_at, banned_until, deleted_at) VALUES
  ('00000000-0000-0000-0000-0000000000a1', now(), NULL, NULL),
  ('00000000-0000-0000-0000-0000000000b2', now() - interval '1 day', NULL, NULL),
  ('00000000-0000-0000-0000-0000000000d4', now() - interval '30 days', NULL, NULL),
  ('00000000-0000-0000-0000-0000000000c3', now(), NULL, NULL),
  ('00000000-0000-0000-0000-0000000000e5', now() + interval '1 day', now() + interval '1 year', NULL),
  ('00000000-0000-0000-0000-0000000000f6', now() + interval '1 day', NULL, now()),
  ('00000000-0000-0000-0000-0000000000a7', now() + interval '1 day', NULL, NULL);
INSERT INTO public.user_roles (user_id, role) VALUES
  ('00000000-0000-0000-0000-0000000000a1', 'admin'),
  ('00000000-0000-0000-0000-0000000000b2', 'admin'),
  ('00000000-0000-0000-0000-0000000000d4', 'coordinator'),
  ('00000000-0000-0000-0000-0000000000c3', 'buyer'),
  ('00000000-0000-0000-0000-0000000000e5', 'admin'),
  ('00000000-0000-0000-0000-0000000000f6', 'admin'),
  ('00000000-0000-0000-0000-0000000000a7', 'admin');
-- organização 0a (tenant 01) e organização 0b (tenant 02)
INSERT INTO public.tenants (id, organization_id) VALUES
  ('00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a'),
  ('00000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-00000000000b');
INSERT INTO public.user_tenants (user_id, tenant_id)
  SELECT id, CASE WHEN id = '00000000-0000-0000-0000-0000000000a7'
                  THEN '00000000-0000-0000-0000-000000000002'::uuid
                  ELSE '00000000-0000-0000-0000-000000000001'::uuid END
    FROM auth.users;
INSERT INTO public.profiles (user_id, current_organization_id, tenant_id)
  SELECT ut.user_id, t.organization_id, t.id FROM public.user_tenants ut JOIN public.tenants t ON t.id = ut.tenant_id;
INSERT INTO public.user_organizations (user_id, organization_id)
  SELECT user_id, current_organization_id FROM public.profiles;
-- regra: piso 2500, aprovadores a1 (quem vai criar) e b2
INSERT INTO public.approval_rules (id, tenant_id, organization_id, valor_min, aprovadores) VALUES
  ('50000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a', 2500,
   '[{"user_id":"00000000-0000-0000-0000-0000000000a1"},{"id":"00000000-0000-0000-0000-0000000000b2"}]');

-- ───────────── admin que criou ─────────────
SET ROLE authenticated;
SET test.role = 'authenticated';
SET test.uid = '00000000-0000-0000-0000-0000000000a1';

SELECT confere(NOT has_role('00000000-0000-0000-0000-0000000000b2', 'admin'),
  'has_role de terceiro devolve false em sessao de usuario (por isso user_roles direto)');

SELECT deve_bloquear($q$INSERT INTO solicitacoes (solicitante_id, status, valor_estimado, organization_id, tenant_id)
  VALUES (auth.uid(), 'aprovada', 5000, '00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-000000000001')$q$,
  'criador insere ja aprovada');

INSERT INTO solicitacoes (id, solicitante_id, valor_estimado, quantidade, organization_id, tenant_id)
SELECT v.id::uuid, auth.uid(), v.valor, 100, '00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-000000000001'
  FROM (VALUES ('10000000-0000-0000-0000-000000000001', 5000),
               ('10000000-0000-0000-0000-000000000002', 10),
               ('10000000-0000-0000-0000-000000000003', NULL),
               ('10000000-0000-0000-0000-000000000004', 5000),
               ('10000000-0000-0000-0000-000000000005', 5000),
               ('10000000-0000-0000-0000-000000000006', 5000),
               ('10000000-0000-0000-0000-000000000007', 5000)) AS v(id, valor);
SELECT confere((SELECT status FROM solicitacoes WHERE id = '10000000-0000-0000-0000-000000000002') = 'aprovada',
  'abaixo do piso continua aprovada automaticamente');

SELECT deve_bloquear($q$UPDATE solicitacoes SET valor_estimado = 90000 WHERE id = '10000000-0000-0000-0000-000000000002'$q$,
  'criador aumenta o valor depois de aprovada', 'autoaprovacao:%aumentar o valor%');
SELECT deve_bloquear($q$UPDATE solicitacoes SET status = 'em_andamento', valor_estimado = 90000 WHERE id = '10000000-0000-0000-0000-000000000002'$q$,
  'criador aumenta o valor junto com o status', 'autoaprovacao:%aumentar o valor%');
SELECT deve_gravar($q$UPDATE solicitacoes SET valor_estimado = 9 WHERE id = '10000000-0000-0000-0000-000000000002'$q$,
  'criador reduz o valor da aprovada');
SELECT deve_gravar($q$UPDATE solicitacoes SET valor_estimado = 6000 WHERE id = '10000000-0000-0000-0000-000000000001'$q$,
  'criador altera o valor da pendente');

-- quantidade: travada para o criador depois de aprovada, como o valor
SELECT deve_bloquear($q$UPDATE solicitacoes SET quantidade = 900 WHERE id = '10000000-0000-0000-0000-000000000002'$q$,
  'criador aumenta a quantidade depois de aprovada', 'autoaprovacao:%quantidade%');
SELECT deve_bloquear($q$UPDATE solicitacoes SET quantidade_compra = 900 WHERE id = '10000000-0000-0000-0000-000000000002'$q$,
  'criador aumenta a quantidade de compra depois de aprovada', 'autoaprovacao:%quantidade%');
SELECT deve_gravar($q$UPDATE solicitacoes SET quantidade = 90 WHERE id = '10000000-0000-0000-0000-000000000002'$q$,
  'criador reduz a quantidade da aprovada');
SELECT deve_gravar($q$UPDATE solicitacoes SET quantidade = 120 WHERE id = '10000000-0000-0000-0000-000000000001'$q$,
  'criador altera a quantidade da pendente');
SET test.uid = '00000000-0000-0000-0000-0000000000b2';
SELECT deve_gravar($q$UPDATE solicitacoes SET quantidade = 200 WHERE id = '10000000-0000-0000-0000-000000000002'$q$,
  'outro admin aumenta a quantidade da aprovada');
SET test.uid = '00000000-0000-0000-0000-0000000000a1';

SELECT deve_bloquear($q$UPDATE solicitacoes SET status = 'aprovada' WHERE id = '10000000-0000-0000-0000-000000000001'$q$,
  'criador aprova direto na solicitacao');
SELECT deve_bloquear($q$UPDATE solicitacoes SET status = 'rejeitada' WHERE id = '10000000-0000-0000-0000-000000000001'$q$,
  'criador rejeita direto na solicitacao');
SELECT deve_bloquear($q$UPDATE solicitacoes SET solicitante_id = '00000000-0000-0000-0000-0000000000b2' WHERE id = '10000000-0000-0000-0000-000000000001'$q$,
  'criador troca o solicitante', 'O solicitante%');
SELECT deve_gravar($q$UPDATE solicitacoes SET status = 'cancelada' WHERE id = '10000000-0000-0000-0000-000000000004'$q$,
  'criador cancela a propria');

-- triagem: informar valor abaixo do piso aprova (regra do sistema, continua)
SELECT deve_gravar($q$UPDATE solicitacoes SET valor_estimado = 10 WHERE id = '10000000-0000-0000-0000-000000000003'$q$,
  'triagem abaixo do piso');
SELECT confere((SELECT status FROM solicitacoes WHERE id = '10000000-0000-0000-0000-000000000003') = 'aprovada',
  'triagem abaixo do piso segue aprovando');

-- fluxo e etapas (createWorkflow)
SELECT deve_bloquear($q$INSERT INTO approval_workflows (solicitacao_id, status, valor, tenant_id)
  VALUES ('10000000-0000-0000-0000-000000000001', 'approved', 6000, '00000000-0000-0000-0000-000000000001')$q$,
  'fluxo nascendo aprovado', 'approval_workflows: o fluxo nasce pendente');
INSERT INTO approval_workflows (id, solicitacao_id, rule_id, valor, total_etapas, tenant_id) VALUES
  ('20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', '50000000-0000-0000-0000-000000000001', 6000, 2, '00000000-0000-0000-0000-000000000001');
SELECT deve_bloquear($q$INSERT INTO approval_steps (workflow_id, etapa, aprovador_id, status, tenant_id)
  VALUES ('20000000-0000-0000-0000-000000000001', 1, '00000000-0000-0000-0000-0000000000b2', 'approved', '00000000-0000-0000-0000-000000000001')$q$,
  'etapa forjada ja aprovada', 'approval_steps: a etapa nasce pendente');
INSERT INTO approval_steps (id, workflow_id, etapa, aprovador_id, tenant_id) VALUES
  ('30000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001', 1, '00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-000000000001'),
  ('30000000-0000-0000-0000-000000000002', '20000000-0000-0000-0000-000000000001', 2, '00000000-0000-0000-0000-0000000000b2', '00000000-0000-0000-0000-000000000001');
-- b2 logou mais recentemente, mas já é aprovador da regra: o substituto é d4.
SELECT confere((SELECT aprovador_id FROM approval_steps WHERE id = '30000000-0000-0000-0000-000000000001') = '00000000-0000-0000-0000-0000000000d4',
  'etapa do criador vai ao coordinator que nao esta na regra');
SELECT confere((SELECT aprovador_id FROM approval_steps WHERE id = '30000000-0000-0000-0000-000000000002') = '00000000-0000-0000-0000-0000000000b2',
  'etapa de outro aprovador fica como veio');

SELECT deve_bloquear($q$UPDATE approval_steps SET status = 'approved' WHERE id = '30000000-0000-0000-0000-000000000001'$q$,
  'criador aprova etapa');
SELECT deve_bloquear($q$UPDATE approval_steps SET status = 'rejected' WHERE id = '30000000-0000-0000-0000-000000000001'$q$,
  'criador rejeita etapa');
-- nem tira do caminho a etapa de outro aprovador
SELECT deve_bloquear($q$UPDATE approval_steps SET status = 'skipped' WHERE id = '30000000-0000-0000-0000-000000000002'$q$,
  'criador pula o nivel 2 antes do nivel 1');
SELECT deve_bloquear($q$DELETE FROM approval_steps WHERE id = '30000000-0000-0000-0000-000000000002'$q$,
  'criador apaga a etapa de outro aprovador');
SELECT deve_bloquear($q$DELETE FROM approval_workflows WHERE id = '20000000-0000-0000-0000-000000000001'$q$,
  'criador apaga o fluxo');
SELECT deve_bloquear($q$UPDATE approval_steps SET aprovador_efetivo_id = '00000000-0000-0000-0000-0000000000c3' WHERE id = '30000000-0000-0000-0000-000000000002'$q$,
  'criador delega a etapa a quem ele escolher');
-- etapa vencida é pulada pela escalada automática
SELECT deve_bloquear($q$UPDATE approval_steps SET prazo_limite = now() - interval '1 day' WHERE id = '30000000-0000-0000-0000-000000000002'$q$,
  'criador vence o prazo da etapa');
SELECT deve_bloquear($q$UPDATE approval_workflows SET status = 'cancelled' WHERE id = '20000000-0000-0000-0000-000000000001'$q$,
  'criador cancela o fluxo');
SELECT deve_bloquear($q$UPDATE approval_workflows SET status = 'escalated' WHERE id = '20000000-0000-0000-0000-000000000001'$q$,
  'criador muda o status do fluxo');
-- apagar o valor para informar outro abaixo do piso refaria a alçada
SELECT deve_bloquear($q$UPDATE solicitacoes SET valor_estimado = NULL WHERE id = '10000000-0000-0000-0000-000000000001'$q$,
  'criador apaga o valor com o fluxo aberto', 'autoaprovacao:%apagar o valor%');

-- delegação que cairia no criador volta ao delegante (e o formato do reprocessamento)
INSERT INTO approval_workflows (id, solicitacao_id, valor, tenant_id) VALUES
  ('20000000-0000-0000-0000-000000000005', '10000000-0000-0000-0000-000000000005', 5000, '00000000-0000-0000-0000-000000000001');
INSERT INTO approval_steps (id, workflow_id, etapa, aprovador_id, aprovador_efetivo_id, tenant_id) VALUES
  ('30000000-0000-0000-0000-000000000051', '20000000-0000-0000-0000-000000000005', 1, '00000000-0000-0000-0000-0000000000b2', '00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-000000000001'),
  ('30000000-0000-0000-0000-000000000052', '20000000-0000-0000-0000-000000000005', 2, '00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-000000000001');
SELECT confere((SELECT aprovador_id = '00000000-0000-0000-0000-0000000000b2' AND aprovador_efetivo_id IS NULL
                  FROM approval_steps WHERE id = '30000000-0000-0000-0000-000000000051'),
  'delegacao para o criador e desfeita');
SELECT confere((SELECT aprovador_id = '00000000-0000-0000-0000-0000000000d4' AND aprovador_efetivo_id IS NULL
                  FROM approval_steps WHERE id = '30000000-0000-0000-0000-000000000052'),
  'aprovador = efetivo = criador vai ao outro que nao decide outro nivel');

-- ───────────── os outros decidem; o criador não fecha ─────────────
SET test.uid = '00000000-0000-0000-0000-0000000000d4';
SELECT deve_gravar($q$UPDATE approval_steps SET status = 'approved', aprovador_efetivo_id = auth.uid() WHERE id = '30000000-0000-0000-0000-000000000001'$q$,
  'substituto aprova a etapa 1 pela RLS');
SELECT deve_gravar($q$UPDATE approval_workflows SET etapa_atual = 2 WHERE id = '20000000-0000-0000-0000-000000000001'$q$,
  'fluxo avanca');
SELECT deve_gravar($q$UPDATE approval_steps SET prazo_limite = now() + interval '2 days' WHERE id = '30000000-0000-0000-0000-000000000002'$q$,
  'quem nao criou muda o prazo da etapa');
SET test.uid = '00000000-0000-0000-0000-0000000000b2';
SELECT deve_gravar($q$UPDATE approval_steps SET status = 'approved', aprovador_efetivo_id = auth.uid() WHERE id = '30000000-0000-0000-0000-000000000002'$q$,
  'b2 aprova a etapa 2');
SET test.uid = '00000000-0000-0000-0000-0000000000a1';
SELECT deve_bloquear($q$UPDATE approval_workflows SET status = 'approved' WHERE id = '20000000-0000-0000-0000-000000000001'$q$,
  'criador fecha o fluxo aprovado pelos outros');
SET test.uid = '00000000-0000-0000-0000-0000000000b2';
SELECT deve_gravar($q$UPDATE approval_workflows SET status = 'approved' WHERE id = '20000000-0000-0000-0000-000000000001'$q$,
  'outro admin fecha o fluxo');
SELECT confere((SELECT status FROM solicitacoes WHERE id = '10000000-0000-0000-0000-000000000001') = 'aprovada',
  'fluxo fechado por outro aprova a solicitacao');

-- rejeição: idem
SELECT deve_gravar($q$UPDATE approval_steps SET status = 'rejected', aprovador_efetivo_id = auth.uid() WHERE id = '30000000-0000-0000-0000-000000000051'$q$,
  'outro admin rejeita a etapa');
SET test.uid = '00000000-0000-0000-0000-0000000000a1';
SELECT deve_bloquear($q$UPDATE approval_workflows SET status = 'rejected' WHERE id = '20000000-0000-0000-0000-000000000005'$q$,
  'criador fecha o fluxo como rejeitado');
SET test.uid = '00000000-0000-0000-0000-0000000000b2';
SELECT deve_gravar($q$UPDATE approval_workflows SET status = 'rejected' WHERE id = '20000000-0000-0000-0000-000000000005'$q$,
  'outro admin fecha como rejeitado');
SELECT deve_gravar($q$UPDATE approval_steps SET status = 'skipped' WHERE id = '30000000-0000-0000-0000-000000000052'$q$,
  'quem rejeitou pula as etapas restantes');
SELECT deve_gravar($q$DELETE FROM approval_steps WHERE id = '30000000-0000-0000-0000-000000000052'$q$,
  'quem nao criou segue apagando etapa');

-- outro admin cancela o fluxo; o criador não apaga o valor nem depois de rejeitada
SET test.uid = '00000000-0000-0000-0000-0000000000a1';
INSERT INTO solicitacoes (id, solicitante_id, valor_estimado, organization_id, tenant_id) VALUES
  ('10000000-0000-0000-0000-00000000000f', auth.uid(), 5000, '00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-000000000001');
INSERT INTO approval_workflows (id, solicitacao_id, valor, tenant_id) VALUES
  ('20000000-0000-0000-0000-00000000000f', '10000000-0000-0000-0000-00000000000f', 5000, '00000000-0000-0000-0000-000000000001');
SET test.uid = '00000000-0000-0000-0000-0000000000b2';
SELECT deve_gravar($q$UPDATE approval_workflows SET status = 'cancelled' WHERE id = '20000000-0000-0000-0000-00000000000f'$q$,
  'outro admin cancela o fluxo');
SELECT deve_gravar($q$UPDATE solicitacoes SET status = 'rejeitada' WHERE id = '10000000-0000-0000-0000-00000000000f'$q$,
  'outro admin rejeita a solicitacao');
SET test.uid = '00000000-0000-0000-0000-0000000000a1';
SELECT deve_bloquear($q$UPDATE solicitacoes SET status = 'pendente', valor_estimado = NULL WHERE id = '10000000-0000-0000-0000-00000000000f'$q$,
  'criador reabre a rejeitada apagando o valor', 'autoaprovacao:%apagar o valor%');
SELECT deve_gravar($q$UPDATE solicitacoes SET status = 'pendente' WHERE id = '10000000-0000-0000-0000-00000000000f'$q$,
  'criador reenvia a rejeitada');

-- ───────────── delegação feita pelo criador ─────────────
INSERT INTO approval_delegations (id, delegante_id, delegado_id, tenant_id, ativo, data_inicio, data_fim, categorias_permitidas)
VALUES ('60000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000c3',
        '00000000-0000-0000-0000-000000000001', true, now() - interval '1 day', now() + interval '1 day', '[]');
SET test.uid = '00000000-0000-0000-0000-0000000000a1';
INSERT INTO solicitacoes (id, solicitante_id, valor_estimado, organization_id, tenant_id) VALUES
  ('10000000-0000-0000-0000-00000000000d', auth.uid(), 5000, '00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-000000000001');
INSERT INTO approval_workflows (id, solicitacao_id, valor, tenant_id) VALUES
  ('20000000-0000-0000-0000-00000000000d', '10000000-0000-0000-0000-00000000000d', 5000, '00000000-0000-0000-0000-000000000001');
INSERT INTO approval_steps (id, workflow_id, etapa, aprovador_id, aprovador_efetivo_id, delegacao_id, tenant_id) VALUES
  ('30000000-0000-0000-0000-0000000000d1', '20000000-0000-0000-0000-00000000000d', 1, auth.uid(), '00000000-0000-0000-0000-0000000000c3', '60000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000001'),
  ('30000000-0000-0000-0000-0000000000d2', '20000000-0000-0000-0000-00000000000d', 2, '00000000-0000-0000-0000-0000000000b2', '00000000-0000-0000-0000-0000000000c3', NULL, '00000000-0000-0000-0000-000000000001');
SELECT confere((SELECT aprovador_id IN ('00000000-0000-0000-0000-0000000000b2', '00000000-0000-0000-0000-0000000000d4')
                       AND aprovador_efetivo_id IS NULL AND delegacao_id IS NULL
                  FROM approval_steps WHERE id = '30000000-0000-0000-0000-0000000000d1'),
  'criador designado nao passa a decisao a quem ele delegou');
SELECT confere((SELECT aprovador_efetivo_id = '00000000-0000-0000-0000-0000000000c3'
                  FROM approval_steps WHERE id = '30000000-0000-0000-0000-0000000000d2'),
  'delegacao de outro aprovador continua valendo');
-- triagem: o banco já grava o delegado em aprovador_id
INSERT INTO solicitacoes (id, solicitante_id, aprovador_id, organization_id, tenant_id) VALUES
  ('10000000-0000-0000-0000-00000000000e', auth.uid(), auth.uid(), '00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-000000000001');
SELECT deve_gravar($q$UPDATE solicitacoes SET valor_estimado = 5000 WHERE id = '10000000-0000-0000-0000-00000000000e'$q$,
  'triagem com delegacao do criador');
SELECT confere((SELECT s.aprovador_id IN ('00000000-0000-0000-0000-0000000000b2', '00000000-0000-0000-0000-0000000000d4')
                  FROM approval_steps s JOIN approval_workflows w ON w.id = s.workflow_id
                 WHERE w.solicitacao_id = '10000000-0000-0000-0000-00000000000e'),
  'etapa da triagem nao fica com o delegado do criador');

-- ───────────── cancelar e excluir a própria continuam ─────────────
SELECT deve_gravar($q$UPDATE solicitacoes SET status = 'cancelada' WHERE id = '10000000-0000-0000-0000-00000000000e'$q$,
  'criador cancela a propria com fluxo aberto');
SELECT deve_gravar($q$DELETE FROM solicitacoes WHERE id = '10000000-0000-0000-0000-00000000000d'$q$,
  'admin criador exclui a propria solicitacao');
SELECT confere(NOT EXISTS (SELECT 1 FROM approval_steps WHERE workflow_id = '20000000-0000-0000-0000-00000000000d')
               AND NOT EXISTS (SELECT 1 FROM approval_workflows WHERE id = '20000000-0000-0000-0000-00000000000d'),
  'a exclusao leva fluxo e etapas em cascata');

-- ───────────── triagem acima do piso: o fluxo aberto pelo banco não fica com o criador ─────────────
INSERT INTO solicitacoes (id, solicitante_id, aprovador_id, organization_id, tenant_id) VALUES
  ('10000000-0000-0000-0000-000000000008', auth.uid(), auth.uid(), '00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-000000000001');
SELECT deve_gravar($q$UPDATE solicitacoes SET valor_estimado = 5000 WHERE id = '10000000-0000-0000-0000-000000000008'$q$,
  'triagem acima do piso');
SELECT confere((SELECT s.aprovador_id FROM approval_steps s JOIN approval_workflows w ON w.id = s.workflow_id
                 WHERE w.solicitacao_id = '10000000-0000-0000-0000-000000000008') <> auth.uid(),
  'etapa aberta pela triagem vai a outro');

-- ───────────── cotação ─────────────
INSERT INTO cotacoes (id, solicitacao_id) VALUES
  ('40000000-0000-0000-0000-000000000006', '10000000-0000-0000-0000-000000000006'),
  ('40000000-0000-0000-0000-000000000007', '10000000-0000-0000-0000-000000000007');
SELECT selecionar_cotacao_vencedora('40000000-0000-0000-0000-000000000006', 'menor preco');
SELECT confere((SELECT selecionada AND status = 'aprovada' FROM cotacoes WHERE id = '40000000-0000-0000-0000-000000000006'),
  'criador consegue escolher a cotacao');
SELECT confere((SELECT status FROM solicitacoes WHERE id = '10000000-0000-0000-0000-000000000006') = 'pendente',
  'escolher a cotacao nao aprova a propria solicitacao');
SET test.uid = '00000000-0000-0000-0000-0000000000c3';
SELECT selecionar_cotacao_vencedora('40000000-0000-0000-0000-000000000007', 'menor preco');
SELECT confere((SELECT status FROM solicitacoes WHERE id = '10000000-0000-0000-0000-000000000007') = 'aprovada',
  'cotacao escolhida por outra pessoa segue aprovando');

-- ───────────── comprador que criou (o outro caminho da autoaprovação) ─────────────
INSERT INTO solicitacoes (id, solicitante_id, valor_estimado, organization_id, tenant_id) VALUES
  ('10000000-0000-0000-0000-0000000000c1', auth.uid(), 5000, '00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-000000000001');
INSERT INTO approval_workflows (id, solicitacao_id, valor, tenant_id) VALUES
  ('20000000-0000-0000-0000-0000000000c1', '10000000-0000-0000-0000-0000000000c1', 5000, '00000000-0000-0000-0000-000000000001');
INSERT INTO approval_steps (id, workflow_id, etapa, aprovador_id, tenant_id) VALUES
  ('30000000-0000-0000-0000-0000000000c1', '20000000-0000-0000-0000-0000000000c1', 1, auth.uid(), '00000000-0000-0000-0000-000000000001');
-- sem regra no fluxo: o admin/coordinator ativo de login mais recente (a1), nunca banido,
-- excluído ou de outra organização.
SELECT confere((SELECT aprovador_id FROM approval_steps WHERE id = '30000000-0000-0000-0000-0000000000c1') = '00000000-0000-0000-0000-0000000000a1',
  'substituto ignora banido, excluido e outra organizacao');
SET test.uid = '00000000-0000-0000-0000-0000000000a1';
SELECT deve_gravar($q$UPDATE approval_steps SET status = 'approved' WHERE id = '30000000-0000-0000-0000-0000000000c1'$q$,
  'admin aprova a etapa do comprador');
SET test.uid = '00000000-0000-0000-0000-0000000000c3';
SELECT deve_bloquear($q$UPDATE approval_workflows SET status = 'approved' WHERE id = '20000000-0000-0000-0000-0000000000c1'$q$,
  'comprador fecha o fluxo da propria solicitacao');

-- ───────────── sem outro admin/coordinator ─────────────
SET test.uid = '00000000-0000-0000-0000-0000000000a7';
INSERT INTO solicitacoes (id, solicitante_id, valor_estimado, organization_id, tenant_id) VALUES
  ('10000000-0000-0000-0000-0000000000a7', auth.uid(), 5000, '00000000-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-000000000002');
INSERT INTO approval_workflows (id, solicitacao_id, valor, tenant_id) VALUES
  ('20000000-0000-0000-0000-0000000000a7', '10000000-0000-0000-0000-0000000000a7', 5000, '00000000-0000-0000-0000-000000000002');
INSERT INTO approval_steps (id, workflow_id, etapa, aprovador_id, tenant_id) VALUES
  ('30000000-0000-0000-0000-0000000000a7', '20000000-0000-0000-0000-0000000000a7', 1, auth.uid(), '00000000-0000-0000-0000-000000000002');
SELECT confere((SELECT aprovador_id FROM approval_steps WHERE id = '30000000-0000-0000-0000-0000000000a7') = auth.uid(),
  'sem outro admin a etapa fica como veio');
SELECT deve_bloquear($q$UPDATE approval_steps SET status = 'approved' WHERE id = '30000000-0000-0000-0000-0000000000a7'$q$,
  'e o criador continua sem decidir');

-- ───────────── sem usuário (rotinas, service_role) ─────────────
RESET ROLE;
SET test.role = '';
SET test.uid = '';
SELECT deve_gravar($q$INSERT INTO solicitacoes (solicitante_id, status, valor_estimado, organization_id, tenant_id)
  VALUES ('00000000-0000-0000-0000-0000000000a1', 'aprovada', 5000, '00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-000000000001')$q$,
  'rotina grava aprovada');
-- escalonamento automático para quem criou: a etapa vai a outro
INSERT INTO approval_steps (id, workflow_id, etapa, aprovador_id, tenant_id) VALUES
  ('30000000-0000-0000-0000-000000000053', '20000000-0000-0000-0000-000000000005', 3, '00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-000000000001');
SELECT confere((SELECT aprovador_id FROM approval_steps WHERE id = '30000000-0000-0000-0000-000000000053') <> '00000000-0000-0000-0000-0000000000a1',
  'etapa criada por service_role tambem troca o criador');
SELECT deve_gravar($q$DELETE FROM approval_steps WHERE id = '30000000-0000-0000-0000-000000000053'$q$,
  'rotina apaga etapa');
SELECT deve_gravar($q$DELETE FROM approval_workflows WHERE id = '20000000-0000-0000-0000-000000000005'$q$,
  'rotina apaga fluxo');
-- linha sem solicitante continua sendo promovida pela cotação
INSERT INTO solicitacoes (id, valor_estimado, organization_id, tenant_id) VALUES
  ('10000000-0000-0000-0000-000000000009', 5000, '00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-000000000001');
INSERT INTO cotacoes (id, solicitacao_id) VALUES ('40000000-0000-0000-0000-000000000009', '10000000-0000-0000-0000-000000000009');
SELECT selecionar_cotacao_vencedora('40000000-0000-0000-0000-000000000009', NULL);
SELECT confere((SELECT status FROM solicitacoes WHERE id = '10000000-0000-0000-0000-000000000009') = 'aprovada',
  'sem usuario e sem solicitante a cotacao segue aprovando');

ROLLBACK;
