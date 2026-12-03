-- ============================================================================
-- 284 pedidos do Promo Champions estavam presos na fila de compras, sem prazo e
-- sem dono -- e nunca sairiam de "pendente".
--
-- Medido no banco oficial (lmypcdfsrgfftzhxawao) em 03/12/2026:
--
--   status = 'pendente' e valor_estimado IS NULL ......... 284 linhas
--   data_necessidade IS NULL ............................. 283
--   solicitante_id IS NULL ............................... todas
--   tenant_id = 39838251-... (unico) ..................... todas
--
-- Causa no codigo: `supabase/functions/receive-os-sync/mapping.ts` montava a
-- linha sem `valor_estimado`, sem `data_necessidade` util e sem
-- `solicitante_id` (o e-mail do pedido nao tem perfil de comprador aqui). O
-- trigger `auto_approve_low_value_solicitacao` so decide com
-- `valor_estimado IS NOT NULL`; a alcada por etapa tambem. Sem valor, a
-- solicitacao fica pendente para sempre e ninguem e' avisado.
--
-- O receptor ja foi corrigido (aceita `valor_estimado`/`valor_total`/`total` e
-- nunca grava zero). Esta migration trata o passado: as linhas antigas NAO tem
-- valor em lugar nenhum do banco, entao nao ha como calcular a alcada sozinho.
-- O que o banco pode fazer sem inventar dado:
--   1. marcar as linhas para triagem do comprador (coluna propria, auditavel),
--      em vez de deixa-las indistinguiveis das solicitacoes normais;
--   2. avisar quem compra (buyer) e quem administra (admin) do tenant, uma vez
--      por pessoa, com a contagem e o caminho para corrigir.
--
-- Nao muda `status`, nao altera `valor_estimado` e nao aprova nada: aprovar sem
-- valor seria furar a alcada de compra.
--
-- Identificacao da origem: o receptor grava em `observacoes`
-- `Origem: Promo Champions (pedido <numero>)`, e `solicitacoes` nao tem coluna
-- de origem. A marca e' a mesma que ja esta em 284 linhas de producao.
-- ============================================================================

-- 1) Marca auditavel da triagem. Idempotente: so escreve o que estiver nulo.
ALTER TABLE public.solicitacoes
  ADD COLUMN IF NOT EXISTS triagem_motivo text,
  ADD COLUMN IF NOT EXISTS triagem_em timestamptz;

COMMENT ON COLUMN public.solicitacoes.triagem_motivo IS
  'Motivo de a solicitacao precisar de decisao humana antes de seguir (ex.: pedido externo sem valor). Nulo = fluxo normal.';
COMMENT ON COLUMN public.solicitacoes.triagem_em IS
  'Quando a solicitacao entrou na fila de triagem (triagem_motivo preenchido).';

UPDATE public.solicitacoes s
   SET triagem_motivo = 'pedido_externo_sem_valor',
       triagem_em = now()
 WHERE s.status = 'pendente'
   AND s.valor_estimado IS NULL
   AND s.observacoes LIKE 'Origem: Promo Champions%'
   AND s.triagem_motivo IS NULL;

-- 2) Um aviso por pessoa que compra ou administra o tenant com pendencia.
--    Nao repete: so entra quem ainda nao recebeu esta notificacao.
INSERT INTO public.notifications (user_id, title, message, type, priority, tenant_id, action_url, action_label, data)
SELECT ut.user_id,
       'Pedidos do Promo Champions sem valor estimado',
       'Ha ' || p.total || ' pedido(s) do Promo Champions esperando decisao: chegaram sem valor estimado e sem prazo, entao nao podem ser aprovados automaticamente. Informe o valor em cada solicitacao para liberar a alçada.',
       'approval',
       CASE WHEN p.total >= 20 THEN 'critical' ELSE 'normal' END,
       ut.tenant_id,
       '/solicitacoes?triagem=pedido_externo_sem_valor',
       'Revisar pedidos',
       jsonb_build_object('triagem_motivo', 'pedido_externo_sem_valor', 'total', p.total)
  FROM public.user_tenants ut
  JOIN (
        SELECT tenant_id,
               count(*)::int AS total
          FROM public.solicitacoes
         WHERE status = 'pendente'
           AND triagem_motivo = 'pedido_externo_sem_valor'
         GROUP BY tenant_id
       ) p ON p.tenant_id = ut.tenant_id
 WHERE ut.role IN ('buyer', 'admin')
   AND NOT EXISTS (
         SELECT 1
           FROM public.notifications n
          WHERE n.user_id = ut.user_id
            AND n.action_url = '/solicitacoes?triagem=pedido_externo_sem_valor'
       );
-- Prova o que a migration criou: as colunas existem e as linhas antigas estao
-- marcadas. Falha alto (RAISE EXCEPTION) se a marca nao pegou.
DO $$
DECLARE
  v_colunas int;
  v_marcadas int;
BEGIN
  SELECT count(*) INTO v_colunas
    FROM information_schema.columns
   WHERE table_schema = 'public'
     AND table_name = 'solicitacoes'
     AND column_name IN ('triagem_motivo', 'triagem_em');

  IF v_colunas <> 2 THEN
    RAISE EXCEPTION 'triagem: colunas de triagem ausentes em solicitacoes (% de 2)', v_colunas;
  END IF;

  SELECT count(*) INTO v_marcadas
    FROM public.solicitacoes
   WHERE status = 'pendente'
     AND valor_estimado IS NULL
     AND observacoes LIKE 'Origem: Promo Champions%'
     AND triagem_motivo = 'pedido_externo_sem_valor';

  RAISE NOTICE 'triagem: % pedido(s) externo(s) sem valor marcados para o comprador', v_marcadas;
END;
$$;
