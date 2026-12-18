-- ============================================================================
-- Congelamento fiscal de `pedido_itens` era so promessa de documento.
--
-- AGENTS.md ("Catalogo e fornecedores"): "congela no documento o que foi
-- comprado (nome, codigo no fornecedor, preco, NCM, IPI). Congelamento e
-- imutavel e e exigencia fiscal". No banco oficial (lmypcdfsrgfftzhxawao),
-- medido em 2026-12-02, nada garantia isso:
--   `pg_trigger` de public.pedido_itens, sem os internos -> 1 linha:
--     a_fill_tenant_id  BEFORE INSERT  (preenche tenant_id)
--   `pg_policy` de public.pedido_itens -> "Buyers coordinators admins can
--     manage order items" com polcmd = '*' (ALL) para admin/coordinator/buyer
-- Ou seja: qualquer buyer da empresa podia reescrever valor_unitario, ncm e
-- ipi_rate de pedido JA ENTREGUE (24 pedidos 'entregue', 7 'pendente',
-- 2 'aprovado', 1 'enviado' na mesma medicao) sem deixar rastro de regra.
--
-- A policy e ALL, logo as tres portas de escrita estao abertas para o mesmo
-- papel. Um gatilho so de UPDATE nao congelaria nada: bastaria DELETE + INSERT
-- da mesma linha pelo PostgREST para reescrever a nota de um pedido entregue.
-- Por isso o gatilho cobre INSERT, UPDATE e DELETE.
--
-- REGRA, por operacao (status lido em `pedidos`, nunca no que o cliente mandou):
--
-- UPDATE  Enquanto o pedido esta em rascunho (`pedidos.status = 'pendente'`) o
--         item e livre -- e ali que a cotacao vira documento e os valores ainda
--         sao negociados. Fora do rascunho (aprovado, enviado, em_transito,
--         entregue, parcial, cancelado -- `pedidos_status_check`) ficam imutaveis:
--           descricao, codigo_fornecedor, ncm, ipi_rate  -> identidade fiscal
--           quantidade, valor_unitario, valor_total      -> base de calculo
--           pim_product_id, pim_variant_id               -> de qual produto do
--                                                           PIM a copia veio
--         `pedido_id` e congelado em QUALQUER status, rascunho incluido: sem isso
--         o gatilho se desfaz num unico UPDATE (`set pedido_id=<pedido pendente>,
--         valor_unitario=1` faria a funcao ler 'pendente' e liberar tudo), e um
--         item solto poderia ser pendurado num pedido ja entregue, inflando o
--         documento. Nenhum codigo escreve `pedido_id` em UPDATE (grep abaixo),
--         logo congelar sempre nao custa fluxo nenhum.
--
-- INSERT  Item novo so entra em pedido em rascunho. Acrescentar linha a pedido
--         entregue muda o total do documento sem passar por cotacao -- e e a
--         segunda metade do bypass DELETE+INSERT. `pedido_id` vazio ou de pedido
--         inexistente tambem e recusado: item sem pedido nao aparece em tela
--         nenhuma e serviria so para ser pendurado depois.
--
-- DELETE  Mesma regra que o dono ja decidiu para o pedido inteiro:
--         `STATUS_PEDIDO_EXCLUIVEL` em src/features/pedidos/exclusaoPedido.ts:9
--         = ['pendente','cancelado'], que o gatilho
--         a1_guard_pedido_exclusao_por_status (BEFORE DELETE em public.pedidos,
--         migration 20261201210100) ja poe no banco. Fora desses dois status o
--         item nao pode ser apagado -- e isso e o que fecha o bypass: a linha
--         fiscal de pedido 'aprovado'/'enviado'/'em_transito'/'entregue'/
--         'parcial' nao pode mais ser removida e reinserida com outro valor.
--         Status NULL (pedido pai ja apagado, ou item orfao) passa -- ver CASCADE
--         abaixo.
--
-- LIBERADO sempre em UPDATE, porque e operacao e nao documento fiscal:
--   quantidade_recebida        -- conferencia do recebimento
--   status_producao            -- acompanhamento de producao
--   data_previsao_producao     -- previsao da producao
--   unidade, unspsc_code, produto_id, created_at, tenant_id (nao sao fiscais
--   congelados pela regra do AGENTS.md; ficam de fora desta etapa)
--
-- Por que o DELETE nao quebra nenhum fluxo legitimo (conferido um por um):
--   1. `pedido_itens_pedido_id_fkey` e ON DELETE CASCADE (pg_constraint,
--      confdeltype='c'): apagar um pedido apaga os itens, e esse DELETE em
--      cascata passa por este gatilho. O unico DELETE de pedido que um usuario
--      consegue fazer e de pedido 'pendente' ou 'cancelado' -- e exatamente o que
--      o guard de `pedidos` garante desde 20261201210100 --, e esses dois status
--      estao liberados aqui. Medido num Postgres 16.15 local (sonda BEFORE DELETE
--      em pedido_itens durante DELETE do pai): na cascata a funcao le o pai JA
--      INVISIVEL, status NULL, que tambem passa. Producao e 17.6 (`select
--      version()`), onde essa sonda nao foi rodada; liberar 'pendente'/'cancelado'
--      alem do NULL faz a cascata funcionar nos dois comportamentos, sem depender
--      de qual deles a versao entrega.
--      Fluxos de exclusao que existem: `usePedidos` bulkDelete
--      (src/features/pedidos/hooks/usePedidos.ts:335-372, que ja confere
--      STATUS_PEDIDO_EXCLUIVEL antes de chamar) e o rollback do pedido
--      complementar (src/pages/recebimento/pedidoComplementar.ts:93-95, que
--      apaga um pedido recem-criado -- `pedidos.status` default 'pendente',
--      information_schema.columns -> "'pendente'::text", NOT NULL -- e sem item
--      nenhum, porque o insert dos itens acabou de falhar).
--   2. Nenhum codigo apaga `pedido_itens` direto: `grep -rn pedido_itens` em
--      src/, supabase/, scripts/, tests-e2e/, tests-rls/ nao tem nenhum
--      `.delete()` na tabela (fora dos dois UPDATE e dos dois INSERT citados
--      abaixo, todas as ocorrencias sao `.select`).
--   3. Nenhuma funcao do banco referencia a tabela (pg_proc com 'pedido_itens' no
--      corpo -> 0 linhas) e nenhuma edge escreve nela
--      (`grep -rn pedido_itens supabase/functions/` -> vazio).
--   4. `devolucao_itens_pedido_item_id_fkey` e ON DELETE SET NULL
--      (confdeltype='n'): apagar item congelado zerava em silencio o vinculo da
--      devolucao. Com este gatilho isso deixa de acontecer fora do rascunho.
--
-- Por que o INSERT nao quebra nenhum fluxo legitimo: os dois unicos INSERT do
-- codigo lancam itens num pedido que acabou de nascer, e `pedidos` nasce
-- 'pendente' (default NOT NULL acima; nenhum dos dois insert manda `status`, e
-- nenhum gatilho de INSERT em `pedidos` -- a_fill_tenant_id,
-- a1_guard_pedido_exige_solicitacao_aprovada, trg_pedido_created_status,
-- trg_pedido_budget_sync, trg_update_saldo_on_pedido -- mexe em `pedidos.status`,
-- conferido em pg_proc.prosrc):
--   src/features/pedidos/hooks/usePedidos.ts:184-229   pedido + itens
--   src/pages/recebimento/pedidoComplementar.ts:65-93  pedido complementar nasce
--     como pedido NOVO, com itens novos
--
-- UPDATE: os dois unicos do codigo mexem so em coluna liberada:
--   src/pages/recebimento/RecebimentoOffline.tsx:48-53  `atualizarItem` grava
--     apenas { quantidade_recebida }, chamado por `gravarItensRecebidos`
--     (src/pages/recebimento/recebimentoHelpers.ts:218-222), inclusive na
--     sincronizacao do modo offline
--   src/pages/pedidos/PedidoDetailsDialog.tsx:143-147  grava apenas
--     { status_producao }
--
-- LIMITE CONHECIDO, herdado e nao criado aqui: 'cancelado' libera DELETE porque
-- o dono ja decidiu que pedido cancelado pode ser excluido inteiro
-- (STATUS_PEDIDO_EXCLUIVEL). `validate_pedido_status_transition` nao permite
-- 'entregue' -> 'cancelado' direto, mas permite 'entregue' -> 'parcial' ->
-- 'cancelado'; quem pode mudar status pode, em dois passos visiveis no proprio
-- pedido, levar o documento a um estado onde o item e apagavel. Estreitar isso
-- muda a regra de exclusao de pedido que ja esta em producao -- decisao do dono,
-- nao desta migration.
--
-- EXECUTADA de verdade antes de entrar no PR, num Postgres 16.15 descartavel com
-- replica minima de `pedidos`/`pedido_itens`/`devolucao_itens` (schema copiado de
-- information_schema.columns do banco oficial) + `auth.role()` do Supabase +
-- role `authenticated`: 15/15 casos como esperado -- UPDATE de coluna fiscal,
-- DELETE de item e INSERT em pedido fora do rascunho recusados com 42501; troca
-- de pedido_id recusada; `quantidade_recebida`, `status_producao`,
-- `data_previsao_producao`, item novo em rascunho e cascata de exclusao de pedido
-- pendente/cancelado passando; e escrita como `postgres` livre nas tres portas.
-- NAO rodada em producao (apply e do dono, pelo aplicar-migration-prod.yml).
--
-- service_role/postgres passam direto (mesmo padrao de
-- `guard_workflow_status_legitimo` e `guard_pedido_exclusao_por_status`): as
-- edges e a automacao precisam continuar corrigindo dado quando o dono mandar.
-- Idempotente: pode reexecutar.
-- ============================================================================

