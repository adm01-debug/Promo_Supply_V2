\pset pager off
select regexp_replace(
  E'v_pedido_id := nullif(btrim(coalesce(p_ids ->> ''supply_pedido_compra_id'', '''')), ''''))::uuid;',
  E'v_pedido_id := nullif\\(btrim\\(coalesce\\(p_ids ->> ''supply_pedido_compra_id'', ''''\\)\\), ''''\\)\\)::uuid;',
  'XX', 'g');
