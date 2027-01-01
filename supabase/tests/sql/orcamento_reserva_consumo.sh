#!/usr/bin/env bash
set -euo pipefail
AQUI="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
RAIZ="$(cd "$AQUI/../../.." && pwd)"
MIG="$RAIZ/supabase/migrations/20270111110000_orcamento_reserva_na_aprovacao_consumo_no_pagamento.sql"
VOLTA="$RAIZ/supabase/rollbacks/20270111110000_revert_orcamento_reserva_na_aprovacao.sql"
MIG_CE="$RAIZ/supabase/migrations/20270113090000_orcamento_devolve_sobra_da_compra_encerrada.sql"
VOLTA_CE="$RAIZ/supabase/rollbacks/20270113090000_revert_orcamento_devolve_sobra_da_compra_encerrada.sql"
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
psql_ -f "$AQUI/orcamento_reserva_consumo.stub.sql"
# entrou em producao depois da foto do stub: quem cria nao aprova
psql_ -f "$RAIZ/supabase/migrations/20270111100500_bloqueia_autoaprovacao.sql"
# o que o desfazer tem de devolver: corpo e gatilhos da regra antiga
FOTO="SELECT 'fn ' || p.oid::regprocedure || ' ' || p.prosecdef || ' ' || md5(p.prosrc) FROM pg_proc p
       WHERE p.pronamespace = 'public'::regnamespace
      UNION ALL SELECT 'tg ' || pg_get_triggerdef(oid) FROM pg_trigger WHERE NOT tgisinternal
      UNION ALL SELECT 'inv ' || function_signature FROM public.security_definer_baseline ORDER BY 1"
psql_ -At -c "$FOTO" >"$TMP/antes"
echo "--- aplicando a migration"
psql_ -f "$MIG"
echo "--- reaplicando (idempotencia)"
psql_ -f "$MIG"
echo "--- testes"
# o teste inteiro roda depois da 140: antes dela o stub ainda tem a funcao antiga
psql_ -o /dev/null -f "$AQUI/orcamento_reserva_consumo.test.sql" || true

echo "--- compra encerrada devolve a sobra (20270113090000)"
# as colunas do encerramento entraram em producao depois da foto do stub (20270111180000)
psql_ -c "ALTER TABLE public.pedidos ADD COLUMN IF NOT EXISTS valor_devido numeric"
CORPO="SELECT md5(pg_get_functiondef('public.orcamento_sincronizar(text,uuid)'::regprocedure))"
ANTES_CE="$(psql_ -At -c "$CORPO")"
psql_ -f "$MIG_CE"
psql_ -f "$MIG_CE"
psql_ -o /dev/null -f "$AQUI/orcamento_compra_encerrada.test.sql"
psql_ -f "$VOLTA_CE"
[ "$(psql_ -At -c "$CORPO")" = "$ANTES_CE" ] || { echo "FALHOU: o desfazer da compra encerrada nao devolveu o corpo"; exit 1; }
psql_ -f "$MIG_CE"

