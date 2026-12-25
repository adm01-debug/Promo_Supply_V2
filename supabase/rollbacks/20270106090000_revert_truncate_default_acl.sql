-- Reversao de `20270106090000_truncate_fora_do_default_acl.sql`.
--
-- ATENCAO: reverter REABRE o buraco. `TRUNCATE` nao passa por RLS, entao voltar
-- o default do schema `public` a conceder `TRUNCATE` para `authenticated`/`anon`
-- deixa qualquer usuario logado esvaziar tabela nova. So reverta se esta trava
-- estiver quebrando algo de forma comprovada, e com autorizacao explicita.

begin;

alter default privileges for role postgres in schema public
  grant truncate on tables to authenticated;

commit;