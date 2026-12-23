#!/usr/bin/env bash
# Gera o .deb da INTERFACE de desktop (sessão de login) do AnymousDEX.
# Quem quer só o app instala "anymousdex"; quem quer o desktop completo instala
# "anymousdex-desktop" (que depende do app).
set -euo pipefail

APP_DIR="$(cd "$(dirname "$0")/.." && pwd)"
VERSION="$(node -p "require('$APP_DIR/package.json').version")"
ARCH="amd64"
NAME="anymousdex-desktop"
BUILD="/tmp/opencode/deb-desktop-build"
PKG="$BUILD/${NAME}_${VERSION}_${ARCH}"
OUT="$APP_DIR/dist"

echo ">> montando $NAME $VERSION ($ARCH)"
rm -rf "$PKG"
mkdir -p "$PKG/DEBIAN" \
         "$PKG/usr/bin" \
         "$PKG/usr/share/wayland-sessions" \
         "$PKG/usr/share/doc/$NAME"

install -m 755 "$APP_DIR/scripts/anymousdex-labwc-session.sh" "$PKG/usr/bin/anymousdex-labwc-session"
install -m 644 "$APP_DIR/scripts/anymousdex-labwc.desktop" "$PKG/usr/share/wayland-sessions/anymousdex-labwc.desktop"
cp "$APP_DIR/README.md" "$PKG/usr/share/doc/$NAME/README.md"

INSTALLED_SIZE="$(du -sk --exclude=DEBIAN "$PKG" | cut -f1)"
cat > "$PKG/DEBIAN/control" <<CONTROL
Package: $NAME
Version: $VERSION
Section: x11
Priority: optional
Architecture: $ARCH
Maintainer: anymousdark <anymousdark@users.noreply.github.com>
Installed-Size: $INSTALLED_SIZE
Depends: anymousdex (= $VERSION), labwc, xwayland
Recommends: openbox, network-manager, pipewire, wireplumber, upower, xdg-desktop-portal-gtk
Description: AnymousDEX Desktop - interface completa em sessão gráfica
 Sessão de login da interface AnymousDEX (compositor labwc) para usar o
 AnymousDEX como desktop completo no Linux.
CONTROL

mkdir -p "$OUT"
dpkg-deb --build --root-owner-group "$PKG" "$OUT/${NAME}_${VERSION}_${ARCH}.deb"
echo ">> pronto: $OUT/${NAME}_${VERSION}_${ARCH}.deb"
