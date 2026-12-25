-- Reversao de 20270104100000_homologacao_fornecedor_sem_truncate.sql.
-- NAO fica em supabase/migrations/ de proposito: reabre a brecha de TRUNCATE.
GRANT TRUNCATE, TRIGGER, REFERENCES, MAINTAIN
  ON public.fornecedor_homologacao TO authenticated;
GRANT TRUNCATE, TRIGGER, REFERENCES, MAINTAIN
  ON public.fornecedor_homologacao_checklist TO authenticated;
