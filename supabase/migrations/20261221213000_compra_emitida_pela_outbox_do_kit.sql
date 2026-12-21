-- ============================================================================
-- compra.emitida volta para a outbox do kit e passa a poder chegar em Loggi e Singu
--
-- Causa (medida em producao em 21/12/2026, so leitura):
--   * 20261215120000 tirou o evento da `integration_outbox` e passou a publicar
--     por `eventos_publicar`, com a rota em `evento_destinos`. No mesmo dia,
--     20261215180000 recriou `publicar_compra_emitida()` a partir da versao
--     antiga e devolveu o INSERT em `integration_outbox` com o Estoki fixo no
--     codigo. `pg_proc.prosrc` em producao e' o dessa segunda versao.
--   * Efeito: a OC emitida so pode chegar ao Estoki. Loggi (abre a coleta,
--     `loggi_criar_coleta_da_compra`) e Singu (historico do fornecedor,
--     `fn_evento_inbox_aplicar_fornecedor`) ja tem consumidor pronto e nunca
--     receberiam o evento. O destino `estoki` em `evento_destinos` esta ativo
--     sem ninguem publicando para ele.
--   * O Loggi recusa a compra sem `dados.fornecedor_nome` e sem
--     `dados.endereco_coleta` (motivo `sem_endereco_de_coleta`); o evento nao
--     levava nenhum dos dois.
--
-- O que muda:
--   1. `publicar_compra_emitida()` publica por `eventos_publicar`. Gatilho,
--      transicao de emissao, SKU por item, alerta de contrato incompleto e erro
--      relancado ficam como em 20261215180000.
--   2. A trava "ja publicado" olha `outbox` e a `integration_outbox` legada.
--   3. `dados` ganha nome, CNPJ, endereco, cidade, estado, CEP e telefone do
--      fornecedor. O contrato v1 aceita campo extra em `dados`; `ids` nao muda.
--   4. Destinos `loggi` e `singu` nascem INATIVOS: ativo sem segredo na env da
--      edge gasta as tentativas e mata a entrega. Ativar so depois de cadastrar
--      a chave nos dois lados:
--        UPDATE public.evento_destinos SET ativo = true WHERE nome IN ('loggi','singu');
--
-- O que nao muda: `integration_outbox`, `process-outbox` e o teste diario do
-- barramento, que insere direto na fila legada.
--
-- Idempotente. Reversao:
-- supabase/rollbacks/20261221213000_revert_compra_emitida_pela_outbox_do_kit.sql
-- ============================================================================

INSERT INTO public.evento_destinos (nome, url, tipos, segredo_env, ativo)
VALUES
  ('loggi',
   'https://jvfhclubfpxrtrrazrgr.supabase.co/functions/v1/eventos-inbox',
   ARRAY['compra.emitida']::text[],
   'PROMO_EVENTOS_LOGGI',
   false),
  ('singu',
   'https://pgxfvjmuubtbowutlide.supabase.co/functions/v1/eventos-inbox',
   ARRAY['compra.emitida']::text[],
   'PROMO_EVENTOS_SINGU',
   false)
ON CONFLICT (nome) DO UPDATE
   -- Destino que outra migration ja criou so ganha o tipo; url, chave e ativo ficam.
   SET tipos = evento_destinos.tipos || EXCLUDED.tipos
 WHERE NOT evento_destinos.tipos @> EXCLUDED.tipos;

CREATE OR REPLACE FUNCTION public.publicar_compra_emitida()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $fn$
DECLARE
  c_tipo    constant text := 'compra.emitida';
  c_emis    constant text[] := ARRAY['enviado', 'em_transito']::text[];
  v_chave   text := 'compra.emitida:' || NEW.id::text;
  v_sol     record;
  v_cot     record;
  v_forn    record;
  v_itens   jsonb;
  v_faltam  text[] := '{}';
  v_motivo  text;
