-- Desfaz 20270111090000_xbz_api_write. A escrita na XBZ volta a falhar na edge
-- como "nao enviada"; a leitura (pg_net) nao muda. O DROP EXTENSION vai sem
-- CASCADE: se outra coisa passou a depender de `http`, ele recusa.
DROP FUNCTION IF EXISTS public.xbz_api_write(text, text, text);

DELETE FROM public.security_definer_baseline
 WHERE function_signature = 'public.xbz_api_write(_metodo text, _url text, _corpo text)';

DROP EXTENSION IF EXISTS http;
