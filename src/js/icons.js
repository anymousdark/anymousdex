/* Ícones do tema Windows 10 para Linux (B00merang-Artwork/Windows-10), com
   opção de usar um pacote de ícones instalado no sistema (/usr/share/icons)
   resolvido pelo processo principal (IPC icons:theme-files).
   Uso: <img class="ic" data-icon="terminal" data-icon-size="24"> no HTML
   ou window.AdexIcons.img("terminal", 24, "ic") em código dinâmico.
   Chave sem correspondente no tema do sistema cai para o tema embutido. */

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
  // Mesma chave de settings.js; lida direto porque settings.js carrega depois.
  const SETTINGS_KEY = "anymousdex-settings";

  let systemFiles = null; // chave interna -> [{ size, url }] do tema do sistema
  let systemTheme = ""; // caminho/nome do tema ativo ("" = embutido)
  let themeSeq = 0;
  let themePromise = null;

  function keyOf(key) {
    return ALIAS[key] || key;
  }

  function builtinUrl(key, size) {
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

  function systemUrl(key, size) {
    if (!systemFiles) return "";
    const list = systemFiles[keyOf(key)];
    if (!Array.isArray(list) || !list.length) return "";
    const want = Number(size) || 24;
    let pick = null;
    for (const item of list) {
      if (!item || !item.url) continue;
      if (pick === null) pick = item;
      if (Number(item.size) >= want) {
        pick = item;
        break;
      }
    }
    return pick ? pick.url : "";
  }

  function url(key, size) {
    return systemUrl(key, size) || builtinUrl(key, size);
  }

  function img(key, size, cls) {
    const s = Math.round(Number(size) || 24);
    const src = url(key, s);
    if (!src) return "";
    // data-icon/data-icon-size fazem este <img> ser reidratado ao trocar de tema.
    return `<img class="ic${cls ? " " + cls : ""}" src="${src}" data-icon="${keyOf(key)}" data-icon-size="${s}" width="${s}" height="${s}" alt="" draggable="false">`;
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

  function persistedTheme() {
    try {
      if (window.AdexSettings && typeof window.AdexSettings.get === "function") {
        return window.AdexSettings.get("iconTheme") || "";
      }
    } catch (err) {
      /* segue para a leitura direta do localStorage */
    }
    try {
      const data = JSON.parse(localStorage.getItem(SETTINGS_KEY) || "{}");
      return typeof data.iconTheme === "string" ? data.iconTheme : "";
    } catch (err) {
      return "";
    }
  }

  // Ativa um tema do sistema (caminho ou nome). "" volta ao embutido.
  // Idempotente: chamar com o tema já ativo/carregando não refaz o IPC.
  function setTheme(theme) {
    const value = typeof theme === "string" ? theme.trim() : "";
    if (value === systemTheme) return themePromise || Promise.resolve();
    const seq = ++themeSeq;
    systemTheme = value;
    if (!value) {
      systemFiles = null;
      themePromise = null;
      hydrate();
      return Promise.resolve();
    }
    const api = window.anymousdex && window.anymousdex.icons;
    if (!api || typeof api.themeFiles !== "function") {
      systemFiles = null;
      hydrate();
      return Promise.resolve();
    }
    themePromise = (async () => {
      try {
        const res = await api.themeFiles(value);
        if (seq !== themeSeq) return; // uma troca mais nova já venceu
        systemFiles =
          res && !res.error && res.files && Object.keys(res.files).length ? res.files : {};
      } catch (err) {
        if (seq !== themeSeq) return;
        systemFiles = null;
      }
      hydrate();
    })();
    return themePromise;
  }

  function initTheme() {
    const saved = persistedTheme();
    if (saved) setTheme(saved);
  }

  window.AdexIcons = {
    url,
    img,
    hydrate,
    setTheme,
    theme: () => systemTheme,
    has: (key) =>
      Boolean(DATA[keyOf(key)]) ||
      Boolean(systemFiles && Array.isArray(systemFiles[keyOf(key)]) && systemFiles[keyOf(key)].length),
  };

  initTheme();

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => {
      hydrate();
      // settings.js já carregou aqui: garante o tema persistido e segue mudanças.
      initTheme();
      if (window.AdexSettings && typeof window.AdexSettings.onChange === "function") {
        window.AdexSettings.onChange((key, value) => {
          if (key === "iconTheme" || key === "*") setTheme(persistedTheme());
        });
      }
    });
  } else {
    hydrate();
  }
})();
