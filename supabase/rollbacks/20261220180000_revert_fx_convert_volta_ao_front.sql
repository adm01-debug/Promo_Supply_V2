-- Reverte 20261220180000: tira o EXECUTE de authenticated em public.fx_convert,
-- voltando ao estado que a 20261112171300_secdef_revoga_anon.sql deixou
-- (so service_role).
--
-- Atencao: com isto o botao "Converter" da tela /admin/cambio volta a falhar com
-- 42501 (src/pages/admin/CambioCotacoes.tsx:138). So reverta junto com a remocao
-- daquela chamada no front.
REVOKE EXECUTE ON FUNCTION public.fx_convert(numeric, character, character, date) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.fx_convert(numeric, character, character, date) TO service_role;

COMMENT ON FUNCTION public.fx_convert(numeric, character, character, date) IS NULL;
