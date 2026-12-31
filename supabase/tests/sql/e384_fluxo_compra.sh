#!/usr/bin/env bash
# E384 -- solicitacao -> aprovacao -> compra numa sessao logada, em banco descartavel.
# Sem rede, sem secret e sem tocar em pedido real: o cluster nasce e morre aqui.
set -euo pipefail
AQUI="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
RAIZ="$(cd "$AQUI/../../.." && pwd)"
if [ -z "${PGBIN:-}" ]; then
  for d in $(ls -d /usr/lib/postgresql/*/bin 2>/dev/null | sort -rV); do
    [ -x "$d/initdb" ] && { PGBIN="$d"; break; }
  done
fi
[ -x "${PGBIN:-/nao/existe}/initdb" ] || { echo "sem initdb (defina PGBIN)"; exit 2; }
TMP="$(mktemp -d)"
trap '"$PGBIN/pg_ctl" -D "$TMP/dados" -m immediate stop >/dev/null 2>&1 || true; rm -rf "$TMP"' EXIT
"$PGBIN/initdb" -D "$TMP/dados" -A trust -U postgres >/dev/null
"$PGBIN/pg_ctl" -D "$TMP/dados" -o "-c listen_addresses='' -c unix_socket_directories='$TMP'" -w -l "$TMP/log" start >/dev/null
# As migrations em producao guardam texto em latin-1 dentro das funcoes: psql le
# como UTF-8, entao o cliente roda em LATIN1 (que tambem aceita UTF-8 puro).
psql_() { PGCLIENTENCODING=LATIN1 "$PGBIN/psql" -h "$TMP" -U postgres -d postgres -v ON_ERROR_STOP=1 -q "$@"; }
echo "--- esqueleto"
psql_ -f "$AQUI/e384_fluxo_compra.stub.sql"
echo "--- fluxo: solicitacao, aprovacao, compra e as travas"
psql_ -f "$AQUI/e384_fluxo_compra.test.sql"
echo "--- nenhum pedido real foi tocado: so o cluster descartavel"
echo "OK"