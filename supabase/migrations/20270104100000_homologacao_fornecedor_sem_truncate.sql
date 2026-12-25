-- As duas tabelas do checklist de homologacao de fornecedor nasceram com os
-- GRANTs default do Supabase (GRANT ALL TO authenticated) e por isso ficaram
-- com TRUNCATE para qualquer usuario logado.
--
-- Medido em producao (lmypcdfsrgfftzhxawao) em 25/12/2026:
--   select grantee, privilege_type from information_schema.role_table_grants
--    where table_name like 'fornecedor_homologacao%' and privilege_type='TRUNCATE';
--   -- authenticated em fornecedor_homologacao e fornecedor_homologacao_checklist
--
-- RLS nao se aplica a TRUNCATE: as 3 policies de cada tabela nao impedem que
-- `authenticated` esvazie a tabela inteira. E' a mesma brecha que a
-- 20261207280000_assinatura_e_logs_sem_escrita_livre.sql fechou em
-- signature_* e rate_limit_logs; estas duas entraram depois e ficaram de fora.
--
-- Revoga-se so o que ignora RLS ou nao e' usado pelo front (TRUNCATE, TRIGGER,
-- REFERENCES, MAINTAIN). SELECT/INSERT/UPDATE/DELETE continuam: sao as
-- operacoes que as policies de fato governam.
--
-- service_role (usado pelas edge functions e pelo kit de eventos) mantem tudo.
-- Reversao: docs/qa/reverts/20270104100000_homologacao_fornecedor_sem_truncate_revert.sql

REVOKE TRUNCATE, TRIGGER, REFERENCES, MAINTAIN
  ON public.fornecedor_homologacao FROM authenticated, anon;
REVOKE TRUNCATE, TRIGGER, REFERENCES, MAINTAIN
  ON public.fornecedor_homologacao_checklist FROM authenticated, anon;

DO $$
BEGIN
  IF has_table_privilege('authenticated', 'public.fornecedor_homologacao', 'TRUNCATE')
     OR has_table_privilege('authenticated', 'public.fornecedor_homologacao_checklist', 'TRUNCATE') THEN
    RAISE EXCEPTION 'authenticated ainda tem TRUNCATE nas tabelas de homologacao';
  END IF;
  -- O front continua podendo operar: a policy decide QUAIS linhas, nao se a operacao existe.
  IF NOT has_table_privilege('authenticated', 'public.fornecedor_homologacao', 'SELECT')
     OR NOT has_table_privilege('authenticated', 'public.fornecedor_homologacao', 'INSERT')
     OR NOT has_table_privilege('authenticated', 'public.fornecedor_homologacao', 'UPDATE')
     OR NOT has_table_privilege('authenticated', 'public.fornecedor_homologacao', 'DELETE') THEN
    RAISE EXCEPTION 'authenticated perdeu SELECT/INSERT/UPDATE/DELETE em fornecedor_homologacao';
  END IF;
END $$;
