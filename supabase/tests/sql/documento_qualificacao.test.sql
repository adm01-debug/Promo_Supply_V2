-- Provas de 20261220150000: o comprador le SO documento de qualificacao da
-- propria empresa. Rodado depois da migration, com RLS ligada.
\set ON_ERROR_STOP on

-- Comprador da empresa A
SELECT set_config('teste.uid','bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb',false);
SET ROLE authenticated;

DO $$
DECLARE v int;
BEGIN
  SELECT count(*) INTO v FROM storage.objects
   WHERE bucket_id='documentos' AND name LIKE '%/qualificacao/%';
  IF v <> 2 THEN
    RAISE EXCEPTION 'prova 1 falhou: comprador A deveria ler 2 documentos de qualificacao, leu %', v;
  END IF;

  SELECT count(*) INTO v FROM storage.objects WHERE name LIKE '%/contratos/%';
  IF v <> 0 THEN
    RAISE EXCEPTION 'prova 2 falhou: a policy vazou contrato (% objeto(s))', v;
  END IF;

  SELECT count(*) INTO v FROM storage.objects WHERE name LIKE '%/devolucoes/%';
  IF v <> 0 THEN
    RAISE EXCEPTION 'prova 3 falhou: a policy vazou devolucao (% objeto(s))', v;
  END IF;

  SELECT count(*) INTO v FROM storage.objects
   WHERE name LIKE '22222222-2222-2222-2222-222222222222/%';
  IF v <> 0 THEN
    RAISE EXCEPTION 'prova 4 falhou: a policy vazou arquivo da empresa B (% objeto(s))', v;
  END IF;

  SELECT count(*) INTO v FROM storage.objects WHERE bucket_id='comprovantes';
  IF v <> 0 THEN
    RAISE EXCEPTION 'prova 5 falhou: a policy alcancou o bucket comprovantes (% objeto(s))', v;
  END IF;
END
$$;
RESET ROLE;

-- Comprador da empresa B: so ve o proprio arquivo, pela nova policy
SELECT set_config('teste.uid','cccccccc-cccc-cccc-cccc-cccccccccccc',false);
SET ROLE authenticated;
DO $$
DECLARE v int;
BEGIN
  SELECT count(*) INTO v FROM storage.objects
   WHERE bucket_id='documentos' AND name LIKE '%/qualificacao/%';
  IF v <> 1 THEN
    RAISE EXCEPTION 'prova 6 falhou: comprador B deveria ler 1 documento (o da empresa dele), leu %', v;
  END IF;
END
$$;
RESET ROLE;

-- Coordenador continua lendo tudo da empresa dele pela policy antiga
SELECT set_config('teste.uid','aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',false);
SET ROLE authenticated;
DO $$
DECLARE v int;
BEGIN
  SELECT count(*) INTO v FROM storage.objects WHERE bucket_id='documentos';
  IF v <> 4 THEN
    RAISE EXCEPTION 'prova 7 falhou: coordenador A deveria ler os 4 arquivos da empresa, leu %', v;
  END IF;
END
$$;
RESET ROLE;

\echo 'documento de qualificacao: provas SQL OK'
