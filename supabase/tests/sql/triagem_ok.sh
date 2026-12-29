#!/usr/bin/env bash
# Eventos 22 (triagem.ok / RN-21) e 27 (ocorrencia.aberta / RN-34): prova as migrations
# 20261215100000 e 20261215103000 em um Postgres DESCARTAVEL (cluster temporario, socket em
# pasta temporaria, apagado ao fim).
# Nunca fala com o Supabase de verdade.
#   bash supabase/tests/sql/triagem_ok.sh
# Exige os binarios do Postgres (initdb, pg_ctl, psql): /usr/lib/postgresql/<versao>/bin ou PGBIN.
set -euo pipefail
AQUI="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
RAIZ="$(cd "$AQUI/../../.." && pwd)"
MIG="$RAIZ/supabase/migrations/20261215100000_triagem_ok_libera_parcela_do_fabricado.sql"
MIG2="$RAIZ/supabase/migrations/20261219120000_triagem_ok_recusa_sem_aprovar_oc.sql"
ROLLBACK2="$RAIZ/supabase/rollbacks/20261219120000_revert_triagem_ok_recusa_sem_aprovar_oc.sql"
ROLLBACK="$RAIZ/supabase/rollbacks/20261215100000_revert_triagem_ok_libera_parcela_do_fabricado.sql"
MIG_OC="$RAIZ/supabase/migrations/20261215103000_ocorrencia_aberta_retem_saldo_do_fornecedor.sql"
MIG_IDS="$RAIZ/supabase/migrations/20261215160000_ocorrencia_ids_nao_uuid_recusa_sem_500.sql"
ROLLBACK_OC="$RAIZ/supabase/rollbacks/20261215103000_revert_ocorrencia_aberta_retem_saldo_do_fornecedor.sql"
# E354: encerrar a ocorrencia usa a mesma conta da triagem.
MIG_SALDO="$RAIZ/supabase/migrations/20270111170000_saldo_so_com_mercadoria_aprovada.sql"
ROLLBACK_SALDO="$RAIZ/supabase/rollbacks/20270111170000_revert_saldo_so_com_mercadoria_aprovada.sql"
MIG_ENCERRA="$RAIZ/supabase/migrations/20270111180000_compra_encerrada_e_quantidade.sql"
ROLLBACK_ENCERRA="$RAIZ/supabase/rollbacks/20270111180000_revert_compra_encerrada_e_quantidade.sql"
MIG_RESOLVIDA="$RAIZ/supabase/migrations/20270111190000_ocorrencia_resolvida.sql"
ROLLBACK_RESOLVIDA="$RAIZ/supabase/rollbacks/20270111190000_revert_ocorrencia_resolvida.sql"
MIG_RECUSADO="$RAIZ/supabase/migrations/20270111200000_aviso_recusado_pelo_financeiro.sql"
MIG3="$RAIZ/supabase/migrations/20261221090000_triagem_total_valida_quantidade_e_reprovada.sql"
ROLLBACK3="$RAIZ/supabase/rollbacks/20261221090000_revert_triagem_total_valida_quantidade_e_reprovada.sql"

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
# Como em producao: quem aplica a migration e dono das tabelas, mas nao e superusuario. Com o
# superusuario daqui passaria o que la e recusado (foi o que travou a 20270111170000 em 27/12/2026).
aplicar_() { { echo 'set session authorization aplicador;'; cat "${@: -1}"; } | psql_ "${@:1:$#-1}" -f -; }

psql_ -f "$AQUI/comprovante_fornecedor.stub.sql"
psql_ -f "$AQUI/triagem_ok.stub.sql"

