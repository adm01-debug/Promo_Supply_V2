-- Prova do isolamento do portal do fornecedor. Cada bloco roda com o MESMO papel que roda em
-- producao: GoTrue = supabase_auth_admin (search_path=auth), edge = service_role, tela =
-- authenticator + SET ROLE com o `sub` do JWT.
\set ON_ERROR_STOP on

-- ============================ 1. Usuario interno (GoTrue) ============================
SET SESSION AUTHORIZATION supabase_auth_admin;
SET search_path = auth;
-- painel / admin.createUser: nasce sem papel e o GoTrue grava o papel logo depois.
INSERT INTO auth.users (id, aud, email) VALUES ('00000000-0000-0000-0000-000000000001', 'authenticated', 'ana@interno.com');
UPDATE auth.users SET role = 'authenticated' WHERE id = '00000000-0000-0000-0000-000000000001';
-- convite SCIM: createUser com full_name.
INSERT INTO auth.users (id, aud, email, raw_user_meta_data)
  VALUES ('00000000-0000-0000-0000-000000000002', 'authenticated', 'bia@interno.com', '{"full_name":"Bia SCIM"}');
UPDATE auth.users SET role = 'authenticated' WHERE id = '00000000-0000-0000-0000-000000000002';
-- papel ja no INSERT.
INSERT INTO auth.users (id, aud, email, role) VALUES ('00000000-0000-0000-0000-000000000003', 'authenticated', 'caio@interno.com', 'authenticated');
-- login e gravacao do registro inteiro (role e email no SET).
UPDATE auth.users SET last_sign_in_at = now(), updated_at = now() WHERE id = '00000000-0000-0000-0000-000000000001';
UPDATE auth.users SET role = role, email = email, encrypted_password = 'x', last_sign_in_at = now()
 WHERE id = '00000000-0000-0000-0000-000000000001';
RESET SESSION AUTHORIZATION;
RESET search_path;

DO $$
BEGIN
  IF (SELECT count(*) FROM auth.users WHERE role = 'authenticated') <> 3 THEN
    RAISE EXCEPTION 'usuario interno deixou de ser authenticated';
  END IF;
  IF (SELECT count(*) FROM public.profiles WHERE tenant_id = '00000000-0000-0000-0000-0000000000b1'
        AND current_organization_id = '00000000-0000-0000-0000-0000000000a1') <> 3 THEN
    RAISE EXCEPTION 'usuario interno nasceu sem profile/empresa/organizacao';
  END IF;
  IF (SELECT full_name FROM public.profiles WHERE email = 'bia@interno.com') <> 'Bia SCIM' THEN
    RAISE EXCEPTION 'full_name do SCIM perdido';
  END IF;
  IF (SELECT count(*) FROM public.user_roles WHERE role = 'viewer') <> 3 THEN
    RAISE EXCEPTION 'usuario interno nasceu sem viewer';
  END IF;
  IF (SELECT count(*) FROM public.audit_logs) <> 3 THEN
    RAISE EXCEPTION 'auditoria de papel do cadastro sumiu';
  END IF;
  RAISE NOTICE 'ok 1 - cadastro, SCIM, painel e login de usuario interno iguais a antes';
END $$;

-- ana vira compradora; duda e' de outra organizacao.
INSERT INTO public.user_roles (user_id, role) VALUES ('00000000-0000-0000-0000-000000000001', 'buyer');
INSERT INTO auth.users (id, aud, email, role) VALUES ('00000000-0000-0000-0000-000000000004', 'authenticated', 'duda@outro.com', 'authenticated');
INSERT INTO public.organizations (id, name, slug) VALUES ('00000000-0000-0000-0000-0000000000a2', 'Outro', 'outro');
UPDATE public.profiles SET current_organization_id = '00000000-0000-0000-0000-0000000000a2'
 WHERE user_id = '00000000-0000-0000-0000-000000000004';
INSERT INTO public.user_roles (user_id, role) VALUES ('00000000-0000-0000-0000-000000000004', 'buyer');
DELETE FROM public.organizations WHERE false;

-- ============================ 2. Convite (edge = service_role) =======================
SET SESSION AUTHORIZATION authenticator;
SET ROLE service_role;
INSERT INTO public.fornecedor_usuarios (tenant_id, fornecedor_id, email, convite_hash, convite_expira_em) VALUES
  ('00000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-0000000000f1', ' Forn@Ext.com ', 'h1', now() + interval '7 days'),
  ('00000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-0000000000f2', 'forn@ext.com', 'h2', now() + interval '7 days'),
  ('00000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-0000000000f1', 'vencido@x.com', 'h3', now() - interval '1 minute'),
  ('00000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-0000000000f1', 'semtoken@x.com', NULL, NULL),
  ('00000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-0000000000f4', 'forn@ext.com', 'h7', now() - interval '1 minute');
