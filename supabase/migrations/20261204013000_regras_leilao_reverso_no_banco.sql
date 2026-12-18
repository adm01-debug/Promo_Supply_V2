-- ============================================================================
-- A regra do leilao reverso so existia na tela: o banco aceitava qualquer lance.
--
-- Medido no banco oficial (lmypcdfsrgfftzhxawao) em 2026-12-02, somente leitura:
--   pg_constraint de public.licitacao_lances com contype='c' -> 0 linhas (nenhum
--     CHECK: valor_lance 0 ou negativo entrava);
--   pg_trigger da tabela, sem os internos -> 2 linhas, a_fill_tenant_id
--     (BEFORE INSERT, preenche tenant_id) e tr_update_best_bid (AFTER INSERT,
--     update_licitacao_best_bid). Nenhum gatilho de validacao;
--   pg_publication_tables (pubname='supabase_realtime', schemaname='public') ->
--     9 tabelas: approval_steps, approval_workflows, contracts, cotacoes,
--     fornecedores, pagamentos, pedidos, solicitacoes, system_alerts.
--     `licitacao_lances` NAO esta la.
--
-- A unica barreira de "lance tem de ser menor que o melhor atual" estava na tela:
-- src/components/licitacoes/ReverseAuctionRoom.tsx:53 (`val >= bestBid`) e :136
-- (botao disabled). O insert manda apenas tenant_id, licitacao_id, fornecedor_id e
-- valor_lance (src/hooks/useLicitacoes.ts:329-334): por PostgREST, por aba
-- desatualizada ou por script, o lance entrava do mesmo jeito e
-- update_licitacao_best_bid apenas deixava de atualizar o melhor -- ficava lance
-- sujo no banco, sem recusa nenhuma. Nao havia validacao de data_encerramento nem
-- de status em lugar algum do banco.
--
-- No GATILHO, service_role e postgres passam direto (mesmo padrao de
-- guard_pedido_item_congelado, 20261203010000): edge e automacao precisam
-- continuar corrigindo dado quando o dono mandar. O CHECK do item 1 nao tem essa
-- excecao -- constraint vale para todo mundo, inclusive postgres (medido: insert de
-- valor 0 como postgres recusado com 23514).
--
-- 1. CHECK licitacao_lances_valor_lance_positivo: valor_lance > 0.
--    Validado (sem NOT VALID) porque nenhuma linha de hoje fura a regra:
--    `select count(*) from public.licitacao_lances where valor_lance <= 0` -> 0,
--    de 17 lances (todos entre 122000.00 e 312000.00).
--
-- 2. Gatilho a1_guard_licitacao_lance (BEFORE INSERT OR UPDATE OR DELETE).
--    No INSERT recusa, lendo o estado em `licitacoes` e nunca o que o cliente
--    mandou:
--      a. licitacao_id vazio ou inexistente -- lance sem processo e so sujeira
--         (a coluna e nullable);
--      b. status fora de ('publicada','em_andamento') -- a MESMA lista que a tela
--         chama de "ativas" (src/pages/licitacoes/Licitacoes.tsx:48). 'rascunho'
--         ainda nao foi publicada; 'encerrada' (botao "Encerrar Recebimento",
--         src/pages/licitacoes/LicitacaoDetailDialog.tsx:123-125), 'homologada',
--         'cancelada' e 'deserta' ja acabaram (statusConfig, mesmo arquivo:22-30);
--      c. now() > data_encerramento -- leilao encerrado nao recebe lance.
--         data_encerramento NULL passa: sem prazo declarado nao ha prazo a cobrar
--         (os 7 processos de hoje tem a data preenchida);
--      d. valor_lance >= melhor lance atual. O teto e
--         LEAST(licitacoes.current_best_bid, min(valor_lance) dos lances daquela
--         licitacao) e, quando ainda nao ha lance, valor_estimado (se > 0) -- que e
--         exatamente o `current_best_bid || valor_estimado` da tela
--         (ReverseAuctionRoom.tsx:48). Sem teto nenhum (nenhum lance e sem valor
--         estimado) o primeiro lance passa: nao ha o que melhorar.
--         O min() dos lances entra junto porque current_best_bid e coluna comum em
--         `licitacoes`, que qualquer UPDATE da tela pode deixar para tras: o guard
--         nao pode depender de cache.
--         O `SELECT ... FOR UPDATE` na linha da licitacao serializa dois lances
--         simultaneos do mesmo leilao -- sem ele os dois leriam o mesmo melhor e os
--         dois entrariam -- e pega o lock mais forte antes de tr_update_best_bid
--         escrever na mesma linha.
--    O decremento minimo (licitacoes.lance_minimo_decremento, default 0.01) NAO e
--    cobrado: a tela calcula `nextMinBid` (ReverseAuctionRoom.tsx:49) mas so bloqueia
--    `val >= bestBid` (:53 e :136). Cobrar aqui recusaria lance que a tela aceita --
--    isso e mudanca de regra de negocio, decisao do dono.
--    UPDATE recusado sempre, e DELETE recusado enquanto a licitacao existir: lance e
--    proposta de preco, nao rascunho. Sem isso o guard de INSERT se desfaz num
--    UPDATE (entra 100, vira 0) ou num DELETE+INSERT, e o historico do leilao deixa
--    de valer. Nao custa fluxo nenhum: a unica escrita do codigo na tabela e o
--    insert de useLicitacoes.ts:329 (`grep -rn licitacao_lances src/
--    supabase/functions/ scripts/ tests-e2e/ tests-rls/` nao tem .update, .delete
--    nem .upsert) e nenhuma funcao do banco toca a tabela (pg_proc com
--    'licitacao_lances' no corpo -> 0 linhas).
--    O DELETE em cascata continua funcionando: licitacao_lances_licitacao_id_fkey e
--    ON DELETE CASCADE e a exclusao de licitacao existe na tela
--    (useLicitacoes.ts:97). Na cascata a funcao le o pai JA INVISIVEL (nenhuma
--    linha), e esse caso passa -- mesma medicao do cabecalho de 20261203010000.
--
-- 3. update_licitacao_best_bid com desempate explicito. Antes a funcao gravava so
--    quando `NEW.valor_lance < current_best_bid`: o segundo lance de valor igual nao
--    marcava nada e nao havia criterio nenhum de desempate. Agora a funcao escolhe a
--    linha vencedora do leilao por (valor_lance ASC, created_at ASC, id ASC) --
--    primeiro a chegar vence o empate -- e grava o valor dessa linha. O resultado
--    continua sendo o menor valor do leilao (nao sobe), e recalcular da propria
--    tabela conserta de uma vez licitacao com current_best_bid atrasado.
--    `id ASC` entra como ultimo criterio porque created_at e default now(), igual
--    para duas linhas da mesma transacao: sem ele o "vencedor" seria sorteio.
--    Continua SECURITY DEFINER e so escreve current_best_bid -- quem ganha a
--    licitacao (fornecedor_vencedor_id/valor_vencedor) e a homologacao, outro fluxo
--    (useLicitacoes.ts:160-165).
--
-- 4. public.licitacao_lances entra na publication supabase_realtime. O front assina
--    postgres_changes de INSERT nessa tabela (useLicitacoes.ts:347-358) e as duas
--    salas mostram "AO VIVO" (ReverseAuctionRoom.tsx:81, AuctionRoom.tsx:92); sem a
--    tabela na publication nenhum evento chega e o badge mente. INSERT nao depende de
--    replica identity, entao a da tabela (default) fica como esta. Leitura por
--    realtime continua passando pela RLS: licitacao_lances_select_grupo (SELECT, por
--    tenant) + tenant_isolation_licitacao_lances (RESTRICTIVE), medidas em producao.
--
-- Fora do escopo desta migration, visto na mesma medicao: `licitacoes` tambem nao
-- esta na publication, e useRealtimeSubscription.ts:27-31 ja aceita o nome -- quem
-- quiser status do processo ao vivo precisa de outra migration.
--
-- NAO aplicada por este autor: o apply e do merge para a `main` (GitHub App do
-- Supabase). Idempotente: reexecutada duas vezes seguidas, a segunda sai 0 sem
-- mudar nada (o `DO $prova$` do fim passa nas duas).
-- EXECUTADA de verdade antes de entrar no PR, num Postgres 16.15 descartavel com
-- replica minima de tenants/fornecedores/licitacoes/licitacao_lances (colunas
-- copiadas de docs/contexto/supabase/tables/public/), o auth.role() do Supabase
-- (claim do JWT, nao current_user) e role `authenticated`: 20 casos, todos como o
-- esperado -- lance que nao melhora, empate, R$ 0, negativo, apos encerramento, em
-- rascunho/homologada, sem licitacao, primeiro lance acima do valor estimado,
-- UPDATE e DELETE de lance recusados; lance valido, lance melhor, primeiro lance
-- abaixo do estimado e a cascata da exclusao de licitacao COM lance passando. Na
-- mesma replica SEM esta migration (versao da `main`) os 13 casos sujos entravam e
-- `licitacoes.current_best_bid` terminava em -5.00. Producao e 17.6 (`select
-- version()`), onde nada foi rodado. O resultado esperado de cada caso esta em
-- src/tests/security/leilao-reverso-trava-no-banco.test.ts.
-- ============================================================================

