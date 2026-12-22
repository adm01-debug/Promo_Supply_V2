-- ============================================================================
-- Reversao de 20261215180000_compra_emitida_ao_abrir_oc.sql
-- Volta o gatilho a disparar SO em UPDATE OF status (comportamento de
-- 20261213180000). NAO apaga nada: evento_publicacao_falha, integration_outbox,
-- system_alerts e as linhas ja publicadas ficam.
-- Ponto de atencao ao reverter: sem INSERT no gatilho, OC nova volta a nunca
-- publicar `compra.emitida` (era o estado medido em 15/12/2026).
-- ============================================================================

DROP TRIGGER IF EXISTS a2_publica_compra_emitida ON public.pedidos;
CREATE TRIGGER a2_publica_compra_emitida
  AFTER UPDATE OF status ON public.pedidos
  FOR EACH ROW EXECUTE FUNCTION public.publicar_compra_emitida();

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_trigger t
                  WHERE t.tgrelid = 'public.pedidos'::regclass
                    AND t.tgname = 'a2_publica_compra_emitida' AND NOT t.tgisinternal
                    AND (t.tgtype & 4) = 0) THEN
    RAISE EXCEPTION 'reversao de compra.emitida nao voltou o gatilho para UPDATE';
  END IF;

END $$;