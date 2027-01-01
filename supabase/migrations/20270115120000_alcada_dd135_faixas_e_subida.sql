-- DD-135 (ordem E369, 01/01/2027): faixa de aprovacao de compra por papel.
--
--   ate R$ 2.500            passa sozinha (comprador)
--   R$ 2.500,01 a 10.000    Coordenador de Compras; sem resposta, 4 h -> diretor
--   R$ 10.000,01 a 50.000   Coordenador e diretor; sem resposta, 12 h -> Danila e Joaquim
--                           (vale o primeiro que responder)
--   acima de R$ 50.000      so a Diretora Financeira; sem subida
--
-- Estado real em producao (conferido por REST, somente leitura, em 01/01/2027):
--   approval_rules: 4 linhas; 3 ativas (2500.01-10000, 10000.01-50000, 50000.01-999999999),
--   TODAS com escalacao_automatica=false, escalacao_para=null e o MESMO aprovador (uuid final
--   8801, papel admin, aprovador interino). 1 inativa ("Alcada padrao", 0..999999999).
--   user_roles: so admin (5) e buyer (9); ninguem em coordinator, finance, diretor, viewer,
--   assistente. app_role: admin, coordinator, buyer, finance, viewer, diretor, assistente.
--
-- O que esta migration corrige em relacao a 20270112120000 (da #1595, ainda nao publicada):
--   * acima de R$ 50 mil gravava destino admin: o unico admin e' o proprio aprovador interino,
--     entao ia para quem ja aprova. Acima de 50 mil NAO tem subida.
--   * 2.500-10.000 e 10.000-50.000 gravavam destino coordinator -- que e' o APROVADOR da faixa,
--     nao o destino da subida. A DD-135 manda para diretor (4 h) e finance/socios (12 h).
--   * regra ativa terminando em <= 2.500 ou com valor_min <= 0 (legado que aprova sozinho ate
--     R$ 1.000) continuava decidindo. A faixa que passa sozinha e' so ate R$ 2.500
--     (limiteAutoAprovacao, alcadaSolicitacao.ts:34); essas regras ficam inativas.
--
-- A subida SEMPRE confere o papel no momento (alcada_workflow_esta_vencido + destino abaixo):
-- se o papel ficou vazio, o destino e' null e a faixa apenas lembra -- nunca sobe para o proprio
-- aprovador nem para pessoa inventada. Nao altera aprovadores, prazos, categorias nem cria regra.
--
-- Desfazer: supabase/rollbacks/20270115120000_revert_alcada_dd135_faixas_e_subida.sql
-- Sem begin/commit: o roteiro de prova roda tudo numa transacao unica (que faz ROLLBACK no
-- fim); em producao o aplicador de migrations ja embrulha cada arquivo.

create or replace function public.alcada_destino_por_papel(p_papel text)
returns uuid
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select ur.user_id
    from public.user_roles ur
    join public.profiles p on p.id = ur.user_id
   where ur.role::text = p_papel
   order by ur.created_at asc nulls last, ur.user_id asc
   limit 1
$$;

revoke all on function public.alcada_destino_por_papel(text) from public, anon;
grant execute on function public.alcada_destino_por_papel(text) to authenticated, service_role;
comment on function public.alcada_destino_por_papel(text) is
  'DD-135: primeiro usuario com perfil do papel informado. NULL quando o papel esta vazio: a faixa apenas lembra, nunca escala para pessoa inventada.';

-- Papel que DECIDE a faixa (aprovador), derivado do valor da regra, nunca do nome.
-- A 20270115110000 (desta mesma PR) ja criou alcada_papel_da_faixa(numeric, numeric) devolvendo
-- public.app_role. Aqui so o corpo muda (mesmo tipo de retorno); a faixa que decide e a mesma.
create or replace function public.alcada_papel_da_faixa(p_min numeric, p_max numeric)
returns public.app_role
language sql
immutable
as $$
  select case
           when p_min is null or p_max is null then null
           when p_min >= 0 and p_max <= 2500 then null -- passa sozinha
           when p_min >= 2500.01 and p_max <= 10000 then 'coordinator'::public.app_role
           when p_min > 10000 and p_max <= 50000 then 'coordinator'::public.app_role
           when p_min > 50000 then 'finance'::public.app_role
         end
$$;
revoke all on function public.alcada_papel_da_faixa(numeric, numeric) from public, anon;
grant execute on function public.alcada_papel_da_faixa(numeric, numeric) to authenticated, service_role;
comment on function public.alcada_papel_da_faixa(numeric, numeric) is
  'DD-135: quem decide a faixa. Ate R$ 2.500 passa sozinha (NULL); 2.500-50.000 coordinator; acima de 50.000 finance (Diretora Financeira).';

-- Papel para onde a subida por prazo vai (NULL = nao ha subida).
create or replace function public.alcada_papel_do_destino(p_min numeric, p_max numeric)
returns text
language sql
immutable
as $$
  select case
           when p_min is null or p_max is null then null
           when p_min >= 2500.01 and p_max <= 10000 then 'diretor'
           when p_min > 10000 and p_max <= 50000 then 'finance'
         end
$$;
revoke all on function public.alcada_papel_do_destino(numeric, numeric) from public, anon;
grant execute on function public.alcada_papel_do_destino(numeric, numeric) to authenticated, service_role;
comment on function public.alcada_papel_do_destino(numeric, numeric) is
  'DD-135: destino da subida por prazo. 2.500-10.000: diretor. 10.000-50.000: finance (socios). Acima de 50 mil: NULL, sem subida.';

-- Faixa vencida (prazo estourado) e destino da subida, lidos da regra viva. Usado pela edge
-- check-approval-escalations para nao escalar acima de 50 mil nem para o proprio aprovador.
create or replace function public.alcada_deve_subir(p_rule_id uuid, p_prazo_limite timestamptz, p_aprovador uuid default null)
returns uuid
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  r public.approval_rules;
  v_papel text;
  v_destino uuid;
begin
  select * into r from public.approval_rules where id = p_rule_id;
  if r.id is null then return null; end if;
  if r.ativo is not true then return null; end if;
  if r.escalacao_automatica is not true then return null; end if;
  if p_prazo_limite is null or p_prazo_limite > now() then return null; end if;
  if coalesce(r.valor_min, 0) > 50000 then return null; end if;
  v_papel := public.alcada_papel_do_destino(r.valor_min, r.valor_max);
  if v_papel is null then return null; end if;
  v_destino := public.alcada_destino_por_papel(v_papel);
  if v_destino is null or v_destino = p_aprovador then return null; end if;
  return v_destino;
end
$$;
revoke all on function public.alcada_deve_subir(uuid, timestamptz, uuid) from public, anon;
grant execute on function public.alcada_deve_subir(uuid, timestamptz, uuid) to authenticated, service_role;
comment on function public.alcada_deve_subir(uuid, timestamptz, uuid) is
  'DD-135: para quem subir a faixa vencida (rule, prazo_limite, aprovador atual). NULL = nao sobe (sem subida acima de 50 mil, prazo no futuro, ou destino igual ao aprovador).';

-- 0) Copia do que havia antes de mexer, para o desfazer devolver so o que esta migration
--    mudou (e so enquanto ninguem tiver alterado a linha na tela depois). Sem acesso para
--    anon/authenticated: so o dono da tabela (aplicador de migrations) le e escreve.
create table if not exists public.alcada_dd135_regras_copia (
  id uuid primary key,
  ativo_antes boolean,
  escalacao_automatica_antes boolean,
  escalacao_para_antes uuid,
  ativo_depois boolean,
  escalacao_automatica_depois boolean,
  escalacao_para_depois uuid
);
alter table public.alcada_dd135_regras_copia enable row level security;
revoke all on table public.alcada_dd135_regras_copia from public, anon, authenticated;