-- 1. valor_lance > 0 (ALTER TABLE ... ADD CONSTRAINT nao tem IF NOT EXISTS).
DO $constraint$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
     WHERE conrelid = 'public.licitacao_lances'::regclass
       AND conname = 'licitacao_lances_valor_lance_positivo'
  ) THEN
    ALTER TABLE public.licitacao_lances
      ADD CONSTRAINT licitacao_lances_valor_lance_positivo CHECK (valor_lance > 0);
  END IF;
END
$constraint$;

-- 2. Trava de lance.
CREATE OR REPLACE FUNCTION public.guard_licitacao_lance()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_papel TEXT;
  v_licitacao RECORD;
  v_melhor NUMERIC;
BEGIN
  -- `current_user` dentro de SECURITY DEFINER e sempre o dono da funcao, nunca quem
  -- chamou: sem ler o papel do JWT o guard nunca dispararia. Em bloco proprio porque
  -- `auth.role()` estoura quando nao ha JWT na sessao.
  BEGIN
    v_papel := coalesce(auth.role(), current_user);
  EXCEPTION WHEN others THEN
    v_papel := current_user;
  END;

  IF v_papel NOT IN ('authenticated', 'anon') THEN
    IF TG_OP = 'DELETE' THEN
      RETURN OLD;
    END IF;
    RETURN NEW;
  END IF;

  IF TG_OP = 'UPDATE' THEN
    RAISE EXCEPTION 'Lance de licitacao nao pode ser alterado: lance e proposta de preco, e o historico do leilao e imutavel. Para corrigir, registre um novo lance.'
      USING ERRCODE = '42501';
  END IF;

  IF TG_OP = 'DELETE' THEN
    -- Licitacao ainda existe => DELETE direto do lance, recusado. Pai invisivel
    -- (nenhuma linha) => cascata da exclusao da licitacao, liberada.
    IF EXISTS (SELECT 1 FROM public.licitacoes WHERE id = OLD.licitacao_id) THEN
      RAISE EXCEPTION 'Lance de licitacao nao pode ser excluido enquanto a licitacao existir: o historico do leilao e imutavel.'
        USING ERRCODE = '42501';
    END IF;
    RETURN OLD;
  END IF;

  IF NEW.valor_lance IS NULL OR NEW.valor_lance <= 0 THEN
    RAISE EXCEPTION 'Valor do lance tem de ser maior que zero (recebi %).', coalesce(NEW.valor_lance::text, 'vazio')
      USING ERRCODE = '42501';
  END IF;

  -- FOR UPDATE serializa lances simultaneos do mesmo leilao.
  SELECT id, status, data_encerramento, current_best_bid, valor_estimado
    INTO v_licitacao
    FROM public.licitacoes
   WHERE id = NEW.licitacao_id
     FOR UPDATE;

  IF v_licitacao.id IS NULL THEN
    RAISE EXCEPTION 'Lance tem de apontar para uma licitacao existente (licitacao_id vazio ou inexistente).'
      USING ERRCODE = '42501';
  END IF;

  -- Mesma lista que a tela chama de "ativas" (Licitacoes.tsx:48).
  IF v_licitacao.status NOT IN ('publicada', 'em_andamento') THEN
    RAISE EXCEPTION 'Licitacao em "%" nao esta aberta para lance: so recebe lance quando esta publicada ou em andamento.', v_licitacao.status
      USING ERRCODE = '42501';
  END IF;

  IF v_licitacao.data_encerramento IS NOT NULL AND now() > v_licitacao.data_encerramento THEN
    RAISE EXCEPTION 'Licitacao encerrada em %: nao recebe mais lance.',
      to_char(v_licitacao.data_encerramento, 'DD/MM/YYYY HH24:MI')
      USING ERRCODE = '42501';
  END IF;

  -- Melhor lance de verdade: o menor valor ja registrado no leilao, e nao so o
  -- cache em licitacoes.current_best_bid.
  SELECT least(
           v_licitacao.current_best_bid,
           (SELECT min(ll.valor_lance) FROM public.licitacao_lances ll
             WHERE ll.licitacao_id = NEW.licitacao_id)
         )
    INTO v_melhor;

  -- Sem lance nenhum, o teto e o valor estimado (0/NULL = sem referencia).
  IF v_melhor IS NULL THEN
    v_melhor := nullif(v_licitacao.valor_estimado, 0);
  END IF;

  IF v_melhor IS NOT NULL AND NEW.valor_lance >= v_melhor THEN
    RAISE EXCEPTION 'Lance de % nao melhora o leilao reverso: tem de ser menor que % (melhor lance atual).',
      to_char(NEW.valor_lance, 'FM999999999990.00'), to_char(v_melhor, 'FM999999999990.00')
      USING ERRCODE = '42501';
  END IF;

  RETURN NEW;
