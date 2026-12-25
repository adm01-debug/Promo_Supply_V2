# Spill em disco: causa raiz fechada

**Data:** 25/12/2026 · **Projeto:** `lmypcdfsrgfftzhxawao` (Promo Supply V2)
**Alerta:** `temp_file_spill` (MEDIUM, disparando várias vezes por dia)

## Resposta curta

O banco derrama **~2,77 MB a cada ciclo do `postgres_exporter`** — o agente de
integridade da **infraestrutura do Supabase** (usuário `supabase_admin`), não o
nosso código. Não é corrigível pela nossa configuração: a sessão é de terceiro.

O alarme estava certo ao medir e **errado ao diagnosticar**: a mensagem mandava
"aumentar work_mem", caminho que nunca acharia nada.

## Como cheguei lá

### 1. O health scan estava inocentado desde o início

Medi os **21 scanners** do `run_all_health_scans` com `explain (analyze)`:
**0 MB de temp** no total, 1 s de execução. Nem o `run_all_health_scans`
inteiro (315 ms) derrama. O `scan_temp_files_spill` só *lê* os contadores.

### 2. O ritmo tem uma assinatura exata

Amostrando `pg_stat_database` a cada 10–20 s, o crescimento não é contínuo:

```
t+ 20s +0.00MB      t+140s +0.00MB
t+100s +0.00MB      t+160s +0.00MB
t+120s +2.77MB  <=  t+180s +0.00MB
```

**Exatamente 1 arquivo de 2,77 MB por salto, a cada ~120 s.** Um único
arquivo significa **um único sort/hash** — 2,77 MB é o tamanho de *um* trabalho
que não cabe nos 2.184 kB de `work_mem`.

### 3. A estatística esconde o culpado

| Fonte | Temp |
|---|---|
| `pg_stat_database` (real) | **71 GB** |
| `pg_stat_statements` (visto) | **725 MB** |

**99% do temp é invisível à estatística.** Motivo: o exporter conecta como
`supabase_admin`, e o consumo dele não cai no recorte que a view pública mostra.

### 4. A prova fecha na aritmética

As duas consultas pesadas do exporter, medidas por chamada:

| Consulta do exporter | Temp/chamada |
|---|---|
| relatório por role (`rolname AS role` … `pg_stat_statements`) | 1,21 MB |
| relatório de jobs (`row_number() OVER` … `cron.job_run_details`) | 1,43 MB |
| **soma** | **2,64 MB** |

Contra os **2,77 MB** medidos por salto. E o teste em sentido contrário
confirma: rodar a mesma consulta do dashboard **cria exatamente 1 arquivo de
2,77 MB**.

## Por que "aumentar work_mem" nunca ia resolver

A sessão que derrama pertence ao `supabase_admin` / `postgres_exporter`, aberta
pela plataforma. Não temos como injetar `work_mem` nela — o hint antigo levava a
uma investigação sem saída.

## O que foi corrigido

Migration `20270105100000_temp_spill_aponta_a_origem.sql`:

1. **Atribui a origem** — calcula quanto do spill é da infraestrutura
   (assinatura das consultas do exporter) e quanto é da aplicação.
2. **Separa a gravidade** — spill de infraestrutura vira `INFO` (não acionável
   por nós); spill da aplicação segue `MEDIUM`/`HIGH`/`CRITICAL`.
3. **Troca o hint** por um roteiro que leva à causa real
   (`diagnostic_sql` com `rolname` + `temp_blks_written`).
4. **Guarda o `metadata`** com `origem`, `bytes_infra` e `bytes_aplicacao`, para
   que o painel mostre a divisão.

Validada em produção dentro de `begin; … rollback;`: função aplicada,
`postgres_exporter` presente na mensagem, hint antigo removido, bloco `DO $$`
de verificação passou.

## O que NÃO foi feito (e por quê)

- **Desligar as métricas do exporter** — é configuração da plataforma Supabase,
  fora do nosso alcance. `work_mem` global também não se altera por migration.
- **`log_temp_files`** — está em `-1` (desligado). Ligar é decisão de custo em
  produção (todo temp acima do limite vira log), então fica registrado como
  próximo passo, não aplicado.

## Como reconhecer se voltar

`temp_file_snapshots` cresce **~2,3 GB/dia**. Se o alerta voltar como `INFO`
com `origem='infra'`, é o exporter e não há ação nossa. Se voltar como
`MEDIUM`+ com `origem='aplicacao'`, aí sim: rode o `diagnostic_sql` do
`metadata` e olhe o papel.
