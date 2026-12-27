# Views


## public.evento_fila_motivos (view)

| campo | valor |
|---|---|
| owner | postgres |
| security_invoker | sim |
| opções | security_invoker=true |
| depende de | public.evento_inbox, public.evento_inbox_erros, public.evento_publicacao_falha, public.outbox_entregas |
| populada | n/a |
| comentário |  |


```sql
SELECT 'sem_destino'::text AS motivo,
    NULL::text AS destino,
    count(*) AS quantidade,
    min(f.criado_em) AS mais_antiga
   FROM evento_publicacao_falha f
  WHERE f.motivo = 'sem_destino'::text AND f.republicado_em IS NULL
  GROUP BY 'sem_destino'::text
UNION ALL
 SELECT 'entrega_morta'::text AS motivo,
    e.destino,
    count(*) AS quantidade,
    min(e.proxima_tentativa_em) AS mais_antiga
   FROM outbox_entregas e
  WHERE e.status = 'morto'::text
  GROUP BY e.destino
UNION ALL
 SELECT 'entrega_com_erro'::text AS motivo,
    e.destino,
    count(*) AS quantidade,
    min(e.proxima_tentativa_em) AS mais_antiga
   FROM outbox_entregas e
  WHERE e.status = 'erro'::text
  GROUP BY e.destino
UNION ALL
 SELECT 'inbox_com_erro'::text AS motivo,
    NULL::text AS destino,
    count(*) AS quantidade,
    min(x.primeiro_em) AS mais_antiga
   FROM evento_inbox_erros x
  WHERE x.resolvido_em IS NULL
 HAVING count(*) > 0
UNION ALL
 SELECT 'sem_tratador'::text AS motivo,
    NULL::text AS destino,
    count(*) AS quantidade,
    min(i.recebido_em) AS mais_antiga
   FROM evento_inbox i
  WHERE i.processado_em IS NULL AND i.motivo = 'sem_tratador'::text
 HAVING count(*) > 0;
```

## public.evento_fila_saude (view)

| campo | valor |
|---|---|
| owner | postgres |
| security_invoker | sim |
| opções | security_invoker=true |
| depende de | public.evento_destinos, public.evento_publicacao_falha, public.outbox, public.outbox_entregas |
| populada | n/a |
| comentário |  |


```sql
SELECT d.nome AS destino,
    d.ativo,
    count(*) FILTER (WHERE e.status = 'pendente'::text) AS pendentes,
    count(*) FILTER (WHERE (e.status = ANY (ARRAY['erro'::text, 'enviando'::text])) AND e.ultimo_erro IS NOT NULL) AS com_erro,
    count(*) FILTER (WHERE e.status = 'morto'::text) AS mortos,
    ( SELECT count(*) AS count
           FROM evento_publicacao_falha f
          WHERE f.motivo = 'sem_destino'::text AND f.republicado_em IS NULL) AS sem_destino,
    COALESCE(round(EXTRACT(epoch FROM now() - min(o.ocorrido_em) FILTER (WHERE e.status = ANY (ARRAY['pendente'::text, 'erro'::text, 'enviando'::text]))) / 60.0, 2), 0::numeric) AS idade_minutos
   FROM evento_destinos d
     LEFT JOIN outbox_entregas e ON e.destino = d.nome
     LEFT JOIN outbox o ON o.evento_id = e.evento_id
  GROUP BY d.nome, d.ativo;
```

## public.evento_inbox_sem_tratador (view)

| campo | valor |
|---|---|
| owner | postgres |
| security_invoker | sim |
| opções | security_invoker=true |
| depende de | public.evento_inbox, public.evento_inbox_erros |
| populada | n/a |
| comentário |  |


```sql
SELECT tipo,
    origem,
    count(*) AS quantidade,
    min(recebido_em) AS mais_antigo,
    max(recebido_em) AS mais_recente
   FROM evento_inbox i
  WHERE processado_em IS NULL AND (motivo = 'sem_tratador'::text OR (EXISTS ( SELECT 1
           FROM evento_inbox_erros x
          WHERE x.evento_id = i.evento_id AND x.resolvido_em IS NULL AND x.erro ~~ 'tipo_nao_tratado%'::text)))
  GROUP BY tipo, origem;
```

