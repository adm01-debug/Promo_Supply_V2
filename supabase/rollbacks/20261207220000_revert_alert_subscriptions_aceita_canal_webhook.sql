-- Reverte 20261207220000: volta o CHECK de `alert_subscriptions.channel` a
-- aceitar so inapp/email/slack.
--
-- ATENCAO: se existir alguma assinatura gravada com `channel = 'webhook'`, o
-- ADD CONSTRAINT falha (23514) e nada e revertido. Nesse caso decida com o dono
-- o que fazer com essas linhas ANTES de rodar este arquivo -- este script nao
-- apaga dado por conta propria.

ALTER TABLE public.alert_subscriptions
  DROP CONSTRAINT IF EXISTS alert_subscriptions_channel_check;

ALTER TABLE public.alert_subscriptions
  ADD CONSTRAINT alert_subscriptions_channel_check
  CHECK (channel = ANY (ARRAY['inapp'::text, 'email'::text, 'slack'::text]));
