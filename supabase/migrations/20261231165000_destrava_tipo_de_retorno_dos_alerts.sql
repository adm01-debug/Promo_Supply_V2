-- 20261231165000_destrava_tipo_de_retorno_dos_alerts.sql
--
-- Por que existe: a 20261231170000 nunca aplicou em producao. Ela faz
-- `create or replace` de duas funcoes com colunas de retorno diferentes das que existem
-- no banco, e o Postgres recusa (SQLSTATE 42P13, "cannot change return type of existing
-- function"). Medido em producao (lmypcdfsrgfftzhxawao) em 24/12/2026:
--
--   funcao                       no banco                          na 20261231170000
--   alerts_mttr_by_type          7 colunas (ate max_minutes)       5 colunas
--   alerts_severity_timeseries   (day, severity, cnt)              (dia, severity, total)
--
-- Como a 170000 esta no ledger fechado e nao pode ser editada, esta migration roda ANTES
-- dela (versao menor) e remove as duas funcoes, para o `create or replace` de la virar
-- criacao. Nenhum objeto depende delas (pg_depend = 0, medido). O formato que o painel
-- usa volta na 20261231175000, que roda logo depois da 170000.
--
-- Idempotente: `drop ... if exists`.

drop function if exists public.alerts_mttr_by_type(integer);
drop function if exists public.alerts_severity_timeseries(integer);
