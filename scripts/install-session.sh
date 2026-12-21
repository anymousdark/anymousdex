#!/usr/bin/env bash
# Integra a interface AnymousDEX na sessão Linux atual.
#   ./scripts/install-session.sh           instala a sessão de login (precisa de sudo)
#   ./scripts/install-session.sh --now     abre a interface agora, na sessão atual
#   ./scripts/install-session.sh --uninstall
set -euo pipefail

APP_DIR="$(cd "$(dirname "$0")/.." && pwd)"
MODE="${1:-install}"

case "$MODE" in
  --now|now)
    if command -v anymousdex >/dev/null 2>&1; then
      exec anymousdex --shell
    else
      exec "$APP_DIR/node_modules/electron/dist/electron" "$APP_DIR" --shell --no-sandbox
    fi
    ;;
  --uninstall|uninstall)
    sudo rm -f /usr/share/xsessions/anymousdex.desktop /usr/bin/anymousdex-session
    echo "Sessão AnymousDEX removida da tela de login."
    ;;
  *)
    sudo install -Dm755 "$APP_DIR/scripts/anymousdex-session.sh" /usr/bin/anymousdex-session
    sudo install -Dm644 "$APP_DIR/scripts/anymousdex.desktop" /usr/share/xsessions/anymousdex.desktop
    echo "Sessão instalada: saia da conta e escolha 'AnymousDEX' na tela de login."
    echo "Para testar agora, sem sair: $0 --now"
    ;;
esac
