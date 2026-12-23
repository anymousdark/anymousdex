#!/usr/bin/env bash
# Gera o pacote .deb do AnymousDEX.
set -euo pipefail

APP_DIR="$(cd "$(dirname "$0")/.." && pwd)"
VERSION="$(node -p "require('$APP_DIR/package.json').version")"
ARCH="amd64"
NAME="anymousdex"
BUILD="/tmp/opencode/deb-build"
PKG="$BUILD/${NAME}_${VERSION}_${ARCH}"
OUT="$APP_DIR/dist"

echo ">> montando $NAME $VERSION ($ARCH)"
rm -rf "$PKG"
mkdir -p "$PKG/DEBIAN" \
         "$PKG/opt/$NAME/app" \
         "$PKG/opt/$NAME/runtime" \
         "$PKG/usr/bin" \
         "$PKG/usr/share/applications" \
         "$PKG/usr/share/xsessions" \
         "$PKG/usr/share/wayland-sessions" \
         "$PKG/usr/share/icons/hicolor/scalable/apps"

# --- runtime (electron) ---
cp -a "$APP_DIR/node_modules/electron/dist/." "$PKG/opt/$NAME/runtime/"
# reduz o tamanho: mantém só locales en-US e pt-BR
if [ -d "$PKG/opt/$NAME/runtime/locales" ]; then
  find "$PKG/opt/$NAME/runtime/locales" -type f ! -name "en-US.pak" ! -name "pt-BR.pak" -delete
fi
chmod 755 "$PKG/opt/$NAME/runtime/electron"

# --- app ---
cp "$APP_DIR/main.js" "$APP_DIR/preload.js" "$APP_DIR/package.json" "$PKG/opt/$NAME/app/"
cp -a "$APP_DIR/src" "$PKG/opt/$NAME/app/src"
mkdir -p "$PKG/opt/$NAME/app/assets"
cp -a "$APP_DIR/assets/icons" "$PKG/opt/$NAME/app/assets/icons"
mkdir -p "$PKG/opt/$NAME/app/node_modules/@xterm"
cp -a "$APP_DIR/node_modules/@xterm/." "$PKG/opt/$NAME/app/node_modules/@xterm/"
cp -a "$APP_DIR/node_modules/codemirror" "$PKG/opt/$NAME/app/node_modules/"
cp -a "$APP_DIR/node_modules/node-pty" "$PKG/opt/$NAME/app/node_modules/"
cp -a "$APP_DIR/node_modules/systeminformation" "$PKG/opt/$NAME/app/node_modules/"

# --- launcher ---
cat > "$PKG/usr/bin/$NAME" <<'LAUNCH'
#!/bin/bash
exec /opt/anymousdex/runtime/electron /opt/anymousdex/app --no-sandbox "$@"
LAUNCH
chmod 755 "$PKG/usr/bin/$NAME"

# --- menu + ícone ---
cat > "$PKG/usr/share/applications/$NAME.desktop" <<DESKTOP
[Desktop Entry]
Type=Application
Name=AnymousDEX
GenericName=Desktop
Comment=Terminal, navegador, editor, explorador de arquivos e monitor de sistema num ambiente de trabalho
Exec=$NAME %f
Icon=$NAME
Terminal=false
Categories=System;TerminalEmulator;
Keywords=terminal;monitor;system;desktop;
StartupNotify=true
DESKTOP

cp "$APP_DIR/assets/anymousdex.svg" "$PKG/usr/share/icons/hicolor/scalable/apps/$NAME.svg"

# --- documentação ---
mkdir -p "$PKG/usr/share/doc/$NAME"
cp "$APP_DIR/README.md" "$PKG/usr/share/doc/$NAME/README.md"


# --- sessão de interface (login em tela cheia) ---
install -m 755 "$APP_DIR/scripts/anymousdex-session.sh" "$PKG/usr/bin/anymousdex-session"
install -m 644 "$APP_DIR/scripts/anymousdex.desktop" "$PKG/usr/share/xsessions/anymousdex.desktop"
install -m 755 "$APP_DIR/scripts/anymousdex-wayland-session.sh" "$PKG/usr/bin/anymousdex-wayland-session"
install -m 644 "$APP_DIR/scripts/anymousdex-wayland.desktop" "$PKG/usr/share/wayland-sessions/anymousdex.desktop"
install -m 755 "$APP_DIR/scripts/anymousdex-labwc-session.sh" "$PKG/usr/bin/anymousdex-labwc-session"
install -m 644 "$APP_DIR/scripts/anymousdex-labwc.desktop" "$PKG/usr/share/wayland-sessions/anymousdex-labwc.desktop"

# --- control ---
INSTALLED_SIZE="$(du -sk --exclude=DEBIAN "$PKG" | cut -f1)"
cat > "$PKG/DEBIAN/control" <<CONTROL
Package: $NAME
Version: $VERSION
Section: utils
Priority: optional
Architecture: $ARCH
Maintainer: anymousdark <anymousdark@users.noreply.github.com>
Installed-Size: $INSTALLED_SIZE
Depends: libgtk-3-0 | libgtk-3-0t64, libnss3, libnotify4, libxtst6, libatspi2.0-0 | libatspi2.0-0t64, xdg-utils, cage | openbox
Recommends: network-manager, pipewire, wireplumber, upower, xdg-desktop-portal-gtk, openbox, labwc
Description: AnymousDEX - ambiente de trabalho estilo Windows 10
 Terminal, navegador, editor de texto, explorador de arquivos,
 monitor de sistema, widgets, calculadora, calendário e notas
 num ambiente de trabalho com janelas, barra de tarefas e menu iniciar.
CONTROL

mkdir -p "$OUT"
dpkg-deb --build --root-owner-group "$PKG" "$OUT/${NAME}_${VERSION}_${ARCH}.deb"
echo ">> pronto: $OUT/${NAME}_${VERSION}_${ARCH}.deb"
