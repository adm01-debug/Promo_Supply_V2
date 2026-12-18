-- Reversao da migration 20261207330000_dossie_compliance_fornecedor_restrict.sql.
--
-- Volta supplier_documents.fornecedor_id e qualification_history.fornecedor_id para
-- ON DELETE CASCADE (comportamento anterior). O nome da constraint e lido do banco e a FK so
-- e recriada quando esta em RESTRICT - rodar duas vezes nao faz nada na segunda.
--
-- Quando usar: so se o dono decidir que excluir fornecedor deve apagar o dossie de
-- compliance. Nao e caminho de rotina: com CASCADE o DELETE em fornecedores apaga certidoes
-- e historico de qualificacao sem aviso.

BEGIN;

DO $$
DECLARE
  r RECORD;
  c RECORD;
BEGIN
  FOR r IN
    SELECT * FROM (VALUES
      ('supplier_documents',    'fornecedor_id', 'fornecedores'),
      ('qualification_history', 'fornecedor_id', 'fornecedores')
    ) AS t(tabela, coluna, alvo)
  LOOP
    FOR c IN
      SELECT k.conname, k.confdeltype, k.convalidated
        FROM pg_constraint k
        JOIN pg_attribute a
          ON a.attrelid = k.conrelid
         AND a.attnum   = k.conkey[1]
       WHERE k.contype   = 'f'
         AND k.conrelid  = ('public.' || r.tabela)::regclass
         AND k.confrelid = ('public.' || r.alvo)::regclass
         AND a.attname   = r.coluna
         AND array_length(k.conkey, 1) = 1
    LOOP
      IF c.confdeltype = 'c' THEN
        RAISE NOTICE 'ja em CASCADE, preservada: %', c.conname;
        CONTINUE;
      END IF;

      RAISE NOTICE 'desfazendo: % | public.%.% | on delete = % -> c', c.conname, r.tabela, r.coluna, c.confdeltype;
      EXECUTE format('ALTER TABLE public.%I DROP CONSTRAINT %I', r.tabela, c.conname);
      EXECUTE format(
        'ALTER TABLE public.%I ADD CONSTRAINT %I FOREIGN KEY (%I) REFERENCES public.%I(id) ON DELETE CASCADE%s',
        r.tabela, c.conname, r.coluna, r.alvo,
        CASE WHEN c.convalidated THEN '' ELSE ' NOT VALID' END
      );
    END LOOP;
  END LOOP;
END $$;

COMMIT;
