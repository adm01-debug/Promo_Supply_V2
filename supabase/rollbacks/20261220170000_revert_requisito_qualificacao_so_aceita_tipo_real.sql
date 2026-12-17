-- Reverte 20261220170000_requisito_qualificacao_so_aceita_tipo_real.sql:
-- devolve o DEFAULT antigo (com os tipos 'fabricante' e 'distribuidor', que
-- `fornecedores_tipo_check` nao aceita) e tira o CHECK.
--
-- NAO desfaz a normalizacao das linhas: 'fabricante' virou 'nacional' e
-- 'distribuidor' virou 'local', e nao ha como saber quais linhas ja estavam
-- certas antes. Desfazer devolveria o buraco que faz o distribuidor nunca se
-- qualificar. Se o dono quiser mesmo voltar, a correcao e por linha, a mao.

ALTER TABLE public.qualification_requirements
  DROP CONSTRAINT IF EXISTS qualification_requirements_applies_to_types_check;

ALTER TABLE public.qualification_requirements
  ALTER COLUMN applies_to_types
  SET DEFAULT ARRAY['nacional'::text, 'internacional'::text, 'fabricante'::text, 'distribuidor'::text];

COMMENT ON COLUMN public.qualification_requirements.applies_to_types IS NULL;