CREATE OR REPLACE FUNCTION public.guard_pedido_item_congelado()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_papel TEXT;
  v_status TEXT;
BEGIN
  -- `current_user` dentro de SECURITY DEFINER e sempre o dono da funcao, nunca
  -- quem chamou: sem ler o papel do JWT o guard nunca dispararia. Em bloco
  -- proprio porque `auth.role()` estoura quando nao ha JWT na sessao.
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

  IF TG_OP = 'INSERT' THEN
    SELECT p.status INTO v_status
      FROM public.pedidos p
     WHERE p.id = NEW.pedido_id;

    IF v_status IS DISTINCT FROM 'pendente' THEN
      RAISE EXCEPTION 'Item novo so pode ser lancado em pedido em rascunho (status pendente); o pedido informado esta em "%". Pedido ja emitido nao recebe item novo (congelamento fiscal): para comprar mais, gere outro pedido.',
        coalesce(v_status, 'nenhum pedido (pedido_id vazio ou inexistente)')
        USING ERRCODE = '42501';
    END IF;

    RETURN NEW;
  END IF;

  -- UPDATE e DELETE: o status que vale e o do pedido a que o item pertence hoje
  -- (OLD.pedido_id), nunca o que o cliente mandou em NEW.
  SELECT p.status INTO v_status
    FROM public.pedidos p
   WHERE p.id = OLD.pedido_id;

  IF TG_OP = 'DELETE' THEN
    -- Mesma lista de STATUS_PEDIDO_EXCLUIVEL (exclusaoPedido.ts:9). NULL = pedido
    -- pai ja apagado (CASCADE) ou item orfao: nao ha documento para proteger.
    IF v_status IS NOT NULL AND v_status NOT IN ('pendente', 'cancelado') THEN
      RAISE EXCEPTION 'Item de pedido % nao pode ser excluido: o documento fiscal esta congelado (apagar e relancar a linha reescreveria a nota). So pedido pendente ou cancelado permite exclusao.', v_status
        USING ERRCODE = '42501';
    END IF;

    RETURN OLD;
  END IF;

  -- Congelado em qualquer status, rascunho incluido: ver cabecalho.
  IF NEW.pedido_id IS DISTINCT FROM OLD.pedido_id THEN
    RAISE EXCEPTION 'Item de pedido nao pode trocar de pedido nem ficar sem pedido: o vinculo com o documento e imutavel'
      USING ERRCODE = '42501';
  END IF;

  -- Rascunho (ou item sem pedido): nada foi congelado ainda.
  IF v_status IS NULL OR v_status = 'pendente' THEN
    RETURN NEW;
  END IF;

  IF NEW.descricao IS DISTINCT FROM OLD.descricao
     OR NEW.quantidade IS DISTINCT FROM OLD.quantidade
     OR NEW.valor_unitario IS DISTINCT FROM OLD.valor_unitario
     OR NEW.valor_total IS DISTINCT FROM OLD.valor_total
     OR NEW.codigo_fornecedor IS DISTINCT FROM OLD.codigo_fornecedor
     OR NEW.ncm IS DISTINCT FROM OLD.ncm
     OR NEW.ipi_rate IS DISTINCT FROM OLD.ipi_rate
     OR NEW.pim_product_id IS DISTINCT FROM OLD.pim_product_id
     OR NEW.pim_variant_id IS DISTINCT FROM OLD.pim_variant_id
  THEN
    RAISE EXCEPTION 'Pedido % ja saiu do rascunho: descricao, quantidade, valor unitario, valor total, codigo do fornecedor, NCM, IPI e o vinculo com o produto do PIM sao imutaveis (congelamento fiscal). Para mudar o que foi comprado, cancele o pedido e emita outro; recebimento e producao continuam editaveis.', v_status
      USING ERRCODE = '42501';
  END IF;

  RETURN NEW;
