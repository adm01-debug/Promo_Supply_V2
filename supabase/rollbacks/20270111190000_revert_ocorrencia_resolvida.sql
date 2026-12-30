-- Volta da 20270111190000: repoe os corpos anteriores. As colunas novas ficam, com o que foi registrado.
drop function if exists public.fechar_ocorrencia_fornecedor(uuid, text, text, numeric, boolean);
CREATE OR REPLACE FUNCTION public.fechar_ocorrencia_fornecedor(p_ocorrencia_id uuid, p_resolucao text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_oc record;
  v_abertas integer := 0;
  v_liberacao text;
  v_status text;
  v_parcelas integer := 0;
  v_retido text;
  v_uid uuid := auth.uid();
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'sem_sessao: e preciso estar logado para encerrar uma ocorrencia.'
      USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_oc FROM public.pedido_ocorrencias o WHERE o.id = p_ocorrencia_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'ocorrencia_desconhecida: a ocorrencia % nao existe.', p_ocorrencia_id
      USING ERRCODE = 'P0002';
  END IF;

  IF NOT (
    public.has_role(v_uid, 'admin')
    OR (
      public.tenant_in_my_group(v_oc.tenant_id)
      AND (
        public.has_role(v_uid, 'buyer')
        OR public.has_role(v_uid, 'coordinator')
        OR public.has_role(v_uid, 'finance')
      )
    )
  ) THEN
    RAISE EXCEPTION 'ocorrencia_de_outro_tenant: voce nao pode encerrar ocorrencia do tenant %.', v_oc.tenant_id
      USING ERRCODE = '42501';
  END IF;

  -- Duas ocorrencias da mesma ordem encerradas juntas: a segunda espera a primeira, senao
  -- cada uma veria a outra aberta e o saldo ficaria preso.
  PERFORM 1 FROM public.pedidos p WHERE p.id = v_oc.pedido_id FOR UPDATE;

  IF v_oc.resolvida_em IS NOT NULL THEN
    RETURN jsonb_build_object(
      'repetido', true, 'ocorrencia_id', v_oc.id, 'pedido_id', v_oc.pedido_id, 'parcelas_liberadas', 0
    );
  END IF;

  UPDATE public.pedido_ocorrencias
     SET resolvida_em = now(),
         resolvida_por = v_uid,
         resolucao = coalesce(nullif(btrim(p_resolucao), ''), 'encerrada pelo comprador')
   WHERE id = v_oc.id;

  SELECT count(*) INTO v_abertas
    FROM public.pedido_ocorrencias o
   WHERE o.pedido_id = v_oc.pedido_id
     AND o.resolvida_em IS NULL;

  SELECT p.triagem_resumo ->> 'liberacao', p.status INTO v_liberacao, v_status
    FROM public.pedidos p
   WHERE p.id = v_oc.pedido_id;

  -- Sem outra ocorrencia aberta e com a mercadoria aprovada (mesma conta da triagem), o saldo
  -- do fabricado volta a sair. Encerrar a ocorrencia nao aprova peca reprovada.
  v_retido := public.saldo_retido_por(v_oc.pedido_id);
  v_parcelas := public.saldo_do_fabricado_atualizar(v_oc.pedido_id, true);

  RETURN jsonb_build_object(
    'repetido', false,
    'ocorrencia_id', v_oc.id,
    'pedido_id', v_oc.pedido_id,
    'ocorrencias_abertas', v_abertas,
    'liberacao', v_liberacao,
    'status_pedido', v_status,
    'parcelas_liberadas', v_parcelas,
    'saldo_retido_por', v_retido
  );
END;
$function$;
revoke all on function public.fechar_ocorrencia_fornecedor(uuid, text) from public, anon;
grant execute on function public.fechar_ocorrencia_fornecedor(uuid, text) to authenticated;

create or replace function public.guard_pedido_triagem_do_estoki()
returns trigger language plpgsql set search_path = '' as $$
declare
  c_campos constant text[] := array['triagem_resumo', 'triagem_ok_em', 'encerrada_em', 'encerrada_por',
                                    'encerramento_motivo', 'quantidade_final', 'valor_devido', 'compra_retrato'];
  v_campo text;
begin
  if coalesce(nullif(current_setting('request.jwt.claim.role', true), ''),
              nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'role', '') in ('authenticated', 'anon') then
    foreach v_campo in array c_campos loop
      if to_jsonb(new) -> v_campo is distinct from (case when tg_op = 'UPDATE' then to_jsonb(old) -> v_campo else 'null'::jsonb end) then
        raise exception 'A triagem e o encerramento da compra não podem ser alterados à mão no Supply.' using errcode = '42501';
      end if;
    end loop;
  end if;
  return new;
end;
$$;

create or replace function public.saldo_retido_por(p_pedido_id uuid)
returns text language sql stable security definer set search_path = '' as $$
  select case
    when public.ocorrencias_abertas_do_pedido(p.id) > 0 then 'ocorrencia_aberta'
    when p.encerrada_em is null and t.avisos = 0 then 'sem_triagem'
    when p.encerrada_em is null
      and p.status not in ('aprovado', 'enviado', 'em_transito', 'entregue', 'parcial') then 'ordem_nao_aprovada'
    when p.encerrada_em is null
      and (select count(*) from public.pedido_itens x where x.pedido_id = p.id) > 1 then 'conferir_quantidade'
    when t.repetida then 'triagem_repetida'
    when coalesce(t.aprovada < coalesce(p.quantidade_final, public.quantidade_da_compra(p.id)), true)
      then case when t.teve_reprovada then 'peca_reprovada' else 'quantidade_menor' end
  end
    from public.pedidos p
    cross join lateral public.triagem_somada(p.id) t
   where p.id = p_pedido_id;
$$;

create or replace function public.compra_guardar_retrato(p_pedido_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare v_papel text := coalesce(current_setting('request.jwt.claim.role', true), '');
begin
  perform set_config('request.jwt.claim.role', 'service_role', true);
  update public.pedidos set compra_retrato = public.dados_da_compra(p_pedido_id)
   where id = p_pedido_id and compra_retrato is null and public.quantidade_da_compra(p_pedido_id) is not null;
  perform set_config('request.jwt.claim.role', v_papel, true);
end;
$$;

create or replace function public.situacao_da_compra(p_pedido_id uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
           'quantidade_total', public.quantidade_da_compra(p.id), 'quantidade_aprovada', t.aprovada, 'triagens', t.avisos,
           'saldo_retido_por', public.saldo_retido_por(p.id), 'encerrada_em', p.encerrada_em,
           'encerramento_motivo', p.encerramento_motivo, 'quantidade_final', p.quantidade_final, 'valor_devido', p.valor_devido,
           'pode_encerrar', p.encerrada_em is null and p.status in ('aprovado', 'enviado', 'em_transito', 'entregue', 'parcial')
             and public.ocorrencias_abertas_do_pedido(p.id) = 0 and public.saldo_retido_por(p.id) is not null
             and not t.repetida and not (t.avisos = 0 and p.status in ('entregue', 'parcial'))
             and (public.has_role(auth.uid(), 'admin') or public.has_role(auth.uid(), 'buyer') or public.has_role(auth.uid(), 'coordinator')))
    from public.pedidos p cross join lateral public.triagem_somada(p.id) t
   where p.id = p_pedido_id
     and (public.has_role(auth.uid(), 'admin') or (public.tenant_in_my_group(p.tenant_id)
          and (public.has_role(auth.uid(), 'buyer') or public.has_role(auth.uid(), 'coordinator') or public.has_role(auth.uid(), 'finance'))));
$$;

create or replace function public.compra_fechar(p_pedido_id uuid, p_motivo text, p_motivo_do_aviso text)
returns jsonb language plpgsql security definer
set search_path = '' as $$
declare
  v_papel text := coalesce(current_setting('request.jwt.claim.role', true), '');
  v_ped record;
  v_parc record;
  v_compra jsonb;
  v_total numeric;
  v_itens jsonb;
  v_preco numeric;
  v_unico boolean;
  v_final numeric;
  v_devido numeric;
  v_resta numeric;
  v_nova numeric;
begin
  perform set_config('request.jwt.claim.role', 'service_role', true);
  select p.id, p.numero, p.tenant_id, p.encerrada_em, s.champions_item_id, public.quantidade_da_compra(p.id) total
    into v_ped
    from public.pedidos p left join public.solicitacoes s on s.id = p.solicitacao_id
   where p.id = p_pedido_id for update of p;
  if v_ped.encerrada_em is not null then
    raise exception 'compra_ja_encerrada: a ordem % já foi encerrada.', v_ped.numero using errcode = '22023';
  end if;
  if coalesce(v_ped.total, 0) <= 0 then
    raise exception 'compra_sem_quantidade: a ordem % não tem quantidade informada.', v_ped.numero using errcode = '22023';
  end if;
  select least(t.aprovada, v_ped.total) into v_final from public.triagem_somada(p_pedido_id) t;
  v_compra := public.dados_da_compra(p_pedido_id);
  v_total := coalesce((v_compra ->> 'valor_total')::numeric, 0);

  -- Total da ordem menos o preco das pecas que faltaram; sem preco nenhum, o medio. Igual ao Finance.
  select min((l ->> 'preco')::numeric), count(distinct l ->> 'preco') + (count(*) > count(l ->> 'preco') and count(l ->> 'preco') > 0)::int <= 1
    into v_preco, v_unico from jsonb_array_elements(v_compra -> 'linhas') l;
  if v_unico then
    v_devido := v_total - (v_ped.total - v_final) * coalesce(v_preco, v_total / v_ped.total);
  else
    -- Precos diferentes: o Estoki nao diz de que linha faltou. Desconta pelas mais caras, para
    -- nunca pagar acima do aprovado. Linha sem preco leva o que sobra do total.
    v_preco := null;
    with linhas as (
      select n, (l ->> 'quantidade')::numeric q, coalesce((l ->> 'preco')::numeric, greatest(v_total
               - (select coalesce(sum((k ->> 'quantidade')::numeric * (k ->> 'preco')::numeric), 0) from jsonb_array_elements(v_compra -> 'linhas') k), 0)
               / (select sum((k ->> 'quantidade')::numeric) from jsonb_array_elements(v_compra -> 'linhas') k where k ->> 'preco' is null)) preco
        from jsonb_array_elements(v_compra -> 'linhas') with ordinality x(l, n)
    ), faltas as (
      select n, q, preco, least(q, greatest(v_ped.total - v_final - coalesce(sum(q) over (order by preco desc, n rows between unbounded preceding and 1 preceding), 0), 0)) falta
        from linhas
    )
    select v_total - sum(falta * preco), jsonb_agg(jsonb_strip_nulls(jsonb_build_object('champions_item_id', v_ped.champions_item_id::text,
             'quantidade_comprada', q, 'quantidade_aceita', q - falta, 'preco_unitario', round(preco, 4))) order by n)
      into v_devido, v_itens from faltas;
    if v_final not in (0, v_ped.total) then
      insert into public.system_alerts (tenant_id, alert_type, severity, title, description, message, source, metadata)
      values (v_ped.tenant_id, 'compra_encerrada_precos_diferentes', 'MEDIUM', 'Confira o valor da OC ' || v_ped.numero,
              'A ordem tem itens com preços diferentes e o Estoque não informa de qual faltaram peças. O desconto foi feito pelo item mais caro. Se não foi ele, combine a diferença com o fornecedor.',
              'compra encerrada', 'supply', jsonb_build_object('pedido_id', p_pedido_id));
    end if;
  end if;
  -- Sem nenhuma peca aprovada nada e devido, nem o frete; com parte aprovada, o frete vai inteiro.
  v_devido := case when v_final = 0 then 0 else round(greatest(v_devido, 0), 2) end;

  update public.pedidos
     set encerrada_em = now(), encerrada_por = auth.uid(), encerramento_motivo = p_motivo,
         quantidade_final = v_final, valor_devido = v_devido
   where id = p_pedido_id;

  -- Agendada ou paga em parte: conta inteira, como no Finance; so a paga conta o que saiu.
  select v_devido - coalesce(sum(case when g.status = 'pago' then coalesce(nullif(g.valor_pago, 0), g.valor) else g.valor end), 0) into v_resta
    from public.pagamentos g where g.pedido_id = p_pedido_id and g.status in ('agendado', 'pago', 'parcial');
  for v_parc in select g.id, g.valor from public.pagamentos g
                 where g.pedido_id = p_pedido_id and g.status in ('pendente', 'aprovado', 'atrasado')
                 order by g.parcela nulls last, g.created_at for update loop
    v_nova := least(v_parc.valor, greatest(v_resta, 0));
    v_resta := v_resta - v_nova;
    if v_nova < v_parc.valor then
      update public.pagamentos g
         set valor = v_nova, valor_antes_do_encerramento = v_parc.valor,
             status = case when v_nova = 0 then 'cancelado' else g.status end
       where g.id = v_parc.id;
    end if;
  end loop;

  update public.system_alerts a set resolved_at = now()
   where a.resolved_at is null and a.source = 'supply' and a.metadata ->> 'pedido_id' = p_pedido_id::text
     and a.alert_type in ('triagem_parcial', 'triagem_conferir_quantidade', 'triagem_total_inconsistente');
  if v_resta < 0 then
    insert into public.system_alerts (tenant_id, alert_type, severity, title, description, message, source, metadata)
    values (v_ped.tenant_id, 'compra_valor_a_recuperar', 'HIGH', 'Fornecedor recebeu a mais: OC ' || v_ped.numero,
            'A ordem foi encerrada com ' || v_final || ' de ' || v_ped.total || ' peças e o que já foi pago passa do devido em R$ '
              || replace(to_char(-v_resta, 'FM999999990.00'), '.', ',') || '. Combine a devolução ou o crédito com o fornecedor.',
            'compra encerrada', 'supply',
            jsonb_build_object('pedido_id', p_pedido_id, 'valor_a_recuperar', -v_resta, 'valor_devido', v_devido));
  end if;
  perform public.saldo_do_fabricado_atualizar(p_pedido_id, true);

  perform public.eventos_publicar(
    p_tipo => 'compra.encerrada', p_origem => 'supply', p_chave_unica => 'compra:' || p_pedido_id || ':encerrada',
    p_ids => jsonb_build_object('supply_pedido_compra_id', p_pedido_id::text),
    p_dados => jsonb_strip_nulls(jsonb_build_object(
      'quantidade_total', v_ped.total, 'quantidade_final', v_final, 'motivo', p_motivo_do_aviso,
      'compra_numero', nullif(btrim(v_ped.numero), ''), 'preco_unitario', v_preco, 'itens', v_itens)));

  perform set_config('request.jwt.claim.role', v_papel, true);
  return jsonb_build_object('pedido_id', p_pedido_id, 'quantidade_total', v_ped.total, 'quantidade_final', v_final,
                            'valor_devido', v_devido, 'valor_a_recuperar', greatest(-v_resta, 0));
end;
$$;

CREATE OR REPLACE FUNCTION public.registrar_ocorrencia_aberta(p_evento_id uuid, p_origem text, p_ocorrido_em timestamp with time zone, p_ids jsonb, p_dados jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_uuid text := '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$';
  v_pedido_id uuid;
  v_pedido_id_text text;
  v_ped record;
  v_ocorrencia_id text;
  v_motivo text;
  v_quantidade numeric;
  v_ocorrencia_id_supply uuid;
  v_abertas integer := 0;
  v_parcela_liberada boolean := false;
  v_data_ocorrencia date;
  v_data_marco date;
  v_data_limite date;
  v_situacao_prazo text;
BEGIN
  IF p_origem IS DISTINCT FROM 'estoki' THEN
    RAISE EXCEPTION 'origem_invalida: ocorrencia.aberta so e aceito do Estoki (veio %).', p_origem
      USING ERRCODE = '22023';
  END IF;

  v_pedido_id_text := nullif(btrim(coalesce(p_ids ->> 'supply_pedido_compra_id', '')), '');
  IF v_pedido_id_text ~* v_uuid THEN
    v_pedido_id := lower(v_pedido_id_text)::uuid;
  END IF;
  IF v_pedido_id IS NULL THEN
    RAISE EXCEPTION 'pedido_desconhecido: o evento nao trouxe supply_pedido_compra_id em formato uuid.'
      USING ERRCODE = 'P0002';
  END IF;

  v_ocorrencia_id := nullif(btrim(coalesce(p_dados ->> 'ocorrencia_id', '')), '');
  IF v_ocorrencia_id IS NULL THEN
    RAISE EXCEPTION 'ocorrencia_sem_id: o evento nao trouxe dados.ocorrencia_id.'
      USING ERRCODE = '22023';
  END IF;

  v_motivo := nullif(btrim(coalesce(p_dados ->> 'motivo', '')), '');
  IF v_motivo IS NULL THEN
    RAISE EXCEPTION 'ocorrencia_sem_motivo: o evento nao trouxe o motivo da ocorrencia.'
      USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.evento_inbox (evento_id, tipo, origem, ocorrido_em, ids, dados, processado_em)
  VALUES (
    p_evento_id, 'ocorrencia.aberta', p_origem, p_ocorrido_em,
    coalesce(p_ids, '{}'::jsonb), coalesce(p_dados, '{}'::jsonb), now()
  )
  ON CONFLICT (evento_id) DO NOTHING;

  IF NOT FOUND THEN
    SELECT o.id INTO v_ocorrencia_id_supply
      FROM public.pedido_ocorrencias o
     WHERE o.pedido_id = v_pedido_id
       AND o.origem = p_origem
       AND o.ocorrencia_id = coalesce(v_ocorrencia_id, p_dados ->> 'ocorrencia_id');
    RETURN jsonb_build_object(
      'repetido', true,
      'pedido_id', v_pedido_id,
      'ocorrencia_id', v_ocorrencia_id_supply,
      'aberta', false
    );
  END IF;

  SELECT p.id, p.tenant_id, p.status, p.fornecedor_id INTO v_ped
    FROM public.pedidos p
   WHERE p.id = v_pedido_id
     FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'pedido_desconhecido: a OC % nao existe no Supply.', v_pedido_id
      USING ERRCODE = 'P0002';
  END IF;

  v_quantidade := nullif(btrim(coalesce(p_dados ->> 'quantidade_divergente', '')), '')::numeric;

  -- E076: prazo para reclamar (LTP 30 corridos da retirada; SPOT 7 uteis do
  -- recebimento). O marco vem em dados.data_marco quando o Estoki informar; sem
  -- ele, conta da propria data da ocorrencia. Sem prazo cadastrado no fornecedor,
  -- as duas colunas ficam nulas (R-22 ainda comunica a OCF).
  v_data_ocorrencia := (coalesce(p_ocorrido_em, now()) at time zone 'America/Sao_Paulo')::date;
  v_data_marco := case
                    when btrim(coalesce(p_dados ->> 'data_marco', '')) ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}'
                      then substr(btrim(p_dados ->> 'data_marco'), 1, 10)::date
                    else v_data_ocorrencia
                  end;
  SELECT pr.data_limite, pr.situacao_prazo INTO v_data_limite, v_situacao_prazo
    FROM public.prazo_reclamacao(v_ped.fornecedor_id, v_data_marco, v_data_ocorrencia) pr;

  INSERT INTO public.pedido_ocorrencias (
    tenant_id, pedido_id, origem, ocorrencia_id, motivo, quantidade_divergente,
    champions_item_id, singu_fornecedor_id, champions_pedido_id, detalhes,
    aberta_em, evento_id, situacao_prazo, data_limite_reclamacao
  )
  VALUES (
    v_ped.tenant_id, v_ped.id, p_origem, v_ocorrencia_id, v_motivo, v_quantidade,
    nullif(btrim(coalesce(p_ids ->> 'champions_item_id', '')), ''),
    nullif(btrim(coalesce(p_ids ->> 'singu_fornecedor_id', '')), ''),
    nullif(btrim(coalesce(p_ids ->> 'champions_pedido_id', '')), ''),
    coalesce(p_dados, '{}'::jsonb),
    coalesce(p_ocorrido_em, now()), p_evento_id, v_situacao_prazo, v_data_limite
  )
  ON CONFLICT ON CONSTRAINT pedido_ocorrencias_idempotente DO NOTHING
  RETURNING id INTO v_ocorrencia_id_supply;

  IF v_ocorrencia_id_supply IS NULL THEN
    SELECT o.id INTO v_ocorrencia_id_supply
      FROM public.pedido_ocorrencias o
     WHERE o.tenant_id = v_ped.tenant_id
       AND o.origem = p_origem
       AND o.ocorrencia_id = v_ocorrencia_id;
  END IF;

  SELECT count(*) INTO v_abertas
    FROM public.pedido_ocorrencias o
   WHERE o.pedido_id = v_ped.id
     AND o.resolvida_em IS NULL;

  SELECT EXISTS (
    SELECT 1 FROM public.pagamentos pg
     WHERE pg.pedido_id = v_ped.id
       AND pg.gatilho = 'triagem_aprovada'
       AND pg.status NOT IN ('pendente', 'atrasado', 'cancelado')
  ) INTO v_parcela_liberada;

  UPDATE public.evento_inbox SET processado_em = now() WHERE evento_id = p_evento_id;

  -- E076 (R-22): comunicar a OCF ao fornecedor. A ponte so cria a tarefa quando
  -- a situacao_prazo nao e 'prazo_vencido' (ver regra na secao 7).
  BEGIN
    PERFORM public.supply_processar_evento_tarefas(
      p_evento_id, 'ocorrencia.aberta', p_origem,
      coalesce(p_dados, '{}'::jsonb) || jsonb_strip_nulls(jsonb_build_object(
        'pedido_id', v_ped.id, 'compra_id', v_ped.id,
        'ocorrencia_ref_id', v_ocorrencia_id_supply,
        'ocorrencia_id', v_ocorrencia_id,
        'situacao_prazo', v_situacao_prazo,
        'data_limite_reclamacao', v_data_limite,
        'ocorrido_em', coalesce(p_ocorrido_em, now())
      ))
    );
  EXCEPTION WHEN OTHERS THEN
    RAISE WARNING 'promo-tarefas: ocorrencia.aberta % nao gerou tarefa: %', v_ocorrencia_id_supply, SQLERRM;
  END;

  RETURN jsonb_build_object(
    'repetido', false,
    'pedido_id', v_ped.id,
    'ocorrencia_id', v_ocorrencia_id_supply,
    'aberta', true,
    'ocorrencias_abertas', v_abertas,
    'parcela_ja_liberada', v_parcela_liberada
  );
END;
$function$;

drop function if exists public.tirar_desconto_da_ocorrencia(uuid, text);
drop function if exists public.ocorrencia_publicar_resolvida(uuid, boolean);
drop function if exists public.ocorrencia_resolucao_atual(public.pedido_ocorrencias);
drop function if exists public.compra_recalcular(uuid, uuid);
drop function if exists public.pecas_devolvidas(uuid);
drop function if exists public.aceitas_sem_aprovacao(uuid);
drop function if exists public.ocorrencia_hora_da_resolucao(public.pedido_ocorrencias);
drop function if exists public.descontos_da_compra(uuid);
drop function if exists public.triagens_da_compra(uuid);
drop function if exists public.numero_do_aviso(text);
drop function if exists public.linhas_da_compra(uuid);
