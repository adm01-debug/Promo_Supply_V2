-- ============================================================================
-- QA-113: a tela so oferece excluir pedido `pendente` ou `cancelado`, mas o
-- banco aceita DELETE de qualquer pedido pela API direta.
--
-- Hoje a regra existe so no front:
--   src/features/pedidos/exclusaoPedido.ts:9  STATUS_PEDIDO_EXCLUIVEL = ['pendente','cancelado']
--   src/features/pedidos/hooks/usePedidos.ts:335-372  bulkDelete confere antes de chamar
-- A policy `Buyers coordinators admins can manage orders` e FOR ALL, entao
-- qualquer buyer/coordinator/admin do tenant pode apagar um pedido `entregue`
-- com um DELETE direto no PostgREST -- some o historico de uma compra ja
-- recebida, sem passar por cancelamento.
--
-- A unica barreira que ja existia era a FK `receiving_checklists_pedido_id_fkey`
-- (ON DELETE RESTRICT), que cobre so o pedido que tem checklist de recebimento.
--
-- Este arquivo poe a regra no servidor, no mesmo padrao de
-- `guard_solicitacao_escrita` (SECURITY INVOKER, papel pelo JWT): BEFORE DELETE
-- em public.pedidos recusando status fora de pendente/cancelado.
--
-- Escrita de sistema (psql, migration, cron, service_role) continua podendo
-- apagar -- limpeza de dado de teste e rotina de manutencao nao passam pelo
-- front e nao devem ser bloqueadas por esta regra de negocio.
-- ============================================================================

CREATE OR REPLACE FUNCTION public.guard_pedido_exclusao_por_status()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
DECLARE
  v_papel TEXT;
BEGIN
  -- Mesmo cuidado de 20261201210000: erro ao ler o papel nao pode bloquear a
  -- exclusao de sistema; para requisicao da API current_user ja e 'authenticated'.
  BEGIN
    v_papel := coalesce(auth.role(), current_user);
  EXCEPTION WHEN others THEN
    v_papel := current_user;
  END;

  -- Escrita de sistema passa; usuario que vem pela API e verificado.
  IF v_papel NOT IN ('authenticated', 'anon') THEN
    RETURN OLD;
  END IF;

  IF OLD.status NOT IN ('pendente', 'cancelado') THEN
    RAISE EXCEPTION 'Pedido % nao pode ser excluido no status % (apague so pendente ou cancelado; cancele o pedido antes)',
      OLD.numero, OLD.status
      USING ERRCODE = '42501';
  END IF;

  RETURN OLD;
END;
$function$;

COMMENT ON FUNCTION public.guard_pedido_exclusao_por_status() IS
  'QA-113: recusa DELETE em pedidos com status fora de pendente/cancelado quando a escrita vem da API.';

DROP TRIGGER IF EXISTS a1_guard_pedido_exclusao_por_status ON public.pedidos;

CREATE TRIGGER a1_guard_pedido_exclusao_por_status
  BEFORE DELETE ON public.pedidos
  FOR EACH ROW
  EXECUTE FUNCTION public.guard_pedido_exclusao_por_status();