insert into public.alcada_dd135_regras_copia (id, ativo_antes, escalacao_automatica_antes, escalacao_para_antes)
select r.id, r.ativo, r.escalacao_automatica, r.escalacao_para
  from public.approval_rules r
 where coalesce(r.valor_min, 0) > 50000
    or (r.ativo and (coalesce(r.valor_min, 0) <= 0 or r.valor_max <= 2500))
    or (r.ativo and public.alcada_papel_do_destino(r.valor_min, r.valor_max) is not null)
on conflict (id) do nothing;

-- 1) Acima de 50 mil nao tem subida: desliga e limpa destino que tenha ficado gravado.
update public.approval_rules r
   set escalacao_automatica = false,
       escalacao_para = null,
       updated_at = now()
 where coalesce(r.valor_min, 0) > 50000
   and (r.escalacao_automatica is distinct from false or r.escalacao_para is not null);

-- 2) Regra ativa de "passa sozinha" fica INATIVA (a faixa ate 2.500 e' automatica, nao regra).
update public.approval_rules
   set ativo = false, updated_at = now()
 where ativo
   and (coalesce(valor_min, 0) <= 0 or valor_max <= 2500);

-- 3) Liga a subida nas faixas intermediarias (2.500-10.000 e 10.000-50.000) e grava o
--    destino POR PAPEL. Papel vazio -> destino null (a faixa apenas lembra); destino igual ao
--    proprio aprovador da faixa -> nunca. O "r.ativo" abaixo e lido na imagem da linha como
--    ela estava antes do update 2, entao a propria migration nunca religa regra que inativou
--    (rodar a migration uma segunda vez, apos o commit, nao muda nada: update 0).
update public.approval_rules r
   set escalacao_automatica = true,
       escalacao_para = case
         when public.alcada_destino_por_papel(public.alcada_papel_do_destino(r.valor_min, r.valor_max))
              is distinct from (r.aprovadores -> 0 ->> 'user_id')::uuid
         then public.alcada_destino_por_papel(public.alcada_papel_do_destino(r.valor_min, r.valor_max))
         else null
       end,
       updated_at = now()
 where r.ativo
   and public.alcada_papel_do_destino(r.valor_min, r.valor_max) is not null
   and (r.escalacao_automatica is distinct from true
        or r.escalacao_para is distinct from case
         when public.alcada_destino_por_papel(public.alcada_papel_do_destino(r.valor_min, r.valor_max))
              is distinct from (r.aprovadores -> 0 ->> 'user_id')::uuid
         then public.alcada_destino_por_papel(public.alcada_papel_do_destino(r.valor_min, r.valor_max))
         else null
       end);

