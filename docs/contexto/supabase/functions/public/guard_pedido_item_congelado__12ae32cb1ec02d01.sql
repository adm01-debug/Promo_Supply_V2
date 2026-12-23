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
$function$
