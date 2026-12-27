-- Portal do fornecedor, PR4: resposta do fornecedor (proposta ou recusa).
--
-- CAUSA: a conta externa (papel `supplier`) le os proprios convites (migration 20270111140000),
-- mas nao tinha como responder, e nao havia onde guardar as respostas do questionario.
--
-- REGRAS (dono, 27/12/2026):
--   * envio unico: uma proposta por fornecedor e processo, sem edicao pelo portal. Reenviar o
--     MESMO conteudo (rede caiu depois de gravar) devolve a proposta gravada, sem duplicar;
--   * so em processo publicado ou em andamento, antes do prazo; leilao reverso fora da v1;
--   * um preco e um prazo para CADA lote do processo (validade opcional); processo sem lote e'
--     lote unico, com o valor total;
--   * o total e' calculado aqui, nunca recebido da tela; precisa ser maior que zero;
--   * questionario: obrigatorias respondidas e opcoes validas. Pergunta do tipo `file` nao e'
--     exigida nem aceita (o portal nao envia arquivo).
-- As mensagens de `RAISE EXCEPTION` sao mostradas ao fornecedor como estao (codigo P0001).
--
-- SECURITY DEFINER justificado: `supplier` nao tem privilegio nas tabelas `sourcing_*`.
-- EXECUTE so para `supplier`; `search_path` vazio; vinculo ativo do proprio `auth.uid()` com o
-- mesmo fornecedor e a mesma empresa do convite.

set local lock_timeout = '5s';

-- {"<question_id>": valor} das respostas ao questionario.
ALTER TABLE public.sourcing_responses
  ADD COLUMN IF NOT EXISTS respostas jsonb NOT NULL DEFAULT '{}'::jsonb;

-- ---------------------------------------------------------------------------
-- 1. Enviar a proposta
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.portal_enviar_proposta(
  p_invitation_id uuid,
  p_itens         jsonb,
  p_respostas     jsonb,
  p_observacoes   text,
  p_termos        boolean
)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path = ''
AS $function$
DECLARE
  v_convite   record;
  v_gravada   record;
  v_pergunta  record;
  v_lotes     int;
  v_itens     jsonb := '[]'::jsonb;
  v_total     numeric;
  v_entrada   jsonb := coalesce(nullif(p_respostas, 'null'::jsonb), '{}'::jsonb);
  v_respostas jsonb := '{}'::jsonb;
  v_valor     jsonb;
  v_valida    boolean;
  v_obs       text := nullif(btrim(p_observacoes), '');
  v_id        uuid;
  v_enviada   timestamptz;