END;
$function$;

COMMENT ON FUNCTION public.guard_licitacao_lance() IS
  'Regras do leilao reverso no banco, para chamada de usuario (authenticated/anon); service_role/postgres passam. INSERT: valor_lance > 0, licitacao existente, status publicada ou em_andamento, dentro de data_encerramento e menor que o melhor lance atual (min dos lances, ou valor_estimado quando nao ha lance). UPDATE recusado sempre; DELETE recusado enquanto a licitacao existir (a cascata da exclusao da licitacao passa).';

-- Prefixo `a1_` para ordenar antes dos gatilhos de negocio (mesmo padrao de
-- a1_guard_pedido_item_congelado): a recusa vem antes de qualquer efeito colateral.
DROP TRIGGER IF EXISTS a1_guard_licitacao_lance ON public.licitacao_lances;
CREATE TRIGGER a1_guard_licitacao_lance
  BEFORE INSERT OR UPDATE OR DELETE ON public.licitacao_lances
  FOR EACH ROW
  EXECUTE FUNCTION public.guard_licitacao_lance();

-- 3. Melhor lance com desempate por horario (primeiro a chegar vence).
CREATE OR REPLACE FUNCTION public.update_licitacao_best_bid()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_vencedor RECORD;
BEGIN
  -- Desempate explicito: menor valor; empatou, vence quem chegou primeiro
  -- (created_at); empatou tambem no instante, vence o menor id -- created_at e
  -- default now(), identico para duas linhas da mesma transacao.
  SELECT ll.id, ll.valor_lance, ll.created_at
    INTO v_vencedor
    FROM public.licitacao_lances ll
   WHERE ll.licitacao_id = NEW.licitacao_id
   ORDER BY ll.valor_lance ASC, ll.created_at ASC, ll.id ASC
   LIMIT 1;

  IF v_vencedor.id IS NULL THEN
    RETURN NEW;
  END IF;

  UPDATE public.licitacoes
     SET current_best_bid = v_vencedor.valor_lance
   WHERE id = NEW.licitacao_id
     AND current_best_bid IS DISTINCT FROM v_vencedor.valor_lance;

  RETURN NEW;
