-- Canal `webhook` de alertas: a UI oferece, o dispatcher implementa, o CHECK recusava.
--
-- `src/pages/admin/AlertSubscriptionsPanel.tsx:86-99` monta a assinatura com
-- `channel = 'webhook'` (com `webhook_url` e `webhook_secret`), e
-- `supabase/functions/alert-dispatcher/index.ts` tem o fan-out de webhook com
-- assinatura HMAC. Mas o CHECK em producao era
--   CHECK (channel = ANY (ARRAY['inapp','email','slack']))
-- entao salvar a assinatura falhava com 23514 e o fan-out era inalcancavel.
--
-- Idempotente: recria o CHECK pelo nome, sem tocar em coluna, RLS ou dado.

ALTER TABLE public.alert_subscriptions
  DROP CONSTRAINT IF EXISTS alert_subscriptions_channel_check;

ALTER TABLE public.alert_subscriptions
  ADD CONSTRAINT alert_subscriptions_channel_check
  CHECK (channel = ANY (ARRAY['inapp'::text, 'email'::text, 'slack'::text, 'webhook'::text]));

DO $prova$
DECLARE
  v_def text;
BEGIN
  SELECT pg_get_constraintdef(c.oid) INTO v_def
    FROM pg_constraint c
    JOIN pg_class t ON t.oid = c.conrelid
    JOIN pg_namespace n ON n.oid = t.relnamespace
   WHERE n.nspname = 'public'
     AND t.relname = 'alert_subscriptions'
     AND c.conname = 'alert_subscriptions_channel_check';

  IF v_def IS NULL THEN
    RAISE EXCEPTION 'alert_subscriptions_channel_check nao existe depois da migration';
  END IF;

  IF v_def NOT LIKE '%webhook%' THEN
    RAISE EXCEPTION 'CHECK recriado sem o canal webhook: %', v_def;
  END IF;

  -- Os canais que ja funcionavam nao podem ter sido perdidos.
  IF v_def NOT LIKE '%inapp%' OR v_def NOT LIKE '%email%' OR v_def NOT LIKE '%slack%' THEN
    RAISE EXCEPTION 'CHECK recriado perdeu canal existente: %', v_def;
  END IF;
END
$prova$;
