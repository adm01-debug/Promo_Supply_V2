-- =============================================================================
-- Autorizacao de coleta: aceita o retorno em text do eventos_publicar (kit 0.19.30+)
--
-- Por que existe (medido em producao, lmypcdfsrgfftzhxawao, 24/12/2026, so SELECT):
--   * `supply_autorizar_coleta` e `autorizar_coleta_pedido` guardam o retorno de
--     `eventos_publicar` em variavel uuid. Desde o kit 0.19.30 (aqui: 20261231180000)
--     o retorno e text e vale 'sem_destino_ativo' quando nenhum destino ativo assina
--     o tipo. Nesse caso a atribuicao falha com "invalid input syntax for type uuid".
--   * Hoje `compra.coleta_autorizada` tem o destino `finance` ativo, entao nao falha.
--     Se esse destino for desligado: a primeira funcao deixa de devolver
--     `publicado=false` e a segunda troca a mensagem amigavel por erro de tipo.
--
-- O que faz: recria as duas funcoes a partir da definicao que esta em producao
-- (pg_get_functiondef), mudando so a captura do retorno. Assinatura, dono e
-- permissoes nao mudam (CREATE OR REPLACE preserva o ACL).
-- =============================================================================

CREATE OR REPLACE FUNCTION public.supply_autorizar_coleta(p_pedido_id uuid, p_autorizada_em timestamp with time zone DEFAULT now(), p_disponivel_a_partir_de date DEFAULT NULL::date, p_tipo_coleta text DEFAULT NULL::text, p_volumes integer DEFAULT NULL::integer, p_peso_kg numeric DEFAULT NULL::numeric)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  c_uuid constant text := '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$';
  v_ped record;
  v_ids jsonb;
  v_dados jsonb;
  v_chave text;
  v_evento uuid;
  v_pub text;
  v_singu text;
  v_champ text;
  v_autorizada timestamptz := coalesce(p_autorizada_em, now());
begin
  if p_pedido_id is null then
    raise exception 'coleta_sem_pedido' using errcode = '22023';
  end if;
  if p_tipo_coleta is not null and p_tipo_coleta not in ('interna', 'externa') then
    raise exception 'tipo_coleta_invalido: % (use interna ou externa)', p_tipo_coleta using errcode = '22023';
  end if;
  if p_volumes is not null and p_volumes < 1 then
    raise exception 'volumes_invalido: informe ao menos 1 volume' using errcode = '22023';
  end if;
  if p_peso_kg is not null and p_peso_kg < 0 then
    raise exception 'peso_invalido: peso_kg nao pode ser negativo' using errcode = '22023';
  end if;

  select p.id, p.numero, p.status, f.singu_company_id, s.champions_pedido_id
    into v_ped
    from public.pedidos p
    left join public.fornecedores f on f.id = p.fornecedor_id
    left join public.solicitacoes s on s.id = p.solicitacao_id
   where p.id = p_pedido_id;
  if not found then
    raise exception 'pedido_desconhecido: a OC % nao existe no Supply.', p_pedido_id using errcode = 'P0002';
  end if;

  v_singu := case when btrim(coalesce(v_ped.singu_company_id::text, '')) ~* c_uuid
                  then lower(v_ped.singu_company_id::text) end;
  v_champ := case when btrim(coalesce(v_ped.champions_pedido_id::text, '')) ~* c_uuid
                  then lower(v_ped.champions_pedido_id::text) end;

  v_ids := jsonb_strip_nulls(jsonb_build_object(
    'supply_pedido_compra_id', v_ped.id::text,
    'champions_pedido_id', v_champ,
    'singu_fornecedor_id', v_singu));
  v_dados := jsonb_strip_nulls(jsonb_build_object(
    'autorizada_em', v_autorizada,
    'disponivel_a_partir_de', to_char(p_disponivel_a_partir_de, 'YYYY-MM-DD'),
    'tipo_coleta', p_tipo_coleta,
    'volumes', p_volumes,
    'peso_kg', p_peso_kg));
  v_chave := 'compra:' || v_ped.id::text || ':coleta:'
             || to_char(v_autorizada at time zone 'America/Sao_Paulo', 'YYYYMMDDHH24MISS');

  v_pub := public.eventos_publicar(
    p_tipo => 'compra.coleta_autorizada',
    p_origem => 'supply',
    p_dados => v_dados,
    p_ids => v_ids,
    p_chave_unica => v_chave,
    p_versao => 1);
  -- kit 0.19.30+: o retorno e text; 'sem_destino_ativo' quando nenhum destino ativo assina o tipo.
  v_evento := case when v_pub is null or v_pub = 'sem_destino_ativo' then null else v_pub::uuid end;

  return jsonb_build_object(
    'pedido_id', v_ped.id, 'oc', v_ped.numero, 'chave_unica', v_chave,
    'evento_id', v_evento, 'publicado', v_evento is not null);
end;
$function$;

