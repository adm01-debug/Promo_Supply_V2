# Resgate de trabalho de agentes encontrado em bancos Docker orfaos

Estes arquivos **nao sao migrations** e **nao devem ser aplicados automaticamente**.
Cada `.sql` traz a definicao (DDL) de objetos que existiam em bancos de teste criados por agentes
(volumes Docker orfaos) e que **nao apareciam em nenhuma migration** deste repositorio nem de outro.

Foram preservados aqui para nao se perder nada antes da limpeza desses volumes. Muitos itens sao
sondas descartaveis (`dbg*`, `trg1`, `nova3`...). Outros podem ser trabalho real; revisar e, se for o
caso, transformar em migration propria.

Backup completo (esquema + dados logicos de todos os bancos auditados): `D:\Backups\docker-db-dumps-20261221`.

| Arquivo (hash do esquema) | Bancos que o continham | Objetos |
|---|---|---|
| `162776fcf9b3.sql` | 1 | FUNCTION:funcao_nao_aprovada |
| `37119a67c007.sql` | 1 | TRIGGER:trg_auto_calculate_delivery_penalty |
| `61df9507cd6d.sql` | 1 | FUNCTION:_seed_hotspot |
| `6a2ea99301e6.sql` | 1 | FUNCTION:nova_sem_aprovacao, FUNCTION:f_antiga |
| `6fdb04d875e4.sql` | 1 | TRIGGER:trg_a, TRIGGER:trg_b |
| `754fee2d136a.sql` | 1 | FUNCTION:aplicar_espelho_singu_old |
| `a006adf5d1ea.sql` | 1 | TRIGGER:trg_budget_pedido, TRIGGER:trg_budget_solicitacao, TRIGGER:trg_budget_pagamento |
