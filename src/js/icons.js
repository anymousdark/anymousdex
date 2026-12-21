/* Ícones do tema Windows 10 para Linux (B00merang-Artwork/Windows-10).
   Uso: <img class="ic" data-icon="terminal" data-icon-size="24"> no HTML
   ou window.AdexIcons.img("terminal", 24, "ic") em código dinâmico. */

(() => {
  const BASE = "../assets/icons/win10/";
  const DATA = window.ADEX_WIN10_ICONS || {};
  const SIZES = [16, 24, 32, 48, 256];
  const ALIAS = {
    pc: "computer",
    root: "computer",
    bin: "trash",
    "recycle-bin": "trash",
    explorer: "files",
    paint: "mime-image",
    "mime-folder": "folder",
  };

  function keyOf(key) {
    return ALIAS[key] || key;
  }

  function url(key, size) {
    const entry = DATA[keyOf(key)];
    if (!entry) return "";
    const want = Number(size) || 24;
    let pick = null;
    for (const s of SIZES) {
      if (!entry[String(s)]) continue;
      if (pick === null) pick = s;
      if (s >= want) {
        pick = s;
        break;
      }
    }
    return pick === null ? "" : BASE + entry[String(pick)];
  }

  function img(key, size, cls) {
    const s = Math.round(Number(size) || 24);
    const src = url(key, s);
    if (!src) return "";
    return `<img class="ic${cls ? " " + cls : ""}" src="${src}" width="${s}" height="${s}" alt="" draggable="false">`;
  }

  function hydrate(root) {
    const scope = root && root.querySelectorAll ? root : document;
    for (const el of scope.querySelectorAll("[data-icon]")) {
      const key = el.dataset.icon;
      const size = Math.round(Number(el.dataset.iconSize) || 24);
      const src = url(key, size);
      if (!src) continue;
      if (el.tagName === "IMG") {
        el.src = src;
        el.width = size;
        el.height = size;
        el.draggable = false;
      } else {
        el.innerHTML = img(key, size);
      }
    }
  }

  window.AdexIcons = {
    url,
    img,
    hydrate,
    has: (key) => Boolean(DATA[keyOf(key)]),
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => hydrate());
  } else {
    hydrate();
  }
})();
