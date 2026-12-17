-- Reproduz o minimo de producao para provar a funcao: `public.produtos` com as
-- colunas que a tela usa, os papeis do Supabase e 1500 linhas -- acima do corte
-- de 1000 do PostgREST, que e a razao de a funcao existir.
CREATE SCHEMA IF NOT EXISTS public;

DO $$
BEGIN
  IF to_regrole('anon') IS NULL THEN CREATE ROLE anon NOLOGIN; END IF;
  IF to_regrole('authenticated') IS NULL THEN CREATE ROLE authenticated NOLOGIN; END IF;
  IF to_regrole('service_role') IS NULL THEN CREATE ROLE service_role NOLOGIN; END IF;
END $$;

GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;

CREATE TABLE public.produtos (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id  uuid NOT NULL,
  tenant_id        uuid,
  codigo           text NOT NULL,
  nome             text NOT NULL,
  descricao        text,
  ativo            boolean NOT NULL DEFAULT true,
  preco_referencia numeric,
  preco_medio      numeric,
  categoria_id     uuid
);

GRANT SELECT ON public.produtos TO authenticated, service_role;

-- Organizacao principal: 1500 produtos (acima do corte de 1000 do PostgREST).
-- Os quatro numeros sao propositalmente DIFERENTES entre si, para que nenhuma
-- prova passe por coincidencia:
--  - total          = 1500
--  - ativos         = 1200  (i % 5 <> 0; 300 multiplos de 5 ficam inativos)
--  - com_referencia = 1125  (i % 4 <> 0; 375 multiplos de 4 ficam sem preco)
--  - preco_medio    = 155   (i <= 600, (i%30+1)*10; 20 ciclos de 30, media 155)
INSERT INTO public.produtos (organization_id, codigo, nome, descricao, ativo, preco_referencia, preco_medio)
SELECT
  '11111111-1111-1111-1111-111111111111'::uuid,
  'COD-' || lpad(i::text, 5, '0'),
  'Produto ' || lpad(i::text, 5, '0'),
  CASE WHEN i % 7 = 0 THEN 'brinde promocional' ELSE NULL END,
  (i % 5) <> 0,
  CASE WHEN i % 4 <> 0 THEN 12.50 ELSE NULL END,
  CASE WHEN i <= 600 THEN (i % 30 + 1) * 10 ELSE NULL END
FROM generate_series(1, 1500) AS i;

-- Segunda organizacao: a funcao nao pode somar as duas.
INSERT INTO public.produtos (organization_id, codigo, nome, ativo, preco_referencia, preco_medio)
SELECT
  '22222222-2222-2222-2222-222222222222'::uuid,
  'OUTRA-' || i, 'Outra ' || i, true, 99.00, 99.00
FROM generate_series(1, 40) AS i;
