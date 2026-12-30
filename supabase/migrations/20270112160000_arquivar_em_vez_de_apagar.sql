-- Etapa E181: arquivar em vez de apagar.
--
-- A acao em massa de pedidos e solicitacoes era `delete`. Apagar pedido levava
-- junto pedido_itens e receiving_checklists (CASCADE), deixava devolucoes sem
-- vinculo e apagava o motivo do cancelamento; apagar solicitacao deixava o
-- pedido emitido sem a origem (quem pediu, quem aprovou). Arquivar tira da
-- lista padrao sem perder nada e sem tocar em nenhum registro.

ALTER TABLE public.pedidos
  ADD COLUMN IF NOT EXISTS arquivado_em timestamptz,
  ADD COLUMN IF NOT EXISTS arquivado_por uuid;

ALTER TABLE public.solicitacoes
  ADD COLUMN IF NOT EXISTS arquivado_em timestamptz,
  ADD COLUMN IF NOT EXISTS arquivado_por uuid;

COMMENT ON COLUMN public.pedidos.arquivado_em IS
  'Quando o pedido foi arquivado. Nulo = na lista padrao. Arquivar nao apaga registro.';
COMMENT ON COLUMN public.solicitacoes.arquivado_em IS
  'Quando a solicitacao foi arquivada. Nulo = na lista padrao. Arquivar nao apaga registro.';

-- Quem arquivou fica gravado: a tela nao envia arquivado_por, o banco preenche.
CREATE OR REPLACE FUNCTION public.registrar_autor_do_arquivamento()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.arquivado_em IS DISTINCT FROM OLD.arquivado_em
     AND NEW.arquivado_em IS NOT NULL
     AND NEW.arquivado_por IS NULL THEN
    NEW.arquivado_por := auth.uid();
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.registrar_autor_do_arquivamento() FROM PUBLIC;

DROP TRIGGER IF EXISTS trg_pedidos_autor_arquivamento ON public.pedidos;
CREATE TRIGGER trg_pedidos_autor_arquivamento
  BEFORE UPDATE OF arquivado_em ON public.pedidos
  FOR EACH ROW EXECUTE FUNCTION public.registrar_autor_do_arquivamento();

DROP TRIGGER IF EXISTS trg_solicitacoes_autor_arquivamento ON public.solicitacoes;
CREATE TRIGGER trg_solicitacoes_autor_arquivamento
  BEFORE UPDATE OF arquivado_em ON public.solicitacoes
  FOR EACH ROW EXECUTE FUNCTION public.registrar_autor_do_arquivamento();

-- Lista padrao filtra arquivado_em IS NULL: indice parcial para nao varrer a tabela.
CREATE INDEX IF NOT EXISTS idx_pedidos_abertos
  ON public.pedidos (organization_id, created_at DESC)
  WHERE arquivado_em IS NULL;

CREATE INDEX IF NOT EXISTS idx_solicitacoes_abertas
  ON public.solicitacoes (organization_id, created_at DESC)
  WHERE arquivado_em IS NULL;

-- Prova: arquivar nao pode virar exclusao disfarcada.
DO $$
DECLARE
  v_ok int;
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'pedidos' AND column_name = 'arquivado_em'
  ) THEN
    RAISE EXCEPTION 'pedidos.arquivado_em nao foi criada';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'solicitacoes' AND column_name = 'arquivado_em'
  ) THEN
    RAISE EXCEPTION 'solicitacoes.arquivado_em nao foi criada';
  END IF;

  SELECT count(*) INTO v_ok
  FROM pg_trigger
  WHERE tgname IN ('trg_pedidos_autor_arquivamento', 'trg_solicitacoes_autor_arquivamento')
    AND NOT tgisinternal;
  IF v_ok <> 2 THEN
    RAISE EXCEPTION 'esperava 2 triggers de autor do arquivamento, achei %', v_ok;
  END IF;
END;
$$;