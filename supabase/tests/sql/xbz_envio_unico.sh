#!/usr/bin/env bash
# Prova da E630: pedido e cancelamento na XBZ sem enviar em dobro.
# Roda contra Postgres DESCART?VEL (pg-descartavel) com a XBZ SIMULADA: nenhuma
# chamada ao fornecedor de verdade. A conex?o vem de E630_DB_URL.
#   bash supabase/tests/sql/xbz_envio_unico.sh
set -euo pipefail
AQUI="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
RAIZ="$(cd "$AQUI/../../.." && pwd)"
: "${E630_DB_URL:?defina E630_DB_URL com o banco descart?vel}"
cd "$RAIZ"
E630_DB_URL="$E630_DB_URL" deno test --allow-net --allow-env --allow-read --allow-sys \
  supabase/functions/_shared/xbz_envio_unico_test.ts