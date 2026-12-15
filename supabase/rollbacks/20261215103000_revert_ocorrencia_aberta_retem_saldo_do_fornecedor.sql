-- Rollback de 20261215103000_ocorrencia_aberta_retem_saldo_do_fornecedor.sql ([27] / RN-34).
--
-- ATENCAO: apaga as ocorrencias de fornecedor registradas (`pedido_ocorrencias`) e as linhas de
-- `evento_inbox` do tipo `ocorrencia.aberta`. As parcelas retidas continuam retidas em
-- `pagamentos` (o saldo foi retido por uma triagem real e nao volta a sair por rollback); quem
-- for reconferir o saldo usa `pagamentos` + `pedidos.triagem_resumo`. Rodar so com o dono.
--
-- `registrar_triagem_ok` continua existindo (o evento triagem.ok nao pode parar), mas volta ao
-- comportamento da 20261215100000: a guarda de ocorrencia aberta e neutralizada no helper, sem
-- reescrever o corpo da funcao.

DROP FUNCTION IF EXISTS public.fechar_ocorrencia_fornecedor(uuid, text);
DROP FUNCTION IF EXISTS public.registrar_ocorrencia_aberta(uuid, text, timestamptz, jsonb, jsonb);
DROP TABLE IF EXISTS public.pedido_ocorrencias;

CREATE OR REPLACE FUNCTION public.ocorrencias_abertas_do_pedido(p_pedido_id uuid)
RETURNS integer
LANGUAGE sql
STABLE
SET search_path = ''
AS $fn$
  SELECT 0;
$fn$;

-- evento_inbox pertence ao RB-013 (20261210200000), nao a esta migration: apaga so as
-- linhas deste tipo, e so se a tabela ainda existir.
DO $rb$
BEGIN
  IF to_regclass('public.evento_inbox') IS NOT NULL THEN
    DELETE FROM public.evento_inbox WHERE tipo = 'ocorrencia.aberta';
  END IF;
END;
$rb$;