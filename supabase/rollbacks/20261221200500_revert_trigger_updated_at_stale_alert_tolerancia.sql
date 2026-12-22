-- ============================================================================
-- ROLLBACK de 20261221200500_trigger_updated_at_stale_alert_tolerancia.sql
-- ============================================================================
-- Remove o trigger; o alerta schema_hygiene_updated_at volta a abrir na
-- proxima varredura. A funcao update_updated_at_column nao e removida porque
-- e usada por outras tabelas.
-- ============================================================================

DROP TRIGGER IF EXISTS trg_stale_alert_tolerancia_set_updated_at ON public.stale_alert_tolerancia;
