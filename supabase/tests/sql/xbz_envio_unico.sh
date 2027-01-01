#!/usr/bin/env bash
# Prova da E630: pedido e cancelamento na XBZ sem enviar em dobro.
#
# XBZ SIMULADA (nenhuma chamada ao fornecedor) + Postgres DESCART?VEL
# (`pg-descartavel`). O esquema sai das migrations do REPOSITORIO:
#   1. base.sql   -- tabelas do Supply que a trava le + stub minimo do Supabase
#   2. 20260726144435_*.sql -- schema XBZ
#   3. 20270117090000_xbz_envio_reservas_e_compra.sql -- a trava da E630
# O ensaio confere o desfazer da migration 3 e aplica de novo.
#
#   pg-descartavel subir --horas 2 --nome supply-e630 --dono repo/Promo_Supply_V2
#   DATABASE_URL="$(pg-descartavel url supply-e630 | tail -1)" bash supabase/tests/sql/xbz_envio_unico.sh
#   pg-descartavel apagar supply-e630
set -euo pipefail
AQUI="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
RAIZ="$(cd "$AQUI/../../.." && pwd)"
if [ -z "${DATABASE_URL:-}" ]; then
  # Sem DATABASE_URL: sobe um Postgres DESCARTAVEL proprio (como as demais provas SQL do CI).
  if [ -z "${PGBIN:-}" ]; then
    for d in $(ls -d /usr/lib/postgresql/*/bin 2>/dev/null | sort -rV); do
      [ -x "$d/initdb" ] && { PGBIN="$d"; break; }
    done
  fi
  [ -x "${PGBIN:-/nao/existe}/initdb" ] || { echo "sem initdb (defina PGBIN ou DATABASE_URL)"; exit 2; }
  PG_DIR="$(mktemp -d)"
  chmod 711 "$PG_DIR"
  "$PGBIN/initdb" -D "$PG_DIR/dados" -A trust -U postgres >/dev/null
  "$PGBIN/pg_ctl" -D "$PG_DIR/dados" -o "-c listen_addresses='' -c unix_socket_directories='$PG_DIR'" -w -l "$PG_DIR/log" start >/dev/null
  export PATH="$PGBIN:$PATH"
  export DATABASE_URL="postgresql://postgres@/postgres?host=$PG_DIR"
fi
BASE="${E630_BASE_SQL:-$AQUI/xbz_envio_unico.base.sql}"
XBZ="$RAIZ/supabase/migrations/20260726144435_a37d5b86-9ad7-4c72-abcb-fe538eaed177.sql"
MIG="$RAIZ/supabase/migrations/20270117090000_xbz_envio_reservas_e_compra.sql"
ROLLBACK="$RAIZ/supabase/rollbacks/20270117090000_revert_xbz_envio_reservas_e_compra.sql"
TMP="$(mktemp -d)"
trap 'if [ -n "${E630_DEBUG:-}" ]; then mkdir -p "$E630_DEBUG" && cp -r "$TMP/conexoes" "$E630_DEBUG/" 2>/dev/null || true; cp -f "$TMP"/*.log "$E630_DEBUG/" 2>/dev/null || true; fi; rm -rf "$TMP"; if [ -n "${PG_DIR:-}" ]; then "$PGBIN/pg_ctl" -D "$PG_DIR/dados" -m immediate stop >/dev/null 2>&1 || true; rm -rf "$PG_DIR"; fi' EXIT

export PGOPTIONS="-c client_min_messages=warning"
unset T_SQL
psql_() { psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -q "$@"; }
contar() { psql "$DATABASE_URL" -tAc "$1" 2>/dev/null | tr -d ' '; }

echo "--- limpando schemas do ensaio (banco descartavel, nada de producao)"
psql "$DATABASE_URL" -q -v ON_ERROR_STOP=1 <<'SQL'
drop schema if exists public cascade;
drop schema if exists auth cascade;
drop schema if exists extensions cascade;
drop schema if exists security cascade;
drop schema if exists archive cascade;
create schema public;
create schema auth;
create schema extensions;
create schema security;
create schema archive;
drop publication if exists supabase_realtime;
SQL

echo "--- aplicando o esquema base (tabelas do Supply + stub do Supabase)"
psql_ -f "$BASE"

echo "--- aplicando o schema XBZ do repositorio"
# O base ja' traz as tabelas xbz_* (as migrations do repositorio ja foram aplicadas
# nele). Aqui tira so' as que a migration do XBZ recria, para ela rodar de verdade
# do zero neste banco.
psql "$DATABASE_URL" -q -v ON_ERROR_STOP=1 -c "drop table if exists public.xbz_pedido_status_history, public.xbz_pedidos, public.xbz_produtos, public.xbz_produto_fiscal, public.xbz_cores, public.xbz_carrinho_log, public.xbz_credentials cascade" >/dev/null
psql_ -f "$XBZ"

echo "--- aplicando a migration da E630 (a trava)"
psql_ -f "$MIG"
echo "    xbz_envio_reservas: $(contar "select count(*) from information_schema.tables where table_name='xbz_envio_reservas'") | compra_solicitacao_id: $(contar "select count(*) from information_schema.columns where table_name='xbz_pedidos' and column_name='compra_solicitacao_id'")"

echo "--- conferindo o desfazer da migration"
psql_ -f "$ROLLBACK"
echo "    depois do desfazer: xbz_envio_reservas: $(contar "select count(*) from information_schema.tables where table_name='xbz_envio_reservas'") | compra_solicitacao_id: $(contar "select count(*) from information_schema.columns where table_name='xbz_pedidos' and column_name='compra_solicitacao_id'")"
psql_ -f "$MIG"
echo "    reaplicada: xbz_envio_reservas: $(contar "select count(*) from information_schema.tables where table_name='xbz_envio_reservas'")"

# O desfazer nao pode apagar a trava com dado gravado: e' ela que impede pedir a
# mesma compra duas vezes na XBZ. Com reserva ou com vinculo pedido-compra, recusa
# e nao mexe em nada; sem dado, desfaz e o comando e' repetivel.
echo "--- o desfazer recusa quando ha dado da trava"
psql "$DATABASE_URL" -q -v ON_ERROR_STOP=1 -c "insert into public.xbz_pedidos (tenant_id, pedido_numero, compra_solicitacao_id) values ('11111111-1111-4111-8111-111111111111','SEM-RESERVA','CMP-1')" >/dev/null
psql "$DATABASE_URL" -q -v ON_ERROR_STOP=1 -c "insert into public.xbz_envio_reservas (tenant_id, acao, chave, status) values ('11111111-1111-4111-8111-111111111111','gerarPedidos','SEM-RESERVA','enviado')" >/dev/null
if psql_ -f "$ROLLBACK" >/dev/null 2>&1; then
  echo "FALHOU: o desfazer apagou a trava com reserva gravada"; exit 1
fi
echo "    reserva gravada -> desfazer recusado; xbz_envio_reservas: $(contar "select count(*) from information_schema.tables where table_name='xbz_envio_reservas'") | reservas: $(contar "select count(*) from public.xbz_envio_reservas")"
psql "$DATABASE_URL" -q -v ON_ERROR_STOP=1 -c "delete from public.xbz_envio_reservas" >/dev/null
if psql_ -f "$ROLLBACK" >/dev/null 2>&1; then
  echo "FALHOU: o desfazer apagou a trava com vinculo pedido-compra gravado"; exit 1
fi
echo "    vinculo pedido-compra gravado -> desfazer recusado; compra_solicitacao_id: $(contar "select count(*) from information_schema.columns where table_name='xbz_pedidos' and column_name='compra_solicitacao_id'") | vinculos: $(contar "select count(*) from public.xbz_pedidos where compra_solicitacao_id is not null")"
psql "$DATABASE_URL" -q -v ON_ERROR_STOP=1 -c "delete from public.xbz_pedidos where pedido_numero='SEM-RESERVA'" >/dev/null

echo "--- semeando alçada e compras (3 compras distintas)"
cat > "$TMP/SEMEIA.sql" <<'SQL'
insert into public.tenants (id, name, slug, empresa_codigo)
values ('11111111-1111-4111-8111-111111111111', 'Tenant E630', 'tenant-e630', '001'),
       ('22222222-2222-4222-8222-222222222222', 'Tenant E630 outro', 'tenant-e630-2', '002')
on conflict (id) do nothing;
insert into public.solicitacoes (id, item_number, empresa, produto, quantidade, tipo, status, vendedor, papel_compra)
values ('aaaaaaaa-0000-4000-8000-000000000001', 1, 'Promo', 'brinde', 1, 'PE_LISO', 'FORNECEDOR_SELECIONADO', 'e630', 'principal'),
       ('aaaaaaaa-0000-4000-8000-000000000002', 1, 'Promo', 'brinde', 1, 'PE_LISO', 'FORNECEDOR_SELECIONADO', 'e630', 'principal'),
       ('aaaaaaaa-0000-4000-8000-000000000003', 1, 'Promo', 'brinde', 1, 'PE_LISO', 'FORNECEDOR_SELECIONADO', 'e630', 'principal')
on conflict (id) do nothing;
insert into public.user_tenants (user_id, tenant_id, is_default)
values ('33333333-3333-4333-8333-333333333333', '11111111-1111-4111-8111-111111111111', true),
       ('55555555-5555-4555-8555-555555555555', '22222222-2222-4222-8222-222222222222', true)
on conflict do nothing;
insert into public.approval_workflows (solicitacao_id, status, etapa_atual, total_etapas, valor)
values ('aaaaaaaa-0000-4000-8000-000000000001', 'approved', 1, 1, 100),
       ('aaaaaaaa-0000-4000-8000-000000000002', 'approved', 1, 1, 100)
on conflict do nothing;
SQL

echo "--- gerando o arquivo zerar.sql e conferindo o esquema"
ZERAR="$TMP/zerar.sql"
{
  echo "set session_replication_role = replica;"
  psql "$DATABASE_URL" -tAc "select 'truncate table public.'||table_name||' cascade;' from information_schema.tables where table_schema='public' and table_type='BASE TABLE' and table_name not like 'xbz_%'"
  echo "truncate table public.xbz_pedidos, public.xbz_envio_reservas, public.xbz_carrinho_log cascade;"
  echo "set session_replication_role = origin;"
} > "$ZERAR"
rm_() { psql "$DATABASE_URL" -q -v ON_ERROR_STOP=1 -f "$ZERAR" >/dev/null 2>/dev/null; }
reset_() {
  rm_
  psql "$DATABASE_URL" -q -v ON_ERROR_STOP=1 -f "$TMP/SEMEIA.sql" >/dev/null
}
export -f reset_ rm_
export DATABASE_URL TMP
export E630_RESET_CMD='reset_'
export E630_SCHEMA_SQL="$(psql "$DATABASE_URL" -tAc "
  select string_agg(conname || ' ' || pg_get_constraintdef(oid), ' ') from pg_constraint
  where conrelid = 'public.xbz_envio_reservas'::regclass
  union all
  select string_agg(column_name, ' ') from information_schema.columns where table_name = 'xbz_pedidos' and column_name = 'compra_solicitacao_id'
  union all
  select 'CREATE TABLE public.xbz_envio_reservas'")"
echo ""

# --- protocolo com o ensaio -------------------------------------------------
# O ensaio fala com o banco por E630_PSQL: cada ida ao banco e' um psql novo
# (stdin = SQL em E630_SQL, stdout = JSON). `zerar_banco` zera e semeia.
cat > "$TMP/run_psql.sh" <<'SH'
#!/usr/bin/env bash
printf '%s\n' "$E630_SQL" | psql "$DATABASE_URL" -tA -X -q -v ON_ERROR_STOP=0 2>"$E630_ERRO_LOG"
SH
chmod +x "$TMP/run_psql.sh"
cat > "$TMP/zerar_banco.sh" <<'SH'
#!/usr/bin/env bash
set -e
psql "$DATABASE_URL" -q -v ON_ERROR_STOP=1 -f "$E630_ZERAR" 2>/dev/null >/dev/null
psql "$DATABASE_URL" -q -v ON_ERROR_STOP=1 -f "$E630_SEMEIA" 2>/dev/null >/dev/null
SH
chmod +x "$TMP/zerar_banco.sh"
export E630_PSQL="$TMP/run_psql.sh"
export E630_RESET_CMD="$TMP/zerar_banco.sh"
export E630_ERRO_LOG="$TMP/erro.log"
export E630_ZERAR="$ZERAR"
export E630_SEMEIA="$TMP/SEMEIA.sql"

DENO_RC=0
E630_DEBUG="${E630_DEBUG:-}" deno test --allow-net --allow-env --allow-read --allow-sys --allow-run --allow-write \
  "$RAIZ/supabase/functions/_shared/xbz_envio_unico_test.ts" || DENO_RC=$?
if [ -n "${E630_DEBUG:-}" ]; then cp -f "$TMP/erro.log" "$E630_DEBUG/" 2>/dev/null || true; fi
exit ${DENO_RC}