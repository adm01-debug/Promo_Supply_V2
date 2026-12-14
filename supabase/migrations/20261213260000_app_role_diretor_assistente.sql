-- DD-135 (decisao do dono, 13/12/2026): funde o nivel "socio" em "diretor" (teto unico
-- da alcada de compras) e adiciona "assistente" como papel abaixo de coordenador.
-- "coordenador" da alcada ja mapeia para o valor existente 'coordinator' do enum.

BEGIN;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_type WHERE typname = 'app_role') THEN
    IF NOT EXISTS (
      SELECT 1 FROM pg_enum e JOIN pg_type t ON e.enumtypid = t.oid
      WHERE t.typname = 'app_role' AND e.enumlabel = 'diretor'
    ) THEN
      ALTER TYPE app_role ADD VALUE 'diretor';
    END IF;
  END IF;
END $$;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_type WHERE typname = 'app_role') THEN
    IF NOT EXISTS (
      SELECT 1 FROM pg_enum e JOIN pg_type t ON e.enumtypid = t.oid
      WHERE t.typname = 'app_role' AND e.enumlabel = 'assistente'
    ) THEN
      ALTER TYPE app_role ADD VALUE 'assistente';
    END IF;
  END IF;
END $$;

COMMIT;

-- Prova (fora da transacao acima: valor novo de enum so e visivel em query apos commit):
DO $$
DECLARE
  tem_diretor boolean;
  tem_assistente boolean;
BEGIN
  SELECT EXISTS (
    SELECT 1 FROM pg_enum e JOIN pg_type t ON e.enumtypid = t.oid
    WHERE t.typname = 'app_role' AND e.enumlabel = 'diretor'
  ) INTO tem_diretor;
  SELECT EXISTS (
    SELECT 1 FROM pg_enum e JOIN pg_type t ON e.enumtypid = t.oid
    WHERE t.typname = 'app_role' AND e.enumlabel = 'assistente'
  ) INTO tem_assistente;
  IF NOT tem_diretor OR NOT tem_assistente THEN
    RAISE EXCEPTION 'migration nao aplicou: diretor=%, assistente=%', tem_diretor, tem_assistente;
  END IF;
  RAISE NOTICE 'app_role agora tem diretor e assistente: ok';
END $$;
