-- ============================================================================
-- GRUPO DE PRODUCAO REAL NA SOLICITACAO + QUANTIDADE A COMPRAR NO SERVIDOR
-- (RB-069 e RB-070 do PLANO-REPLICACAO-BITRIX; MANUAL-v1.7 P18/P21/P22).
--
-- Causa (RB-069):
--   * O `receive-os-sync` grava TODA solicitacao com `tipo = 'material'`
--     (mapping.ts, buildSolicitacaoDraft). A tela converte `material` em
--     "PE LISO" (solicitacoesHelpers.ts, adaptToLegacyFormat), entao item
--     fabricado personalizado -- que no Bitrix tinha o campo GRUPO | PRODUCAO --
--     aparece como pronta-entrega liso para quem compra.
--   * O grupo de producao tem 4 valores (MANUAL P18, "Regra dos quatro
--     caminhos"): pronta-entrega liso, fabricado liso, fabricado personalizado
--     e gravacao externa. Os tres do Bitrix nao cobrem gravacao terceirizada.
--
-- Causa (RB-070):
--   * A sobra de compra so existia na TELA: `Math.ceil(quantidade * 1.02)` em
--     solicitacoesHelpers.ts. O banco guarda a quantidade vendida e nada mais;
--     quem le o banco (cotacao, OC, conferencia da triagem) nunca ve a
--     quantidade a comprar, e a OC manual nao tem de onde tira-la.
--   * Regra do dono (DEC-08, 06/12/2026; MANUAL P21/P22): +2% na maioria
--     (perdas de gravacao), +3% em vidro e porcelana, arredondado PARA CIMA em
--     peca inteira, com NO MINIMO 1 peca a mais quando ha gravacao. Vale tambem
--     quando a gravacao e externa (DD-44). "Vidro ou porcelana" vem do grupo de
--     material do produto, que o Promo Gifts V4 guarda e manda no item.
--
-- O que muda (uma migration, idempotente):
--   1. `solicitacoes.grupo_producao` (4 valores, null = legado/nao informado),
--      `solicitacoes.grupo_material` (grupo de material do Gifts) e
--      `solicitacoes.quantidade_compra` (vendida + sobra, calculada aqui).
--   2. `public.quantidade_a_comprar(text, integer, text, boolean)` -- funcao
--      IMMUTABLE, fonte unica da conta (banco e tela usam a MESMA regra).
--   3. Gatilho BEFORE INSERT OR UPDATE OF quantidade, grupo_material,
--      quantidade_compra em `solicitacoes`: calcula quando o chamador nao fixou
--      uma quantidade valida. `quantidade_compra` positiva e diferente da
--      vendida = decisao explicita do comprador (compra casada com estoque) e
--      NUNCA e sobrescrita; volta-la igual a vendida devolve o calculo ao banco.
--   4. Backfill das linhas existentes (todas com `quantidade_compra` null, o
--      que nao muda nenhum valor exibido hoje: a tela usa fallback).
--   5. Prova no fim: colunas, funcao pura, gatilho existente, conta certa e
--      nenhuma linha reescrita pelo backfill.
--
-- Fora do escopo (dependencia de outro sistema, nao se conserta aqui):
--   * O Champions ainda NAO manda `grupo_producao` nem `grupo_material` no
--     payload do `supply-dispatch` (RB-053); quando passar a mandar, o
--     `receive-os-sync` ja grava. Ate la o grupo fica preenchido no cadastro
--     manual e null no que vem do pedido.
--   * O catalogo (SKU, grupo de material) e do Promo Gifts V4.
--
-- Reversao: o gatilho e a funcao podem ser removidos; as colunas podem ficar
-- (a tela ignora o que nao existe no types.ts gerado).
-- ============================================================================

BEGIN;

-- 1. Colunas -----------------------------------------------------------------
ALTER TABLE public.solicitacoes
  ADD COLUMN IF NOT EXISTS grupo_producao text,
  ADD COLUMN IF NOT EXISTS grupo_material text,
  ADD COLUMN IF NOT EXISTS quantidade_compra integer;

DO $check$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
     WHERE conrelid = 'public.solicitacoes'::regclass
       AND conname = 'solicitacoes_grupo_producao_check'
  ) THEN
    ALTER TABLE public.solicitacoes
      ADD CONSTRAINT solicitacoes_grupo_producao_check
      CHECK (
        grupo_producao IS NULL
        OR grupo_producao IN (
          'pronta_entrega_liso', 'fabricado_liso',
          'fabricado_personalizado', 'gravacao_externa'
        )
      );
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
     WHERE conrelid = 'public.solicitacoes'::regclass
       AND conname = 'solicitacoes_quantidade_compra_check'
  ) THEN
    ALTER TABLE public.solicitacoes
      ADD CONSTRAINT solicitacoes_quantidade_compra_check
      CHECK (quantidade_compra IS NULL OR quantidade_compra > 0);
  END IF;
END $check$;