## public.evento_rota_entrada (view)

| campo | valor |
|---|---|
| owner | postgres |
| security_invoker | sim |
| opções | security_invoker=true |
| depende de | public.evento_inbox |
| populada | n/a |
| comentário |  |


```sql
SELECT origem,
    max(recebido_em) AS ultimo_teste_recebido_em,
    count(*) AS testes_recebidos
   FROM evento_inbox i
  WHERE tipo = 'kit.rota.teste'::text
  GROUP BY origem;
```

## public.evento_rota_saude (view)

| campo | valor |
|---|---|
| owner | postgres |
| security_invoker | sim |
| opções | security_invoker=true |
| depende de | public.evento_destinos, public.outbox, public.outbox_entregas |
| populada | n/a |
| comentário |  |


```sql
SELECT d.nome AS destino,
    d.ativo,
        CASE
            WHEN NOT d.ativo THEN 'desligado'::text
            WHEN t.status IS NULL THEN 'sem_teste'::text
            WHEN t.status = 'entregue'::text THEN 'ok'::text
            WHEN (t.status = ANY (ARRAY['pendente'::text, 'enviando'::text])) AND t.ultimo_erro IS NULL THEN 'aguardando'::text
            ELSE 'falhando'::text
        END AS situacao,
    t.pedido_em AS ultimo_teste_em,
    t.status AS ultimo_teste_status,
    t.entregue_em AS ultimo_teste_entregue_em,
    t.ultimo_erro AS ultimo_teste_erro,
    r.ultima_entrega_real_em
   FROM evento_destinos d
     LEFT JOIN LATERAL ( SELECT o.ocorrido_em AS pedido_em,
            e.status,
            e.entregue_em,
            e.ultimo_erro
           FROM outbox_entregas e
             JOIN outbox o ON o.evento_id = e.evento_id
          WHERE e.destino = d.nome AND o.tipo = 'kit.rota.teste'::text
          ORDER BY o.ocorrido_em DESC
         LIMIT 1) t ON true
     LEFT JOIN LATERAL ( SELECT max(e.entregue_em) AS ultima_entrega_real_em
           FROM outbox_entregas e
             JOIN outbox o ON o.evento_id = e.evento_id
          WHERE e.destino = d.nome AND e.status = 'entregue'::text AND o.tipo <> 'kit.rota.teste'::text) r ON true;
```

## public.mv_dashboard_kpis (materialized)

| campo | valor |
|---|---|
| owner | postgres |
| security_invoker | n/a |
| opções |  |
| depende de | public.pedidos |
| populada | sim |
| comentário |  |


```sql
SELECT tenant_id,
    date_trunc('day'::text, created_at)::date AS dia,
    count(*) AS total_pedidos,
    COALESCE(sum(valor_total), 0::numeric) AS valor_total,
    COALESCE(avg(valor_total), 0::numeric) AS ticket_medio,
    count(DISTINCT fornecedor_id) AS fornecedores_unicos,
    count(*) FILTER (WHERE status = 'entregue'::text) AS pedidos_entregues,
    count(*) FILTER (WHERE status = 'cancelado'::text) AS pedidos_cancelados
   FROM pedidos p
  WHERE created_at >= (now() - '2 years'::interval)
  GROUP BY tenant_id, (date_trunc('day'::text, created_at)::date);
```

## public.prazo_aceite_por_fornecedor (view)

| campo | valor |
|---|---|
| owner | postgres |
| security_invoker | sim |
| opções | security_invoker=true |
| depende de | public.fornecedores, public.pedidos |
| populada | n/a |
| comentário | Porta de leitura do Supply para a politica de prazo (fase 3): aceite do fornecedor medido de triagem_ok_em ate producao_inicio_em (origem aceite_fornecedor), em horas corridas, por fornecedor e tenant. amostras=0 nao aparece; o consumidor usa o tempo padrao e marca estimativa. Dias uteis sao convertidos pelo motor da politica com o calendario do DP. |