CREATE OR REPLACE FUNCTION public.autorizar_coleta_pedido(p_pedido_id uuid, p_tipo_compra text, p_tipo_coleta text, p_volumes integer, p_peso_kg numeric, p_disponivel_a_partir_de date DEFAULT NULL::date)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  c_tipo      constant text := 'compra.coleta_autorizada';
  v_uid       uuid := auth.uid();
  v_ped       public.pedidos%ROWTYPE;
  v_ja        boolean;
  v_pago      numeric;
  v_entrada   numeric;
  v_champions text;
  v_singu     text;
  v_evento    uuid;
  v_pub       text;
  v_destinos  text[];
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Sessão obrigatória para liberar a coleta.' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_ped FROM public.pedidos WHERE id = p_pedido_id FOR UPDATE;
  IF NOT FOUND OR NOT public.tenant_in_my_group(v_ped.tenant_id) THEN
    RAISE EXCEPTION 'Pedido de compra não encontrado.' USING ERRCODE = '42501';
  END IF;

  IF NOT (public.has_role(v_uid, 'buyer'::app_role)
          OR public.has_role(v_uid, 'coordinator'::app_role)
          OR public.has_role(v_uid, 'admin'::app_role)) THEN
    RAISE EXCEPTION 'Só Compras (comprador, coordenador ou admin) libera a coleta.' USING ERRCODE = '42501';
  END IF;

  IF v_ped.status NOT IN ('enviado', 'em_transito') THEN
    RAISE EXCEPTION 'A coleta só é liberada em ordem de compra emitida (enviada ao fornecedor).' USING ERRCODE = '22023';
  END IF;

  v_ja := v_ped.coleta_autorizada_em IS NOT NULL;

  IF NOT v_ja THEN
    IF COALESCE(p_tipo_compra, '') NOT IN ('fabricado', 'liso', 'importadora', 'gravacao_externa') THEN
      RAISE EXCEPTION 'Informe o tipo de compra.' USING ERRCODE = '22023';
    END IF;
    IF COALESCE(p_tipo_coleta, '') NOT IN ('interna', 'externa') THEN
      RAISE EXCEPTION 'Tipo de coleta deve ser interna (São Paulo) ou externa (transportadora).' USING ERRCODE = '22023';
    END IF;
    IF p_tipo_compra = 'gravacao_externa' AND p_tipo_coleta = 'externa' THEN
      RAISE EXCEPTION 'Coleta externa é só para produto sem gravação. Escolha coleta interna.'
        USING ERRCODE = '22023';
    END IF;
    IF COALESCE(p_volumes, 0) < 1 THEN
      RAISE EXCEPTION 'Informe quantos volumes o fornecedor vai entregar.' USING ERRCODE = '22023';
    END IF;
    IF COALESCE(p_peso_kg, 0) <= 0 THEN
      RAISE EXCEPTION 'Informe o peso total em kg.' USING ERRCODE = '22023';
    END IF;

    SELECT COALESCE(sum(g.valor) FILTER (WHERE g.status = 'pago'), 0),
           COALESCE(sum(g.percentual) FILTER (WHERE g.gatilho = 'entrada'), 0)
      INTO v_pago, v_entrada
      FROM public.pagamentos g
     WHERE g.pedido_id = v_ped.id AND g.status <> 'cancelado';

    IF (p_tipo_compra = 'importadora' OR v_entrada >= 99.99)
       AND (COALESCE(v_ped.valor_total, 0) <= 0 OR v_pago < v_ped.valor_total - 0.01) THEN
      RAISE EXCEPTION 'Importadora só libera a coleta depois do pagamento integral confirmado pelo Financeiro.'
        USING ERRCODE = '22023';
    END IF;

    UPDATE public.pedidos
       SET coleta_autorizada_em = now(), coleta_autorizada_por = v_uid, coleta_tipo = p_tipo_coleta
     WHERE id = v_ped.id;

    SELECT s.champions_pedido_id::text INTO v_champions
      FROM public.solicitacoes s WHERE s.id = v_ped.solicitacao_id;
    SELECT f.singu_company_id::text INTO v_singu
      FROM public.fornecedores f WHERE f.id = v_ped.fornecedor_id;

    v_pub := public.eventos_publicar(
      c_tipo,
      'supply',
      jsonb_strip_nulls(jsonb_build_object(
        'autorizada_em', now(),
        'tipo_coleta', p_tipo_coleta,
        'volumes', p_volumes,
        'peso_kg', p_peso_kg,
        'disponivel_a_partir_de', p_disponivel_a_partir_de
      )),
      jsonb_strip_nulls(jsonb_build_object(
        'supply_pedido_compra_id', v_ped.id::text,
        'champions_pedido_id', v_champions,
        'singu_fornecedor_id', v_singu
      )),
      c_tipo || ':' || v_ped.id::text
    );
    -- kit 0.19.30+: o retorno e text; 'sem_destino_ativo' quando nenhum destino ativo assina o tipo.
    IF v_pub IS NULL OR v_pub = 'sem_destino_ativo' THEN
      RAISE EXCEPTION 'Nenhum sistema está ligado para receber a liberação da coleta. Nada foi gravado.';
    END IF;
    v_evento := v_pub::uuid;
  ELSE
    SELECT o.evento_id INTO v_evento
      FROM public.outbox o
     WHERE o.tipo = c_tipo AND o.chave_unica = c_tipo || ':' || v_ped.id::text;
    INSERT INTO public.outbox_entregas (evento_id, destino)
    SELECT v_evento, d.nome
      FROM public.evento_destinos d
     WHERE v_evento IS NOT NULL AND d.ativo AND (c_tipo = ANY (d.tipos) OR '*' = ANY (d.tipos))
    ON CONFLICT (evento_id, destino) DO NOTHING;
  END IF;

  SELECT COALESCE(array_agg(e.destino ORDER BY e.destino), '{}') INTO v_destinos
    FROM public.outbox_entregas e WHERE e.evento_id = v_evento;

  RETURN jsonb_build_object('evento_id', v_evento, 'ja_autorizada', v_ja, 'destinos', to_jsonb(v_destinos));
END;
$function$;
