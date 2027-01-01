#!/usr/bin/env bash
# Prova DD-135 (ordem E369): faixa de aprovacao de compra por papel, projecao da
# subida por prazo e rollback. Roda em Postgres DESCART?VEL (cluster temporario,
# socket em pasta temporaria, apagado ao fim). Nunca fala com o Supabase de verdade.
#   bash supabase/tests/sql/alcada_dd135.sh
# Exige os bin?rios do Postgres (initdb, pg_ctl, psql): /usr/lib/postgresql/<versao>/bin ou PGBIN.
set -euo pipefail
AQUI="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$AQUI"
RAIZ="$(cd "$AQUI/../../.." && pwd)"
MIG="$RAIZ/supabase/migrations/20270115120000_alcada_dd135_faixas_e_subida.sql"
ROLLBACK="$RAIZ/supabase/rollbacks/20270115120000_revert_alcada_dd135_faixas_e_subida.sql"
MIG_ANTES="$RAIZ/supabase/migrations/20270115110000_alcada_escalacao_por_papel_dd135.sql"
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
psql_ -f "$AQUI/alcada_dd135.stub.sql"
# A 20270115110000 abre e fecha transacao propria (begin/commit). Num ensaio que depois volta
# atras, essas linhas confirmariam o que rolou antes dela; por isso sai uma copia sem elas.
MIG_ANTES_SEM_TX="$TMP/mig_antes_sem_tx.sql"
sed -e '/^begin;$/d' -e '/^commit;$/d' "$MIG_ANTES" > "$MIG_ANTES_SEM_TX"
echo "--- aplicando a migration (situacao real de producao: 3 faixas ativas, escalacao off)"
psql_ -v MIG_ANTES="$MIG_ANTES_SEM_TX" -v MIG="$MIG" -v CASOS="$AQUI/alcada_dd135.casos.sql" -v FINAL="$AQUI/alcada_dd135.final.sql" -f "$AQUI/alcada_dd135.test.sql"
echo "--- conferindo o desfazer"
psql_ -c "select count(*) as faixas_ativas from public.approval_rules where ativo" >/dev/null
psql_ -f "$ROLLBACK"
psql_ -c "DO \$do\$ BEGIN
  -- alcada_destino_por_papel e alcada_papel_da_faixa nasceram na 20270115110000 e o desfazer dela cuida das duas;
  -- aqui sobra o que esta migration criou.
  IF EXISTS (SELECT 1 FROM pg_proc WHERE pronamespace='public'::regnamespace AND proname IN ('alcada_deve_subir','alcada_papel_do_destino')) THEN
    RAISE EXCEPTION 'rollback: funcoes desta migration ainda existem';
  END IF;
  IF EXISTS (SELECT 1 FROM public.approval_rules WHERE escalacao_automatica OR escalacao_para IS NOT NULL) THEN
    RAISE EXCEPTION 'rollback: sobrou escalacao ligada';
  END IF;
END \$do\$;"
echo "--- reaplicando a migration depois do desfazer (idempotencia: 2a vez nao muda nada)"
# A 1a rodada terminou em rollback: o cluster esta como antes do teste (stub, migrations
# aplicadas, nenhuma pessoa/regra). Reaplica as duas migrations e roda os mesmos casos
# sobre os mesmos dados (dados.sql), tambem em transacao desfeita no fim.
psql_ -f "$MIG_ANTES_SEM_TX"
psql_ -f "$MIG"
( echo "begin;"; cat "$AQUI/alcada_dd135.dados.sql" "$AQUI/alcada_dd135.casos.sql" "$AQUI/alcada_dd135.final.sql"; echo "select 'idempotencia: 2a rodada verde' as resultado;"; echo "rollback;" ) | psql_ -f -
echo "OK"
