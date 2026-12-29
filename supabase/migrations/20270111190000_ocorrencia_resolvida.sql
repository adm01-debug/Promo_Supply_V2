-- A ocorrencia encerrada por Compras diz como foi resolvida, e o Financeiro fica sabendo.
--
-- 1. `fechar_ocorrencia_fornecedor` pede o desfecho (contrato `ocorrencia.resolvida` v1 do kit) e,
--    com abatimento ou conserto cobrado, o valor do desconto, que substitui o anterior. As parcelas
--    ainda nao pagas sao recalculadas, para menos ou para mais. Compras tambem pode tirar o desconto.
--    Peca reprovada aceita com desconto so e paga depois que o Estoque a aprova numa nova triagem;
--    se a ordem for encerrada sem isso, o desconto dela cai, porque a peca tambem nao e paga.
-- 2. Peca devolvida nao se paga: o saldo espera Compras encerrar a ordem, e a quantidade final
--    desconta as devolvidas (numero do Estoki). Compras diz se elas ja estavam reprovadas na
--    triagem: essas nunca foram contadas, e descontar de novo seria contar duas vezes.
-- 3. Publica `ocorrencia.resolvida`. Nenhum destino e ligado aqui.
-- 4. A mesma ocorrencia reenviada pelo Estoki atualiza a quantidade. Se ja estava resolvida,
--    reabre, retem de novo e avisa; a resolucao anterior fica em `historico`. Quando o Estoki diz
--    que nao falta mais nada (reposicao aprovada, por exemplo) e nao ha desconto, resolve sozinha.
-- Idempotente. Volta: supabase/rollbacks/20270111190000_revert_ocorrencia_resolvida.sql.

alter table public.pedido_ocorrencias
  add column if not exists desfecho text,
  add column if not exists valor_abatimento numeric,
  add column if not exists atualizada_em timestamptz,
  add column if not exists ja_reprovadas boolean,
  add column if not exists espera_aprovacao jsonb,
  add column if not exists resolucao_automatica boolean not null default false,
  add column if not exists historico jsonb not null default '[]'::jsonb;
alter table public.pedidos
  add column if not exists quantidade_base numeric,
  add column if not exists devolvidas_descontadas numeric,
  add column if not exists valor_encerramento numeric;
comment on column public.pedidos.valor_encerramento is 'Devido pelas pecas no encerramento, antes dos descontos das ocorrencias; valor_devido e o liquido.';
comment on column public.pedidos.quantidade_base is 'Pecas aprovadas pelo Estoque no encerramento, antes de tirar as devolvidas.';
comment on column public.pedidos.devolvidas_descontadas is 'Pecas aprovadas que voltaram ao fornecedor e ja sairam da conta no encerramento.';
comment on column public.pedido_ocorrencias.espera_aprovacao is 'Pecas reprovadas que Compras aceitou e o Estoque ainda precisa aprovar: quantas, e quantas ja estavam aprovadas em repescagem naquele momento.';
comment on column public.pedido_ocorrencias.valor_abatimento is 'Desconto atual desta ocorrencia. Uma resolucao nova substitui o valor.';
alter table public.pedido_ocorrencias drop constraint if exists pedido_ocorrencias_desfecho_check;
alter table public.pedido_ocorrencias add constraint pedido_ocorrencias_desfecho_check check (
  (desfecho is null or desfecho in ('reposicao', 'abatimento', 'conserto_cobrado', 'devolucao', 'aceito_sem_ajuste'))
  and (valor_abatimento is null or valor_abatimento > 0));

-- Zero passa a valer: e como o Estoki diz que nao falta mais nada na ocorrencia.
alter table public.pedido_ocorrencias drop constraint if exists pedido_ocorrencias_quantidade_positiva;
alter table public.pedido_ocorrencias add constraint pedido_ocorrencias_quantidade_positiva
  check (quantidade_divergente is null or quantidade_divergente >= 0);

create or replace function public.guard_pedido_triagem_do_estoki()
returns trigger language plpgsql set search_path = '' as $$
declare
  c_campos constant text[] := array['triagem_resumo', 'triagem_ok_em', 'encerrada_em', 'encerrada_por',
                                    'encerramento_motivo', 'quantidade_final', 'valor_devido', 'compra_retrato',
                                    'quantidade_base', 'devolvidas_descontadas', 'valor_encerramento'];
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

-- Pecas APROVADAS que voltaram ao fornecedor sem reposicao, pela quantidade do Estoki. As que
-- Compras declarou ja reprovadas so contam no que passar das pecas que a ordem nao aprovou: uma
-- resposta errada nao tira da conta mais do que existe.
create or replace function public.pecas_devolvidas(p_pedido_id uuid)
returns numeric language sql stable security definer set search_path = '' as $$
  with ordem as (select q.total, coalesce(p.quantidade_base, least(t.aprovada, q.total)) base
                   from public.pedidos p cross join lateral public.triagem_somada(p.id) t,
                        lateral (select public.quantidade_da_compra(p.id) total) q where p.id = p_pedido_id),
  devolvidas as (select coalesce(sum(o.quantidade_divergente) filter (where not o.ja_reprovadas), 0) aprovadas,
                        coalesce(sum(o.quantidade_divergente) filter (where o.ja_reprovadas), 0) reprovadas
                   from public.pedido_ocorrencias o where o.pedido_id = p_pedido_id and o.desfecho = 'devolucao')
  select trim_scale(least(d.aprovadas + greatest(d.reprovadas - greatest(o.total - o.base, 0), 0), o.base)) from ordem o, devolvidas d;
