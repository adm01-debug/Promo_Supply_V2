-- E354: saldo do fabricante retido por divergencia vira UMA tarefa em Compras, que fecha
-- sozinha quando o saldo solta. A retencao nao muda: continua em saldo_retido_por (20270111190000).

do $do$
declare v_quadro uuid; v_todo uuid;
begin
  select q.id into v_quadro from public.tarefa_quadros q where q.sistema = 'supply' and q.slug = 'compras';
  select x.id into v_todo from public.tarefa_colunas x
   where x.quadro_id = v_quadro and x.status = 'todo' and x.ativo order by x.posicao, x.id limit 1;
  if v_todo is null then
    raise exception 'ERRO quadro_compras_ausente: sem o quadro Compras a tarefa do saldo retido nao tem onde nascer.';
  end if;
  if exists (select 1 from public.regras_tarefa r where r.sistema = 'supply' and r.nome = 'E354 Resolver saldo retido do fabricante') then
    update public.regras_tarefa set ativa = true
     where sistema = 'supply' and nome = 'E354 Resolver saldo retido do fabricante' and not ativa;
  else
    insert into public.regras_tarefa
      (sistema, nome, evento, tipo, titulo_modelo, descricao_modelo, time_id, quadro_id, coluna_id,
       responsavel, sla_horas_uteis, chave_negocio, conclusao, evento_conclusao, prioridade, ativa)
    values
      ('supply', 'E354 Resolver saldo retido do fabricante', 'supply.saldo.retido', 'resolver_saldo_retido',
       'Saldo retido - OC {oc}',
       'O saldo do fabricante da OC {oc} está retido porque há divergência no recebimento ({motivo}). A tarefa fecha sozinha quando o saldo for liberado.',
       'compras', v_quadro, v_todo, '{"tipo":"campo","campo":"comprador_colaborador_id"}'::jsonb, 8,
       'saldo:{pedido_id}:{rodada}', 'por_evento', 'supply.saldo.liberado', 'high', true);
  end if;
end
$do$;

create or replace function public.saldo_retido_tarefa(p_pedido_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_retido text := public.saldo_retido_por(p_pedido_id);
  v_regra uuid;
  v_aberta boolean;
  v_rodada integer;
  v_motivo text;
begin
  select r.id into v_regra from public.regras_tarefa r
   where r.sistema = 'supply' and r.nome = 'E354 Resolver saldo retido do fabricante';
  -- Dois avisos da mesma ordem ao mesmo tempo: um espera o outro, e a tarefa nasce uma vez so.
  perform 1 from public.pedidos p where p.id = p_pedido_id for no key update;
  select coalesce(bool_or(t.status not in ('done', 'cancelled')), false),
         count(*) filter (where t.status in ('done', 'cancelled'))
    into v_aberta, v_rodada
    from public.tarefas t where t.regra_id = v_regra and t.pedido_id = p_pedido_id;

  if v_retido is null then
    if v_aberta then
      perform public.supply_processar_evento_tarefas(gen_random_uuid(), 'supply.saldo.liberado', 'supply',
        jsonb_build_object('pedido_id', p_pedido_id, 'rodada', v_rodada));
    end if;
    return;
  end if;

  v_motivo := case v_retido
    when 'peca_reprovada' then 'peça reprovada'
    when 'quantidade_menor' then 'chegou menos do que o comprado'
    when 'conferir_quantidade' then 'conferir a quantidade de cada item'
    when 'triagem_repetida' then 'o mesmo lote foi conferido duas vezes'
    when 'peca_devolvida' then 'peça devolvida'
    when 'aguarda_estoque_aprovar' then 'peça aceita aguardando o estoque aprovar'
    -- Ocorrencia no prazo ja tem a tarefa R-22; vencido o prazo, ela nao nasce.
    when 'ocorrencia_aberta' then case when not exists (
        select 1 from public.pedido_ocorrencias o
         where o.pedido_id = p_pedido_id and o.resolvida_em is null
           and o.situacao_prazo is distinct from 'prazo_vencido')
      then 'ocorrência aberta fora do prazo de reclamação' end
  end;
  -- sem_triagem e ordem_nao_aprovada nao sao divergencia: nada a resolver no recebimento.
  if v_motivo is not null and not v_aberta then
    perform public.supply_processar_evento_tarefas(gen_random_uuid(), 'supply.saldo.retido', 'supply',
      jsonb_build_object('pedido_id', p_pedido_id, 'rodada', v_rodada, 'motivo', v_motivo));
  end if;
end;
$$;
revoke all on function public.saldo_retido_tarefa(uuid) from public, anon, authenticated, service_role;

-- Mesmo corpo da 20270111170000, mais a tarefa no fim.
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
  perform public.saldo_retido_tarefa(p_pedido_id);
  return v_n;
end;
$$;
revoke all on function public.saldo_do_fabricado_atualizar(uuid, boolean) from public, anon, authenticated, service_role;

do $do$
begin
  if position('saldo_retido_tarefa' in pg_get_functiondef('public.saldo_do_fabricado_atualizar(uuid,boolean)'::regprocedure)) = 0
     or has_function_privilege('authenticated', 'public.saldo_retido_tarefa(uuid)', 'execute')
     or (select count(*) from public.regras_tarefa
          where sistema = 'supply' and nome = 'E354 Resolver saldo retido do fabricante' and ativa) <> 1 then
    raise exception 'ERRO e354_incompleta: a tarefa do saldo retido nao ficou ligada.';
  end if;
end
$do$;
