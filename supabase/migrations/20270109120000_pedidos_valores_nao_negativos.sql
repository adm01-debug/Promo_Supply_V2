-- public.pedidos nao tinha CHECK nos valores: total, frete ou desconto negativo
-- e taxa de conversao zero entravam sem erro.
-- Medido em producao em 26/12/2026: 34 pedidos, nenhum viola.
-- Rollback: supabase/rollbacks/20270109120000_revert_pedidos_valores.sql

do $$
declare
  r record;
begin
  for r in
    select * from (values
      ('pedidos_valor_total_nao_negativo', 'check (valor_total >= 0)'),
      ('pedidos_valor_frete_nao_negativo', 'check (valor_frete >= 0)'),
      ('pedidos_desconto_nao_negativo',    'check (desconto >= 0)'),
      ('pedidos_taxa_conversao_positiva',  'check (taxa_conversao > 0)')
    ) v(nome, regra)
  loop
    if not exists (
      select 1 from pg_constraint
       where conrelid = 'public.pedidos'::regclass and conname = r.nome
    ) then
      execute format('alter table public.pedidos add constraint %I %s', r.nome, r.regra);
    end if;
  end loop;
end $$;

do $$
declare
  v_total integer;
begin
  select count(*) into v_total
    from pg_constraint
   where conrelid = 'public.pedidos'::regclass
     and conname in ('pedidos_valor_total_nao_negativo', 'pedidos_valor_frete_nao_negativo',
                     'pedidos_desconto_nao_negativo', 'pedidos_taxa_conversao_positiva');
  if v_total <> 4 then
    raise exception 'PROVA FALHOU: esperadas 4 constraints em public.pedidos, achadas %', v_total;
  end if;
end $$;
