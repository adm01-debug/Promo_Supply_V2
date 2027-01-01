-- Prova DD-135 (ordem E369): faixa de aprovacao por papel. Tudo roda em UMA transacao que
-- termina em ROLLBACK; o roteiro alcada_dd135.sh confere o desfazer num segundo momento.
-- Toda afirmacao e' um IF NOT ... THEN RAISE EXCEPTION: sem assercao nao conta.
\set ON_ERROR_STOP on
begin;

-- 1) Situacao REAL de producao (01/01/2027, leitura): 3 faixas ativas, mesmo aprovador
--    interino (papel admin), escalacao desligada. Pessoas so em admin e buyer.
INSERT INTO auth.users(id) VALUES ('00000000-0000-0000-0000-0000000000a1'),('00000000-0000-0000-0000-0000000000a2');
INSERT INTO public.profiles(id, user_id) VALUES ('00000000-0000-0000-0000-0000000000a1','00000000-0000-0000-0000-0000000000a1'),('00000000-0000-0000-0000-0000000000a2','00000000-0000-0000-0000-0000000000a2');
INSERT INTO public.user_roles(user_id, role) VALUES ('00000000-0000-0000-0000-0000000000a1','admin'),('00000000-0000-0000-0000-0000000000a2','buyer');
INSERT INTO public.approval_rules(nome, ativo, valor_min, valor_max, aprovadores, tempo_limite_horas, escalacao_automatica, escalacao_para)
VALUES
 ('Compra de zero a 999.999.999 (legado que aprova sozinho)', false, 0, 999999999, jsonb_build_array(jsonb_build_object('user_id','00000000-0000-0000-0000-0000000000a1')), 24, false, null),
 ('Faixa 2.500,01 a 10.000: Coordenador de Compras', true, 2500.01, 10000, jsonb_build_array(jsonb_build_object('user_id','00000000-0000-0000-0000-0000000000a1')), 4, false, null),
 ('Faixa 10.000,01 a 50.000: Coordenador e Diretor', true, 10000.01, 50000, jsonb_build_array(jsonb_build_object('user_id','00000000-0000-0000-0000-0000000000a1')), 12, false, null),
 ('Faixa acima de 50.000: Diretora Financeira', true, 50000.01, 999999999, jsonb_build_array(jsonb_build_object('user_id','00000000-0000-0000-0000-0000000000a1')), 24, false, null);

-- As duas migrations da PR na ordem do arquivo: a primeira cria as funcoes com o tipo
-- public.app_role; a segunda so troca o corpo e precisa aplicar por cima sem erro.
-- A 20270115110000 traz begin/commit proprios: num ensaio que depois volta atras ela
-- confirmaria o que rolou antes dela; o roteiro passa :MIG_ANTES como uma copia sem
-- essas duas linhas (em producao o aplicador embrulha cada arquivo).
\i :MIG_ANTES
\i :MIG
\i alcada_dd135.dados.sql
\i :CASOS
\i :FINAL

rollback;
