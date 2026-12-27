-- A ocorrencia encerrada por Compras diz como foi resolvida, e o Financeiro fica sabendo.
--
-- 1. `fechar_ocorrencia_fornecedor` pede o desfecho (contrato `ocorrencia.resolvida` v1 do kit) e,
--    com abatimento ou conserto cobrado, o valor, que sai das parcelas ainda nao pagas.
-- 2. Peca devolvida nao se paga: o saldo espera Compras encerrar a ordem, e a quantidade final
--    desconta as devolvidas (numero do Estoki).
-- 3. Publica `ocorrencia.resolvida`. Nenhum destino e ligado aqui.
-- 4. A mesma ocorrencia reenviada pelo Estoki atualiza a quantidade; com zero, avisa Compras; se
--    ja estava resolvida, reabre, retem de novo e avisa. A resolucao anterior fica em `historico`.
-- Idempotente. Volta: supabase/rollbacks/20270111190000_revert_ocorrencia_resolvida.sql.

alter table public.pedido_ocorrencias
  add column if not exists desfecho text,
  add column if not exists valor_abatimento numeric,
  add column if not exists atualizada_em timestamptz,
  add column if not exists historico jsonb not null default '[]'::jsonb;
comment on column public.pedido_ocorrencias.valor_abatimento is 'Total ja descontado por esta ocorrencia, somando as resolucoes anteriores.';
alter table public.pedido_ocorrencias drop constraint if exists pedido_ocorrencias_desfecho_check;
alter table public.pedido_ocorrencias add constraint pedido_ocorrencias_desfecho_check check (
  (desfecho is null or desfecho in ('reposicao', 'abatimento', 'conserto_cobrado', 'devolucao', 'aceito_sem_ajuste'))
  and (valor_abatimento is null or valor_abatimento > 0));

-- Zero passa a valer: e como o Estoki diz que nao falta mais nada na ocorrencia.
alter table public.pedido_ocorrencias drop constraint if exists pedido_ocorrencias_quantidade_positiva;
alter table public.pedido_ocorrencias add constraint pedido_ocorrencias_quantidade_positiva
  check (quantidade_divergente is null or quantidade_divergente >= 0);

-- Pecas que voltaram ao fornecedor sem reposicao, pela quantidade que o Estoki informou.
create or replace function public.pecas_devolvidas(p_pedido_id uuid)
returns numeric language sql stable security definer set search_path = '' as $$
  select trim_scale(coalesce(sum(o.quantidade_divergente), 0)) from public.pedido_ocorrencias o where o.pedido_id = p_pedido_id and o.desfecho = 'devolucao';
$$;
revoke all on function public.pecas_devolvidas(uuid) from public, anon, authenticated;

create or replace function public.saldo_retido_por(p_pedido_id uuid)
returns text language sql stable security definer set search_path = '' as $$
  select case
    when public.ocorrencias_abertas_do_pedido(p.id) > 0 then 'ocorrencia_aberta'
    when p.encerrada_em is null and public.pecas_devolvidas(p.id) > 0 then 'peca_devolvida'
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
revoke all on function public.saldo_retido_por(uuid) from public, anon, authenticated;
grant execute on function public.saldo_retido_por(uuid) to service_role;

-- Pecas reprovadas que ainda nao foram repostas nem aceitas numa repescagem.
create or replace function public.reprovadas_pendentes(p_pedido_id uuid)
returns numeric language sql stable security definer set search_path = '' as $$
  with triagens as (
    select distinct on (coalesce(nullif(e.dados ->> 'estoki_triagem_id', ''), 'sem_id'))
           nullif(e.dados ->> 'triagem_origem_id', '') origem,
           coalesce(nullif(btrim(e.dados ->> 'quantidade_recebida'), '')::numeric, 0) recebida,
           coalesce(nullif(btrim(e.dados ->> 'quantidade_reprovada'), '')::numeric, 0) reprovada
      from public.evento_inbox e
     where e.tipo = 'triagem.ok' and lower(e.ids ->> 'supply_pedido_compra_id') = p_pedido_id::text
     order by coalesce(nullif(e.dados ->> 'estoki_triagem_id', ''), 'sem_id'),
              coalesce(e.ocorrido_em, e.recebido_em) desc, e.recebido_em desc
  )
  select greatest(coalesce(sum(reprovada), 0) - coalesce(sum(recebida) filter (where origem is not null), 0), 0) from triagens;
$$;
revoke all on function public.reprovadas_pendentes(uuid) from public, anon, authenticated;

