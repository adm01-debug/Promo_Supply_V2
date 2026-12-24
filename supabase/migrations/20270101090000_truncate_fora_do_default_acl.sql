-- Tira TRUNCATE do DEFAULT ACL do schema public, para que tabela nova nao
-- nasca mais podendo ser esvaziada por qualquer usuario logado.
--
-- CAUSA RAIZ (medida em producao em 24/12/2026):
--   A migration 20261231093000 (e a #1378) revogou TRUNCATE de 133 objetos de
--   public. Dois dias depois ja havia DOIS objetos de volta na mesma condicao:
--     public.fornecedor_homologacao
--     public.fornecedor_homologacao_checklist
--   Ambos criados pela 20261231160000 (RB-020), que concede apenas
--     grant select, insert, update, delete ... to authenticated
--   ou seja, NAO concede TRUNCATE. O TRUNCATE veio sozinho, do DEFAULT ACL:
--     select defaclrole::regrole, defaclnamespace::regnamespace, defaclacl
--       from pg_default_acl;
--   devolve, para o schema public e objeto do tipo 'r' (tabela):
--     postgres        -> {postgres=arwdDxtm/postgres, authenticated=arwdDxtm/postgres, service_role=arwdDxtm/postgres}
--     supabase_admin  -> {postgres=arwdDxtm/..., anon=arwdDxtm/..., authenticated=arwdDxtm/..., service_role=arwdDxtm/...}
--   No codigo de ACL do Postgres, 'D' e TRUNCATE (a=INSERT, r=SELECT, w=UPDATE,
--   d=DELETE, D=TRUNCATE, x=REFERENCES, t=TRIGGER, m=MAINTAIN).
--
--   Todas as tabelas de public tem dono 'postgres' (conferido em pg_class para
--   cotacoes, pedidos e as duas de homologacao), e o DEFAULT ACL que vale e o do
--   papel que CRIA o objeto. Logo, enquanto a entrada do papel postgres mantiver
--   'D', toda migration futura volta a abrir TRUNCATE, por mais cuidadoso que o
--   autor seja no GRANT. Revogar objeto a objeto e um retrato; isto aqui e a trava.
--
-- POR QUE IMPORTA: TRUNCATE NAO passa por RLS no Postgres. Uma policy perfeita
-- nao impede um usuario logado de esvaziar a tabela inteira.
--
-- NAO QUEBRA NADA: nenhum TRUNCATE em SQL existe no codigo da aplicacao.
--   git grep -niE "truncate" -- src supabase/functions
--   so devolve a classe CSS 'truncate' do Tailwind, o rotulo [TRUNCATED] do
--   logger, a funcao JS truncate() e um comentario sobre parseInt.
--
-- ESCOPO E LIMITE DE AUTORIDADE: o runner de migration conecta como 'postgres',
-- que NAO e membro de supabase_admin (pg_has_role = false). Por isso este arquivo
-- so altera o DEFAULT ACL do proprio postgres. A entrada do supabase_admin fica
-- como esta: tabela criada pelo dashboard do Supabase (dono supabase_admin)
-- continuara nascendo com TRUNCATE para anon e authenticated. Isso e registrado
-- como aviso no fim, nao como falha, para nao derrubar o que esta ao alcance.
-- service_role mantem TRUNCATE de proposito: e papel de servidor, nao de usuario.
--
-- Idempotente: REVOKE do que ja nao existe nao falha.

-- 1) A trava: tabela futura criada pelo postgres em public nao nasce com TRUNCATE.
alter default privileges for role postgres in schema public
  revoke truncate on tables from authenticated;

alter default privileges for role postgres in schema public
  revoke truncate on tables from anon;

-- 2) O retrato: limpa o que ja existe agora, inclusive o que tenha nascido entre
--    a abertura desta PR e o apply. Sem filtro de relkind de proposito: o bloco de
--    prova conta todas as linhas de information_schema.role_table_grants, views
--    incluidas, e loop e prova precisam cobrir EXATAMENTE o mesmo conjunto.
do $$
declare
  r record;
  v_revogados integer := 0;
begin
  for r in
    select distinct table_name, grantee
      from information_schema.role_table_grants
     where table_schema = 'public'
       and privilege_type = 'TRUNCATE'
       and grantee in ('anon', 'authenticated')
  loop
    execute format('revoke truncate on public.%I from %I', r.table_name, r.grantee);
    v_revogados := v_revogados + 1;
  end loop;

  if v_revogados > 0 then
    raise notice 'TRUNCATE revogado de % par(es) objeto/papel.', v_revogados;
  else
    raise notice 'Nenhum objeto de public tinha TRUNCATE para anon/authenticated.';
  end if;
end $$;

-- 3) Prova. Falha o apply se a trava ou a limpeza nao tiverem valido.
do $$
declare
  v_sobrou integer;
  v_default_postgres text;
  v_default_admin text;
begin
  select count(*) into v_sobrou
    from information_schema.role_table_grants
   where table_schema = 'public'
     and privilege_type = 'TRUNCATE'
     and grantee in ('anon', 'authenticated');

  if v_sobrou > 0 then
    raise exception 'PROVA FALHOU: ainda ha % concessao(oes) de TRUNCATE para anon/authenticated em public.', v_sobrou;
  end if;

  select coalesce(defaclacl::text, '') into v_default_postgres
    from pg_default_acl
   where defaclrole = 'postgres'::regrole
     and defaclnamespace = 'public'::regnamespace
     and defaclobjtype = 'r';

  -- 'D' e TRUNCATE. Depois do passo 1, authenticated/anon nao podem mais te-lo
  -- no default do postgres. service_role pode e deve continuar com ele.
  if v_default_postgres ~ 'authenticated=[a-zA-Z]*D' then
    raise exception 'PROVA FALHOU: default ACL do postgres em public ainda da TRUNCATE a authenticated: %', v_default_postgres;
  end if;

  if v_default_postgres ~ 'anon=[a-zA-Z]*D' then
    raise exception 'PROVA FALHOU: default ACL do postgres em public ainda da TRUNCATE a anon: %', v_default_postgres;
  end if;

  raise notice 'PROVA OK: 0 concessao de TRUNCATE para anon/authenticated em public; default ACL do postgres = %', v_default_postgres;

  -- Aviso, nao falha: fora do alcance do papel que aplica migration.
  -- to_regrole() em vez de ::regrole de proposito: o cast levanta excecao quando
  -- o papel nao existe, e uma excecao aqui faria rollback de TUDO que ja deu
  -- certo acima. to_regrole devolve NULL e o bloco simplesmente nao avisa.
  select coalesce(defaclacl::text, '') into v_default_admin
    from pg_default_acl
   where defaclrole = to_regrole('supabase_admin')
     and defaclnamespace = to_regnamespace('public')
     and defaclobjtype = 'r';

  if v_default_admin ~ '(anon|authenticated)=[a-zA-Z]*D' then
    raise warning 'FORA DO ALCANCE: o default ACL de supabase_admin em public ainda da TRUNCATE a anon/authenticated (%). Tabela criada pelo dashboard do Supabase continuara nascendo assim. So o suporte do Supabase, ou alguem com supabase_admin, muda isso.', v_default_admin;
  end if;
end $$;