INSERT INTO public.fornecedor_usuarios (tenant_id, fornecedor_id, email, convite_hash, convite_expira_em) VALUES
  ('00000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-0000000000f2', 'convidado2@x.com', 'h6', now() + interval '7 days');
INSERT INTO public.fornecedor_usuarios (tenant_id, fornecedor_id, email, ativo, convite_hash, convite_expira_em) VALUES
  ('00000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-0000000000f1', 'revogado@x.com', false, 'h4', now() + interval '7 days');

DO $$
DECLARE
  v_sql text;
BEGIN
  FOREACH v_sql IN ARRAY ARRAY[
    $q$INSERT INTO public.fornecedor_usuarios (tenant_id, fornecedor_id, email) VALUES
       ('00000000-0000-0000-0000-0000000000b1','00000000-0000-0000-0000-0000000000f1','ANA@interno.com')$q$,
    $q$INSERT INTO public.fornecedor_usuarios (tenant_id, fornecedor_id, email, user_id) VALUES
       ('00000000-0000-0000-0000-0000000000b1','00000000-0000-0000-0000-0000000000f1','outro@x.com','00000000-0000-0000-0000-000000000001')$q$,
    $q$INSERT INTO public.fornecedor_usuarios (tenant_id, fornecedor_id, email, ativo, user_id) VALUES
       ('00000000-0000-0000-0000-0000000000b1','00000000-0000-0000-0000-0000000000f1','outro@x.com', false, '00000000-0000-0000-0000-000000000001')$q$,
    $q$UPDATE public.fornecedor_usuarios SET email = 'ana@interno.com' WHERE convite_hash = 'h1'$q$,
    $q$UPDATE public.fornecedor_usuarios SET user_id = '00000000-0000-0000-0000-000000000001' WHERE convite_hash = 'h1'$q$
  ] LOOP
    BEGIN
      EXECUTE v_sql;
      RAISE EXCEPTION 'conta interna ligada a fornecedor: %', v_sql;
    EXCEPTION WHEN insufficient_privilege THEN
      IF SQLERRM NOT LIKE 'portal:%' THEN
        RAISE EXCEPTION 'recusa por motivo errado: %', SQLERRM;
      END IF;
    END;
  END LOOP;
  RAISE NOTICE 'ok 2 - conta interna nao vira fornecedor (e-mail, id, insert e update)';
END $$;
RESET ROLE;
RESET SESSION AUTHORIZATION;

-- ============================ 3. A conta do fornecedor nasce (GoTrue) =================
SET SESSION AUTHORIZATION supabase_auth_admin;
SET search_path = auth;
INSERT INTO auth.users (id, aud, email) VALUES ('00000000-0000-0000-0000-00000000000e', 'authenticated', 'forn@ext.com');
-- pior caso: o GoTrue grava o papel PADRAO depois de criar.
UPDATE auth.users SET role = 'authenticated' WHERE id = '00000000-0000-0000-0000-00000000000e';
UPDATE auth.users SET last_sign_in_at = now() WHERE id = '00000000-0000-0000-0000-00000000000e';
UPDATE auth.users SET role = 'authenticated', email = email WHERE id = '00000000-0000-0000-0000-00000000000e';
-- convites que NAO valem: vencido, sem token e revogado nascem usuario interno.
INSERT INTO auth.users (id, aud, email) VALUES
  ('00000000-0000-0000-0000-000000000011', 'authenticated', 'vencido@x.com'),
  ('00000000-0000-0000-0000-000000000012', 'authenticated', 'semtoken@x.com'),
  ('00000000-0000-0000-0000-000000000013', 'authenticated', 'revogado@x.com');
UPDATE auth.users SET role = 'authenticated' WHERE email IN ('vencido@x.com', 'semtoken@x.com', 'revogado@x.com');
-- usuario interno que JA existe troca o e-mail para um endereco com convite pendente.
UPDATE auth.users SET role = 'authenticated', email = 'convidado2@x.com' WHERE id = '00000000-0000-0000-0000-000000000002';
RESET SESSION AUTHORIZATION;
RESET search_path;

DO $$
DECLARE
  v_forn uuid := '00000000-0000-0000-0000-00000000000e';
