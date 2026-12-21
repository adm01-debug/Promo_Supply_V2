
-- -----------------------------------------------------------------------------
-- 7. Quadro Compras, colunas, prazo em dias uteis e as 4 regras do Supply
-- -----------------------------------------------------------------------------
alter table public.regras_tarefa add column if not exists prazo_dias_uteis integer;
do $do$
begin
  if not exists (select 1 from pg_constraint where conname = 'regras_tarefa_prazo_dias_uteis_check') then
    alter table public.regras_tarefa
      add constraint regras_tarefa_prazo_dias_uteis_check
      check (prazo_dias_uteis is null or prazo_dias_uteis >= 0);
  end if;
end
$do$;
comment on column public.regras_tarefa.prazo_dias_uteis is
  'Prazo em dias uteis ate o fim do expediente (18:00 America/Sao_Paulo). Preenchido pelo gatilho supply_tarefa_prazo_dias_uteis quando a regra nao tem sla_horas_uteis. R-17 usa 0 (mesmo dia util).';

-- O motor so sabe prazo por SLA em horas uteis. A R-17 ("mesmo dia util") e um
-- prazo em dias; este gatilho, so nas tarefas do Supply, converte prazo_dias_uteis
-- em tarefas.prazo (fim do expediente de Sao Paulo).
create or replace function public.supply_tarefa_prazo_dias_uteis()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  c_fuso constant text := 'America/Sao_Paulo';
  v_dias integer;
  v_agora timestamp;
  v_dia date;
  v_limite date;
begin
  if new.prazo is not null or new.regra_id is null then
    return new;
  end if;
  select r.prazo_dias_uteis into v_dias
    from public.regras_tarefa r
   where r.id = new.regra_id;
  if v_dias is null then
    return new;
  end if;
  v_agora := now() at time zone c_fuso;
  v_dia := v_agora::date;
  -- Depois das 18:00 o expediente ja acabou: o relogio comeca no proximo dia util.
  if v_agora::time > time '18:00' then
    v_dia := v_dia + 1;
  end if;
  v_limite := public.tarefas_somar_dias_uteis(public.tarefas_proximo_dia_util(v_dia, null), v_dias, null::date[]);
  new.prazo := (v_limite + time '18:00') at time zone c_fuso;
  return new;
end;
$$;
revoke all on function public.supply_tarefa_prazo_dias_uteis() from public, anon, authenticated;

drop trigger if exists supply_tarefa_prazo_dias_uteis on public.tarefas;
create trigger supply_tarefa_prazo_dias_uteis
  before insert on public.tarefas
  for each row execute function public.supply_tarefa_prazo_dias_uteis();

do $do$
declare
  c_quadro constant text := 'Compras';
  v_quadro uuid;
  v_todo uuid;
  v_regra text;
  v_achada uuid;