$$;
revoke all on function public.pecas_devolvidas(uuid) from public, anon, authenticated;

-- Pecas aprovadas em nova triagem (as que voltaram ou que Compras aceitou), de um lote ou, sem
-- lote, da ordem inteira.
create or replace function public.aprovadas_em_repescagem(p_pedido_id uuid, p_lote text)
returns numeric language sql stable security definer set search_path = '' as $$
  select coalesce(sum(aprovada), 0) from (
    select distinct on (e.dados ->> 'estoki_triagem_id') coalesce(nullif(btrim(e.dados ->> 'quantidade_aprovada'), '')::numeric, 0) aprovada
      from public.evento_inbox e
     where e.tipo = 'triagem.ok' and lower(e.ids ->> 'supply_pedido_compra_id') = p_pedido_id::text and nullif(e.dados ->> 'triagem_origem_id', '') is not null
       and (p_lote is null or e.dados ->> 'estoki_lote_id' = p_lote)
     order by e.dados ->> 'estoki_triagem_id', coalesce(e.ocorrido_em, e.recebido_em) desc, e.recebido_em desc) x;
$$;
revoke all on function public.aprovadas_em_repescagem(uuid, text) from public, anon, authenticated;

-- Das pecas reprovadas que Compras aceitou nesta ocorrencia, quantas o Estoque ja aprovou. Conta so
-- o lote dela: a aprovacao de um lote nao serve ao aceite de outro.
create or replace function public.aceitas_aprovadas(p_oc public.pedido_ocorrencias)
returns numeric language sql stable security definer set search_path = '' as $$
  select least((p_oc.espera_aprovacao ->> 'pecas')::numeric, greatest(
           public.aprovadas_em_repescagem(p_oc.pedido_id, p_oc.espera_aprovacao ->> 'lote') - (p_oc.espera_aprovacao ->> 'aprovadas_antes')::numeric, 0));
$$;
revoke all on function public.aceitas_aprovadas(public.pedido_ocorrencias) from public, anon, authenticated;

-- Houve aprovacao, mas nao da para dizer se foi das pecas desta ocorrencia: outra do mesmo lote (ou
-- sem o lote informado) tambem esperava. Aprovadas todas as aceitas, a duvida acaba.
create or replace function public.aceite_sem_certeza(p_oc public.pedido_ocorrencias)
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce(e.novas > 0 and o.outras > 0 and (o.sem_conta or e.novas < e.pecas + o.pecas), false)
    from (select p_oc.espera_aprovacao ->> 'lote' lote, (p_oc.espera_aprovacao ->> 'pecas')::numeric pecas,
                 public.aprovadas_em_repescagem(p_oc.pedido_id, p_oc.espera_aprovacao ->> 'lote') - (p_oc.espera_aprovacao ->> 'aprovadas_antes')::numeric novas) e
    cross join lateral (
      select count(*) outras, coalesce(sum((x.espera_aprovacao ->> 'pecas')::numeric), 0) pecas, coalesce(bool_or(x.espera_aprovacao is null), false) sem_conta
        from public.pedido_ocorrencias x
       where x.pedido_id = p_oc.pedido_id and x.id <> p_oc.id
         and (e.lote is null or coalesce(nullif(x.detalhes ->> 'estoki_lote_id', ''), e.lote) = e.lote)
         -- Aceita antes da aprovacao, ou a espera de reposicao de peca reprovada (a que so faltou nao passa por nova triagem).
         and case when x.espera_aprovacao is not null
                  then public.aprovadas_em_repescagem(x.pedido_id, x.espera_aprovacao ->> 'lote') > (x.espera_aprovacao ->> 'aprovadas_antes')::numeric
                  else coalesce(x.desfecho, 'reposicao') = 'reposicao' and (x.detalhes ? 'quantidade_recusada' or not x.detalhes ? 'quantidade_em_falta') end) o;
$$;
revoke all on function public.aceite_sem_certeza(public.pedido_ocorrencias) from public, anon, authenticated;

-- Pecas reprovadas que Compras aceitou e o Estoque ainda nao aprovou, lote a lote.
create or replace function public.aceitas_sem_aprovacao(p_pedido_id uuid)
returns numeric language sql stable security definer set search_path = '' as $$
  select trim_scale(coalesce(sum(greatest(l.pecas - l.novas, 0)), 0)) from (
    select sum((o.espera_aprovacao ->> 'pecas')::numeric) pecas,
           greatest(max(public.aprovadas_em_repescagem(p_pedido_id, o.espera_aprovacao ->> 'lote') - (o.espera_aprovacao ->> 'aprovadas_antes')::numeric), 0) novas
      from public.pedido_ocorrencias o
     where o.pedido_id = p_pedido_id and o.resolvida_em is not null and o.espera_aprovacao is not null
     group by o.espera_aprovacao ->> 'lote') l;
$$;
revoke all on function public.aceitas_sem_aprovacao(uuid) from public, anon, authenticated;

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
      then case when p.encerrada_em is null and public.aceitas_sem_aprovacao(p.id) > 0 then 'aguarda_estoque_aprovar'
                when t.teve_reprovada then 'peca_reprovada' else 'quantidade_menor' end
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