BEGIN
  IF (SELECT role FROM auth.users WHERE id = v_forn) <> 'supplier' THEN
    RAISE EXCEPTION 'conta convidada nao ficou supplier';
  END IF;
  IF EXISTS (SELECT 1 FROM public.profiles WHERE user_id = v_forn)
     OR EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = v_forn) THEN
    RAISE EXCEPTION 'conta de fornecedor ganhou profile ou papel interno';
  END IF;
  IF (SELECT count(*) FROM public.fornecedor_usuarios WHERE user_id = v_forn AND convite_hash IS NOT NULL) <> 2 THEN
    RAISE EXCEPTION 'os dois convites pendentes do e-mail deveriam ficar ligados e aceitaveis';
  END IF;
  IF (SELECT count(*) FROM auth.users u
        JOIN public.profiles p ON p.user_id = u.id
        JOIN public.user_roles r ON r.user_id = u.id AND r.role = 'viewer'
       WHERE u.email IN ('vencido@x.com', 'semtoken@x.com', 'revogado@x.com') AND u.role = 'authenticated') <> 3 THEN
    RAISE EXCEPTION 'convite vencido, sem token ou revogado trancou um usuario interno';
  END IF;
  IF (SELECT role FROM auth.users WHERE id = '00000000-0000-0000-0000-000000000002') <> 'authenticated' THEN
    RAISE EXCEPTION 'troca de e-mail trancou um usuario interno';
  END IF;
  RAISE NOTICE 'ok 3 - so convite pendente e ativo faz a conta nascer supplier, sem profile nem viewer';
END $$;

-- ============ 3b. handle_new_user: o ramo do fornecedor nao tranca ninguem ============
-- O segundo teste que o ramo 'supplier' de handle_new_user precisa passar: tudo que
-- NAO e conta de portal tem de sair da funcao com profile, empresa, organizacao e viewer,
-- mesmo quando o e-mail colide com um convite, quando o usuario e do SCIM e quando
-- o INSERT nao traz role nenhuma (o GoTrue grava depois).
-- O convite quem cria em producao e' a edge (service_role): supabase_auth_admin nao tem
-- INSERT em `fornecedor_usuarios`, nem deve ter -- o GoTrue so' precisa disso para nao
-- trancar ninguem a partir de `auth.users`. Preparar o convite com o papel errado
-- reprovava a prova antes de ela chegar no `INSERT INTO auth.users`, que e' o que importa.
SET SESSION AUTHORIZATION authenticator;
SET ROLE service_role;
-- convite ATIVO e pendente para o mesmo e-mail de um usuario INTERNO do SCIM
INSERT INTO public.fornecedor_usuarios (tenant_id, fornecedor_id, email, convite_hash, convite_expira_em)
  VALUES ('00000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-0000000000f1',
          'bia@interno.com', 'hash-interno', now() + interval '1 day');
RESET ROLE;
RESET SESSION AUTHORIZATION;

SET SESSION AUTHORIZATION supabase_auth_admin;
SET search_path = auth;
UPDATE auth.users SET raw_user_meta_data = '{"full_name":"Bia Colide"}' WHERE id = '00000000-0000-0000-0000-000000000002';
RESET SESSION AUTHORIZATION;
RESET search_path;

DO $$
DECLARE
  v_interno uuid := '00000000-0000-0000-0000-000000000002';
BEGIN
  -- 1) interno com convite no mesmo e-mail continua interno, com tudo que tinha
  IF (SELECT role FROM auth.users WHERE id = v_interno) <> 'authenticated' THEN
    RAISE EXCEPTION 'handle_new_user: interno do SCIM com convite no e-mail virou supplier';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.profiles WHERE user_id = v_interno) THEN
    RAISE EXCEPTION 'handle_new_user: interno do SCIM ficou sem profile';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = v_interno AND role = 'viewer') THEN
    RAISE EXCEPTION 'handle_new_user: interno do SCIM ficou sem viewer';
  END IF;
  -- 2) o convite do interno NAO foi ligado a ele (so conta supplier liga convite)
  IF EXISTS (SELECT 1 FROM public.fornecedor_usuarios WHERE email = 'bia@interno.com' AND user_id IS NOT NULL) THEN
    RAISE EXCEPTION 'handle_new_user: convite de fornecedor ligou a conta de um usuario interno';
  END IF;
  -- 3) quem nasceu sem role no INSERT e nao e' conta de portal nao ficou sem profile.
  --    A conta `forn@ext.com` do bloco 3 nasce `supplier` de proposito (convite pendente):
  --    ela nao ganha profile, entao a regra olha o papel, nao o endereco.
  IF (SELECT count(*) FROM auth.users u
       WHERE u.aud = 'authenticated' AND u.role <> 'supplier'
         AND NOT EXISTS (SELECT 1 FROM public.profiles p WHERE p.user_id = u.id)
         AND u.email NOT LIKE '%@x.com') > 0 THEN
    RAISE EXCEPTION 'handle_new_user: conta interna nasceu sem profile';
  END IF;
  RAISE NOTICE 'ok 3b - handle_new_user: o ramo do fornecedor nao tranca usuario interno';
