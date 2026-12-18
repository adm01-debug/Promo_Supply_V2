-- Rollback de 20261216100000: devolve EXECUTE a authenticated em
-- registrar_prazo_prometido.
--
-- ATENCAO: isso REABRE o furo de seguranca (authenticated reescreve
-- pedidos.data_previsao de qualquer tenant, sem checagem no corpo). So use se
-- alguma tela passar a chamar a RPC direto — nesse caso, antes disso, coloque
-- guarda de auth.uid() + has_role() + tenant dentro da funcao.

GRANT EXECUTE ON FUNCTION public.registrar_prazo_prometido(uuid, text, timestamptz, jsonb, jsonb)
  TO authenticated;