END;
$function$;

COMMENT ON FUNCTION public.guard_pedido_item_congelado() IS
  'Congelamento fiscal de pedido_itens para chamada de usuario (authenticated/anon); service_role/postgres passam. INSERT: item novo so em pedido com status pendente. UPDATE: fora do rascunho nao altera descricao, quantidade, valor_unitario, valor_total, codigo_fornecedor, ncm, ipi_rate, pim_product_id, pim_variant_id; pedido_id e imutavel em qualquer status; quantidade_recebida, status_producao e data_previsao_producao seguem livres. DELETE: so pedido pendente ou cancelado (mesma lista de STATUS_PEDIDO_EXCLUIVEL), o que mantem o CASCADE da exclusao de pedido funcionando e fecha o bypass DELETE+INSERT.';

-- Prefixo `a1_` para ordenar antes de gatilhos de negocio (mesmo padrao de
-- `a1_guard_pedido_exclusao_por_status`): a recusa vem antes de qualquer efeito
-- colateral de outro gatilho.
DROP TRIGGER IF EXISTS a1_guard_pedido_item_congelado ON public.pedido_itens;
CREATE TRIGGER a1_guard_pedido_item_congelado
  BEFORE INSERT OR UPDATE OR DELETE ON public.pedido_itens
  FOR EACH ROW
  EXECUTE FUNCTION public.guard_pedido_item_congelado();

