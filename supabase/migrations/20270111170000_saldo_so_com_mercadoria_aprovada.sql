-- O saldo do fabricado so sai com a mercadoria aprovada (E354).
--
-- Uma conta so, `saldo_retido_por`, usada pela triagem, pelo encerramento da ocorrencia e
-- pelo gatilho dela. Ela le os avisos do Estoki guardados na `evento_inbox` e soma as
-- triagens: quando a peca volta, o Estoki manda so as pecas novas, entao uma ordem de 100 com
-- 10 reprovadas fecha com 90 + 10. Encerrar a ocorrencia nao aprova peca reprovada.
--
-- Quem encerra e um usuario logado, e a guarda dos pagamentos recusa que usuario aprove
-- parcela: a parcela muda por uma funcao interna, com o papel do servidor so enquanto roda.
-- Os campos de triagem do pedido sao do servidor.
-- Idempotente. Volta: supabase/rollbacks/20270111170000_revert_saldo_so_com_mercadoria_aprovada.sql.

create index if not exists evento_inbox_triagem_por_pedido
  on public.evento_inbox ((lower(ids ->> 'supply_pedido_compra_id'))) where tipo = 'triagem.ok';

-- Soma das triagens da ordem, de todos os lotes dela. Regra combinada com o Estoki:
--   * cada triagem conta uma vez, pelo id dela; reenviada, vale a ultima;
--   * a peca que volta entra como repescagem, com id novo e so a quantidade que voltou;
--   * soma a quantidade APROVADA. A `quantidade_liberada` diz quanto segue para a
--     personalizacao, nao a qualidade: por ela, peca boa poderia nunca fechar a conta;
--   * o Estoki deixa abrir duas triagens novas do mesmo lote. Se a soma de um lote passa do
--     que chegou nele (`repetida`), alguma peca foi contada duas vezes: nao libera, avisa.
create or replace function public.triagem_somada(p_pedido_id uuid)
returns table (avisos bigint, aprovada numeric, teve_reprovada boolean, repetida boolean)
language sql stable security definer set search_path = '' as $$
  with triagens as (
    select distinct on (coalesce(nullif(e.dados ->> 'estoki_triagem_id', ''), 'sem_id'))
           coalesce(nullif(e.dados ->> 'estoki_lote_id', ''), 'sem_lote') lote,
           nullif(e.dados ->> 'triagem_origem_id', '') origem,
           coalesce(nullif(btrim(e.dados ->> 'quantidade_aprovada'), '')::numeric, 0) aprovada,
           coalesce(nullif(btrim(e.dados ->> 'quantidade_recebida'), '')::numeric, 0) recebida,
           coalesce(nullif(btrim(e.dados ->> 'quantidade_reprovada'), '')::numeric, 0) reprovada
      from public.evento_inbox e
     where e.tipo = 'triagem.ok' and lower(e.ids ->> 'supply_pedido_compra_id') = p_pedido_id::text
     order by coalesce(nullif(e.dados ->> 'estoki_triagem_id', ''), 'sem_id'),
              coalesce(e.ocorrido_em, e.recebido_em) desc, e.recebido_em desc
  ), lotes as (
    select count(*) n, sum(aprovada) aprovada, bool_or(reprovada > 0) teve_reprovada,
           sum(aprovada) > coalesce(max(recebida) filter (where origem is null), max(recebida)) repetida
      from triagens group by lote
  )
  select coalesce(sum(n), 0)::bigint, coalesce(sum(l.aprovada), 0),
         coalesce(bool_or(l.teve_reprovada), false), coalesce(bool_or(l.repetida), false)
    from lotes l;
$$;
revoke all on function public.triagem_somada(uuid) from public, anon, authenticated;
grant execute on function public.triagem_somada(uuid) to service_role;

-- Por que o saldo do fabricado desta ordem ainda nao pode sair. Nulo = pode.
create or replace function public.saldo_retido_por(p_pedido_id uuid)
returns text language sql stable security definer set search_path = '' as $$
  select case
    when public.ocorrencias_abertas_do_pedido(p.id) > 0 then 'ocorrencia_aberta'
    when t.avisos = 0 then 'sem_triagem'
    when p.status not in ('aprovado', 'enviado', 'em_transito', 'entregue', 'parcial') then 'ordem_nao_aprovada'
    when i.itens > 1 then 'conferir_quantidade'
    when t.repetida then 'triagem_repetida'
    when i.itens = 0 or t.aprovada < i.total then case when t.teve_reprovada then 'peca_reprovada' else 'quantidade_menor' end
  end
    from public.pedidos p
    cross join lateral public.triagem_somada(p.id) t
    cross join lateral (select count(*) itens, coalesce(sum(x.quantidade), 0) total
                          from public.pedido_itens x where x.pedido_id = p.id) i
   where p.id = p_pedido_id;
