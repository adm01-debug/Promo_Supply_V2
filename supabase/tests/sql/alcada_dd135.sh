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
# 1) Estado da copia e acessos ja conferidos no caso L (dentro da transacao do teste).
# 2) "Mexidas feitas por pessoas DEPOIS da migration" foram confirmadas no fim do teste.
psql_ -f "$ROLLBACK"
echo "--- conferindo o da 20270115110000 depois do desfazer (destino admin reconhecido)"
grep -v '^begin;$' "$RAIZ/supabase/rollbacks/20270115110000_revert_alcada_escalacao_por_papel_dd135.sql" | grep -v '^commit;$' > "$TMP/revert_1511.sql"
psql_ -f "$TMP/revert_1511.sql"
psql_ -c "DO \$do\$ BEGIN
  IF to_regclass('public.alcada_dd135_regras_copia') IS NOT NULL THEN
    RAISE EXCEPTION 'rollback: tabela de copia sobrou';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_proc WHERE pronamespace='public'::regnamespace AND proname IN ('alcada_deve_subir','alcada_papel_do_destino')) THEN
    RAISE EXCEPTION 'rollback: funcoes desta migration ainda existem';
  END IF;
  IF EXISTS (SELECT 1 FROM public.approval_rules WHERE nome LIKE 'Faixa %' AND escalacao_para IS NOT NULL
               AND nome NOT LIKE 'Faixa 2.500,01%' AND nome NOT LIKE 'Faixa 10.000,01%') THEN
    RAISE EXCEPTION 'rollback: sobrou destino gravado pela migration';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.approval_rules WHERE nome LIKE 'Faixa 2.500,01%' AND ativo AND escalacao_para='00000000-0000-0000-0000-0000000000d1') THEN
    RAISE EXCEPTION 'rollback: apagou destino escolhido na tela';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.approval_rules WHERE nome LIKE 'Faixa 10.000,01%' AND ativo AND escalacao_para='00000000-0000-0000-0000-0000000000a1') THEN
    RAISE EXCEPTION 'rollback: apagou destino trocado na tela';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.approval_rules WHERE nome='Regra da tela desativada' AND ativo IS FALSE) THEN
    RAISE EXCEPTION 'rollback: religou regra desativada na tela';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.approval_rules WHERE nome='Compra de zero a 999.999.999 (legado que aprova sozinho)' AND ativo IS FALSE) THEN
    RAISE EXCEPTION 'rollback: religou regra legada que a migration nao mexeu';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.approval_rules WHERE nome LIKE 'Faixa acima de 50.000%' AND ativo) THEN
    RAISE EXCEPTION 'rollback: mexeu na faixa acima de 50 mil sem mudanca';
  END IF;
END \$do\$;"
echo "--- reaplicando as migrations a partir do estado desfeito (idempotencia)"
psql_ -q -c "delete from public.approval_rules; delete from public.profiles; delete from public.user_roles; delete from auth.users;"
psql_ -f "$MIG_ANTES_SEM_TX"
psql_ -f "$MIG"
( echo "begin;"; cat "$AQUI/alcada_dd135.dados.sql" "$AQUI/alcada_dd135.casos.sql" "$AQUI/alcada_dd135.final.sql"; echo "select 'idempotencia: 2a rodada verde' as resultado;"; echo "commit;" ) | psql_
# Desfazer de novo depois da reaplicacao: estado de producao conforme, sem invencao.
psql_ -tAc "select count(*) from public.alcada_dd135_regras_copia where ativo_antes and not ativo_depois" | grep -qx 0 || { echo "FALHOU: na 2a rodada a migration nao devia ter inativado regra (legado ja inativo)"; exit 2; }
psql_ -f "$ROLLBACK"
psql_ -c "DO \$do\$ BEGIN
  IF EXISTS (SELECT 1 FROM public.approval_rules WHERE escalacao_para IS NOT NULL
               OR (escalacao_automatica AND nome NOT LIKE 'Faixa 2.500,01%' AND nome NOT LIKE 'Faixa 10.000,01%')) THEN
    RAISE EXCEPTION 'rollback 2: sobrou escalacao ligada';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.approval_rules WHERE nome LIKE 'Faixa 2.500,01%' AND escalacao_automatica IS TRUE) THEN
    RAISE EXCEPTION 'rollback 2: a faixa ja estava ligada antes da migration; tem de continuar ligada';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.approval_rules WHERE nome LIKE 'Faixa 2.500,01%' AND ativo) OR NOT EXISTS (SELECT 1 FROM public.approval_rules WHERE nome LIKE 'Faixa 10.000,01%' AND ativo) THEN
    RAISE EXCEPTION 'rollback 2: faixa ativa deveria voltar ativa';
  END IF;
END \$do\$;"
echo "OK"