END $$;

-- O convite do bloco 3b e' so' para provar que ele nao tranca o interno daquele e-mail: sai
-- daqui para o bloco 7 continuar contando exatamente os 8 vinculos que ele mesmo cria.
SET ROLE service_role;
DELETE FROM public.fornecedor_usuarios
 WHERE tenant_id = '00000000-0000-0000-0000-0000000000b1'
   AND email = 'bia@interno.com' AND convite_hash = 'hash-interno';
RESET ROLE;

-- ============================ 4. Conta supplier que ja existe ========================
SET SESSION AUTHORIZATION authenticator;
SET ROLE service_role;
INSERT INTO public.fornecedor_usuarios (tenant_id, fornecedor_id, email, convite_hash, convite_expira_em) VALUES
  ('00000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-0000000000f3', 'forn@ext.com', 'h5', now() + interval '7 days');
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.fornecedor_usuarios
                  WHERE fornecedor_id = '00000000-0000-0000-0000-0000000000f3'
                    AND user_id = '00000000-0000-0000-0000-00000000000e'
                    AND convite_hash IS NULL AND convite_expira_em IS NULL) THEN
    RAISE EXCEPTION 'vinculo de conta existente deveria nascer ligado e SEM link de senha';
  END IF;
  -- reconvite (convite vencido, a conta nasceu por outro fornecedor): liga em vez de gerar link.
  UPDATE public.fornecedor_usuarios SET convite_hash = 'h8', convite_expira_em = now() + interval '7 days'
   WHERE fornecedor_id = '00000000-0000-0000-0000-0000000000f4';
  IF NOT EXISTS (SELECT 1 FROM public.fornecedor_usuarios
                  WHERE fornecedor_id = '00000000-0000-0000-0000-0000000000f4'
                    AND user_id = '00000000-0000-0000-0000-00000000000e' AND convite_hash IS NULL) THEN
    RAISE EXCEPTION 'reconvite de conta existente deveria ligar a conta e nao deixar link de senha';
  END IF;
  -- reativar o vinculo de um e-mail que virou usuario interno: recusado.
  BEGIN
    UPDATE public.fornecedor_usuarios SET ativo = true WHERE email = 'revogado@x.com';
    RAISE EXCEPTION 'reativacao ligou fornecedor a conta interna';
  EXCEPTION WHEN insufficient_privilege THEN
    IF SQLERRM NOT LIKE 'portal:%' THEN
      RAISE EXCEPTION 'recusa por motivo errado: %', SQLERRM;
    END IF;
  END;
  -- revogar sempre pode.
  UPDATE public.fornecedor_usuarios SET ativo = false WHERE user_id = '00000000-0000-0000-0000-00000000000e';
  RAISE NOTICE 'ok 4 - conta existente: ligada na hora, sem link de senha, e revogavel';
END $$;
RESET ROLE;
RESET SESSION AUTHORIZATION;

SET SESSION AUTHORIZATION supabase_auth_admin;
SET search_path = auth;
UPDATE auth.users SET role = 'authenticated' WHERE id = '00000000-0000-0000-0000-00000000000e';
RESET SESSION AUTHORIZATION;
RESET search_path;
DO $$
BEGIN
  IF (SELECT role FROM auth.users WHERE id = '00000000-0000-0000-0000-00000000000e') <> 'supplier' THEN
    RAISE EXCEPTION 'conta revogada voltou a authenticated';
  END IF;
  RAISE NOTICE 'ok 5 - conta revogada continua supplier';
END $$;

-- ============================ 5. O que o supplier alcanca =============================
SET SESSION AUTHORIZATION authenticator;
SET ROLE supplier;
SET request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000e","role":"supplier"}';
DO $$
DECLARE
  v_sql text;
