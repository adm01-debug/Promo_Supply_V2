-- Leitura read-only: dimensiona o achado PERF-01 (pagina??o de listas).
SELECT 'pagamentos_total' AS metrica, count(*)::text AS valor FROM public.pagamentos
UNION ALL SELECT 'pagamentos_organizacoes_distintas', count(DISTINCT organization_id)::text FROM public.pagamentos
UNION ALL SELECT 'fornecedores_total', count(*)::text FROM public.fornecedores
UNION ALL SELECT 'cotacoes_total', count(*)::text FROM public.cotacoes
UNION ALL SELECT 'devolucoes_total', count(*)::text FROM public.devolucoes
UNION ALL SELECT 'pedidos_total', count(*)::text FROM public.pedidos
UNION ALL SELECT 'solicitacoes_total', count(*)::text FROM public.solicitacoes
UNION ALL SELECT 'pagamentos_pago', count(*)::text FROM public.pagamentos WHERE status = 'pago'
UNION ALL SELECT 'pagamentos_cancelado', count(*)::text FROM public.pagamentos WHERE status = 'cancelado'
UNION ALL SELECT 'pagamentos_pendentes', count(*)::text FROM public.pagamentos WHERE status IN ('pendente','aprovado','agendado','parcial','atrasado')
ORDER BY 1;