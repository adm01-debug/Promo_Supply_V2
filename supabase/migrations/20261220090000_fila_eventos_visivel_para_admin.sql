-- Fila de eventos de integracao visivel (e destravavel) na tela do admin.
--
-- Estado medido em producao (snapshot do contexto, 17/12/2026, ref lmypcdfsrgfftzhxawao):
--   * `outbox`, `outbox_entregas`, `evento_destinos` e `evento_publicacao_falha` estao com
--     RLS ligado e ZERO policy -> so service_role le. A view `evento_fila_saude` resume a
--     fila, mas tem EXECUTE/SELECT so para service_role: nenhuma tela do produto le a fila.
--   * `integration_outbox` ja tem policy `outbox_admin_read` para admin, e mesmo assim nao
--     tinha nenhum leitor em `src/` (grep por nome de tabela: so `types.ts`).
--   * Resultado: evento `morto` ficava morto para sempre, sem ninguem ver nem reenfileirar.
--   * Lint ALTA do snapshot: `view_security_definer` em `public.evento_fila_saude`.
--
-- O que esta migration faz:
--   1. `evento_fila_saude` passa a `security_invoker = on` (fecha o lint ALTA). Sem efeito
--      funcional: o SELECT da view continua so para service_role e para o dono.
--   2. Indice na FK `outbox_entregas.destino` (lint BAIXA fk_without_index).
--   3. Tres RPCs de tela para admin (saude, travadas, reenfileirar) sobre a fila do kit.
--   4. Uma RPC de tela para admin reenfileirar a `integration_outbox` legada.
--   5. Registra as 4 funcoes no `security_definer_baseline` (senao abre
--      `security_definer_drift` HIGH, padrao de 20261216100100).
--
-- Idempotente: `create or replace`, `create index if not exists`, insert no baseline so do
-- que falta. Termina com um bloco DO que prova o que criou.

-- 1) Lint ALTA: view sem security_invoker.
ALTER VIEW public.evento_fila_saude SET (security_invoker = on);

-- 2) Lint BAIXA: FK sem indice (DELETE/UPDATE em evento_destinos varria outbox_entregas).
CREATE INDEX IF NOT EXISTS idx_outbox_entregas_destino
  ON public.outbox_entregas USING btree (destino);

-- 3) Saude da fila por destino (le a view, que e service_role-only).
CREATE OR REPLACE FUNCTION public.admin_fila_eventos_saude()
RETURNS TABLE(
  destino text,
  ativo boolean,
  pendentes bigint,
  com_erro bigint,
  mortos bigint,
  sem_destino bigint,
  idade_minutos numeric
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'public', 'pg_catalog', 'pg_temp'
AS $function$
BEGIN
  IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(), 'admin'::public.app_role) THEN
    RAISE EXCEPTION 'Só admin vê a fila de eventos.' USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
  SELECT f.destino, f.ativo, f.pendentes, f.com_erro, f.mortos, f.sem_destino, f.idade_minutos
    FROM public.evento_fila_saude f
   ORDER BY f.destino;
END;
$function$;

COMMENT ON FUNCTION public.admin_fila_eventos_saude() IS
  'RPC de tela (admin): resume public.evento_fila_saude, que e service_role-only. Painel Fila de eventos em /admin/health.';

-- 4) Entregas travadas, para triagem na tela.
CREATE OR REPLACE FUNCTION public.admin_fila_eventos_travadas(p_limite integer DEFAULT 50)
RETURNS TABLE(
  evento_id uuid,
  tipo text,
  origem text,
  destino text,
  status text,
  tentativas integer,
  proxima_tentativa_em timestamp with time zone,
  ultimo_erro text,
  ocorrido_em timestamp with time zone
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'public', 'pg_catalog', 'pg_temp'
AS $function$
DECLARE
  v_limite integer := least(greatest(coalesce(p_limite, 50), 1), 200);
BEGIN
  IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(), 'admin'::public.app_role) THEN
    RAISE EXCEPTION 'Só admin vê a fila de eventos.' USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
  SELECT e.evento_id, o.tipo, o.origem, e.destino, e.status, e.tentativas,
         e.proxima_tentativa_em, e.ultimo_erro, o.ocorrido_em
    FROM public.outbox_entregas e
    JOIN public.outbox o ON o.evento_id = e.evento_id
   WHERE e.status IN ('erro', 'morto')
      OR (e.status IN ('pendente', 'enviando') AND e.proxima_tentativa_em < now() - interval '15 minutes')
   ORDER BY (e.status = 'morto') DESC, o.ocorrido_em
   LIMIT v_limite;
END;
$function$;