BEGIN
  -- Trava o convite (dois envios ao mesmo tempo viram um so) e segura o processo aberto.
  SELECT i.id, i.event_id, i.fornecedor_id, i.tenant_id, i.status,
         e.status AS evento_status, e.closes_at
    INTO v_convite
    FROM public.sourcing_invitations i
    JOIN public.sourcing_events e ON e.id = i.event_id AND e.tenant_id = i.tenant_id
   WHERE i.id = p_invitation_id
     AND e.status <> 'draft' AND e.type <> 'auction'
     AND EXISTS (SELECT 1 FROM public.fornecedor_usuarios fu
                  WHERE fu.user_id = auth.uid() AND fu.ativo
                    AND fu.fornecedor_id = i.fornecedor_id AND fu.tenant_id = i.tenant_id)
     FOR UPDATE OF i FOR SHARE OF e;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Convite não encontrado ou não está mais disponível.';
  END IF;

  SELECT r.id, r.invitation_id, r.total_preco, r.respostas, r.observacoes,
         coalesce(r.submitted_at, r.created_at) AS enviada_em
    INTO v_gravada
    FROM public.sourcing_responses r
   WHERE r.event_id = v_convite.event_id AND r.fornecedor_id = v_convite.fornecedor_id;

  IF v_gravada.id IS NULL THEN
    IF v_convite.status IN ('declined', 'expired') THEN
      RAISE EXCEPTION 'Este convite foi recusado ou expirou. Fale com o comprador.';
    END IF;
    IF v_convite.evento_status NOT IN ('published', 'in_progress') OR v_convite.closes_at <= now() THEN
      RAISE EXCEPTION 'O prazo para enviar proposta neste processo encerrou.';
    END IF;
  END IF;

  IF p_termos IS NOT TRUE THEN
    RAISE EXCEPTION 'Confirme que os valores informados são a proposta da sua empresa.';
  END IF;
  IF length(v_obs) > 4000 THEN
    RAISE EXCEPTION 'As observações passam de 4000 caracteres.';
  END IF;

  -- Precos, prazos e validades.
  IF jsonb_typeof(p_itens) IS DISTINCT FROM 'array' THEN
    RAISE EXCEPTION 'Informe o preço de cada item.';
  END IF;
  IF EXISTS (
    SELECT 1 FROM jsonb_array_elements(p_itens) x
     WHERE CASE WHEN jsonb_typeof(x -> 'preco_unitario') = 'number'
                THEN (x ->> 'preco_unitario')::numeric NOT BETWEEN 0 AND 999999999
                ELSE true END
  ) THEN
    RAISE EXCEPTION 'Preço inválido: informe um valor igual ou maior que zero.';
  END IF;

  SELECT count(*) INTO v_lotes FROM public.sourcing_event_lots l WHERE l.event_id = v_convite.event_id;

  IF v_lotes = 0 THEN
    IF jsonb_array_length(p_itens) <> 1 THEN
      RAISE EXCEPTION 'Informe o valor total da proposta.';
    END IF;
    v_total := round((p_itens -> 0 ->> 'preco_unitario')::numeric, 2);
  ELSE
    -- Mesmo tamanho e cada lote exatamente uma vez: nao falta lote nem sobra item de fora.
    IF jsonb_array_length(p_itens) <> v_lotes OR EXISTS (
      SELECT 1 FROM public.sourcing_event_lots l
       WHERE l.event_id = v_convite.event_id
         AND (SELECT count(*) FROM jsonb_array_elements(p_itens) x WHERE x ->> 'lot_id' = l.id::text) <> 1
    ) THEN
      RAISE EXCEPTION 'A proposta precisa ter um preço para cada item deste processo.';
    END IF;
    IF EXISTS (
      SELECT 1 FROM jsonb_array_elements(p_itens) x
       WHERE CASE WHEN jsonb_typeof(x -> 'prazo_dias') = 'number'
                  THEN (x ->> 'prazo_dias')::numeric NOT BETWEEN 0 AND 3650
                       OR (x ->> 'prazo_dias')::numeric % 1 <> 0
                  ELSE true END
          OR CASE coalesce(jsonb_typeof(x -> 'validade_dias'), 'null')
               WHEN 'null' THEN false
               WHEN 'number' THEN (x ->> 'validade_dias')::numeric NOT BETWEEN 0 AND 3650
                                  OR (x ->> 'validade_dias')::numeric % 1 <> 0
               ELSE true END
    ) THEN
      RAISE EXCEPTION 'Informe o prazo de cada item em dias inteiros (a validade é opcional).';
    END IF;

    SELECT jsonb_agg(jsonb_build_object(
             'lot_id', l.id,
             'preco_unitario', p.preco,
             'preco_total', round(p.preco * l.quantidade, 2),
             'prazo_dias', (x ->> 'prazo_dias')::numeric::int,
             'validade_dias', (x ->> 'validade_dias')::numeric::int
           ) ORDER BY l.id),
           sum(round(p.preco * l.quantidade, 2))
      INTO v_itens, v_total
      FROM public.sourcing_event_lots l
      JOIN jsonb_array_elements(p_itens) x ON x ->> 'lot_id' = l.id::text
     CROSS JOIN LATERAL (SELECT round((x ->> 'preco_unitario')::numeric, 2) AS preco) p
     WHERE l.event_id = v_convite.event_id;
  END IF;

  IF v_total <= 0 THEN
    RAISE EXCEPTION 'O total da proposta precisa ser maior que zero.';
  END IF;
  IF v_total >= 10000000000000 THEN
    RAISE EXCEPTION 'O total da proposta passa do limite aceito.';
  END IF;

  -- Questionario.
  IF jsonb_typeof(v_entrada) <> 'object' THEN
    RAISE EXCEPTION 'Respostas do questionário em formato inválido.';
  END IF;
  IF EXISTS (
    SELECT 1 FROM jsonb_object_keys(v_entrada) k
     WHERE NOT EXISTS (SELECT 1 FROM public.sourcing_event_questions q
                        WHERE q.event_id = v_convite.event_id AND q.type <> 'file' AND q.id::text = k)
  ) THEN
    RAISE EXCEPTION 'Há resposta para uma pergunta que não faz parte deste processo. Recarregue a página.';
  END IF;

  FOR v_pergunta IN
    SELECT q.id, q.type, q.pergunta, q.obrigatoria, q.opcoes
      FROM public.sourcing_event_questions q
     WHERE q.event_id = v_convite.event_id AND q.type <> 'file'
     ORDER BY q.ordem, q.id
  LOOP
    v_valor := v_entrada -> v_pergunta.id::text;
    IF v_valor IS NULL OR v_valor IN ('null'::jsonb, '[]'::jsonb)
       OR (jsonb_typeof(v_valor) = 'string' AND btrim(v_valor #>> '{}') = '') THEN
      IF v_pergunta.obrigatoria THEN
        RAISE EXCEPTION 'Responda à pergunta obrigatória: %', v_pergunta.pergunta;
      END IF;
      CONTINUE;
    END IF;

    v_valida := CASE v_pergunta.type
      WHEN 'text' THEN jsonb_typeof(v_valor) = 'string' AND length(v_valor #>> '{}') <= 4000
      WHEN 'number' THEN jsonb_typeof(v_valor) = 'number'
      WHEN 'date' THEN jsonb_typeof(v_valor) = 'string'
                       AND (v_valor #>> '{}') ~ '^\d{4}-\d{2}-\d{2}$'
                       AND pg_input_is_valid(v_valor #>> '{}', 'date')
      WHEN 'single_choice' THEN jsonb_typeof(v_valor) = 'string'
                                AND coalesce(v_pergunta.opcoes @> jsonb_build_array(v_valor), false)
      WHEN 'multi_choice' THEN
        CASE WHEN jsonb_typeof(v_valor) = 'array' THEN
          coalesce(v_pergunta.opcoes @> v_valor, false)
          AND (SELECT count(*) = count(DISTINCT x) FROM jsonb_array_elements(v_valor) x)
        ELSE false END
    END;
    IF v_valida IS NOT TRUE THEN
      RAISE EXCEPTION 'Resposta inválida na pergunta: %', v_pergunta.pergunta;
    END IF;
    v_respostas := v_respostas || jsonb_build_object(v_pergunta.id::text, v_valor);
  END LOOP;

  -- Envio unico. O mesmo conteudo de novo e' repeticao; qualquer diferenca e' recusada.
  IF v_gravada.id IS NOT NULL THEN
    IF v_gravada.invitation_id = v_convite.id
       AND v_gravada.total_preco = v_total
       AND v_gravada.respostas = v_respostas
       AND v_gravada.observacoes IS NOT DISTINCT FROM v_obs
       AND v_itens = (
         SELECT coalesce(jsonb_agg(jsonb_build_object(
                  'lot_id', ri.lot_id,
                  'preco_unitario', ri.preco_unitario,
                  'preco_total', ri.preco_total,
                  'prazo_dias', ri.prazo_dias,
                  'validade_dias', ri.validade_dias
                ) ORDER BY ri.lot_id), '[]'::jsonb)
           FROM public.sourcing_response_items ri
          WHERE ri.response_id = v_gravada.id
       ) THEN
      RETURN jsonb_build_object('enviada_em', v_gravada.enviada_em, 'total', v_total, 'repetida', true);
    END IF;
    RAISE EXCEPTION 'Já existe uma proposta registrada para este processo. Ela não pode ser alterada pelo portal.';
  END IF;

  -- ON CONFLICT: o comprador pode registrar a proposta a mao no mesmo instante.
  INSERT INTO public.sourcing_responses (
    event_id, invitation_id, fornecedor_id, total_preco, observacoes, termos_aceitos,
    submitted_at, respostas, tenant_id
  )
  VALUES (
    v_convite.event_id, v_convite.id, v_convite.fornecedor_id, v_total, v_obs, true,
    now(), v_respostas, v_convite.tenant_id
  )
  ON CONFLICT (event_id, fornecedor_id) DO NOTHING
  RETURNING id, submitted_at INTO v_id, v_enviada;
  IF v_id IS NULL THEN
    RAISE EXCEPTION 'Já existe uma proposta registrada para este processo. Ela não pode ser alterada pelo portal.';
  END IF;

  INSERT INTO public.sourcing_response_items (
    response_id, lot_id, preco_unitario, preco_total, prazo_dias, validade_dias, tenant_id
  )
  SELECT v_id, x.lot_id, x.preco_unitario, x.preco_total, x.prazo_dias, x.validade_dias, v_convite.tenant_id
    FROM jsonb_to_recordset(v_itens)
      AS x(lot_id uuid, preco_unitario numeric, preco_total numeric, prazo_dias int, validade_dias int);

  UPDATE public.sourcing_invitations
     SET status = 'submitted', viewed_at = coalesce(viewed_at, now())
   WHERE id = v_convite.id;

  RETURN jsonb_build_object('enviada_em', v_enviada, 'total', v_total, 'repetida', false);
END;
$function$;

-- ---------------------------------------------------------------------------
-- 2. Recusar o convite
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.portal_recusar(p_invitation_id uuid, p_motivo text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path = ''
AS $function$
DECLARE
  v_convite record;
  v_motivo  text := nullif(btrim(p_motivo), '');
BEGIN
  SELECT i.id, i.event_id, i.fornecedor_id, i.status, e.status AS evento_status, e.closes_at
    INTO v_convite
    FROM public.sourcing_invitations i
    JOIN public.sourcing_events e ON e.id = i.event_id AND e.tenant_id = i.tenant_id
   WHERE i.id = p_invitation_id
     AND e.status <> 'draft' AND e.type <> 'auction'
     AND EXISTS (SELECT 1 FROM public.fornecedor_usuarios fu
                  WHERE fu.user_id = auth.uid() AND fu.ativo
                    AND fu.fornecedor_id = i.fornecedor_id AND fu.tenant_id = i.tenant_id)
     FOR UPDATE OF i FOR SHARE OF e;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Convite não encontrado ou não está mais disponível.';
  END IF;

  -- Repetir a recusa nao muda o motivo nem a data.
  IF v_convite.status = 'declined' THEN
    RETURN jsonb_build_object('status', 'declined');
  END IF;
  IF v_convite.status = 'submitted' OR EXISTS (
    SELECT 1 FROM public.sourcing_responses r
     WHERE r.event_id = v_convite.event_id AND r.fornecedor_id = v_convite.fornecedor_id
  ) THEN
    RAISE EXCEPTION 'Já existe uma proposta registrada para este processo. Para desistir, fale com o comprador.';
  END IF;
  IF v_convite.status = 'expired'
     OR v_convite.evento_status NOT IN ('published', 'in_progress') OR v_convite.closes_at <= now() THEN
    RAISE EXCEPTION 'Este processo não está mais recebendo respostas.';
  END IF;
  IF length(v_motivo) > 1000 THEN
    RAISE EXCEPTION 'O motivo passa de 1000 caracteres.';
  END IF;

  UPDATE public.sourcing_invitations
     SET status = 'declined', declined_at = now(), declined_reason = v_motivo,
         viewed_at = coalesce(viewed_at, now())
   WHERE id = v_convite.id;

  RETURN jsonb_build_object('status', 'declined');
END;
$function$;

REVOKE ALL ON FUNCTION
  public.portal_enviar_proposta(uuid, jsonb, jsonb, text, boolean),
  public.portal_recusar(uuid, text)
FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION
  public.portal_enviar_proposta(uuid, jsonb, jsonb, text, boolean),
  public.portal_recusar(uuid, text)
TO supplier;

-- ---------------------------------------------------------------------------
-- 3. Baseline das SECURITY DEFINER novas (senao o drift diario abre alerta)
-- ---------------------------------------------------------------------------
INSERT INTO public.security_definer_baseline (
  schema_name, function_name, function_signature, approved_by, approved_at, justification
)
VALUES
  ('public', 'portal_enviar_proposta',
   'public.portal_enviar_proposta(p_invitation_id uuid, p_itens jsonb, p_respostas jsonb, p_observacoes text, p_termos boolean)',
   'owner_authorization_20261227', now(),
   '27/12/2026 portal do fornecedor PR4: grava a proposta do proprio convite, uma vez, com total calculado no banco. EXECUTE so para supplier.'),
  ('public', 'portal_recusar', 'public.portal_recusar(p_invitation_id uuid, p_motivo text)',
   'owner_authorization_20261227', now(),
   '27/12/2026 portal do fornecedor PR4: recusa o proprio convite enquanto o processo esta aberto. EXECUTE so para supplier.')
ON CONFLICT (function_signature) DO NOTHING;

-- ---------------------------------------------------------------------------
-- 4. Prova
-- ---------------------------------------------------------------------------
DO $prova$
DECLARE
  v_fn oid;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_catalog.pg_attribute a
                  WHERE a.attrelid = 'public.sourcing_responses'::regclass AND a.attname = 'respostas'
                    AND a.atttypid = 'jsonb'::regtype AND a.attnotnull AND NOT a.attisdropped) THEN
    RAISE EXCEPTION 'prova: coluna sourcing_responses.respostas ausente ou diferente';
  END IF;

  FOREACH v_fn IN ARRAY ARRAY[
    'public.portal_enviar_proposta(uuid,jsonb,jsonb,text,boolean)'::regprocedure::oid,
    'public.portal_recusar(uuid,text)'::regprocedure::oid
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
       WHERE function_signature IN (
         'public.portal_enviar_proposta(p_invitation_id uuid, p_itens jsonb, p_respostas jsonb, p_observacoes text, p_termos boolean)',
         'public.portal_recusar(p_invitation_id uuid, p_motivo text)')) <> 2 THEN
    RAISE EXCEPTION 'prova: funcoes portal_* fora do security_definer_baseline';
  END IF;

  -- Sem sessao nao ha vinculo: nada e' gravado.
  BEGIN
    PERFORM public.portal_enviar_proposta(gen_random_uuid(), '[]'::jsonb, '{}'::jsonb, NULL, true);
    RAISE EXCEPTION 'prova: portal_enviar_proposta aceitou sem sessao';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM NOT LIKE 'Convite não encontrado%' THEN RAISE; END IF;
  END;
  BEGIN
    PERFORM public.portal_recusar(gen_random_uuid(), NULL);
    RAISE EXCEPTION 'prova: portal_recusar aceitou sem sessao';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM NOT LIKE 'Convite não encontrado%' THEN RAISE; END IF;
  END;
END
$prova$;
