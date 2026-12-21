#!/usr/bin/env bash
# Gera o pacote Windows (portátil) do AnymousDEX: zip com AnymousDEX.exe.
# Um instalador .exe de verdade (NSIS) precisa de Wine - veja o README.
set -euo pipefail

APP_DIR="$(cd "$(dirname "$0")/.." && pwd)"
VERSION="$(node -p "require('$APP_DIR/package.json').version")"
DIST="$APP_DIR/dist"
WIN_DIR="$DIST/win/AnymousDEX"
ZIP_SRC="$APP_DIR/vendor/electron-v45.8.2-win32-x64.zip"
ZIP_OUT="$DIST/AnymousDEX-win32-x64-${VERSION}.zip"

if [ ! -f "$ZIP_SRC" ]; then
  echo ">> baixando Electron para Windows…"
  mkdir -p "$APP_DIR/vendor"
  curl -L --retry 5 -o "$ZIP_SRC" \
    https://github.com/electron/electron/releases/download/v45.8.2/electron-v45.8.2-win32-x64.zip
fi

echo ">> montando pacote Windows"
rm -rf "$DIST/win"
mkdir -p "$WIN_DIR"
unzip -q -o "$ZIP_SRC" -d "$WIN_DIR"
mv "$WIN_DIR/electron.exe" "$WIN_DIR/AnymousDEX.exe"
rm -f "$WIN_DIR/resources/default_app.asar"

APP="$WIN_DIR/resources/app"
mkdir -p "$APP/node_modules/@xterm"
cp "$APP_DIR/main.js" "$APP_DIR/preload.js" "$APP_DIR/package.json" "$APP/"
cp -a "$APP_DIR/src" "$APP/src"
mkdir -p "$APP/assets"
cp -a "$APP_DIR/assets/icons" "$APP/assets/icons"
cp -a "$APP_DIR/node_modules/@xterm/." "$APP/node_modules/@xterm/"
cp -a "$APP_DIR/node_modules/codemirror" "$APP/node_modules/"
cp -a "$APP_DIR/node_modules/systeminformation" "$APP/node_modules/"

# node-pty: usa os prebuilds win32 se existirem no pacote
mkdir -p "$APP/node_modules/node-pty"
cp -a "$APP_DIR/node_modules/node-pty/." "$APP/node_modules/node-pty/" 2>/dev/null || true
rm -rf "$APP/node_modules/node-pty/build" 2>/dev/null || true
if [ -d "$APP_DIR/node_modules/node-pty/prebuilds/win32-x64" ]; then
  cp -a "$APP_DIR/node_modules/node-pty/prebuilds/win32-x64" "$APP/node_modules/node-pty/prebuilds/" 2>/dev/null || true
fi

mkdir -p "$DIST"
( cd "$DIST/win" && zip -qr "$ZIP_OUT" AnymousDEX )
echo ">> pronto: $ZIP_OUT"
