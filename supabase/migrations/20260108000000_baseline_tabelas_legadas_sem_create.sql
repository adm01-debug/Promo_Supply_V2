-- ----------------------------------------------------------------------------
-- BASELINE DE TABELAS QUE EXISTEM EM PRODUCAO SEM `CREATE TABLE` NO REPOSITORIO
--
-- Medido em 07/12/2026: o banco de producao tem 149 tabelas/views e 6 delas nunca
-- receberam `CREATE TABLE` em nenhuma migration:
--
--   blocked_countries, geo_access_logs, qualification_history,
--   qualification_requirements, supplier_documents, supplier_qualification_scores
--
-- Elas nasceram no painel do Supabase antes do versionamento; o repositorio so
-- registrou o que veio depois (policies, indices, triggers, storage).
--
-- Duas consequencias medidas, e as duas quebram o repositorio hoje:
--
--   1. `supabase db reset` / preview branch / restauracao a partir das migrations
--      ABORTA -- a primeira migration que faz `CREATE POLICY` ou `CREATE INDEX`
--      nelas falha com `relation does not exist`;
--   2. nenhuma migration faz `ENABLE ROW LEVEL SECURITY` nelas. Num banco
--      reconstruido, as policies que existem nas migrations seguintes ficariam
--      INERTES e as tabelas continuariam legiveis pela chave publica -- leitura
--      entre empresas, inclusive documentos e notas de fornecedor.
--
-- Esta migration e o `CREATE TABLE` que faltava, com a estrutura REAL lida do
-- banco de producao (OpenAPI do PostgREST, 07/12/2026): colunas, NOT NULL,
-- DEFAULT, chave primaria e relacoes.
--
-- Em producao ela e no-op: `CREATE TABLE IF NOT EXISTS` nao recria nada e
-- `ENABLE ROW LEVEL SECURITY` ja esta ligado. Nao altera dado, nao move coluna
-- e nao substitui policy nenhuma.
-- ----------------------------------------------------------------------------

-- `tenants` nasce em 20260512191725, DEPOIS desta data. `tenant_id` entra aqui
-- como uuid sem chave estrangeira: a referencia para `tenants` foi criada pelo
-- painel em producao e nenhuma migration a registra. Declarar a FK numa data
-- posterior exigiria uma segunda migration sem efeito sobre o replay.

-- Paises bloqueados por geolocalizacao (guarda de acesso).
create table if not exists public.blocked_countries (
  id uuid primary key default gen_random_uuid(),
  country_code text not null,
  country_name text not null,
  reason text,
  blocked_by uuid,
  blocked_at timestamp with time zone not null default now(),
  is_active boolean not null default true
);

comment on table public.blocked_countries is
  'Paises bloqueados no acesso. Criada no painel; este arquivo e o CREATE TABLE que faltava no repositorio.';

-- Trilha de acessos por IP/pais; consumida pela guarda de geolocalizacao.
create table if not exists public.geo_access_logs (
  id uuid primary key default gen_random_uuid(),
  ip_address text not null,
  country_code text,
  country_name text,
  blocked boolean not null default false,
  user_agent text,
  endpoint text,
  created_at timestamp with time zone not null default now()
);

comment on table public.geo_access_logs is
  'Log de acesso por IP/pais para a guarda de geolocalizacao. Criada no painel; este arquivo e o CREATE TABLE que faltava no repositorio.';

-- Requisitos de qualificacao de fornecedor (catalogo, nao por fornecedor).
create table if not exists public.qualification_requirements (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text,
  category text not null default 'geral',
  is_mandatory boolean not null default true,
  validity_days integer,
  applies_to_types text[],
  weight integer not null default 10,
  created_at timestamp with time zone not null default now(),
  updated_at timestamp with time zone not null default now(),
  is_active boolean not null default true
);

comment on table public.qualification_requirements is
  'Catalogo de requisitos de qualificacao de fornecedor. Criada no painel; este arquivo e o CREATE TABLE que faltava no repositorio.';

