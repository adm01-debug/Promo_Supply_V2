-- ============================================================================
-- QA-087: a trava que impede ordem de compra sem solicitacao aprovada nunca
-- dispara.
--
-- Causa raiz: `guard_pedido_exige_solicitacao_aprovada()` e SECURITY DEFINER,
-- entao dentro dela `current_user` e o OWNER da funcao (postgres), nunca
-- `authenticated`. A primeira guarda do corpo e
--
--     IF current_user NOT IN ('authenticated', 'anon') THEN RETURN NEW; END IF;
--
-- que portanto e SEMPRE verdadeira: todo INSERT em `public.pedidos` sai pela
-- porta de "escrita de sistema" e a verificacao de status da solicitacao jamais
-- roda. A trava existe no catalogo (trigger `a1_guard_pedido_exige_solicitacao_
-- aprovada` ativo) e nao tem efeito nenhum.
--
-- Por que nao virar SECURITY INVOKER: o corpo le `public.solicitacoes`. Como
-- INVOKER a leitura passa a obedecer a RLS do chamador, e um comprador que nao
-- enxerga a solicitacao receberia "Solicitacao nao encontrada" (23503) no lugar
-- da mensagem certa -- trocaria um falso-negativo por um falso-positivo.
--
-- Correcao: continua DEFINER (leitura confiavel), mas o papel passa a vir do
-- JWT da requisicao via `auth.role()`, com `current_user` so como fallback para
-- quando nao existe JWT (psql, migration, cron). Mesmo padrao de
-- `20261128160000_lockout_servidor_guarda.sql:34`.
--
-- Semantica preservada de proposito: requisicao `service_role` (edge function
-- com a chave de servico) continua passando sem checagem, como no corpo
-- original. Este arquivo so faz a checagem valer para quem vem pela API como
-- usuario autenticado -- que e o caminho do front.
-- ============================================================================

CREATE OR REPLACE FUNCTION public.guard_pedido_exige_solicitacao_aprovada()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_status TEXT;
  v_papel  TEXT;
BEGIN
  IF NEW.solicitacao_id IS NULL THEN
    RETURN NEW;
  END IF;

  -- auth.role() le request.jwt.claims. A definicao oficial do Supabase protege o
  -- cast com nullif, mas se ela for substituida por uma versao que estoura sem
  -- JWT, um erro aqui bloquearia TODA escrita em pedidos. O bloco abaixo cai em
  -- current_user nesse caso -- que para requisicao da API ainda e
  -- 'authenticated', entao a checagem continua valendo onde importa.
  BEGIN
    v_papel := coalesce(auth.role(), current_user);
  EXCEPTION WHEN others THEN
    v_papel := current_user;
  END;

  -- Escrita de sistema (psql, migration, cron, service_role) passa; usuario que
  -- vem pela API (authenticated/anon) e verificado.
  IF v_papel NOT IN ('authenticated', 'anon') THEN
    RETURN NEW;
  END IF;

  SELECT s.status INTO v_status
  FROM public.solicitacoes s
  WHERE s.id = NEW.solicitacao_id;

  IF v_status IS NULL THEN
    RAISE EXCEPTION 'Solicitacao % nao encontrada para a ordem de compra', NEW.solicitacao_id
      USING ERRCODE = '23503';
  END IF;

  IF v_status NOT IN ('aprovada', 'em_andamento') THEN
    RAISE EXCEPTION 'Ordem de compra exige solicitacao aprovada (solicitacao % esta em %)',
      NEW.solicitacao_id, v_status
      USING ERRCODE = '42501';
  END IF;

  RETURN NEW;
END;
$function$;

COMMENT ON FUNCTION public.guard_pedido_exige_solicitacao_aprovada() IS
  'QA-087: recusa INSERT em pedidos quando a solicitacao nao esta aprovada/em_andamento. '
  'O papel vem de auth.role() porque current_user, dentro de SECURITY DEFINER, e sempre o owner.';
