-- ============================================================================
-- MIGRATION: vendedor e personalizacao estruturada na solicitacao (RB-071)
--
-- Causa: o receptor receive-os-sync ja recebia do Promo Champions valor,
-- prazo, tecnica, cor, local e gravacoes do item, mas so gravava valor/prazo e
-- um resumo em texto dentro de `descricao`. Vendedor era descartado e a
-- personalizacao nao tinha forma estruturada para outros consumidores (ordem
-- de compra, eventos, filtros).
--
-- Correcao: tres colunas novas em public.solicitacoes:
--   vendedor_nome  - nome de quem fechou o pedido;
--   vendedor_email - e-mail do vendedor em minusculas (casa com profiles.email);
--   personalizacao - jsonb no formato:
--     { tecnica?, cor?, local?, quantidade_personalizada?,
--       gravacoes?: [{ tecnica?, local?, quantidade? }] }
--
-- A edge function receive-os-sync faz fallback (42703/PGRST204) e continua
-- gravando sem estas colunas enquanto a migration nao estiver aplicada.
-- Aditivo e idempotente; nao altera dados existentes.
-- Rollback: supabase/rollbacks/20261228120000_revert_solicitacoes_vendedor_e_personalizacao.sql
-- ============================================================================

ALTER TABLE public.solicitacoes
  ADD COLUMN IF NOT EXISTS vendedor_nome text,
  ADD COLUMN IF NOT EXISTS vendedor_email text,
  ADD COLUMN IF NOT EXISTS personalizacao jsonb;

COMMENT ON COLUMN public.solicitacoes.vendedor_nome IS
  'Nome do vendedor que fechou o pedido (RB-071; Promo Champions).';
COMMENT ON COLUMN public.solicitacoes.vendedor_email IS
  'E-mail do vendedor em minusculas (RB-071; Promo Champions).';
COMMENT ON COLUMN public.solicitacoes.personalizacao IS
  'Personalizacao estruturada do item (RB-071): tecnica, cor, local, quantidade_personalizada, gravacoes[].';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
     WHERE conname = 'solicitacoes_vendedor_email_formato'
       AND conrelid = 'public.solicitacoes'::regclass
  ) THEN
    ALTER TABLE public.solicitacoes
      ADD CONSTRAINT solicitacoes_vendedor_email_formato
      CHECK (vendedor_email IS NULL OR position('@' in vendedor_email) > 1);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
     WHERE conname = 'solicitacoes_personalizacao_objeto'
       AND conrelid = 'public.solicitacoes'::regclass
  ) THEN
    ALTER TABLE public.solicitacoes
      ADD CONSTRAINT solicitacoes_personalizacao_objeto
      CHECK (personalizacao IS NULL OR jsonb_typeof(personalizacao) = 'object');
  END IF;
END
$$;

CREATE INDEX IF NOT EXISTS idx_solicitacoes_vendedor_email
  ON public.solicitacoes (vendedor_email)
  WHERE vendedor_email IS NOT NULL;

-- Prova final (AGENTS.md): a migration so termina bem quando as tres colunas,
-- as duas constraints e o indice existem de fato.
DO $$
DECLARE
  faltando text[] := ARRAY[]::text[];
  coluna text;
BEGIN
  FOREACH coluna IN ARRAY ARRAY['vendedor_nome', 'vendedor_email', 'personalizacao'] LOOP
    IF NOT EXISTS (
      SELECT 1 FROM information_schema.columns
       WHERE table_schema = 'public'
         AND table_name = 'solicitacoes'
         AND column_name = coluna
    ) THEN
      faltando := array_append(faltando, format('coluna %s', coluna));
    END IF;
  END LOOP;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
     WHERE conname = 'solicitacoes_vendedor_email_formato'
       AND conrelid = 'public.solicitacoes'::regclass
  ) THEN
    faltando := array_append(faltando, 'constraint solicitacoes_vendedor_email_formato');
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
     WHERE conname = 'solicitacoes_personalizacao_objeto'
       AND conrelid = 'public.solicitacoes'::regclass
  ) THEN
    faltando := array_append(faltando, 'constraint solicitacoes_personalizacao_objeto');
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_class c
      JOIN pg_namespace n ON n.oid = c.relnamespace
     WHERE n.nspname = 'public'
       AND c.relname = 'idx_solicitacoes_vendedor_email'
       AND c.relkind = 'i'
  ) THEN
    faltando := array_append(faltando, 'indice idx_solicitacoes_vendedor_email');
  END IF;

  IF array_length(faltando, 1) IS NOT NULL THEN
    RAISE EXCEPTION 'migration 20261228120000 incompleta: falta %',
      array_to_string(faltando, ', ');
  END IF;
END
$$;