echo "--- centro e linha anual batem com o razao (20270114090000)"
MIG140="$RAIZ/supabase/migrations/20270114090000_orcamento_centro_e_linha_anual.sql"
VOLTA140="$RAIZ/supabase/rollbacks/20270114090000_revert_orcamento_centro_e_linha_anual.sql"
# A conversao so roda sobre o que a regra antiga somou (linhas e razao). O stub e o
# estado de producao ANTES da 110000: banco de prova zera public, recria o stub e
# reaplica o caminho ate a 140 (a 110000 x2 e a 13090000). O teste completo que rodou
# no fim deste arquivo ja deixou o razao novo; a primeira rodada do arquivo tambem.
psql_ -q -c "DROP SCHEMA IF EXISTS t CASCADE" >/dev/null
psql_ -q -c "DROP SCHEMA public CASCADE; CREATE SCHEMA public" >/dev/null
psql_ -q -c "DROP SCHEMA IF EXISTS auth CASCADE" >/dev/null
psql_ -q -c "DO \$\$ DECLARE r record; BEGIN FOR r IN SELECT rolname FROM pg_roles WHERE rolname IN ('anon','authenticated','service_role') LOOP EXECUTE 'DROP ROLE ' || r.rolname; END LOOP; END \$\$" >/dev/null
psql_ -q -f "$AQUI/orcamento_reserva_consumo.stub.sql"
psql_ -q -o /dev/null -f "$RAIZ/supabase/migrations/20270111100500_bloqueia_autoaprovacao.sql" 2>/dev/null
psql_ -q -f "$RAIZ/supabase/migrations/20270111110000_orcamento_reserva_na_aprovacao_consumo_no_pagamento.sql"
psql_ -q -f "$RAIZ/supabase/migrations/20270111110000_orcamento_reserva_na_aprovacao_consumo_no_pagamento.sql"
psql_ -q -c "ALTER TABLE public.pedidos ADD COLUMN IF NOT EXISTS valor_devido numeric" >/dev/null
psql_ -q -f "$MIG_CE"
# assinatura da 140: 4 corpos + gatilhos + inventario
psql_ -At -c "$FOTO" >"$TMP/antes140"
psql_ -q -f "$MIG140"
psql_ -q -f "$MIG140"
echo "--- a 140 converteu a sobra: 120 reserva e 70 consumo em saldo_sem_origem"
psql_ -At -c "SELECT COALESCE(sum(amount) FILTER (WHERE type = 'commitment'), 0) || '/' || COALESCE(sum(amount) FILTER (WHERE type = 'actual'), 0) FROM public.budget_transactions WHERE reference_type = 'saldo_sem_origem'" > "$TMP/sobra"
[ "$(cat "$TMP/sobra")" = "120/70" ] || { echo "FALHOU: sobra da conversao = $(cat "$TMP/sobra"), esperado 120/70"; exit 1; }
psql_ -At -c "SELECT valor_comprometido || '/' || valor_utilizado FROM public.department_budgets WHERE mes IS NULL AND cost_center_id = '30000000-0000-0000-0000-000000000001'" > "$TMP/linha"
[ "$(cat "$TMP/linha")" = "450/170" ] || { echo "FALHOU: linha anual = $(cat "$TMP/linha"), esperado 450/170"; exit 1; }
echo "--- desfazer devolve a regra antiga (corpos, gatilhos, inventario, razao sem a sobra)"
if psql_ -q -f "$VOLTA140" >"$TMP/v140.err" 2>&1; then :; else cat "$TMP/v140.err"; echo "FALHOU: o desfazer da 20270114090000 nao rodou"; exit 1; fi
psql_ -At -c "$FOTO" >"$TMP/depois140"
if ! diff "$TMP/antes140" "$TMP/depois140" >"$TMP/d140.diff"; then cat "$TMP/d140.diff"; echo "FALHOU: o desfazer da 20270114090000 nao devolveu os corpos"; exit 1; fi
[ "$(psql_ -At -c "SELECT count(*) FROM public.budget_transactions WHERE reference_type = 'saldo_sem_origem'")" = "0" ] || { echo "FALHOU: sobrou saldo_sem_origem depois do desfazer"; exit 1; }
[ "$(psql_ -At -c "SELECT valor_comprometido || '/' || valor_utilizado FROM public.department_budgets WHERE mes IS NULL AND cost_center_id = '30000000-0000-0000-0000-000000000001'")" = "400/100" ] || { echo "FALHOU: desfazer nao devolveu a linha anual ao razao (400/100)"; exit 1; }
psql_ -q -f "$MIG140"
[ "$(psql_ -At -c "SELECT string_agg(type || ':' || amount || ':' || reference_type, ' | ' ORDER BY type, amount) FROM public.budget_transactions")" = "actual:100:pagamento | actual:70:saldo_sem_origem | commitment:100:pagamento | commitment:120:saldo_sem_origem | commitment:400:solicitacao" ] || { echo "FALHOU: reaplicar a 140 dobrou o razao"; exit 1; }
echo "--- teste completo depois da 140"
psql_ -o /dev/null -f "$AQUI/orcamento_reserva_consumo.test.sql" 2>&1 | tee "$TMP/t140.log" | grep -c 'NOTICE:  ok' || true
! grep -q 'ERROR' "$TMP/t140.log" || { grep 'ERROR' "$TMP/t140.log"; echo "FALHOU: teste depois da 140"; exit 1; }

echo "--- duas aprovacoes ao mesmo tempo, saldo para uma so"
psql_ -o /dev/null <<'SQL'
SELECT t.cc('J', 1000) AS j \gset
INSERT INTO public.solicitacoes (id, tenant_id, cost_center_id, valor_estimado) VALUES
  ('60000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', :'j', 600),
  ('60000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000001', :'j', 600);
SQL
aprovar() { # $1 = fim do id, $2 = segundos segurando a transacao
  psql_ -o /dev/null <<SQL
SET request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
SET ROLE authenticated;
BEGIN;
UPDATE public.solicitacoes SET status = 'aprovada' WHERE id = '60000000-0000-0000-0000-00000000000$1';
SELECT pg_sleep($2);
COMMIT;
SQL
}
aprovar 1 2 &
PRIMEIRA=$!
sleep 0.7
if aprovar 2 0 2>"$TMP/segunda.err"; then
  echo "FALHOU: a segunda aprovacao passou sem saldo"; exit 1
fi
grep -q orcamento_insuficiente "$TMP/segunda.err" || { cat "$TMP/segunda.err"; exit 1; }
wait "$PRIMEIRA"
psql_ -o /dev/null -c "SELECT t.confere('so uma reserva', (SELECT id FROM public.cost_centers WHERE name = 'J'), 600, 0)"

echo "--- desfazer: recusa com razao gravado, devolve a regra antiga sem ele, e reaplica"
if psql_ -f "$VOLTA" 2>"$TMP/volta.err"; then
  echo "FALHOU: o desfazer passou com o razao gravado"; exit 1
fi
grep -q 'budget_transactions tem' "$TMP/volta.err" || { cat "$TMP/volta.err"; exit 1; }
psql_ -c "DROP SCHEMA t CASCADE" -c "DELETE FROM public.budget_transactions" 2>/dev/null
psql_ -f "$VOLTA" 2>/dev/null
psql_ -At -c "$FOTO" >"$TMP/depois"
diff "$TMP/antes" "$TMP/depois" || { echo "FALHOU: o desfazer nao devolveu a regra antiga"; exit 1; }
psql_ -f "$MIG" 2>/dev/null
echo "OK"
