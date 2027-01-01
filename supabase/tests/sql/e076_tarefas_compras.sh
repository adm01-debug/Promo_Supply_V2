#!/usr/bin/env bash
# Prova permanente da E076 (20261222120000_promo_tarefas_supply_compras.sql): a
# adocao do promo-tarefas no Supply. Sobe um Postgres DESCARTAVEL, aplica o kit de
# eventos real, o modelo de tarefas REAL (20261221100000), o esquema-esqueleto do
# Supply (stub) e a E076 duas vezes (prova de reaplicacao), e roda os aceites:
#   (a) quadro/colunas/regras instalados;
#   (b) pagamento.efetuado cria a tarefa R-02 no comprador, uma so vez;
#   (c) OCF no prazo cria R-22; fora do prazo nao cria; OCF repetida nao duplica;
#   (d) prazo de reclamacao: LTP em dias corridos, SPOT em dias uteis;
#   (e) varrer prazos encolhe o prazo da reclamacao ate o limite do fornecedor;
#   (f) a E076 nao desfaz a 20261221213000: compra.emitida sai so pelo kit, com o
#       endereco de coleta; contrato incompleto vira falha;
#   (g) coleta autorizada sai assinada para a Loggi;
#   (h) pedido.criado cria R-16 e nao duplica;
#   (i) os.fechada cria R-17 com prazo no fim do mesmo dia util, e a menos de 1 hora
#       das 18:00 no meio-dia do proximo dia util, nos dois lados do relogio;
#   (j) os mesmos aceites com o gatilho da evento_inbox instalado, como em producao: ele
#       entrega ao motor, com os dados crus, toda linha nova sem carimbo;
#   e a E076 e' reaplicavel sem duplicar quadro/regras.
# Nunca aponta para o banco de verdade: TMP proprio, socket proprio, trap de limpeza.
set -euo pipefail

RAIZ="$(cd "$(dirname "${BASH_SOURCE[0]}")/../../.." && pwd)"
PGBIN="${PGBIN:-$(ls -d /usr/lib/postgresql/*/bin 2>/dev/null | sort -V | tail -1)}"
for bin in initdb pg_ctl psql; do
  [ -x "$PGBIN/$bin" ] || { echo "ERRO: $PGBIN/$bin nao encontrado (defina PGBIN)." >&2; exit 2; }
done

TMP="$(mktemp -d)"
PORTA="$(( 54000 + (RANDOM % 1000) ))"
cleanup() {
  "$PGBIN/pg_ctl" -D "$TMP/dados" -m immediate stop >/dev/null 2>&1 || true
  rm -rf "$TMP"
}
trap cleanup EXIT

"$PGBIN/initdb" -D "$TMP/dados" -U postgres --no-sync >/dev/null 2>&1
"$PGBIN/pg_ctl" -D "$TMP/dados" -l "$TMP/log" \
  -o "-c listen_addresses='' -c unix_socket_directories='$TMP' -p $PORTA" start >/dev/null
psql_() { "$PGBIN/psql" -h "$TMP" -p "$PORTA" -U postgres -d postgres -v ON_ERROR_STOP=1 -q "$@"; }
# pg_cron de mentira: a extensao real precisa de shared_preload_libraries e de um dado
# de verdade; o que a E076 consulta e o NOME em pg_extension. Uma linha a mao em
# pg_extension (superusuario deste cluster descartavel) basta e nao toca no Postgres
# do sistema; o schema `cron` de verdade e' criado pelo stub.
psql_ <<'SQL'
insert into pg_catalog.pg_extension (oid, extname, extowner, extnamespace, extrelocatable, extversion)
select ((select coalesce(max(oid::bigint), 16000) from pg_catalog.pg_extension) + 1)::oid, 'pg_cron',
       (select oid from pg_catalog.pg_roles where rolname = current_user),
       (select oid from pg_catalog.pg_namespace where nspname = 'pg_catalog'), false, '1.0'
where not exists (select 1 from pg_catalog.pg_extension where extname = 'pg_cron');
SQL

KIT="$RAIZ/supabase/migrations/20261211160000_promo_eventos.sql"
EMITIDA="$RAIZ/supabase/migrations/20261221213000_compra_emitida_pela_outbox_do_kit.sql"
MODELO="$RAIZ/supabase/migrations/20261221100000_promo_tarefas_modelo.sql"
MIG="$RAIZ/supabase/migrations/20261222120000_promo_tarefas_supply_compras.sql"
# 20261230120000 reescreve o gatilho do prazo da R-17 (o "+1" duplo depois das 18:00).
R17="$RAIZ/supabase/migrations/20261230120000_r17_prazo_fim_do_expediente.sql"
# Aceite (j): o kit que traz o gatilho e a migration que carimba o evento na entrada.
GATILHO="$RAIZ/supabase/migrations/20261227095000_promo_eventos_01931.sql"
CARIMBO="$RAIZ/supabase/migrations/20270110120000_evento_entra_carimbado.sql"
# 20270110130000: O.S. fechada depois das 17:00 vence na manha do proximo dia util.
PRAZO="$RAIZ/supabase/migrations/20270110130000_prazo_os_fechada_no_fim_do_dia.sql"
DIR="$RAIZ/supabase/tests/sql"

