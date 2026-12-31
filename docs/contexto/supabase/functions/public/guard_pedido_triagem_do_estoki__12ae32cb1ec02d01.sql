CREATE OR REPLACE FUNCTION public.guard_pedido_triagem_do_estoki()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare
  c_campos constant text[] := array['triagem_resumo', 'triagem_ok_em', 'encerrada_em', 'encerrada_por',
                                    'encerramento_motivo', 'quantidade_final', 'valor_devido', 'compra_retrato',
                                    'quantidade_base', 'devolvidas_descontadas', 'valor_encerramento', 'encerramento_triagens'];
  v_campo text;
begin
  if coalesce(nullif(current_setting('request.jwt.claim.role', true), ''),
              nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'role', '') in ('authenticated', 'anon') then
    foreach v_campo in array c_campos loop
      if to_jsonb(new) -> v_campo is distinct from (case when tg_op = 'UPDATE' then to_jsonb(old) -> v_campo else 'null'::jsonb end) then
        raise exception 'A triagem e o encerramento da compra não podem ser alterados à mão no Supply.' using errcode = '42501';
      end if;
    end loop;
  end if;
  return new;
end;
$function$
