-- security(rls): tabelas de arquivo de auditoria/telemetria passam a filtrar empresa (achado RLS-06, etapa 066).
--
-- Causa: audit_logs_2026xx / *_legacy_20260712 / telemetry_logs* tem coluna tenant_id, mas a unica policy
-- de leitura e "has_role(auth.uid(),'admin')" (admin_read_partition / "Admins can view telemetry logs"),
-- sem nenhum filtro de empresa, e nenhuma policy RESTRICTIVE. Esses objetos NAO sao particoes de
-- audit_logs/telemetry_logs (tipo = table e numero de colunas diferente), entao nao herdam a policy
-- tenant_isolation_audit_logs: qualquer admin de qualquer empresa lia o arquivo das outras.
--
-- Correcao: mesma policy RESTRICTIVE do padrao de 20261112170347, aplicada so nas tabelas de arquivo e
-- mantendo admin_read_partition. O predicado aceita as duas convencoes que a coluna tenant_id ja teve
-- neste banco (tenants.id e organizations.id), porque o dado arquivado e anterior a consolidacao do
-- modelo de tenant; em nenhuma das duas ele libera linha de outra empresa.
--
-- Fora do escopo: service_role ignora RLS (o job de arquivamento continua escrevendo igual);
-- login_attempts, security_logs, geo_access_logs e rate_limit_logs nao tem tenant_id.
--
-- Reversao: supabase/rollbacks/20261128180000_revert_rls_logs_arquivo_tenant.sql (nao aplicada automaticamente).

-- ----------------------------------------------------------------------------
-- EDITADA EM 02/12/2026 (migration ja aplicada em producao) -- motivo:
--
-- Este arquivo abortava o replay do historico. O check "Supabase Preview" ficou
-- vermelho na main com
--   ERROR: tabelas esperadas nao existem: audit_logs_202605, ..., telemetry_logs_legacy_20260712
-- porque o `RAISE EXCEPTION` abaixo exigia 13 tabelas por NOME FIXO, e:
--
--   1. as particoes mensais nascem com nome DERIVADO DA DATA --
--      20260712222955 faz `format('telemetry_logs_%s', to_char(start_date,'YYYYMM'))`,
--      entao um replay em dezembro/2026 cria `telemetry_logs_202612`, nunca `..._202605`;
--   2. a migration POSTERIOR 20261128231000_remove_tabelas_orfas_de_particionamento.sql
--      APAGA exatamente essas tabelas (eram orfas, 0 a 560 linhas).
--
-- Ou seja: a lista fixa so era satisfeita no dia em que esta migration rodou. Em
-- producao ela rodou com as tabelas presentes e cumpriu o objetivo; medido em
-- 02/12/2026, das 13 so `telemetry_logs` ainda existe, e a policy RESTRICTIVE
-- `tenant_isolation_telemetry_logs` esta la com o predicado exato daqui
-- (`tenant_in_my_group(tenant_id) OR tenant_id = get_user_grupo_id()`). As outras
-- 12 nao existem mais, logo nao ha nada para proteger nelas.
--
-- Editar um arquivo ja aplicado foi a unica saida: a falha acontece NESTA
-- migration, antes de qualquer migration posterior rodar, entao nenhum arquivo
-- novo alcanca o problema. Sem isso o repositorio nao reconstroi o banco do zero
-- -- sem preview branch e sem restauracao a partir das migrations.
--
-- O que mudou, e so isto: tabela inexistente passa a ser PULADA (com NOTICE) em
-- vez de abortar. Toda tabela que EXISTIR continua recebendo a mesma policy
-- RESTRICTIVE, com o mesmo nome e o mesmo predicado, e a prova no fim continua
-- obrigatoria para cada tabela existente. O resultado de seguranca e identico.
-- ----------------------------------------------------------------------------

-- `telemetry_logs` e tabela PERMANENTE (criada pelas migrations de 07/2026 e viva em
-- producao), nao tabela de arquivo com nome de mes. Por isso ela fica LITERAL aqui: o
-- guard src/tests/security/rls-tenant-isolation-restrictive.test.ts le o TEXTO das
-- migrations para provar que a policy e RESTRICTIVE, e texto gerado por format() ele nao ve.
DROP POLICY IF EXISTS tenant_isolation_telemetry_logs ON public.telemetry_logs;
CREATE POLICY tenant_isolation_telemetry_logs ON public.telemetry_logs AS RESTRICTIVE FOR ALL TO authenticated
  USING (public.tenant_in_my_group(tenant_id) OR tenant_id = public.get_user_grupo_id())
  WITH CHECK (public.tenant_in_my_group(tenant_id) OR tenant_id = public.get_user_grupo_id());