echo "== stub do Supply"
psql_ -c "create schema if not exists cron"
psql_ -f "$DIR/e076_tarefas_compras.stub.sql"
echo "== kit de eventos"
psql_ -f "$KIT"
echo "== modelo de tarefas"
psql_ -f "$MODELO"
# O gatilho a2 vem de migrations que este harness nao aplica: nasce aqui sobre uma
# funcao vazia, e a 20261221213000 (ja em producao) poe a funcao de verdade.
psql_ <<'SQL'
create function public.publicar_compra_emitida() returns trigger language plpgsql as 'begin return new; end';
create trigger a2_publica_compra_emitida after insert or update of status on public.pedidos
 for each row execute function public.publicar_compra_emitida();
SQL
echo "== compra.emitida pela outbox do kit (como em producao)"
psql_ -f "$EMITIDA"
# Arquivo com BOM e' recusado pelo aplicador do Supabase ("syntax error at or near"),
# mas o psql aceita calado: sem esta conferencia o teste passa e a producao trava.
if [ "$(head -c 3 "$MIG" | od -An -tx1 | tr -d ' \n')" = "efbbbf" ]; then
  echo "ERRO: $MIG comeca com BOM (caractere invisivel) e nao aplica em producao." >&2; exit 1
fi
echo "== E076 (1a aplicacao)"
psql_ -f "$MIG"
echo "== 20261230120000 (prazo da R-17 sem o +1 duplo depois das 18:00)"
psql_ -f "$R17"
psql_ -f "$PRAZO"
psql_ -c "create database com_gatilho template postgres"
echo "== aceites"
psql_ -f "$DIR/e076_tarefas_compras.test.sql"
echo "== E076 reaplicada (idempotencia)"
psql_ -f "$MIG"
psql_ -f "$R17"
psql_ -f "$PRAZO"
psql_ -c "select case when (select count(*) from public.regras_tarefa where nome like 'R-%') = 4
                           and (select count(*) from public.tarefa_quadros where sistema = 'supply') = 1
                      then 'ok' else 'ERRO: reaplicacao duplicou quadro/regras' end" > /dev/null
echo "== aceites com o gatilho da evento_inbox (como em producao)"
psql_ -d com_gatilho -f "$GATILHO"
# Esta versao do kit recria a visao sem a opcao; a 20270110100000 ja a repos em producao.
psql_ -d com_gatilho -c "alter view public.evento_fila_saude set (security_invoker = on)"
psql_ -d com_gatilho -f "$CARIMBO"
psql_ -d com_gatilho -f "$CARIMBO"
psql_ -d com_gatilho -f "$DIR/e076_tarefas_compras.test.sql"
echo "== a saude da agenda vigia o robo de prazos, mesmo depois de subir o kit"
# A subida do kit 0.23.1 recriou a funcao sem o job do Supply: a ultima definicao tem de te-lo.
ULTIMA="$(grep -liE 'create or replace function public\.promo_tarefas_agenda_saude' "$RAIZ"/supabase/migrations/*.sql | sort | tail -1)"
grep -qE "v_jobs constant.*'tarefas-varrer-prazos'" "$ULTIMA" || {
  echo "ERRO: $(basename "$ULTIMA") recria promo_tarefas_agenda_saude sem o job tarefas-varrer-prazos." >&2; exit 1; }
VIGIA="$RAIZ/supabase/migrations/20270113100000_vigia_o_robo_de_prazos_das_tarefas.sql"
vigia_() { psql_ -At -c "select count(*) from public.promo_tarefas_agenda_saude() where nome = 'tarefas-varrer-prazos' and agendado and ativo"; }
# colunas do pg_cron de verdade que o stub nao traz e a funcao le
psql_ -c "alter table cron.job add column if not exists database text not null default current_database()"
psql_ -f "$RAIZ/supabase/rollbacks/20270113100000_revert_vigia_o_robo_de_prazos_das_tarefas.sql"
[ "$(vigia_)" = 0 ] || { echo "ERRO: o desfazer nao devolveu a lista do kit." >&2; exit 1; }
psql_ -f "$VIGIA"
psql_ -f "$VIGIA"
[ "$(vigia_)" = 1 ] || { echo "ERRO: o robo de prazos ficou fora da vigilancia." >&2; exit 1; }
echo "OK e076_tarefas_compras"
