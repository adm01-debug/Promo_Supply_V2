-- Desfaz 20261220090000: tira as 4 RPCs de tela da fila de eventos, o indice da FK de
-- outbox_entregas e volta a view evento_fila_saude para security definer (estado anterior).
-- O baseline de SECURITY DEFINER tambem perde as 4 assinaturas, senao sobra registro de
-- funcao que nao existe mais.

DROP FUNCTION IF EXISTS public.admin_fila_eventos_saude();
DROP FUNCTION IF EXISTS public.admin_fila_eventos_travadas(integer);
DROP FUNCTION IF EXISTS public.admin_fila_eventos_reenfileirar(uuid, text);
DROP FUNCTION IF EXISTS public.admin_outbox_reenfileirar(uuid);

DROP INDEX IF EXISTS public.idx_outbox_entregas_destino;

ALTER VIEW public.evento_fila_saude RESET (security_invoker);

DELETE FROM public.security_definer_baseline
 WHERE function_signature IN (
   'public.admin_fila_eventos_saude()',
   'public.admin_fila_eventos_travadas(p_limite integer)',
   'public.admin_fila_eventos_reenfileirar(p_evento_id uuid, p_destino text)',
   'public.admin_outbox_reenfileirar(p_id uuid)'
 );