END;
$function$;

COMMENT ON FUNCTION public.update_licitacao_best_bid() IS
  'AFTER INSERT em licitacao_lances: grava em licitacoes.current_best_bid o valor da linha vencedora do leilao, escolhida por valor_lance ASC, created_at ASC, id ASC -- empate no valor e decidido pelo horario (primeiro a chegar vence).';

-- 4. Realtime: sem isso o postgres_changes de useLicitacoes.ts:347-358 nunca recebe
--    evento e o badge "AO VIVO" mente.
DO $realtime$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
     WHERE pubname = 'supabase_realtime'
       AND schemaname = 'public'
       AND tablename = 'licitacao_lances'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.licitacao_lances;
  END IF;
END
$realtime$;

-- Prova: tudo o que esta migration diz criar tem de estar criado.
DO $prova$
DECLARE
  v_def TEXT;
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
     WHERE conrelid = 'public.licitacao_lances'::regclass
       AND conname = 'licitacao_lances_valor_lance_positivo'
       AND contype = 'c'
  ) THEN
    RAISE EXCEPTION 'CHECK licitacao_lances_valor_lance_positivo nao existe em public.licitacao_lances';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
     WHERE n.nspname = 'public' AND p.proname = 'guard_licitacao_lance'
  ) THEN
    RAISE EXCEPTION 'funcao public.guard_licitacao_lance nao existe';
  END IF;

  SELECT pg_get_triggerdef(t.oid) INTO v_def
    FROM pg_trigger t
    JOIN pg_class c ON c.oid = t.tgrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
   WHERE n.nspname = 'public' AND c.relname = 'licitacao_lances'
     AND t.tgname = 'a1_guard_licitacao_lance' AND NOT t.tgisinternal;
  IF v_def IS NULL THEN
    RAISE EXCEPTION 'gatilho a1_guard_licitacao_lance nao esta em public.licitacao_lances';
  END IF;
  IF v_def NOT ILIKE '%INSERT%' OR v_def NOT ILIKE '%UPDATE%' OR v_def NOT ILIKE '%DELETE%' THEN
    RAISE EXCEPTION 'gatilho a1_guard_licitacao_lance nao cobre INSERT, UPDATE e DELETE: %', v_def;
  END IF;

  SELECT pg_get_functiondef(p.oid) INTO v_def
    FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
   WHERE n.nspname = 'public' AND p.proname = 'update_licitacao_best_bid';
  IF v_def IS NULL OR v_def NOT ILIKE '%created_at ASC%' THEN
    RAISE EXCEPTION 'update_licitacao_best_bid nao tem desempate por created_at: %', coalesce(v_def, 'funcao ausente');
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
     WHERE pubname = 'supabase_realtime' AND schemaname = 'public'
       AND tablename = 'licitacao_lances'
  ) THEN
    RAISE EXCEPTION 'public.licitacao_lances nao entrou na publication supabase_realtime';
  END IF;
END
$prova$;
