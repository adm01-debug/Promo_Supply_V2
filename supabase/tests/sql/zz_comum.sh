#!/usr/bin/env bash
# Prova permanente da 20270112090000 (item fora do catalogo, E709), em Postgres
# DESCARTAVEL, com o kit de eventos, o motor de tarefas e a E076 de verdade. Aplica a
# migration duas vezes e confere: um pedido por revisao, a tarefa abre e fecha com o
# desfecho, so Compras responde, a resposta sai para o Gifts e a cotacao respondida nao se
# apaga. Nunca aponta para o banco de verdade.
set -euo pipefail

RAIZ="$(cd "$(dirname "${BASH_SOURCE[0]}")/../../.." && pwd)"
PGBIN="${PGBIN:-$(ls -d /usr/lib/postgresql/*/bin 2>/dev/null | sort -V | tail -1)}"
for bin in initdb pg_ctl psql; do
  [ -x "$PGBIN/$bin" ] || { echo "ERRO: $PGBIN/$bin nao encontrado (defina PGBIN)." >&2; exit 2; }
done

TMP="$(mktemp -d)"
PORTA="$(( 55000 + (RANDOM % 1000) ))"
cleanup() {
  "$PGBIN/pg_ctl" -D "$TMP/dados" -m immediate stop >/dev/null 2>&1 || true
  rm -rf "$TMP"
}
trap cleanup EXIT
"$PGBIN/initdb" -D "$TMP/dados" -U postgres --no-sync >/dev/null 2>&1
"$PGBIN/pg_ctl" -D "$TMP/dados" -l "$TMP/log" \
  -o "-c listen_addresses='' -c unix_socket_directories='$TMP' -p $PORTA" start >/dev/null
psql_() { PGOPTIONS='-c client_min_messages=error' "$PGBIN/psql" -h "$TMP" -p "$PORTA" -U postgres -d postgres -v ON_ERROR_STOP=1 -q "$@"; }
aplicar_() { { echo 'set session authorization aplicador;'; cat "$1"; } | psql_ -f -; }
psql_ -c "create role aplicador nosuperuser; grant postgres to aplicador; grant create on schema public to aplicador"

MIGS="$RAIZ/supabase/migrations"
DIR="$RAIZ/supabase/tests/sql"
psql_ -c "create schema if not exists cron"
psql_ -f "$DIR/e076_tarefas_compras.stub.sql"
psql_ -f "$MIGS/20261211160000_promo_eventos.sql"
psql_ -f "$MIGS/20261221100000_promo_tarefas_modelo.sql"
# A E076 espera este gatilho (ver e076_tarefas_compras.sh).
psql_ <<'SQL'
create function public.publicar_compra_emitida() returns trigger language plpgsql as 'begin return new; end';
create trigger a2_publica_compra_emitida after insert or update of status on public.pedidos
 for each row execute function public.publicar_compra_emitida();
SQL
psql_ -f "$MIGS/20261221213000_compra_emitida_pela_outbox_do_kit.sql"
psql_ -f "$MIGS/20261222120000_promo_tarefas_supply_compras.sql"
psql_ -f "$DIR/cotacao_fora_do_catalogo.stub.sql"
aplicar_ "$MIGS/20270112090000_cotacao_de_item_fora_do_catalogo.sql"
aplicar_ "$MIGS/20270112090000_cotacao_de_item_fora_do_catalogo.sql"
psql_ -f "$DIR/cotacao_fora_do_catalogo.test.sql"
# Destino da resposta: nasce desligado, reaplicar nao duplica e a volta nao apaga a linha.
aplicar_ "$MIGS/20270112100000_destino_gifts_desligado.sql"
aplicar_ "$MIGS/20270112100000_destino_gifts_desligado.sql"
aplicar_ "$RAIZ/supabase/rollbacks/20270112100000_revert_destino_gifts_desligado.sql"
[ "$(psql_ -tAc "select count(*) || ' ' || bool_or(ativo) from public.evento_destinos where nome = 'gifts'")" = "1 false" ] \
  || { echo "destino gifts fora do esperado"; exit 1; }
echo "OK cotacao_fora_do_catalogo"
