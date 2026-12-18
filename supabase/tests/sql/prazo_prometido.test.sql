-- Prova da RPC `registrar_prazo_prometido` (pedido.prazo_iniciado v1, dono Champions).
-- Cada bloco levanta excecao se a regra nao valer; psql com ON_ERROR_STOP=1 reprova o script.
\set QUIET on
SET client_min_messages = warning;

INSERT INTO public.pedidos (id, tenant_id, numero, status, data_previsao)
VALUES
  ('11111111-1111-4111-8111-111111111111', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'OC-0001', 'aberto', NULL),
  ('22222222-2222-4222-8222-222222222222', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'OC-0002', 'aberto', '2027-02-01');

-- 1) Prazo chega e a data prometida entra na OC (data_previsao).
WITH r AS (
  SELECT public.registrar_prazo_prometido(
    'e0000000-0000-4000-8000-000000000001'::uuid,
    'champions',
    '2026-12-15T14:00:00Z'::timestamptz,
    '{"supply_pedido_compra_id":"11111111-1111-4111-8111-111111111111","champions_pedido_id":"10888"}'::jsonb,
    '{"contagem_iniciada_em":"2026-12-15T14:00:00Z","entrega_prometida_ate":"2027-01-20","despacho_limite_sugerido":"2027-01-12","prioridade":"prioridade","dias_uteis_prometidos":25}'::jsonb
  ) AS resp
)
SELECT
  CASE WHEN (resp->>'alterou')::boolean IS NOT TRUE THEN 'erro: deveria marcar alterou' END,
  CASE WHEN (resp->>'data_previsao')::date <> DATE '2027-01-20' THEN 'erro: data devolvida errada' END,
  CASE WHEN (resp->>'despacho_limite_sugerido')::date <> DATE '2027-01-12' THEN 'erro: despacho errado' END,
  CASE WHEN resp->>'prioridade' <> 'prioridade' THEN 'erro: prioridade errada' END
FROM r
WHERE (resp->>'alterou')::boolean IS NOT TRUE
   OR (resp->>'data_previsao')::date <> DATE '2027-01-20'
   OR (resp->>'despacho_limite_sugerido')::date <> DATE '2027-01-12'
   OR resp->>'prioridade' <> 'prioridade';
DO $$
BEGIN
  IF (SELECT data_previsao FROM public.pedidos WHERE numero = 'OC-0001') <> DATE '2027-01-20' THEN
    RAISE EXCEPTION 'prazo nao foi gravado na OC';
  END IF;
END $$;

-- 2) Mesmo evento_id de novo: repetido, sem mexer em nada.
DO $$
DECLARE resp jsonb;
BEGIN
  resp := public.registrar_prazo_prometido(
    'e0000000-0000-4000-8000-000000000001'::uuid,
    'champions',
    '2026-12-15T14:00:00Z'::timestamptz,
    '{"supply_pedido_compra_id":"11111111-1111-4111-8111-111111111111","champions_pedido_id":"10888"}'::jsonb,
    '{"contagem_iniciada_em":"2026-12-15T14:00:00Z","entrega_prometida_ate":"2027-03-01","despacho_limite_sugerido":"2027-02-20","prioridade":"urgente"}'::jsonb
  );
  IF (resp->>'repetido')::boolean IS NOT TRUE THEN
    RAISE EXCEPTION 'evento repetido deveria responder repetido=true';
  END IF;
  IF (SELECT data_previsao FROM public.pedidos WHERE numero = 'OC-0001') <> DATE '2027-01-20' THEN
    RAISE EXCEPTION 'evento repetido mexeu na data da OC';
  END IF;
END $$;

-- 3) Reenvio VELHO (ocorrido_em anterior) nao volta o prazo para tras.
DO $$
DECLARE resp jsonb;
BEGIN
  resp := public.registrar_prazo_prometido(
    'e0000000-0000-4000-8000-000000000002'::uuid,
    'champions',
    '2026-12-14T09:00:00Z'::timestamptz,
    '{"supply_pedido_compra_id":"11111111-1111-4111-8111-111111111111","champions_pedido_id":"10888"}'::jsonb,
    '{"contagem_iniciada_em":"2026-12-14T09:00:00Z","entrega_prometida_ate":"2027-01-05","despacho_limite_sugerido":"2026-12-28","prioridade":"normal"}'::jsonb
  );
  IF (resp->>'alterou')::boolean IS TRUE THEN
    RAISE EXCEPTION 'evento velho nao pode alterar o prazo';
  END IF;
  IF (SELECT data_previsao FROM public.pedidos WHERE numero = 'OC-0001') <> DATE '2027-01-20' THEN
    RAISE EXCEPTION 'prazo retrocedeu com evento velho';
  END IF;
END $$;