BEGIN
  IF NOT (NEW.status = ANY (c_emis)) THEN
    RETURN NEW;
  END IF;
  -- Em UPDATE so publica na transicao de emissao; status que nao mudou nao e'
  -- emissao nova.
  IF TG_OP = 'UPDATE' AND NEW.status IS NOT DISTINCT FROM OLD.status THEN
    RETURN NEW;
  END IF;

  -- Ja publicado (ex.: OC que voltou e foi emitida de novo): nada novo.
  -- Olha as duas filas: a do kit e a legada, por onde a OC pode ter saido antes.
  IF EXISTS (SELECT 1 FROM public.outbox o
              WHERE o.tipo = c_tipo AND o.chave_unica = v_chave)
     OR EXISTS (SELECT 1 FROM public.integration_outbox io
                 WHERE io.payload ->> 'idempotency_key' = v_chave) THEN
    RETURN NEW;
  END IF;

  -- Falha aqui nunca bloqueia a OC: vira rastro em evento_publicacao_falha.
  BEGIN
    SELECT s.origem_sistema, s.champions_pedido_id, s.champions_item_id, s.quantidade,
           s.produto_id, s.produto_sku
      INTO v_sol
      FROM public.solicitacoes s
     WHERE s.id = NEW.solicitacao_id;

    SELECT f.singu_company_id::text AS singu_id,
           NULLIF(btrim(f.razao_social), '') AS nome,
           NULLIF(btrim(f.cnpj), '') AS cnpj,
           NULLIF(btrim(f.endereco), '') AS endereco,
           NULLIF(btrim(f.cidade), '') AS cidade,
           NULLIF(btrim(f.estado), '') AS estado,
           NULLIF(btrim(f.cep), '') AS cep,
           NULLIF(btrim(f.telefone), '') AS telefone
      INTO v_forn
      FROM public.fornecedores f WHERE f.id = NEW.fornecedor_id;

    IF v_sol.champions_pedido_id IS NULL THEN v_faltam := v_faltam || 'champions_pedido_id'::text; END IF;
    IF v_sol.champions_item_id IS NULL THEN v_faltam := v_faltam || 'itens.champions_item_id'::text; END IF;
    IF v_forn.singu_id IS NULL THEN v_faltam := v_faltam || 'singu_fornecedor_id'::text; END IF;
    IF NULLIF(btrim(NEW.numero), '') IS NULL THEN v_faltam := v_faltam || 'numero'::text; END IF;
    IF NEW.valor_total IS NULL THEN v_faltam := v_faltam || 'valor_total'::text; END IF;
    IF NEW.data_previsao IS NULL THEN v_faltam := v_faltam || 'previsao_chegada'::text; END IF;

    IF array_length(v_faltam, 1) IS NULL THEN
      -- Itens da OC; cada um leva o pedido e o item do Champions de origem (N2)
      -- e o SKU do produto, unica chave que o Estoki usa para achar o item.
      SELECT jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
               'champions_pedido_id', v_sol.champions_pedido_id::text,
               'champions_item_id', v_sol.champions_item_id::text,
               'supply_pedido_item_id', i.id::text,
               'descricao', i.descricao,
               'quantidade', i.quantidade,
               'unidade', i.unidade,
               'valor_unitario', i.valor_unitario,
               'sku', p.codigo
             )) ORDER BY i.created_at, i.id)
        INTO v_itens
        FROM public.pedido_itens i
        LEFT JOIN public.produtos p ON p.id = i.produto_id
       WHERE i.pedido_id = NEW.id;

      -- OC sem linha em pedido_itens (a maioria hoje): a quantidade comprada
      -- e' a da cotacao vencedora, ou a da solicitacao.
      IF v_itens IS NULL THEN
        SELECT c.quantidade, c.valor_unitario INTO v_cot
          FROM public.cotacoes c WHERE c.id = NEW.cotacao_id;
        IF COALESCE(v_cot.quantidade, v_sol.quantidade) IS NOT NULL THEN
          v_itens := jsonb_build_array(jsonb_strip_nulls(jsonb_build_object(
            'champions_pedido_id', v_sol.champions_pedido_id::text,
            'champions_item_id', v_sol.champions_item_id::text,
            'quantidade', COALESCE(v_cot.quantidade, v_sol.quantidade),
            'valor_unitario', v_cot.valor_unitario,
            'sku', COALESCE(NULLIF(btrim(v_sol.produto_sku), ''),
                            (SELECT p.codigo FROM public.produtos p WHERE p.id = v_sol.produto_id))
          )));
        END IF;
      END IF;

      IF v_itens IS NULL OR EXISTS (SELECT 1 FROM jsonb_array_elements(v_itens) e
                                     WHERE NOT (e.value ? 'quantidade')) THEN
        v_faltam := v_faltam || 'itens.quantidade'::text;
      END IF;
      -- Sem SKU o Estoki recusaria o lote inteiro: fica aqui como dado faltando.
      IF v_itens IS NOT NULL AND NOT EXISTS (SELECT 1 FROM jsonb_array_elements(v_itens) e
                                              WHERE e.value ? 'sku') THEN
        v_faltam := v_faltam || 'itens.sku'::text;
      END IF;
    END IF;

    IF array_length(v_faltam, 1) IS NOT NULL THEN
      v_motivo := 'contrato_incompleto:' || array_to_string(v_faltam, ',');
      INSERT INTO public.evento_publicacao_falha (tipo, chave_negocio, origem, motivo)
      VALUES (c_tipo, v_chave, 'supply', v_motivo);
      INSERT INTO public.system_alerts (tenant_id, alert_type, severity, title, description, source, metadata)
      VALUES (NEW.tenant_id, 'compra_emitida_nao_publicada', 'MEDIUM',
              'OC ' || COALESCE(NEW.numero, NEW.id::text) || ' sem compra.emitida',
              'A OC foi emitida e o evento nao saiu: ' || v_motivo ||
              '. O Estoki nao recebe lote previsto ate o dado ser completado.',
              'publicar_compra_emitida',
              jsonb_build_object('pedido_id', NEW.id, 'numero', NEW.numero,
                                 'solicitacao_id', NEW.solicitacao_id, 'motivo', v_motivo));
      RETURN NEW;
    END IF;

    -- A rota sai de `evento_destinos`: o mesmo fato vai para todo destino ativo
    -- que assina compra.emitida, e nao mais so para o Estoki.
    PERFORM public.eventos_publicar(
      p_tipo        => c_tipo,
      p_origem      => 'supply',
      p_chave_unica => v_chave,
      p_ids         => jsonb_build_object(
        'supply_pedido_compra_id', NEW.id::text,
        'champions_pedido_id', v_sol.champions_pedido_id::text,
        'champions_item_id', v_sol.champions_item_id::text,
        'singu_fornecedor_id', v_forn.singu_id
      ),
      p_dados       => jsonb_strip_nulls(jsonb_build_object(
        'numero', NEW.numero,
        'valor_total', NEW.valor_total,
        -- data_previsao e' data local (Brasil): meia-noite de Sao Paulo.
        'previsao_chegada', to_jsonb(NEW.data_previsao::timestamp AT TIME ZONE 'America/Sao_Paulo'),
        'moeda', COALESCE(NULLIF(btrim(NEW.moeda), ''), NULLIF(btrim(NEW.currency), '')),
        'itens', v_itens,
        -- De onde sai a carga: o Loggi abre a coleta com estes campos.
        'fornecedor_nome', v_forn.nome,
        'fornecedor_cnpj', v_forn.cnpj,
        'endereco_coleta', v_forn.endereco,
        'cidade', v_forn.cidade,
        'estado', v_forn.estado,
        'cep', v_forn.cep,
        'contato_telefone', v_forn.telefone
      ))
    );
  EXCEPTION WHEN OTHERS THEN
    -- Erro de verdade (banco, extensao, dado corrompido): nao fingir sucesso. O
    -- motivo legivel so chega a quem chamou se a transacao sobreviver; por isso
    -- o RAISE carrega o texto do erro original.
    RAISE WARNING 'compra.emitida falhou para a OC %: %', NEW.numero, SQLERRM;
    RAISE;
  END;

  RETURN NEW;