COMMENT ON COLUMN public.solicitacoes.grupo_producao IS
  'Grupo de producao do item (MANUAL P18): pronta_entrega_liso | fabricado_liso | fabricado_personalizado | gravacao_externa. Null = legado (solicitacao anterior a 21/12/2026) ou origem que ainda nao manda o grupo (Champions, RB-053).';
COMMENT ON COLUMN public.solicitacoes.grupo_material IS
  'Grupo de material do catalogo do Promo Gifts V4 (madeira, metais, tecidos, plastico flexivel/rigido, vidro, porcelana). Decide a sobra de +3% (vidro/porcelana) em vez de +2%. Null = nao veio.';
COMMENT ON COLUMN public.solicitacoes.quantidade_compra IS
  'Quantidade a comprar = quantidade vendida + sobra de perdas (2%, ou 3% em vidro/porcelana, minimo 1 peca a mais quando ha gravacao). Calculada por tg_solicitacao_quantidade_compra; valor diferente da vendida significa quantidade fixada pelo comprador.';

-- 2. Regra unica da sobra ----------------------------------------------------
-- IMMUTABLE: mesma entrada, mesma saida. A tela (adaptToLegacyFormat) usa a
-- mesma tabela de 2%/3% para o fallback das linhas antigas.
CREATE OR REPLACE FUNCTION public.quantidade_a_comprar(
  p_grupo_material text,
  p_quantidade integer,
  p_grupo_producao text DEFAULT NULL,
  p_tem_gravacao boolean DEFAULT NULL
)
RETURNS integer
LANGUAGE plpgsql
IMMUTABLE
PARALLEL SAFE
AS $fn$
DECLARE
  -- `translate` dobra acento sem depender de unaccent (que exige extensao) e
  -- `_` vira espaco para "plastico_flexivel" tambem casar.
  v_material text := lower(translate(coalesce(p_grupo_material, ''),
                     'áàâãäéèêëíìîïóòôõöúùûüçñÁÀÂÃÄÉÈÊËÍÌÎÏÓÒÔÕÖÚÙÛÜÇÑ',
                     'aaaaaeeeeiiiiooooouuuucnAAAAAEEEEIIIIOOOOOUUUUCN'));
  v_compra integer;
  v_minimo integer;
BEGIN
  IF p_quantidade IS NULL OR p_quantidade <= 0 THEN
    RETURN NULL;
  END IF;

  v_compra := ceil(
    p_quantidade * CASE
                     WHEN v_material LIKE '%vidro%' OR v_material LIKE '%porcelana%' THEN 1.03
                     ELSE 1.02
                   END
  )::integer;

  -- "Com no minimo 1 peca a mais quando ha gravacao" (MANUAL P21). Sem valor
  -- explicito, a gravacao e a gravacao externa (a tecnica so e conhecida na
  -- O.S., que chega depois da solicitacao).
  IF coalesce(p_tem_gravacao, p_grupo_producao = 'gravacao_externa') THEN
    v_minimo := p_quantidade + 1;
    IF v_compra < v_minimo THEN
      v_compra := v_minimo;
    END IF;
  END IF;

  RETURN v_compra;
END;
$fn$;

COMMENT ON FUNCTION public.quantidade_a_comprar(text, integer, text, boolean) IS
  'Quantidade a comprar a partir da vendida: +2% (perdas de gravacao) ou +3% quando o grupo de material e vidro/porcelana, arredondado para cima, no minimo 1 peca a mais quando ha gravacao (MANUAL P21/P22, DEC-08). Null quando a quantidade vendida nao e positiva.';

REVOKE ALL ON FUNCTION public.quantidade_a_comprar(text, integer, text, boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.quantidade_a_comprar(text, integer, text, boolean) TO authenticated, service_role;

-- 3. Gatilho: a conta mora no banco -----------------------------------------
CREATE OR REPLACE FUNCTION public.tg_solicitacao_quantidade_compra()
RETURNS trigger
LANGUAGE plpgsql
-- SECURITY DEFINER com search_path fixo: a funcao e' do gatilho (roda com o
-- dono da tabela) e o ALTER TABLE ... DISABLE TRIGGER nao pode depender do
-- search_path de quem inseriu. Sem EXECUTE para cliente (REVOKE abaixo).
SECURITY DEFINER
SET search_path = public, pg_temp
AS $fn$
BEGIN
  -- Quantidade fixada pelo comprador (positiva e diferente da vendida): a
  -- decisao e' dele, o gatilho nao opina. Igual a vendida = "volta ao calculo".
  -- Em UPDATE, a trava so vale quando o proprio UPDATE trouxe a coluna: se ele
  -- mudou `quantidade`/`grupo_material`, o valor guardado ficou velho e o
  -- calculo tem de rodar de novo (senao 200 pecas viram 204 de vidro em vez de
  -- 206).
  IF NEW.quantidade_compra IS NOT NULL
     AND NEW.quantidade_compra > 0
     AND NEW.quantidade_compra IS DISTINCT FROM NEW.quantidade
     AND (TG_OP = 'INSERT' OR NEW.quantidade_compra IS DISTINCT FROM OLD.quantidade_compra) THEN
    RETURN NEW;
  END IF;

  NEW.quantidade_compra := public.quantidade_a_comprar(
    NEW.grupo_material,
    NEW.quantidade,
    NEW.grupo_producao,
    NULL
  );
  RETURN NEW;
