-- Compra encerrada com menos pecas, e a quantidade da compra no pedido de pagamento (E354).
--
-- 1. `pagamento.solicitado` leva `compra.quantidade_total`: sem ela o Finance nao sabe se a
--    compra esta completa e retem o saldo, inclusive o da compra lisa.
-- 2. O fornecedor nao vai repor: Compras encerra a ordem e escreve so o motivo. A quantidade
--    final e a soma aprovada nas triagens do Estoki; ninguem digita quantidade nem valor. Paga-se
--    o total da ordem menos as pecas que faltaram; o que ja saiu a mais vira aviso a Compras.
-- 3. Cancelar uma ordem ja emitida ou ja pedida ao Financeiro tambem encerra a compra.
-- Sai `compra.encerrada` v1 (kit 0.23.3). Contrato: docs do Finance, saldo-da-compra.md.
-- Idempotente. Volta: supabase/rollbacks/20270112120000_revert_compra_encerrada_e_quantidade.sql.

alter table public.pedidos
  add column if not exists encerrada_em timestamptz,
  add column if not exists encerrada_por uuid,
  add column if not exists encerramento_motivo text,
  add column if not exists quantidade_final numeric,
  add column if not exists valor_devido numeric,
  add column if not exists compra_retrato jsonb;
alter table public.pagamentos add column if not exists valor_antes_do_encerramento numeric;

