-- ALCADA DE COMPRA POR PAPEL (DD-135 e DD-146; respostas do dono de 14, 15 e 27/12/2026).
--
--   ate R$ 2.500,00            passa sozinha (ja era assim)
--   R$ 2.500,01 a 10.000,00    Coordenador de Compras; sem resposta em 4 h uteis, sobe ao Diretor
--   R$ 10.000,01 a 50.000,00   Coordenador e depois Diretor; sem resposta em 12 h uteis, sobe aos socios:
--                              avisa os dois e vale quem responder primeiro
--   acima de R$ 50.000,00      Diretora Financeira, basta ela
--
-- As faixas ja existiam na producao, mas so com uma pessoa interina e sem subida por prazo. Quem abria o fluxo era o
-- navegador de quem pedia; o pedido que chegava de fora nem passava pelas faixas. Agora o banco:
--   * abre o fluxo quando a solicitacao tem valor, venha de onde vier, e reabre se o valor mudar antes da aprovacao;
--   * escolhe quem decide pelo papel. Sem titular com acesso, decide a pessoa interina escrita na regra; quando o titular
--     ganha acesso, ele tambem decide, sem mexer em nada;
--   * passa de etapa, fecha o fluxo e sobe por prazo sozinho;
--   * so aceita "aprovada" quando a alcada aprovou aquele valor.
--
-- Prazo em hora util (DD-89): 08h as 18h, sem fim de semana nem feriado.
-- Os fluxos antigos (sem papel na etapa) seguem como estao. Nada e apagado: fluxo trocado fica como cancelado.
--
-- Idempotente. Volta: supabase/rollbacks/20270111173000_revert_alcada_de_compra_por_papel.sql
SET LOCAL lock_timeout = '5s';

-- 1. Colunas ------------------------------------------------------------------------------------------------------
ALTER TABLE public.approval_rules ADD COLUMN IF NOT EXISTS escalacao_papel text;
ALTER TABLE public.approval_steps ADD COLUMN IF NOT EXISTS papel text;
ALTER TABLE public.approval_rules DROP CONSTRAINT IF EXISTS approval_rules_escalacao_papel_check;
ALTER TABLE public.approval_rules ADD CONSTRAINT approval_rules_escalacao_papel_check
  CHECK (escalacao_papel IN ('coordinator', 'diretor', 'diretora_financeira'));
ALTER TABLE public.approval_steps DROP CONSTRAINT IF EXISTS approval_steps_papel_check;
ALTER TABLE public.approval_steps ADD CONSTRAINT approval_steps_papel_check
  CHECK (papel IN ('coordinator', 'diretor', 'diretora_financeira'));
COMMENT ON COLUMN public.approval_rules.escalacao_papel IS
  'Papel que passa a decidir quando a etapa vence sem resposta. Vazio: nao sobe, so lembra.';
COMMENT ON COLUMN public.approval_steps.papel IS
  'Papel que decide a etapa. Qualquer titular do papel decide, e vale o primeiro. Vazio: etapa de pessoa, do fluxo antigo.';

-- 2. Quem tem o papel ---------------------------------------------------------------------------------------------
-- "diretora_financeira" nao e papel de acesso do Supply: quem decide e a pessoa escrita na regra.
CREATE OR REPLACE FUNCTION public.alcada_titulares(p_papel text, p_tenant uuid)
RETURNS SETOF uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $$
  -- auth.users nao tem deleted_at nem banned_until neste sistema: filtrar por elas fazia a funcao inteira
  -- falhar e nenhum titular existir, deixando toda compra sem aprovador.
  SELECT u.id
    FROM auth.users u
   WHERE EXISTS (SELECT 1
                   FROM public.user_tenants ut
                   JOIN public.tenants t ON t.id = ut.tenant_id
                  WHERE ut.user_id = u.id
                    AND t.organization_id = (SELECT x.organization_id FROM public.tenants x WHERE x.id = p_tenant))
     -- A pessoa escrita na regra do tenant decide como interina: e assim que a faixa sem ninguem no papel (a
     -- "diretora_financeira", que nem existe em app_role) tem aprovador. So por aquele papel e so no proprio
     -- tenant, nunca por outro papel: a lista nasce com o mesmo user_id em toda linha e, sem a trava do
     -- ultimo EXISTS, o coordenador da faixa de 50 mil virava aprovador da etapa de diretor e aprovava sozinho.
     -- O administrador nao assume o papel dos outros: ele so entra de socorro no ramo do fluxo. Mas continua
     -- sendo o proprio administrador, senao a gestao nao recebe o aviso da compra sem quem aprove.
     AND (p_papel = 'admin' OR NOT EXISTS (SELECT 1 FROM public.user_roles ra WHERE ra.user_id = u.id AND ra.role::text = 'admin'))
     -- Papel que nao existe em app_role (a "diretora_financeira") nao tem de onde sair: quem decide e a pessoa
     -- escrita naquela etapa da regra, e so ela. Papel que existe e decidido por quem tem o papel.
     AND (EXISTS (SELECT 1 FROM public.user_roles r WHERE r.user_id = u.id AND r.role::text = p_papel)
          OR (NOT EXISTS (SELECT 1 FROM pg_enum en WHERE en.enumtypid = 'public.app_role'::regtype AND en.enumlabel::text = p_papel)
              AND EXISTS (SELECT 1 FROM public.approval_rules ar
                           WHERE ar.ativo AND ar.tenant_id = p_tenant AND jsonb_typeof(ar.aprovadores) = 'array'
                             AND EXISTS (SELECT 1 FROM jsonb_array_elements(ar.aprovadores) e
                                          WHERE e ->> 'papel' = p_papel AND e ->> 'user_id' = u.id::text)
                             AND NOT EXISTS (SELECT 1 FROM jsonb_array_elements(ar.aprovadores) e
                                              WHERE COALESCE(e ->> 'papel', '') <> p_papel
                                                AND e ->> 'user_id' = u.id::text))))
   ORDER BY u.last_sign_in_at DESC NULLS LAST, u.id;
$$;

