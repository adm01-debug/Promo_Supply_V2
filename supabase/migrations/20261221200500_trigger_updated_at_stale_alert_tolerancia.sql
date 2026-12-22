-- ============================================================================
-- stale_alert_tolerancia: trigger de updated_at (fecha schema_hygiene_updated_at)
-- ============================================================================
-- CAUSA (alerta aberto em system_alerts desde 18/12/2026):
--   O scanner de higiene (20260712195253, endurecido em 20261213001000) acusa
--   toda tabela de public com coluna updated_at sem trigger que a mantenha.
--   public.stale_alert_tolerancia (criada em 20261216140000) tem
--   updated_at timestamptz NOT NULL DEFAULT now(), mas nenhum trigger; se um
--   INSERT ... ON CONFLICT atualizar horas/motivo sem citar updated_at, a
--   coluna fica velha e quebra auditoria/cache.
--
-- CORRECAO:
--   Trigger BEFORE UPDATE com a funcao ja usada no resto do schema
--   (public.update_updated_at_column(), definida desde 20251216163235 e
--   usada por dezenas de tabelas). A funcao NAO e redefinida aqui para nao
--   alterar as demais tabelas.
--   O scanner 20261214191000 fecha o alerta schema_hygiene_updated_at sozinho
--   na proxima execucao depois que o trigger existir.
--
-- RISCO: nenhum de dado. Trigger idempotente (DROP TRIGGER IF EXISTS).
-- Rollback: supabase/rollbacks/20261221200500_revert_trigger_updated_at_stale_alert_tolerancia.sql
-- ============================================================================

DROP TRIGGER IF EXISTS trg_stale_alert_tolerancia_set_updated_at ON public.stale_alert_tolerancia;
CREATE TRIGGER trg_stale_alert_tolerancia_set_updated_at
  BEFORE UPDATE ON public.stale_alert_tolerancia
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

-- Prova: trigger existe, enabled (O), funcao resolve e a coluna existe.
DO $prova$
DECLARE
  v_tg text;
  v_def text;
BEGIN
  IF to_regprocedure('public.update_updated_at_column()') IS NULL THEN
    RAISE EXCEPTION 'prova falhou: funcao public.update_updated_at_column() nao existe';
  END IF;

  SELECT pg_get_triggerdef(t.oid) INTO v_def
  FROM pg_trigger t
  WHERE t.tgrelid = 'public.stale_alert_tolerancia'::regclass
    AND t.tgname = 'trg_stale_alert_tolerancia_set_updated_at'
    AND NOT t.tgisinternal;

  IF v_def IS NULL OR v_def NOT ILIKE '%BEFORE UPDATE%'
     OR v_def NOT ILIKE '%update_updated_at_column%' THEN
    RAISE EXCEPTION 'prova falhou: trigger de updated_at ausente/invalido';
  END IF;

  SELECT tgname INTO v_tg FROM pg_trigger
  WHERE tgrelid = 'public.stale_alert_tolerancia'::regclass
    AND tgname = 'trg_stale_alert_tolerancia_set_updated_at'
    AND tgenabled = 'O';
  IF v_tg IS NULL THEN
    RAISE EXCEPTION 'prova falhou: trigger nao esta habilitado em origem';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'stale_alert_tolerancia'
      AND column_name = 'updated_at'
  ) THEN
    RAISE EXCEPTION 'prova falhou: coluna updated_at nao existe';
  END IF;

  RAISE NOTICE 'ok: trigger de updated_at ativo em public.stale_alert_tolerancia';
END
$prova$;
