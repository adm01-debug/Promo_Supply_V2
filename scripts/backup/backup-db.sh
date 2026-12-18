#!/bin/sh
# backup-db.sh - dump offline do banco (pg_dump formato custom) com verificacao e retencao.
#
# POR QUE EXISTE: DOCS/BACKUP_STRATEGY.md:143 listava "No automated off-site backup
# script" como gap HIGH e :41 apontava este arquivo como "to be created". Medido em
# 11/12/2026 no projeto lmypcdfsrgfftzhxawao: walg_enabled=true, pitr_enabled=false e
# a lista de backups do Supabase VAZIA - nao existe ponto de restauracao hoje. O dump
# deste script e a unica copia restaurável enquanto o plano nao tiver backup gerenciado.
#
# Uso:
#   SUPABASE_DB_URL="postgresql://postgres.<ref>:<senha>@aws-1-us-west-2.pooler.supabase.com:5432/postgres" \
#     sh scripts/backup/backup-db.sh
#
# Duas condicoes de ambiente medidas em 11/12/2026 (o script nao as adivinha):
#   - Conexao direta (db.<ref>.supabase.co) resolve so em IPv6 e nao responde em
#     host sem rota IPv6. Use o pooler session-mode aws-1-us-west-2:5432 com
#     usuario postgres.<ref>. Porta 6543 (transaction mode) nao serve para pg_dump.
#   - pg_dump local precisa ser >= major do servidor (hoje 17.6); cliente 16 aborta
#     com "server version mismatch".
#
# Ambiente:
#   SUPABASE_DB_URL      obrigatoria (porta 5432/session 6543; nunca no argv)
#   BACKUP_DIR           destino local (default: ~/backups/promo-supply)
#   BACKUP_RETENCAO_DIAS quantos dias manter localmente (default: 7)
#   BACKUP_RCLONE_REMOTE opcional, ex.: "r2:promo-supply-backups" - copia para fora
#   BACKUP_MIN_BYTES     tamanho minimo aceito para o dump (default: 10240)
#
# Exit: 0 dump valido e enviado (quando configurado); 1 falha; 75 nada a fazer.
#
# NAO imprime a URL: pg_dump recebe a credencial por PGDATABASE/lowercase, nao no argv.
set -eu

log() { printf "%s backup-db: %s\n" "$(date -u +%Y-%m-%dT%H:%M:%SZ)" "$1" >&2; }
fail() { log "erro: $1"; exit 1; }

if [ -z "${SUPABASE_DB_URL:-}" ]; then
  fail "SUPABASE_DB_URL nao definida no ambiente (a credencial nunca vai no argv)."
fi

command -v pg_dump >/dev/null 2>&1 || fail "pg_dump ausente (pacote postgresql-client)."
command -v pg_restore >/dev/null 2>&1 || fail "pg_restore ausente; sem ele nao da para verificar o dump."

BACKUP_DIR="${BACKUP_DIR:-$HOME/backups/promo-supply}"
RETENCAO="${BACKUP_RETENCAO_DIAS:-7}"
MIN_BYTES="${BACKUP_MIN_BYTES:-10240}"
RCLONE_REMOTE="${BACKUP_RCLONE_REMOTE:-}"

case "$RETENCAO" in
  ""|*[!0-9]*) fail "BACKUP_RETENCAO_DIAS deve ser inteiro >= 1 (recebido: $RETENCAO)." ;;
esac
[ "$RETENCAO" -ge 1 ] || fail "BACKUP_RETENCAO_DIAS deve ser >= 1 (recebido: $RETENCAO)."

umask 077
mkdir -p "$BACKUP_DIR" || fail "nao foi possivel criar $BACKUP_DIR"
chmod 700 "$BACKUP_DIR" 2>/dev/null || true

# Um dump por execucao; nome ordenavel e sem dois-pontos (filesystem do Windows).
ARQ="$BACKUP_DIR/promo-supply-$(date -u +%Y%m%dT%H%M%SZ).dump"
PARCIAL="$ARQ.parcial"
trap 'rm -f "$PARCIAL"' EXIT
trap 'exit 129' HUP
trap 'exit 130' INT
trap 'exit 143' TERM

# --no-owner/--no-privileges: o dump precisa poder ser restaurado em OUTRO projeto,
# onde os roles (authenticated, service_role) e o owner existem com outros OIDs.
# --compress=9 mantem o arquivo pequeno sem precisar de gzip externo.
log "iniciando dump em $PARCIAL"
if ! pg_dump --format=custom --compress=9 --no-owner --no-privileges --file="$PARCIAL" "$SUPABASE_DB_URL"; then
  fail "pg_dump falhou; o arquivo parcial e descartado pela trap."
fi

[ -f "$PARCIAL" ] || fail "pg_dump saiu 0 mas nao escreveu o arquivo."
TAM="$(wc -c < "$PARCIAL" | tr -d " ")"
if [ "$TAM" -lt "$MIN_BYTES" ]; then
  fail "dump com $TAM bytes abaixo do minimo de $MIN_BYTES; nao e um banco valido."
fi

# pg_restore --list e a unica prova barata de que o formato custom esta integro.
if ! pg_restore --list "$PARCIAL" >/dev/null 2>&1; then
  fail "dump corrompido: pg_restore --list nao leu $PARCIAL."
fi

mv "$PARCIAL" "$ARQ" || fail "nao foi possivel renomear o dump para $ARQ"
log "dump valido: $ARQ ($TAM bytes)"

if [ -n "$RCLONE_REMOTE" ]; then
  if ! command -v rclone >/dev/null 2>&1; then
    fail "BACKUP_RCLONE_REMOTE configurado mas rclone ausente; o dump local foi mantido em $ARQ."
  fi
  rclone copy "$ARQ" "$RCLONE_REMOTE" --no-traverse || fail "envio para $RCLONE_REMOTE falhou; dump local mantido em $ARQ."
  log "enviado para $RCLONE_REMOTE"
else
  log "BACKUP_RCLONE_REMOTE nao configurado: copia off-site PENDENTE (dump so local)."
fi

# Retencao so depois do envio: apagar antes de copiar deixaria a janela sem nenhuma copia.
APAGADOS=0
for antigo in "$BACKUP_DIR"/promo-supply-*.dump; do
  [ -f "$antigo" ] || continue
  [ "$antigo" = "$ARQ" ] && continue
  if [ -n "$(find "$antigo" -mtime "+$RETENCAO" 2>/dev/null)" ]; then
    rm -f "$antigo" && APAGADOS=$((APAGADOS + 1))
  fi
done
log "retencao: $APAGADOS arquivo(s) com mais de $RETENCAO dia(s) removido(s)"

printf "%s\n" "{\"status\":\"ok\",\"arquivo\":\"$ARQ\",\"bytes\":$TAM,\"offsite\":\"${RCLONE_REMOTE:-nenhum}\"}"
exit 0
