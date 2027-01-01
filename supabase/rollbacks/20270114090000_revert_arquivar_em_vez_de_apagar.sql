-- Desfaz 20270114090000_arquivar_em_vez_de_apagar.sql (etapa E181).
--
-- Fica em supabase/rollbacks, e nao em supabase/migrations, porque em migrations
-- ele viraria a proxima mudanca e anularia o arquivamento (regra do coordenador,
-- mural 8869: aconteceu no Fast #1388 e no Finance #1526).
--
-- RECUSA enquanto existir registro arquivado. Desfazer com dado arquivado nao
-- "volta atras": devolve a apagar, e um arquivado que ninguem mais enxerga
-- voltaria a ser candidato a exclusao. Nesse caso o caminho e desarquivar
-- (arquivado_em = null) ou apontar para o motivo, nunca remover a coluna.
--
-- ATENCAO ao aplicar: um RAISE EXCEPTION dentro de DO $ $ aborta so o bloco, e
-- o psql segue para as instrucoes seguintes e removeria as colunas mesmo tendo
-- recusado. Por isso este arquivo so pode ser aplicado com ON_ERROR_STOP=1
-- (psql -v ON_ERROR_STOP=1) ou dentro de uma transacao unica. Com isso o erro
-- do bloco aborta o arquivo inteiro e nada e alterado. As guardas abaixo usam
-- EXECUTE porque as colunas podem ja nao existir quando a tabela nunca as teve.

DO $$
DECLARE
  v_pedidos int := 0;
  v_solicitacoes int := 0;
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'pedidos' AND column_name = 'arquivado_em'
  ) THEN
    EXECUTE 'SELECT count(*) FROM public.pedidos WHERE arquivado_em IS NOT NULL' INTO v_pedidos;
  END IF;
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'solicitacoes' AND column_name = 'arquivado_em'
  ) THEN
    EXECUTE 'SELECT count(*) FROM public.solicitacoes WHERE arquivado_em IS NOT NULL' INTO v_solicitacoes;
  END IF;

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
