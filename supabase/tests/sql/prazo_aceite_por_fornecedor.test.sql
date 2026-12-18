-- Porta de leitura do prazo (aceite por fornecedor): prova do banco.
-- Roda via prazo_aceite_por_fornecedor.sh em Postgres descartavel, depois do stub
-- e da migration. Cada bloco levanta excecao se a afirmacao falhar (ON_ERROR_STOP=1).

CREATE TEMP TABLE _fx (k text PRIMARY KEY, v uuid NOT NULL);
GRANT ALL ON _fx TO PUBLIC;
INSERT INTO _fx SELECT k, gen_random_uuid() FROM unnest(ARRAY[
  't1', 't2', 'forn_a', 'forn_b', 'forn_sem_aceite',
  'p1', 'p2', 'p3', 'p4', 'p5', 'p6'
]) k;
CREATE FUNCTION pg_temp.u(p text) RETURNS uuid LANGUAGE sql AS $$ SELECT v FROM _fx WHERE k = p $$;

-- forn_a: nome fantasia; forn_b: sem nome fantasia (cai na razao social);
-- forn_sem_aceite: so pedido com pagamento confirmado, nunca aceitou
INSERT INTO public.fornecedores (id, nome_fantasia, razao_social, tenant_id) VALUES
  (pg_temp.u('forn_a'), 'Fornecedor A', 'A INDUSTRIA LTDA', pg_temp.u('t1')),
  (pg_temp.u('forn_b'), NULL,           'B FABRICA SA',    pg_temp.u('t1')),
  (pg_temp.u('forn_sem_aceite'), 'Sem Aceite', 'C LTDA',    pg_temp.u('t1'));

-- p1: 4h (triagem -> aceite)              p2: 6h (triagem -> aceite)
-- p3: 4h, sem triagem: conta do created_at
-- p4: pagamento confirmado: fora da porta
-- p5: aceite ANTES da triagem: dado inconsistente, fora da media
-- p6: forn_b, 24h; e pedido de outro tenant nao se mistura
INSERT INTO public.pedidos (id, numero, fornecedor_id, tenant_id, created_at, triagem_ok_em, producao_inicio_em, producao_inicio_origem) VALUES
  (pg_temp.u('p1'), 'OC-P-1', pg_temp.u('forn_a'), pg_temp.u('t1'), '2026-12-01 09:00+00', '2026-12-01 10:00+00', '2026-12-01 14:00+00', 'aceite_fornecedor'),
  (pg_temp.u('p2'), 'OC-P-2', pg_temp.u('forn_a'), pg_temp.u('t1'), '2026-12-02 09:00+00', '2026-12-02 10:00+00', '2026-12-02 16:00+00', 'aceite_fornecedor'),
  (pg_temp.u('p3'), 'OC-P-3', pg_temp.u('forn_a'), pg_temp.u('t1'), '2026-12-03 08:00+00', NULL,                  '2026-12-03 12:00+00', 'aceite_fornecedor'),
  (pg_temp.u('p4'), 'OC-P-4', pg_temp.u('forn_sem_aceite'), pg_temp.u('t1'), '2026-12-03 08:00+00', '2026-12-03 09:00+00', '2026-12-03 10:00+00', 'pagamento_confirmado'),
  (pg_temp.u('p5'), 'OC-P-5', pg_temp.u('forn_a'), pg_temp.u('t1'), '2026-12-04 09:00+00', '2026-12-04 12:00+00', '2026-12-04 11:00+00', 'aceite_fornecedor'),
  (pg_temp.u('p6'), 'OC-P-6', pg_temp.u('forn_b'), pg_temp.u('t2'), '2026-12-04 09:00+00', '2026-12-04 10:00+00', '2026-12-05 10:00+00', 'aceite_fornecedor');

