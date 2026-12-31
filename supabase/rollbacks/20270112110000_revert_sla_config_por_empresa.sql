-- Rollback de 20270112110000_sla_config_por_empresa.sql
--
-- A tabela guarda a configuracao de prazo que cada empresa ajustou na tela de
-- SLA. Configuracao e dado de negocio: se houver qualquer linha, o rollback
-- aborta e deixa a decisao explicita em vez de apagar o ajuste de alguem.
begin;

do $guarda$
declare
  v_linhas bigint;
begin
  if to_regclass('public.sla_config') is null then
    raise notice 'sla_config nao existe: nada a desfazer';
    return;
  end if;

  execute 'select count(*) from public.sla_config' into v_linhas;
  if v_linhas > 0 then
    raise exception 'sla_config tem % linha(s): desfazer apagaria configuracao de empresa. Decida antes.', v_linhas;
  end if;
end
$guarda$;

drop trigger if exists a_fill_tenant_id on public.sla_config;
drop trigger if exists update_sla_config_updated_at on public.sla_config;

drop table if exists public.sla_config;

commit;
