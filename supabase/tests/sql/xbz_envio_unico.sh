#!/usr/bin/env bash
# Prova da E630: pedido e cancelamento na XBZ sem enviar em dobro.
#
# XBZ SIMULADA (nenhuma chamada ao fornecedor) + Postgres DESCART?VEL
# (`pg-descartavel`). O esquema sai das migrations do REPOSITORIO:
#   1. base.sql   -- esquema ja montado neste banco pelo passo 1 do ensaio
#                    (tabelas do Supply que a trava le: solicitacoes,
#                    approval_workflows, tenants)  + stub minimo do Supabase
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
: "${DATABASE_URL:?defina DATABASE_URL com o banco descart?vel (pg-descartavel url <nome>)}"
BASE="${E630_BASE_SQL:-$AQUI/xbz_envio_unico.base.sql}"
XBZ="$RAIZ/supabase/migrations/20260726144435_a37d5b86-9ad7-4c72-abcb-fe538eaed177.sql"
MIG="$RAIZ/supabase/migrations/20270117090000_xbz_envio_reservas_e_compra.sql"
ROLLBACK="$RAIZ/supabase/rollbacks/20270117090000_revert_xbz_envio_reservas_e_compra.sql"
PGBIN="${PGBIN:-/usr/lib/postgresql/17/bin}"
TMP="$(mktemp -d)"
trap 'if [ -n "${E630_DEBUG:-}" ]; then mkdir -p "$E630_DEBUG" && cp -r "$TMP/conexoes" "$E630_DEBUG/" 2>/dev/null || true; fi; rm -rf "$TMP"' EXIT

psql_() { psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -q "$@"; }
export PGOPTIONS="-c client_min_messages=warning"
contar() { psql "$DATABASE_URL" -tAc "$1" | tr -d ' '; }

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
       ('33333333-3333-4333-8333-333333333333', '22222222-2222-4222-8222-222222222222', false)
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
  echo "set session_replication_role = origin;"
} > "$ZERAR"
rm_() { psql "$DATABASE_URL" -q -v ON_ERROR_STOP=1 -f "$ZERAR" >/dev/null; }
reset_() {
  rm_
  psql "$DATABASE_URL" -q -v ON_ERROR_STOP=1 -f "$TMP/SEMEIA.sql" >/dev/null
  if [ -n "${T_SQL:-}" ]; then
    printf '%s\n' "$T_SQL" | psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -q -t -A
  fi
}
export -f reset_
export -f rm_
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

# O ensaio fala com o banco por CONEXOES: cada `novoBanco()` e' uma conexao
# propria. Elas rodam UMA POR VEZ, cada uma sobre um banco zerado, ate o
# `fecharConexoes()` do caso de teste. O deno so' escreve ped-<id>.sql e marca
# ok-<id>; quem zera o banco, aplica o SQL e devolve o JSON de cada leitura
# (leitura-<id>-<n>.txt) e' o laco abaixo.
CONEXOES="$TMP/conexoes"
mkdir -p "$CONEXOES"
export CONEXOES
export E630_CONEXAO=1

aplica_comando() {
  local chave="$1"
  psql "$DATABASE_URL" -v ON_ERROR_STOP=0 -f "$CONEXOES/ped-$chave.sql" > "$CONEXOES/saida-$chave.txt" 2> "$CONEXOES/erro-$chave.txt" || true
  python3 - "$CONEXOES/saida-$chave.txt" "$CONEXOES/leitura-$chave" <<'PYPY'
import sys, json
saida, prefixo = sys.argv[1], sys.argv[2]
linhas = open(saida, encoding="utf-8", errors="replace").read().splitlines()
n = 0
for l in linhas:
    l = l.strip()
    if l.startswith("[") or l.startswith("{"):
        try:
            v = json.loads(l)
        except Exception:
            continue
        open(f"{prefixo}-{n}.txt", "w", encoding="utf-8").write(json.dumps(v))
        n += 1
PYPY
  return 0
}

espera_conexoes() {
  local zerado="" arq chave id
  while true; do
    for arq in $(ls "$CONEXOES"/ped-*.sql 2>/dev/null); do
      chave="${arq##*/ped-}"; chave="${chave%.sql}"
      id="${chave%-*}"
      [ -f "$CONEXOES/aplicada-$chave" ] && continue
      # O banco e' zerado uma vez por "sessao": uma sessao e' uma conexao so' ou o
      # par de conexoes de uma corrida (abertas juntas em `novoBanco`). O deno marca
      # `fim-<id>` quando ABRE a conexao seguinte, ou seja, quando a anterior ja'
      # terminou; enquanto ela nao terminou, o banco e' o mesmo (e' o que permite a
      # corrida de duas conexoes disputar a mesma linha). Cada id e' zerado no
      # maximo uma vez; id novo com a sessao ainda viva e' a outra perna da corrida.
      if [ "$id" != "$zerado" ]; then
        local anterior="" md=""
        local prev="" _a
        # descobre se E' uma sessao nova: existe fim-* de um id menor cuja sessao nao zerou ainda
        if [ -f "$CONEXOES/reset-$id" ]; then
          :
        fi
        # zera a sessao: a primeira conexao de uma sessao nova e' a que nao tem
        # nenhuma conexao viva anterior sem `fim`.
        local vivo=""
        for _a in $(ls "$CONEXOES"/fim-* 2>/dev/null); do
          prev="${_a##*/fim-}"
          if [ -f "$CONEXOES/sessao-$prev" ]; then vivo="$prev"; fi
        done
        if [ -z "$vivo" ]; then
          reset_
          md="nova"
        fi
        : > "$CONEXOES/sessao-$id"
        zerado="$id"
      fi
      aplica_comando "$chave"
      : > "$CONEXOES/aplicada-$chave"
    done
    if [ -f "$CONEXOES/pronto" ]; then
      return 0
    fi
    sleep 0.01
  done
}

espera_conexoes &
HARNESS_BG=$!

DENO_RC=0
deno test --allow-net --allow-env --allow-read --allow-sys --allow-run --allow-write \
  "$RAIZ/supabase/functions/_shared/xbz_envio_unico_test.ts" || DENO_RC=$?
touch "$CONEXOES/pronto"
wait "$HARNESS_BG" 2>/dev/null || true
exit ${DENO_RC}
