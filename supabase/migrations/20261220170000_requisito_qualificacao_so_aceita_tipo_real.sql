-- ============================================================================
-- `qualification_requirements.applies_to_types` so aceita tipo de fornecedor
-- QUE EXISTE — e o distribuidor volta a ser avaliado.
--
-- DEFEITO (medido no banco ao vivo, snapshot 17/12/2026 07:08 UTC)
-- A coluna tem este DEFAULT em producao:
--   ARRAY['nacional','internacional','fabricante','distribuidor']
-- (docs/contexto/supabase/tables/public/qualification_requirements.md, coluna 7)
--
-- Mas `fornecedores.tipo` so aceita tres valores:
--   CHECK (tipo = ANY (ARRAY['nacional','internacional','local']))
-- (fornecedores_tipo_check, docs/contexto/supabase/tables/public/fornecedores.md)
--
-- Ou seja: 'fabricante' e 'distribuidor' NAO EXISTEM como tipo de fornecedor, e
-- 'local' — que existe, e e o DISTRIBUIDOR na tela (Fornecedores.tsx:88-90
-- traduz local -> DISTRIBUIDORA) — ficou de fora do default.
--
-- CONSEQUENCIA, no calculo da nota:
-- `public.calculate_supplier_qualification_score` soma o peso dos requisitos com
--   v_supplier_type = ANY(applies_to_types)
-- Para fornecedor de tipo 'local', nenhum requisito criado com o default casa,
-- entao v_total_weight = 0, o `IF v_total_weight > 0` nao entra e
-- v_document_score fica 0. Como a nota final e
--   0.5*documento + 0.3*conformidade + 0.2*validade
-- o teto do distribuidor vira 50, e o status exige >= 70 para
-- 'partially_qualified' e >= 100 para 'qualified'. DISTRIBUIDOR NUNCA SE
-- QUALIFICA, por mais documento aprovado que entregue. A falha e silenciosa:
-- nenhuma tela mostrava a que tipos o requisito se aplica.
--
-- O QUE MUDA
--   1. DEFAULT passa a ser ARRAY['nacional','internacional','local'].
--   2. Linhas existentes sao normalizadas: 'fabricante' -> 'nacional' e
--      'distribuidor' -> 'local' (a traducao que a propria tela usa), sem
--      duplicar, e qualquer valor fora dos tres sai.
--   3. CHECK novo impede o valor fantasma de voltar e impede array vazio
--      (array vazio nunca casa com tipo nenhum: seria o mesmo buraco).
--   4. COMMENT ON COLUMN avisa que NULL/vazio nao conta na nota.
--
-- SOBRE OS DADOS: o UPDATE do item 2 nao apaga linha nenhuma; so corrige o
-- conteudo do array. Ele MUDA A NOTA de fornecedor 'local' na proxima vez que o
-- gatilho recalcular (ele roda em INSERT/UPDATE/DELETE de supplier_documents) —
-- que e exatamente o conserto. Nao forco recalculo global aqui: mudar nota de
-- fornecedor em massa e decisao do dono.
--
-- Idempotente: SET DEFAULT, UPDATE condicionado, DROP CONSTRAINT IF EXISTS antes
-- do ADD. Termina com bloco DO que reprova o apply se algo faltar.
--
-- AUTORIZACAO DO DONO (citada na integra, pedido de 17/12/2026):
--   "Você está autorizado por mim o dono do negócio a criar e implementar todos
--    as melhorias e correções em qualquer local do projeto (Schemas, tabelas,
--    colunas, PKs, FKs, índices e constraints. Views e materialized views,
--    incluindo suas dependências. Funções, argumentos, permissões e SECURITY
--    DEFINER. Triggers e as funções acionadas por eles. Dependências entre
--    objetos, por exemplo função → tabela ou view → tabela. RLS: estado
--    habilitado, políticas, operações, roles e grants e demais funcionalidades
--    e funções que descobrir)"
-- Atencao, dono: esta migration altera o DEFAULT de uma coluna, adiciona um
-- CHECK e CORRIGE O CONTEUDO de linhas existentes de
-- `qualification_requirements` em producao. Nenhuma linha e apagada.
-- ============================================================================

