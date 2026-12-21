#!/usr/bin/env bash
# Sessão X11 da interface AnymousDEX.
# A interface ocupa a tela inteira; um gerenciador de janelas leve (openbox)
# é iniciado junto para que diálogos nativos funcionem bem.
set -u

WM_PID=""
if command -v openbox >/dev/null 2>&1; then
  openbox &
  WM_PID=$!
fi

/usr/bin/anymousdex --shell
STATUS=$?

if [ -n "$WM_PID" ]; then
  kill "$WM_PID" 2>/dev/null
fi
exit "$STATUS"
