-- ==================================================================
-- Higiene de FKs apontada pelo scanner de saude (fk_missing_cascade LOW,
-- alerta aberto em 11/12 22:17): as duas chaves estrangeiras de
-- `public.produto_personalizacoes` estao com ON UPDATE/ON DELETE implicito
-- (confupdtype/confdeltype = 'a').
--
-- A #1064 (20261213001000_higiene_fk_e_updated_at.sql) fechou o nivel MEDIUM
-- e o trigger de updated_at, mas nao tocou nestas duas: o LOW sobrou.
--
-- Estado medido em producao antes da migration: 15960 linhas, 0 orfa (nem em
-- organizations nem em produtos), 0 organization_id nulo, RLS ativa com 1
-- policy -- entao o ALTER TABLE revalida sem risco.
--
-- Politica:
--   organization_id (aceita nulo) -> RESTRICT: a personalizacao e' dado de
--     tenant; SET NULL a transformaria em linha "global" e mudaria o publico
--     dela em silencio. Exclusao de organization com personalizacao falha alto.
--   produto_id (obrigatoria)     -> CASCADE: personalizacao nao existe sem o
--     produto; quando o espelho Gifts remove o produto, o detalhe vai junto.
-- ==================================================================

ALTER TABLE public.produto_personalizacoes
  DROP CONSTRAINT IF EXISTS produto_personalizacoes_organization_id_fkey,
  ADD CONSTRAINT produto_personalizacoes_organization_id_fkey
    FOREIGN KEY (organization_id) REFERENCES public.organizations(id)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE public.produto_personalizacoes
  DROP CONSTRAINT IF EXISTS produto_personalizacoes_produto_id_fkey,
  ADD CONSTRAINT produto_personalizacoes_produto_id_fkey
    FOREIGN KEY (produto_id) REFERENCES public.produtos(id)
    ON UPDATE CASCADE ON DELETE CASCADE;

-- Prova: nenhuma das duas pode ficar com acao implicita ('a').
DO $prova$
DECLARE
  v_falta text;
BEGIN
  SELECT string_agg(c.conname || ' upd=' || c.confupdtype::text || ' del=' || c.confdeltype::text, ', ')
    INTO v_falta
    FROM pg_constraint c
    JOIN pg_namespace n ON n.oid = c.connamespace
   WHERE n.nspname = 'public'
     AND c.conname IN (
       'produto_personalizacoes_organization_id_fkey',
       'produto_personalizacoes_produto_id_fkey')
     AND (c.confupdtype = 'a' OR c.confdeltype = 'a');

  IF v_falta IS NOT NULL THEN
    RAISE EXCEPTION 'PROVA FALHOU | FK de produto_personalizacoes sem acao explicita: %', v_falta;
  END IF;

  RAISE NOTICE 'OK | produto_personalizacoes: organizations=% e produtos=% com acao explicita',
    (SELECT confdeltype::text FROM pg_constraint
      WHERE conname = 'produto_personalizacoes_organization_id_fkey'),
    (SELECT confdeltype::text FROM pg_constraint
      WHERE conname = 'produto_personalizacoes_produto_id_fkey');
END;
$prova$;
