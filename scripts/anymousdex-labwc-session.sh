#!/usr/bin/env bash
# Sessão Wayland AnymousDEX com labwc (gerencia apps externos como janelas).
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
  echo "[anymousdex-labwc-session] executável anymousdex não encontrado" >&2
  exit 1
fi
if ! command -v labwc >/dev/null 2>&1; then
  echo "[anymousdex-labwc-session] labwc não instalado" >&2
  exit 1
fi

CONF="${XDG_CONFIG_HOME:-$HOME/.config}/anymousdex-labwc"
mkdir -p "$CONF"
if [ ! -f "$CONF/rc.xml" ]; then
  cat > "$CONF/rc.xml" <<'XML'
<?xml version="1.0"?>
<labwc_config>
  <core>
    <gap>0</gap>
  </core>
  <windowRules>
    <windowRule identifier="anymousdex" skipTaskbar="yes" />
  </windowRules>
</labwc_config>
XML
fi

export ANIMOUSDEX_NO_FULLSCREEN=1
exec labwc -C "$CONF" -S "$APP --shell --ozone-platform=wayland"
