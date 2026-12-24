-- Reverte 20261223120000_baseline_secdef_aceita_68_funcoes_do_kit_01931.sql
-- Volta o baseline ao estado anterior (196 assinaturas) e reabre nada: o alerta
-- security_definer_drift resolvido por aquela migration continua resolvido; o
-- proximo scan trimestral volta a acusa-lo, que e o comportamento esperado.
delete from public.security_definer_baseline
 where approved_by = 'owner_authorization_20261223';
insert into public.security_definer_baseline
  (schema_name, function_name, function_signature, approved_by, approved_at, justification)
values (
  'public',
  'eventos_publicar',
  'public.eventos_publicar(p_tipo text, p_origem text, p_dados jsonb, p_ids jsonb, p_chave_unica text)',
  'rollback_20261223', now(),
  'Assinatura de 5 args restaurada pelo rollback; nao existe no catalogo desde o kit 0.19.x.'
);