-- A compra como foi pedida ao Financeiro: linhas (quantidade e preco) e valor total. O retrato e
-- gravado no pedido de pagamento; editar a ordem ou a cotacao depois disso nao muda a conta.
-- Antes dele, vale a ordem viva. Ordem sem linha de item: a cotacao vencedora ou a solicitacao,
-- como em `publicar_compra_emitida`.
create or replace function public.dados_da_compra(p_pedido_id uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(p.compra_retrato, jsonb_build_object('valor_total', p.valor_total, 'linhas', coalesce(
           (select jsonb_agg(jsonb_build_object('quantidade', i.quantidade, 'preco', i.valor_unitario) order by i.created_at, i.id)
              from public.pedido_itens i where i.pedido_id = p.id),
           jsonb_build_array(jsonb_build_object('quantidade', coalesce(c.quantidade, s.quantidade), 'preco', c.valor_unitario)))))
    from public.pedidos p
    left join public.cotacoes c on c.id = p.cotacao_id
    left join public.solicitacoes s on s.id = p.solicitacao_id
   where p.id = p_pedido_id;
$$;
revoke all on function public.dados_da_compra(uuid) from public, anon, authenticated;

-- Pecas da ordem. Nulo = nao informada.
create or replace function public.quantidade_da_compra(p_pedido_id uuid)
returns numeric language sql stable security definer set search_path = '' as $$
  select nullif(sum((l ->> 'quantidade')::numeric), 0) from jsonb_array_elements(public.dados_da_compra(p_pedido_id) -> 'linhas') l;
$$;
revoke all on function public.quantidade_da_compra(uuid) from public, anon, authenticated;
grant execute on function public.quantidade_da_compra(uuid) to service_role;

-- Interna: a guarda de `pedidos` recusa o usuario, entao roda com o papel do servidor.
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
revoke all on function public.compra_guardar_retrato(uuid) from public, anon, authenticated, service_role;

-- Por que o saldo ainda nao pode sair. Nulo = pode. Ordem encerrada: basta ter sido aprovado o
-- que ela aceitou.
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
revoke all on function public.saldo_retido_por(uuid) from public, anon, authenticated;
grant execute on function public.saldo_retido_por(uuid) to service_role;

-- O que chega do Estoki e o que o encerramento calcula: usuario nao escreve.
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

-- Fecha a compra: guarda a quantidade final, ajusta as parcelas que ainda nao sairam e publica.
-- Interna. O papel do servidor vale so enquanto ela roda: as guardas de `pedidos` e de
-- `pagamentos` recusam o usuario. Ele e posto e devolvido dentro da funcao, porque no cabecalho so
-- superusuario pode, e quem aplica em producao nao e.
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
revoke all on function public.compra_fechar(uuid, text, text) from public, anon, authenticated, service_role;

-- Compras encerra a ordem que nao vai completar.
create or replace function public.encerrar_compra(p_pedido_id uuid, p_motivo text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_ped record;
  v_tri record;
  v_uid uuid := auth.uid();
  v_motivo text := left(btrim(coalesce(p_motivo, '')), 500);
begin
  select p.id, p.numero, p.tenant_id, p.status, p.encerrada_em into v_ped from public.pedidos p where p.id = p_pedido_id for update;
  if v_uid is null or not found or not (public.has_role(v_uid, 'admin') or (public.tenant_in_my_group(v_ped.tenant_id)
       and (public.has_role(v_uid, 'buyer') or public.has_role(v_uid, 'coordinator')))) then
    raise exception 'sem_permissao: só Compras encerra uma ordem de compra.' using errcode = '42501';
  end if;
  if length(v_motivo) < 5 then
    raise exception 'motivo_obrigatorio: escreva por que a ordem fecha com menos peças.' using errcode = '22023';
  end if;
  if v_ped.encerrada_em is null then
    if v_ped.status not in ('aprovado', 'enviado', 'em_transito', 'entregue', 'parcial') then
      raise exception 'ordem_nao_emitida: a ordem % não está em andamento.', v_ped.numero using errcode = '22023';
    end if;
    if public.ocorrencias_abertas_do_pedido(p_pedido_id) > 0 then
      raise exception 'ocorrencia_aberta: encerre antes as ocorrências abertas da ordem %.', v_ped.numero using errcode = '22023';
    end if;
    select t.avisos, t.repetida into v_tri from public.triagem_somada(p_pedido_id) t;
    if v_tri.avisos = 0 and v_ped.status in ('entregue', 'parcial') then
      raise exception 'sem_triagem: a mercadoria da ordem % chegou e o Estoque ainda não informou a triagem.', v_ped.numero using errcode = '22023';
    end if;
    if v_tri.repetida then
      raise exception 'triagem_repetida: a soma das triagens da ordem % passa do que chegou. Confira com o Estoque.', v_ped.numero using errcode = '22023';
    end if;
    if public.saldo_retido_por(p_pedido_id) is null then
      raise exception 'compra_completa: a ordem % já está completa.', v_ped.numero using errcode = '22023';
    end if;
  end if;
  return public.compra_fechar(p_pedido_id, v_motivo, v_motivo);
end;
$$;
revoke all on function public.encerrar_compra(uuid, text) from public, anon;
grant execute on function public.encerrar_compra(uuid, text) to authenticated;

-- Ordem cancelada depois de sair do Supply: quem espera a mercadoria ou o pagamento fica sabendo.
create or replace function public.compra_cancelada_encerra()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_aprovadas numeric := (select t.aprovada from public.triagem_somada(new.id) t);
begin
  -- Ordem cancelada nao deve nada. Com peca ja aprovada pelo Estoque o caminho e encerrar.
  if new.encerrada_em is null and v_aprovadas > 0 then
    raise exception 'A ordem % tem % peças aprovadas pelo Estoque. Em vez de cancelar, encerre a ordem: o Financeiro paga só essas peças.', new.numero, v_aprovadas
      using errcode = '23514';
  end if;
  if new.encerrada_em is null and coalesce(public.quantidade_da_compra(new.id), 0) > 0
     and exists (select 1 from public.outbox o where o.chave_unica in ('compra.emitida:' || new.id, 'pagamento.solicitado:' || new.id)) then
    perform public.compra_fechar(new.id, new.motivo_cancelamento, 'Compra cancelada');
  end if;
  return new;
end;
$$;
revoke all on function public.compra_cancelada_encerra() from public, anon, authenticated;
drop trigger if exists a3_compra_cancelada_encerra on public.pedidos;
create trigger a3_compra_cancelada_encerra after update of status on public.pedidos
  for each row when (new.status = 'cancelado' and old.status is distinct from 'cancelado')
  execute function public.compra_cancelada_encerra();

-- O que a tela da ordem mostra: a mesma conta que segura ou solta o saldo.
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
revoke all on function public.situacao_da_compra(uuid) from public, anon;
grant execute on function public.situacao_da_compra(uuid) to authenticated;

CREATE OR REPLACE FUNCTION public.registrar_triagem_ok(p_evento_id uuid, p_origem text, p_ocorrido_em timestamp with time zone, p_ids jsonb, p_dados jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_pedido_id uuid;
  v_pedido_id_text text;
  v_ped record;
  v_qtd_aprovada numeric;
  v_qtd_recebida numeric;
  v_qtd_reprovada numeric;
  v_total_pedido numeric;
  v_itens integer;
  v_liberacao text;
  v_status text;
  v_status_antes text;
  v_parcelas integer := 0;
  v_item_triagem text;
  v_item_oc uuid;
  v_uuid text := '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$';
  v_conferencia boolean := false;
  v_total_consistente boolean := false;
  v_motivo text;
  v_ocorrencias_abertas integer := 0;
  v_aprovada_somada numeric := 0;
  v_encerrada boolean := false;
  c_ja_aprovada text[] := ARRAY['aprovado', 'enviado', 'em_transito', 'entregue', 'parcial'];
BEGIN
  IF p_origem IS DISTINCT FROM 'estoki' THEN
    RAISE EXCEPTION 'origem_invalida: triagem.ok so e aceito do Estoki (veio %).', p_origem
      USING ERRCODE = '22023';
  END IF;

  v_pedido_id_text := nullif(btrim(coalesce(p_ids ->> 'supply_pedido_compra_id', '')), '');
  IF v_pedido_id_text ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN
    v_pedido_id := lower(v_pedido_id_text)::uuid;
  END IF;
  IF v_pedido_id IS NULL THEN
    RAISE EXCEPTION 'pedido_desconhecido: o evento nao trouxe supply_pedido_compra_id.'
      USING ERRCODE = 'P0002';
  END IF;

  -- Campos obrigatorios: ausente nao vira padrao (achado 1).
  v_liberacao := nullif(btrim(coalesce(p_dados ->> 'liberacao', '')), '');
  IF v_liberacao IS NULL THEN
    RAISE EXCEPTION 'triagem_incompleta: o evento nao trouxe `liberacao` (total|parcial); nada foi registrado nem liberado.'
      USING ERRCODE = '22023';
  END IF;
  IF v_liberacao NOT IN ('total', 'parcial') THEN
    RAISE EXCEPTION 'triagem_incompleta: `liberacao` = % nao e total nem parcial.', v_liberacao
      USING ERRCODE = '22023';
  END IF;

  v_qtd_aprovada := nullif(btrim(coalesce(p_dados ->> 'quantidade_aprovada', '')), '')::numeric;
  IF v_qtd_aprovada IS NULL OR v_qtd_aprovada <= 0 THEN
    RAISE EXCEPTION 'triagem_sem_aprovacao: quantidade_aprovada tem de ser maior que zero.'
      USING ERRCODE = '22023';
  END IF;

  v_qtd_recebida := nullif(btrim(coalesce(p_dados ->> 'quantidade_recebida', '')), '')::numeric;
  IF v_qtd_recebida IS NULL THEN
    RAISE EXCEPTION 'triagem_incompleta: o evento nao trouxe `quantidade_recebida`; nada foi registrado nem liberado.'
      USING ERRCODE = '22023';
  END IF;
  IF v_qtd_recebida < 0 THEN
    RAISE EXCEPTION 'triagem_incompleta: `quantidade_recebida` = % e negativo.', v_qtd_recebida
      USING ERRCODE = '22023';
  END IF;

  v_qtd_reprovada := coalesce(nullif(btrim(coalesce(p_dados ->> 'quantidade_reprovada', '')), '')::numeric, 0);

  -- Idempotencia: o mesmo evento_id nao processa duas vezes.
  INSERT INTO public.evento_inbox (evento_id, tipo, origem, ocorrido_em, ids, dados)
  VALUES (
    p_evento_id, 'triagem.ok', p_origem, p_ocorrido_em,
    coalesce(p_ids, '{}'::jsonb), coalesce(p_dados, '{}'::jsonb)
  )
  ON CONFLICT (evento_id) DO NOTHING;

  IF NOT FOUND THEN
    SELECT p.status INTO v_status FROM public.pedidos p WHERE p.id = v_pedido_id;
    RETURN jsonb_build_object(
      'repetido', true, 'pedido_id', v_pedido_id, 'status', v_status, 'parcelas_liberadas', 0
    );
  END IF;

  SELECT p.id, p.tenant_id, p.status, p.solicitacao_id, p.fornecedor_id, p.triagem_ok_em
    INTO v_ped
    FROM public.pedidos p
   WHERE p.id = v_pedido_id
     FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'pedido_desconhecido: a OC % nao existe no Supply.', v_pedido_id
      USING ERRCODE = 'P0002';
  END IF;

  SELECT count(*) INTO v_itens FROM public.pedido_itens i WHERE i.pedido_id = v_ped.id;
  -- Ordem encerrada por Compras: vale a quantidade com que ela fechou.
  SELECT coalesce(p.quantidade_final, public.quantidade_da_compra(p.id)), p.encerrada_em IS NOT NULL
    INTO v_total_pedido, v_encerrada
    FROM public.pedidos p WHERE p.id = v_ped.id;

  -- Achado 2: item divergente nao segue. A OC tem um item so (quando ha mais de um
  -- a comparacao por item nao se aplica) e o `champions_item_id` do evento e' outro
  -- uuid: o fato nao pertence a esta OC.
  v_item_triagem := nullif(btrim(coalesce(p_ids ->> 'champions_item_id', '')), '');
  IF v_item_triagem IS NOT NULL AND v_ped.solicitacao_id IS NOT NULL THEN
    SELECT s.champions_item_id INTO v_item_oc FROM public.solicitacoes s WHERE s.id = v_ped.solicitacao_id;
  END IF;
  IF v_item_oc IS NOT NULL AND v_item_triagem ~* v_uuid
     AND v_item_oc::text IS DISTINCT FROM lower(v_item_triagem)
     AND v_itens <= 1 THEN
    RAISE EXCEPTION 'triagem_de_outro_item: o item % do evento nao e o item % da OC %; nada foi registrado nem liberado.',
      v_item_triagem, v_item_oc, v_ped.id
      USING ERRCODE = '22023';
  END IF;

  -- Quantidade conferida por item: OC de um item confere direto; OC de varios itens
  -- fica com o conferente (o evento traz o total, nao a quebra por item) -- achado 5
  -- pede que isso apareca na tela, nao so no log.
  IF v_itens = 1 THEN
    UPDATE public.pedido_itens
       SET quantidade_recebida = greatest(coalesce(quantidade_recebida, 0), v_qtd_recebida::integer)
     WHERE pedido_id = v_ped.id;
  ELSIF v_itens > 1 AND NOT v_encerrada THEN
    v_conferencia := true;
  END IF;

  -- Soma das triagens (a original e as reposicoes, que trazem so as pecas novas) cobrindo o
  -- total da OC. Com mais de um item o aviso traz so um total, sem a quebra por item: nao da
  -- para dizer que esta completa, ate Compras encerrar a ordem.
  SELECT s.aprovada, NOT v_conferencia AND NOT s.repetida AND coalesce(s.aprovada >= v_total_pedido, false)
    INTO v_aprovada_somada, v_total_consistente
    FROM public.triagem_somada(v_ped.id) s;

  -- Achado 3: nenhuma transicao de status. A OC so aparece como recebida quando o
  -- conferente/Compras marca; `data_entrega` tambem fica intocada.
  v_status := v_ped.status;
  v_status_antes := v_status;

  UPDATE public.pedidos
     SET triagem_ok_em = coalesce(triagem_ok_em, p_ocorrido_em),
         triagem_resumo = jsonb_strip_nulls(jsonb_build_object(
           'resultado', p_dados ->> 'resultado',
           'liberacao', v_liberacao,
           'quantidade_aprovada', v_qtd_aprovada,
           'quantidade_aprovada_somada', v_aprovada_somada,
           'quantidade_recebida', v_qtd_recebida,
           'quantidade_reprovada', p_dados ->> 'quantidade_reprovada',
           'quantidade_liberada', p_dados ->> 'quantidade_liberada',
           'lote', p_dados ->> 'lote',
           'estoki_triagem_id', p_dados ->> 'estoki_triagem_id',
           'estoki_lote_id', p_dados ->> 'estoki_lote_id',
           'repescagem', p_dados ->> 'repescagem',
           'aprovado_em', p_dados ->> 'aprovado_em',
           'recebido_em', p_ocorrido_em,
           'evento_id', p_evento_id
         ))
   WHERE id = v_ped.id;

  -- RN-34: ocorrencia de fornecedor aberta na OC segura a parcela mesmo com liberacao total em
  -- OC aprovada (o comprador encerra em fechar_ocorrencia_fornecedor).
  v_ocorrencias_abertas := public.ocorrencias_abertas_do_pedido(v_ped.id);

  -- Saldo do fabricado: a mesma conta do encerramento da ocorrencia (saldo_retido_por).
  v_parcelas := public.saldo_do_fabricado_atualizar(v_ped.id, true);

  UPDATE public.evento_inbox SET processado_em = now() WHERE evento_id = p_evento_id;

  -- Achado 5: o que ficou retido/ambiguo vira alerta na tela de Compras.
  v_motivo := CASE
    WHEN v_encerrada AND v_aprovada_somada > v_total_pedido THEN 'triagem_depois_de_encerrada'
    WHEN v_liberacao <> 'total' AND NOT v_total_consistente THEN 'triagem_parcial'
    WHEN v_status NOT IN ('aprovado', 'enviado', 'em_transito', 'entregue', 'parcial') THEN 'triagem_retenida'
    WHEN v_conferencia THEN 'triagem_conferir_quantidade'
    WHEN NOT v_total_consistente THEN 'triagem_total_inconsistente'
    ELSE NULL
  END;

  IF v_motivo IS NOT NULL THEN
    IF NOT EXISTS (
      SELECT 1 FROM public.system_alerts a
       WHERE a.resolved_at IS NULL
         AND a.source = 'supply'
         AND a.alert_type = v_motivo
         AND a.metadata ->> 'pedido_id' = v_ped.id::text
    ) THEN
      INSERT INTO public.system_alerts (tenant_id, alert_type, severity, title, description, message, source, metadata)
      VALUES (
        v_ped.tenant_id,
        v_motivo,
        CASE v_motivo WHEN 'triagem_retenida' THEN 'HIGH' WHEN 'triagem_total_inconsistente' THEN 'HIGH' ELSE 'MEDIUM' END,
        'Triagem do fabricado exige acao: OC ' || coalesce((SELECT p.numero FROM public.pedidos p WHERE p.id = v_ped.id), v_ped.id::text),
        CASE v_motivo
          WHEN 'triagem_parcial' THEN 'A triagem veio parcial: o saldo do fabricado segue retido (RN-34). Confira a repescagem com o fornecedor.'
          WHEN 'triagem_retenida' THEN 'A triagem chegou, mas a OC ainda nao esta aprovada: o saldo do fabricado segue retido ate a aprovacao.'
          WHEN 'triagem_depois_de_encerrada' THEN 'Chegaram pecas aprovadas depois de Compras encerrar a ordem: ' || v_aprovada_somada || ' aprovadas, ordem encerrada com ' || v_total_pedido || '. O valor nao muda sozinho: combine com o fornecedor.'
          WHEN 'triagem_total_inconsistente' THEN CASE public.saldo_retido_por(v_ped.id)
            WHEN 'triagem_repetida' THEN 'A soma das triagens de um lote passa do que chegou nele: alguma peca foi contada duas vezes. O saldo segue retido; confira com o Estoque.'
            ELSE 'Ha ' || v_aprovada_somada || ' pecas aprovadas de ' || coalesce(v_total_pedido::text, 'quantidade nao informada') || ': o saldo do fabricado segue retido.' END
          ELSE 'A OC tem mais de um item e a triagem traz uma quantidade so: informe a quantidade recebida por item no Recebimento.'
        END,
        'triagem.ok recebida em ' || coalesce(p_ocorrido_em::text, now()::text) || ' (liberacao ' || v_liberacao || ').',
        'supply',
        jsonb_build_object(
          'pedido_id', v_ped.id,
          'evento_id', p_evento_id,
          'liberacao', v_liberacao,
          'quantidade_aprovada', v_qtd_aprovada,
          'quantidade_recebida', v_qtd_recebida,
          'quantidade_reprovada', v_qtd_reprovada,
          'total_pedido', v_total_pedido,
          'status_pedido', v_status
        )
      );
    END IF;
  ELSE
    -- Triagem total consistente em OC aprovada: fecha o que estava aberto por este caminho.
    UPDATE public.system_alerts a
       SET resolved_at = now()
     WHERE a.resolved_at IS NULL
       AND a.source = 'supply'
       AND a.alert_type IN ('triagem_parcial', 'triagem_retenida', 'triagem_conferir_quantidade', 'triagem_total_inconsistente')
       AND a.metadata ->> 'pedido_id' = v_ped.id::text;
  END IF;

  RETURN jsonb_build_object(
    'repetido', false,
    'pedido_id', v_ped.id,
    'status', v_status,
    'status_antes', v_status_antes,
    'liberacao', v_liberacao,
    'quantidade_aprovada', v_qtd_aprovada,
    'quantidade_recebida', v_qtd_recebida,
    'parcelas_liberadas', v_parcelas,
    'ocorrencias_abertas', v_ocorrencias_abertas,
    'alerta', v_motivo
  );
END;
$function$;

CREATE OR REPLACE FUNCTION public.registrar_pedido_pagamento(p_pedido_id uuid, p_parcelas jsonb, p_prioridade text, p_cost_center_id uuid, p_banco_pagador text, p_forma_pagamento text, p_solicitante uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_ped public.pedidos%ROWTYPE;
  v_forn record;
  v_emp record;
  v_cc jsonb;  -- NULL quando a OC nao informa centro de custo
  v_chave text;
  v_existente jsonb;
  v_n integer;
  v_item jsonb;
  v_pct numeric;
  v_soma numeric := 0;
  v_entrada numeric := 0;
  v_tem_triagem boolean := false;
  v_gatilho text;
  v_venc date;
  v_k integer := 0;
  v_valor numeric;
  v_acum numeric := 0;
  v_pag_id uuid;
  v_numero text;
  v_parcelas_evento jsonb := '[]'::jsonb;
  v_evento_id uuid;  -- vem de eventos_publicar (null quando nao ha destino ativo)
  v_banco text := NULLIF(btrim(p_banco_pagador), '');
BEGIN
  SELECT * INTO v_ped FROM public.pedidos WHERE id = p_pedido_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Pedido de compra % não encontrado.', p_pedido_id USING ERRCODE = 'P0002';
  END IF;

  -- Idempotente por OC: pedir de novo devolve o que ja foi pedido.
  -- A trava passa a ser a chave de negocio na outbox do kit.
  v_chave := 'pagamento.solicitado:' || v_ped.id::text;
  SELECT jsonb_build_object('evento_id', o.evento_id, 'dados', o.dados)
    INTO v_existente
    FROM public.outbox o
   WHERE o.tipo = 'pagamento.solicitado' AND o.chave_unica = v_chave
   LIMIT 1;
  IF v_existente IS NOT NULL THEN
    RETURN jsonb_build_object(
      'evento_id', v_existente ->> 'evento_id',
      'ja_solicitado', true,
      'parcelas', v_existente #> '{dados,parcelas}'
    );
  END IF;

  -- Transicao: ate o merge quem publicava era a `integration_outbox` legada.
  -- Sem olhar para ela, a OC ja pedida pelo caminho antigo seria pedida de novo
  -- (e as parcelas duplicariam no Financeiro). As parcelas voltam do lugar
  -- definitivo, `pagamentos`.
  IF EXISTS (SELECT 1 FROM public.integration_outbox io
              WHERE io.payload ->> 'idempotency_key' = v_chave) THEN
    SELECT COALESCE(jsonb_agg(jsonb_build_object(
             'parcela', p.parcela,
             'idempotency_key', p.idempotency_key,
             'pagamento_id', p.id,
             'numero', p.numero,
             'percentual', p.percentual,
             'valor', p.valor,
             'gatilho', p.gatilho,
             'vencimento', p.data_vencimento
           ) ORDER BY p.parcela), '[]'::jsonb)
      INTO v_parcelas_evento
      FROM public.pagamentos p
     WHERE p.pedido_id = v_ped.id AND p.status <> 'cancelado';
    RETURN jsonb_build_object('evento_id', null, 'ja_solicitado', true,
                              'parcelas', v_parcelas_evento);
  END IF;

  IF v_ped.status = 'cancelado' THEN
    RAISE EXCEPTION 'Pedido % está cancelado: não gera pedido de pagamento.', v_ped.numero USING ERRCODE = '22023';
  END IF;
  IF COALESCE(v_ped.valor_total, 0) <= 0 THEN
    RAISE EXCEPTION 'Pedido % sem valor total: não há o que pagar.', v_ped.numero USING ERRCODE = '22023';
  END IF;
  IF EXISTS (SELECT 1 FROM public.pagamentos p
              WHERE p.pedido_id = v_ped.id AND p.status <> 'cancelado') THEN
    RAISE EXCEPTION 'Pedido % já tem pagamento registrado fora do pedido de pagamento: confira com o Financeiro.', v_ped.numero
      USING ERRCODE = '23505';
  END IF;

  IF COALESCE(p_prioridade, '') NOT IN ('urgente', 'diaria') THEN
    RAISE EXCEPTION 'Prioridade deve ser urgente ou diaria.' USING ERRCODE = '22023';
  END IF;
  IF p_forma_pagamento IS NOT NULL
     AND p_forma_pagamento NOT IN ('boleto', 'pix', 'transferencia', 'cartao', 'cheque') THEN
    RAISE EXCEPTION 'Forma de pagamento inválida: %.', p_forma_pagamento USING ERRCODE = '22023';
  END IF;

  IF p_parcelas IS NULL OR jsonb_typeof(p_parcelas) <> 'array' THEN
    RAISE EXCEPTION 'Informe as parcelas.' USING ERRCODE = '22023';
  END IF;
  v_n := jsonb_array_length(p_parcelas);
  IF v_n < 1 OR v_n > 12 THEN
    RAISE EXCEPTION 'O pedido de pagamento precisa de 1 a 12 parcelas (recebidas: %).', v_n USING ERRCODE = '22023';
  END IF;

  -- Validacao das parcelas antes de gravar qualquer coisa.
  FOR v_item IN SELECT value FROM jsonb_array_elements(p_parcelas) LOOP
    v_pct := (v_item ->> 'percentual')::numeric;
    v_gatilho := v_item ->> 'gatilho';
    IF v_pct IS NULL OR v_pct <= 0 OR v_pct > 100 THEN
      RAISE EXCEPTION 'Percentual de parcela inválido: %.', v_item ->> 'percentual' USING ERRCODE = '22023';
    END IF;
    IF COALESCE(v_gatilho, '') NOT IN ('entrada', 'triagem_aprovada', 'recebimento_conferido', 'coleta_liberada') THEN
      RAISE EXCEPTION 'Gatilho de parcela inválido: %.', COALESCE(v_gatilho, '(vazio)') USING ERRCODE = '22023';
    END IF;
    v_soma := v_soma + v_pct;
    IF v_gatilho = 'entrada' THEN v_entrada := v_entrada + v_pct; END IF;
    IF v_gatilho = 'triagem_aprovada' THEN v_tem_triagem := true; END IF;
  END LOOP;

  IF abs(v_soma - 100) > 0.01 THEN
    RAISE EXCEPTION 'As parcelas somam % por cento; precisam somar 100 por cento.', v_soma USING ERRCODE = '22023';
  END IF;
  -- RN-21/A3: fabricado paga ate 50% de sinal; o saldo so depois da triagem.
  IF v_tem_triagem AND v_entrada > 50 THEN
    RAISE EXCEPTION 'Fabricado: o sinal vai até 50%%; o saldo só após a triagem aprovada (DD-48).' USING ERRCODE = '22023';
  END IF;

  SELECT f.id, f.razao_social, f.cnpj INTO v_forn
    FROM public.fornecedores f WHERE f.id = v_ped.fornecedor_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Fornecedor do pedido % não encontrado no cadastro.', v_ped.numero USING ERRCODE = 'P0002';
  END IF;

  SELECT t.id, t.razao_social, t.nome_fantasia, t.cnpj, t.empresa_codigo INTO v_emp
    FROM public.tenants t WHERE t.id = v_ped.tenant_id;

  IF p_cost_center_id IS NOT NULL THEN
    SELECT jsonb_build_object('id', c.id, 'code', c.code, 'name', c.name) INTO v_cc
      FROM public.cost_centers c
     WHERE c.id = p_cost_center_id AND c.tenant_id = v_ped.tenant_id;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Centro de custo não pertence à empresa do pedido.' USING ERRCODE = '22023';
    END IF;
  END IF;

  -- Sem destino ativo que assine `pagamento.solicitado` nao ha caminho ate o
  -- Finance. A checagem vem ANTES de gravar qualquer parcela: `eventos_publicar`
  -- devolveria null com as parcelas ja gravadas, a tela diria 'Pagamento pedido
  -- ao Financeiro' e pedir de novo cairia na trava -- falso sucesso.
  --   * pedido manual (p_solicitante nao nulo): erro visivel, nada gravado;
  --   * gatilho de entrega (solicitante nulo): a OC continua mudando de status
  --     (entrega nao pode falhar por causa da rota do Finance); fica o rastro em
  --     `evento_publicacao_falha` e nenhuma parcela e' criada.
  IF NOT EXISTS (SELECT 1 FROM public.evento_destinos d
                  WHERE d.ativo AND 'pagamento.solicitado' = ANY (d.tipos)) THEN
    INSERT INTO public.evento_publicacao_falha (tipo, chave_negocio, origem, motivo)
    VALUES ('pagamento.solicitado', v_chave, 'supply', 'sem_destino');
    IF p_solicitante IS NOT NULL THEN
      RAISE EXCEPTION 'Nenhum destino ativo recebe pagamento.solicitado: o pedido de pagamento do pedido % não foi registrado (nenhuma parcela gravada). Avise o TI.', v_ped.numero
        USING ERRCODE = '22023';
    END IF;
    RETURN jsonb_build_object('evento_id', null, 'ja_solicitado', false, 'parcelas', '[]'::jsonb);
  END IF;

  -- Uma linha em pagamentos por parcela (status pendente = pedido ao Finance).
  FOR v_item IN SELECT value FROM jsonb_array_elements(p_parcelas) LOOP
    v_k := v_k + 1;
    v_pct := (v_item ->> 'percentual')::numeric;
    v_gatilho := v_item ->> 'gatilho';
    v_venc := NULLIF(v_item ->> 'vencimento', '')::date;
    IF v_k = v_n THEN
      v_valor := round(v_ped.valor_total - v_acum, 2);  -- a ultima leva o arredondamento
    ELSE
      v_valor := round(v_ped.valor_total * v_pct / 100, 2);
    END IF;
    v_acum := v_acum + v_valor;
    v_venc := COALESCE(v_venc, CASE WHEN v_gatilho = 'entrada' THEN CURRENT_DATE ELSE CURRENT_DATE + 30 END);

    v_numero := public.generate_sequential_number('PAG', 'pagamentos');
    INSERT INTO public.pagamentos (
      numero, pedido_id, fornecedor_id, valor, data_vencimento, status,
      organization_id, tenant_id, cost_center_id, forma_pagamento, created_by,
      parcela, gatilho, percentual, prioridade, banco_pagador, idempotency_key
    ) VALUES (
      v_numero, v_ped.id, v_ped.fornecedor_id, v_valor, v_venc, 'pendente',
      v_ped.organization_id, v_ped.tenant_id, p_cost_center_id, p_forma_pagamento, p_solicitante,
      v_k, v_gatilho, v_pct, p_prioridade, v_banco, v_ped.id::text || ':' || v_k::text
    )
    RETURNING id INTO v_pag_id;

    v_parcelas_evento := v_parcelas_evento || jsonb_build_object(
      'parcela', v_k,
      'idempotency_key', v_ped.id::text || ':' || v_k::text,
      'pagamento_id', v_pag_id,
      'numero', v_numero,
      'percentual', v_pct,
      'valor', v_valor,
      'gatilho', v_gatilho,
      'vencimento', v_venc
    );
  END LOOP;

  -- Mesma publicacao, agora pela outbox do kit: a rota do Finance deixa de
  -- ser `env:FINANCE_INBOX_URL` hardcoded e vira a linha `finance` de
  -- `evento_destinos`. `eventos_publicar` devolve null quando nenhum destino
  -- ativo assina `pagamento.solicitado`; nesse caso o rastro fica em
  -- `evento_publicacao_falha` e este RPC responde `evento_id: null` -- nao
  -- bloqueia a OC entregue, que e' quem chama pelo gatilho.
  PERFORM public.compra_guardar_retrato(v_ped.id);
  v_evento_id := public.eventos_publicar(
    p_tipo        => 'pagamento.solicitado',
    p_origem      => 'supply',
    p_chave_unica => v_chave,
    p_ids         => jsonb_build_object('supply_pedido_compra_id', v_ped.id::text),
    p_dados       => jsonb_build_object(
      'compra', jsonb_build_object(
        'id', v_ped.id, 'numero', v_ped.numero,
        'valor_total', v_ped.valor_total,
        'quantidade_total', public.quantidade_da_compra(v_ped.id),
        'moeda', COALESCE(v_ped.moeda, v_ped.currency)
      ),
      -- Favorecido por referencia ao cadastro: chave PIX/conta saem do
      -- cadastro validado do fornecedor, nunca deste evento (A10).
      'favorecido', jsonb_build_object(
        'tipo', 'fornecedor', 'fornecedor_id', v_forn.id,
        'cnpj', v_forn.cnpj, 'razao_social', v_forn.razao_social
      ),
      'empresa_pagadora', jsonb_build_object(
        'tenant_id', v_ped.tenant_id, 'cnpj', v_emp.cnpj,
        'razao_social', COALESCE(v_emp.razao_social, v_emp.nome_fantasia),
        'empresa_codigo', v_emp.empresa_codigo
      ),
      'banco_pagador', v_banco,
      'centro_custo', v_cc,
      'prioridade', p_prioridade,
      'forma_pagamento', p_forma_pagamento,
      -- Quem pede nao aprova: o Finance recusa aprovacao deste usuario.
      'solicitante_id', p_solicitante,
      'parcelas', v_parcelas_evento
    )
  );

  RETURN jsonb_build_object('evento_id', v_evento_id, 'ja_solicitado', false, 'parcelas', v_parcelas_evento);
END;
$function$;
