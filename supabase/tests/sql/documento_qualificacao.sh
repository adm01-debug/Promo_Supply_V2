#!/usr/bin/env bash
# Prova a migration 20261220150000 (comprador passa a ler o documento de
# qualificacao) em Postgres DESCARTAVEL. Nunca fala com o Supabase de verdade.
#   bash supabase/tests/sql/documento_qualificacao.sh
set -euo pipefail
AQUI="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
RAIZ="$(cd "$AQUI/../../.." && pwd)"
MIG="$RAIZ/supabase/migrations/20261220150000_documento_qualificacao_visivel_para_comprador.sql"
ROLLBACK="$RAIZ/supabase/rollbacks/20261220150000_revert_documento_qualificacao_visivel_para_comprador.sql"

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
psql_ -f "$AQUI/documento_qualificacao.stub.sql"

# -------------------------------------------------------------------------
# ANTES: o estado que o defeito descreve. Se o comprador JA enxergasse o
# documento, o stub nao reproduziria producao e a prova de depois nao valeria.
# -------------------------------------------------------------------------
echo "--- antes: o comprador NAO enxerga o documento de qualificacao (o defeito)"
antes=$(psql_ -tAc "
  SELECT set_config('teste.uid','bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb',false);
  SET ROLE authenticated;
  SELECT count(*) FROM storage.objects WHERE name LIKE '%/qualificacao/%';" | tail -1)
if [ "$antes" != "0" ]; then
  echo "stub nao reproduz producao: comprador ja lia $antes objeto(s) antes da migration"
  exit 2
fi

psql_ -f "$MIG"

echo "--- reaplicando (idempotencia)"
psql_ -f "$MIG"

psql_ -f "$AQUI/documento_qualificacao.test.sql"

# -------------------------------------------------------------------------
# NEGATIVO 1: sem a clausula de prefixo a policy vazaria contrato e devolucao.
# -------------------------------------------------------------------------
echo "--- negativo: policy sem a clausula de prefixo vaza contrato"
psql_ -c "
  DROP POLICY storage_tenant_comprador_select_qualificacao ON storage.objects;
  CREATE POLICY storage_tenant_comprador_select_qualificacao ON storage.objects
    AS PERMISSIVE FOR SELECT TO authenticated
    USING (
      bucket_id = 'documentos'
      AND public.has_role((select auth.uid()), 'buyer'::app_role)
      AND CASE WHEN (storage.foldername(name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\$'
        THEN public.user_belongs_to_tenant((select auth.uid()), ((storage.foldername(name))[1])::uuid) ELSE false END
    );" >/dev/null
vazou=$(psql_ -tAc "
  SELECT set_config('teste.uid','bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb',false);
  SET ROLE authenticated;
  SELECT count(*) FROM storage.objects WHERE name LIKE '%/contratos/%';" | tail -1)
[ "$vazou" = "1" ] || { echo "FALHOU: o teste negativo nao reproduziu o vazamento (viu $vazou)"; exit 2; }
psql_ -c "DROP POLICY storage_tenant_comprador_select_qualificacao ON storage.objects;" >/dev/null
psql_ -f "$MIG" >/dev/null

# -------------------------------------------------------------------------
# NEGATIVO 2: sem a checagem de empresa, o arquivo da empresa B entra.
# -------------------------------------------------------------------------
echo "--- negativo: policy sem a checagem de empresa vaza a outra empresa"
psql_ -c "
  DROP POLICY storage_tenant_comprador_select_qualificacao ON storage.objects;
  CREATE POLICY storage_tenant_comprador_select_qualificacao ON storage.objects
    AS PERMISSIVE FOR SELECT TO authenticated
    USING (
      bucket_id = 'documentos'
      AND (storage.foldername(name))[3] = 'qualificacao'
      AND public.has_role((select auth.uid()), 'buyer'::app_role)
    );" >/dev/null
vazou2=$(psql_ -tAc "
  SELECT set_config('teste.uid','bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb',false);
  SET ROLE authenticated;
  SELECT count(*) FROM storage.objects WHERE name LIKE '22222222-%';" | tail -1)
[ "$vazou2" = "1" ] || { echo "FALHOU: o teste negativo 2 esperava 1 arquivo vazado, viu $vazou2"; exit 2; }
psql_ -c "DROP POLICY storage_tenant_comprador_select_qualificacao ON storage.objects;" >/dev/null
psql_ -f "$MIG" >/dev/null
psql_ -f "$AQUI/documento_qualificacao.test.sql" >/dev/null

# -------------------------------------------------------------------------
# Rollback: volta ao estado de antes e reaplica.
# -------------------------------------------------------------------------
echo "--- rollback"
psql_ -f "$ROLLBACK"
depois=$(psql_ -tAc "
  SELECT set_config('teste.uid','bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb',false);
  SET ROLE authenticated;
  SELECT count(*) FROM storage.objects WHERE name LIKE '%/qualificacao/%';" | tail -1)
[ "$depois" = "0" ] || { echo "FALHOU: depois do rollback o comprador ainda le $depois objeto(s)"; exit 2; }

echo "--- reaplicando depois do rollback"
psql_ -f "$MIG" >/dev/null
psql_ -f "$AQUI/documento_qualificacao.test.sql" >/dev/null

echo "documento de qualificacao: SQL OK"
