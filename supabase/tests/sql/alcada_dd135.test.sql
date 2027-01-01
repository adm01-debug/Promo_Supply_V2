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

-- L) O que a migration deixou no banco (visto DENTRO da transacao, antes do ROLLBACK; a
--    conferencia do desfazer e' feita pelo roteiro, que confere a tabela de copia e o que
--    pessoas mudaram depois).
DO $$
BEGIN
  IF (SELECT count(*) FROM public.alcada_dd135_regras_copia WHERE ativo_depois IS NULL) <> 0 THEN
    RAISE EXCEPTION 'copia sem estado depois';
  END IF;
  IF (SELECT count(*) FROM public.alcada_dd135_regras_copia c JOIN public.approval_rules r ON r.id = c.id
       WHERE (r.ativo IS DISTINCT FROM c.ativo_antes OR r.escalacao_automatica IS DISTINCT FROM c.escalacao_automatica_antes OR r.escalacao_para IS DISTINCT FROM c.escalacao_para_antes)
         AND (r.ativo IS DISTINCT FROM c.ativo_depois OR r.escalacao_automatica IS DISTINCT FROM c.escalacao_automatica_depois OR r.escalacao_para IS DISTINCT FROM c.escalacao_para_depois)) <> 0 THEN
    RAISE EXCEPTION 'copia nao bate com o antes/depois das regras';
  END IF;
  IF (SELECT count(*) FROM public.alcada_dd135_regras_copia WHERE ativo_antes IS DISTINCT FROM ativo_depois OR escalacao_automatica_antes IS DISTINCT FROM escalacao_automatica_depois OR escalacao_para_antes IS DISTINCT FROM escalacao_para_depois) < 2 THEN
    RAISE EXCEPTION 'a migration deveria ter mudado as duas faixas intermediarias (legado ja inativo, acima de 50 mil sem subida)';
  END IF;
  IF (SELECT count(*) FROM public.approval_rules WHERE ativo AND escalacao_automatica AND escalacao_para IS NOT NULL) <> 0 THEN
    RAISE EXCEPTION 'sem diretor/finance cadastrados nenhuma faixa devia ter destino gravado';
  END IF;
END $$;
SELECT 'L copia antes/depois bate com as regras; legado inativo e acima de 50 mil sem mudanca' AS resultado;

-- M) O que pessoas mudam DEPOIS da migration. Fica confirmado (transacao propria, antes do
--    ROLLBACK do ensaio) porque o desfazer e' rodado pelo roteiro em outra sessao.
commit;
update public.approval_rules set escalacao_para='00000000-0000-0000-0000-0000000000d1' where nome like 'Faixa 2.500,01%';
insert into public.approval_rules(nome, ativo, valor_min, valor_max, aprovadores, tempo_limite_horas, escalacao_automatica, escalacao_para)
values ('Regra da tela desativada', false, 100, 2000, '[]'::jsonb, 24, false, null);
update public.approval_rules set escalacao_para='00000000-0000-0000-0000-0000000000a1' where nome like 'Faixa 10.000,01%';