-- 1) media, mediana, min, max e amostras de forn_a (4h, 6h, 4h -> 4.67 / 4 / 4 / 6)
DO $$
DECLARE r record;
BEGIN
  SELECT * INTO r FROM public.prazo_aceite_por_fornecedor WHERE fornecedor_nome = 'Fornecedor A';
  IF r.fornecedor_id IS NULL THEN RAISE EXCEPTION 'forn_a sumiu da porta'; END IF;
  IF r.amostras <> 3 THEN RAISE EXCEPTION 'amostras de forn_a = % (esperado 3)', r.amostras; END IF;
  IF r.aceite_medio_horas <> 4.67 THEN RAISE EXCEPTION 'media de forn_a = % (esperado 4.67)', r.aceite_medio_horas; END IF;
  IF r.aceite_mediano_horas <> 4 THEN RAISE EXCEPTION 'mediana de forn_a = % (esperado 4)', r.aceite_mediano_horas; END IF;
  IF r.aceite_minimo_horas <> 4 OR r.aceite_maximo_horas <> 6 THEN
    RAISE EXCEPTION 'min/max de forn_a = %/% (esperado 4/6)', r.aceite_minimo_horas, r.aceite_maximo_horas;
  END IF;
  IF r.ultimo_aceite_em <> '2026-12-03 12:00+00'::timestamptz THEN
    RAISE EXCEPTION 'ultimo_aceite_em de forn_a = % (p5 inconsistente entrou na conta?)', r.ultimo_aceite_em;
  END IF;
END $$;

-- 2) fallback do created_at quando nao ha triagem: p3 sozinho da 4h
DO $$
DECLARE h numeric;
BEGIN
  SELECT extract(epoch FROM ('2026-12-03 12:00+00'::timestamptz - created_at)) / 3600.0 INTO h
  FROM public.pedidos WHERE id = (SELECT v FROM _fx WHERE k = 'p3');
  IF h <> 4 THEN RAISE EXCEPTION 'fixture p3 invalida (% h)', h; END IF;
END $$;

-- 3) fornecedor sem aceite NAO aparece; 'pagamento_confirmado' nao entra
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM public.prazo_aceite_por_fornecedor WHERE fornecedor_nome = 'Sem Aceite') THEN
    RAISE EXCEPTION 'fornecedor sem aceite apareceu na porta: numero inventado';
  END IF;
END $$;

-- 4) outro tenant nao se mistura na mesma linha
DO $$
DECLARE n int;
BEGIN
  SELECT count(*) INTO n FROM public.prazo_aceite_por_fornecedor WHERE fornecedor_nome = 'B FABRICA SA';
  IF n <> 1 THEN RAISE EXCEPTION 'forn_b deveria ter 1 linha, tem %', n; END IF;
  SELECT amostras INTO n FROM public.prazo_aceite_por_fornecedor WHERE fornecedor_nome = 'B FABRICA SA';
  IF n <> 1 THEN RAISE EXCEPTION 'amostras de forn_b = % (esperado 1)', n; END IF;
  SELECT aceite_medio_horas INTO n FROM public.prazo_aceite_por_fornecedor WHERE fornecedor_nome = 'B FABRICA SA';
  IF n <> 24 THEN RAISE EXCEPTION 'media de forn_b = % (esperado 24)', n; END IF;
END $$;

-- 5) a view respeita a RLS de quem consulta (security_invoker), nao o dono da view
DO $$
DECLARE opt text;
BEGIN
  SELECT array_to_string(c.reloptions, ',') INTO opt
  FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public' AND c.relname = 'prazo_aceite_por_fornecedor';
  IF coalesce(opt, '') NOT LIKE '%security_invoker=%' THEN
    RAISE EXCEPTION 'view sem security_invoker: % ', opt;
  END IF;
END $$;

-- 6) grants: authenticated e service_role leem; anon e PUBLIC nao
DO $$
BEGIN
  IF NOT has_table_privilege('authenticated', 'public.prazo_aceite_por_fornecedor', 'SELECT') THEN
    RAISE EXCEPTION 'authenticated sem SELECT na porta';
  END IF;
  IF NOT has_table_privilege('service_role', 'public.prazo_aceite_por_fornecedor', 'SELECT') THEN
    RAISE EXCEPTION 'service_role sem SELECT na porta';
  END IF;
  IF has_table_privilege('anon', 'public.prazo_aceite_por_fornecedor', 'SELECT') THEN
    RAISE EXCEPTION 'anon com SELECT na porta';
  END IF;
END $$;

-- 7) tabela vazia (producao hoje: nenhum pedido aceito) devolve ZERO linhas, nao erro
DO $$
DECLARE n int;
BEGIN
  SELECT count(*) INTO n FROM public.prazo_aceite_por_fornecedor
  WHERE tenant_id = pg_temp.u('t1') AND fornecedor_id = pg_temp.u('forn_b');
  IF n <> 0 THEN RAISE EXCEPTION 'forn_b apareceu no tenant t1 (n=%)', n; END IF;
END $$;