COMMENT ON FUNCTION public.admin_fila_eventos_travadas(integer) IS
  'RPC de tela (admin): entregas em erro/morto ou paradas ha mais de 15 min. Limite entre 1 e 200.';

-- 5) Reenfileirar uma entrega (o despachante volta a tentar no proximo ciclo).
CREATE OR REPLACE FUNCTION public.admin_fila_eventos_reenfileirar(p_evento_id uuid, p_destino text)
RETURNS jsonb
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path TO 'public', 'pg_catalog', 'pg_temp'
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  v_antes text;
BEGIN
  IF v_uid IS NULL OR NOT public.has_role(v_uid, 'admin'::public.app_role) THEN
    RAISE EXCEPTION 'Só admin reenfileira evento.' USING ERRCODE = '42501';
  END IF;

  SELECT e.status INTO v_antes
    FROM public.outbox_entregas e
   WHERE e.evento_id = p_evento_id AND e.destino = p_destino
   FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Entrega não encontrada para este evento e destino.' USING ERRCODE = '22023';
  END IF;

  IF v_antes = 'entregue' THEN
    RETURN jsonb_build_object('reenfileirado', false, 'status_anterior', v_antes);
  END IF;

  UPDATE public.outbox_entregas
     SET status = 'pendente',
         tentativas = 0,
         proxima_tentativa_em = now(),
         reservado_em = NULL
   WHERE evento_id = p_evento_id AND destino = p_destino;

  INSERT INTO public.audit_logs (
    user_id, action_type, entity_type, entity_id, entity_description,
    old_values, new_values, metadata, tenant_id
  ) VALUES (
    v_uid, 'update'::public.audit_action_type, 'configuracao'::public.audit_entity_type,
    p_evento_id::text, 'Reenfileirou entrega de evento para ' || p_destino,
    jsonb_build_object('status', v_antes), jsonb_build_object('status', 'pendente'),
    jsonb_build_object('fila', 'outbox_entregas', 'destino', p_destino), public.current_tenant_id()
  );

  RETURN jsonb_build_object('reenfileirado', true, 'status_anterior', v_antes);
END;
$function$;

COMMENT ON FUNCTION public.admin_fila_eventos_reenfileirar(uuid, text) IS
  'RPC de tela (admin): devolve a entrega para pendente (tentativas=0) e registra em audit_logs. Entrega ja entregue nao e tocada.';