-- Linhas da compra com o preco que de fato se paga: desconto dado no total da ordem se reparte
-- pelas pecas, para preco vezes quantidade nunca passar do total (o Finance recusa).
create or replace function public.linhas_da_compra(p_pedido_id uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  with compra as (select public.dados_da_compra(p_pedido_id) d),
  linhas as (select n, (l ->> 'quantidade')::numeric q, (l ->> 'preco')::numeric preco, (d ->> 'valor_total')::numeric total
               from compra, jsonb_array_elements(d -> 'linhas') with ordinality x(l, n)),
  soma as (select sum(q * preco) valor from linhas)
  select jsonb_agg(jsonb_build_object('quantidade', q, 'preco', case when soma.valor > total then trunc(preco * total / soma.valor, 4) else preco end) order by n)
    from linhas, soma;
$$;
revoke all on function public.linhas_da_compra(uuid) from public, anon, authenticated;

-- Tira o desconto combinado das parcelas ainda nao pagas, da ultima para a primeira. O que nao
-- couber ja foi pago: vira aviso para recuperar com o fornecedor. Interna.
create or replace function public.saldo_abater(p_pedido_id uuid, p_valor numeric)
returns void language plpgsql security definer
set search_path = '' set "request.jwt.claim.role" = 'service_role' as $$
declare
  v_parc record;
  v_falta numeric := p_valor;
  v_menos numeric;
begin
  for v_parc in select g.id, g.valor from public.pagamentos g
                 where g.pedido_id = p_pedido_id and g.status in ('pendente', 'aprovado', 'atrasado')
                 order by g.parcela desc nulls first, g.created_at desc for update loop
    exit when v_falta <= 0;
    v_menos := least(v_parc.valor, v_falta);
    v_falta := v_falta - v_menos;
    update public.pagamentos g
       set valor = g.valor - v_menos, valor_antes_do_encerramento = coalesce(g.valor_antes_do_encerramento, v_parc.valor),
           status = case when g.valor = v_menos then 'cancelado' else g.status end
     where g.id = v_parc.id;
  end loop;
  update public.pedidos p set valor_devido = greatest(p.valor_devido - p_valor, 0) where p.id = p_pedido_id and p.encerrada_em is not null;
  if v_falta > 0 then
    insert into public.system_alerts (tenant_id, alert_type, severity, title, description, message, source, metadata)
    select p.tenant_id, 'compra_valor_a_recuperar', 'HIGH', 'Fornecedor recebeu a mais: OC ' || p.numero,
           'O desconto combinado na ocorrência passa do que falta pagar em R$ ' || replace(to_char(v_falta, 'FM999999990.00'), '.', ',')
             || '. Combine a devolução ou o crédito com o fornecedor.',
           'ocorrencia resolvida com desconto', 'supply', jsonb_build_object('pedido_id', p.id, 'valor_a_recuperar', v_falta)
      from public.pedidos p where p.id = p_pedido_id;
  end if;
end;
$$;
revoke all on function public.saldo_abater(uuid, numeric) from public, anon, authenticated, service_role;

drop function if exists public.fechar_ocorrencia_fornecedor(uuid, text);
CREATE OR REPLACE FUNCTION public.fechar_ocorrencia_fornecedor(p_ocorrencia_id uuid, p_resolucao text DEFAULT NULL::text, p_desfecho text DEFAULT NULL::text, p_valor_abatimento numeric DEFAULT NULL::numeric)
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
  v_abatimento numeric;
  v_encerrada boolean;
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

  IF p_desfecho IS NULL OR p_desfecho NOT IN ('reposicao', 'abatimento', 'conserto_cobrado', 'devolucao', 'aceito_sem_ajuste') THEN
    RAISE EXCEPTION 'desfecho_obrigatorio: escolha como a ocorrência foi resolvida.' USING ERRCODE = '22023';
  END IF;
  IF p_desfecho IN ('abatimento', 'conserto_cobrado') THEN
    -- Quem paga nao define quanto: desconto e de Compras.
    IF NOT (public.has_role(v_uid, 'admin') OR public.has_role(v_uid, 'buyer') OR public.has_role(v_uid, 'coordinator')) THEN
      RAISE EXCEPTION 'sem_permissao: só Compras combina desconto com o fornecedor.' USING ERRCODE = '42501';
    END IF;
    -- Peca reprovada nao se paga: desconto por ela, somado ao encerramento da ordem, descontaria
    -- duas vezes. Se vamos ficar com a peca, o Estoque aprova na repescagem e depois se desconta.
    IF public.reprovadas_pendentes(v_oc.pedido_id) >= coalesce(nullif(v_oc.quantidade_divergente, 0), 1) THEN
      RAISE EXCEPTION 'peca_ainda_reprovada: o Estoque ainda não aprovou estas peças. Para ficar com elas, peça a aprovação ao Estoque e depois combine o desconto; senão, escolha devolução ou reposição.'
        USING ERRCODE = '22023';
    END IF;
    v_abatimento := round(p_valor_abatimento, 2);
    -- `NaN` e maior que qualquer numero: o teto o recusa.
    IF NOT coalesce(v_abatimento > 0 AND v_abatimento <= (SELECT p.valor_total FROM public.pedidos p WHERE p.id = v_oc.pedido_id), false) THEN
      RAISE EXCEPTION 'valor_invalido: informe quanto abater, maior que zero e até o valor da ordem.' USING ERRCODE = '22023';
    END IF;
  ELSIF p_valor_abatimento IS NOT NULL THEN
    RAISE EXCEPTION 'valor_sem_desconto: só desconto e conserto cobrado levam valor.' USING ERRCODE = '22023';
  ELSIF p_desfecho = 'devolucao' THEN
    IF NOT coalesce(v_oc.quantidade_divergente > 0, false) THEN
      RAISE EXCEPTION 'quantidade_desconhecida: o Estoque não informou quantas peças. Peça a correção ao Estoque.' USING ERRCODE = '22023';
    END IF;
    -- Ordem ainda aberta: a devolucao entra na conta do encerramento. Ja encerrada: desconta agora,
    -- pelo preco da ordem (o maior, se houver mais de um), menos o que esta ocorrencia ja descontou.
    SELECT nullif(greatest(least(round(v_oc.quantidade_divergente * coalesce(
             (SELECT max((l ->> 'preco')::numeric) FROM jsonb_array_elements(public.linhas_da_compra(p.id)) l),
             (public.dados_da_compra(p.id) ->> 'valor_total')::numeric / public.quantidade_da_compra(p.id)), 2)
             - coalesce(v_oc.valor_abatimento, 0), p.valor_devido), 0), 0), true
      INTO v_abatimento, v_encerrada FROM public.pedidos p WHERE p.id = v_oc.pedido_id AND p.encerrada_em IS NOT NULL;
  END IF;

  UPDATE public.pedido_ocorrencias
     SET resolvida_em = now(),
         desfecho = p_desfecho,
         valor_abatimento = nullif(coalesce(valor_abatimento, 0) + coalesce(v_abatimento, 0), 0),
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

  IF v_abatimento IS NOT NULL THEN
    PERFORM public.saldo_abater(v_oc.pedido_id, v_abatimento);
  END IF;

  -- Sem outra ocorrencia aberta e com a mercadoria aprovada (mesma conta da triagem), o saldo
  -- do fabricado volta a sair. Encerrar a ocorrencia nao aprova peca reprovada.
  v_retido := public.saldo_retido_por(v_oc.pedido_id);
  v_parcelas := public.saldo_do_fabricado_atualizar(v_oc.pedido_id, true);

  PERFORM public.eventos_publicar(
    p_tipo => 'ocorrencia.resolvida', p_origem => 'supply', p_chave_unica => 'ocorrencia:' || v_oc.ocorrencia_id || ':resolvida' || CASE jsonb_array_length(v_oc.historico) WHEN 0 THEN '' ELSE ':r' || (jsonb_array_length(v_oc.historico) + 1) END,
    p_ids => jsonb_strip_nulls(jsonb_build_object('supply_pedido_compra_id', v_oc.pedido_id::text, 'champions_item_id', v_oc.champions_item_id,
      'champions_pedido_id', v_oc.champions_pedido_id, 'singu_fornecedor_id', v_oc.singu_fornecedor_id)),
    p_dados => jsonb_strip_nulls(jsonb_build_object('ocorrencia_id', v_oc.ocorrencia_id, 'resolvida_em', now(),
      -- Devolucao em ordem ja encerrada sempre leva valor, nem que zero: sem ele o Finance esperaria o encerramento.
      'desfecho', p_desfecho, 'valor_abatimento', CASE WHEN v_encerrada THEN coalesce(v_abatimento, 0) ELSE v_abatimento END)));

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
revoke all on function public.fechar_ocorrencia_fornecedor(uuid, text, text, numeric) from public, anon;
grant execute on function public.fechar_ocorrencia_fornecedor(uuid, text, text, numeric) to authenticated;

create or replace function public.compra_fechar(p_pedido_id uuid, p_motivo text, p_motivo_do_aviso text)
returns jsonb language plpgsql security definer
set search_path = '' set "request.jwt.claim.role" = 'service_role' as $$
declare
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
  -- Devolvida que ja estava entre as reprovadas nao desconta duas vezes.
  select greatest(least(t.aprovada, v_ped.total - public.pecas_devolvidas(p_pedido_id)), 0) into v_final from public.triagem_somada(p_pedido_id) t;
  v_compra := public.dados_da_compra(p_pedido_id) || jsonb_build_object('linhas', public.linhas_da_compra(p_pedido_id));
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
  -- O desconto ja combinado nas ocorrencias tambem sai do devido.
  v_devido := case when v_final = 0 then 0 else round(greatest(v_devido
                - (select coalesce(sum(o.valor_abatimento), 0) from public.pedido_ocorrencias o where o.pedido_id = p_pedido_id), 0), 2) end;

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
         set valor = v_nova, valor_antes_do_encerramento = coalesce(g.valor_antes_do_encerramento, v_parc.valor),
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
  v_antiga record;
  v_aviso text;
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

  INSERT INTO public.evento_inbox (evento_id, tipo, origem, ocorrido_em, ids, dados)
  VALUES (
    p_evento_id, 'ocorrencia.aberta', p_origem, p_ocorrido_em,
    coalesce(p_ids, '{}'::jsonb), coalesce(p_dados, '{}'::jsonb)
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

  -- O Estoki manda a mesma ocorrencia de novo quando a quantidade muda: vale a mais recente.
  -- Zero = nao falta mais nada; encerrar continua sendo decisao de Compras.
  IF v_ocorrencia_id_supply IS NULL THEN
    SELECT o.id, o.pedido_id, o.resolvida_em IS NOT NULL AS resolvida, coalesce(p_ocorrido_em, now()) > greatest(coalesce(o.atualizada_em, o.aberta_em), o.resolvida_em)
             AND v_quantidade IS DISTINCT FROM o.quantidade_divergente AND v_quantidade IS NOT NULL AS mudou
      INTO v_antiga
      FROM public.pedido_ocorrencias o
     WHERE o.tenant_id = v_ped.tenant_id AND o.origem = p_origem AND o.ocorrencia_id = v_ocorrencia_id FOR UPDATE;
    IF v_antiga.pedido_id IS DISTINCT FROM v_ped.id THEN
      RAISE EXCEPTION 'ocorrencia_de_outra_ordem: a ocorrencia % ja existe em outra ordem de compra.', v_ocorrencia_id USING ERRCODE = '22023';
    END IF;
    IF v_antiga.mudou AND NOT (v_antiga.resolvida AND v_quantidade = 0) THEN
      UPDATE public.pedido_ocorrencias o
         SET quantidade_divergente = v_quantidade, detalhes = coalesce(p_dados, o.detalhes), atualizada_em = coalesce(p_ocorrido_em, now()),
             historico = CASE WHEN v_antiga.resolvida THEN o.historico || jsonb_build_object('resolvida_em', o.resolvida_em, 'resolvida_por', o.resolvida_por,
               'desfecho', o.desfecho, 'resolucao', o.resolucao, 'quantidade', o.quantidade_divergente, 'valor_abatimento', o.valor_abatimento) ELSE o.historico END,
             resolvida_em = NULL, resolvida_por = NULL, resolucao = NULL, desfecho = NULL
       WHERE o.id = v_antiga.id;
      PERFORM public.saldo_do_fabricado_atualizar(v_ped.id, false);
      v_aviso := CASE WHEN v_antiga.resolvida THEN 'ocorrencia_reaberta' WHEN v_quantidade = 0 THEN 'ocorrencia_sem_divergencia' END;
    END IF;
    IF v_aviso IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.system_alerts a WHERE a.resolved_at IS NULL
         AND a.alert_type = v_aviso AND a.metadata ->> 'ocorrencia_id' = v_ocorrencia_id) THEN
      INSERT INTO public.system_alerts (tenant_id, alert_type, severity, title, description, message, source, metadata)
      VALUES (v_ped.tenant_id, v_aviso, CASE v_aviso WHEN 'ocorrencia_reaberta' THEN 'HIGH' ELSE 'MEDIUM' END,
              CASE v_aviso WHEN 'ocorrencia_reaberta' THEN 'O Estoque reabriu uma ocorrência já encerrada' ELSE 'Ocorrência sem divergência: confira e encerre' END,
              CASE v_aviso WHEN 'ocorrencia_reaberta' THEN 'A ocorrência ' || v_ocorrencia_id || ' tinha sido encerrada, e o Estoque agora informa ' || trim_scale(v_quantidade) || ' peças. O que ainda não foi pago ficou retido; resolva de novo com o fornecedor.'
                   ELSE 'O Estoque informou que não falta mais nada na ocorrência ' || v_ocorrencia_id || '. Encerre a ocorrência na ordem de compra.' END,
              'ocorrencia.aberta reenviada', 'supply', jsonb_build_object('pedido_id', v_ped.id, 'ocorrencia_id', v_ocorrencia_id, 'quantidade', v_quantidade));
    END IF;
  END IF;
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
    'aberta', EXISTS (SELECT 1 FROM public.pedido_ocorrencias o WHERE o.id = v_ocorrencia_id_supply AND o.resolvida_em IS NULL),
    'ocorrencias_abertas', v_abertas,
    'parcela_ja_liberada', v_parcela_liberada
  );
END;
$function$;
