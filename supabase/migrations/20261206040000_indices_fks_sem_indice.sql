-- Indices nas 13 FKs que estavam sem indice no lado filho.
--
-- Medido em producao (lmypcdfsrgfftzhxawao) em 06/12/2026 com pg_constraint x
-- pg_index: estas FKs nao tinham nenhum indice cujo prefixo cobrisse a coluna
-- referenciante. Sem ele, todo DELETE/UPDATE na tabela pai (profiles,
-- contracts, approval_rules...) faz seq scan na filha para validar a FK, e os
-- joins por essas colunas tambem. As tabelas sao pequenas hoje (0 a 57 KB), e
-- e exatamente por isso que o indice entra agora: criar antes de crescer custa
-- nada e evita a trava depois.
--
-- Idempotente: CREATE INDEX IF NOT EXISTS. Nao concorrente de proposito -- as
-- tabelas sao minusculas e o apply acontece em transacao unica no merge.

CREATE INDEX IF NOT EXISTS idx_approval_delegations_delegado_id
  ON public.approval_delegations (delegado_id);

CREATE INDEX IF NOT EXISTS idx_approval_history_usuario_id
  ON public.approval_history (usuario_id);

CREATE INDEX IF NOT EXISTS idx_approval_rules_escalacao_para
  ON public.approval_rules (escalacao_para);

CREATE INDEX IF NOT EXISTS idx_approval_steps_aprovador_id
  ON public.approval_steps (aprovador_id);

CREATE INDEX IF NOT EXISTS idx_approval_steps_aprovador_efetivo_id
  ON public.approval_steps (aprovador_efetivo_id);

CREATE INDEX IF NOT EXISTS idx_devolucoes_aprovador_id
  ON public.devolucoes (aprovador_id);

CREATE INDEX IF NOT EXISTS idx_devolucoes_solicitante_id
  ON public.devolucoes (solicitante_id);

CREATE INDEX IF NOT EXISTS idx_entity_versions_changed_by
  ON public.entity_versions (changed_by);

CREATE INDEX IF NOT EXISTS idx_licitacoes_responsavel_id
  ON public.licitacoes (responsavel_id);

CREATE INDEX IF NOT EXISTS idx_receiving_checklists_inspector_id
  ON public.receiving_checklists (inspector_id);

CREATE INDEX IF NOT EXISTS idx_signature_records_signed_by
  ON public.signature_records (signed_by);

CREATE INDEX IF NOT EXISTS idx_signature_requests_contract_id
  ON public.signature_requests (contract_id);

CREATE INDEX IF NOT EXISTS idx_signature_requests_requested_by
  ON public.signature_requests (requested_by);

-- Prova: nenhuma FK de public pode ficar sem indice de cobertura depois disto.
DO $$
DECLARE
  v_faltando text;
BEGIN
  SELECT string_agg(format('%s.%s', con.conrelid::regclass, con.conname), ', ')
    INTO v_faltando
  FROM pg_constraint con
  JOIN pg_class c ON c.oid = con.conrelid
  JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE con.contype = 'f'
    AND n.nspname = 'public'
    AND NOT EXISTS (
      SELECT 1 FROM pg_index i
      WHERE i.indrelid = con.conrelid
        AND i.indisvalid
        AND (i.indkey::int2[])[0:array_length(con.conkey, 1) - 1] = con.conkey
    );

  IF v_faltando IS NOT NULL THEN
    RAISE EXCEPTION 'FK ainda sem indice de cobertura: %', v_faltando;
  END IF;

  RAISE NOTICE 'Todas as FKs de public tem indice de cobertura.';
END $$;
