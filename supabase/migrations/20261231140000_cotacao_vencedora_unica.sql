-- Uma solicitacao so pode ter UMA cotacao vencedora.
--
-- Defeito medido em producao (23/12/2026): 9 solicitacoes com 2 a 5 linhas de
-- `public.cotacoes` com `selecionada = true` ao mesmo tempo. Nada no banco
-- impedia: a selecao era feita pelo front em dois UPDATE separados (desmarca as
-- outras, depois marca a nova) e, se o primeiro falhasse, o segundo marcava
-- mesmo assim. Com duas vencedoras na mesma solicitacao nao ha resposta para
-- "qual preco vale".
--
-- Esta migration faz duas coisas:
--   1. `public.selecionar_cotacao_vencedora` — os dois UPDATE numa transacao so,
--      para nunca mais ficar pela metade. SECURITY INVOKER: a RLS de `cotacoes`
--      continua valendo para quem chama.
--   2. Indice unico parcial sobre `solicitacao_id` onde `selecionada` e true.
--
-- O indice e criado dentro de um bloco DO com EXCEPTION porque os dados sujos
-- ainda estao em producao: `CREATE UNIQUE INDEX` falharia e derrubaria o apply
-- inteiro no merge. Limpar o dado e decisao do dono, nao desta migration. Se
-- houver duplicidade, a migration emite WARNING com a contagem e segue sem o
-- indice; depois que o dono escolher a vencedora de cada solicitacao, basta
-- reexecutar este arquivo (ele e idempotente) para o indice nascer.

CREATE OR REPLACE FUNCTION public.selecionar_cotacao_vencedora(
  p_cotacao_id uuid,
  p_justificativa text DEFAULT NULL
)
RETURNS integer
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path TO 'public'
AS $fn$
DECLARE
  v_solicitacao uuid;
  v_status text;
  v_desmarcadas integer := 0;
BEGIN
  -- FOR UPDATE: duas selecoes simultaneas na mesma solicitacao serializam aqui
  -- em vez de se atropelarem. A RLS filtra a linha em silencio, por isso o
  -- NOT FOUND tambem cobre "sem permissao".
  SELECT c.solicitacao_id, c.status
    INTO v_solicitacao, v_status
    FROM public.cotacoes c
   WHERE c.id = p_cotacao_id
     FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Cotacao % inexistente ou sem permissao', p_cotacao_id
      USING ERRCODE = 'no_data_found';
  END IF;

  -- `validate_cotacao_status_transition` nao deixa sair de 'expirada': sem esta
  -- recusa, as outras cotacoes seriam desmarcadas e o UPDATE final estouraria.
  IF v_status = 'expirada' THEN
    RAISE EXCEPTION 'Cotacao expirada: renove a validade com o fornecedor antes de selecionar.'
      USING ERRCODE = 'check_violation';
  END IF;

  IF v_solicitacao IS NOT NULL THEN
    UPDATE public.cotacoes c
       SET selecionada = false
     WHERE c.solicitacao_id = v_solicitacao
       AND c.id <> p_cotacao_id
       AND c.selecionada IS TRUE;
    GET DIAGNOSTICS v_desmarcadas = ROW_COUNT;
  END IF;

  UPDATE public.cotacoes c
     SET selecionada = true,
         status = 'aprovada',
         justificativa_selecao = p_justificativa
   WHERE c.id = p_cotacao_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Cotacao % nao gravada: sem permissao de escrita', p_cotacao_id
      USING ERRCODE = 'insufficient_privilege';
  END IF;

  RETURN v_desmarcadas;
END;
$fn$;

COMMENT ON FUNCTION public.selecionar_cotacao_vencedora(uuid, text) IS
  'Marca a cotacao vencedora e desmarca as demais da mesma solicitacao numa transacao unica. SECURITY INVOKER: respeita a RLS de cotacoes.';

