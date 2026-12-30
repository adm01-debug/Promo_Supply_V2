#!/usr/bin/env bash
# Prova a migration 20270111090000 (escrita na API da XBZ pelo banco) em Postgres
# DESCARTAVEL. Nunca fala com o Supabase nem com a XBZ: a extensao `http` e' um
# dubl� (ver o .stub.sql).
#   bash supabase/tests/sql/xbz_api_write.sh
set -euo pipefail
AQUI="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
RAIZ="$(cd "$AQUI/../../.." && pwd)"
MIG="$RAIZ/supabase/migrations/20270111090000_xbz_api_write.sql"
ROLLBACK="$RAIZ/supabase/rollbacks/20270111090000_revert_xbz_api_write.sql"

if [ -z "${PGBIN:-}" ]; then
  for d in $(ls -d /usr/lib/postgresql/*/bin 2>/dev/null | sort -rV); do
    [ -x "$d/initdb" ] && { PGBIN="$d"; break; }
  done
fi
[ -x "${PGBIN:-/nao/existe}/initdb" ] || { echo "sem initdb (defina PGBIN)"; exit 2; }
TMP="$(mktemp -d)"
chmod 711 "$TMP"
trap '"$PGBIN/pg_ctl" -D "$TMP/dados" -m immediate stop >/dev/null 2>&1 || true; rm -rf "$TMP"' EXIT

"$PGBIN/initdb" -D "$TMP/dados" -A trust -U postgres >/dev/null
# allow_system_table_mods: o stub registra a extensao `http` de mentira.
"$PGBIN/pg_ctl" -D "$TMP/dados" -o "-c listen_addresses='' -c unix_socket_directories='$TMP' -c allow_system_table_mods=on" -w -l "$TMP/log" start >/dev/null
BANCO=base
psql_() { "$PGBIN/psql" -h "$TMP" -U postgres -d "$BANCO" -v ON_ERROR_STOP=1 -q "$@"; }

"$PGBIN/createdb" -h "$TMP" -U postgres base
psql_ -f "$AQUI/xbz_api_write.stub.sql"
# Copias limpas (antes da migration) para os testes negativos.
for copia in sem_revoke sem_baseline; do
  "$PGBIN/createdb" -h "$TMP" -U postgres -T base "$copia"
done

echo "--- aplica a migration"
psql_ -f "$MIG"
echo "--- reaplica (idempotencia)"
psql_ -f "$MIG"
echo "--- provas de comportamento"
psql_ -f "$AQUI/xbz_api_write.test.sql"

echo "--- negativo: sem o REVOKE, authenticated herda EXECUTE e a prova da migration reprova"
grep -v '^REVOKE ALL ON FUNCTION public.xbz_api_write' "$MIG" > "$TMP/sem_revoke.sql"
! cmp -s "$MIG" "$TMP/sem_revoke.sql" || { echo "FALHOU: a mutacao nao mudou o arquivo"; exit 2; }
BANCO=sem_revoke
if psql_ -f "$TMP/sem_revoke.sql" >"$TMP/neg1.log" 2>&1; then
  echo "FALHOU: migration sem REVOKE passou"; exit 2
fi
grep -q 'anon/authenticated com EXECUTE' "$TMP/neg1.log" || { cat "$TMP/neg1.log"; echo "FALHOU: reprovou por outro motivo"; exit 2; }

echo "--- negativo: sem a linha no baseline, a prova da migration reprova"
sed '/^INSERT INTO public.security_definer_baseline/,/^ );$/d' "$MIG" > "$TMP/sem_baseline.sql"
! cmp -s "$MIG" "$TMP/sem_baseline.sql" || { echo "FALHOU: a mutacao nao mudou o arquivo"; exit 2; }
BANCO=sem_baseline
if psql_ -f "$TMP/sem_baseline.sql" >"$TMP/neg2.log" 2>&1; then
  echo "FALHOU: migration sem baseline passou"; exit 2
fi
grep -q 'fora do security_definer_baseline' "$TMP/neg2.log" || { cat "$TMP/neg2.log"; echo "FALHOU: reprovou por outro motivo"; exit 2; }
BANCO=base

echo "--- negativo: um GRANT a authenticated depois reprova as provas"
psql_ -c "GRANT EXECUTE ON FUNCTION public.xbz_api_write(text,text,text) TO authenticated;"
if psql_ -f "$AQUI/xbz_api_write.test.sql" >/dev/null 2>&1; then
  echo "FALHOU: a suite passou com authenticated executando -- prova vazia"; exit 2
fi

echo "--- rollback remove a funcao, a extensao e a linha do baseline"
psql_ -f "$ROLLBACK"
SOBRA="$(psql_ -tAc "SELECT (SELECT count(*) FROM pg_proc WHERE proname='xbz_api_write') + (SELECT count(*) FROM pg_extension WHERE extname='http') + (SELECT count(*) FROM public.security_definer_baseline WHERE function_name='xbz_api_write')")"
[ "$SOBRA" = "0" ] || { echo "FALHOU: rollback deixou $SOBRA objeto(s)"; exit 2; }

echo "xbz_api_write: SQL OK"
