#!/usr/bin/env bash
# Prova a migration 20261220190000 (a nota de qualificacao so conta requisito que
# vale para o fornecedor) em Postgres DESCARTAVEL. Nunca fala com o Supabase.
#   bash supabase/tests/sql/nota_qualificacao_requisito_valido.sh
set -euo pipefail
AQUI="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
RAIZ="$(cd "$AQUI/../../.." && pwd)"
MIG="$RAIZ/supabase/migrations/20261220190000_nota_qualificacao_so_conta_requisito_valido.sql"
ROLLBACK="$RAIZ/supabase/rollbacks/20261220190000_revert_nota_qualificacao_so_conta_requisito_valido.sql"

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
# O stub usa \i com caminho relativo a raiz do repo para carregar a funcao antiga.
(cd "$RAIZ" && "$PGBIN/psql" -h "$TMP" -U postgres -d postgres -v ON_ERROR_STOP=1 -q \
  -f "supabase/tests/sql/nota_qualificacao_requisito_valido.stub.sql") >/dev/null

# -------------------------------------------------------------------------
# ANTES: e isto que esta em producao. A distribuidora tem o documento
# obrigatorio dela ainda PENDENTE, e mesmo assim e dada como qualificada,
# porque o numerador soma o requisito desativado (30) e o de outro tipo (50)
# contra um denominador de 20.
# -------------------------------------------------------------------------
echo "--- antes: distribuidora com documento pendente aparece como qualificada"
antes=$(psql_ -tAc "
  SELECT round(public.calculate_supplier_qualification_score('11111111-1111-4111-8111-111111111111'), 2);" | tail -1)
antes_doc=$(psql_ -tAc "
  SELECT round(document_score, 2) || '/' || qualification_status FROM public.supplier_qualification_scores
   WHERE fornecedor_id = '11111111-1111-4111-8111-111111111111';" | tail -1)
echo "    nota=$antes  document_score/status=$antes_doc"
[ "$antes" = "240.00" ] || { echo "stub nao reproduz producao: nota antes = $antes, esperado 240.00"; exit 2; }
case "$antes_doc" in
  400.00/qualified) : ;;
  *) echo "stub nao reproduz producao: esperado 400.00/qualified, veio $antes_doc"; exit 2;;
esac

psql_ -f "$MIG"

echo "--- reaplicando (idempotencia)"
psql_ -f "$MIG" >/dev/null

psql_ -f "$AQUI/nota_qualificacao_requisito_valido.test.sql"

# -------------------------------------------------------------------------
# NEGATIVO 1: sem o filtro de is_active no numerador, o requisito aposentado
# volta a contar a favor e a nota de documentos estoura de novo.
# -------------------------------------------------------------------------
echo "--- negativo: numerador sem is_active devolve o requisito aposentado"
psql_ -c "
  CREATE OR REPLACE FUNCTION public.achou_sem_is_active(p_fornecedor_id uuid) RETURNS integer
  LANGUAGE sql STABLE AS \$f\$
    SELECT coalesce(sum(qr.weight), 0)::int
      FROM public.qualification_requirements qr
     WHERE qr.is_mandatory = true
       AND (SELECT tipo FROM public.fornecedores WHERE id = p_fornecedor_id) = ANY(qr.applies_to_types)
       AND EXISTS (SELECT 1 FROM public.supplier_documents sd
                    WHERE sd.requirement_id = qr.id AND sd.fornecedor_id = p_fornecedor_id
                      AND sd.status = 'approved');
  \$f\$;" >/dev/null
sem_ativo=$(psql_ -tAc "SELECT public.achou_sem_is_active('11111111-1111-4111-8111-111111111111');" | tail -1)
[ "$sem_ativo" = "30" ] || { echo "FALHOU: o negativo de is_active esperava peso 30, veio $sem_ativo"; exit 2; }
com_ativo=$(psql_ -tAc "
  SELECT coalesce(sum(qr.weight),0)::int FROM public.qualification_requirements qr
   WHERE qr.is_active AND qr.is_mandatory
     AND 'local' = ANY(qr.applies_to_types)
     AND EXISTS (SELECT 1 FROM public.supplier_documents sd
                  WHERE sd.requirement_id = qr.id
                    AND sd.fornecedor_id = '11111111-1111-4111-8111-111111111111'
                    AND sd.status = 'approved');" | tail -1)
[ "$com_ativo" = "0" ] || { echo "FALHOU: com is_active o peso deveria ser 0, veio $com_ativo"; exit 2; }
psql_ -c "DROP FUNCTION public.achou_sem_is_active(uuid);" >/dev/null

# -------------------------------------------------------------------------
# NEGATIVO 2: voltar o numerador antigo (o rollback) reproduz o bug inteiro.
# -------------------------------------------------------------------------
echo "--- negativo: numerador antigo volta a dar a distribuidora como qualificada"
psql_ -f "$ROLLBACK" >/dev/null
voltou=$(psql_ -tAc "
  SELECT round(public.calculate_supplier_qualification_score('11111111-1111-4111-8111-111111111111'), 2);" | tail -1)
[ "$voltou" = "240.00" ] || { echo "FALHOU: o rollback deveria voltar a nota 240.00, veio $voltou"; exit 2; }

echo "--- reaplicando depois do rollback"
psql_ -f "$MIG" >/dev/null
psql_ -f "$AQUI/nota_qualificacao_requisito_valido.test.sql" >/dev/null

echo "nota de qualificacao so conta requisito valido: SQL OK"
