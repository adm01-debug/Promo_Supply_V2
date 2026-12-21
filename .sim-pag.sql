\set ON_ERROR_STOP on
select public.registrar_pagamento_efetuado(
  'dddddddd-dddd-dddd-dddd-dddddddddddd'::uuid, 'finance', now(),
  '{"supply_pedido_compra_id":"88888888-8888-8888-8888-888888888888","supply_pagamento_id":"cccccccc-cccc-cccc-cccc-cccccccccccc"}'::jsonb,
  '{"idempotency_key":"pagamento.efetuado:88888888-8888-8888-8888-888888888888:1","parcela":1,"total_parcelas":2,"valor":500,"valor_solicitado":500,"data_pagamento":"2026-12-21","meio":"pix"}'::jsonb
) as r1;
select public.registrar_pagamento_efetuado(
  'dddddddd-dddd-dddd-dddd-dddddddddddd'::uuid, 'finance', now(),
  '{"supply_pedido_compra_id":"88888888-8888-8888-8888-888888888888","supply_pagamento_id":"cccccccc-cccc-cccc-cccc-cccccccccccc"}'::jsonb,
  '{"idempotency_key":"pagamento.efetuado:88888888-8888-8888-8888-888888888888:1","parcela":1,"total_parcelas":2,"valor":500,"valor_solicitado":500,"data_pagamento":"2026-12-21","meio":"pix"}'::jsonb
) as r2;
select tipo, titulo, responsavel_id, status, prazo, round(extract(epoch from (prazo - now()))/3600,1) as horas_ate_prazo, chave_idempotencia, origem_evento from public.tarefas order by created_at;
