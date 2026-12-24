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
$function$