END;
$fn$;

REVOKE ALL ON FUNCTION public.tg_solicitacao_quantidade_compra() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_solicitacao_quantidade_compra ON public.solicitacoes;
CREATE TRIGGER trg_solicitacao_quantidade_compra
  BEFORE INSERT OR UPDATE OF quantidade, grupo_material, grupo_producao, quantidade_compra
  ON public.solicitacoes
  FOR EACH ROW EXECUTE FUNCTION public.tg_solicitacao_quantidade_compra();

-- 4. Backfill ---------------------------------------------------------------
-- O gatilho nao roda neste UPDATE (as tres colunas de entrada ficam iguais, mas
-- o SET nao toca nelas); a conta e feita aqui de forma explicita.
UPDATE public.solicitacoes
   SET quantidade_compra = public.quantidade_a_comprar(grupo_material, quantidade, grupo_producao, NULL)
 WHERE quantidade_compra IS NULL
   AND quantidade IS NOT NULL
   AND quantidade > 0;

-- 5. Prova ------------------------------------------------------------------
DO $prova$
DECLARE
  v_linhas integer;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns
                  WHERE table_schema = 'public' AND table_name = 'solicitacoes'
                    AND column_name = 'grupo_producao')
     OR NOT EXISTS (SELECT 1 FROM information_schema.columns
                     WHERE table_schema = 'public' AND table_name = 'solicitacoes'
                       AND column_name = 'grupo_material')
     OR NOT EXISTS (SELECT 1 FROM information_schema.columns
                     WHERE table_schema = 'public' AND table_name = 'solicitacoes'
                       AND column_name = 'quantidade_compra') THEN
    RAISE EXCEPTION 'grupo de producao: colunas em solicitacoes ausentes';
  END IF;

  IF (SELECT count(*) FROM pg_constraint
       WHERE conrelid = 'public.solicitacoes'::regclass
         AND conname IN ('solicitacoes_grupo_producao_check', 'solicitacoes_quantidade_compra_check')) <> 2 THEN
    RAISE EXCEPTION 'grupo de producao: CHECK de grupo/quantidade ausente';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_trigger
                  WHERE tgrelid = 'public.solicitacoes'::regclass
                    AND tgname = 'trg_solicitacao_quantidade_compra'
                    AND NOT tgisinternal) THEN
    RAISE EXCEPTION 'grupo de producao: gatilho trg_solicitacao_quantidade_compra ausente';
  END IF;

  IF has_function_privilege('authenticated', 'public.tg_solicitacao_quantidade_compra()', 'EXECUTE')
     OR has_function_privilege('anon', 'public.tg_solicitacao_quantidade_compra()', 'EXECUTE') THEN
    RAISE EXCEPTION 'grupo de producao: funcao do gatilho executavel por cliente';
  END IF;

  IF NOT EXISTS (
    SELECT 1
      FROM pg_proc p, unnest(p.proconfig) c
     WHERE p.oid = 'public.tg_solicitacao_quantidade_compra()'::regprocedure
       AND c LIKE 'search_path=%'
  ) THEN
    RAISE EXCEPTION 'grupo de producao: funcao do gatilho sem search_path';
  END IF;

  -- Conta: 100 lisos -> 102; 100 vidros -> 103; 100 porcelanas -> 103;
  -- 1 unidade -> 2 (minimo de 1 peca a mais); 10 vidros -> 11 (10,3 sobe a 11);
  -- gravacao externa explicita = mesmo +2% com o minimo.
  IF public.quantidade_a_comprar(NULL, 100) <> 102
     OR public.quantidade_a_comprar('vidro', 100) <> 103
     OR public.quantidade_a_comprar('Porcelana', 100) <> 103
     OR public.quantidade_a_comprar('vidro', 1) <> 2
     OR public.quantidade_a_comprar('plastico_flexivel', 1) <> 2
     OR public.quantidade_a_comprar(NULL, 100, 'gravacao_externa') <> 102
     OR public.quantidade_a_comprar(NULL, 1, 'gravacao_externa') <> 2
     OR public.quantidade_a_comprar('vidro', 10) <> 11
     OR public.quantidade_a_comprar('PLASTICO FLEXIVEL', 100) <> 102
     OR public.quantidade_a_comprar(NULL, 0) IS NOT NULL THEN
    RAISE EXCEPTION 'grupo de producao: conta de quantidade_a_comprar divergente da regra';
  END IF;

  SELECT count(*) INTO v_linhas
    FROM public.solicitacoes
   WHERE quantidade_compra IS NULL AND quantidade IS NOT NULL AND quantidade > 0;
  IF v_linhas > 0 THEN
    RAISE EXCEPTION 'grupo de producao: % solicitacoes sem quantidade_compra apos o backfill', v_linhas;
  END IF;

  RAISE NOTICE 'grupo de producao + quantidade a comprar aplicados.';
END $prova$;

COMMIT;