begin
  select q.id into v_quadro
    from public.tarefa_quadros q
   where q.sistema = 'supply' and q.slug = 'compras';
  if v_quadro is null then
    insert into public.tarefa_quadros (sistema, time_id, nome, tipo, slug, posicao, distribuicao, exigir_resultado, ativo)
    values ('supply', 'compras', c_quadro, 'time', 'compras', 0, 'fila', 'regra', true)
    returning id into v_quadro;
  end if;

  insert into public.tarefa_colunas (quadro_id, nome, status, posicao, ativo)
  select v_quadro, c.nome, c.status, c.pos, true
    from (values
      ('Backlog', 'backlog', 0),
      ('A fazer', 'todo', 1),
      ('Em andamento', 'doing', 2),
      ('Aguardando', 'waiting', 3),
      ('Concluído', 'done', 4),
      ('Cancelado', 'cancelled', 5)
    ) as c(nome, status, pos)
   where not exists (select 1 from public.tarefa_colunas x where x.quadro_id = v_quadro and x.nome = c.nome);

  select x.id into v_todo
    from public.tarefa_colunas x
   where x.quadro_id = v_quadro and x.status = 'todo' and x.ativo
   order by x.posicao, x.id
   limit 1;
  if v_todo is null then
    raise exception 'ERRO coluna_todo_ausente: o quadro Compras nao tem coluna A fazer ativa.';
  end if;

  -- R-02: pagamento confirmado -> enviar comprovante ao fornecedor pelo Zapp.
  -- Responsavel: comprador da OC. Prazo: 4 horas uteis. Chave por OC+parcela+
  -- pagamento: reenvio do mesmo evento nao duplica, e um novo pagamento numa
  -- parcela nova abre tarefa nova.
  v_regra := 'R-02 Enviar comprovante ao fornecedor pelo Zapp';
  select r.id into v_achada from public.regras_tarefa r where r.sistema = 'supply' and r.nome = v_regra;
  if v_achada is null then
    insert into public.regras_tarefa
      (sistema, nome, evento, condicao, tipo, titulo_modelo, descricao_modelo, time_id, quadro_id, coluna_id,
       responsavel, sla_horas_uteis, chave_negocio, conclusao, evento_conclusao, prioridade, ativa)
    values
      ('supply', v_regra, 'pagamento.efetuado', '[]'::jsonb, 'enviar_comprovante',
       'Enviar comprovante ao fornecedor pelo Zapp (uma vez)',
       'Comprovante da parcela {parcela} da OC {oc}, pagamento {pagamento_id}: enviar ao fornecedor {fornecedor_nome} pelo Zapp uma unica vez.',
       'compras', v_quadro, v_todo,
       '{"tipo":"campo","campo":"comprador_colaborador_id"}'::jsonb, 4,
       'compra:{oc}:parcela:{parcela}:pagamento:{pagamento_id}', 'manual', null, 'medium', true);
  end if;

  -- R-16: pedido do Champions com item liberado -> cotar e comprar o item.
  -- Prazo: 8 horas uteis. O "item liberado" chega como dados.item (objeto) no
  -- pedido.criado; a ponte ja o transforma em texto legivel.
  v_regra := 'R-16 Cotar e comprar item do pedido';
  select r.id into v_achada from public.regras_tarefa r where r.sistema = 'supply' and r.nome = v_regra;
  if v_achada is null then
    insert into public.regras_tarefa
      (sistema, nome, evento, condicao, tipo, titulo_modelo, descricao_modelo, time_id, quadro_id, coluna_id,
       responsavel, sla_horas_uteis, chave_negocio, conclusao, evento_conclusao, prioridade, ativa)
    values
      ('supply', v_regra, 'pedido.criado', '[{"campo":"item","op":"existe"}]'::jsonb, 'cotar_comprar',
       'Cotar e comprar {item} (+2%, +3% em vidro e porcelana)',
       'Pedido {numero} do Champions: cotar e comprar o item {item} com a margem promocional (+2%; +3% em vidro e porcelana).',
       'compras', v_quadro, v_todo, '{"tipo":"fila"}'::jsonb, 8,
       'pedido:{champions_pedido_id}:item:{champions_item_id}', 'manual', null, 'medium', true);
  end if;

  -- R-17: O.S. fabricada fechada -> liberar a compra do fabricado. Prazo: mesmo
  -- dia util (prazo_dias_uteis = 0, preenchido pelo gatilho acima).
  v_regra := 'R-17 Liberar compra do fabricado';
  select r.id into v_achada from public.regras_tarefa r where r.sistema = 'supply' and r.nome = v_regra;
  if v_achada is null then
    insert into public.regras_tarefa
      (sistema, nome, evento, condicao, tipo, titulo_modelo, descricao_modelo, time_id, quadro_id, coluna_id,
       responsavel, sla_horas_uteis, prazo_dias_uteis, chave_negocio, conclusao, evento_conclusao, prioridade, ativa)
    values
      ('supply', v_regra, 'os.fechada', '[]'::jsonb, 'liberar_compra_fabricado',
       'Liberar compra do fabricado - O.S. {os}',
       'A arte da O.S. {os} foi aprovada e fechada: liberar a compra do fabricado.',
       'compras', v_quadro, v_todo, '{"tipo":"fila"}'::jsonb, null, 0,
       'os:{design_os_id}', 'manual', null, 'medium', true);
  end if;

  -- R-22: ocorrencia aberta -> comunicar a OCF ao fornecedor. Prazo: 4 horas uteis
  -- (a varredura tarefas_varrer_prazos encolhe para a data-limite de reclamacao
  -- quando ela e anterior). Responsavel: comprador da OC. Dispara quando a
  -- ocorrencia esta no prazo OU sem prazo cadastrado; prazo vencido nao gera
  -- tarefa (aceite g). Chave por ocorrencia: mesma OCF nao duplica.
  v_regra := 'R-22 Comunicar OCF ao fornecedor';
  select r.id into v_achada from public.regras_tarefa r where r.sistema = 'supply' and r.nome = v_regra;
  if v_achada is null then
    insert into public.regras_tarefa
      (sistema, nome, evento, condicao, tipo, titulo_modelo, descricao_modelo, time_id, quadro_id, coluna_id,
       responsavel, sla_horas_uteis, chave_negocio, conclusao, evento_conclusao, prioridade, ativa)
    values
      ('supply', v_regra, 'ocorrencia.aberta',
       '{"algum":[{"campo":"situacao_prazo","op":"eq","valor":"no_prazo"},{"campo":"situacao_prazo","op":"vazio"}]}'::jsonb,
       'reclamar_fornecedor',
       'Comunicar OCF {ocf} ao fornecedor',
       'Ocorrencia {ocf} na OC {oc}: comunicar o fornecedor {fornecedor_nome} antes do fim do prazo de reclamacao ({data_limite_reclamacao}).',
       'compras', v_quadro, v_todo,
       '{"tipo":"campo","campo":"comprador_colaborador_id"}'::jsonb, 4,
       'ocorrencia:{ocorrencia_id}', 'manual', null, 'medium', true);
  end if;
end
$do$;