REVOKE ALL ON FUNCTION public.selecionar_cotacao_vencedora(uuid, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.selecionar_cotacao_vencedora(uuid, text) TO authenticated;

DO $idx$
DECLARE
  v_duplicadas integer;
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_class c
      JOIN pg_namespace n ON n.oid = c.relnamespace
     WHERE n.nspname = 'public'
       AND c.relname = 'ux_cotacoes_vencedora_por_solicitacao'
  ) THEN
    RAISE NOTICE 'ux_cotacoes_vencedora_por_solicitacao ja existe: nada a fazer.';
    RETURN;
  END IF;

  SELECT count(*) INTO v_duplicadas
    FROM (
      SELECT c.solicitacao_id
        FROM public.cotacoes c
       WHERE c.selecionada IS TRUE
         AND c.solicitacao_id IS NOT NULL
       GROUP BY c.solicitacao_id
      HAVING count(*) > 1
    ) d;

  IF v_duplicadas > 0 THEN
    RAISE WARNING 'INDICE NAO CRIADO: % solicitacao(oes) tem mais de uma cotacao com selecionada = true. Limpar dado e decisao do dono; depois de deixar uma vencedora por solicitacao, reexecute este arquivo para criar ux_cotacoes_vencedora_por_solicitacao.', v_duplicadas;
    RETURN;
  END IF;

  BEGIN
    EXECUTE 'CREATE UNIQUE INDEX ux_cotacoes_vencedora_por_solicitacao '
         || 'ON public.cotacoes (solicitacao_id) '
         || 'WHERE selecionada IS TRUE AND solicitacao_id IS NOT NULL';
  EXCEPTION WHEN unique_violation THEN
    RAISE WARNING 'INDICE NAO CRIADO: o CREATE UNIQUE INDEX bateu em duplicidade de vencedora por solicitacao (dado mudou durante o apply). Limpar dado e decisao do dono; reexecute este arquivo depois.';
  END;
END;
$idx$;

-- Prova do que esta migration muda. O conjunto conferido e exatamente o conjunto
-- alterado: a funcao e seu GRANT, sempre; o indice, so quando nao ha duplicidade.
DO $prova$
DECLARE
  v_duplicadas integer;
  v_indice boolean;
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_proc p
      JOIN pg_namespace n ON n.oid = p.pronamespace
     WHERE n.nspname = 'public'
       AND p.proname = 'selecionar_cotacao_vencedora'
       AND pg_get_function_identity_arguments(p.oid) = 'p_cotacao_id uuid, p_justificativa text'
       AND p.prosecdef IS FALSE
  ) THEN
    RAISE EXCEPTION 'PROVA FALHOU: public.selecionar_cotacao_vencedora(uuid, text) SECURITY INVOKER nao existe.';
  END IF;

  IF NOT has_function_privilege('authenticated', 'public.selecionar_cotacao_vencedora(uuid, text)', 'EXECUTE') THEN
    RAISE EXCEPTION 'PROVA FALHOU: authenticated nao tem EXECUTE em selecionar_cotacao_vencedora.';
  END IF;

  SELECT count(*) INTO v_duplicadas
    FROM (
      SELECT c.solicitacao_id
        FROM public.cotacoes c
       WHERE c.selecionada IS TRUE
         AND c.solicitacao_id IS NOT NULL
       GROUP BY c.solicitacao_id
      HAVING count(*) > 1
    ) d;

  SELECT EXISTS (
    SELECT 1 FROM pg_class c
      JOIN pg_namespace n ON n.oid = c.relnamespace
     WHERE n.nspname = 'public'
       AND c.relname = 'ux_cotacoes_vencedora_por_solicitacao'
  ) INTO v_indice;

  IF v_duplicadas = 0 AND NOT v_indice THEN
    RAISE EXCEPTION 'PROVA FALHOU: sem duplicidade no banco e mesmo assim ux_cotacoes_vencedora_por_solicitacao nao foi criado.';
  END IF;

  IF v_duplicadas > 0 THEN
    RAISE NOTICE 'PROVA OK (parcial): funcao e GRANT no lugar; indice adiado por % solicitacao(oes) com mais de uma vencedora.', v_duplicadas;
  ELSE
    RAISE NOTICE 'PROVA OK: funcao, GRANT e indice unico parcial no lugar.';
  END IF;
END;
$prova$;