-- As 12 abaixo sao tabelas de ARQUIVO com nome derivado de mes. Elas nascem com nome
-- dependente da data (20260712222955) e a migration posterior 20261128231000 as APAGA,
-- entao exigi-las por nome fixo era o que travava o replay. Aqui, inexistente e pulada.
DO $aplica$
DECLARE
  v_tabela   text;
  v_puladas  text[] := ARRAY[]::text[];
  v_aplicadas int := 0;
  v_predicado CONSTANT text :=
    '(public.tenant_in_my_group(tenant_id) OR tenant_id = public.get_user_grupo_id())';
BEGIN
  FOREACH v_tabela IN ARRAY ARRAY[
    'audit_logs_202605', 'audit_logs_202606', 'audit_logs_202607', 'audit_logs_202608',
    'audit_logs_202609', 'audit_logs_legacy_20260712',
    'telemetry_logs_202605', 'telemetry_logs_202606', 'telemetry_logs_202607',
    'telemetry_logs_202608', 'telemetry_logs_202609', 'telemetry_logs_legacy_20260712'
  ] LOOP
    IF to_regclass('public.' || quote_ident(v_tabela)) IS NULL THEN
      -- Tabela de arquivo que nao existe neste banco: nada a proteger.
      v_puladas := v_puladas || v_tabela;
      CONTINUE;
    END IF;

    EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I;',
                   'tenant_isolation_' || v_tabela, v_tabela);
    EXECUTE format(
      'CREATE POLICY %I ON public.%I AS RESTRICTIVE FOR ALL TO authenticated USING %s WITH CHECK %s;',
      'tenant_isolation_' || v_tabela, v_tabela, v_predicado, v_predicado);
    v_aplicadas := v_aplicadas + 1;
  END LOOP;

  IF array_length(v_puladas, 1) > 0 THEN
    RAISE NOTICE 'RLS de arquivo: % tabela(s) aplicada(s); pulada(s) por nao existir neste banco: %',
      v_aplicadas, array_to_string(v_puladas, ', ');
  ELSE
    RAISE NOTICE 'RLS de arquivo: % tabela(s) aplicada(s); nenhuma pulada.', v_aplicadas;
  END IF;
END $aplica$;

-- Prova: TODA tabela de arquivo que existe neste banco tem a policy RESTRICTIVE
-- amarrada a empresa. Tabela que nao existe nao e cobrada (ver nota de 02/12/2026).
DO $prova$
DECLARE
  v_tabela text;
  v_existentes int := 0;
  v_provadas int := 0;
BEGIN
  FOREACH v_tabela IN ARRAY ARRAY[
    'audit_logs_202605', 'audit_logs_202606', 'audit_logs_202607', 'audit_logs_202608',
    'audit_logs_202609', 'audit_logs_legacy_20260712',
    'telemetry_logs_202605', 'telemetry_logs_202606', 'telemetry_logs_202607',
    'telemetry_logs_202608', 'telemetry_logs_202609', 'telemetry_logs_legacy_20260712'
  ] LOOP
    IF to_regclass('public.' || quote_ident(v_tabela)) IS NULL THEN
      CONTINUE;
    END IF;
    v_existentes := v_existentes + 1;

    IF NOT EXISTS (
      SELECT 1 FROM pg_policies p
      WHERE p.schemaname = 'public'
        AND p.tablename = v_tabela
        AND p.policyname = 'tenant_isolation_' || v_tabela
        AND p.permissive = 'RESTRICTIVE'
        AND p.qual LIKE '%tenant_in_my_group%'
        AND p.with_check LIKE '%tenant_in_my_group%'
    ) THEN
      RAISE EXCEPTION 'tabela % existe e continua sem policy RESTRICTIVE de empresa', v_tabela;
    END IF;
    v_provadas := v_provadas + 1;
  END LOOP;

  IF v_provadas <> v_existentes THEN
    RAISE EXCEPTION 'prova inconsistente: % existentes, % provadas', v_existentes, v_provadas;
  END IF;
  RAISE NOTICE 'RLS de arquivo: prova OK em % tabela(s) existente(s).', v_existentes;
END $prova$;