-- Reparte o que falta pagar (o devido menos os descontos das ocorrencias) nas parcelas ainda nao
-- pagas, da primeira para a ultima, sem passar do valor original de cada uma. Serve para menos e
-- para mais. Devolve o que o fornecedor recebeu alem do devido. Interna.
create or replace function public.compra_recalcular(p_pedido_id uuid)
returns numeric language plpgsql security definer
set search_path = '' as $$
declare
  v_papel text := coalesce(current_setting('request.jwt.claim.role', true), '');
  v_ped record;
  v_parc record;
  v_desconto numeric;
  v_pago numeric;
  v_bruto numeric;
  v_liquido numeric;
  v_sem_desconto numeric;
  v_valor numeric;
  v_parcelas integer;
  v_aviso text;
  v_texto text;
begin
  perform set_config('request.jwt.claim.role', 'service_role', true);
  select p.tenant_id, p.numero, p.encerrada_em is not null encerrada,
         case when p.encerrada_em is not null then p.valor_encerramento else (public.dados_da_compra(p.id) ->> 'valor_total')::numeric end devido
    into v_ped from public.pedidos p where p.id = p_pedido_id;
  select coalesce(sum(o.valor_abatimento), 0) into v_desconto from public.pedido_ocorrencias o where o.pedido_id = p_pedido_id;
  if v_ped.encerrada then
    update public.pedidos set valor_devido = greatest(v_ped.devido - v_desconto, 0) where id = p_pedido_id;
  end if;
  -- Paga, agendada ou paga em parte: conta o valor da parcela. O que saiu a mais e juro ou multa, nao mercadoria.
  select coalesce(sum(g.valor), 0) into v_pago
    from public.pagamentos g where g.pedido_id = p_pedido_id and g.status in ('agendado', 'pago', 'parcial');
  select count(*) into v_parcelas from public.pagamentos g where g.pedido_id = p_pedido_id;
  v_bruto := v_ped.devido - v_pago;
  v_liquido := greatest(v_ped.devido - v_desconto, 0) - v_pago;
  for v_parc in select g.id, g.valor, coalesce(g.valor_antes_do_encerramento, g.valor) original from public.pagamentos g
                 where g.pedido_id = p_pedido_id and g.status in ('pendente', 'aprovado', 'atrasado')
                 order by g.parcela nulls last, g.created_at for update loop
    v_sem_desconto := least(v_parc.original, greatest(v_bruto, 0));
    v_valor := least(v_parc.original, greatest(v_liquido, 0));
    v_bruto := v_bruto - v_sem_desconto;
    v_liquido := v_liquido - v_valor;
    -- So o encerramento cancela parcela, porque cancelada nao volta; a que zerou por desconto fica com zero.
    if v_valor <> v_parc.valor or (v_ped.encerrada and v_sem_desconto = 0) then
      update public.pagamentos g
         set valor = v_valor, valor_antes_do_encerramento = v_parc.original,
             status = case when v_ped.encerrada and v_sem_desconto = 0 then 'cancelado' else g.status end
       where g.id = v_parc.id;
    end if;
  end loop;
  -- Sobrou ou faltou depois de repartir: uma pessoa acerta. Aviso com outro valor sai de cena.
  v_aviso := case when v_liquido < 0 then 'compra_valor_a_recuperar'
                  when v_liquido > 0 and v_parcelas > 0 then 'compra_falta_pagar' end;
  update public.system_alerts a set resolved_at = now()
   where a.resolved_at is null and a.alert_type in ('compra_valor_a_recuperar', 'compra_falta_pagar') and a.metadata ->> 'pedido_id' = p_pedido_id::text
     and (a.alert_type is distinct from v_aviso or (a.metadata ->> 'valor')::numeric is distinct from abs(v_liquido));
  if v_aviso is not null and not exists (select 1 from public.system_alerts a where a.resolved_at is null
       and a.alert_type = v_aviso and a.metadata ->> 'pedido_id' = p_pedido_id::text) then
    v_texto := replace(to_char(abs(v_liquido), 'FM999999990.00'), '.', ',');
    insert into public.system_alerts (tenant_id, alert_type, severity, title, description, message, source, metadata)
    values (v_ped.tenant_id, v_aviso, 'HIGH',
            case when v_liquido < 0 then 'Fornecedor recebeu a mais: OC ' else 'Falta pagar ao fornecedor: OC ' end || v_ped.numero,
            case when v_liquido < 0 then 'O que já foi pago passa do devido em R$ ' || v_texto || '. Combine a devolução ou o crédito com o fornecedor.'
                 else 'As parcelas já foram pagas ou agendadas, e ainda faltam R$ ' || v_texto || '. Peça ao Financeiro um pagamento complementar, com o motivo.' end,
            'compra recalculada', 'supply', jsonb_build_object('pedido_id', p_pedido_id, 'valor', abs(v_liquido), 'valor_a_recuperar', greatest(-v_liquido, 0)));
  end if;
  perform set_config('request.jwt.claim.role', v_papel, true);
  return greatest(-v_liquido, 0);
end;
$$;
revoke all on function public.compra_recalcular(uuid) from public, anon, authenticated, service_role;

