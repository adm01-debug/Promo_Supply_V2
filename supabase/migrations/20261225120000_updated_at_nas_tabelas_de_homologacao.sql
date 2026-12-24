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
