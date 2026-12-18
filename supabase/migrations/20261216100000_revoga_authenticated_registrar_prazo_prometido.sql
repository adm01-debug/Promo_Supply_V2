-- security_definer_drift (HIGH, aberto desde 15/12) — item 3 do bloco do dono.
--
-- Causa raiz: o projeto tem ALTER DEFAULT PRIVILEGES no schema public que concede
-- EXECUTE a anon e authenticated em TODA funcao criada. Resultado: 43 funcoes
-- SECURITY DEFINER nascem alcancaveis pela API REST. A migration 20261215140000
-- tentou fechar o caso de registrar_prazo_prometido com REVOKE FROM PUBLIC, mas
-- o grant a authenticated nao vem de PUBLIC — vem do default privilege, e escapou.
-- Prova em producao (16/12): acl = "postgres=X/postgres authenticated=X/postgres
-- service_role=X/postgres" e has_function_privilege('authenticated', ...) = true.
--
-- O que o furo permite hoje: o corpo de registrar_prazo_prometido nao tem NENHUMA
-- checagem de auth.uid(), has_role() ou tenant. Qualquer usuario logado de qualquer
-- tenant chama via PostgREST e reescreve pedidos.data_previsao de pedido alheio
-- (indice de atraso do Supply) e grava evento_inbox do tipo pedido.prazo_iniciado.
--
-- Quem chama de verdade: supabase/functions/eventos-inbox/index.ts (linha 113),
-- com service_role. Nao existe chamador de tela. Revogar nao quebra nada.

REVOKE ALL ON FUNCTION public.registrar_prazo_prometido(uuid, text, timestamptz, jsonb, jsonb)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.registrar_prazo_prometido(uuid, text, timestamptz, jsonb, jsonb)
  TO service_role;

-- Prova: se authenticated continuar alcancando a RPC, a migration explode e nao
-- fica pela metade um estado pior que o atual.
DO $$
BEGIN
  IF has_function_privilege('authenticated',
       'public.registrar_prazo_prometido(uuid, text, timestamptz, jsonb, jsonb)', 'EXECUTE') THEN
    RAISE EXCEPTION 'authenticated ainda alcanca registrar_prazo_prometido: revoke nao pegou';
  END IF;
  IF has_function_privilege('anon',
       'public.registrar_prazo_prometido(uuid, text, timestamptz, jsonb, jsonb)', 'EXECUTE') THEN
    RAISE EXCEPTION 'anon ainda alcanca registrar_prazo_prometido: revoke nao pegou';
  END IF;
  IF NOT has_function_privilege('service_role',
       'public.registrar_prazo_prometido(uuid, text, timestamptz, jsonb, jsonb)', 'EXECUTE') THEN
    RAISE EXCEPTION 'service_role perdeu EXECUTE: a edge eventos-inbox quebraria';
  END IF;
END $$;