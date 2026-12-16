#!/usr/bin/env bash
# Prova a migration 20261219130000 em um Postgres DESCARTAVEL (cluster temporario, apagado ao
# fim), com a matriz de transicoes de pagamento REAL ligada. Nunca fala com o Supabase de verdade.
#   bash supabase/tests/sql/comprovante_parcela_pendente.sh
# A prova antiga (comprovante_fornecedor.sh) usa um stub sem o gatilho de transicao, por isso
# nao via que parcela `pendente` recusava o comprovante.
set -euo pipefail
AQUI="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
RAIZ="$(cd "$AQUI/../../.." && pwd)"
BASE="$RAIZ/supabase/migrations/20261210200000_pagamento_efetuado_comprovante_fornecedor.sql"
MATRIZ="$RAIZ/supabase/migrations/20261126120000_alinha_transicoes_pagamento_pedido.sql"
MIG="$RAIZ/supabase/migrations/20261219130000_comprovante_de_parcela_pendente.sql"
ROLLBACK="$RAIZ/supabase/rollbacks/20261219130000_revert_comprovante_de_parcela_pendente.sql"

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
psql_() { "$PGBIN/psql" -h "$TMP" -U postgres -d postgres -v ON_ERROR_STOP=1 -q "$@"; }

psql_ -f "$AQUI/comprovante_fornecedor.stub.sql"
psql_ -f "$BASE"
# Matriz de transicoes extraida da migration real, nao copiada; o gatilho e o de producao.
awk '/^CREATE OR REPLACE FUNCTION public.validate_pagamento_status_transition/{p=1} p{print} p&&/^\$\$;|^\$[a-z_]*\$;/{exit}' "$MATRIZ" > "$TMP/matriz.sql"
grep -q "WHEN 'pendente'" "$TMP/matriz.sql" || { echo "nao extraiu a matriz de transicoes"; exit 2; }
psql_ -f "$TMP/matriz.sql"
psql_ -c "CREATE TRIGGER trg_validate_pagamento_status BEFORE UPDATE OF status ON public.pagamentos FOR EACH ROW EXECUTE FUNCTION public.validate_pagamento_status_transition();"

echo "--- sem a correcao: a prova tem de falhar (o defeito existe)"
if psql_ -f "$AQUI/comprovante_parcela_pendente.test.sql" >"$TMP/antes.log" 2>&1; then
  echo "a prova passou SEM a migration: ela nao prova nada"; exit 1
fi
grep -q "Transi" "$TMP/antes.log" || { echo "falhou por outro motivo:"; cat "$TMP/antes.log"; exit 1; }
psql_ -c "TRUNCATE public.comprovantes_fornecedor, public.evento_inbox, public.pagamentos, public.pedidos, public.fornecedores CASCADE;"

echo "--- com a correcao (aplicada 2x: idempotencia)"
psql_ -f "$MIG"
psql_ -f "$MIG"
psql_ -f "$AQUI/comprovante_parcela_pendente.test.sql"
echo "--- rollback e nova aplicacao"
psql_ -f "$ROLLBACK"
psql_ -f "$MIG"
echo "comprovante de parcela pendente: OK"
