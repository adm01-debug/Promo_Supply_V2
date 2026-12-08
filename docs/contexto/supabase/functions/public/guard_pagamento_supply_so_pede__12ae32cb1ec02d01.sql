CREATE OR REPLACE FUNCTION public.guard_pagamento_supply_so_pede()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
DECLARE
  -- Mesmo calculo do auth.role() de producao, sem depender da versao dele.
  v_papel text := COALESCE(
    NULLIF(current_setting('request.jwt.claim.role', true), ''),
    NULLIF(current_setting('request.jwt.claims', true), '')::jsonb ->> 'role',
    ''
  );
  c_msg constant text := 'Aprovar, agendar e pagar fornecedor é do Financeiro (Promo Finance). O Supply só pede o pagamento.';
BEGIN
  -- So sessao de usuario e barrada. service_role (recebedor do Finance) e
  -- sessao sem JWT (cron, migration, gatilho de sistema) passam.
  IF v_papel NOT IN ('authenticated', 'anon') THEN
    RETURN COALESCE(NEW, OLD);
  END IF;

  IF TG_OP = 'DELETE' THEN
    IF OLD.idempotency_key IS NOT NULL THEN
      RAISE EXCEPTION 'Parcela % já pedida ao Financeiro não pode ser excluída pelo Supply.', OLD.idempotency_key
        USING ERRCODE = '42501';
    END IF;
    RETURN OLD;
  END IF;

  IF TG_OP = 'INSERT' THEN
    IF NEW.status IS DISTINCT FROM 'pendente'
       OR COALESCE(NEW.valor_pago, 0) <> 0
       OR NEW.data_pagamento IS NOT NULL
       OR NEW.aprovador_id IS NOT NULL
       OR NEW.data_aprovacao IS NOT NULL
       OR NEW.data_agendamento IS NOT NULL
       OR NEW.comprovante_url IS NOT NULL THEN
      RAISE EXCEPTION '%', c_msg USING ERRCODE = '42501';
    END IF;
    RETURN NEW;
  END IF;

  -- UPDATE
  IF OLD.idempotency_key IS NOT NULL
     AND (to_jsonb(NEW) - 'updated_at') IS DISTINCT FROM (to_jsonb(OLD) - 'updated_at') THEN
    RAISE EXCEPTION 'Parcela % já pedida ao Financeiro: só o Financeiro altera.', OLD.idempotency_key
      USING ERRCODE = '42501';
  END IF;

  IF (NEW.status IS DISTINCT FROM OLD.status AND NEW.status IN ('aprovado', 'agendado', 'pago', 'parcial'))
     OR NEW.valor_pago IS DISTINCT FROM OLD.valor_pago
     OR NEW.data_pagamento IS DISTINCT FROM OLD.data_pagamento
     OR NEW.aprovador_id IS DISTINCT FROM OLD.aprovador_id
     OR NEW.data_aprovacao IS DISTINCT FROM OLD.data_aprovacao
     OR NEW.data_agendamento IS DISTINCT FROM OLD.data_agendamento
     OR NEW.comprovante_url IS DISTINCT FROM OLD.comprovante_url THEN
    RAISE EXCEPTION '%', c_msg USING ERRCODE = '42501';
  END IF;

  RETURN NEW;
END;
$function$
