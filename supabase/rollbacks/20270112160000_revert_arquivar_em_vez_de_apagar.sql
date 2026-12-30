-- Desfaz a etapa E181 (arquivar em vez de apagar).
--
-- As colunas e os indices sao removidos; nenhuma linha e apagada. Antes de
-- rodar, confira que nao existe registro arquivado (a lista padrao volta a
-- mostrar tudo, e um arquivado reapareceria sem marcacao):
--
--   select count(*) from public.pedidos where arquivado_em is not null;
--   select count(*) from public.solicitacoes where arquivado_em is not null;

DROP TRIGGER IF EXISTS trg_pedidos_autor_arquivamento ON public.pedidos;
DROP TRIGGER IF EXISTS trg_solicitacoes_autor_arquivamento ON public.solicitacoes;

DROP FUNCTION IF EXISTS public.registrar_autor_do_arquivamento();

DROP INDEX IF EXISTS public.idx_pedidos_abertos;
DROP INDEX IF EXISTS public.idx_solicitacoes_abertas;

ALTER TABLE public.pedidos
  DROP COLUMN IF EXISTS arquivado_em,
  DROP COLUMN IF EXISTS arquivado_por;

ALTER TABLE public.solicitacoes
  DROP COLUMN IF EXISTS arquivado_em,
  DROP COLUMN IF EXISTS arquivado_por;
