-- Reverte 20261207230000: apaga `public.check_login_access`.
--
-- ATENCAO: depois disto, bloqueio de IP e geo-restricao voltam a NAO barrar
-- login nenhum -- as telas de /seguranca voltam a ser decorativas. O front
-- tolera a ausencia da funcao (trata erro de RPC como "libera"), entao o login
-- continua funcionando.

DROP FUNCTION IF EXISTS public.check_login_access(text);
