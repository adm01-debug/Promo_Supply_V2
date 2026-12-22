-- Rollback de 20261228120000_solicitacoes_vendedor_e_personalizacao.sql (RB-071)
DROP INDEX IF EXISTS public.idx_solicitacoes_vendedor_email;

ALTER TABLE public.solicitacoes
  DROP CONSTRAINT IF EXISTS solicitacoes_vendedor_email_formato,
  DROP CONSTRAINT IF EXISTS solicitacoes_personalizacao_objeto,
  DROP COLUMN IF EXISTS personalizacao,
  DROP COLUMN IF EXISTS vendedor_email,
  DROP COLUMN IF EXISTS vendedor_nome;