-- 1. Default com os tres tipos que `fornecedores_tipo_check` aceita.
ALTER TABLE public.qualification_requirements
  ALTER COLUMN applies_to_types
  SET DEFAULT ARRAY['nacional'::text, 'internacional'::text, 'local'::text];

-- 2. Normaliza o que ja esta gravado, usando a mesma traducao da tela.
UPDATE public.qualification_requirements r
   SET applies_to_types = (
     SELECT array_agg(DISTINCT t ORDER BY t)
       FROM (
         SELECT CASE elem
                  WHEN 'fabricante'   THEN 'nacional'
                  WHEN 'distribuidor' THEN 'local'
                  ELSE elem
                END AS t
           FROM unnest(r.applies_to_types) AS elem
       ) AS traduzido
      WHERE t IN ('nacional', 'internacional', 'local')
   )
 WHERE r.applies_to_types IS NOT NULL
   AND NOT (r.applies_to_types <@ ARRAY['nacional'::text, 'internacional'::text, 'local'::text]);

-- 3. Trava o valor fantasma e o array vazio.
ALTER TABLE public.qualification_requirements
  DROP CONSTRAINT IF EXISTS qualification_requirements_applies_to_types_check;
ALTER TABLE public.qualification_requirements
  ADD CONSTRAINT qualification_requirements_applies_to_types_check
  CHECK (
    applies_to_types IS NULL
    OR (
      -- coalesce porque array_length de array vazio e NULL, nao 0, e CHECK que
      -- resulta em NULL PASSA: sem isso o array vazio entrava.
      coalesce(array_length(applies_to_types, 1), 0) >= 1
      AND applies_to_types <@ ARRAY['nacional'::text, 'internacional'::text, 'local'::text]
    )
  );

COMMENT ON COLUMN public.qualification_requirements.applies_to_types IS
  'Tipos de fornecedor a que o requisito se aplica. So os tres valores de fornecedores_tipo_check: nacional, internacional, local (local = DISTRIBUIDORA na tela). NULL nao casa com tipo nenhum em calculate_supplier_qualification_score (v_supplier_type = ANY(applies_to_types)), entao requisito com NULL nao entra na nota de ninguem.';

DO $prova$
DECLARE
  v_default text;
  v_sobrou int;
  v_check boolean;
BEGIN
  SELECT pg_get_expr(d.adbin, d.adrelid) INTO v_default
    FROM pg_attrdef d
    JOIN pg_attribute a ON a.attrelid = d.adrelid AND a.attnum = d.adnum
   WHERE d.adrelid = 'public.qualification_requirements'::regclass
     AND a.attname = 'applies_to_types';

  IF v_default IS NULL OR v_default LIKE '%fabricante%' OR v_default LIKE '%distribuidor%' THEN
    RAISE EXCEPTION 'applies_to_types ainda tem tipo inexistente no default: %', v_default;
  END IF;
  IF v_default NOT LIKE '%local%' THEN
    RAISE EXCEPTION 'applies_to_types nao passou a incluir local (o distribuidor seguiria fora da nota): %', v_default;
  END IF;

  SELECT count(*) INTO v_sobrou
    FROM public.qualification_requirements
   WHERE applies_to_types IS NOT NULL
     AND NOT (applies_to_types <@ ARRAY['nacional'::text, 'internacional'::text, 'local'::text]);
  IF v_sobrou > 0 THEN
    RAISE EXCEPTION 'sobraram % requisito(s) com tipo de fornecedor inexistente', v_sobrou;
  END IF;

  SELECT EXISTS (
    SELECT 1 FROM pg_constraint
     WHERE conrelid = 'public.qualification_requirements'::regclass
       AND conname = 'qualification_requirements_applies_to_types_check'
       AND convalidated
  ) INTO v_check;
  IF NOT v_check THEN
    RAISE EXCEPTION 'o CHECK de applies_to_types nao foi criado/validado: o tipo fantasma pode voltar';
  END IF;

  RAISE NOTICE 'OK: applies_to_types so aceita nacional/internacional/local; nenhuma linha fora; CHECK no lugar.';
END
$prova$;
