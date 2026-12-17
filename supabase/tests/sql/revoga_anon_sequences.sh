#!/usr/bin/env bash
# Prova a migration 20261220120000 (revoga `anon` nas 5 sequences de `public` e
# documenta as 2 tabelas de snapshot sem produtor) em Postgres DESCARTAVEL.
# Nunca fala com o Supabase de verdade.
#   bash supabase/tests/sql/revoga_anon_sequences.sh
set -euo pipefail
AQUI="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
RAIZ="$(cd "$AQUI/../../.." && pwd)"
MIG="$RAIZ/supabase/migrations/20261220120000_revoga_anon_em_sequences_do_public.sql"
ROLLBACK="$RAIZ/supabase/rollbacks/20261220120000_revert_revoga_anon_em_sequences_do_public.sql"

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
"$PGBIN/pg_ctl" -D "$TMP/dados" -o "-c listen_addresses='' -c unix_socket_directories='$TMP'" -w -l "$TMP/log" start >/dev/null
psql_() { "$PGBIN/psql" -h "$TMP" -U postgres -d postgres -v ON_ERROR_STOP=1 -q "$@"; }

psql_ -f "$AQUI/revoga_anon_sequences.stub.sql"

# -------------------------------------------------------------------------
# O defeito, antes da migration: `anon` consegue rebobinar a sequence que ancora
# a cadeia de hash da auditoria. Se este setval NAO passar, o stub nao reproduz
# o estado de producao e a prova de depois nao valeria nada.
# -------------------------------------------------------------------------
echo "--- antes: sequence NOVA ja nasce com anon (privilegio padrao de producao)"
psql_ -c "CREATE SEQUENCE public.nova_antes_seq;"
psql_ -tAc "SELECT has_sequence_privilege('anon','public.nova_antes_seq','UPDATE')" | grep -qx t \
  || { echo "stub nao reproduz o DEFAULT PRIVILEGES de producao: sequence nova ja nasceu sem anon"; exit 2; }

echo "--- antes: anon consegue rebobinar audit_logs_sequencia_seq (o defeito)"
psql_ -c "SET ROLE anon; SELECT setval('public.audit_logs_sequencia_seq', 1, false);" >/dev/null \
  || { echo "stub nao reproduz o estado de producao: anon ja nao podia setval"; exit 2; }

psql_ -f "$MIG"

echo "--- reaplicando (idempotencia)"
psql_ -f "$MIG"

# -------------------------------------------------------------------------
# Depois: o mesmo setval tem de ser recusado.
# -------------------------------------------------------------------------
echo "--- depois: anon nao consegue mais rebobinar"
if psql_ -c "SET ROLE anon; SELECT setval('public.audit_logs_sequencia_seq', 1, false);" >/dev/null 2>&1; then
  echo "FALHOU: anon ainda consegue setval na ancora da auditoria"
  exit 2
fi

echo "--- depois: anon tambem nao consegue mais ler a sequence"
if psql_ -c "SET ROLE anon; SELECT last_value FROM public.audit_logs_sequencia_seq;" >/dev/null 2>&1; then
  echo "FALHOU: anon ainda le a sequence"
  exit 2
fi

echo "--- depois: sequence NOVA nasce limpa (o furo nao se reabre sozinho)"
psql_ -c "CREATE SEQUENCE public.nova_depois_seq;"
for P in USAGE SELECT UPDATE; do
  if psql_ -tAc "SELECT has_sequence_privilege('anon','public.nova_depois_seq','$P')" | grep -qx t; then
    echo "FALHOU: sequence criada DEPOIS da migration ainda nasce com $P para anon"
    exit 1
  fi
done

echo "--- service_role continua escrevendo (nextval real)"
psql_ -c "SET ROLE service_role; SELECT nextval('public.audit_logs_sequencia_seq');" >/dev/null

echo "--- provas estruturais"
psql_ -f "$AQUI/revoga_anon_sequences.test.sql"

# -------------------------------------------------------------------------
# Teste negativo: devolvendo o grant a UMA das sequences, a prova 4 (varredura
# do catalogo) tem de reprovar. Sem isto a suite poderia estar passando a vazio.
# -------------------------------------------------------------------------
echo "--- negativo: regrant em uma sequence reprova a varredura"
psql_ -c "GRANT USAGE ON SEQUENCE public.deadlock_snapshots_id_seq TO anon;"
if psql_ -f "$AQUI/revoga_anon_sequences.test.sql" >/dev/null 2>&1; then
  echo "FALHOU: a suite passou com anon de volta numa sequence -- prova vazia"
  exit 2
fi
psql_ -f "$MIG"
psql_ -f "$AQUI/revoga_anon_sequences.test.sql" >/dev/null

echo "--- rollback devolve o estado anterior (e o buraco junto)"
psql_ -f "$ROLLBACK"
psql_ -c "SET ROLE anon; SELECT setval('public.audit_logs_sequencia_seq', 1, false);" >/dev/null \
  || { echo "rollback nao devolveu o grant"; exit 2; }
N_COM="$(psql_ -tAc "SELECT count(*) FROM pg_class t JOIN pg_namespace n ON n.oid=t.relnamespace WHERE n.nspname='public' AND t.relkind='r' AND obj_description(t.oid,'pg_class') IS NOT NULL")"
[ "$N_COM" = "0" ] || { echo "rollback deixou $N_COM comentarios"; exit 2; }

echo "--- reaplicando depois do rollback"
psql_ -f "$MIG"
psql_ -f "$AQUI/revoga_anon_sequences.test.sql" >/dev/null

echo "revoga anon em sequences: SQL OK"