-- O pedido de pagamento nasce com as parcelas cheias; se ja houver desconto ou encerramento, a
-- parcela daqui acompanha (o Finance faz a mesma conta com os avisos).
create or replace function public.compra_guardar_retrato(p_pedido_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare v_papel text := coalesce(current_setting('request.jwt.claim.role', true), '');
begin
  perform set_config('request.jwt.claim.role', 'service_role', true);
  update public.pedidos set compra_retrato = public.dados_da_compra(p_pedido_id)
   where id = p_pedido_id and compra_retrato is null and public.quantidade_da_compra(p_pedido_id) is not null;
  perform public.compra_recalcular(p_pedido_id);
  perform set_config('request.jwt.claim.role', v_papel, true);
end;
$$;
revoke all on function public.compra_guardar_retrato(uuid) from public, anon, authenticated, service_role;

-- Publica como a ocorrencia ficou. A chave ganha :r2, :r3 quando ela e resolvida de novo.
-- `valor_abatimento` e sempre o desconto ATUAL da ocorrencia, em qualquer desfecho.
create or replace function public.ocorrencia_publicar_resolvida(p_ocorrencia_id uuid, p_sempre_com_valor boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare v_oc record;
begin
  select * into v_oc from public.pedido_ocorrencias o where o.id = p_ocorrencia_id;
  perform public.eventos_publicar(
    p_tipo => 'ocorrencia.resolvida', p_origem => 'supply',
    p_chave_unica => 'ocorrencia:' || v_oc.ocorrencia_id || ':resolvida'
      || case jsonb_array_length(v_oc.historico) when 0 then '' else ':r' || (jsonb_array_length(v_oc.historico) + 1) end,
    p_ids => jsonb_strip_nulls(jsonb_build_object('supply_pedido_compra_id', v_oc.pedido_id::text, 'champions_item_id', v_oc.champions_item_id,
      'champions_pedido_id', v_oc.champions_pedido_id, 'singu_fornecedor_id', v_oc.singu_fornecedor_id)),
    p_dados => jsonb_strip_nulls(jsonb_build_object('ocorrencia_id', v_oc.ocorrencia_id, 'resolvida_em', v_oc.resolvida_em, 'desfecho', v_oc.desfecho,
      'valor_abatimento', case when p_sempre_com_valor then coalesce(v_oc.valor_abatimento, 0) else v_oc.valor_abatimento end)));
end;
$$;
revoke all on function public.ocorrencia_publicar_resolvida(uuid, boolean) from public, anon, authenticated, service_role;

-- O retrato de uma resolucao que vai ser trocada.
create or replace function public.ocorrencia_resolucao_atual(p_oc public.pedido_ocorrencias)
returns jsonb language sql immutable set search_path = '' as $$
  select jsonb_build_object('resolvida_em', p_oc.resolvida_em, 'resolvida_por', p_oc.resolvida_por, 'desfecho', p_oc.desfecho, 'ja_reprovadas', p_oc.ja_reprovadas,
                            'resolucao', p_oc.resolucao, 'automatica', p_oc.resolucao_automatica,
                            'espera_aprovacao', p_oc.espera_aprovacao, 'quantidade', p_oc.quantidade_divergente, 'valor_abatimento', p_oc.valor_abatimento);
$$;
revoke all on function public.ocorrencia_resolucao_atual(public.pedido_ocorrencias) from public, anon, authenticated;

drop function if exists public.fechar_ocorrencia_fornecedor(uuid, text);
CREATE OR REPLACE FUNCTION public.fechar_ocorrencia_fornecedor(p_ocorrencia_id uuid, p_resolucao text DEFAULT NULL::text, p_desfecho text DEFAULT NULL::text, p_valor_abatimento numeric DEFAULT NULL::numeric, p_ja_reprovadas boolean DEFAULT NULL::boolean)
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
  v_ped record;
  v_devolvidas numeric;
  v_nao_aprovadas boolean := false;
  v_pecas numeric;
  v_uid uuid := auth.uid();
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'sem_sessao: e preciso estar logado para encerrar uma ocorrencia.'
      USING ERRCODE = '42501';
  END IF;

  -- A ordem primeiro, a ocorrencia depois: a mesma sequencia de quem recebe do Estoki, para os dois
  -- nao se travarem. Tambem faz a segunda ocorrencia encerrada junto esperar a primeira.
  PERFORM 1 FROM public.pedidos p WHERE p.id = (SELECT o.pedido_id FROM public.pedido_ocorrencias o WHERE o.id = p_ocorrencia_id) FOR UPDATE;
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
    IF v_oc.quantidade_divergente > public.quantidade_da_compra(v_oc.pedido_id) THEN
      RAISE EXCEPTION 'quantidade_maior_que_a_ordem: o Estoque informou % peças, mais do que a ordem tem. Peça a correção ao Estoque.', trim_scale(v_oc.quantidade_divergente)
        USING ERRCODE = '22023';
    END IF;
    -- Peca reprovada nunca foi contada: se ha peca nao aprovada na ordem, alguem diz se sao estas.
    SELECT coalesce(p.quantidade_base, t.aprovada) < public.quantidade_da_compra(p.id) INTO v_nao_aprovadas
      FROM public.pedidos p CROSS JOIN LATERAL public.triagem_somada(p.id) t WHERE p.id = v_oc.pedido_id;
    IF v_nao_aprovadas AND p_ja_reprovadas IS NULL THEN
      RAISE EXCEPTION 'falta_resposta: diga se as peças devolvidas já tinham sido reprovadas na triagem.' USING ERRCODE = '22023';
    END IF;
  END IF;

  -- Aceitar peca reprovada nao aprova a peca: quem aprova e o Estoque, numa nova triagem.
  IF p_desfecho IN ('abatimento', 'conserto_cobrado', 'aceito_sem_ajuste') THEN
    -- O Estoki diz quantas da ocorrencia foram recusadas; se nesta ordem ele nunca disse, vale o que a triagem reprovou.
    v_pecas := nullif(CASE WHEN EXISTS (SELECT 1 FROM public.pedido_ocorrencias o WHERE o.pedido_id = v_oc.pedido_id AND o.detalhes ? 'quantidade_recusada')
      THEN coalesce(nullif(v_oc.detalhes ->> 'quantidade_recusada', '')::numeric, 0)
      ELSE least(public.reprovadas_pendentes(v_oc.pedido_id), coalesce(nullif(v_oc.quantidade_divergente, 0), public.reprovadas_pendentes(v_oc.pedido_id))) END, 0);
  END IF;

  UPDATE public.pedido_ocorrencias
     SET resolvida_em = now(),
         resolucao_automatica = false,
         espera_aprovacao = CASE WHEN v_pecas > 0 THEN jsonb_strip_nulls(jsonb_build_object('pecas', trim_scale(v_pecas),
                                   'lote', nullif(v_oc.detalhes ->> 'estoki_lote_id', ''),
                                   'aprovadas_antes', public.aprovadas_em_repescagem(v_oc.pedido_id, nullif(v_oc.detalhes ->> 'estoki_lote_id', '')))) END,
         desfecho = p_desfecho,
         ja_reprovadas = CASE WHEN p_desfecho = 'devolucao' THEN v_nao_aprovadas AND p_ja_reprovadas END,
         -- O valor digitado substitui o anterior. Reposicao e aceite mantem o desconto ate Compras tirar.
         valor_abatimento = CASE WHEN p_desfecho IN ('abatimento', 'conserto_cobrado') THEN v_abatimento
                                 WHEN p_desfecho = 'devolucao' THEN NULL ELSE valor_abatimento END,
         resolvida_por = v_uid,
         resolucao = coalesce(nullif(btrim(p_resolucao), ''), 'encerrada pelo comprador')
   WHERE id = v_oc.id;

  SELECT p.tenant_id, p.numero, p.encerrada_em IS NOT NULL encerrada, coalesce(p.devolvidas_descontadas, 0) no_encerramento INTO v_ped
    FROM public.pedidos p WHERE p.id = v_oc.pedido_id;
  v_devolvidas := public.pecas_devolvidas(v_oc.pedido_id);
  -- Devolucao em ordem aberta entra na conta do encerramento. Em ordem ja encerrada, desconta as que
  -- passam das que sairam la, pelo preco da ordem (o maior, se houver mais de um).
  IF v_ped.encerrada AND p_desfecho = 'devolucao' THEN
    UPDATE public.pedido_ocorrencias o
       SET valor_abatimento = nullif(greatest(round(greatest(v_devolvidas - v_ped.no_encerramento, 0) * coalesce(
             (SELECT max((l ->> 'preco')::numeric) FROM jsonb_array_elements(public.linhas_da_compra(v_oc.pedido_id)) l),
             (public.dados_da_compra(v_oc.pedido_id) ->> 'valor_total')::numeric / public.quantidade_da_compra(v_oc.pedido_id)), 2)
             - (SELECT coalesce(sum(x.valor_abatimento), 0) FROM public.pedido_ocorrencias x
                 WHERE x.pedido_id = v_oc.pedido_id AND x.desfecho = 'devolucao' AND x.id <> v_oc.id), 0), 0)
     WHERE o.id = v_oc.id;
  END IF;
  PERFORM public.compra_recalcular(v_oc.pedido_id);
  UPDATE public.system_alerts a SET resolved_at = now()
   WHERE a.resolved_at IS NULL AND a.metadata ->> 'ocorrencia_id' = v_oc.ocorrencia_id
     AND a.alert_type IN ('ocorrencia_reaberta', 'ocorrencia_sem_divergencia', 'ocorrencia_sem_quantidade', 'ocorrencia_desconto_mantido');
  -- Desconto que continua sem a peca que o justificava: Compras decide se tira.
  IF v_oc.valor_abatimento > 0 AND p_desfecho IN ('reposicao', 'aceito_sem_ajuste') THEN
    INSERT INTO public.system_alerts (tenant_id, alert_type, severity, title, description, message, source, metadata)
    VALUES (v_ped.tenant_id, 'ocorrencia_desconto_mantido', 'HIGH', 'Confira o desconto já feito na OC ' || v_ped.numero,
            'A ocorrência ' || v_oc.ocorrencia_id || ' foi resolvida de novo, e o desconto feito antes continua valendo. Se não for mais devido, tire o desconto na própria ocorrência.',
            'ocorrencia resolvida de novo', 'supply', jsonb_build_object('pedido_id', v_oc.pedido_id, 'ocorrencia_id', v_oc.ocorrencia_id, 'valor_ja_descontado', v_oc.valor_abatimento));
  END IF;
  -- O encerramento ja foi avisado com mais pecas devolvidas do que o Estoque diz agora, e so ha um
  -- encerramento por ordem: a diferenca e paga a parte, por uma pessoa.
  IF v_ped.encerrada AND v_devolvidas < v_ped.no_encerramento THEN
    INSERT INTO public.system_alerts (tenant_id, alert_type, severity, title, description, message, source, metadata)
    VALUES (v_ped.tenant_id, 'compra_encerrada_descontou_a_mais', 'HIGH', 'A OC ' || v_ped.numero || ' foi encerrada descontando peças a mais',
            'O encerramento tirou ' || trim_scale(v_ped.no_encerramento) || ' peças devolvidas, e agora são ' || trim_scale(v_devolvidas)
              || '. A ordem não é refeita sozinha: se o fornecedor tiver razão, peça ao Financeiro um pagamento complementar pelas '
              || trim_scale(v_ped.no_encerramento - v_devolvidas) || ' peças, com o motivo.',
            'ocorrencia resolvida de novo', 'supply', jsonb_build_object('pedido_id', v_oc.pedido_id, 'ocorrencia_id', v_oc.ocorrencia_id, 'pecas', v_ped.no_encerramento - v_devolvidas));
  END IF;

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

  -- Devolucao em ordem ja encerrada leva o valor nem que zero: sem ele o Finance esperaria o encerramento.
  PERFORM public.ocorrencia_publicar_resolvida(v_oc.id, v_ped.encerrada AND p_desfecho = 'devolucao');

  RETURN jsonb_build_object(
    'repetido', false,
    'ocorrencia_id', v_oc.id,
    'pedido_id', v_oc.pedido_id,
    'ocorrencias_abertas', v_abertas,
    'liberacao', v_liberacao,
    'status_pedido', v_status,
    'parcelas_liberadas', v_parcelas,
    'saldo_retido_por', v_retido,
    'aguarda_aprovacao_de', nullif(public.aceitas_sem_aprovacao(v_oc.pedido_id), 0)
  );
END;
$function$;
revoke all on function public.fechar_ocorrencia_fornecedor(uuid, text, text, numeric, boolean) from public, anon;
grant execute on function public.fechar_ocorrencia_fornecedor(uuid, text, text, numeric, boolean) to authenticated;

-- Compras tira o desconto de uma ocorrencia ja resolvida (o fornecedor repos, por exemplo).
create or replace function public.tirar_desconto_da_ocorrencia(p_ocorrencia_id uuid, p_motivo text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_oc public.pedido_ocorrencias%rowtype;
  v_uid uuid := auth.uid();
  v_motivo text := left(btrim(coalesce(p_motivo, '')), 500);
begin
  perform 1 from public.pedidos p where p.id = (select o.pedido_id from public.pedido_ocorrencias o where o.id = p_ocorrencia_id) for update;
  select * into v_oc from public.pedido_ocorrencias o where o.id = p_ocorrencia_id for update;
  if v_uid is null or not found or not (public.has_role(v_uid, 'admin') or (public.tenant_in_my_group(v_oc.tenant_id)
       and (public.has_role(v_uid, 'buyer') or public.has_role(v_uid, 'coordinator')))) then
    raise exception 'sem_permissao: só Compras tira o desconto combinado com o fornecedor.' using errcode = '42501';
  end if;
  if v_oc.resolvida_em is null or coalesce(v_oc.valor_abatimento, 0) = 0 then
    raise exception 'sem_desconto: esta ocorrência não tem desconto para tirar.' using errcode = '22023';
  end if;
  if v_oc.desfecho = 'devolucao' then
    raise exception 'desconto_por_quantidade: este desconto vem das peças devolvidas. Quem corrige a quantidade é o Estoque.' using errcode = '22023';
  end if;
  if length(v_motivo) < 5 then
    raise exception 'motivo_obrigatorio: escreva por que o desconto sai.' using errcode = '22023';
  end if;
  update public.pedido_ocorrencias o
     set historico = o.historico || public.ocorrencia_resolucao_atual(o), valor_abatimento = null, resolvida_em = clock_timestamp(), resolvida_por = v_uid,
         resolucao = v_motivo, desfecho = case when o.desfecho in ('abatimento', 'conserto_cobrado') then 'aceito_sem_ajuste' else o.desfecho end
   where o.id = v_oc.id;
  perform public.compra_recalcular(v_oc.pedido_id);
  perform public.saldo_do_fabricado_atualizar(v_oc.pedido_id, true);
  update public.system_alerts a set resolved_at = now()
   where a.resolved_at is null and a.alert_type = 'ocorrencia_desconto_mantido' and a.metadata ->> 'ocorrencia_id' = v_oc.ocorrencia_id;
  perform public.ocorrencia_publicar_resolvida(v_oc.id, true);
  return jsonb_build_object('ocorrencia_id', v_oc.id, 'desconto_tirado', v_oc.valor_abatimento);
end;
$$;
revoke all on function public.tirar_desconto_da_ocorrencia(uuid, text) from public, anon;
grant execute on function public.tirar_desconto_da_ocorrencia(uuid, text) to authenticated;

-- A tela precisa saber quando perguntar se a peca devolvida ja era reprovada.
create or replace function public.situacao_da_compra(p_pedido_id uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
           'quantidade_total', public.quantidade_da_compra(p.id), 'quantidade_aprovada', t.aprovada, 'triagens', t.avisos,
           'saldo_retido_por', public.saldo_retido_por(p.id), 'encerrada_em', p.encerrada_em,
           'encerramento_motivo', p.encerramento_motivo, 'quantidade_final', p.quantidade_final, 'valor_devido', p.valor_devido,
           'aguarda_aprovacao_de', public.aceitas_sem_aprovacao(p.id),
           'ha_pecas_nao_aprovadas', coalesce(p.quantidade_base, t.aprovada) < public.quantidade_da_compra(p.id),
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
  v_oc record;
  v_compra jsonb;
  v_total numeric;
  v_itens jsonb;
  v_preco numeric;
  v_unico boolean;
  v_base numeric;
  v_devolvidas numeric;
  v_final numeric;
  v_devido numeric;
  v_recuperar numeric;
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
  select least(t.aprovada, v_ped.total), public.pecas_devolvidas(p_pedido_id) into v_base, v_devolvidas from public.triagem_somada(p_pedido_id) t;
  v_final := greatest(v_base - v_devolvidas, 0);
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
  v_devido := case when v_final = 0 then 0 else round(greatest(v_devido, 0), 2) end;

  -- Peca aceita que o Estoque nao aprovou nao e paga: o desconto fica so na proporcao das aprovadas,
  -- e o Finance e avisado do valor novo.
  for v_oc in select o.*, public.aceitas_aprovadas(o) aprovadas, public.aceite_sem_certeza(o) sem_certeza from public.pedido_ocorrencias o
               where o.pedido_id = p_pedido_id and o.valor_abatimento > 0 and o.espera_aprovacao is not null and o.desfecho in ('abatimento', 'conserto_cobrado')
                 and (public.aceitas_aprovadas(o) < (o.espera_aprovacao ->> 'pecas')::numeric or public.aceite_sem_certeza(o)) loop
    -- Nao da para saber de quem foi a aprovacao: mantem o desconto e avisa.
    if v_oc.sem_certeza then
      insert into public.system_alerts (tenant_id, alert_type, severity, title, description, message, source, metadata)
      values (v_ped.tenant_id, 'compra_encerrada_confira_desconto', 'HIGH', 'Confira o desconto da OC ' || v_ped.numero,
              'A ordem foi encerrada com parte das peças aprovada, e não dá para saber se eram as da ocorrência ' || v_oc.ocorrencia_id
                || '. O desconto de R$ ' || replace(to_char(v_oc.valor_abatimento, 'FM999999990.00'), '.', ',')
                || ' foi mantido. Se essas peças não foram aprovadas, tire o desconto na ocorrência.',
              'compra encerrada', 'supply', jsonb_build_object('pedido_id', p_pedido_id, 'ocorrencia_id', v_oc.ocorrencia_id));
    else
      update public.pedido_ocorrencias o
         set historico = o.historico || public.ocorrencia_resolucao_atual(o), resolvida_em = clock_timestamp(),
             valor_abatimento = nullif(round(o.valor_abatimento * v_oc.aprovadas / (o.espera_aprovacao ->> 'pecas')::numeric, 2), 0)
       where o.id = v_oc.id;
      perform public.ocorrencia_publicar_resolvida(v_oc.id, true);
    end if;
  end loop;

  update public.pedidos
     set encerrada_em = now(), encerrada_por = auth.uid(), encerramento_motivo = p_motivo,
         quantidade_final = v_final, valor_devido = v_devido, valor_encerramento = v_devido, quantidade_base = v_base, devolvidas_descontadas = v_devolvidas
   where id = p_pedido_id;

  v_recuperar := public.compra_recalcular(p_pedido_id);

  update public.system_alerts a set resolved_at = now()
   where a.resolved_at is null and a.source = 'supply' and a.metadata ->> 'pedido_id' = p_pedido_id::text
     and a.alert_type in ('triagem_parcial', 'triagem_conferir_quantidade', 'triagem_total_inconsistente');
  perform public.saldo_do_fabricado_atualizar(p_pedido_id, true);

  perform public.eventos_publicar(
    p_tipo => 'compra.encerrada', p_origem => 'supply', p_chave_unica => 'compra:' || p_pedido_id || ':encerrada',
    p_ids => jsonb_build_object('supply_pedido_compra_id', p_pedido_id::text),
    p_dados => jsonb_strip_nulls(jsonb_build_object(
      'quantidade_total', v_ped.total, 'quantidade_final', v_final, 'motivo', p_motivo_do_aviso,
      'compra_numero', nullif(btrim(v_ped.numero), ''), 'preco_unitario', v_preco, 'itens', v_itens)));

  perform set_config('request.jwt.claim.role', v_papel, true);
  return jsonb_build_object('pedido_id', p_pedido_id, 'quantidade_total', v_ped.total, 'quantidade_final', v_final,
                            'valor_devido', (select p.valor_devido from public.pedidos p where p.id = p_pedido_id), 'valor_a_recuperar', v_recuperar);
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
  v_estava_resolvida boolean := false;
  -- Por que a quantidade foi a zero; so estes motivos resolvem a ocorrencia sozinhos.
  v_zerada_por text := CASE p_dados ->> 'zerada_por' WHEN 'reposicao_aprovada' THEN 'Resolvida sozinha: o fornecedor repôs e o Estoque aprovou todas as peças.'
    WHEN 'chegada' THEN 'Resolvida sozinha: chegou o que faltava.' WHEN 'recontagem' THEN 'Resolvida sozinha: o Estoque recontou e não faltava nada.' END;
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
  -- Zero = nao falta mais nada; nulo = ninguem sabe ainda. Se ja estava resolvida, qualquer mudanca
  -- reabre, inclusive zero: o Finance segura do mesmo jeito, e alguem tem de soltar.
  IF v_ocorrencia_id_supply IS NULL THEN
    SELECT o.id, o.pedido_id, o.resolvida_em IS NOT NULL AS resolvida, coalesce(p_ocorrido_em, now()) > coalesce(o.atualizada_em, o.aberta_em)
             AND v_quantidade IS DISTINCT FROM o.quantidade_divergente AS mudou
      INTO v_antiga
      FROM public.pedido_ocorrencias o
     WHERE o.tenant_id = v_ped.tenant_id AND o.origem = p_origem AND o.ocorrencia_id = v_ocorrencia_id FOR UPDATE;
    IF v_antiga.pedido_id IS DISTINCT FROM v_ped.id THEN
      RAISE EXCEPTION 'ocorrencia_de_outra_ordem: a ocorrencia % ja existe em outra ordem de compra.', v_ocorrencia_id USING ERRCODE = '22023';
    END IF;
    v_estava_resolvida := v_antiga.resolvida;
    IF v_antiga.mudou THEN
      UPDATE public.pedido_ocorrencias o
         SET quantidade_divergente = v_quantidade, detalhes = coalesce(p_dados, o.detalhes), atualizada_em = coalesce(p_ocorrido_em, now()),
             historico = CASE WHEN v_antiga.resolvida THEN o.historico || public.ocorrencia_resolucao_atual(o) ELSE o.historico END,
             resolvida_em = NULL, resolvida_por = NULL, resolucao = NULL, desfecho = NULL, ja_reprovadas = NULL, espera_aprovacao = NULL, resolucao_automatica = false
       WHERE o.id = v_antiga.id;
      PERFORM public.saldo_do_fabricado_atualizar(v_ped.id, false);
      v_aviso := CASE WHEN v_antiga.resolvida THEN 'ocorrencia_reaberta' WHEN v_quantidade = 0 AND v_zerada_por IS NULL THEN 'ocorrencia_sem_divergencia' WHEN v_quantidade IS NULL THEN 'ocorrencia_sem_quantidade' END;
    END IF;
    IF v_aviso IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.system_alerts a WHERE a.resolved_at IS NULL
         AND a.alert_type = v_aviso AND a.metadata ->> 'ocorrencia_id' = v_ocorrencia_id) THEN
      INSERT INTO public.system_alerts (tenant_id, alert_type, severity, title, description, message, source, metadata)
      VALUES (v_ped.tenant_id, v_aviso, CASE v_aviso WHEN 'ocorrencia_sem_divergencia' THEN 'MEDIUM' ELSE 'HIGH' END,
              CASE v_aviso WHEN 'ocorrencia_reaberta' THEN 'O Estoque reabriu uma ocorrência já encerrada'
                           WHEN 'ocorrencia_sem_quantidade' THEN 'Ocorrência sem quantidade: o saldo inteiro ficou retido'
                           ELSE 'Ocorrência sem divergência: confira e encerre' END,
              'Ocorrência ' || v_ocorrencia_id || ': o Estoque agora informa '
                || CASE WHEN v_quantidade IS NULL THEN 'quantidade desconhecida' WHEN v_quantidade = 0 THEN 'que não falta mais nada' ELSE trim_scale(v_quantidade) || ' peças' END || '. '
                || CASE v_aviso WHEN 'ocorrencia_reaberta' THEN 'Ela tinha sido encerrada; o que ainda não foi pago ficou retido. Resolva de novo com o fornecedor.'
                                WHEN 'ocorrencia_sem_quantidade' THEN 'Peça a quantidade ao Estoque.' ELSE 'Encerre a ocorrência na ordem de compra.' END,
              'ocorrencia.aberta reenviada', 'supply', jsonb_build_object('pedido_id', v_ped.id, 'ocorrencia_id', v_ocorrencia_id, 'quantidade', v_quantidade));
    END IF;
  END IF;
  -- Sem quantidade, o saldo inteiro fica retido (aqui e no Finance), e Compras precisa saber.
  IF v_ocorrencia_id_supply IS NOT NULL AND coalesce(v_quantidade, 0) = 0 AND v_zerada_por IS NULL THEN
    INSERT INTO public.system_alerts (tenant_id, alert_type, severity, title, description, message, source, metadata)
    VALUES (v_ped.tenant_id, 'ocorrencia_sem_quantidade', 'HIGH', 'Ocorrência sem quantidade: o saldo inteiro ficou retido',
            'Ocorrência ' || v_ocorrencia_id || ': o Estoque ainda não disse quantas peças. O saldo do fornecedor fica retido até ela ser resolvida. Peça a quantidade ao Estoque.',
            'ocorrencia.aberta sem quantidade', 'supply', jsonb_build_object('pedido_id', v_ped.id, 'ocorrencia_id', v_ocorrencia_id));
  END IF;

  IF v_ocorrencia_id_supply IS NULL THEN
    SELECT o.id INTO v_ocorrencia_id_supply
      FROM public.pedido_ocorrencias o
     WHERE o.tenant_id = v_ped.tenant_id
       AND o.origem = p_origem
       AND o.ocorrencia_id = v_ocorrencia_id;
  END IF;

  -- O Estoki diz que nao falta mais nada e por que. Sem desconto combinado, ninguem precisa decidir.
  -- A que ja tinha sido resolvida por uma pessoa so reabre: a decisao dela nao e trocada sozinha.
  IF v_quantidade = 0 AND v_zerada_por IS NOT NULL AND NOT v_estava_resolvida THEN
    UPDATE public.pedido_ocorrencias o
       SET resolvida_em = greatest(clock_timestamp(), p_ocorrido_em + interval '1 millisecond'), desfecho = 'reposicao', resolucao = v_zerada_por, resolucao_automatica = true
     WHERE o.id = v_ocorrencia_id_supply AND o.resolvida_em IS NULL AND coalesce(o.valor_abatimento, 0) = 0
       AND coalesce(p_ocorrido_em, now()) >= coalesce(o.atualizada_em, o.aberta_em);
    IF FOUND THEN
      PERFORM public.saldo_do_fabricado_atualizar(v_ped.id, true);
      PERFORM public.ocorrencia_publicar_resolvida(v_ocorrencia_id_supply, false);
      UPDATE public.system_alerts a SET resolved_at = now()
       WHERE a.resolved_at IS NULL AND a.metadata ->> 'ocorrencia_id' = v_ocorrencia_id
         AND a.alert_type IN ('ocorrencia_reaberta', 'ocorrencia_sem_divergencia', 'ocorrencia_sem_quantidade');
    END IF;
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
