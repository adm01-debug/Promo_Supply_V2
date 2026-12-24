CREATE OR REPLACE FUNCTION public.homologar_fornecedor(p_fornecedor_id uuid, p_desfecho text, p_observacao text DEFAULT NULL::text, p_provisorio_limite numeric DEFAULT NULL::numeric, p_provisorio_expira_em date DEFAULT NULL::date)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_uid       uuid := auth.uid();
  v_tenant    uuid;
  v_pendentes text[];
  v_linha     public.fornecedor_homologacao%rowtype;
begin
  if v_uid is null then
    raise exception 'Sessao obrigatoria para homologar fornecedor.' using errcode = '42501';
  end if;

  if not (public.has_role(v_uid, 'admin'::public.app_role)
          or public.has_role(v_uid, 'coordinator'::public.app_role)) then
    raise exception 'So o coordenador de compras ou a direcao homologa fornecedor.' using errcode = '42501';
  end if;

  select f.tenant_id into v_tenant from public.fornecedores f where f.id = p_fornecedor_id;
  if v_tenant is null or not public.tenant_in_my_group(v_tenant) then
    raise exception 'Fornecedor nao encontrado.' using errcode = '42501';
  end if;

  if coalesce(p_desfecho, '') not in ('homologado', 'nao_homologado', 'provisorio') then
    raise exception 'Desfecho deve ser homologado, nao_homologado ou provisorio.' using errcode = '22023';
  end if;

  if p_desfecho in ('homologado', 'provisorio') then
    select array_agg(c.item order by c.item) into v_pendentes
      from public.fornecedor_homologacao_checklist c
     where c.fornecedor_id = p_fornecedor_id
       and c.resultado = 'pendente';

    if coalesce(array_length(v_pendentes, 1), 0) > 0 then
      raise exception 'Checklist incompleto: ainda falta conferir %.', array_to_string(v_pendentes, ', ')
        using errcode = '22023';
    end if;

    if not exists (
      select 1 from public.fornecedor_homologacao_checklist c
       where c.fornecedor_id = p_fornecedor_id
         and c.resultado in ('aprovado', 'reprovado', 'nao_se_aplica')
    ) then
      raise exception 'Sem checklist conferido nao ha homologacao.' using errcode = '22023';
    end if;

    if exists (
      select 1 from public.fornecedor_homologacao_checklist c
       where c.fornecedor_id = p_fornecedor_id and c.resultado = 'reprovado'
    ) then
      raise exception 'Ha item reprovado no checklist: o desfecho so pode ser nao_homologado.'
        using errcode = '22023';
    end if;
  end if;

  if p_desfecho = 'provisorio' then
    if coalesce(p_provisorio_limite, 5000) > 5000 then
      raise exception 'Provisorio (RN-22) vale ate R$ 5.000, uma compra, pagamento na entrega.' using errcode = '22023';
    end if;
    if p_provisorio_expira_em is null then
      raise exception 'Provisorio exige a data de validade (RN-22: 15 dias).' using errcode = '22023';
    end if;
  end if;

  insert into public.fornecedor_homologacao as h (
    fornecedor_id, tenant_id, desfecho, observacao,
    provisorio_limite, provisorio_expira_em, aprovado_por, aprovado_em
  ) values (
    p_fornecedor_id, v_tenant, p_desfecho, nullif(btrim(coalesce(p_observacao, '')), ''),
    case when p_desfecho = 'provisorio' then coalesce(p_provisorio_limite, 5000) end,
    case when p_desfecho = 'provisorio' then coalesce(p_provisorio_expira_em, current_date + 15) end,
    v_uid, now()
  )
  on conflict (fornecedor_id) do update set
    desfecho = excluded.desfecho,
    observacao = excluded.observacao,
    provisorio_limite = excluded.provisorio_limite,
    provisorio_expira_em = excluded.provisorio_expira_em,
    aprovado_por = excluded.aprovado_por,
    aprovado_em = excluded.aprovado_em,
    updated_at = now()
  returning * into v_linha;

  return jsonb_build_object(
    'fornecedor_id', v_linha.fornecedor_id,
    'desfecho', v_linha.desfecho,
    'aprovado_em', v_linha.aprovado_em,
    'provisorio_limite', v_linha.provisorio_limite,
    'provisorio_expira_em', v_linha.provisorio_expira_em
  );
end;
$function$