-- 6) Reenfileirar a outbox legada (integration_outbox), que o worker process-outbox consome.
CREATE OR REPLACE FUNCTION public.admin_outbox_reenfileirar(p_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path TO 'public', 'pg_catalog', 'pg_temp'
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  v_linha public.integration_outbox%ROWTYPE;
BEGIN
  IF v_uid IS NULL OR NOT public.has_role(v_uid, 'admin'::public.app_role) THEN
    RAISE EXCEPTION 'Só admin reenfileira evento.' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_linha FROM public.integration_outbox WHERE id = p_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Evento não encontrado na outbox.' USING ERRCODE = '22023';
  END IF;

  -- Admin so enxerga o proprio grupo na policy de leitura; a RPC respeita o mesmo recorte.
  IF v_linha.tenant_id IS NOT NULL AND NOT public.tenant_in_my_group(v_linha.tenant_id) THEN
    RAISE EXCEPTION 'Evento de outro grupo.' USING ERRCODE = '42501';
  END IF;

  IF v_linha.status = 'delivered' THEN
    RETURN jsonb_build_object('reenfileirado', false, 'status_anterior', v_linha.status);
  END IF;

  UPDATE public.integration_outbox
     SET status = 'pending', retries = 0, next_attempt_at = now()
   WHERE id = p_id;

  INSERT INTO public.audit_logs (
    user_id, action_type, entity_type, entity_id, entity_description,
    old_values, new_values, metadata, tenant_id
  ) VALUES (
    v_uid, 'update'::public.audit_action_type, 'configuracao'::public.audit_entity_type,
    p_id::text, 'Reenfileirou evento da outbox para ' || v_linha.target,
    jsonb_build_object('status', v_linha.status, 'retries', v_linha.retries),
    jsonb_build_object('status', 'pending', 'retries', 0),
    jsonb_build_object('fila', 'integration_outbox', 'target', v_linha.target),
    coalesce(v_linha.tenant_id, public.current_tenant_id())
  );

  RETURN jsonb_build_object('reenfileirado', true, 'status_anterior', v_linha.status);
END;
$function$;

COMMENT ON FUNCTION public.admin_outbox_reenfileirar(uuid) IS
  'RPC de tela (admin): devolve o evento da integration_outbox para pending (retries=0) e registra em audit_logs.';

-- 7) EXECUTE: so tela (authenticated) e worker (service_role). Nunca anon.
REVOKE ALL ON FUNCTION public.admin_fila_eventos_saude() FROM public, anon;
REVOKE ALL ON FUNCTION public.admin_fila_eventos_travadas(integer) FROM public, anon;
REVOKE ALL ON FUNCTION public.admin_fila_eventos_reenfileirar(uuid, text) FROM public, anon;
REVOKE ALL ON FUNCTION public.admin_outbox_reenfileirar(uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.admin_fila_eventos_saude() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.admin_fila_eventos_travadas(integer) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.admin_fila_eventos_reenfileirar(uuid, text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.admin_outbox_reenfileirar(uuid) TO authenticated, service_role;

-- 8) Baseline de SECURITY DEFINER (evita security_definer_drift HIGH).
INSERT INTO public.security_definer_baseline (
  schema_name, function_name, function_signature, approved_by, approved_at, justification
)
SELECT 'public', v.nome, v.sig, 'owner_authorization_20261217', now(), v.just
  FROM (VALUES
    ('admin_fila_eventos_saude',
     'public.admin_fila_eventos_saude()',
     '17/12/2026: RPC de TELA (admin) que resume a fila de eventos lendo public.evento_fila_saude, que e service_role-only. SECURITY DEFINER necessario porque outbox/outbox_entregas/evento_destinos tem RLS sem policy. Corpo exige auth.uid() e has_role admin antes de qualquer leitura. EXECUTE revogado de anon.'),
    ('admin_fila_eventos_travadas',
     'public.admin_fila_eventos_travadas(p_limite integer)',
     '17/12/2026: RPC de TELA (admin) que lista entregas em erro/morto ou paradas ha mais de 15 min. Mesmo motivo e mesmo gate da admin_fila_eventos_saude. Limite preso entre 1 e 200.'),
    ('admin_fila_eventos_reenfileirar',
     'public.admin_fila_eventos_reenfileirar(p_evento_id uuid, p_destino text)',
     '17/12/2026: RPC de TELA (admin) que devolve a entrega para pendente. Sem ela, evento morto fica morto para sempre (nenhuma policy deixa authenticated escrever em outbox_entregas). Gate has_role admin, nao toca entrega ja entregue e grava audit_logs.'),
    ('admin_outbox_reenfileirar',
     'public.admin_outbox_reenfileirar(p_id uuid)',
     '17/12/2026: RPC de TELA (admin) que devolve o evento da integration_outbox para pending. A tabela so tem policy de SELECT e INSERT para authenticated; retry exigia service_role. Gate has_role admin + tenant_in_my_group, nao toca delivered e grava audit_logs.')
  ) AS v(nome, sig, just)
 WHERE NOT EXISTS (
   SELECT 1 FROM public.security_definer_baseline b WHERE b.function_signature = v.sig
 );

-- 9) Prova do que esta migration criou.
DO $prova$
DECLARE
  v_faltam text[] := '{}';
  v_invoker text;
BEGIN
  IF to_regprocedure('public.admin_fila_eventos_saude()') IS NULL THEN
    v_faltam := v_faltam || 'admin_fila_eventos_saude';
  END IF;
  IF to_regprocedure('public.admin_fila_eventos_travadas(integer)') IS NULL THEN
    v_faltam := v_faltam || 'admin_fila_eventos_travadas';
  END IF;
  IF to_regprocedure('public.admin_fila_eventos_reenfileirar(uuid, text)') IS NULL THEN
    v_faltam := v_faltam || 'admin_fila_eventos_reenfileirar';
  END IF;
  IF to_regprocedure('public.admin_outbox_reenfileirar(uuid)') IS NULL THEN
    v_faltam := v_faltam || 'admin_outbox_reenfileirar';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_indexes
     WHERE schemaname = 'public' AND indexname = 'idx_outbox_entregas_destino'
  ) THEN
    v_faltam := v_faltam || 'idx_outbox_entregas_destino';
  END IF;

  SELECT array_to_string(c.reloptions, ',') INTO v_invoker
    FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
   WHERE n.nspname = 'public' AND c.relname = 'evento_fila_saude';
  IF coalesce(v_invoker, '') NOT LIKE '%security_invoker=on%' THEN
    v_faltam := v_faltam || 'evento_fila_saude.security_invoker';
  END IF;

  IF array_length(v_faltam, 1) IS NOT NULL THEN
    RAISE EXCEPTION 'Migration incompleta, faltou: %', array_to_string(v_faltam, ', ');
  END IF;

  RAISE NOTICE 'OK: 4 RPCs de admin, indice da FK de outbox_entregas e security_invoker na evento_fila_saude.';
END;
$prova$;