-- 4) Prazo NOVO (mais recente) substitui a data — o cliente renegociou.
DO $$
DECLARE resp jsonb;
BEGIN
  resp := public.registrar_prazo_prometido(
    'e0000000-0000-4000-8000-000000000003'::uuid,
    'champions',
    '2026-12-16T10:00:00Z'::timestamptz,
    '{"supply_pedido_compra_id":"11111111-1111-4111-8111-111111111111","champions_pedido_id":"10888"}'::jsonb,
    '{"contagem_iniciada_em":"2026-12-16T10:00:00Z","entrega_prometida_ate":"2027-02-10","despacho_limite_sugerido":"2027-02-01","prioridade":"normal"}'::jsonb
  );
  IF (resp->>'alterou')::boolean IS NOT TRUE THEN
    RAISE EXCEPTION 'prazo novo deveria alterar a data';
  END IF;
  IF (SELECT data_previsao FROM public.pedidos WHERE numero = 'OC-0001') <> DATE '2027-02-10' THEN
    RAISE EXCEPTION 'prazo novo nao foi aplicado';
  END IF;
END $$;

-- 5) OC com data ja preenchida: o evento preenche/substitui (a OC segue o cliente).
DO $$
BEGIN
  PERFORM public.registrar_prazo_prometido(
    'e0000000-0000-4000-8000-000000000004'::uuid,
    'champions',
    '2026-12-15T14:00:00Z'::timestamptz,
    '{"supply_pedido_compra_id":"22222222-2222-4222-8222-222222222222","champions_pedido_id":"10889"}'::jsonb,
    '{"contagem_iniciada_em":"2026-12-15T14:00:00Z","entrega_prometida_ate":"2027-03-15","despacho_limite_sugerido":"2027-03-05","prioridade":"normal"}'::jsonb
  );
  IF (SELECT data_previsao FROM public.pedidos WHERE numero = 'OC-0002') <> DATE '2027-03-15' THEN
    RAISE EXCEPTION 'prazo nao substituiu a data previa da OC';
  END IF;
END $$;

-- 6) Recusas: OC desconhecida, evento sem supply_pedido_compra_id, data invalida, origem vazia.
CREATE FUNCTION pg_temp.espera_excecao(rotulo text, esperado text, comando text) RETURNS void
LANGUAGE plpgsql AS $f$
BEGIN
  BEGIN
    EXECUTE comando;
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM NOT LIKE esperado || '%' THEN
      RAISE EXCEPTION '%: excecao errada (%)', rotulo, SQLERRM;
    END IF;
    RETURN;
  END;
  RAISE EXCEPTION '%: deveria recusar com %', rotulo, esperado;
END $f$;

SELECT pg_temp.espera_excecao('oc desconhecida', 'pedido_desconhecido',
  $q$SELECT public.registrar_prazo_prometido('e0000000-0000-4000-8000-000000000005'::uuid, 'champions',
    now(), '{"supply_pedido_compra_id":"99999999-9999-4999-8999-999999999999","champions_pedido_id":"1"}'::jsonb,
    '{"entrega_prometida_ate":"2027-01-20"}'::jsonb)$q$);

SELECT pg_temp.espera_excecao('sem ids do supply', 'pedido_desconhecido',
  $q$SELECT public.registrar_prazo_prometido('e0000000-0000-4000-8000-000000000006'::uuid, 'champions',
    now(), '{"champions_pedido_id":"1"}'::jsonb, '{"entrega_prometida_ate":"2027-01-20"}'::jsonb)$q$);

SELECT pg_temp.espera_excecao('data invalida', 'prazo_invalido',
  $q$SELECT public.registrar_prazo_prometido('e0000000-0000-4000-8000-000000000007'::uuid, 'champions',
    now(), '{"supply_pedido_compra_id":"11111111-1111-4111-8111-111111111111","champions_pedido_id":"1"}'::jsonb,
    '{}'::jsonb)$q$);

SELECT pg_temp.espera_excecao('origem vazia', 'origem_invalida',
  $q$SELECT public.registrar_prazo_prometido('e0000000-0000-4000-8000-000000000008'::uuid, '  ',
    now(), '{"supply_pedido_compra_id":"11111111-1111-4111-8111-111111111111","champions_pedido_id":"1"}'::jsonb,
    '{"entrega_prometida_ate":"2027-01-20"}'::jsonb)$q$);

-- 7) A recusa nao deixa lixo na inbox (transacao inteira desfeita).
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM public.evento_inbox WHERE evento_id = 'e0000000-0000-4000-8000-000000000007') THEN
    RAISE EXCEPTION 'evento recusado ficou gravado na inbox';
  END IF;
  IF (SELECT count(*) FROM public.evento_inbox WHERE tipo = 'pedido.prazo_iniciado') <> 4 THEN
    RAISE EXCEPTION 'inbox com quantidade errada de prazos';
  END IF;
END $$;
