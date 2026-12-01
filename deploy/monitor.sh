#!/bin/sh
set -eu

avisar() {
  mensagem=$1
  printf '[monitor] %s %s\n' "$(date -u +%FT%TZ)" "$mensagem"

  if [ -n "${MONITOR_TELEGRAM_TOKEN:-}" ] && [ -n "${MONITOR_TELEGRAM_CHAT:-}" ]; then
    if ! curl -fs --max-time 10 --output /dev/null \
      --data-urlencode "chat_id=$MONITOR_TELEGRAM_CHAT" \
      --data-urlencode "text=$mensagem" \
      "https://api.telegram.org/bot$MONITOR_TELEGRAM_TOKEN/sendMessage" 2>/dev/null; then
      printf '[monitor] Falha ao enviar aviso ao Telegram.\n'
    fi
  fi
}

verificar_http() {
  codigo=$(curl -fsL --max-time 10 --output /dev/null --write-out '%{http_code}' -- "$1") || return 1
  case "$codigo" in
    2??) return 0 ;;
    *) return 1 ;;
  esac
}

verificar_backup() {
  mais_recente=0
  for arquivo in /backups/cardapio-*.dump; do
    [ -f "$arquivo" ] || continue
    modificado=$(stat -c %Y "$arquivo") || continue
    if [ "$modificado" -gt "$mais_recente" ]; then
      mais_recente=$modificado
    fi
  done
  [ "$mais_recente" -gt 0 ] && [ "$((inicio - mais_recente))" -le "$((26 * 3600))" ]
}

verificar_disco() {
  uso=$(df -P /backups | awk 'NR == 2 { sub(/%$/, "", $5); print $5 }')
  [ -n "$uso" ] && [ "$uso" -le 90 ]
}

# Cada item guarda seu estado entre rodadas: normal, uma falha ou alerta aberto.
avaliar() {
  item=$1
  estado=$2
  shift 2
  if "$@"; then
    if [ "$estado" = alerta ]; then
      avisar "Cardápio produção — Normalizado: $item"
    fi
    estado=normal
  elif [ "$estado" = normal ]; then
    estado=falha
  elif [ "$estado" = falha ]; then
    avisar "Cardápio produção — Alerta: $item"
    estado=alerta
  fi
}

api=normal
web=normal
publica=normal
backup=normal
disco=normal
printf '[monitor] Iniciado. Verificações a cada 60 segundos.\n'

while true; do
  inicio=$(date +%s)
  avaliar 'API' "$api" verificar_http http://api:3000/health/pronto
  api=$estado
  avaliar 'Web interna' "$web" verificar_http http://web/
  web=$estado
  if [ -n "${MONITOR_URL_PUBLICA:-}" ]; then
    avaliar 'URL pública' "$publica" verificar_http "$MONITOR_URL_PUBLICA"
    publica=$estado
  fi
  avaliar 'Backup do banco (prazo de 26 h)' "$backup" verificar_backup
  backup=$estado
  avaliar 'Disco de backups (limite de 90%)' "$disco" verificar_disco
  disco=$estado

  espera=$((inicio + 60 - $(date +%s)))
  if [ "$espera" -gt 0 ]; then
    sleep "$espera"
  fi
done
