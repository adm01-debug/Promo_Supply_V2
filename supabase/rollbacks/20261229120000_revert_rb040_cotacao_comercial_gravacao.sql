-- Reversao do RB-040 (cotacao comercial e de gravacao).
-- NAO e aplicada automaticamente: fica fora de supabase/migrations/ de proposito.
-- Aplicar somente se a 20261229120000_rb040_cotacao_comercial_gravacao.sql precisar ser desfeita.
-- Apaga as cotacoes comercial/servico_gravacao antes de restaurar o NOT NULL de
-- solicitacao_id; guarde o conteudo dessas linhas antes de rodar, se houver.
-- TRANSACAO: recusa que nao para nao recusa. RAISE EXCEPTION dentro de DO
-- aborta so o bloco, e sem transacao o psql segue e executa os DROP da linha
-- seguinte (aconteceu: o desfazer "recusava" e apagava tudo do mesmo jeito).
-- Por isso este arquivo abre BEGIN e fecha COMMIT. Rode com
-- psql -v ON_ERROR_STOP=1 --single-transaction.
begin;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM public.cotacoes WHERE tipo <> 'material') THEN
    RAISE EXCEPTION 'rb040_rollback: existem cotacoes comercial/servico_gravacao; exporte e apague antes de reverter';
  END IF;
END $$;

DROP INDEX IF EXISTS public.idx_cotacoes_tipo_item;
ALTER TABLE public.cotacoes DROP CONSTRAINT IF EXISTS cotacoes_gravacao_exige_tecnica;
ALTER TABLE public.cotacoes DROP CONSTRAINT IF EXISTS cotacoes_comercial_exige_descricao;
ALTER TABLE public.cotacoes DROP CONSTRAINT IF EXISTS cotacoes_material_exige_solicitacao;
ALTER TABLE public.cotacoes DROP CONSTRAINT IF EXISTS cotacoes_tipo_check;
ALTER TABLE public.cotacoes ALTER COLUMN solicitacao_id SET NOT NULL;
ALTER TABLE public.cotacoes DROP COLUMN IF EXISTS tecnica_gravacao;
ALTER TABLE public.cotacoes DROP COLUMN IF EXISTS descricao_item;
ALTER TABLE public.cotacoes DROP COLUMN IF EXISTS tipo;

-- Restaura exatamente a versao de
-- 20261113122616_compra_completa_scores_e_status.sql.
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

commit;
