-- ============================================================================
-- MIGRATION: devolve EXECUTE de public.fx_convert ao front logado
--
-- Causa: a 20261112171300_secdef_revoga_anon.sql classificou
-- `public.fx_convert(numeric,character,character,date)` no grupo "(c) sem
-- chamador no front" (linha 110) e rodou
-- `REVOKE EXECUTE ... FROM PUBLIC, anon, authenticated`, mantendo so
-- service_role. Na data (12/11/2026) a classificacao estava certa.
--
-- Um mes depois, em 13/12/2026, entrou a tela /admin/cambio
-- (src/pages/admin/CambioCotacoes.tsx), e o botao "Converter" chama
-- `supabase.rpc("fx_convert", ...)` direto do navegador
-- (CambioCotacoes.tsx:138-143), como `authenticated`. Sem o EXECUTE a chamada
-- volta 42501 "permission denied for function fx_convert": a conversao de teste
-- da tela de cambio nunca funcionou em producao.
--
-- Por que authenticated e seguro aqui: fx_convert e STABLE e so faz aritmetica
-- sobre `public.exchange_rates`, que ja tem a policy
-- `exchange_rates_authenticated_read` (SELECT, roles authenticated, USING true).
-- Quem pode executar a funcao ja podia ler as mesmas taxas por SELECT; o GRANT
-- nao abre dado novo. anon e PUBLIC seguem de fora.
--
-- Idempotente: GRANT/REVOKE repetidos nao falham.
-- Rollback: supabase/rollbacks/20261220180000_revert_fx_convert_volta_ao_front.sql
-- ============================================================================

-- anon e PUBLIC continuam sem executar (reafirma o estado que a 20261112171300
-- deixou, caso algum default privilege volte a conceder).
REVOKE EXECUTE ON FUNCTION public.fx_convert(numeric, character, character, date) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.fx_convert(numeric, character, character, date) TO authenticated;
GRANT EXECUTE ON FUNCTION public.fx_convert(numeric, character, character, date) TO service_role;

COMMENT ON FUNCTION public.fx_convert(numeric, character, character, date) IS
  'Converte _amount de _from para _to pela ultima taxa de exchange_rates ate _date. '
  'EXECUTE para authenticated porque a tela /admin/cambio a chama do navegador '
  '(src/pages/admin/CambioCotacoes.tsx); exchange_rates ja e legivel por authenticated '
  '(policy exchange_rates_authenticated_read). anon nao executa.';

-- Prova do que esta migration deixou no banco.
DO $$
DECLARE
  v_auth boolean;
  v_anon boolean;
  v_srv  boolean;
BEGIN
  SELECT has_function_privilege('authenticated', 'public.fx_convert(numeric,character,character,date)', 'EXECUTE'),
         has_function_privilege('anon',          'public.fx_convert(numeric,character,character,date)', 'EXECUTE'),
         has_function_privilege('service_role',  'public.fx_convert(numeric,character,character,date)', 'EXECUTE')
    INTO v_auth, v_anon, v_srv;

  IF NOT v_auth THEN
    RAISE EXCEPTION 'fx_convert: authenticated continua sem EXECUTE — a tela /admin/cambio seguiria em 42501';
  END IF;
  IF v_anon THEN
    RAISE EXCEPTION 'fx_convert: anon ganhou EXECUTE — nao e isso que esta migration quer';
  END IF;
  IF NOT v_srv THEN
    RAISE EXCEPTION 'fx_convert: service_role perdeu EXECUTE';
  END IF;

  RAISE NOTICE 'fx_convert: EXECUTE para authenticated e service_role; anon de fora.';
END
$$;
