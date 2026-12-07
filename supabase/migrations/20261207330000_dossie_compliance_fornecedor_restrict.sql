-- Dossie de compliance do fornecedor deixa de ser apagado em cascata junto com o cadastro.
--
-- Causa: public.supplier_documents.fornecedor_id e public.qualification_history.fornecedor_id
-- referenciam public.fornecedores(id) com ON DELETE CASCADE. Um DELETE em fornecedores apagava
-- em silencio as certidoes de habilitacao (arquivo, validade, status de aprovacao, revisor) e a
-- trilha de qualificacao - a evidencia de homologacao que /qualificacao-fornecedores mostra.
-- A DB-04 (20261128130000) converteu as FKs de dinheiro e historico financeiro e nao listou
-- estas duas: foi lacuna, nao decisao.
--
-- Risco e latente: hoje nenhuma tela chama deleteFornecedor; so DELETE direto pela API (RLS
-- "Buyers coordinators admins can manage suppliers" permite) chegaria aqui.
--
-- DECISAO DO DONO (efeito): com RESTRICT, fornecedor que tem documento ou historico de
-- qualificacao deixa de poder ser excluido (23503) ate o dossie ser tratado; o caminho normal
-- passa a ser inativar (fornecedores.status = 'inativo' ou 'bloqueado').
--
-- Fora de proposito: public.supplier_qualification_scores (nota derivada, recalculada pelo
-- gatilho de supplier_documents; UNIQUE por fornecedor - RESTRICT travaria TODO fornecedor sem
-- ter evidencia a preservar), fornecedor_categorias e contact_notes (vinculos/anotacoes).
--
-- A constraint e localizada por (tabela, coluna, tabela alvo) em pg_constraint e o nome e
-- reaproveitado do banco, como na DB-04: nome presumido criaria uma 2a FK e deixaria a original
-- em CASCADE. Nao apaga nem le linha alguma; so troca a regra. ADD ... NOT VALID apenas se a
-- original estava NOT VALID. Idempotente: FK ja em RESTRICT e preservada.
--
-- Reversao: supabase/rollbacks/20261207330000_revert_dossie_compliance_fornecedor_restrict.sql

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
    IF to_regclass('public.' || r.tabela) IS NULL THEN
      RAISE EXCEPTION 'tabela ausente: public.%', r.tabela;
    END IF;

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
      RAISE NOTICE 'antes  : % | public.%.% | on delete = % | validada = %',
        c.conname, r.tabela, r.coluna, c.confdeltype, c.convalidated;

      IF c.confdeltype = 'r' THEN
        RAISE NOTICE 'ja em RESTRICT, preservada: %', c.conname;
        CONTINUE;
      END IF;

      EXECUTE format('ALTER TABLE public.%I DROP CONSTRAINT %I', r.tabela, c.conname);
      EXECUTE format(
        'ALTER TABLE public.%I ADD CONSTRAINT %I FOREIGN KEY (%I) REFERENCES public.%I(id) ON DELETE RESTRICT%s',
        r.tabela, c.conname, r.coluna, r.alvo,
        CASE WHEN c.convalidated THEN '' ELSE ' NOT VALID' END
      );
      RAISE NOTICE 'depois : % | public.%.% | on delete = r', c.conname, r.tabela, r.coluna;
    END LOOP;
  END LOOP;
END $$;

-- Prova: TODA FK de coluna unica dessas tabelas para fornecedores precisa estar em RESTRICT
-- (e existir ao menos uma); qualquer CASCADE remanescente derruba a transacao inteira.
DO $prova$
DECLARE
  r       RECORD;
  v_total int;
  v_fora  int;
BEGIN
  FOR r IN
    SELECT * FROM (VALUES
      ('supplier_documents',    'fornecedor_id', 'fornecedores'),
      ('qualification_history', 'fornecedor_id', 'fornecedores')
    ) AS t(tabela, coluna, alvo)
  LOOP
    SELECT count(*), count(*) FILTER (WHERE k.confdeltype <> 'r')
      INTO v_total, v_fora
      FROM pg_constraint k
      JOIN pg_attribute a
        ON a.attrelid = k.conrelid
       AND a.attnum   = k.conkey[1]
     WHERE k.contype   = 'f'
       AND k.conrelid  = ('public.' || r.tabela)::regclass
       AND k.confrelid = ('public.' || r.alvo)::regclass
       AND a.attname   = r.coluna
       AND array_length(k.conkey, 1) = 1;

    IF v_total = 0 THEN
      RAISE EXCEPTION 'verificacao falhou: public.%.% nao tem FK para public.%', r.tabela, r.coluna, r.alvo;
    END IF;
    IF v_fora > 0 THEN
      RAISE EXCEPTION 'verificacao falhou: public.%.% tem % FK(s) fora de RESTRICT', r.tabela, r.coluna, v_fora;
    END IF;

    RAISE NOTICE 'verificado: public.%.% -> RESTRICT (% FK)', r.tabela, r.coluna, v_total;
  END LOOP;
END $prova$;

COMMIT;
