-- KPI "Violacoes Bloqueadas" em Workflow & Compliance nao tinha fonte de dado:
-- o motor de workflow recusa a aprovacao que fere SoD
-- (supabase/functions/workflow-engine/index.ts:157) mas nao gravava nada, e o card
-- exibia um "0" literal. Adiciona a acao `block` ao enum para o front registrar a
-- recusa na trilha de auditoria (action_type 'block', entity_type 'configuracao').
--
-- ADD VALUE e aditivo e nao reescreve linha existente. IF NOT EXISTS torna a
-- migration reexecutavel em ambiente que ja tenha o valor.

ALTER TYPE public.audit_action_type ADD VALUE IF NOT EXISTS 'block';