BEGIN
  FOREACH v_sql IN ARRAY ARRAY[
    'SELECT 1 FROM public.fornecedores', 'SELECT 1 FROM public.profiles',
    'SELECT 1 FROM public.user_roles', 'SELECT 1 FROM public.tenants',
    'SELECT 1 FROM public.fornecedor_usuarios', 'SELECT id FROM public.fornecedor_usuarios',
    'SELECT 1 FROM public.security_definer_baseline', 'SELECT 1 FROM storage.objects',
    'INSERT INTO storage.objects (id) VALUES (gen_random_uuid())', 'SELECT 1 FROM auth.users',
    'UPDATE public.profiles SET full_name = ''x'''
  ] LOOP
    BEGIN
      EXECUTE v_sql;
      RAISE EXCEPTION 'supplier conseguiu: %', v_sql;
    EXCEPTION WHEN insufficient_privilege THEN NULL;
    END;
  END LOOP;
  IF public.has_role('00000000-0000-0000-0000-00000000000e', 'admin')
     OR public.tenant_in_my_group('00000000-0000-0000-0000-0000000000b1')
     OR public.current_tenant_id() IS NOT NULL OR public.get_my_organization() IS NOT NULL THEN
    RAISE EXCEPTION 'supplier enxerga empresa ou papel';
  END IF;
  PERFORM public.check_login_access(NULL);
  PERFORM public.get_email_lockout_status('forn@ext.com');
  PERFORM public.log_login_attempt('forn@ext.com', '', '', true);
  RAISE NOTICE 'ok 6 - supplier: nenhuma tabela nem storage; so as funcoes de login e as 5 de PUBLIC';
END $$;
RESET request.jwt.claims;
RESET ROLE;

-- ============================ 6. RLS do vinculo na tela ===============================
SET ROLE authenticated;
SET request.jwt.claims = '{"sub":"00000000-0000-0000-0000-000000000001","role":"authenticated"}';
DO $$
DECLARE
  v_sql text;
BEGIN
  IF (SELECT count(id) FROM public.fornecedor_usuarios) <> 8 THEN
    RAISE EXCEPTION 'compradora do grupo deveria ver os 8 vinculos, viu %', (SELECT count(id) FROM public.fornecedor_usuarios);
  END IF;
  IF NOT public.tenant_in_my_group('00000000-0000-0000-0000-0000000000b1') THEN
    RAISE EXCEPTION 'usuario interno perdeu a empresa';
  END IF;
  FOREACH v_sql IN ARRAY ARRAY[
    'SELECT convite_hash FROM public.fornecedor_usuarios',
    'UPDATE public.fornecedor_usuarios SET ativo = true',
    'DELETE FROM public.fornecedor_usuarios'
  ] LOOP
    BEGIN
      EXECUTE v_sql;
      RAISE EXCEPTION 'authenticated conseguiu: %', v_sql;
    EXCEPTION WHEN insufficient_privilege THEN NULL;
    END;
  END LOOP;
END $$;
SET request.jwt.claims = '{"sub":"00000000-0000-0000-0000-000000000002","role":"authenticated"}';
DO $$
BEGIN
  IF (SELECT count(id) FROM public.fornecedor_usuarios) <> 0 THEN
    RAISE EXCEPTION 'viewer leu vinculos';
  END IF;
END $$;
SET request.jwt.claims = '{"sub":"00000000-0000-0000-0000-000000000004","role":"authenticated"}';
DO $$
BEGIN
  IF (SELECT count(id) FROM public.fornecedor_usuarios) <> 0 THEN
    RAISE EXCEPTION 'comprador de outra organizacao leu vinculos';
  END IF;
  RAISE NOTICE 'ok 7 - vinculo: so compras do proprio grupo le, sem o hash, ninguem escreve';
END $$;
RESET request.jwt.claims;
RESET ROLE;
SET ROLE anon;
DO $$
BEGIN
  BEGIN
    PERFORM id FROM public.fornecedor_usuarios;
    RAISE EXCEPTION 'anon leu vinculos';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
END $$;
RESET ROLE;
RESET SESSION AUTHORIZATION;

-- ============================ 7. Exclusao e baseline ==================================
SET SESSION AUTHORIZATION supabase_auth_admin;
SET search_path = auth;
DELETE FROM auth.users WHERE id IN ('00000000-0000-0000-0000-00000000000e', '00000000-0000-0000-0000-000000000003');
RESET SESSION AUTHORIZATION;
RESET search_path;
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM public.fornecedor_usuarios WHERE email = 'forn@ext.com')
     OR EXISTS (SELECT 1 FROM public.profiles WHERE user_id = '00000000-0000-0000-0000-000000000003') THEN
    RAISE EXCEPTION 'exclusao de conta deixou sobra';
  END IF;
  IF (SELECT count(*) FROM public.security_definer_baseline
       WHERE function_signature IN ('public.guard_fornecedor_usuario_conta()', 'public.forcar_papel_fornecedor()')) <> 2 THEN
    RAISE EXCEPTION 'funcoes novas fora do security_definer_baseline';
  END IF;
  RAISE NOTICE 'ok 8 - exclusao de conta limpa o vinculo; baseline gravado';
END $$;
