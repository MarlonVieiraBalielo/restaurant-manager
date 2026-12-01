#!/bin/sh
# Backup diário: banco (pg_dump, formato custom) + arquivos enviados (logo,
# fotos, vídeos). Guarda os últimos BACKUP_DIAS dias em /backups (pasta do
# servidor montada no compose). "backup.sh agora" faz um backup na hora e sai.
#
# Restaurar o banco (ver deploy/BACKUP.md):
#   docker compose exec -T db pg_restore -U cardapio -d cardapio --clean --if-exists < backups/cardapio-AAAA-MM-DD_HHMM.dump
set -eu

DESTINO=/backups
DIAS="${BACKUP_DIAS:-14}"
HORA="${BACKUP_HORA:-03:30}"

fazer() {
  quando=$(date +%Y-%m-%d_%H%M)
  # Grava com .tmp e renomeia: backup pela metade nunca fica com nome de bom.
  pg_dump -h db -U cardapio -d cardapio -Fc -f "$DESTINO/cardapio-$quando.dump.tmp"
  mv "$DESTINO/cardapio-$quando.dump.tmp" "$DESTINO/cardapio-$quando.dump"
  if [ -d /arquivos ]; then
    tar czf "$DESTINO/arquivos-$quando.tar.gz.tmp" -C /arquivos --exclude=./tmp .
    mv "$DESTINO/arquivos-$quando.tar.gz.tmp" "$DESTINO/arquivos-$quando.tar.gz"
  fi
  find "$DESTINO" -name 'cardapio-*.dump' -mtime +"$DIAS" -delete
  find "$DESTINO" -name 'arquivos-*.tar.gz' -mtime +"$DIAS" -delete
  find "$DESTINO" -name '*.tmp' -mmin +120 -delete
  echo "[backup] ok $quando ($(du -sh "$DESTINO" | cut -f1) no total)"
}

if [ "${1:-}" = "agora" ]; then
  fazer
  exit 0
fi

while true; do
  agora=$(date +%s)
  alvo=$(date -d "$HORA" +%s)
  [ "$alvo" -le "$agora" ] && alvo=$((alvo + 86400))
  echo "[backup] próximo às $HORA (em $(((alvo - agora) / 60)) min)"
  sleep $((alvo - agora))
  # Falha num dia (ex.: banco reiniciando) não derruba o serviço: tenta amanhã.
  fazer || echo "[backup] FALHOU — confira 'docker compose logs backup'"
done