-- Prova: a funcao existe e o gatilho cobre as tres portas de escrita.
DO $prova$
DECLARE
  v_func int;
  v_def text;
BEGIN
  SELECT count(*) INTO v_func
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
   WHERE n.nspname = 'public' AND p.proname = 'guard_pedido_item_congelado';
  IF v_func <> 1 THEN
    RAISE EXCEPTION 'funcao public.guard_pedido_item_congelado nao existe (achei %)', v_func;
  END IF;

  SELECT pg_get_triggerdef(t.oid) INTO v_def
    FROM pg_trigger t
    JOIN pg_class c ON c.oid = t.tgrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
   WHERE n.nspname = 'public' AND c.relname = 'pedido_itens'
     AND t.tgname = 'a1_guard_pedido_item_congelado' AND NOT t.tgisinternal;
  IF v_def IS NULL THEN
    RAISE EXCEPTION 'gatilho a1_guard_pedido_item_congelado nao esta em public.pedido_itens';
  END IF;
  IF v_def NOT ILIKE '%INSERT%' OR v_def NOT ILIKE '%UPDATE%' OR v_def NOT ILIKE '%DELETE%' THEN
    RAISE EXCEPTION 'gatilho a1_guard_pedido_item_congelado nao cobre INSERT, UPDATE e DELETE: %', v_def;
  END IF;
END
$prova$;