$$;
revoke all on function public.saldo_retido_por(uuid) from public, anon, authenticated;
grant execute on function public.saldo_retido_por(uuid) to service_role;

-- Poe ou tira o selo de retencao e, com p_aprovar, solta o saldo que ja pode sair. Devolve
-- quantas parcelas soltou. Retencao = selo com data: o status fica intocado, entao parcela
-- ja paga nunca corre risco de estorno.
-- O papel do servidor vale so entre as duas chamadas de `set_config`. Nao vai no cabecalho da funcao
-- porque la so superusuario pode por parametro proprio, e quem aplica em producao nao e.
create or replace function public.saldo_do_fabricado_atualizar(p_pedido_id uuid, p_aprovar boolean)
returns integer language plpgsql security definer set search_path = '' as $$
declare
  v_n integer := 0;
  v_papel text := coalesce(current_setting('request.jwt.claim.role', true), '');
begin
  perform set_config('request.jwt.claim.role', 'service_role', true);
  if public.saldo_retido_por(p_pedido_id) is not null then
    update public.pagamentos set parcela_retida_em = now()
     where pedido_id = p_pedido_id and gatilho = 'triagem_aprovada' and parcela_retida_em is null;
  else
    update public.pagamentos set parcela_retida_em = null
     where pedido_id = p_pedido_id and parcela_retida_em is not null;
    if p_aprovar then
      update public.pagamentos set status = 'aprovado'
       where pedido_id = p_pedido_id and gatilho = 'triagem_aprovada' and status in ('pendente', 'atrasado');
      get diagnostics v_n = row_count;
    end if;
  end if;
  perform set_config('request.jwt.claim.role', v_papel, true);
  return v_n;
end;
$$;
revoke all on function public.saldo_do_fabricado_atualizar(uuid, boolean) from public, anon, authenticated, service_role;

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

CREATE OR REPLACE FUNCTION public.pedido_ocorrencias_segura_parcela()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
BEGIN
  PERFORM public.saldo_do_fabricado_atualizar(coalesce(NEW.pedido_id, OLD.pedido_id), false);
  RETURN NULL;
END;
$function$;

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

  SELECT count(*), coalesce(sum(i.quantidade), 0)
    INTO v_itens, v_total_pedido
    FROM public.pedido_itens i
   WHERE i.pedido_id = v_ped.id;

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
  ELSIF v_itens > 1 THEN
    v_conferencia := true;
  END IF;

  -- So e' consistente numa OC de 1 item, com a soma das triagens (a original e as
  -- reposicoes, que trazem so as pecas novas) cobrindo o total da OC. Multi-item
  -- (v_conferencia=true) nunca e' consistente aqui porque o evento traz so um total
  -- agregado, sem a quebra por item.
  SELECT s.aprovada, v_itens = 1 AND NOT s.repetida AND s.aprovada >= v_total_pedido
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
          WHEN 'triagem_total_inconsistente' THEN 'A triagem veio como total, mas a quantidade recebida/aprovada nao cobre o total da OC ou ha item reprovado: o saldo do fabricado segue retido ate a conferencia.'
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

-- A triagem vem do Estoki. As telas leem estes campos: usuario nao os escreve.
create or replace function public.guard_pedido_triagem_do_estoki()
returns trigger language plpgsql set search_path = '' as $$
begin
  if coalesce(nullif(current_setting('request.jwt.claim.role', true), ''),
              nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'role', '') in ('authenticated', 'anon')
     and (new.triagem_resumo is distinct from (case when tg_op = 'UPDATE' then old.triagem_resumo end)
          or new.triagem_ok_em is distinct from (case when tg_op = 'UPDATE' then old.triagem_ok_em end)) then
    raise exception 'A triagem vem do Estoki e não pode ser alterada no Supply.' using errcode = '42501';
  end if;
  return new;
end;
$$;
drop trigger if exists a1_guard_pedido_triagem_do_estoki on public.pedidos;
create trigger a1_guard_pedido_triagem_do_estoki before insert or update on public.pedidos
  for each row execute function public.guard_pedido_triagem_do_estoki();
