-- Desfaz 20270112100000_arquivar_em_vez_de_apagar.sql (etapa E181).
--
-- Fica em supabase/rollbacks, e nao em supabase/migrations, porque em migrations
-- ele viraria a proxima mudanca e anularia o arquivamento (regra do coordenador,
-- mural 8869: aconteceu no Fast #1388 e no Finance #1526).
--
-- RECUSA enquanto existir registro arquivado. Desfazer com dado arquivado nao
-- "volta atras": devolve a apagar, e um arquivado que ninguem mais enxerga
-- voltaria a ser candidato a exclusao. Nesse caso o caminho e desarquivar
-- (arquivado_em = null) ou apontar para o motivo, nunca remover a coluna.

DO $$
DECLARE
  v_pedidos int;
  v_solicitacoes int;
BEGIN
  SELECT count(*) INTO v_pedidos FROM public.pedidos WHERE arquivado_em IS NOT NULL;
  SELECT count(*) INTO v_solicitacoes FROM public.solicitacoes WHERE arquivado_em IS NOT NULL;

  IF v_pedidos > 0 OR v_solicitacoes > 0 THEN
    RAISE EXCEPTION
      'recusado: ha % pedido(s) e % solicitacao(oes) arquivados. Desarquive antes (arquivado_em = null) ou nao desfaca: apagar a coluna devolve a tela a exclusao definitiva',
      v_pedidos, v_solicitacoes;
  END IF;
END;
$$;

DROP TRIGGER IF EXISTS trg_pedidos_autor_arquivamento ON public.pedidos;
DROP TRIGGER IF EXISTS trg_solicitacoes_autor_arquivamento ON public.solicitacoes;

DROP FUNCTION IF EXISTS public.registrar_autor_do_arquivamento();

DROP INDEX IF EXISTS public.idx_pedidos_abertos;
DROP INDEX IF EXISTS public.idx_solicitacoes_abertas;

ALTER TABLE public.pedidos
  DROP COLUMN IF EXISTS arquivado_em,
  DROP COLUMN IF EXISTS arquivado_por;

ALTER TABLE public.solicitacoes
  DROP COLUMN IF EXISTS arquivado_em,
  DROP COLUMN IF EXISTS arquivado_por;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'pedidos' AND column_name = 'arquivado_em'
  ) THEN
    RAISE EXCEPTION 'pedidos.arquivado_em continuou existindo';
  END IF;
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'solicitacoes' AND column_name = 'arquivado_em'
  ) THEN
    RAISE EXCEPTION 'solicitacoes.arquivado_em continuou existindo';
  END IF;
END;
$$;
