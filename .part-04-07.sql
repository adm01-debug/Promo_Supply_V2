
-- -----------------------------------------------------------------------------
-- 4. pedido_ocorrencias ganha o prazo de reclamacao e o responsavel pelo custo
-- -----------------------------------------------------------------------------
alter table public.pedido_ocorrencias add column if not exists situacao_prazo text;
alter table public.pedido_ocorrencias add column if not exists data_limite_reclamacao date;
alter table public.pedido_ocorrencias add column if not exists responsavel_custo text;

do $do$
begin
  if not exists (select 1 from pg_constraint where conname = 'pedido_ocorrencias_situacao_prazo_check') then
    alter table public.pedido_ocorrencias
      add constraint pedido_ocorrencias_situacao_prazo_check
      check (situacao_prazo is null or situacao_prazo in ('no_prazo', 'prazo_vencido'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'pedido_ocorrencias_responsavel_custo_check') then
    alter table public.pedido_ocorrencias
      add constraint pedido_ocorrencias_responsavel_custo_check
      check (responsavel_custo is null or responsavel_custo in ('promo', 'fornecedor', 'transportadora', 'cliente'));
  end if;
end
$do$;

comment on column public.pedido_ocorrencias.situacao_prazo is
  'no_prazo = a ocorrencia foi aberta dentro do prazo de reclamar do fornecedor; prazo_vencido = depois da data-limite (R-22 nao gera tarefa).';
comment on column public.pedido_ocorrencias.data_limite_reclamacao is
  'Ultimo dia para reclamar com o fornecedor (prazo_reclamacao: LTP 30 corridos da retirada; SPOT 7 uteis do recebimento).';
comment on column public.pedido_ocorrencias.responsavel_custo is
  'Quem paga a ocorrencia quando houver acordo: promo, fornecedor, transportadora ou cliente. Nulo = ainda em discussao.';

-- -----------------------------------------------------------------------------
-- 5. A ponte: evento recebido -> motor de tarefas do dono (promo-tarefas)
-- -----------------------------------------------------------------------------
-- Toda tarefa do Supply nasce por aqui. O motor (tarefas_processar_evento) e do
-- dono e nao se altera; esta ponte apenas traduz o payload do evento para os
-- campos que as regras de Compras usam:
--   * colunas uuid (ref_id, pedido_id, item_id, os_id, compra_id) so passam se
--     forem uuid de verdade -- o motor faz cast direto e um texto qualquer
--     derrubaria o INSERT;
--   * oc (numero da OC), fornecedor, comprador (colaborador via acesso_usuario)
--     e item em texto legivel para os titulos;
--   * situacao_prazo/data_limite_reclamacao da ocorrencia (R-22);
--   * ref_tipo/ref_id para a tarefa abrir a ocorrencia certa.
create or replace function public.supply_processar_evento_tarefas(
  p_evento_id uuid,
  p_tipo text,
  p_origem text,
  p_dados jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  c_uuid constant text := '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$';
  v_dados jsonb := coalesce(p_dados, '{}'::jsonb);
  v_cols jsonb := '{}'::jsonb;
  v_chave text;
  v_valor text;
  v_pedido_id uuid;
  v_ped record;
  v_ped_achado boolean := false;
  v_comprador uuid;
  v_ocorrencia_rec record;
  v_ocorrencia uuid;
  v_item jsonb;
  v_item_texto text;
  v_oc text;
begin
  if p_evento_id is null or nullif(btrim(coalesce(p_tipo, '')), '') is null then
    return jsonb_build_object('erro', 'evento_sem_identidade');
  end if;

  -- 1. Colunas uuid da tarefa: so passa o que e uuid de verdade.
  foreach v_chave in array array['ref_id', 'pedido_id', 'item_id', 'os_id', 'compra_id'] loop
    v_valor := lower(btrim(coalesce(v_dados ->> v_chave, '')));
    if v_valor ~ c_uuid then
      v_cols := v_cols || jsonb_build_object(v_chave, v_valor);
    end if;
    v_dados := v_dados - v_chave;
  end loop;
  v_dados := v_dados || v_cols;

  -- 2. Pedido/OC: numero legivel (oc), fornecedor e comprador da OC.
  v_oc := nullif(btrim(coalesce(v_dados ->> 'supply_pedido_compra_id', '')), '');
  if v_oc is null then
    v_oc := coalesce(nullif(btrim(coalesce(v_dados ->> 'compra_id', '')), ''),
                     nullif(btrim(coalesce(v_dados ->> 'pedido_id', '')), ''));
  end if;
  if coalesce(v_oc, '') ~ c_uuid then
    v_pedido_id := lower(v_oc)::uuid;
    select p.id, p.numero, p.fornecedor_id, p.comprador_id, f.razao_social, f.tipo
      into v_ped
      from public.pedidos p
      left join public.fornecedores f on f.id = p.fornecedor_id
     where p.id = v_pedido_id;
    v_ped_achado := found;
    if v_ped_achado then
      v_dados := v_dados || jsonb_build_object('pedido_id', v_ped.id, 'compra_id', v_ped.id);
      if nullif(btrim(coalesce(v_dados ->> 'oc', '')), '') is null then
        v_dados := v_dados || jsonb_build_object('oc', coalesce(nullif(btrim(v_ped.numero), ''), v_ped.id::text));
      end if;
      if v_ped.fornecedor_id is not null then
        v_dados := v_dados || jsonb_strip_nulls(jsonb_build_object(
          'fornecedor_id', v_ped.fornecedor_id,
          'fornecedor_nome', v_ped.razao_social,
          'fornecedor_tipo', v_ped.tipo));
      end if;
      -- Comprador da OC: pedidos.comprador_id e auth.users; o responsavel da
      -- tarefa e colaborador (acesso_usuario.auth_user_id -> colaborador_id).
      if nullif(btrim(coalesce(v_dados ->> 'comprador_colaborador_id', '')), '') is null
         and v_ped.comprador_id is not null then
        select a.colaborador_id into v_comprador
          from public.acesso_usuario a
         where a.auth_user_id = v_ped.comprador_id and a.ativo
         limit 1;
        if v_comprador is not null then
          v_dados := v_dados || jsonb_build_object('comprador_colaborador_id', v_comprador);
        end if;
      end if;
    end if;
  end if;

  -- 3. Ocorrencia: ref_id e a linha de pedido_ocorrencias (uuid); a situacao do
  -- prazo vem da propria tabela quando o chamador nao mandou.
  v_ocorrencia := null;
  v_valor := lower(btrim(coalesce(v_dados ->> 'ocorrencia_ref_id', '')));
  if coalesce(v_valor, '') ~ c_uuid then
    v_ocorrencia := v_valor::uuid;
  end if;
  if v_ocorrencia is null and nullif(btrim(coalesce(v_dados ->> 'ocorrencia_id', '')), '') is not null then
    select o.id into v_ocorrencia
      from public.pedido_ocorrencias o
     where o.origem = coalesce(p_origem, o.origem)
       and o.ocorrencia_id = v_dados ->> 'ocorrencia_id'
       and (not v_ped_achado or o.pedido_id = v_ped.id)
     order by o.aberta_em desc
     limit 1;
  end if;
  if v_ocorrencia is not null then
    select o.id, o.ocorrencia_id, o.pedido_id, o.situacao_prazo, o.data_limite_reclamacao
      into v_ocorrencia_rec
      from public.pedido_ocorrencias o
     where o.id = v_ocorrencia;
    if found then
      v_dados := v_dados || jsonb_strip_nulls(jsonb_build_object(
        'ocorrencia_ref_id', v_ocorrencia_rec.id,
        'ocorrencia_id', coalesce(nullif(btrim(coalesce(v_dados ->> 'ocorrencia_id', '')), ''), v_ocorrencia_rec.ocorrencia_id),
        'situacao_prazo', coalesce(nullif(btrim(coalesce(v_dados ->> 'situacao_prazo', '')), ''), v_ocorrencia_rec.situacao_prazo),
        'data_limite_reclamacao', coalesce(nullif(btrim(coalesce(v_dados ->> 'data_limite_reclamacao', '')), ''), v_ocorrencia_rec.data_limite_reclamacao::text)));
      v_dados := v_dados || jsonb_build_object('ref_tipo', 'ocorrencia', 'ref_id', v_ocorrencia_rec.id);
      if v_ocorrencia_rec.pedido_id is not null and not (v_dados ? 'pedido_id') then
        v_dados := v_dados || jsonb_build_object('pedido_id', v_ocorrencia_rec.pedido_id, 'compra_id', v_ocorrencia_rec.pedido_id);
      end if;
    end if;
  end if;

  -- 4. Pagamento: ref do pagamento e o pagamento_id (uuid do Supply).
  if p_tipo = 'pagamento.efetuado' then
    v_valor := lower(btrim(coalesce(v_dados ->> 'pagamento_id', v_dados ->> 'supply_pagamento_id', '')));
    if coalesce(v_valor, '') ~ c_uuid then
      v_dados := v_dados || jsonb_build_object('pagamento_id', v_valor, 'ref_tipo', 'pagamento', 'ref_id', v_valor);
    end if;
    -- parcela vira texto para o titulo/descricao e a chave de negocio.
    if nullif(btrim(coalesce(v_dados ->> 'parcela', '')), '') is not null then
      v_dados := v_dados || jsonb_build_object('parcela', btrim(v_dados ->> 'parcela'));
    end if;
  end if;

  -- 5. Item em texto legivel para o titulo da R-16 (o titulo e "Cotar e comprar
  -- {item} ..."; o evento pedido.criado traz dados.item como objeto).
  v_item := v_dados -> 'item';
  if jsonb_typeof(v_item) = 'object' then
    v_item_texto := nullif(btrim(concat_ws(' ',
      coalesce(nullif(btrim(v_item ->> 'descricao'), ''), nullif(btrim(v_item ->> 'nome'), ''),
               nullif(btrim(v_item ->> 'sku'), ''), nullif(btrim(v_item ->> 'gifts_produto_id'), '')),
      case when nullif(btrim(coalesce(v_item ->> 'quantidade', '')), '') is not null
           then '(' || (v_item ->> 'quantidade') || ' un)' end
    )), '');
    if v_item_texto is null then
      v_item_texto := coalesce(nullif(btrim(v_dados ->> 'champions_item_id'), ''), 'item');
    end if;
    v_dados := jsonb_set(v_dados, '{item}', to_jsonb(v_item_texto), true);
  end if;

  -- 6. O.S. fabricada (R-17): o titulo pede o numero da O.S.; o evento traz
  -- design_os_id.
  if p_tipo = 'os.fechada' and nullif(btrim(coalesce(v_dados ->> 'os', '')), '') is null then
    v_valor := coalesce(nullif(btrim(v_dados ->> 'design_os_id'), ''),
                        nullif(btrim(v_dados ->> 'pedido_numero'), ''));
    if coalesce(v_valor, '') <> '' then
      v_dados := v_dados || jsonb_build_object('os', v_valor);
    end if;
  end if;

  -- 7. OCF (R-22): numero que aparece no titulo. O contrato ocorrencia.aberta
  -- traz dados.ocorrencia_id; a chave de negocio e por ocorrencia.
  if p_tipo = 'ocorrencia.aberta' and nullif(btrim(coalesce(v_dados ->> 'ocf', '')), '') is null then
    v_valor := coalesce(nullif(btrim(v_dados ->> 'ocorrencia_id'), ''), v_dados ->> 'ocorrencia_ref_id');
    if coalesce(v_valor, '') <> '' then
      v_dados := v_dados || jsonb_build_object('ocf', v_valor);
    end if;
  end if;

  -- 8. Motor do dono. Erro aqui vira aviso: o evento original ja foi gravado e o
  -- processamento dele nao pode ser desfeito pela tarefa.
  begin
    return coalesce(public.tarefas_processar_evento(p_evento_id, p_tipo, p_origem, v_dados), '{}'::jsonb);
  exception when others then
    raise warning 'promo-tarefas: % % nao gerou tarefa: %', p_tipo, p_evento_id, sqlerrm;
    return jsonb_build_object('erro', sqlerrm);
  end;
end;
$$;
revoke all on function public.supply_processar_evento_tarefas(uuid, text, text, jsonb) from public, anon, authenticated;
grant execute on function public.supply_processar_evento_tarefas(uuid, text, text, jsonb) to service_role;
comment on function public.supply_processar_evento_tarefas(uuid, text, text, jsonb) is
  'Ponte Supply -> promo-tarefas: traduz o payload do evento recebido para o motor do dono. So service_role.';

-- -----------------------------------------------------------------------------
-- 6. pagamento.efetuado passa a abrir a tarefa do comprovante (R-02)
-- -----------------------------------------------------------------------------
-- Funcao real do Supply com um unico acrescimo: no caminho novo (repetido=false)
-- chama a ponte. O restante do corpo e a copia do que roda em producao.
