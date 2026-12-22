#!/usr/bin/env bash
# Sessão Wayland da interface AnymousDEX usando cage (compositor kiosk).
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
  echo "[anymousdex-wayland-session] executável anymousdex não encontrado" >&2
  exit 1
fi

if ! command -v cage >/dev/null 2>&1; then
  echo "[anymousdex-wayland-session] cage não instalado; use a sessão X11 ou instale cage" >&2
  exit 1
fi

unset DISPLAY
exec cage -- "$APP" --shell --ozone-platform=wayland