CREATE OR REPLACE FUNCTION public.alcada_sou_titular(p_papel text, p_tenant uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $$
  SELECT auth.uid() IS NOT NULL AND EXISTS (SELECT 1 FROM public.alcada_titulares(p_papel, p_tenant) t WHERE t = auth.uid());
$$;

CREATE OR REPLACE FUNCTION public.alcada_rotulo(p_papel text)
RETURNS text
LANGUAGE sql
IMMUTABLE
SET search_path TO ''
AS $$
  SELECT CASE p_papel WHEN 'coordinator' THEN 'Coordenador de Compras' WHEN 'diretor' THEN 'Diretor'
                      WHEN 'diretora_financeira' THEN 'Diretora Financeira' ELSE 'aprovador' END;
$$;

-- Quem pediu nao decide. As duas formas em que o solicitante aparece: o usuario, ou o perfil dele.
CREATE OR REPLACE FUNCTION public.alcada_quem_pediu(p_solicitacao uuid)
RETURNS uuid[]
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $$
  -- O unnest tira o nulo antes do array_agg: array_remove(uuid[] com nulo, NULL) nao casa o nulo e devolvia {NULL},
  -- o que fazia "quem pediu" nao ser ninguem e o proprio solicitante cair na etapa da compra.
  SELECT array_remove(array_agg(DISTINCT u.id), NULL)
    FROM public.solicitacoes s
    CROSS JOIN LATERAL (SELECT s.solicitante_id AS id
                        UNION SELECT p.user_id FROM public.profiles p WHERE p.id = s.solicitante_id) x
    CROSS JOIN LATERAL unnest(ARRAY[x.id]) AS u(id)
   WHERE s.id = p_solicitacao;
$$;

-- 3. A regra do valor ---------------------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.alcada_regra(p_valor numeric, p_categoria uuid, p_centro uuid, p_tenant uuid)
RETURNS public.approval_rules
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $$
  SELECT r.*
    FROM public.approval_rules r
    JOIN public.tenants t ON t.id = r.tenant_id
   WHERE r.ativo
     AND round(p_valor, 2) BETWEEN r.valor_min AND r.valor_max
     AND (r.categoria_id IS NULL OR r.categoria_id = p_categoria)
     AND (r.cost_center_id IS NULL OR r.cost_center_id = p_centro)
     AND t.organization_id = (SELECT x.organization_id FROM public.tenants x WHERE x.id = p_tenant)
   ORDER BY (r.categoria_id IS NOT NULL) DESC, (r.cost_center_id IS NOT NULL) DESC, r.prioridade DESC, r.valor_min, r.id
   LIMIT 1;
$$;

-- Abaixo deste valor a compra passa sozinha. A mesma conta de auto_approve_low_value_solicitacao; nulo = sem alcada.
CREATE OR REPLACE FUNCTION public.alcada_piso(p_centro uuid, p_tenant uuid)
RETURNS numeric
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $$
  SELECT least(
    (SELECT min(r.valor_min) FROM public.approval_rules r JOIN public.tenants t ON t.id = r.tenant_id
      WHERE r.ativo AND t.organization_id = (SELECT x.organization_id FROM public.tenants x WHERE x.id = p_tenant)),
    (SELECT c.approval_threshold FROM public.cost_centers c WHERE c.id = p_centro AND c.approval_threshold > 0));
$$;

-- 4. Avisos -------------------------------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.alcada_avisar_etapa(p_etapa uuid, p_titulo text)
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $$
  INSERT INTO public.notifications (user_id, title, message, type, priority, tenant_id, action_url, action_label)
  SELECT DISTINCT q.id, p_titulo,
         'Solicitação ' || s.numero || ', R$ ' || translate(to_char(w.valor, 'FM999G999G999G990D00'), ',.', '.,') || '. Responder até '
           || to_char(e.prazo_limite AT TIME ZONE 'America/Sao_Paulo', 'DD/MM HH24:MI') || '.',
         'approval', 'high', e.tenant_id, '/aprovacoes', 'Ver aprovações'
    FROM public.approval_steps e
    JOIN public.approval_workflows w ON w.id = e.workflow_id
    JOIN public.solicitacoes s ON s.id = w.solicitacao_id
    CROSS JOIN LATERAL (SELECT e.aprovador_id AS id UNION SELECT e.aprovador_efetivo_id
                        UNION SELECT t FROM public.alcada_titulares(e.papel, e.tenant_id) t) q
   WHERE e.id = p_etapa AND q.id IS NOT NULL
     AND q.id <> ALL (public.alcada_quem_pediu(s.id));
$$;

CREATE OR REPLACE FUNCTION public.alcada_avisar_gestao(p_solicitacao uuid, p_tenant uuid, p_titulo text, p_mensagem text)
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $$
  INSERT INTO public.notifications (user_id, title, message, type, priority, tenant_id, action_url, action_label)
  SELECT DISTINCT t, p_titulo, 'Solicitação ' || s.numero || ': ' || p_mensagem, 'approval', 'high', p_tenant, '/aprovacoes', 'Ver aprovações'
    FROM public.solicitacoes s,
         LATERAL (SELECT public.alcada_titulares('admin', p_tenant) UNION SELECT public.alcada_titulares('coordinator', p_tenant)) q(t)
   WHERE s.id = p_solicitacao;
$$;

-- O fluxo e do sistema: quem esta logado nao abre, cancela nem fecha o proprio. As duas funcoes tiram e devolvem a
-- identidade de quem chamou, dentro da mesma transacao. Se algo falhar no meio, o banco desfaz as duas.
CREATE OR REPLACE FUNCTION public.alcada_como_sistema()
RETURNS text[]
LANGUAGE plpgsql
SET search_path TO ''
AS $$
DECLARE
  v text[] := ARRAY[COALESCE(current_setting('request.jwt.claims', true), ''), COALESCE(current_setting('request.jwt.claim.sub', true), ''),
                    COALESCE(current_setting('request.jwt.claim.role', true), '')];
BEGIN
  PERFORM set_config('request.jwt.claims', '', true), set_config('request.jwt.claim.sub', '', true), set_config('request.jwt.claim.role', '', true);
  RETURN v;
END;
$$;
CREATE OR REPLACE FUNCTION public.alcada_como_antes(p_sessao text[])
RETURNS void
LANGUAGE sql
SET search_path TO ''
AS $$
  SELECT set_config('request.jwt.claims', p_sessao[1], true), set_config('request.jwt.claim.sub', p_sessao[2], true),
         set_config('request.jwt.claim.role', p_sessao[3], true);
$$;

-- 5. Abrir o fluxo ------------------------------------------------------------------------------------------------
-- Interna: chamada pelos gatilhos e por alcada_reprocessar. Devolve o fluxo aberto, ou nulo quando nao cabe.
-- Roda como o sistema, e nao como quem esta logado: o fluxo e do sistema, e quem pediu nao abre nem cancela o proprio.
CREATE OR REPLACE FUNCTION public.alcada_abrir(p_solicitacao uuid)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $$
DECLARE
  s         public.solicitacoes%ROWTYPE;
  r         public.approval_rules%ROWTYPE;
  a         record;
  v_sessao  text[];
  v_valor   numeric;
  v_tenant  uuid;
  v_pediu   uuid[];
  v_quem    uuid;
  v_titular uuid;
  v_gestor  uuid;
  v_pessoas uuid[] := '{}';
  v_papeis  text[] := '{}';
  v_pos     integer;
  v_efetivo record;
  v_fluxo   uuid;
  v_etapa   uuid;
  v_prazo   timestamptz;
BEGIN
  SELECT * INTO s FROM public.solicitacoes x WHERE x.id = p_solicitacao;
  IF NOT FOUND OR s.status NOT IN ('pendente', 'em_cotacao') OR COALESCE(s.valor_estimado, 0) <= 0 THEN
    RETURN NULL;
  END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('alcada:' || s.id, 0));
  v_valor := round(s.valor_estimado, 2);
  v_tenant := COALESCE((SELECT t.id FROM public.tenants t WHERE t.id = s.tenant_id),
                       (SELECT t.id FROM public.tenants t WHERE t.organization_id = COALESCE(s.organization_id, s.tenant_id) ORDER BY t.created_at LIMIT 1));
  r := public.alcada_regra(v_valor, s.categoria_id, s.cost_center_id, v_tenant);

  SELECT w.id INTO v_fluxo FROM public.approval_workflows w
   WHERE w.solicitacao_id = s.id AND w.status IN ('pending', 'escalated') AND w.valor = v_valor AND w.rule_id = r.id
     AND EXISTS (SELECT 1 FROM public.approval_steps e WHERE e.workflow_id = w.id AND e.status = 'pending' AND e.papel IS NOT NULL)
   LIMIT 1;
  IF FOUND THEN
    RETURN v_fluxo;
  END IF;

  v_pediu := COALESCE(public.alcada_quem_pediu(s.id), '{}');
  IF r.id IS NOT NULL THEN
    FOR a IN
      SELECT NULLIF(COALESCE(x.v ->> 'user_id', x.v ->> 'id'), '')::uuid AS pessoa, NULLIF(x.v ->> 'papel', '') AS papel
        FROM jsonb_array_elements(CASE jsonb_typeof(r.aprovadores) WHEN 'array' THEN r.aprovadores
                                                                   WHEN 'string' THEN (r.aprovadores #>> '{}')::jsonb
                                                                   ELSE '[]'::jsonb END) WITH ORDINALITY x(v, n)
       ORDER BY COALESCE((x.v ->> 'ordem')::integer, x.n::integer), x.n
    LOOP
      -- Titular que ainda nao decide outra etapa; depois a pessoa interina da regra; por ultimo outro
      -- titular, outro administrador. Quem foi interina por ter pedido a compra nao decide a propria.
      -- O administrador so entra de socorro na faixa que ele mesmo governa: para papel que existe
      -- (coordinator, diretor...), poe-lo na etapa seria dar a ele um poder que o papel nao tem.
      -- Quem pediu nao abre a propria etapa: a busca do titular descarta os autores do pedido. A segunda busca,
      -- sem esse descarte, e o socorro da faixa que so tem o papel (papel que ja decide a etapa acima) e nao pode
      -- ficar sem ninguem. Quando quem pediu e o unico titular do papel, a etapa ainda abre: o pedido sem
      -- aprovador travava a compra em silencio.
      SELECT t INTO v_titular FROM public.alcada_titulares(a.papel, v_tenant) t
       WHERE t <> ALL (v_pediu) AND t <> ALL (v_pessoas)
       LIMIT 1;
      v_quem := COALESCE(v_titular,
                         -- A interina decide a etapa mesmo que tenha pedido a compra: se ela saisse, a compra
                         -- ficaria sem aprovador (era o que acontecia quando o coordenador pedia a propria compra).
                         CASE WHEN a.pessoa IS NOT NULL AND a.pessoa <> ALL (v_pessoas) THEN a.pessoa END,
                         -- Quem escreveu o pedido so entra nesta ultima busca, depois de esgotadas as outras: e
                         -- melhor a etapa ficar com quem pediu (e a decisao fica registrada com o nome dele) do que
                         -- a compra parar sem ninguem para aprovar.
                         (SELECT t FROM public.alcada_titulares(a.papel, v_tenant) t WHERE t <> ALL (v_pessoas) LIMIT 1),
                         CASE WHEN NOT EXISTS (SELECT 1 FROM pg_enum en WHERE en.enumtypid = 'public.app_role'::regtype AND en.enumlabel::text = a.papel)
                              THEN (SELECT t FROM public.alcada_titulares('admin', v_tenant) t WHERE t <> ALL (v_pessoas) LIMIT 1) END);
      CONTINUE WHEN v_quem IS NULL;
      -- Uma pessoa nao decide duas vezes: fica so a etapa mais alta.
      v_pos := array_position(v_pessoas, v_quem);
      IF v_pos IS NOT NULL THEN
        v_pessoas := v_pessoas[:v_pos - 1] || v_pessoas[v_pos + 1:];
        v_papeis := v_papeis[:v_pos - 1] || v_papeis[v_pos + 1:];
      END IF;
      v_pessoas := v_pessoas || v_quem;
      v_papeis := v_papeis || a.papel;
    END LOOP;
  END IF;
  -- Gestor do centro de custo, quando ha, continua decidindo antes.
  SELECT c.manager_id INTO v_gestor FROM public.cost_centers c WHERE c.id = s.cost_center_id;
  IF v_gestor IS NOT NULL AND v_gestor <> ALL (v_pediu) AND v_gestor <> ALL (v_pessoas) THEN
    v_pessoas := v_gestor || v_pessoas;
    v_papeis := NULL::text || v_papeis;
  END IF;

  v_sessao := public.alcada_como_sistema();
  PERFORM public.alcada_cancelar(s.id, 'o valor ou a regra mudou');

  v_prazo := public.tarefas_prazo_horas_uteis(now(), COALESCE(NULLIF(r.tempo_limite_horas, 0), 24));
  -- Sem ninguem para decidir, o fluxo nasce parado no historico: pendente sem etapa trava a compra em silencio.
  INSERT INTO public.approval_workflows (solicitacao_id, rule_id, status, etapa_atual, total_etapas, valor, categoria_id, prazo_limite,
                                         organization_id, tenant_id, motivo_sem_alcada)
  VALUES (s.id, r.id, CASE WHEN cardinality(v_pessoas) = 0 THEN 'cancelled' ELSE 'pending' END, 1, cardinality(v_pessoas), v_valor,
          s.categoria_id, v_prazo, s.organization_id, v_tenant,
          CASE WHEN cardinality(v_pessoas) = 0 THEN 'Nenhuma regra de aprovação ou aprovador disponível' END)
  RETURNING id INTO v_fluxo;

  FOR v_pos IN 1 .. cardinality(v_pessoas) LOOP
    SELECT d.approver_id, d.delegation_id INTO v_efetivo
      FROM public.get_effective_approver(v_pessoas[v_pos], s.categoria_id, v_valor) d
     WHERE d.approver_id <> v_pessoas[v_pos] AND d.approver_id <> ALL (v_pediu) AND d.approver_id <> ALL (v_pessoas);
    INSERT INTO public.approval_steps (workflow_id, etapa, papel, aprovador_id, aprovador_efetivo_id, delegacao_id, status, prazo_limite,
                                       organization_id, tenant_id)
    VALUES (v_fluxo, v_pos, v_papeis[v_pos], v_pessoas[v_pos], v_efetivo.approver_id, v_efetivo.delegation_id, 'pending',
            CASE WHEN v_pos = 1 THEN v_prazo END, s.organization_id, v_tenant)
    RETURNING id INTO v_etapa;
    IF v_pos = 1 THEN
      PERFORM public.alcada_avisar_etapa(v_etapa, 'Compra espera a sua aprovação');
    END IF;
  END LOOP;

  INSERT INTO public.approval_history (workflow_id, solicitacao_id, acao, usuario_nome, tenant_id, detalhes)
  VALUES (v_fluxo, s.id, CASE WHEN cardinality(v_pessoas) = 0 THEN 'escalated' ELSE 'created' END, 'Sistema', v_tenant,
          jsonb_build_object('rule_id', r.id, 'rule_nome', r.nome, 'valor', v_valor, 'papeis', to_jsonb(v_papeis)));
  IF cardinality(v_pessoas) = 0 THEN
    PERFORM public.alcada_avisar_gestao(s.id, v_tenant, 'Compra sem quem aprove',
      'não há regra de alçada nem aprovador para este valor. Cadastre a regra e reprocesse em Aprovações.');
  END IF;

  PERFORM public.alcada_como_antes(v_sessao);
  RETURN v_fluxo;
END;
$$;

-- Fluxo aberto que perdeu o sentido: fica no historico como cancelado, com as etapas puladas.
CREATE OR REPLACE FUNCTION public.alcada_cancelar(p_solicitacao uuid, p_motivo text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $$
DECLARE
  w record;
BEGIN
  FOR w IN SELECT x.id, x.tenant_id, x.valor FROM public.approval_workflows x
            WHERE x.solicitacao_id = p_solicitacao AND x.status IN ('pending', 'escalated') ORDER BY x.id LOOP
    UPDATE public.approval_steps SET status = 'skipped', comentario = 'Fluxo cancelado: ' || p_motivo
     WHERE workflow_id = w.id AND status = 'pending';
    UPDATE public.approval_workflows SET status = 'cancelled', updated_at = now() WHERE id = w.id;
    INSERT INTO public.approval_history (workflow_id, solicitacao_id, acao, usuario_nome, tenant_id, detalhes)
    VALUES (w.id, p_solicitacao, 'cancelled', 'Sistema', w.tenant_id, jsonb_build_object('motivo', p_motivo, 'valor', w.valor));
  END LOOP;
END;
$$;

-- 6. O fluxo acompanha a solicitacao ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.alcada_acompanha_solicitacao()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $$
DECLARE
  v_sessao text[];
  v_piso   numeric;
BEGIN
  IF NEW.status IN ('pendente', 'em_cotacao') AND COALESCE(NEW.valor_estimado, 0) > 0 THEN
    IF TG_OP = 'INSERT' OR OLD.status = 'rejeitada'
       OR (NEW.valor_estimado, NEW.categoria_id, NEW.cost_center_id) IS DISTINCT FROM (OLD.valor_estimado, OLD.categoria_id, OLD.cost_center_id) THEN
      v_piso := public.alcada_piso(NEW.cost_center_id, NEW.tenant_id);
      -- Baixou para menos do piso antes da aprovacao: passa sozinha, como a que ja nasce assim.
      IF v_piso IS NOT NULL AND round(NEW.valor_estimado, 2) < v_piso THEN
        v_sessao := public.alcada_como_sistema();
        UPDATE public.solicitacoes SET status = 'aprovada', updated_at = now() WHERE id = NEW.id;
        PERFORM public.alcada_como_antes(v_sessao);
      ELSE
        PERFORM public.alcada_abrir(NEW.id);
      END IF;
    END IF;
  ELSIF TG_OP = 'UPDATE' AND (NEW.status IN ('aprovada', 'cancelada') AND OLD.status IS DISTINCT FROM NEW.status
                              OR NEW.status IN ('pendente', 'em_cotacao') AND OLD.valor_estimado > 0) THEN
    IF EXISTS (SELECT 1 FROM public.approval_workflows w JOIN public.approval_steps e ON e.workflow_id = w.id
                WHERE w.solicitacao_id = NEW.id AND w.status IN ('pending', 'escalated') AND e.papel IS NOT NULL) THEN
      v_sessao := public.alcada_como_sistema();
      PERFORM public.alcada_cancelar(NEW.id, CASE NEW.status WHEN 'aprovada' THEN 'a compra foi aprovada' WHEN 'cancelada' THEN 'a compra foi cancelada'
                                                             ELSE 'a compra ficou sem valor' END);
      PERFORM public.alcada_como_antes(v_sessao);
    END IF;
  END IF;
  RETURN NULL;
-- A demanda de compra nao se perde porque a aprovacao nao abriu: a gestao e avisada, e sem alcada ela nao e aprovada.
EXCEPTION WHEN deadlock_detected OR serialization_failure OR lock_not_available OR query_canceled THEN
  RAISE;
WHEN OTHERS THEN
  RAISE WARNING 'alcada: fluxo da solicitacao % nao acompanhou: %', NEW.numero, SQLERRM;
  PERFORM public.alcada_avisar_gestao(NEW.id, NEW.tenant_id, 'Aprovação não abriu', 'erro ao abrir a aprovação (' || SQLERRM || '). Reprocesse em Aprovações.');
  RETURN NULL;
END;
$$;
DROP TRIGGER IF EXISTS trg_alcada_acompanha_solicitacao ON public.solicitacoes;
CREATE TRIGGER trg_alcada_acompanha_solicitacao
  AFTER INSERT OR UPDATE OF status, valor_estimado, categoria_id, cost_center_id ON public.solicitacoes
  FOR EACH ROW EXECUTE FUNCTION public.alcada_acompanha_solicitacao();

-- 7. "Aprovada" so com a alcada ------------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.alcada_exige_aprovacao()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $$
DECLARE
  v_piso  numeric;
  v_cotado numeric;
BEGIN
  IF NEW.status NOT IN ('aprovada', 'em_andamento', 'concluida')
     OR (TG_OP = 'UPDATE' AND OLD.status IN ('aprovada', 'em_andamento', 'concluida'))
     -- auth.uid() em vez de auth.role(): EXECUTE de funcao interna e conferido com quem chamou (a API),
     -- entao o gatilho roda como postgres e o papel da sessao nao diz quem esta pedindo.
     OR auth.uid() IS NULL THEN
    RETURN NEW;
  END IF;
  v_piso := public.alcada_piso(NEW.cost_center_id, NEW.tenant_id);
  IF v_piso IS NULL OR round(NEW.valor_estimado, 2) BETWEEN 0.01 AND v_piso - 0.01 THEN
    RETURN NEW;
  END IF;
  IF EXISTS (SELECT 1 FROM public.approval_workflows w WHERE w.solicitacao_id = NEW.id AND w.status = 'approved'
                                                         AND w.valor > 0 AND w.valor >= round(NEW.valor_estimado, 2)) THEN
    RETURN NEW;
  END IF;
  -- Escolher a cotacao tentava aprovar junto. Agora ela so informa o valor que faltava, e a alcada decide.
  IF TG_OP = 'UPDATE' AND pg_trigger_depth() > 1 THEN
    NEW.status := OLD.status;
    IF COALESCE(NEW.valor_estimado, 0) <= 0 THEN
      SELECT c.valor_total INTO v_cotado FROM public.cotacoes c
       WHERE c.solicitacao_id = NEW.id AND (c.selecionada OR c.status = 'aprovada') AND c.valor_total > 0
       ORDER BY c.selecionada DESC NULLS LAST, c.updated_at DESC LIMIT 1;
      NEW.valor_estimado := COALESCE(v_cotado, NEW.valor_estimado);
    END IF;
    RETURN NEW;
  END IF;
  IF COALESCE(NEW.valor_estimado, 0) <= 0 THEN
    RAISE EXCEPTION 'alcada: informe o valor estimado antes de aprovar a compra' USING ERRCODE = '42501';
  END IF;
  -- O fluxo de aprovacao aprovando a solicitacao e o caminho legitimo: as etapas ja passaram pelo papel e pelo valor.
  IF TG_OP = 'UPDATE' AND NEW.status = 'aprovada' AND OLD.status IN ('pendente', 'em_cotacao')
     AND EXISTS (SELECT 1 FROM public.approval_workflows w WHERE w.solicitacao_id = NEW.id AND w.status = 'approved') THEN
    RETURN NEW;
  END IF;
  RAISE EXCEPTION 'alcada: compra de R$ % só é aprovada em Aprovações, por quem tem a alçada desse valor',
    translate(to_char(NEW.valor_estimado, 'FM999G999G999G990D00'), ',.', '.,') USING ERRCODE = '42501';
END;
$$;
DROP TRIGGER IF EXISTS c0_alcada_exige_aprovacao ON public.solicitacoes;
DROP TRIGGER IF EXISTS zz_alcada_exige_aprovacao ON public.solicitacoes;
-- "zz": depois de trg_auto_approve_low_value e de b0_recalcular_ao_informar_valor, que decidem o piso.
CREATE TRIGGER zz_alcada_exige_aprovacao
  BEFORE INSERT OR UPDATE OF status, valor_estimado ON public.solicitacoes
  FOR EACH ROW EXECUTE FUNCTION public.alcada_exige_aprovacao();

-- 8. Etapas e fluxos: quem decide e o papel ------------------------------------------------------------------------
-- INVOKER: current_user diz se veio da API ou de uma funcao do banco.
CREATE OR REPLACE FUNCTION public.alcada_guarda_etapa()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path TO 'public', 'pg_temp'
AS $$
DECLARE
  w public.approval_workflows%ROWTYPE;
  v_decide boolean;
BEGIN
  IF current_user NOT IN ('authenticated', 'anon') THEN
    RETURN COALESCE(NEW, OLD);
  END IF;
  IF TG_OP = 'INSERT' THEN
    RAISE EXCEPTION 'alcada: a aprovação é aberta pelo sistema. Atualize a página.' USING ERRCODE = '42501';
  END IF;
  IF OLD.papel IS NULL THEN
    RETURN COALESCE(NEW, OLD);
  END IF;
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'alcada: etapa de aprovação não se apaga' USING ERRCODE = '42501';
  END IF;
  SELECT * INTO w FROM public.approval_workflows x WHERE x.id = OLD.workflow_id;
  IF NEW.papel IS DISTINCT FROM OLD.papel OR NEW.prazo_limite IS DISTINCT FROM OLD.prazo_limite THEN
    RAISE EXCEPTION 'alcada: papel e prazo da etapa são do sistema' USING ERRCODE = '42501';
  END IF;
  v_decide := auth.uid() IN (OLD.aprovador_id, OLD.aprovador_efetivo_id) IS TRUE OR public.alcada_sou_titular(OLD.papel, OLD.tenant_id);
  IF NEW.status IS DISTINCT FROM OLD.status THEN
    IF NEW.status = 'skipped' AND w.status IN ('rejected', 'cancelled') THEN
      RETURN NEW;
    END IF;
    IF NOT v_decide OR auth.uid() = ANY (public.alcada_quem_pediu(w.solicitacao_id)) THEN
      RAISE EXCEPTION 'alcada: esta aprovação é do %', public.alcada_rotulo(OLD.papel) USING ERRCODE = '42501';
    END IF;
    IF w.status <> 'pending' OR w.etapa_atual <> OLD.etapa THEN
      RAISE EXCEPTION 'alcada: ainda não é a vez desta etapa' USING ERRCODE = '42501';
    END IF;
    -- Quem ja encerrou o fluxo (o fluxo anterior ficou cancelado) so pode deixar a etapa exatamente como estava.
    IF w.status <> 'pending' AND (NEW.etapa, NEW.aprovador_id, NEW.aprovador_efetivo_id, NEW.delegacao_id, NEW.decidido_em, NEW.comentario)
         IS DISTINCT FROM (OLD.etapa, OLD.aprovador_id, OLD.aprovador_efetivo_id, OLD.delegacao_id, OLD.decidido_em, OLD.comentario) THEN
      RAISE EXCEPTION 'alcada: o andamento da aprovação é do sistema' USING ERRCODE = '42501';
    END IF;
  ELSIF (NEW.aprovador_efetivo_id, NEW.delegacao_id) IS DISTINCT FROM (OLD.aprovador_efetivo_id, OLD.delegacao_id) AND NOT v_decide THEN
    RAISE EXCEPTION 'alcada: só quem decide a etapa pode passá-la a outra pessoa' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS c_alcada_guarda_etapa ON public.approval_steps;
CREATE TRIGGER c_alcada_guarda_etapa
  BEFORE INSERT OR UPDATE OR DELETE ON public.approval_steps
  FOR EACH ROW EXECUTE FUNCTION public.alcada_guarda_etapa();

-- A guarda tem de ser a PRIMEIRA do BEFORE: o trg_approval_steps_decisao (20261128150000) recusa
-- 'skipped' quando o dono do banco recusa primeiro (ex.: etapa de fluxo ja cancelado).
DROP TRIGGER IF EXISTS trg_approval_steps_decisao ON public.approval_steps;
CREATE TRIGGER trg_approval_steps_decisao
  BEFORE UPDATE ON public.approval_steps
  FOR EACH ROW EXECUTE FUNCTION public.validar_decisao_approval_step();

CREATE OR REPLACE FUNCTION public.alcada_guarda_fluxo()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path TO 'public', 'pg_temp'
AS $$
BEGIN
  IF current_user NOT IN ('authenticated', 'anon') THEN
    RETURN COALESCE(NEW, OLD);
  END IF;
  IF TG_OP = 'INSERT' THEN
    RAISE EXCEPTION 'alcada: a aprovação é aberta pelo sistema. Atualize a página.' USING ERRCODE = '42501';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.approval_steps e WHERE e.workflow_id = OLD.id AND e.papel IS NOT NULL) THEN
    RETURN COALESCE(NEW, OLD);
  END IF;
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'alcada: fluxo de aprovação não se apaga' USING ERRCODE = '42501';
  END IF;
  IF (to_jsonb(NEW) - ARRAY['status', 'updated_at']) IS DISTINCT FROM (to_jsonb(OLD) - ARRAY['status', 'updated_at'])
     OR (NEW.status IS DISTINCT FROM OLD.status AND NEW.status <> 'cancelled') THEN
    RAISE EXCEPTION 'alcada: o andamento da aprovação é do sistema' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS c_alcada_guarda_fluxo ON public.approval_workflows;
CREATE TRIGGER c_alcada_guarda_fluxo
  BEFORE INSERT OR UPDATE OR DELETE ON public.approval_workflows
  FOR EACH ROW EXECUTE FUNCTION public.alcada_guarda_fluxo();

-- Titular do papel que nao e a pessoa escrita na etapa tambem decide.
DROP POLICY IF EXISTS approval_steps_titular_do_papel_decide ON public.approval_steps;
CREATE POLICY approval_steps_titular_do_papel_decide ON public.approval_steps
  FOR UPDATE TO authenticated
  USING (status = 'pending' AND papel IS NOT NULL AND public.alcada_sou_titular(papel, tenant_id))
  WITH CHECK (status IN ('approved', 'rejected') AND papel IS NOT NULL AND public.alcada_sou_titular(papel, tenant_id));

-- A fila de quem esta logado: as etapas da vez que sao dele por nome, por delegacao ou pelo papel. INVOKER: a RLS vale.
CREATE OR REPLACE FUNCTION public.alcada_minhas_etapas()
RETURNS SETOF public.approval_steps
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path TO 'public', 'pg_temp'
AS $$
  SELECT e.*
    FROM public.approval_steps e
    JOIN public.approval_workflows w ON w.id = e.workflow_id
   WHERE e.status = 'pending'
     AND (auth.uid() IN (e.aprovador_id, e.aprovador_efetivo_id)
          OR (e.papel IS NOT NULL AND public.alcada_sou_titular(e.papel, e.tenant_id)))
     AND (e.papel IS NULL OR (w.status = 'pending' AND w.etapa_atual = e.etapa AND auth.uid() <> ALL (public.alcada_quem_pediu(w.solicitacao_id))));
$$;

-- 9. Depois da decisao --------------------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.alcada_apos_decisao()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $$
DECLARE
  w       public.approval_workflows%ROWTYPE;
  v_prox  record;
  v_prazo timestamptz;
BEGIN
  SELECT * INTO w FROM public.approval_workflows x WHERE x.id = NEW.workflow_id FOR UPDATE;
  IF w.status IS DISTINCT FROM 'pending'
     OR NOT EXISTS (SELECT 1 FROM public.approval_steps e WHERE e.workflow_id = w.id AND e.papel IS NOT NULL) THEN
    RETURN NULL;
  END IF;
  IF NEW.status = 'rejected' THEN
    UPDATE public.approval_workflows SET status = 'rejected', updated_at = now() WHERE id = w.id;
    UPDATE public.approval_steps SET status = 'skipped', comentario = 'Compra recusada em etapa anterior' WHERE workflow_id = w.id AND status = 'pending';
    UPDATE public.solicitacoes SET status = 'rejeitada', updated_at = now() WHERE id = w.solicitacao_id AND status IN ('pendente', 'em_cotacao');
    RETURN NULL;
  END IF;
  SELECT e.id, e.etapa INTO v_prox FROM public.approval_steps e WHERE e.workflow_id = w.id AND e.status = 'pending' ORDER BY e.etapa LIMIT 1;
  IF NOT FOUND THEN
    UPDATE public.approval_workflows SET status = 'approved', updated_at = now() WHERE id = w.id;
    RETURN NULL;
  END IF;
  v_prazo := public.tarefas_prazo_horas_uteis(now(), COALESCE((SELECT NULLIF(r.tempo_limite_horas, 0) FROM public.approval_rules r WHERE r.id = w.rule_id), 24));
  UPDATE public.approval_steps SET prazo_limite = v_prazo WHERE id = v_prox.id;
  UPDATE public.approval_workflows SET etapa_atual = v_prox.etapa, prazo_limite = v_prazo, updated_at = now() WHERE id = w.id;
  PERFORM public.alcada_avisar_etapa(v_prox.id, 'Compra espera a sua aprovação');
  RETURN NULL;
END;
$$;
DROP TRIGGER IF EXISTS trg_alcada_apos_decisao ON public.approval_steps;
CREATE TRIGGER trg_alcada_apos_decisao
  AFTER UPDATE OF status ON public.approval_steps
  FOR EACH ROW WHEN (NEW.status IN ('approved', 'rejected') AND OLD.status = 'pending')
  EXECUTE FUNCTION public.alcada_apos_decisao();

-- 10. Subida por prazo --------------------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.alcada_subir_vencidas()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $$
DECLARE
  c          record;
  e          public.approval_steps%ROWTYPE;
  w          public.approval_workflows%ROWTYPE;
  r          public.approval_rules%ROWTYPE;
  v_pediu    uuid[];
  v_acima    uuid[];
  v_prox     uuid;
  v_etapa    integer;
  v_prazo    timestamptz;
  v_subiram  integer := 0;
  v_parados  integer := 0;
  v_falhas   integer := 0;
BEGIN
  FOR c IN
    SELECT s.id FROM public.approval_steps s
      JOIN public.approval_workflows f ON f.id = s.workflow_id
      LEFT JOIN public.approval_rules g ON g.id = f.rule_id
     WHERE s.status = 'pending' AND s.papel IS NOT NULL AND s.prazo_limite <= now() AND f.status = 'pending'
       -- A faixa sem papel de subida tambem e candidata: e ela que avisa a gestao que o prazo venceu e ninguem
       -- pode decidir. Sem a linha acima (sem regra alguma), entra antes e diz que a compra ficou sem aprovador.
       AND (g.id IS NOT NULL OR f.rule_id IS NULL) AND COALESCE(g.ativo, true)
     ORDER BY s.prazo_limite LIMIT 200
  LOOP
    BEGIN
      -- Mesma ordem de trava da decisao: etapa, depois fluxo. Quem esta decidindo agora ganha.
      SELECT * INTO e FROM public.approval_steps x WHERE x.id = c.id AND x.status = 'pending' FOR UPDATE SKIP LOCKED;
      CONTINUE WHEN NOT FOUND;
      SELECT * INTO w FROM public.approval_workflows x WHERE x.id = e.workflow_id FOR UPDATE;
      CONTINUE WHEN w.status <> 'pending' OR w.etapa_atual <> e.etapa OR w.escalado_em IS NOT NULL;
      SELECT * INTO r FROM public.approval_rules x WHERE x.id = w.rule_id;
      v_pediu := COALESCE(public.alcada_quem_pediu(w.solicitacao_id), '{}');
      SELECT array_agg(t) INTO v_acima FROM public.alcada_titulares(r.escalacao_papel, w.tenant_id) t WHERE t <> ALL (v_pediu);
      IF v_acima IS NULL AND r.escalacao_para <> ALL (v_pediu) THEN
        v_acima := ARRAY[r.escalacao_para];
      END IF;

      -- Ninguem acima de quem ja podia decidir: avisa a gestao, uma vez so, e o lembrete da rotina antiga continua.
      IF v_acima IS NULL OR v_acima <@ array_remove(ARRAY[e.aprovador_id, e.aprovador_efetivo_id], NULL) THEN
        IF NOT EXISTS (SELECT 1 FROM public.approval_history h WHERE h.workflow_id = w.id AND h.acao = 'reminder_sent' AND h.detalhes ? 'sem_para_quem') THEN
          INSERT INTO public.approval_history (workflow_id, solicitacao_id, step_id, acao, usuario_nome, tenant_id, detalhes)
          VALUES (w.id, w.solicitacao_id, e.id, 'reminder_sent', 'Sistema', w.tenant_id,
                  jsonb_build_object('motivo', 'Ninguém com acesso como ' || public.alcada_rotulo(r.escalacao_papel), 'sem_para_quem', true, 'prazo_original', e.prazo_limite));
          PERFORM public.alcada_avisar_gestao(w.solicitacao_id, w.tenant_id, 'Aprovação vencida, sem para quem subir',
            'o prazo venceu e ninguém tem acesso como ' || public.alcada_rotulo(r.escalacao_papel) || '. Dê o papel a quem deve decidir.');
          v_parados := v_parados + 1;
        END IF;
        CONTINUE;
      END IF;

      v_prazo := public.tarefas_prazo_horas_uteis(now(), COALESCE(NULLIF(r.tempo_limite_horas, 0), 24));
      IF e.papel = r.escalacao_papel THEN
        v_prox := e.id;
        v_etapa := e.etapa;
      ELSE
        UPDATE public.approval_steps SET status = 'skipped', comentario = 'Prazo vencido sem resposta: subiu para ' || public.alcada_rotulo(r.escalacao_papel)
         WHERE id = e.id;
        SELECT x.id, x.etapa INTO v_prox, v_etapa FROM public.approval_steps x
         WHERE x.workflow_id = w.id AND x.status = 'pending' AND x.papel = r.escalacao_papel ORDER BY x.etapa LIMIT 1;
        IF v_prox IS NULL THEN
          SELECT max(x.etapa) + 1 INTO v_etapa FROM public.approval_steps x WHERE x.workflow_id = w.id;
          INSERT INTO public.approval_steps (workflow_id, etapa, papel, aprovador_id, status, organization_id, tenant_id)
          VALUES (w.id, v_etapa, r.escalacao_papel, v_acima[1], 'pending', w.organization_id, w.tenant_id)
          RETURNING id INTO v_prox;
        END IF;
      END IF;
      UPDATE public.approval_steps SET prazo_limite = v_prazo, lembrete_enviado = false WHERE id = v_prox;
      UPDATE public.approval_workflows
         SET etapa_atual = v_etapa, total_etapas = greatest(total_etapas, v_etapa), prazo_limite = v_prazo, escalado_em = now(), escalado_para = v_acima[1], updated_at = now()
       WHERE id = w.id;
      INSERT INTO public.approval_history (workflow_id, solicitacao_id, step_id, acao, usuario_nome, tenant_id, detalhes)
      VALUES (w.id, w.solicitacao_id, v_prox, 'escalated', 'Sistema', w.tenant_id,
              jsonb_build_object('motivo', 'Prazo vencido sem resposta', 'prazo_original', e.prazo_limite, 'de', e.papel, 'para', r.escalacao_papel,
                                 'avisados', to_jsonb(v_acima), 'aprovador_original', e.aprovador_id));
      PERFORM public.alcada_avisar_etapa(v_prox, 'Compra subiu para você: prazo vencido');
      v_subiram := v_subiram + 1;
    EXCEPTION WHEN OTHERS THEN
      v_falhas := v_falhas + 1;
      RAISE WARNING 'alcada: etapa % nao subiu: %', c.id, SQLERRM;
    END;
  END LOOP;
  RETURN jsonb_build_object('subiram', v_subiram, 'sem_para_quem', v_parados, 'falhas', v_falhas);
END;
$$;

DO $cron$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_cron') THEN
    PERFORM cron.schedule('alcada-subir-vencidas', '*/5 * * * *', 'select public.alcada_subir_vencidas()');
  END IF;
END
$cron$;

-- 11. Reprocessar, pela tela ---------------------------------------------------------------------------------------
-- Abre o fluxo de quem ficou sem alcada (regra ou aprovador que faltava). Sem argumento, todas as da empresa.
CREATE OR REPLACE FUNCTION public.alcada_reprocessar(p_solicitacao uuid DEFAULT NULL)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $$
DECLARE
  s       record;
  v_n     integer := 0;
  v_fluxo uuid;
BEGIN
  IF auth.uid() IS NULL OR NOT EXISTS (SELECT 1 FROM public.user_roles r WHERE r.user_id = auth.uid() AND r.role::text IN ('admin', 'coordinator', 'diretor')) THEN
    RAISE EXCEPTION 'alcada: só a gestão de Compras reprocessa aprovações' USING ERRCODE = '42501';
  END IF;
  FOR s IN
    SELECT x.id FROM public.solicitacoes x
     WHERE x.status IN ('pendente', 'em_cotacao') AND x.valor_estimado > 0 AND public.tenant_in_my_group(x.tenant_id)
       AND (p_solicitacao IS NULL OR x.id = p_solicitacao)
       AND NOT EXISTS (SELECT 1 FROM public.approval_workflows w JOIN public.approval_steps e ON e.workflow_id = w.id
                        WHERE w.solicitacao_id = x.id AND w.status IN ('pending', 'escalated') AND e.status = 'pending' AND e.papel IS NOT NULL)
     ORDER BY x.created_at LIMIT 500
  LOOP
    v_fluxo := public.alcada_abrir(s.id);
    IF EXISTS (SELECT 1 FROM public.approval_steps e WHERE e.workflow_id = v_fluxo) THEN
      v_n := v_n + 1;
    END IF;
  END LOOP;
  RETURN v_n;
END;
$$;

-- 12. A triagem so informa o valor; quem abre o fluxo e o gatilho da parte 6 ---------------------------------------
-- Corpo da producao em 29/12/2026, sem o trecho que abria um fluxo de uma etapa so, fora das faixas.
CREATE OR REPLACE FUNCTION public.recalcular_solicitacao_ao_informar_valor()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_piso numeric;
  v_centro numeric;
  v_tenant uuid;
BEGIN
  -- So' o caso da triagem: valor que antes nao existia e agora existe, na linha
  -- ainda pendente. Qualquer outro UPDATE segue o fluxo normal do app.
  IF NEW.valor_estimado IS NULL
     OR OLD.valor_estimado IS NOT NULL
     OR NEW.status IS DISTINCT FROM 'pendente'
     OR (OLD.triagem_motivo IS NOT NULL AND NEW.triagem_motivo IS NOT NULL) THEN
    RETURN NEW;
  END IF;

  v_tenant := COALESCE(
    (SELECT t.id FROM public.tenants t WHERE t.id = NEW.tenant_id),
    (SELECT t.id FROM public.tenants t
      WHERE t.organization_id = COALESCE(NEW.organization_id, NEW.tenant_id)
      ORDER BY t.created_at LIMIT 1)
  );

  -- Piso: o MENOR limite configurado vence (mesma leitura do trigger de INSERT).
  SELECT min(r.valor_min) INTO v_piso
    FROM public.approval_rules r
   WHERE r.ativo
     AND ((v_tenant IS NOT NULL AND r.tenant_id = v_tenant)
       OR (NEW.organization_id IS NOT NULL AND r.organization_id = NEW.organization_id));

  IF NEW.cost_center_id IS NOT NULL THEN
    SELECT cc.approval_threshold INTO v_centro
      FROM public.cost_centers cc
     WHERE cc.id = NEW.cost_center_id;
    IF v_centro IS NOT NULL AND v_centro > 0 THEN
      v_piso := least(COALESCE(v_piso, v_centro), v_centro);
    END IF;
  END IF;

  IF v_piso IS NOT NULL AND NEW.valor_estimado < v_piso THEN
    NEW.status := 'aprovada';
  ELSE
    NEW.status := 'em_cotacao';
  END IF;

  NEW.triagem_em := NULL;

  INSERT INTO public.notifications (user_id, title, message, type, priority, tenant_id, action_url, action_label)
  SELECT ut.user_id,
         CASE WHEN NEW.status = 'aprovada'
              THEN 'Pedido da triagem liberado (auto-aprovado)'
              ELSE 'Pedido da triagem liberado para cotacao' END,
         'A solicitacao ' || NEW.numero || ' recebeu o valor estimado de R$ ' ||
         replace(to_char(NEW.valor_estimado, 'FM999G999G999D00'), '.', ',') ||
         CASE WHEN NEW.status = 'aprovada'
              THEN ' e foi aprovada automaticamente, abaixo da alcada.'
              ELSE ' e seguiu para cotacao com o fluxo de aprovacao aberto.' END,
         'approval',
         'normal',
         ut.tenant_id,
         '/aprovacoes',
         'Ver aprovacoes'
    FROM public.user_tenants ut
   WHERE ut.tenant_id = v_tenant
     AND ut.role IN ('buyer', 'admin');

  RETURN NEW;
END;
$function$;

-- Aprovacao que ja existia aprovada fazia a cotacao escolhida aprovar a compra por fora da alcada: a condicao so
-- enxergava fluxo REPROVADO, nao fluxo ABERTO. Com a alcada, fluxo aberto e justamente o que falta decidir.
-- Sem fluxo nenhum (compra antiga), nada muda.
CREATE OR REPLACE FUNCTION public.auto_transition_solicitacao_on_cotacao_approval()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF NEW.status = 'aprovada' AND OLD.status IS DISTINCT FROM 'aprovada' AND NEW.solicitacao_id IS NOT NULL THEN
    UPDATE public.solicitacoes s
    SET status = 'aprovada', updated_at = now()
    WHERE s.id = NEW.solicitacao_id
      AND s.status IN ('pendente', 'em_cotacao')
      AND NOT EXISTS (
        SELECT 1
        FROM public.approval_workflows w
        WHERE w.solicitacao_id = s.id
          AND w.status NOT IN ('approved', 'cancelled')
      );
  END IF;
  RETURN NEW;
END;
$function$;

-- A MESMA fresta no outro gatilho da cotacao (trg_cotacao_approved_transition, migration 20261126115421): so
-- enxergava fluxo REPROVADO. Sem esta correcao, escolher a cotacao ainda aprovava a compra com a alcada aberta.
CREATE OR REPLACE FUNCTION public.trg_cotacao_approved_transition()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF NEW.selecionada = true AND (OLD.selecionada IS DISTINCT FROM NEW.selecionada) AND NEW.solicitacao_id IS NOT NULL THEN
    UPDATE public.solicitacoes s
    SET status = 'aprovada', updated_at = now()
    WHERE s.id = NEW.solicitacao_id
      AND s.status IN ('pendente', 'em_cotacao')
      AND NOT EXISTS (
        SELECT 1
        FROM public.approval_workflows w
        WHERE w.solicitacao_id = s.id
          AND w.status NOT IN ('approved', 'cancelled')
      );
  END IF;
  RETURN NEW;
END;
$function$;

-- 13. As tres faixas que ja estao na producao ganham o papel ------------------------------------------------------
-- A pessoa escrita em cada regra continua, como interina.
-- Ha faixa gravada com a lista de aprovadores como TEXTO (json dentro de json), que some para quem le
-- r.aprovadores -> 0. Sem desembrulhar, a faixa fica sem papel.
-- Ha faixa com mais de uma camada de texto, por isso o desembrulho repete ate virar lista.
DO $desembrulha$
DECLARE
  v_antes text;
BEGIN
  LOOP
    SELECT string_agg(r.id::text, ',' ORDER BY r.id) INTO v_antes
      FROM public.approval_rules r
     WHERE r.aprovadores IS NOT NULL AND jsonb_typeof(r.aprovadores) <> 'array';
    UPDATE public.approval_rules r
       SET aprovadores = CASE WHEN jsonb_typeof(r.aprovadores) = 'string' THEN (r.aprovadores #>> '{}')::jsonb
                              ELSE jsonb_build_array(r.aprovadores) END
     WHERE r.aprovadores IS NOT NULL AND jsonb_typeof(r.aprovadores) NOT IN ('array');
    EXIT WHEN v_antes IS NULL;
    IF (SELECT string_agg(r.id::text, ',' ORDER BY r.id) FROM public.approval_rules r
         WHERE r.aprovadores IS NOT NULL AND jsonb_typeof(r.aprovadores) <> 'array') IS NULL THEN
      EXIT;
    END IF;
  END LOOP;
EXCEPTION WHEN others THEN
  NULL;  -- formato que nao abre: a rede de seguranca abaixo poe o papel que a faixa exige.
END;
$desembrulha$;

UPDATE public.approval_rules r
   SET aprovadores = CASE
         WHEN r.valor_max = 10000 THEN jsonb_build_array(r.aprovadores -> 0 || '{"ordem": 1, "papel": "coordinator"}')
         WHEN r.valor_max = 50000 THEN jsonb_build_array(r.aprovadores -> 0 || '{"ordem": 1, "papel": "coordinator"}', r.aprovadores -> 0 || '{"ordem": 2, "papel": "diretor"}')
         ELSE jsonb_build_array(r.aprovadores -> 0 || '{"ordem": 1, "papel": "diretora_financeira"}') END,
       escalacao_papel = CASE WHEN r.valor_max <= 50000 THEN 'diretor' ELSE NULL END,
       tempo_limite_horas = CASE WHEN r.valor_max = 10000 THEN 4 WHEN r.valor_max = 50000 THEN 12 ELSE 24 END
 WHERE r.ativo AND r.categoria_id IS NULL AND r.cost_center_id IS NULL
   AND jsonb_typeof(r.aprovadores) = 'array' AND jsonb_array_length(r.aprovadores) = 1 AND NOT (r.aprovadores -> 0 ? 'papel')
   AND ((r.valor_min = 2500.01 AND r.valor_max = 10000) OR (r.valor_min = 10000.01 AND r.valor_max = 50000) OR (r.valor_min = 50000.01 AND r.valor_max > 50000.01));

-- Rede de seguranca: faixa ativa que ainda ficou sem papel ganha o papel que a faixa exige, em vez de travar a compra.
UPDATE public.approval_rules r
   SET aprovadores = CASE
         -- ? '{}' pega o objeto de chave vazia que vem de array vazio: jsonb_array_length nele estoura.
         WHEN r.aprovadores ? '{}' OR COALESCE(jsonb_array_length(r.aprovadores), 0) <= 1
           THEN jsonb_build_array(jsonb_set(COALESCE(r.aprovadores -> 0, '{}'::jsonb), '{papel}', to_jsonb(
                  CASE WHEN r.valor_min >= 50000.01 THEN 'diretora_financeira' ELSE 'coordinator' END::text)))
         ELSE jsonb_set(r.aprovadores, '{1}', COALESCE(jsonb_set(r.aprovadores -> 1, '{papel}', '"diretor"'), '{}'::jsonb)) END,
       escalacao_papel = CASE WHEN r.valor_max <= 50000 THEN COALESCE(r.escalacao_papel, 'diretor') END
 WHERE r.ativo AND r.categoria_id IS NULL AND r.cost_center_id IS NULL
   AND r.aprovadores IS NOT NULL AND jsonb_typeof(r.aprovadores) IN ('array', 'object')
   AND (jsonb_typeof(r.aprovadores) = 'object' OR NOT (r.aprovadores -> 0 ? 'papel'));

-- 14. Permissoes, inventario e prova -------------------------------------------------------------------------------
REVOKE ALL ON FUNCTION
  public.alcada_titulares(text, uuid), public.alcada_quem_pediu(uuid), public.alcada_regra(numeric, uuid, uuid, uuid), public.alcada_piso(uuid, uuid),
  public.alcada_avisar_etapa(uuid, text), public.alcada_avisar_gestao(uuid, uuid, text, text), public.alcada_como_sistema(), public.alcada_como_antes(text[]),
  public.alcada_abrir(uuid), public.alcada_cancelar(uuid, text), public.alcada_acompanha_solicitacao(), public.alcada_exige_aprovacao(),
  public.alcada_guarda_etapa(), public.alcada_guarda_fluxo(), public.alcada_apos_decisao(), public.alcada_subir_vencidas(),
  public.alcada_sou_titular(text, uuid), public.alcada_rotulo(text), public.alcada_reprocessar(uuid), public.alcada_minhas_etapas()
FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.alcada_sou_titular(text, uuid), public.alcada_rotulo(text), public.alcada_quem_pediu(uuid), public.alcada_reprocessar(uuid),
  public.alcada_minhas_etapas() TO authenticated;
-- validar_decisao_approval_step (20261128150000) passou a rodar DEPOIS da guarda nova: a etapa de decisao
-- continua sendo da API, e a funcao que confere isso tem de poder ser executada por ela.
GRANT EXECUTE ON FUNCTION public.validar_decisao_approval_step() TO authenticated;
GRANT EXECUTE ON FUNCTION public.aprovador_pode_decidir_etapa(uuid, integer, text, uuid, uuid, uuid) TO authenticated;

INSERT INTO public.security_definer_baseline (schema_name, function_name, function_signature, approved_by, justification)
SELECT 'public', p.proname, 'public.' || p.proname || '(' || pg_get_function_identity_arguments(p.oid) || ')', 'migration 20270111173000',
       'Alcada de compra por papel: le papeis e contas e grava o fluxo, que a API nao grava.'
  FROM pg_proc p
 WHERE p.pronamespace = 'public'::regnamespace AND p.prosecdef AND p.proname LIKE 'alcada\_%'
   AND NOT EXISTS (SELECT 1 FROM public.security_definer_baseline b
                    WHERE b.function_signature = 'public.' || p.proname || '(' || pg_get_function_identity_arguments(p.oid) || ')');

-- aprovador_pode_decidir_etapa (20261206130000) roda dentro da policy de approval_steps: sem EXECUTE para
-- authenticated a policy estoura e NINGUEM aprova.
CREATE TABLE IF NOT EXISTS public.security_definer_excecoes_api (function_signature text PRIMARY KEY, motivo text NOT NULL);
INSERT INTO public.security_definer_excecoes_api (function_signature, motivo)
VALUES ('public.aprovador_pode_decidir_etapa(uuid, integer, text, uuid, uuid, uuid)',
        'Usada na policy approval_steps_aprovador_decide_etapa: a API precisa executar para a policy valer.')
ON CONFLICT (function_signature) DO NOTHING;

DO $prova$
DECLARE
  v text;
BEGIN
  SELECT string_agg(g.nome, ', ') INTO v
    FROM (VALUES ('trg_alcada_acompanha_solicitacao', 'public.solicitacoes'), ('zz_alcada_exige_aprovacao', 'public.solicitacoes'),
                 ('c_alcada_guarda_etapa', 'public.approval_steps'), ('trg_alcada_apos_decisao', 'public.approval_steps'),
                 ('c_alcada_guarda_fluxo', 'public.approval_workflows')) g(nome, tabela)
   WHERE NOT EXISTS (SELECT 1 FROM pg_trigger t WHERE t.tgname = g.nome AND t.tgrelid = g.tabela::regclass AND t.tgenabled <> 'D');
  IF v IS NOT NULL THEN
    RAISE EXCEPTION 'alcada: gatilho ausente ou desligado: %', v;
  END IF;
  SELECT string_agg(p.proname, ', ') INTO v FROM pg_proc p
   WHERE p.pronamespace = 'public'::regnamespace AND p.proname LIKE 'alcada\_%'
     AND p.proname NOT IN ('alcada_sou_titular', 'alcada_rotulo', 'alcada_quem_pediu', 'alcada_reprocessar', 'alcada_minhas_etapas')
     AND (has_function_privilege('authenticated', p.oid, 'EXECUTE') OR has_function_privilege('anon', p.oid, 'EXECUTE'));
  IF v IS NOT NULL THEN
    RAISE EXCEPTION 'alcada: funcao interna exposta pela API: %', v;
  END IF;
  IF EXISTS (SELECT 1 FROM public.approval_rules r WHERE r.ativo AND r.valor_min IN (2500.01, 10000.01) AND r.valor_max IN (10000, 50000)
                AND r.categoria_id IS NULL AND r.cost_center_id IS NULL AND (r.escalacao_papel IS NULL OR NOT (r.aprovadores -> 0 ? 'papel'))) THEN
    RAISE EXCEPTION 'alcada: faixa sem papel ou sem para quem subir';
  END IF;
  IF NOT has_function_privilege('authenticated', 'public.aprovador_pode_decidir_etapa(uuid, integer, text, uuid, uuid, uuid)', 'EXECUTE') THEN
    RAISE EXCEPTION 'alcada: a API nao consegue decidir etapa (aprovador_pode_decidir_etapa sem EXECUTE)';
  END IF;
END
$prova$;
