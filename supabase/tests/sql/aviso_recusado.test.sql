-- 20270112150000: recusa do Finance na ordem de compra. Roda pelo triagem_ok.sh; desfaz tudo.
begin;
create function pg_temp.igual(p_caso text, p_veio text, p_espera text) returns void language plpgsql as $$
begin if p_veio is distinct from p_espera then raise exception '%: veio %, esperava %', p_caso, p_veio, p_espera; end if; end $$;
insert into public.fornecedores (id) values ('f0000000-0000-4000-8000-00000000a001');
insert into public.pedidos (id, numero, fornecedor_id, status, tenant_id, valor_total) values
  ('b0000000-0000-4000-8000-00000000a001', 'OC-REC', 'f0000000-0000-4000-8000-00000000a001', 'em_transito', 'a0000000-0000-4000-8000-00000000a001', 1000),
  ('b0000000-0000-4000-8000-00000000a002', 'OC-OUTRA', 'f0000000-0000-4000-8000-00000000a001', 'em_transito', 'a0000000-0000-4000-8000-00000000a001', 1000);
create function pg_temp.chega(p_aviso text, p_revisao int, p_motivo text, p_resolvido text default null, p_ped text default 'a001', p_evento uuid default gen_random_uuid(), p_origem text default 'finance') returns text language plpgsql as $$
begin
  return public.registrar_aviso_recusado(p_evento, p_origem, now(), jsonb_build_object('supply_pedido_compra_id', 'b0000000-0000-4000-8000-00000000' || p_ped),
    jsonb_strip_nulls(jsonb_build_object('aviso_id', '0d5a1c7e-3a5b-4c1f-8a77-00000000000' || p_aviso, 'aviso_tipo', 'pagamento.solicitado', 'motivo', p_motivo, 'texto', 'Frase ' || p_motivo,
      'recusado_em', '2026-12-29T13:00:00Z', 'revisao', p_revisao, 'resolvido_em', p_resolvido))) ->> 'aberto';
exception when others then return split_part(sqlerrm, ':', 1);
end $$;
create function pg_temp.ve(p_aviso text) returns text language sql as $$
  select coalesce((select concat_ws(' ', a.revisao, a.motivo, case when a.resolvido_em is null then 'aberto' else 'resolvido' end) from public.pedido_avisos_recusados a where a.aviso_id::text = '0d5a1c7e-3a5b-4c1f-8a77-00000000000' || p_aviso), 'nada')
         || ' | alertas ' || (select count(*) from public.system_alerts s where s.alert_type = 'financeiro_recusou_aviso' and s.resolved_at is null and s.metadata ->> 'aviso_id' = '0d5a1c7e-3a5b-4c1f-8a77-00000000000' || p_aviso) $$;

-- Na ordem: recusa, muda o motivo, resolve.
select pg_temp.igual('recusa', pg_temp.chega('1', 1, 'conta_duplicada') || ' ' || pg_temp.ve('1'), 'true 1 conta_duplicada aberto | alertas 1');
select pg_temp.igual('outro motivo troca o alerta, nao soma', pg_temp.chega('1', 2, 'parcelas_invalidas') || ' ' || pg_temp.ve('1'), 'true 2 parcelas_invalidas aberto | alertas 1');
select pg_temp.igual('texto do alerta', (select s.title || ' / ' || s.description from public.system_alerts s where s.alert_type = 'financeiro_recusou_aviso' and s.resolved_at is null), 'Financeiro recusou: OC OC-REC / Frase parcelas_invalidas');
select pg_temp.igual('resolveu', pg_temp.chega('1', 3, 'parcelas_invalidas', '2026-12-29T14:00:00Z') || ' ' || pg_temp.ve('1'), 'false 3 parcelas_invalidas resolvido | alertas 0');

-- Fora de ordem: a revisao antiga que chega depois nao reabre.
select pg_temp.igual('resolvida chega primeiro', pg_temp.chega('2', 2, 'conta_duplicada', '2026-12-29T14:00:00Z') || ' ' || pg_temp.ve('2'), 'false 2 conta_duplicada resolvido | alertas 0');
select pg_temp.igual('a recusa atrasada nao reabre', pg_temp.chega('2', 1, 'conta_duplicada') || ' ' || pg_temp.ve('2'), 'false 2 conta_duplicada resolvido | alertas 0');

-- O mesmo evento duas vezes, origem errada, ordem desconhecida, e aviso que tenta mudar de ordem.
select pg_temp.igual('mesmo evento', pg_temp.chega('3', 1, 'sem_motivo', null, 'a001', '7d0c1e9a-3b0f-4d55-9a53-0a6f3f2b1c11') || ' ' || pg_temp.chega('3', 1, 'sem_motivo', null, 'a001', '7d0c1e9a-3b0f-4d55-9a53-0a6f3f2b1c11') || ' ' || pg_temp.ve('3'), 'true true 1 sem_motivo aberto | alertas 1');
select pg_temp.igual('so o Finance', pg_temp.chega('4', 1, 'x', null, 'a001', gen_random_uuid(), 'estoki') || ' ' || pg_temp.ve('4'), 'origem_invalida nada | alertas 0');
select pg_temp.igual('ordem desconhecida', pg_temp.chega('4', 1, 'x', null, 'a009') || ' ' || pg_temp.ve('4'), 'pedido_desconhecido nada | alertas 0');
select pg_temp.chega('3', 2, 'outro', null, 'a002');
select pg_temp.igual('nao muda de ordem', pg_temp.ve('3') || ' ' || (select a.pedido_id::text from public.pedido_avisos_recusados a where a.motivo = 'sem_motivo'), '1 sem_motivo aberto | alertas 1 b0000000-0000-4000-8000-00000000a001');

-- Ninguem grava pela API, e so o servidor registra.
select pg_temp.igual('acesso', concat_ws(' ', has_table_privilege('authenticated', 'public.pedido_avisos_recusados', 'INSERT,UPDATE,DELETE'), has_table_privilege('anon', 'public.pedido_avisos_recusados', 'SELECT'),
  has_table_privilege('authenticated', 'public.pedido_avisos_recusados', 'SELECT'), has_function_privilege('authenticated', 'public.registrar_aviso_recusado(uuid,text,timestamptz,jsonb,jsonb)', 'EXECUTE'),
  (select relrowsecurity from pg_class where oid = 'public.pedido_avisos_recusados'::regclass)), 'f f t f t');
rollback;
