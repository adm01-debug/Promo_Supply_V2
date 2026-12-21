-- RB-040 (PLANO-REPLICACAO-BITRIX, Supply): cotacao comercial e de gravacao.
--
-- Causa: toda cotacao nasce presa a uma solicitacao de material
-- (`cotacoes.solicitacao_id` NOT NULL + `solicitacoes.tipo` limitado a
-- material/equipamento), entao "Cotacoes Comercial" (2018) e "Cotacao
-- Gravacao" (2034) -- as duas SPAs do Bitrix, N2-103/N2-101 -- nao tinham
-- por onde entrar no Supply. O fornecedor perguntava preco no WhatsApp e o
-- resultado ficava fora do sistema: sem ranking, sem historico, sem rastro.
--
-- O que muda:
--   1. `cotacoes.tipo`: material (default, comportamento atual intacto),
--      comercial (produto fora do catalogo) ou servico_gravacao (gravadora,
--      quando a tecnica nao esta cadastrada).
--   2. `solicitacao_id` passa a aceitar NULL -- so quando o tipo NAO e
--      material. Cotacao de material continua obrigatoriamente presa a uma
--      solicitacao (check `cotacoes_material_exige_solicitacao`).
--   3. `descricao_item` (produto cotado no comercial / peca na gravacao) e
--      `tecnica_gravacao` (agrupamento do historico por tecnica).
--
-- Idempotente. Rollback em `supabase/rollbacks/20261229120000_revert_rb040_cotacao_comercial_gravacao.sql`.

ALTER TABLE public.cotacoes
  ADD COLUMN IF NOT EXISTS tipo text NOT NULL DEFAULT 'material',
  ADD COLUMN IF NOT EXISTS descricao_item text,
  ADD COLUMN IF NOT EXISTS tecnica_gravacao text;

ALTER TABLE public.cotacoes ALTER COLUMN solicitacao_id DROP NOT NULL;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'cotacoes_tipo_check') THEN
    ALTER TABLE public.cotacoes
      ADD CONSTRAINT cotacoes_tipo_check
      CHECK (tipo IN ('material', 'comercial', 'servico_gravacao'));
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'cotacoes_material_exige_solicitacao') THEN
    ALTER TABLE public.cotacoes
      ADD CONSTRAINT cotacoes_material_exige_solicitacao
      CHECK (tipo <> 'material' OR solicitacao_id IS NOT NULL);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'cotacoes_comercial_exige_descricao') THEN
    ALTER TABLE public.cotacoes
      ADD CONSTRAINT cotacoes_comercial_exige_descricao
      CHECK (tipo <> 'comercial' OR nullif(btrim(descricao_item), '') IS NOT NULL);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'cotacoes_gravacao_exige_tecnica') THEN
    ALTER TABLE public.cotacoes
      ADD CONSTRAINT cotacoes_gravacao_exige_tecnica
      CHECK (tipo <> 'servico_gravacao' OR nullif(btrim(tecnica_gravacao), '') IS NOT NULL);
  END IF;
END $$;

-- O calculo de score compara com as concorrentes da MESMA solicitacao. Sem
-- solicitacao (comercial/gravacao) esse escopo nao existe, e o INSERT quebrava
-- com NOT NULL do `score_total` -- logo nenhuma cotacao comercial entrava.
CREATE OR REPLACE FUNCTION public.calculate_cotacao_scores()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
    v_min_total NUMERIC;
    v_max_total NUMERIC;
    v_min_prazo NUMERIC;
    v_max_prazo NUMERIC;
    v_weights_preco NUMERIC := 0.6;
    v_weights_prazo NUMERIC := 0.2;
    v_weights_qualidade NUMERIC := 0.2;
BEGIN
    IF NEW.solicitacao_id IS NULL THEN
        -- Sem grupo de comparacao: nota neutra, ranking fica com a tela (RB-040).
        NEW.score_preco := 100;
        NEW.score_prazo := 100;
        NEW.score_qualidade := COALESCE(NEW.score_qualidade, 80);
        NEW.score_total := 100;
        RETURN NEW;
    END IF;

    SELECT MIN(x.valor_total), MAX(x.valor_total), MIN(x.prazo_entrega), MAX(x.prazo_entrega)
    INTO v_min_total, v_max_total, v_min_prazo, v_max_prazo
    FROM (
        SELECT c.valor_total, c.prazo_entrega::numeric AS prazo_entrega
        FROM public.cotacoes c
        WHERE c.solicitacao_id = NEW.solicitacao_id
          AND c.id IS DISTINCT FROM NEW.id
        UNION ALL
        SELECT NEW.valor_total, NEW.prazo_entrega::numeric
    ) x;

    NEW.score_preco := CASE
        WHEN NEW.valor_total IS NULL THEN NULL
        WHEN v_max_total = v_min_total THEN 100
        ELSE ROUND((1 - (NEW.valor_total - v_min_total) / (v_max_total - v_min_total)) * 100, 2)
    END;

    NEW.score_prazo := CASE
        WHEN NEW.prazo_entrega IS NULL THEN NULL
        WHEN v_max_prazo = v_min_prazo THEN 100
        ELSE ROUND((1 - (NEW.prazo_entrega - v_min_prazo) / (v_max_prazo - v_min_prazo)) * 100, 2)
    END;

    IF NEW.score_qualidade IS NULL THEN
        NEW.score_qualidade := 80;
    END IF;

    NEW.score_total := ROUND((NEW.score_preco * v_weights_preco) +
                             (NEW.score_prazo * v_weights_prazo) +
                             (NEW.score_qualidade * v_weights_qualidade), 2);

    RETURN NEW;
END;
$function$;

CREATE INDEX IF NOT EXISTS idx_cotacoes_tipo_item
  ON public.cotacoes (organization_id, tipo, lower(btrim(coalesce(descricao_item, tecnica_gravacao))))
  WHERE tipo <> 'material';

-- Comentario de coluna = SSOT do vocabulario (a tela valida pelo mesmo enum).
COMMENT ON COLUMN public.cotacoes.tipo IS 'RB-040: material | comercial | servico_gravacao';
COMMENT ON COLUMN public.cotacoes.descricao_item IS 'RB-040: produto fora do catalogo (comercial) ou peca gravada (servico_gravacao)';
COMMENT ON COLUMN public.cotacoes.tecnica_gravacao IS 'RB-040: tecnica da gravadora; agrupa o historico por gravacao';
