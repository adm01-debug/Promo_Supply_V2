#!/usr/bin/env bash
# Prova SQL das migrations do portal do fornecedor (20270111120000 isolamento, 20270111140000
# leitura e 20270111150000 proposta) num Postgres DESCARTAVEL: aplica como `postgres` NAO superusuario (como o GitHub App do
# Supabase), duas vezes, roda os testes, confirma que o bloco DO e a consulta do rls-audit REPROVAM
# quando a regra e violada.
set -euo pipefail
AQUI="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
RAIZ="$(cd "$AQUI/../../.." && pwd)"
MIG="$RAIZ/supabase/migrations/20270111120000_portal_fornecedor_isolamento.sql"
MIG_LEITURA="$RAIZ/supabase/migrations/20270111140000_portal_fornecedor_leitura.sql"
MIG_PROPOSTA="$RAIZ/supabase/migrations/20270111150000_portal_fornecedor_proposta.sql"
if [ -z "${PGBIN:-}" ]; then
  for d in $(ls -d /usr/lib/postgresql/*/bin 2>/dev/null | sort -rV); do
    [ -x "$d/initdb" ] && { PGBIN="$d"; break; }
  done
fi
[ -x "${PGBIN:-/nao/existe}/initdb" ] || { echo "sem initdb (defina PGBIN)"; exit 2; }
TMP="$(mktemp -d)"
trap '"$PGBIN/pg_ctl" -D "$TMP/dados" -m immediate stop >/dev/null 2>&1 || true; rm -rf "$TMP"' EXIT
"$PGBIN/initdb" -D "$TMP/dados" -A trust -U supabase_admin >/dev/null
"$PGBIN/pg_ctl" -D "$TMP/dados" -o "-c listen_addresses='' -c unix_socket_directories='$TMP'" -w -l "$TMP/log" start >/dev/null
psql_() { "$PGBIN/psql" -h "$TMP" -d postgres -v ON_ERROR_STOP=1 -q "$@"; }
# Uma transacao por arquivo, como no apply do merge.
aplicar() { psql_ -U postgres -1 -f "$MIG" && psql_ -U postgres -1 -f "$MIG_LEITURA" && psql_ -U postgres -1 -f "$MIG_PROPOSTA"; }
# A MESMA consulta que o CI roda contra producao (scripts/rls-audit.ts); devolve so o no `supplier`.
AUDITORIA="$(awk '/^export const SQL_AUDITORIA = `$/{f=1;next} f && /^\)`;$/{print ")"; exit} f' "$RAIZ/scripts/rls-audit.ts")"
auditar() { psql_ -U postgres -tA -c "SELECT ($AUDITORIA)::jsonb -> 'supplier'"; }
exigir() { # <descricao> <esperado> <obtido>
  case "$3" in *"$2"*) echo "ok - $1" ;; *) echo "FALHOU - $1: esperava '$2', veio: $3"; exit 1 ;; esac
}

psql_ -U supabase_admin -f "$AQUI/portal_isolamento.stub.sql"
exigir "rls-audit antes do apply (papel inexistente) nao quebra e vem vazio" \
  '{"funcoes": [], "relacoes": []}' "$(auditar)"
echo "--- aplicando as migrations"
aplicar
echo "--- reaplicando (idempotencia)"
aplicar
echo "--- testes"
psql_ -U supabase_admin -f "$AQUI/portal_isolamento.test.sql"
psql_ -U supabase_admin -f "$AQUI/portal_leitura.test.sql"
psql_ -U supabase_admin -f "$AQUI/portal_proposta.test.sql"
exigir "rls-audit depois do apply sem achado" '{"funcoes": [], "relacoes": []}' "$(auditar)"

reprova() { # <descricao> <grant> <revoke> <trecho do erro da migration> <trecho da auditoria>
  psql_ -U postgres -c "$2"
  local saida
  if saida="$(aplicar 2>&1)"; then echo "FALHOU - $1: a migration aceitou"; exit 1; fi
  exigir "$1: o bloco DO reprova" "$4" "$saida"
  exigir "$1: o rls-audit acusa" "$5" "$(auditar)"
  psql_ -U postgres -c "$3"
}
reprova "tabela concedida ao supplier" \
  "GRANT SELECT ON public.profiles TO supplier" "REVOKE SELECT ON public.profiles FROM supplier" \
  "prova: supplier tem privilegio em profiles" "public.profiles"
reprova "coluna concedida ao supplier" \
  "GRANT SELECT (email) ON public.fornecedores TO supplier" "REVOKE SELECT (email) ON public.fornecedores FROM supplier" \
  "prova: supplier tem privilegio em fornecedores" "public.fornecedores"
reprova "SECURITY DEFINER concedida ao supplier" \
  "GRANT EXECUTE ON FUNCTION public.handle_new_user() TO supplier" "REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM supplier" \
  "prova: supplier executa SECURITY DEFINER fora da lista" "public.handle_new_user()"
aplicar
echo "OK"
