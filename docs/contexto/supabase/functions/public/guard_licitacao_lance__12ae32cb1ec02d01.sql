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
$function$
