-- ============================================================================
-- Gatilho de updated_at nas tabelas de homologacao de fornecedor
-- ============================================================================
-- Defeito medido em 25/12/2026 pelo proprio scanner de saude do banco
-- (alerta `schema_hygiene_updated_at`, MEDIUM, desde 24/12):
--
--   public.fornecedor_homologacao            tem coluna updated_at
--   public.fornecedor_homologacao_checklist  tem coluna updated_at
--
-- e nenhuma das duas tem gatilho que a mantenha. O valor so muda se o app
-- enviar a coluna explicitamente, o que nao acontece: o upsert de
-- `aprovar_fornecedor` (20261231160000_rb020_homologacao_checklist.sql,
-- linha ~278) atualiza desfecho, observacao, provisorio_*, aprovado_* e deixa
-- updated_at intacto. Resultado pratico: a linha mais recente de uma
-- homologacao continua com a data da criacao, e `useHomologacaoFornecedor`
-- nao tem como ordenar por "ultima alteracao".
--
-- Correcao: os dois gatilhos apontando para `update_updated_at_column()`, que
-- ja e o padrao do repo (licitacoes, savings_tracker, account_lockouts, entre
-- outras). Por ser BEFORE UPDATE, ele tambem acerta o caminho do upsert
-- `on conflict do update`.
--
-- Nao fecha o alerta na mao: `scan_schema_hygiene` ja reavalia a cada hora e
-- fecha sozinho com `auto_resolved_reason` na proxima rodada (funcionalidade
-- entregue pela migration 20261209140000).
--
-- Idempotente: `drop trigger if exists` antes de cada `create trigger`.

drop trigger if exists trg_fornecedor_homologacao_set_updated_at
  on public.fornecedor_homologacao;
create trigger trg_fornecedor_homologacao_set_updated_at
  before update on public.fornecedor_homologacao
  for each row execute function public.update_updated_at_column();

drop trigger if exists trg_fornecedor_homologacao_checklist_set_updated_at
  on public.fornecedor_homologacao_checklist;
create trigger trg_fornecedor_homologacao_checklist_set_updated_at
  before update on public.fornecedor_homologacao_checklist
  for each row execute function public.update_updated_at_column();

comment on trigger trg_fornecedor_homologacao_set_updated_at
  on public.fornecedor_homologacao is
  'Mantem updated_at coerente; sem ele a data de alteracao da homologacao ficava congelada na criacao.';

comment on trigger trg_fornecedor_homologacao_checklist_set_updated_at
  on public.fornecedor_homologacao_checklist is
  'Mantem updated_at coerente no checklist de homologacao.';

-- ============================================================================
-- Mesmas tabelas: politica de FK explicita
-- ============================================================================
-- A `20261231160000_rb020_homologacao_checklist.sql` criou as duas tabelas
-- deixando `ON DELETE NO ACTION` (o padrao implicito) e `ON UPDATE NO ACTION`
-- em todas as chaves. Medido no banco em 25/12/2026:
--
--   fornecedor_homologacao           tenant_id -> tenants      NO ACTION / NO ACTION
--   fornecedor_homologacao_checklist tenant_id -> tenants      NO ACTION / NO ACTION
--   fornecedor_homologacao*          fornecedor_id -> fornecedores  CASCADE / NO ACTION
--
-- E exatamente o que o alerta `fk_missing_cascade` (HIGH, dedup_key
-- fk_no_cascade:HIGH) aponta, e a `20261221201000_fk_politica_tarefas_e_ocorrencias`
-- nao cobriu por tratar de tarefas e ocorrencias.
--
-- Politica, seguindo o padrao ja aplicado nas outras tabelas do repo:
--   tenant_id: ON DELETE RESTRICT  -> tenant e o pai raiz; apagar tenant com
--               homologacao dentro tem que falhar alto, nunca varrer em silencio.
--   fornecedor_id: mantem CASCADE no DELETE (homologacao nao existe sem o
--               fornecedor que ela homologa).
--   ON UPDATE CASCADE em todas: id de tenant e de fornecedor e UUID e nao muda,
--               mas deixar NO ACTION e FK sem politica declarada, que e o que
--               o scanner acusa. CASCADE aqui nao tem efeito pratico e elimina
--               a ambiguidade.
-- Coluna `tenant_id` e NOT NULL nas duas: SET NULL nao seria opcao.

alter table public.fornecedor_homologacao
  drop constraint fornecedor_homologacao_tenant_id_fkey,
  add constraint fornecedor_homologacao_tenant_id_fkey
    foreign key (tenant_id) references public.tenants (id)
    on delete restrict on update cascade;

alter table public.fornecedor_homologacao
  drop constraint fornecedor_homologacao_fornecedor_id_fkey,
  add constraint fornecedor_homologacao_fornecedor_id_fkey
    foreign key (fornecedor_id) references public.fornecedores (id)
    on delete cascade on update cascade;

alter table public.fornecedor_homologacao_checklist
  drop constraint fornecedor_homologacao_checklist_tenant_id_fkey,
  add constraint fornecedor_homologacao_checklist_tenant_id_fkey
    foreign key (tenant_id) references public.tenants (id)
    on delete restrict on update cascade;

alter table public.fornecedor_homologacao_checklist
  drop constraint fornecedor_homologacao_checklist_fornecedor_id_fkey,
  add constraint fornecedor_homologacao_checklist_fornecedor_id_fkey
    foreign key (fornecedor_id) references public.fornecedores (id)
    on delete cascade on update cascade;

-- Prova: se sobrar FK sem politica declarada nessas duas tabelas, o apply falha.
do $$
declare
  v_restantes text;
begin
  select string_agg(conname, ', ')
    into v_restantes
  from pg_constraint c
  join pg_class cl on cl.oid = c.conrelid
  join pg_namespace n on n.oid = cl.relnamespace
  where c.contype = 'f'
    and n.nspname = 'public'
    and cl.relname in ('fornecedor_homologacao', 'fornecedor_homologacao_checklist')
    and (c.confdeltype = 'a' or c.confupdtype = 'a');

  if v_restantes is not null then
    raise exception 'FK ainda sem politica de DELETE/UPDATE explicita: %', v_restantes;
  end if;
end $$;
