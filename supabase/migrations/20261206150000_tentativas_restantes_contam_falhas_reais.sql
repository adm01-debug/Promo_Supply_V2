-- A tela de login mostrava "N tentativa(s) restante(s)" com um numero que nao
-- descia quando o usuario errava a senha.
--
-- Por que: public.get_email_lockout_status() lia so public.account_lockouts, e
-- essa tabela so e' escrita por public.record_failed_login(), que exige sessao
-- (anon nao tem EXECUTE, de proposito: senao qualquer um trancava a conta de
-- qualquer e-mail com 5 chamadas - ver src/hooks/useAccountLockout.ts:88-91).
-- No login que falha nao existe sessao. Resultado medido em producao em
-- 06/12/2026: uma tentativa errada pela tela devolvia 'remaining_attempts: 5',
-- e devolveria 5 de novo na tentativa seguinte.
--
-- Quem registra a falha anonima e' public.log_login_attempt() (SECURITY DEFINER,
-- com EXECUTE para anon), em public.login_attempts - e e' tambem ela que aplica
-- a protecao real: 5 falhas do mesmo IP em 15 minutos poem o IP em
-- public.blocked_ips por 1 hora.
--
-- Esta migration faz o numero da tela contar a mesma coisa que a protecao real:
-- as falhas dos ultimos 15 minutos para aquele e-mail, pela janela e pelo limite
-- que ja existiam na funcao. Nada mais muda: 'locked' continua vindo de
-- account_lockouts.locked_until, nenhuma escrita nova, nenhum GRANT novo.

create or replace function public.get_email_lockout_status(_email text)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
DECLARE
  v_email text := lower(btrim(coalesce(_email, '')));
  v_rec   RECORD;
  v_attempts integer;
  v_recentes integer;
BEGIN
  IF v_email = '' OR position('@' in v_email) < 2 THEN
    RETURN jsonb_build_object('locked', false, 'remaining_seconds', 0,
                              'attempts', 0, 'remaining_attempts', 5);
  END IF;

  -- Falhas anonimas da janela: e' o que log_login_attempt() grava e o que o
  -- bloqueio por IP conta. Mesma janela de 15 minutos usada abaixo.
  SELECT count(*) INTO v_recentes
    FROM public.login_attempts la
   WHERE la.email = v_email
     AND la.success = false
     AND la.created_at > now() - interval '15 minutes';

  SELECT * INTO v_rec FROM public.account_lockouts WHERE email = v_email;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('locked', false, 'remaining_seconds', 0,
                              'attempts', least(v_recentes, 5),
                              'remaining_attempts', greatest(0, 5 - v_recentes));
  END IF;

  IF v_rec.locked_until IS NOT NULL AND v_rec.locked_until > now() THEN
    RETURN jsonb_build_object(
      'locked', true,
      'remaining_seconds', EXTRACT(EPOCH FROM (v_rec.locked_until - now()))::integer,
      'locked_until', v_rec.locked_until,
      'attempts', 0,
      'remaining_attempts', 0
    );
  END IF;

  v_attempts := CASE
    WHEN v_rec.last_failed_attempt < now() - interval '15 minutes' THEN 0
    ELSE coalesce(v_rec.failed_attempts, 0)
  END;

  -- O maior dos dois: o contador gravado com sessao e as falhas anonimas da
  -- janela. Sem isso o numero da tela ficava parado no que sobrou do ultimo
  -- login bem-sucedido.
  v_attempts := greatest(v_attempts, v_recentes);

  RETURN jsonb_build_object(
    'locked', false,
    'remaining_seconds', 0,
    'attempts', least(v_attempts, 5),
    'remaining_attempts', greatest(0, 5 - v_attempts)
  );
END;
$function$;

do $$
declare
  v_email text := 'prova-migration-20261206150000@example.com';
  v_zero  jsonb;
  v_uma   jsonb;
  v_cinco jsonb;
begin
  v_zero := public.get_email_lockout_status(v_email);

  insert into public.login_attempts (email, ip_address, user_agent, success, failure_reason)
  values (v_email, '203.0.113.9', 'prova-migration', false, 'prova');
  v_uma := public.get_email_lockout_status(v_email);

  insert into public.login_attempts (email, ip_address, user_agent, success, failure_reason)
  select v_email, '203.0.113.9', 'prova-migration', false, 'prova' from generate_series(1, 4);
  v_cinco := public.get_email_lockout_status(v_email);

  delete from public.login_attempts where email = v_email;

  if (v_zero ->> 'remaining_attempts')::int <> 5
     or (v_uma ->> 'remaining_attempts')::int <> 4
     or (v_cinco ->> 'remaining_attempts')::int <> 0
     or (v_cinco ->> 'locked')::boolean is distinct from false then
    raise exception 'contador de tentativas nao desce como esperado: 0=% 1=% 5=%',
      v_zero, v_uma, v_cinco;
  end if;

  raise notice 'tentativas restantes: 5 sem falha, 4 com uma, 0 com cinco';
end $$;
