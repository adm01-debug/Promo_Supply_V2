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

-- Quem arquivou fica SEMPRE gravado pelo banco, em nome de quem chamou.
--
-- O valor enviado pelo cliente e ignorado de proposito. Antes eu so preenchia
-- quando vinha nulo; isso deixava mandar arquivado_por = <id de outra pessoa> e
-- arquivar em nome dela, e a trilha passaria a apontar para o inocente.
-- Fora de sessao (sem JWT) a coluna fica nula e a auditoria nao credita ninguem,
-- que e melhor do que creditar a pessoa errada.
CREATE OR REPLACE FUNCTION public.registrar_autor_do_arquivamento()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.arquivado_em IS NOT NULL THEN
      NEW.arquivado_por := auth.uid();
    ELSE
      NEW.arquivado_por := NULL;
    END IF;
  ELSIF NEW.arquivado_em IS DISTINCT FROM OLD.arquivado_em AND NEW.arquivado_em IS NOT NULL THEN
    NEW.arquivado_por := auth.uid();
  ELSE
    NEW.arquivado_por := OLD.arquivado_por;
  END IF;
  RETURN NEW;
END;
$$;

-- Funcao de gatilho nao e chamavel por visitante nem por PUBLIC. O gatilho
-- continua disparando para quem fez o UPDATE, porque o gatilho roda como tabela.
REVOKE ALL ON FUNCTION public.registrar_autor_do_arquivamento() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_pedidos_autor_arquivamento ON public.pedidos;
CREATE TRIGGER trg_pedidos_autor_arquivamento
  BEFORE INSERT OR UPDATE ON public.pedidos
  FOR EACH ROW EXECUTE FUNCTION public.registrar_autor_do_arquivamento();

DROP TRIGGER IF EXISTS trg_solicitacoes_autor_arquivamento ON public.solicitacoes;
CREATE TRIGGER trg_solicitacoes_autor_arquivamento
  BEFORE INSERT OR UPDATE ON public.solicitacoes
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

  -- A catraca que importa: visitante nao executa a funcao de gatilho.
  IF has_function_privilege('anon', 'public.registrar_autor_do_arquivamento()', 'EXECUTE') THEN
    RAISE EXCEPTION 'anon ainda executa registrar_autor_do_arquivamento';
  END IF;
  IF has_function_privilege('authenticated', 'public.registrar_autor_do_arquivamento()', 'EXECUTE') THEN
    RAISE EXCEPTION 'authenticated ainda executa registrar_autor_do_arquivamento';
  END IF;

  -- O autor e sobrescrito, nao aceito: o corpo da funcao precisa conter a
  -- atribuicao incondicional a auth.uid().
  IF position('NEW.arquivado_por := auth.uid();' IN pg_get_functiondef(
       'public.registrar_autor_do_arquivamento()'::regprocedure)) = 0 THEN
    RAISE EXCEPTION 'registrar_autor_do_arquivamento nao grava auth.uid()';
  END IF;
END;
$$;