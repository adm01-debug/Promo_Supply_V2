CREATE OR REPLACE FUNCTION public.xbz_test_probe()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'extensions'
AS $function$ declare v_status integer; v_error text; v_len integer; begin select r.status_code, r.error_msg into v_status, v_error from net._http_response r where r.id = 140019; select length(r.content) into v_len from net._http_response r where r.id = 140019; return jsonb_build_object('status', v_status, 'error', v_error, 'length', v_len); end; $function$
