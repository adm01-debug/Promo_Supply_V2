#!/usr/bin/env bash
# Prova a migration 20261220170000 (applies_to_types so aceita tipo de
# fornecedor que existe) em Postgres DESCARTAVEL. Nunca fala com o Supabase.
#   bash supabase/tests/sql/requisito_tipo_fornecedor.sh
set -euo pipefail
AQUI="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
RAIZ="$(cd "$AQUI/../../.." && pwd)"
MIG="$RAIZ/supabase/migrations/20261220170000_requisito_qualificacao_so_aceita_tipo_real.sql"
ROLLBACK="$RAIZ/supabase/rollbacks/20261220170000_revert_requisito_qualificacao_so_aceita_tipo_real.sql"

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

psql_ -c "CREATE EXTENSION IF NOT EXISTS pgcrypto;" >/dev/null
psql_ -f "$AQUI/requisito_tipo_fornecedor.stub.sql"

# -------------------------------------------------------------------------
# ANTES: o defeito, medido. Com o MESMO documento aprovado, o fabricante tira
# 100 e o distribuidor 50 — porque nenhum requisito se aplica ao tipo 'local'.
# Se o stub nao reproduzir isso, a prova de depois nao vale nada.
# -------------------------------------------------------------------------
echo "--- antes: o distribuidor nao consegue nota, com o mesmo documento aprovado"
antes=$(psql_ -tAc "
  SELECT round(public.calculate_supplier_qualification_score('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'))
      || '/' ||
         round(public.calculate_supplier_qualification_score('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'));")
echo "    nacional/local = $antes"
[ "$antes" = "100/50" ] || { echo "stub nao reproduz producao: esperado 100/50, veio $antes"; exit 2; }

echo "--- antes: o CHECK ainda nao existe"
if psql_ -tAc "SELECT 1 FROM pg_constraint WHERE conrelid='public.qualification_requirements'::regclass AND conname='qualification_requirements_applies_to_types_check'" | grep -qx 1; then
  echo "stub ja tinha o CHECK: a prova nao mede a migration"
  exit 2
fi

psql_ -f "$MIG"

echo "--- reaplicando (idempotencia)"
psql_ -f "$MIG"

psql_ -f "$AQUI/requisito_tipo_fornecedor.test.sql"

# -------------------------------------------------------------------------
# NEGATIVO: so o default consertado nao basta — sem o UPDATE das linhas que ja
# existem, o requisito gravado com 'distribuidor' continua fora da nota do
# distribuidor. Provamos recolocando o valor fantasma a forca.
# -------------------------------------------------------------------------
echo "--- negativo: sem normalizar as linhas antigas o distribuidor segue sem nota"
psql_ -c "
  ALTER TABLE public.qualification_requirements DROP CONSTRAINT qualification_requirements_applies_to_types_check;
  UPDATE public.qualification_requirements
     SET applies_to_types = ARRAY['nacional','internacional','fabricante','distribuidor']
   WHERE id = '11111111-1111-1111-1111-111111111111';" >/dev/null
regrediu=$(psql_ -tAc "
  SELECT COALESCE(SUM(weight),0) FROM public.qualification_requirements
   WHERE is_active AND is_mandatory AND 'local' = ANY(applies_to_types);")
[ "$regrediu" = "10" ] || { echo "FALHOU: o negativo esperava o peso do distribuidor cair para 10, veio $regrediu"; exit 2; }
psql_ -f "$MIG" >/dev/null
psql_ -f "$AQUI/requisito_tipo_fornecedor.test.sql" >/dev/null

# -------------------------------------------------------------------------
# Rollback: devolve o default errado e tira o CHECK.
# -------------------------------------------------------------------------
echo "--- rollback"
psql_ -f "$ROLLBACK"
if psql_ -tAc "SELECT 1 FROM pg_constraint WHERE conrelid='public.qualification_requirements'::regclass AND conname='qualification_requirements_applies_to_types_check'" | grep -qx 1; then
  echo "FALHOU: o rollback nao tirou o CHECK"
  exit 2
fi
voltou=$(psql_ -tAc "
  SELECT pg_get_expr(d.adbin, d.adrelid) FROM pg_attrdef d
    JOIN pg_attribute a ON a.attrelid=d.adrelid AND a.attnum=d.adnum
   WHERE d.adrelid='public.qualification_requirements'::regclass AND a.attname='applies_to_types';")
case "$voltou" in
  *distribuidor*) : ;;
  *) echo "FALHOU: o rollback nao devolveu o default antigo ($voltou)"; exit 2;;
esac

echo "--- reaplicando depois do rollback"
psql_ -f "$MIG" >/dev/null
psql_ -f "$AQUI/requisito_tipo_fornecedor.test.sql" >/dev/null

echo "requisito de qualificacao so aceita tipo real: SQL OK"
