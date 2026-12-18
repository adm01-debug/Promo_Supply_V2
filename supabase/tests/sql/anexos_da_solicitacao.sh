#!/usr/bin/env bash
# Prova a migration 20261220140000 (comprador passa a ler o anexo da solicitacao)
# em Postgres DESCARTAVEL. Nunca fala com o Supabase de verdade.
#   bash supabase/tests/sql/anexos_da_solicitacao.sh
set -euo pipefail
AQUI="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
RAIZ="$(cd "$AQUI/../../.." && pwd)"
MIG="$RAIZ/supabase/migrations/20261220140000_anexos_da_solicitacao_visiveis.sql"
ROLLBACK="$RAIZ/supabase/rollbacks/20261220140000_revert_anexos_da_solicitacao_visiveis.sql"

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
psql_ -f "$AQUI/anexos_da_solicitacao.stub.sql"

# -------------------------------------------------------------------------
# ANTES: o estado que o defeito descreve. Se o comprador JA enxergasse o anexo,
# o stub nao reproduziria producao e a prova de depois nao valeria nada.
# -------------------------------------------------------------------------
echo "--- antes: o comprador NAO enxerga o anexo da solicitacao (o defeito)"
antes=$(psql_ -tAc "
  SELECT set_config('teste.uid','bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb',false);
  SET ROLE authenticated;
  SELECT count(*) FROM storage.objects WHERE name LIKE '%/solicitacoes/%';" | tail -1)
if [ "$antes" != "0" ]; then
  echo "stub nao reproduz producao: comprador ja lia $antes objeto(s) antes da migration"
  exit 2
fi

echo "--- antes: a RPC ainda nao existe"
if psql_ -tAc "SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.proname='solicitacao_anexos'" | grep -qx 1; then
  echo "stub ja tinha solicitacao_anexos: a prova nao mede a migration"
  exit 2
fi

psql_ -f "$MIG"

echo "--- reaplicando (idempotencia)"
psql_ -f "$MIG"

echo "--- baseline nao duplica na reaplicacao"
dup=$(psql_ -tAc "SELECT count(*) FROM public.security_definer_baseline WHERE function_name='solicitacao_anexos'")
[ "$dup" = "1" ] || { echo "FALHOU: baseline tem $dup linha(s) para solicitacao_anexos, esperado 1"; exit 2; }

psql_ -f "$AQUI/anexos_da_solicitacao.test.sql"

# -------------------------------------------------------------------------
# NEGATIVO: sem a clausula de prefixo, a policy vazaria contrato. Provamos que
# a clausula e o que segura — recriando a policy sem ela e exigindo a falha.
# -------------------------------------------------------------------------
echo "--- negativo: policy sem a clausula de prefixo vaza contrato"
psql_ -c "
  DROP POLICY storage_tenant_comprador_select_solicitacoes ON storage.objects;
  CREATE POLICY storage_tenant_comprador_select_solicitacoes ON storage.objects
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
psql_ -c "DROP POLICY storage_tenant_comprador_select_solicitacoes ON storage.objects;" >/dev/null
psql_ -f "$MIG" >/dev/null

# -------------------------------------------------------------------------
# NEGATIVO: sem a checagem de empresa no corpo da RPC, o caminho forjado entra.
# -------------------------------------------------------------------------
echo "--- negativo: RPC sem a checagem de empresa deixa o caminho forjado entrar"
psql_ -c "
  CREATE OR REPLACE FUNCTION public.solicitacao_anexos(p_solicitacao_id uuid)
  RETURNS TABLE (caminho text, nome text, tamanho_bytes bigint, enviado_em timestamptz)
  LANGUAGE sql STABLE SECURITY DEFINER
  SET search_path TO 'public','storage','pg_catalog','pg_temp' AS \$f\$
    SELECT o.name, (string_to_array(o.name,'/'))[array_length(string_to_array(o.name,'/'),1)],
           nullif((o.metadata->>'size'),'')::bigint, o.created_at
      FROM storage.objects o
     WHERE o.bucket_id='documentos'
       AND o.name LIKE '%/solicitacoes/' || p_solicitacao_id::text || '/%';
  \$f\$;" >/dev/null
forjado=$(psql_ -tAc "
  SELECT set_config('teste.uid','bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb',false);
  SELECT count(*) FROM public.solicitacao_anexos('dddddddd-dddd-dddd-dddd-dddddddddddd');" | tail -1)
[ "$forjado" = "3" ] || { echo "FALHOU: o teste negativo esperava 3 linhas (2 reais + 1 forjada), veio $forjado"; exit 2; }
psql_ -f "$MIG" >/dev/null
psql_ -f "$AQUI/anexos_da_solicitacao.test.sql" >/dev/null

# -------------------------------------------------------------------------
# Rollback: volta ao estado de antes e reaplica.
# -------------------------------------------------------------------------
echo "--- rollback"
psql_ -f "$ROLLBACK"
depois=$(psql_ -tAc "
  SELECT set_config('teste.uid','bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb',false);
  SET ROLE authenticated;
  SELECT count(*) FROM storage.objects WHERE name LIKE '%/solicitacoes/%';" | tail -1)
[ "$depois" = "0" ] || { echo "FALHOU: depois do rollback o comprador ainda le $depois objeto(s)"; exit 2; }
if psql_ -tAc "SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.proname='solicitacao_anexos'" | grep -qx 1; then
  echo "FALHOU: o rollback nao apagou a RPC"
  exit 2
fi

echo "--- reaplicando depois do rollback"
psql_ -f "$MIG" >/dev/null
psql_ -f "$AQUI/anexos_da_solicitacao.test.sql" >/dev/null

echo "anexos da solicitacao: SQL OK"