-- Historico de mudancas de qualificacao de um fornecedor.
create table if not exists public.qualification_history (
  id uuid primary key default gen_random_uuid(),
  fornecedor_id uuid not null references public.fornecedores(id),
  action_type text not null,
  description text,
  old_value text,
  new_value text,
  performed_by uuid,
  created_at timestamp with time zone not null default now()
);

comment on table public.qualification_history is
  'Trilha de mudancas de qualificacao do fornecedor. Criada no painel; este arquivo e o CREATE TABLE que faltava no repositorio.';

-- Dossie de documentos enviados pelo fornecedor para atender um requisito.
create table if not exists public.supplier_documents (
  id uuid primary key default gen_random_uuid(),
  fornecedor_id uuid not null references public.fornecedores(id),
  requirement_id uuid not null references public.qualification_requirements(id),
  file_name text not null,
  file_url text not null,
  file_size integer,
  file_type text,
  issue_date date,
  expiry_date date,
  status text not null default 'pending',
  rejection_reason text,
  reviewed_by uuid,
  reviewed_at timestamp with time zone,
  uploaded_by uuid,
  created_at timestamp with time zone not null default now(),
  updated_at timestamp with time zone not null default now(),
  tenant_id uuid not null
);

comment on table public.supplier_documents is
  'Documentos de qualificacao enviados pelo fornecedor. Criada no painel; este arquivo e o CREATE TABLE que faltava no repositorio.';

-- Nota consolidada de qualificacao por fornecedor.
create table if not exists public.supplier_qualification_scores (
  id uuid primary key default gen_random_uuid(),
  fornecedor_id uuid not null references public.fornecedores(id),
  overall_score numeric not null default 0,
  document_score numeric not null default 0,
  compliance_score numeric not null default 0,
  expiry_score numeric not null default 0,
  qualification_status text not null default 'pending',
  last_calculated_at timestamp with time zone not null default now(),
  next_expiry_date date,
  documents_pending integer default 0,
  documents_approved integer default 0,
  documents_expired integer default 0,
  documents_rejected integer default 0,
  blocked_reason text,
  blocked_at timestamp with time zone,
  blocked_by uuid,
  created_at timestamp with time zone not null default now(),
  updated_at timestamp with time zone not null default now(),
  tenant_id uuid not null
);

comment on table public.supplier_qualification_scores is
  'Nota consolidada de qualificacao do fornecedor. Criada no painel; este arquivo e o CREATE TABLE que faltava no repositorio.';

-- RLS ligado: as policies das migrations seguintes passam a valer. Sem isto, num
-- banco reconstruido elas seriam inertes e as tabelas ficariam legiveis.
alter table public.blocked_countries enable row level security;
alter table public.geo_access_logs enable row level security;
alter table public.qualification_requirements enable row level security;
alter table public.qualification_history enable row level security;
alter table public.supplier_documents enable row level security;
alter table public.supplier_qualification_scores enable row level security;

-- Prova: as 6 existem e todas com RLS ligado.
do $prova$
declare
  v_tabelas text[] := array[
    'blocked_countries',
    'geo_access_logs',
    'qualification_requirements',
    'qualification_history',
    'supplier_documents',
    'supplier_qualification_scores'
  ];
  v_tabela  text;
  v_sem_rls text[] := array[]::text[];
begin
  foreach v_tabela in array v_tabelas loop
    if to_regclass('public.' || v_tabela) is null then
      raise exception 'tabela ausente apos o baseline: %', v_tabela;
    end if;

    if not (select relrowsecurity from pg_class where oid = to_regclass('public.' || v_tabela)) then
      v_sem_rls := v_sem_rls || v_tabela;
    end if;
  end loop;

  if array_length(v_sem_rls, 1) > 0 then
    raise exception 'tabelas sem RLS apos o baseline: %', array_to_string(v_sem_rls, ', ');
  end if;

  raise notice 'baseline ok: 6 tabelas legadas existem e todas com RLS ligado';
end
$prova$;
