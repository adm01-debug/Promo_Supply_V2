
-- -----------------------------------------------------------------------------
-- 10. Liberacao da coleta: publica compra.coleta_autorizada (Supply -> Loggi)
-- -----------------------------------------------------------------------------
-- Negocio: a Logistica so planeja a coleta quando o Supply avisa que ela foi
-- autorizada. O contrato compra.coleta_autorizada v1 pede ids.supply_pedido_compra_id
-- e dados.autorizada_em (obrigatorios), e aceita disponivel_a_partir_de,
-- tipo_coleta (interna|externa), volumes e peso_kg. O consumidor (Loggi) e
-- idempotente por supply_pedido_compra_id. A chave inclui o instante da
-- autorizacao: autorizar de novo no mesmo segundo nao duplica; num instante
-- novo, e uma nova autorizacao.
-- Nao existe coluna de localizacao da coleta no Supply: o contrato nao pede.
create or replace function public.supply_autorizar_coleta(
  p_pedido_id uuid,
  p_autorizada_em timestamptz default now(),
  p_disponivel_a_partir_de date default null,
  p_tipo_coleta text default null,
  p_volumes integer default null,
  p_peso_kg numeric default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  c_uuid constant text := '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$';
  v_ped record;
  v_ids jsonb;
  v_dados jsonb;
  v_chave text;
  v_evento uuid;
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

  v_evento := public.eventos_publicar(
    p_tipo => 'compra.coleta_autorizada',
    p_origem => 'supply',
    p_dados => v_dados,
    p_ids => v_ids,
    p_chave_unica => v_chave,
    p_versao => 1);

  return jsonb_build_object(
    'pedido_id', v_ped.id, 'oc', v_ped.numero, 'chave_unica', v_chave,
    'evento_id', v_evento, 'publicado', v_evento is not null);
end;
$$;
revoke all on function public.supply_autorizar_coleta(uuid, timestamptz, date, text, integer, numeric) from public, anon, authenticated;
grant execute on function public.supply_autorizar_coleta(uuid, timestamptz, date, text, integer, numeric) to service_role;
comment on function public.supply_autorizar_coleta(uuid, timestamptz, date, text, integer, numeric) is
  'Autoriza a coleta de uma OC e publica compra.coleta_autorizada no barramento (Supply -> Loggi). So service_role.';

-- -----------------------------------------------------------------------------
-- 11. Destino do evento no Supply: Loggi (coleta autorizada); Estoki garantido
-- -----------------------------------------------------------------------------
-- O segredo (PROMO_EVENTOS_LOGGI) ja existe no Supply. O destino Supply->Design
-- NAO e cadastrado: o Design ainda nao tem inbox de eventos nem o segredo no
-- Supply (desvio e). Quando o Design tiver receptor, o cadastro e uma linha igual
-- a esta — nao se publica para destino que ainda nao existe.
insert into public.evento_destinos (nome, url, tipos, segredo_env, ativo)
values ('loggi', 'https://jvfhclubfpxrtrrazrgr.supabase.co/functions/v1/eventos-inbox',
        array['compra.coleta_autorizada']::text[], 'PROMO_EVENTOS_LOGGI', true)
on conflict (nome) do update
  set url = excluded.url,
      segredo_env = excluded.segredo_env,
      ativo = true,
      tipos = (select array_agg(distinct x order by x)
                 from unnest(public.evento_destinos.tipos || excluded.tipos) as x);

-- Estoki: mantem o cadastro existente e so garante o tipo compra.emitida.
insert into public.evento_destinos (nome, url, tipos, segredo_env, ativo)
values ('estoki', 'https://ookjbflsnoefnsixrspc.supabase.co/functions/v1/eventos-inbox',
        array['compra.emitida']::text[], 'PROMO_EVENTOS_ESTOKI', true)
on conflict (nome) do update
  set tipos = (select array_agg(distinct x order by x)
                 from unnest(public.evento_destinos.tipos || excluded.tipos) as x);

-- -----------------------------------------------------------------------------
-- 12. Prova final: o que a E076 promete tem que existir ao sair da migration
-- -----------------------------------------------------------------------------
do $do$
declare
  v_q integer;
  v_c integer;
  v_r integer;
  v_j integer := 0;
begin
  select count(*) into v_q from public.tarefa_quadros where sistema = 'supply' and slug = 'compras' and ativo;
  if v_q <> 1 then
    raise exception 'ERRO quadro_compras_ausente: esperado 1, achei %.', v_q;
  end if;
  select count(*) into v_c
    from public.tarefa_colunas c
    join public.tarefa_quadros q on q.id = c.quadro_id
   where q.sistema = 'supply' and q.slug = 'compras';
  if v_c < 6 then
    raise exception 'ERRO colunas_do_quadro_ausentes: esperado 6, achei %.', v_c;
  end if;
  select count(*) into v_r from public.regras_tarefa where sistema = 'supply' and ativa and nome like 'R-%';
  if v_r <> 4 then
    raise exception 'ERRO regras_do_supply_ausentes: esperado 4, achei %.', v_r;
  end if;
  if to_regprocedure('public.prazo_reclamacao(uuid,date,date)') is null then
    raise exception 'ERRO funcao_prazo_reclamacao_ausente';
  end if;
  if to_regprocedure('public.supply_processar_evento_tarefas(uuid,text,text,jsonb)') is null then
    raise exception 'ERRO funcao_ponte_ausente';
  end if;
  if to_regprocedure('public.tarefas_varrer_prazos(timestamptz)') is null then
    raise exception 'ERRO funcao_varredura_ausente';
  end if;
  if to_regprocedure('public.supply_autorizar_coleta(uuid,timestamptz,date,text,integer,numeric)') is null then
    raise exception 'ERRO funcao_autorizar_coleta_ausente';
  end if;
  if to_regprocedure('public.eventos_publicar(text,text,jsonb,jsonb,text,integer)') is null then
    raise exception 'ERRO eventos_publicar_6_ausente';
  end if;
  if to_regprocedure('public.eventos_publicar(text,text,jsonb,jsonb,text)') is not null then
    raise exception 'ERRO eventos_publicar_5_ainda_existe';
  end if;
  if to_regclass('public.evento_fila_saude') is null then
    raise exception 'ERRO view_fila_saude_ausente';
  end if;
  if not exists (select 1 from public.evento_destinos where nome = 'loggi' and ativo and 'compra.coleta_autorizada' = any(tipos)) then
    raise exception 'ERRO destino_loggi_ausente';
  end if;
  if not exists (select 1 from public.evento_destinos where nome = 'estoki' and 'compra.emitida' = any(tipos)) then
    raise exception 'ERRO destino_estoki_ausente';
  end if;
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    select count(*) into v_j from cron.job where jobname = 'tarefas-varrer-prazos';
    if v_j <> 1 then
      raise exception 'ERRO job_varredura_prazos_nao_agendado: achei %.', v_j;
    end if;
  end if;
end
$do$;