# As duas matrizes de transicao saem das migrations REAIS (a ultima definicao vence),
# nao de copia: prova que a RPC respeita o que o banco de producao aplica.
: > "$TMP/matrizes.sql"
for f in $(ls "$RAIZ"/supabase/migrations/*.sql | sort); do
  for fn in validate_pedido_status_transition validate_pagamento_status_transition; do
    if grep -q "^CREATE OR REPLACE FUNCTION public\.$fn()" "$f"; then
      awk -v fn="$fn" '
        $0 ~ "^CREATE OR REPLACE FUNCTION public\\." fn "\\(\\)" { p = 1 }
        p { print }
        p && /^\$function\$;|^\$\$;/ { p = 0 }
      ' "$f" >> "$TMP/matrizes.sql"
      printf '\n' >> "$TMP/matrizes.sql"
    fi
  done
done
grep -q "valid_targets := ARRAY\[\]::text\[\]" "$TMP/matrizes.sql" || { echo "nao extraiu a matriz de pedidos"; exit 2; }
grep -q "func validate_pedido_status_transition\|FUNCTION public.validate_pedido_status_transition" "$TMP/matrizes.sql" || { echo "matriz de pedidos vazia"; exit 2; }
grep -q "validate_pagamento_status_transition" "$TMP/matrizes.sql" || { echo "nao extraiu a matriz de pagamentos"; exit 2; }
cat >> "$TMP/matrizes.sql" <<'SQL'
DROP TRIGGER IF EXISTS prove_pedido_status ON public.pedidos;
CREATE TRIGGER prove_pedido_status BEFORE UPDATE ON public.pedidos
  FOR EACH ROW EXECUTE FUNCTION public.validate_pedido_status_transition();
DROP TRIGGER IF EXISTS prove_pagamento_status ON public.pagamentos;
CREATE TRIGGER prove_pagamento_status BEFORE UPDATE ON public.pagamentos
  FOR EACH ROW EXECUTE FUNCTION public.validate_pagamento_status_transition();
SQL
psql_ -f "$TMP/matrizes.sql"

psql_ -f "$MIG"
psql_ -f "$MIG2"
echo "--- reaplicando as migrations (idempotencia)"
psql_ -f "$MIG"
psql_ -f "$MIG2"
# MIG3 (20261221090000) chama public.ocorrencias_abertas_do_pedido(), definida pela MIG_OC
# (20261215103000) -- aplicada aqui, antes dos testes principais, para o corpo final de
# registrar_triagem_ok (com RN-34 + v_total_consistente) ja estar de pe quando os testes rodam,
# do jeito que a producao realmente ficou (merge-order, nao ordem de timestamp do arquivo).
psql_ -f "$MIG_OC"
psql_ -f "$MIG3"
echo "--- reaplicando MIG3 (idempotencia)"
psql_ -f "$MIG3"
echo "--- testes"
psql_ -f "$AQUI/triagem_ok.test.sql"
echo "--- rollback da MIG3 (volta ao corpo sem v_total_consistente) e reaplicacao"
psql_ -f "$ROLLBACK3"
psql_ -c "DO \$\$ BEGIN
  IF position('v_total_consistente' in pg_get_functiondef('public.registrar_triagem_ok(uuid,text,timestamptz,jsonb,jsonb)'::regprocedure)) <> 0 THEN
    RAISE EXCEPTION 'rollback da MIG3 nao removeu v_total_consistente';
  END IF;
  IF to_regprocedure('public.registrar_triagem_ok(uuid,text,timestamptz,jsonb,jsonb)') IS NULL THEN
    RAISE EXCEPTION 'rollback da MIG3 derrubou a RPC';
  END IF;
END \$\$;"
psql_ -f "$MIG3"
echo "--- rollback da correcao (volta o corpo anterior) e prova de que nada foi apagado"
psql_ -c "INSERT INTO public.evento_inbox (evento_id, tipo, origem, ocorrido_em)
          VALUES (gen_random_uuid(), 'triagem.ok', 'estoki', now());" >/dev/null
psql_ -f "$ROLLBACK2"
psql_ -c "DO \$\$ BEGIN
  IF position('v_alvo' in pg_get_functiondef('public.registrar_triagem_ok(uuid,text,timestamptz,jsonb,jsonb)'::regprocedure)) = 0 THEN
    RAISE EXCEPTION 'rollback da correcao nao restaurou o corpo anterior';
  END IF;
END \$\$;"
echo "--- rollback da feature (antigo) preserva evento_inbox"
psql_ -f "$ROLLBACK"
psql_ -c "DO \$\$ BEGIN
  IF to_regprocedure('public.registrar_triagem_ok(uuid,text,timestamptz,jsonb,jsonb)') IS NOT NULL THEN
    RAISE EXCEPTION 'rollback nao removeu a RPC';
  END IF;
  IF EXISTS (SELECT 1 FROM information_schema.columns
              WHERE table_schema = 'public' AND table_name = 'pedidos'
                AND column_name IN ('triagem_ok_em', 'triagem_resumo')) THEN
    RAISE EXCEPTION 'rollback nao removeu as colunas';
  END IF;
  IF (SELECT count(*) FROM public.evento_inbox WHERE tipo = 'triagem.ok') = 0 THEN
    RAISE EXCEPTION 'rollback apagou linhas de evento_inbox (regra: nada e apagado)';
  END IF;
END \$\$;"
echo "--- reaplicando tudo depois do rollback"
psql_ -f "$MIG"
psql_ -f "$MIG2"

psql_ -f "$MIG_OC"
echo "--- reaplicando a migration de ocorrencia (idempotencia)"
psql_ -f "$MIG_OC"
psql_ -f "$MIG3"
echo "--- ids nao-uuid recusados sem 22P02 (correcao [28])"
psql_ -f "$MIG_IDS"
psql_ -f "$MIG_IDS"
psql_ -f "$AQUI/ocorrencia_ids_nao_uuid.test.sql"
echo "--- testes de ocorrencia"
psql_ -f "$AQUI/ocorrencia_ids_nao_uuid.test.sql"
psql_ -f "$AQUI/ocorrencia_fornecedor.test.sql"
echo "--- saldo so com a mercadoria aprovada (E354), aplicada duas vezes"
# A guarda real dos pagamentos (20261207010000): ela recusa aprovacao feita por usuario logado,
# e e um usuario logado que encerra a ocorrencia.
sed -n '/^CREATE OR REPLACE FUNCTION public.guard_pagamento_supply_so_pede/,/^\$fn\$;/p' \
  "$RAIZ/supabase/migrations/20261207010000_supply_pede_pagamento_ao_finance.sql" > "$TMP/guarda.sql"
psql_ -f "$TMP/guarda.sql"
psql_ -c "create trigger a0_guard_pagamento_supply_so_pede before insert or update or delete on public.pagamentos for each row execute function public.guard_pagamento_supply_so_pede()"
psql_ -c "create role aplicador nosuperuser; grant postgres to aplicador; grant create on schema public to aplicador"
aplicar_ "$MIG_SALDO"
aplicar_ "$MIG_SALDO"
# A triagem inteira de novo, com a funcao nova, numa copia do banco com a caixa vazia (ela conta linhas).
psql_ -c "create database triagem_nova template postgres"
psql_ -d triagem_nova -c "truncate public.evento_inbox cascade"
psql_ -d triagem_nova -f "$AQUI/triagem_ok.test.sql"
psql_ -f "$AQUI/saldo_com_mercadoria_aprovada.test.sql"
echo "--- compra encerrada com menos pecas (numa copia do banco), aplicada duas vezes"
psql_ -c "create database encerra template postgres"
psql_ -d encerra -f "$AQUI/compra_encerrada.stub.sql"
aplicar_ -d encerra "$MIG_ENCERRA"
aplicar_ -d encerra "$MIG_ENCERRA"
psql_ -d encerra -f "$AQUI/compra_encerrada.test.sql"
psql_ -d encerra -f "$AQUI/saldo_com_mercadoria_aprovada.test.sql"
psql_ -d encerra -c "truncate public.evento_inbox cascade"
psql_ -d encerra -f "$AQUI/triagem_ok.test.sql"
psql_ -d encerra -f "$AQUI/ocorrencia_resolvida.stub.sql"
aplicar_ -d encerra "$MIG_RESOLVIDA"
aplicar_ -d encerra "$MIG_RESOLVIDA"
psql_ -d encerra -f "$AQUI/ocorrencia_resolvida.test.sql"
echo "--- o valor devido em qualquer ordem de chegada"
psql_ -d encerra -f "$AQUI/ocorrencia_qualquer_ordem.test.sql"
echo "--- aviso de Compras recusado pelo Financeiro"
aplicar_ -d encerra "$MIG_RECUSADO"
aplicar_ -d encerra "$MIG_RECUSADO"
psql_ -d encerra -f "$AQUI/aviso_recusado.test.sql"
echo "--- aprovacao, descontos, aviso com zero e encerramento ao mesmo tempo (numa copia do banco)"
psql_ -c "create database junto template encerra"
psql_ -d junto -f "$AQUI/ocorrencia_ao_mesmo_tempo.sql"
junto_() { psql_ -d junto -At -c "select prova.$1" >/dev/null 2>"$TMP/junto.$2"; }
for n in 1 2 3 4 5 6 7 8; do
  psql_ -d junto -c "select prova.comeca('J$n')" >/dev/null
  junto_ "aprova('J$n')" 1 & junto_ "zera('J$n')" 2 & junto_ "desconta('J$n-T1', 50)" 3 & junto_ "desconta('J$n-T9', 30)" 4 & wait
  junto_ "encerra('J$n')" 5 & junto_ "encerra('J$n')" 6 & wait
  if grep -hv 'compra_ja_encerrada\|^CONTEXT\|^PL/pgSQL\|^SQL ' "$TMP"/junto.[1-6] | grep .; then echo "rodada $n: erro que nao devia"; exit 1; fi
  psql_ -d junto -c "select prova.confere('J$n', 850)" >/dev/null
done
psql_ -d encerra -f "$AQUI/compra_encerrada.test.sql"
aplicar_ -d encerra "$ROLLBACK_RESOLVIDA"
aplicar_ -d encerra "$ROLLBACK_ENCERRA"
psql_ -d encerra -f "$AQUI/saldo_com_mercadoria_aprovada.test.sql"
echo "--- duas ocorrencias da mesma ordem encerradas ao mesmo tempo (numa copia do banco)"
psql_ -c "create database dupla template postgres"
psql_ -d dupla >/dev/null <<'SQL'
insert into public.fornecedores (id) values ('f0000000-0000-4000-8000-00000000d001');
insert into public.pedidos (id, numero, fornecedor_id, status, tenant_id, valor_total)
  values ('b0000000-0000-4000-8000-00000000d001', 'OC-DUPLA', 'f0000000-0000-4000-8000-00000000d001', 'entregue', 'a0000000-0000-4000-8000-00000000d001', 1000);
insert into public.pedido_itens (pedido_id, quantidade, tenant_id) values ('b0000000-0000-4000-8000-00000000d001', 100, 'a0000000-0000-4000-8000-00000000d001');
insert into public.pagamentos (numero, pedido_id, fornecedor_id, valor, status, tenant_id, gatilho, parcela, percentual)
  values ('PG-DUPLA', 'b0000000-0000-4000-8000-00000000d001', 'f0000000-0000-4000-8000-00000000d001', 500, 'pendente', 'a0000000-0000-4000-8000-00000000d001', 'triagem_aprovada', 2, 50);
insert into public.user_roles (user_id, role) values ('c0000000-0000-4000-8000-00000000d001', 'admin');
select public.registrar_ocorrencia_aberta(gen_random_uuid(), 'estoki', now(), '{"supply_pedido_compra_id":"b0000000-0000-4000-8000-00000000d001"}', jsonb_build_object('ocorrencia_id', n, 'motivo', 'x')) from unnest(array['D1', 'D2']) n;
select public.registrar_triagem_ok(gen_random_uuid(), 'estoki', now(), '{"supply_pedido_compra_id":"b0000000-0000-4000-8000-00000000d001"}',
  '{"estoki_triagem_id":"TD","resultado":"x","liberacao":"total","quantidade_aprovada":100,"quantidade_recebida":100}');
SQL
encerrar_() { psql_ -d dupla -c "begin; select set_config('request.jwt.claim.sub', 'c0000000-0000-4000-8000-00000000d001', true), set_config('request.jwt.claims', '{\"role\":\"authenticated\"}', true); select public.fechar_ocorrencia_fornecedor((select id from public.pedido_ocorrencias where ocorrencia_id = '$1'), 'x'); select pg_sleep($2); commit" >/dev/null; }
encerrar_ D1 2 & PRIMEIRA=$!
sleep 0.7; encerrar_ D2 0; wait "$PRIMEIRA"
psql_ -d dupla -c "do \$\$ begin if (select status from public.pagamentos where numero = 'PG-DUPLA') <> 'aprovado' then raise exception 'encerradas juntas, o saldo ficou preso'; end if; end \$\$"
psql_ -f "$AQUI/ocorrencia_fornecedor.test.sql"
aplicar_ "$ROLLBACK_SALDO"
psql_ -f "$AQUI/ocorrencia_fornecedor.test.sql"
echo "--- rollback da ocorrencia e nova aplicacao"
psql_ -f "$ROLLBACK_OC"
psql_ -c "DO \$\$ BEGIN
  IF to_regprocedure('public.registrar_ocorrencia_aberta(uuid,text,timestamptz,jsonb,jsonb)') IS NOT NULL
     OR to_regprocedure('public.fechar_ocorrencia_fornecedor(uuid,text)') IS NOT NULL THEN
    RAISE EXCEPTION 'rollback nao removeu as RPCs da ocorrencia';
  END IF;
  -- A tabela de ocorrencias NAO e apagada no rollback (histórico de ocorrência real nao se perde);
  -- o rollback a deixa somente-leitura e remove os gatilhos que mexiam na parcela.
  IF to_regclass('public.pedido_ocorrencias') IS NULL THEN
    RAISE EXCEPTION 'rollback apagou o historico de pedido_ocorrencias';
  END IF;
  IF to_regclass('public.pagamentos_estorna_retencao') IS NOT NULL
     OR EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'pedido_ocorrencias_segura_parcela') THEN
    RAISE EXCEPTION 'rollback nao removeu os gatilhos da ocorrencia';
  END IF;
  IF to_regprocedure('public.registrar_triagem_ok(uuid,text,timestamptz,jsonb,jsonb)') IS NULL THEN
    RAISE EXCEPTION 'rollback derrubou a triagem.ok junto';
  END IF;
  IF public.ocorrencias_abertas_do_pedido(gen_random_uuid()) <> 0 THEN
    RAISE EXCEPTION 'rollback nao neutralizou a guarda de ocorrencia';
  END IF;
END \$\$;"
psql_ -f "$MIG_OC"
psql_ -f "$MIG3"
echo "triagem.ok + ocorrencia.aberta SQL: OK"