-- 3b) Grava como cada regra ficou depois dos passos 1-3 (so onde ainda nao ha registro).
update public.alcada_dd135_regras_copia c
   set ativo_depois = r.ativo,
       escalacao_automatica_depois = r.escalacao_automatica,
       escalacao_para_depois = r.escalacao_para
  from public.approval_rules r
 where r.id = c.id
   and (c.ativo_depois is null
        or (c.escalacao_para_depois is null and r.escalacao_para is not null));

-- 4) Aviso do que NAO pode ser ligado hoje (papel vazio): a faixa so lembra.
do $aviso$
declare
  v_sem_destino int;
  v_legado int;
begin
  select count(*) into v_legado from public.approval_rules where not ativo and (coalesce(valor_min,0) <= 0 or valor_max <= 2500);
  if v_legado > 0 then
    raise warning 'DD-135: % regra(s) de auto aprovacao/legado inativadas (a faixa que passa sozinha e ate R$ 2.500).', v_legado;
  end if;

  select count(*) into v_sem_destino
    from public.approval_rules
   where ativo
     and public.alcada_papel_do_destino(valor_min, valor_max) is not null
     and not escalacao_automatica;
  if v_sem_destino > 0 then
    raise warning 'DD-135 parcial: % faixa(s) sem usuario no papel de destino; elas apenas lembram ate o papel ser preenchido.', v_sem_destino;
  end if;
end
$aviso$;