```sql
WITH aceites AS (
         SELECT p.fornecedor_id,
            p.tenant_id,
            p.producao_inicio_em AS aceite_em,
            EXTRACT(epoch FROM p.producao_inicio_em - COALESCE(p.triagem_ok_em, p.created_at)) / 3600.0 AS horas
           FROM pedidos p
          WHERE p.producao_inicio_em IS NOT NULL AND p.producao_inicio_origem = 'aceite_fornecedor'::text AND p.fornecedor_id IS NOT NULL AND p.producao_inicio_em >= COALESCE(p.triagem_ok_em, p.created_at)
        )
 SELECT a.fornecedor_id,
    COALESCE(f.nome_fantasia, f.razao_social) AS fornecedor_nome,
    a.tenant_id,
    count(*) AS amostras,
    round(avg(a.horas), 2) AS aceite_medio_horas,
    round(percentile_cont(0.5::double precision) WITHIN GROUP (ORDER BY (a.horas::double precision))::numeric, 2) AS aceite_mediano_horas,
    round(min(a.horas), 2) AS aceite_minimo_horas,
    round(max(a.horas), 2) AS aceite_maximo_horas,
    min(a.aceite_em) AS primeiro_aceite_em,
    max(a.aceite_em) AS ultimo_aceite_em
   FROM aceites a
     LEFT JOIN fornecedores f ON f.id = a.fornecedor_id
  GROUP BY a.fornecedor_id, (COALESCE(f.nome_fantasia, f.razao_social)), a.tenant_id;
```

## public.supplier_compliance_summary (view)

| campo | valor |
|---|---|
| owner | postgres |
| security_invoker | sim |
| opções | security_invoker=true |
| depende de | public.contract_penalties, public.contracts, public.fornecedores, public.receiving_checklists, public.supplier_bonifications |
| populada | n/a |
| comentário |  |


```sql
SELECT f.id AS fornecedor_id,
    f.razao_social,
    f.status,
    f.avaliacao,
    COALESCE(cp_agg.penalty_count, 0::bigint) AS penalty_count,
    COALESCE(cp_agg.total_penalty_value, 0::numeric) AS total_penalty_value,
    COALESCE(rc_agg.avg_quality_score, 0::numeric) AS avg_quality_score,
    COALESCE(sb_agg.bonus_count, 0::bigint) AS bonus_count,
    COALESCE(sb_agg.total_bonus_value, 0::numeric) AS total_bonus_value
   FROM fornecedores f
     LEFT JOIN LATERAL ( SELECT count(*) AS penalty_count,
            COALESCE(sum(cp.penalty_value), 0::numeric) AS total_penalty_value
           FROM contract_penalties cp
             JOIN contracts c ON c.id = cp.contract_id
          WHERE c.supplier_id = f.id) cp_agg ON true
     LEFT JOIN LATERAL ( SELECT avg(rc.overall_score) AS avg_quality_score
           FROM receiving_checklists rc
          WHERE rc.fornecedor_id = f.id) rc_agg ON true
     LEFT JOIN LATERAL ( SELECT count(*) AS bonus_count,
            COALESCE(sum(sb.value_percent), 0::numeric) AS total_bonus_value
           FROM supplier_bonifications sb
          WHERE sb.fornecedor_id = f.id) sb_agg ON true;
```

## public.tarefa_inbox_sem_tratador (view)

| campo | valor |
|---|---|
| owner | postgres |
| security_invoker | sim |
| opções | security_invoker=true |
| depende de | public.evento_inbox, public.tarefa_inbox |
| populada | n/a |
| comentário |  |


