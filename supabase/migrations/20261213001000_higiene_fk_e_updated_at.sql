-- ==================================================================
-- Higiene apontada pelo scanner de saude (fk_missing_cascade MEDIUM/LOW
-- e schema_hygiene_updated_at MEDIUM): 5 chaves estrangeiras em public
-- foram criadas sem ON DELETE/ON UPDATE explicito e
-- `produto_personalizacoes` nao tem trigger de `updated_at`.
--
-- Politica escolhida caso a caso (nunca CASCADE em documento fiscal):
--   outbox_entregas.evento_id  -> outbox         CASCADE   (fila morre com o evento)
--   outbox_entregas.destino    -> evento_destinos CASCADE  (entrega sem destino nao existe)
--   comprovantes_fornecedor.evento_id   -> evento_inbox RESTRICT (comprovante e prova fiscal congelada)
--   comprovantes_fornecedor.pagamento_id -> pagamentos  RESTRICT (exclusao de pagamento com prova falha alto)
--   comprovantes_fornecedor.pedido_id   -> pedidos      RESTRICT
--
-- As 4 tabelas envolvidas estao vazias em producao no momento da migration,
-- entao nao ha linha a revalidar.
-- ==================================================================

ALTER TABLE public.outbox_entregas
  DROP CONSTRAINT IF EXISTS outbox_entregas_evento_id_fkey,
  ADD CONSTRAINT outbox_entregas_evento_id_fkey
    FOREIGN KEY (evento_id) REFERENCES public.outbox(evento_id)
    ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE public.outbox_entregas
  DROP CONSTRAINT IF EXISTS outbox_entregas_destino_fkey,
  ADD CONSTRAINT outbox_entregas_destino_fkey
    FOREIGN KEY (destino) REFERENCES public.evento_destinos(nome)
    ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE public.comprovantes_fornecedor
  DROP CONSTRAINT IF EXISTS comprovantes_fornecedor_evento_id_fkey,
  ADD CONSTRAINT comprovantes_fornecedor_evento_id_fkey
    FOREIGN KEY (evento_id) REFERENCES public.evento_inbox(evento_id)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE public.comprovantes_fornecedor
  DROP CONSTRAINT IF EXISTS comprovantes_fornecedor_pagamento_id_fkey,
  ADD CONSTRAINT comprovantes_fornecedor_pagamento_id_fkey
    FOREIGN KEY (pagamento_id) REFERENCES public.pagamentos(id)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE public.comprovantes_fornecedor
  DROP CONSTRAINT IF EXISTS comprovantes_fornecedor_pedido_id_fkey,
  ADD CONSTRAINT comprovantes_fornecedor_pedido_id_fkey
    FOREIGN KEY (pedido_id) REFERENCES public.pedidos(id)
    ON UPDATE CASCADE ON DELETE RESTRICT;

DROP TRIGGER IF EXISTS trg_update_produto_personalizacoes_updated_at
  ON public.produto_personalizacoes;
CREATE TRIGGER trg_update_produto_personalizacoes_updated_at
  BEFORE UPDATE ON public.produto_personalizacoes
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Prova: as 5 FKs ficaram com acao explicita e o trigger existe.
DO $prova$
DECLARE
  v_falta text;
BEGIN
  SELECT string_agg(c.conname || '=' || c.confdeltype::text, ', ')
    INTO v_falta
    FROM pg_constraint c
    JOIN pg_namespace n ON n.oid = c.connamespace
   WHERE n.nspname = 'public'
     AND c.conname IN (
       'outbox_entregas_evento_id_fkey',
       'outbox_entregas_destino_fkey',
       'comprovantes_fornecedor_evento_id_fkey',
       'comprovantes_fornecedor_pagamento_id_fkey',
       'comprovantes_fornecedor_pedido_id_fkey')
     AND c.confdeltype = 'a';

  IF v_falta IS NOT NULL THEN
    RAISE EXCEPTION 'PROVA FALHOU | FK sem acao explicita: %', v_falta;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger t
     WHERE t.tgname = 'trg_update_produto_personalizacoes_updated_at'
       AND NOT t.tgisinternal)
  THEN
    RAISE EXCEPTION 'PROVA FALHOU | trigger de updated_at ausente em produto_personalizacoes';
  END IF;

  RAISE NOTICE 'OK | 5 FKs com acao explicita e updated_at de produto_personalizacoes com trigger';
END;
$prova$;