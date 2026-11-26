SELECT
  (SELECT count(*) FROM solicitacoes WHERE data_necessidade IS NULL) AS sol_data_nula,
  (SELECT count(*) FROM solicitacoes WHERE valor_estimado IS NULL) AS sol_valor_nulo,
  (SELECT count(*) FROM solicitacoes WHERE departamento IS NULL) AS sol_departamento_nulo,
  (SELECT count(*) FROM pedidos WHERE fornecedor_id IS NULL) AS ped_fornecedor_nulo,
  (SELECT string_agg(DISTINCT tipo, ',' ORDER BY tipo) FROM solicitacoes) AS sol_tipos,
  (SELECT count(*) FROM solicitacoes) AS sol_total,
  (SELECT count(*) FROM pedidos) AS ped_total;
