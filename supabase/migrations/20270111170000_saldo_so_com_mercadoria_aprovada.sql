-- O saldo do fabricado so sai com a mercadoria aprovada (E354).
--
-- A `triagem.ok` ja confere: liberacao total, nenhuma peca reprovada e a quantidade recebida
-- e aprovada cobrindo a ordem. Mas encerrar a ocorrencia, e o gatilho dela, olhavam so para
-- "liberacao total": com peca reprovada, o encerramento soltava o saldo ao fabricante.
-- Agora os dois usam uma conta so, a mesma da triagem. Quando a reposicao chega, a triagem
-- nova e que libera.
--
-- Segundo defeito, no mesmo lugar: quem encerra e um usuario logado, e a guarda
-- `guard_pagamento_supply_so_pede` recusa que usuario aprove parcela. O encerramento que
-- devia liberar dava erro e nao encerrava. A parcela passa a mudar por uma funcao interna,
-- que roda com o papel do servidor so enquanto executa. O usuario segue sem poder aprovar.
-- `registrar_triagem_ok` nao muda. Idempotente.
-- Volta: supabase/rollbacks/20270111170000_revert_saldo_so_com_mercadoria_aprovada.sql.

-- Por que o saldo do fabricado desta ordem ainda nao pode sair. Nulo = pode.
create or replace function public.saldo_retido_por(p_pedido_id uuid)
returns text language sql stable security definer set search_path = '' as $$
  select case
    when public.ocorrencias_abertas_do_pedido(p.id) > 0 then 'ocorrencia_aberta'
    when p.triagem_resumo is null then 'sem_triagem'
    when p.status not in ('aprovado', 'enviado', 'em_transito', 'entregue', 'parcial') then 'ordem_nao_aprovada'
    when coalesce(nullif(p.triagem_resumo ->> 'quantidade_reprovada', '')::numeric, 0) > 0 then 'peca_reprovada'
    when p.triagem_resumo ->> 'liberacao' is distinct from 'total' then 'triagem_parcial'
    when i.itens > 1 then 'conferir_quantidade'
    when i.itens = 0
      or coalesce(nullif(p.triagem_resumo ->> 'quantidade_recebida', '')::numeric, 0) < i.total
      or coalesce(nullif(p.triagem_resumo ->> 'quantidade_aprovada', '')::numeric, 0) < i.total then 'quantidade_menor'
  end
    from public.pedidos p
    cross join lateral (select count(*) itens, coalesce(sum(x.quantidade), 0) total
                          from public.pedido_itens x where x.pedido_id = p.id) i
   where p.id = p_pedido_id;
$$;
revoke all on function public.saldo_retido_por(uuid) from public, anon, authenticated;
grant execute on function public.saldo_retido_por(uuid) to service_role;

-- Poe ou tira o selo de retencao e, com p_aprovar, solta o saldo que ja pode sair. Devolve
-- quantas parcelas soltou. Retencao = selo com data: o status fica intocado, entao parcela
-- ja paga nunca corre risco de estorno.
create or replace function public.saldo_do_fabricado_atualizar(p_pedido_id uuid, p_aprovar boolean)
returns integer language plpgsql security definer
set search_path = '' set "request.jwt.claim.role" = 'service_role' as $$
declare v_n integer := 0;
begin
  if public.saldo_retido_por(p_pedido_id) is not null then
    update public.pagamentos set parcela_retida_em = now()
     where pedido_id = p_pedido_id and gatilho = 'triagem_aprovada' and parcela_retida_em is null;
    return 0;
  end if;
  update public.pagamentos set parcela_retida_em = null
   where pedido_id = p_pedido_id and parcela_retida_em is not null;
  if p_aprovar then
    update public.pagamentos set status = 'aprovado'
     where pedido_id = p_pedido_id and gatilho = 'triagem_aprovada' and status in ('pendente', 'atrasado');
    get diagnostics v_n = row_count;
  end if;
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