END;
$fn$;

REVOKE ALL ON FUNCTION public.publicar_compra_emitida() FROM PUBLIC, anon, authenticated;

-- Prova -----------------------------------------------------------------------
DO $$
DECLARE
  v_fonte text := pg_get_functiondef('public.publicar_compra_emitida()'::regprocedure);
BEGIN
  IF strpos(v_fonte, 'public.eventos_publicar(') = 0
     OR strpos(v_fonte, 'INSERT INTO public.integration_outbox') > 0 THEN
    RAISE EXCEPTION 'compra.emitida: publicar_compra_emitida ainda nao publica pela outbox do kit';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_proc p, unnest(p.proconfig) c
                  WHERE p.oid = 'public.publicar_compra_emitida()'::regprocedure
                    AND p.prosecdef AND c LIKE 'search_path=%') THEN
    RAISE EXCEPTION 'compra.emitida: publicar_compra_emitida sem SECURITY DEFINER ou search_path';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_trigger t
                  WHERE t.tgrelid = 'public.pedidos'::regclass
                    AND t.tgname = 'a2_publica_compra_emitida' AND NOT t.tgisinternal
                    AND (t.tgtype & 4) <> 0) THEN
    RAISE EXCEPTION 'compra.emitida: gatilho a2_publica_compra_emitida nao pega INSERT';
  END IF;
  IF (SELECT count(*) FROM public.evento_destinos WHERE nome IN ('loggi', 'singu')) <> 2 THEN
    RAISE EXCEPTION 'compra.emitida: destinos loggi e singu ausentes';
  END IF;
END $$;
