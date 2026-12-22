#!/usr/bin/env bash
# Sessão X11 da interface AnymousDEX.
# A interface ocupa a tela inteira; um gerenciador de janelas leve (openbox)
# é iniciado junto para que diálogos nativos funcionem bem.
set -u

APP=""
for candidate in /usr/bin/anymousdex /usr/local/bin/anymousdex "$HOME/.local/bin/anymousdex"; do
  if [ -x "$candidate" ]; then
    APP="$candidate"
    break
  fi
done
if [ -z "$APP" ]; then
  APP="$(command -v anymousdex 2>/dev/null || true)"
fi
if [ -z "$APP" ]; then
  echo "[anymousdex-session] executável anymousdex não encontrado" >&2
  exit 1
fi

WM_PID=""
if command -v openbox >/dev/null 2>&1; then
  openbox &
  WM_PID=$!
fi

# Sessão X11: ignora um Wayland herdado do ambiente e usa X11.
unset WAYLAND_DISPLAY
"$APP" --shell --ozone-platform=x11
STATUS=$?

if [ -n "$WM_PID" ]; then
  kill "$WM_PID" 2>/dev/null
fi
exit "$STATUS"
