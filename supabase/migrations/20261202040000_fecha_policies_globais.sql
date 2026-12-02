-- ============================================================================
-- security(rls): fecha as duas policies de leitura GLOBAL que sobraram em public.
--
-- Achado desta sessao, em 02/12/2026, rodando a mesma regra do teste de isolamento
-- multiempresa (supabase/functions/run-audit/rls_test.ts:51) contra o estado real:
--
--   entity_versions | "Authenticated can view versions"            | SELECT | USING (true)
--   cron_heartbeats | "Authenticated users can read cron heartbeats"| SELECT | USING (true)
--
-- Nenhuma das duas tem coluna de empresa (`tenant_id`/`organization_id`), entao
-- `USING (true)` significa: QUALQUER usuario logado, de QUALQUER empresa, le tudo.
--
-- Por que fechar agora, mesmo sem incidente:
--   - `entity_versions` guarda `data jsonb` -- o retrato de uma entidade de negocio a
--     cada versao. Hoje tem 0 LINHAS e NENHUM codigo a le ou grava (nenhum arquivo em
--     src/ ou supabase/functions/ a menciona; nenhuma view ou funcao do banco depende
--     dela). Fechar com a tabela vazia e de graca; fechar depois de a feature comecar a
--     gravar seria migracao de dado.
--   - `cron_heartbeats` tem 9 linhas de metadado operacional (nome do job, ultima
--     execucao, contadores). Nenhuma tela le: as unicas dependencias no banco sao as
--     funcoes `cron_watchdog` e `upsert_cron_heartbeat`, ambas SECURITY DEFINER e com
--     EXECUTE so para `postgres`/`service_role` -- medido em 02/12/2026 --, portanto
--     nao passam por esta policy e nao quebram.
--
-- Nao e teto nem papel novo: so troca `true` por um predicado.
-- Reversao: supabase/rollbacks/20261202040000_revert_fecha_policies_globais.sql
-- ============================================================================

-- ---------------------------------------------------------------------------
-- 1. cron_heartbeats: metadado de operacao e assunto de quem administra.
-- ---------------------------------------------------------------------------
DROP POLICY IF EXISTS "Authenticated users can read cron heartbeats" ON public.cron_heartbeats;
-- Tambem o nome NOVO: sem isto a segunda execucao morre com 42710 "already exists",
-- porque o nome antigo ja nao existe para o DROP acima encontrar. Foi o que
-- aconteceu no apply de 02/12/2026 (run 46786121320): a primeira passada aplicou,
-- a repeticao falhou. Migration tem de poder rodar duas vezes.
DROP POLICY IF EXISTS "Admins can read cron heartbeats" ON public.cron_heartbeats;
CREATE POLICY "Admins can read cron heartbeats" ON public.cron_heartbeats
  FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::public.app_role));

-- ---------------------------------------------------------------------------
-- 2. entity_versions: sem coluna de empresa, o unico recorte seguro e o autor.
--    Admin continua vendo tudo, que e o uso legitimo de um historico de versao.
--    QUANDO a feature for construida, o certo e adicionar `tenant_id` e trocar
--    este predicado por `tenant_in_my_group(tenant_id)`; ate la, isto fecha a porta.
-- ---------------------------------------------------------------------------
DROP POLICY IF EXISTS "Authenticated can view versions" ON public.entity_versions;
DROP POLICY IF EXISTS "Author or admin can view versions" ON public.entity_versions;
CREATE POLICY "Author or admin can view versions" ON public.entity_versions
  FOR SELECT TO authenticated
  USING (changed_by = auth.uid() OR public.has_role(auth.uid(), 'admin'::public.app_role));

-- `changed_by` nulo gerava linha sem dono, invisivel para todos menos admin e
-- impossivel de atribuir. Com a tabela vazia, exigir o autor agora nao migra nada.
DROP POLICY IF EXISTS "Authenticated can insert versions" ON public.entity_versions;
DROP POLICY IF EXISTS "Author can insert own version" ON public.entity_versions;
CREATE POLICY "Author can insert own version" ON public.entity_versions
  FOR INSERT TO authenticated
  WITH CHECK (changed_by = auth.uid());

-- ---------------------------------------------------------------------------
-- 3. Prova: nenhuma das duas tabelas tem mais policy com USING (true).
-- ---------------------------------------------------------------------------
DO $prova$
DECLARE
  v_global int;
  v_faltando text;
BEGIN
  SELECT count(*) INTO v_global
  FROM pg_policies p
  WHERE p.schemaname = 'public'
    AND p.tablename IN ('entity_versions', 'cron_heartbeats')
    AND 'authenticated' = ANY (p.roles)
    AND (btrim(coalesce(p.qual, '')) = 'true' OR btrim(coalesce(p.with_check, '')) = 'true');
  IF v_global > 0 THEN
    RAISE EXCEPTION 'ainda ha % policy(ies) com USING/CHECK true para authenticated nestas tabelas', v_global;
  END IF;

  FOREACH v_faltando IN ARRAY ARRAY['Admins can read cron heartbeats', 'Author or admin can view versions', 'Author can insert own version'] LOOP
    IF NOT EXISTS (SELECT 1 FROM pg_policies p WHERE p.schemaname = 'public' AND p.policyname = v_faltando) THEN
      RAISE EXCEPTION 'policy esperada nao foi criada: %', v_faltando;
    END IF;
  END LOOP;

  RAISE NOTICE 'policies globais fechadas: entity_versions e cron_heartbeats sem USING (true).';
END $prova$;
