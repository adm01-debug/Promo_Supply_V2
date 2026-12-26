-- fiscal_events e a trilha do que foi enviado a SEFAZ: so o servidor grava.
-- Antes, admin/coordinator/buyer/finance podiam inserir, alterar e apagar eventos direto pelo
-- navegador, forjando ou sumindo com uma manifestacao. Quem grava e a edge fiscal-orchestrator
-- (service_role); o app so le.
DROP POLICY IF EXISTS fiscal_events_escrita_ordem ON public.fiscal_events;
REVOKE INSERT, UPDATE, DELETE ON TABLE public.fiscal_events FROM PUBLIC, anon, authenticated;

DO $$
DECLARE
  papel text;
BEGIN
  FOREACH papel IN ARRAY ARRAY['anon', 'authenticated'] LOOP
    IF has_table_privilege(papel, 'public.fiscal_events', 'INSERT')
       OR has_table_privilege(papel, 'public.fiscal_events', 'UPDATE')
       OR has_table_privilege(papel, 'public.fiscal_events', 'DELETE') THEN
      RAISE EXCEPTION 'fiscal_events: % ainda consegue gravar', papel;
    END IF;
  END LOOP;
  IF NOT has_table_privilege('authenticated', 'public.fiscal_events', 'SELECT') THEN
    RAISE EXCEPTION 'fiscal_events: authenticated perdeu a leitura';
  END IF;
  IF NOT (has_table_privilege('service_role', 'public.fiscal_events', 'INSERT')
          AND has_table_privilege('service_role', 'public.fiscal_events', 'UPDATE')) THEN
    RAISE EXCEPTION 'fiscal_events: service_role perdeu a escrita';
  END IF;
END $$;
