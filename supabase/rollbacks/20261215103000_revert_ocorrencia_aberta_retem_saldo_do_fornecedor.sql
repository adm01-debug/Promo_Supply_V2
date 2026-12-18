-- Rollback de 20261215103000_ocorrencia_aberta_retem_saldo_do_fornecedor.sql ([27] / RN-34).
--
-- Sem delecao de dado: as ocorrencias de fornecedor ja registradas (`pedido_ocorrencias`) e as
-- linhas de `evento_inbox` do tipo `ocorrencia.aberta` ficam no banco como historico. O que sai
-- e a escrita: as RPCs de abrir/fechar e o gatilho que retem a parcela. A tabela passa a ser
-- somente leitura (authenticated mantem SELECT), para o comprador nao perder o registro do que
-- o Estoki apontou.
--
-- `registrar_triagem_ok` nao e tocada: ela pertence a 20261219120000_triagem_ok_recusa_sem_aprovar_oc
-- e o rollback dela e proprio (20261219120000_revert_...). Rodar so com o dono.

DROP TRIGGER IF EXISTS pedido_ocorrencias_segura_parcela ON public.pedido_ocorrencias;
DROP FUNCTION IF EXISTS public.pedido_ocorrencias_segura_parcela();
DROP FUNCTION IF EXISTS public.fechar_ocorrencia_fornecedor(uuid, text);
DROP FUNCTION IF EXISTS public.registrar_ocorrencia_aberta(uuid, text, timestamptz, jsonb, jsonb);

CREATE OR REPLACE FUNCTION public.ocorrencias_abertas_do_pedido(p_pedido_id uuid)
RETURNS integer
LANGUAGE sql
STABLE
SET search_path = ''
AS $fn$
  SELECT 0;
$fn$;

DO $rb$
BEGIN
  IF to_regclass('public.pedido_ocorrencias') IS NOT NULL THEN
    REVOKE ALL ON public.pedido_ocorrencias FROM anon, authenticated;
    GRANT SELECT ON public.pedido_ocorrencias TO authenticated;
  END IF;
END;
$rb$;
