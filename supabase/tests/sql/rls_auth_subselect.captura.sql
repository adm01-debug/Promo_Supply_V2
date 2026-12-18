-- Fotografa o que CADA usuario enxerga sob RLS. Roda antes e depois da migration; o
-- harness exige saida identica -- e' a prova de que embrulhar auth.* nao mudou o sentido
-- de nenhuma policy.
\pset tuples_only on
\pset format unaligned
\pset fieldsep '|'

SET ROLE authenticated;

SELECT set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', false),
       set_config('request.jwt.claim.email', 'u1@teste.local', false);
SELECT 'u1' AS quem, 'sessoes' AS tabela, count(*) FROM public.sessoes
UNION ALL SELECT 'u1', 'delegacoes', count(*) FROM public.delegacoes
UNION ALL SELECT 'u1', 'regras', count(*) FROM public.regras
UNION ALL SELECT 'u1', 'etapas', count(*) FROM public.etapas
UNION ALL SELECT 'u1', 'travas', count(*) FROM public.travas
ORDER BY 2;

SELECT set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', false),
       set_config('request.jwt.claim.email', 'u2@teste.local', false);
SELECT 'u2' AS quem, 'sessoes' AS tabela, count(*) FROM public.sessoes
UNION ALL SELECT 'u2', 'delegacoes', count(*) FROM public.delegacoes
UNION ALL SELECT 'u2', 'regras', count(*) FROM public.regras
UNION ALL SELECT 'u2', 'etapas', count(*) FROM public.etapas
UNION ALL SELECT 'u2', 'travas', count(*) FROM public.travas
ORDER BY 2;

SELECT set_config('request.jwt.claim.sub', '33333333-3333-3333-3333-333333333333', false),
       set_config('request.jwt.claim.email', 'u3@teste.local', false);
SELECT 'u3' AS quem, 'sessoes' AS tabela, count(*) FROM public.sessoes
UNION ALL SELECT 'u3', 'delegacoes', count(*) FROM public.delegacoes
UNION ALL SELECT 'u3', 'regras', count(*) FROM public.regras
UNION ALL SELECT 'u3', 'etapas', count(*) FROM public.etapas
UNION ALL SELECT 'u3', 'travas', count(*) FROM public.travas
ORDER BY 2;

-- Sem sessao (anon logado como authenticated sem claim) nao enxerga nada.
SELECT set_config('request.jwt.claim.sub', '', false), set_config('request.jwt.claim.email', '', false);
SELECT 'sem_sessao' AS quem, 'sessoes' AS tabela, count(*) FROM public.sessoes
UNION ALL SELECT 'sem_sessao', 'delegacoes', count(*) FROM public.delegacoes
UNION ALL SELECT 'sem_sessao', 'travas', count(*) FROM public.travas
ORDER BY 2;

-- Escrita: WITH CHECK continua barrando sessao de outra pessoa. Dentro de transacao
-- desfeita, para a foto de contagem nao mudar entre as duas rodadas.
RESET ROLE;
BEGIN;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', true);
SELECT 'escrita_alheia' AS quem, public.prova_escrita('11111111-1111-1111-1111-111111111111') AS r;
SELECT 'escrita_propria' AS quem, public.prova_escrita('22222222-2222-2222-2222-222222222222') AS r;
ROLLBACK;
