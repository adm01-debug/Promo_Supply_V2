CREATE OR REPLACE FUNCTION public.encerrar_compra(p_pedido_id uuid, p_motivo text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
$function$