```sql
SELECT tipo,
    origem,
    count(*) AS quantidade,
    min(recebido_em) AS mais_antigo,
    max(recebido_em) AS mais_recente
   FROM tarefa_inbox i
  WHERE processado_em IS NULL AND (resultado ->> 'sem_tratador'::text) = 'true'::text AND NOT (EXISTS ( SELECT 1
           FROM evento_inbox e
          WHERE e.evento_id = i.evento_id AND e.processado_em IS NOT NULL))
  GROUP BY tipo, origem;
```

## public.v_fornecedores_ativos (view)

| campo | valor |
|---|---|
| owner | postgres |
| security_invoker | sim |
| opções | security_invoker=true |
| depende de | public.fornecedores |
| populada | n/a |
| comentário | Fornecedores ativos para seletores: espelhados do Singu + avulsos sem CNPJ. |


```sql
SELECT id,
    codigo,
    razao_social,
    nome_fantasia,
    cnpj,
    email,
    telefone,
    endereco,
    cidade,
    estado,
    cep,
    website,
    segmento,
    tipo,
    avaliacao,
    prazo_medio_entrega,
    origem,
    singu_company_id,
    singu_sincronizado_em,
    organization_id,
    tenant_id
   FROM fornecedores f
  WHERE status = 'ativo'::text;
```

## public.v_produtos_ativos (view)

| campo | valor |
|---|---|
| owner | postgres |
| security_invoker | sim |
| opções | security_invoker=true |
| depende de | public.categorias, public.produtos |
| populada | n/a |
| comentário | Produtos ativos com nome da categoria. Base dos seletores de compra. |


```sql
SELECT p.id,
    p.organization_id,
    p.codigo,
    p.nome,
    p.descricao,
    p.unidade,
    p.categoria_id,
    c.nome AS categoria_nome,
    p.preco_medio,
    p.preco_referencia,
    p.ultimo_preco,
    p.estoque_minimo,
    p.codigo_unspsc,
    p.codigo_cnae,
    p.codigo_ncm,
    p.imagem_url,
    p.tags,
    p.fornecedor_preferencial_id,
    p.ativo,
    p.gifts_product_id,
    p.origem,
    p.gifts_sincronizado_em,
    p.created_at,
    p.updated_at
   FROM produtos p
     LEFT JOIN categorias c ON c.id = p.categoria_id
  WHERE p.ativo IS DISTINCT FROM false;
```

## public.v_system_health_overview (view)

| campo | valor |
|---|---|
| owner | postgres |
| security_invoker | sim |
| opções | security_invoker=on |
| depende de | public.system_alerts |
| populada | n/a |
| comentário |  |


```sql
SELECT alert_type,
    severity,
    count(*) AS total_open,
    count(*) FILTER (WHERE created_at > (now() - '24:00:00'::interval)) AS last_24h,
    count(*) FILTER (WHERE created_at > (now() - '01:00:00'::interval)) AS last_1h,
    min(created_at) AS oldest_open,
    max(created_at) AS most_recent
   FROM system_alerts
  WHERE resolved_at IS NULL
  GROUP BY alert_type, severity
  ORDER BY (
        CASE severity
            WHEN 'EMERGENCY'::text THEN 1
            WHEN 'CRITICAL'::text THEN 2
            WHEN 'HIGH'::text THEN 3
            WHEN 'MEDIUM'::text THEN 4
            WHEN 'INFO'::text THEN 5
            ELSE 6
        END), (count(*)) DESC;
```

## public.vw_chaves_sem_dono (view)

| campo | valor |
|---|---|
| owner | postgres |
| security_invoker | não |
| opções |  |
| depende de |  |
| populada | n/a |
| comentário | E039: relatório do rombo de chaves — por tabela declarada, quantos registros não têm a chave do dono. |


```sql
SELECT tabela,
    entidade,
    coluna,
    dono,
    sem_chave,
    total,
        CASE
            WHEN total = 0 THEN 0::numeric
            ELSE round(100.0 * sem_chave::numeric / total::numeric, 2)
        END AS pct_sem_chave
   FROM chaves_sem_dono() chaves_sem_dono(tabela, entidade, coluna, dono, sem_chave, total);
```
