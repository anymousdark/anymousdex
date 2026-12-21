/* Bootstrap: relógio, temas, configurações, papel de parede e atalhos. */

(() => {
  const $ = (id) => document.getElementById(id);

  // Migração visual v3 (uma única vez): visual Windows 10 (wallpaper hero, widgets).
  if (!localStorage.getItem("adex-visual-v3")) {
    localStorage.setItem("adex-visual-v3", "1");
    localStorage.setItem("anymousdex-theme", "daylight");
    if (window.AdexSettings) {
      const current = AdexSettings.get("wallpaper");
      if (!current || current.startsWith("preset:")) AdexSettings.set("wallpaper", "preset:hero");
    }
  }

  // Migração visual v4 (uma única vez): tema escuro como padrão.
  if (!localStorage.getItem("adex-visual-v4")) {
    localStorage.setItem("adex-visual-v4", "1");
    localStorage.setItem("anymousdex-theme", "dark");
  }

  // Migração visual v5 (uma única vez): widgets desligados por padrão.
  if (!localStorage.getItem("adex-visual-v5")) {
    localStorage.setItem("adex-visual-v5", "1");
    if (window.AdexSettings) AdexSettings.set("showWidgets", false);
  }

  // ------------------------------------------------------------------ //
  // Relógio da barra de tarefas
  // ------------------------------------------------------------------ //

  function updateCalendarTile(now) {
    const dayEl = $("tile-cal-day");
    const monthEl = $("tile-cal-month");
    if (dayEl) dayEl.textContent = String(now.getDate());
    if (monthEl) {
      monthEl.textContent = now
        .toLocaleDateString("pt-BR", { month: "short" })
        .replace(".", "")
        .toUpperCase();
    }
  }

  function tickClock() {
    const now = new Date();
    $("tray-time").textContent = now.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
    $("tray-date").textContent = now.toLocaleDateString("pt-BR", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    });
    updateCalendarTile(now);
  }

  tickClock();
  setInterval(tickClock, 1000);

  // ------------------------------------------------------------------ //
  // Temas
  // ------------------------------------------------------------------ //

  const themeSelect = $("set-theme");

  function applyTheme(name) {
    if (!window.ADEX_THEMES[name]) name = "dark";
    document.documentElement.dataset.theme = name;
    localStorage.setItem("anymousdex-theme", name);
    if (window.AdexTerm) window.AdexTerm.applyThemeToTerminals();
    if (themeSelect && themeSelect.value !== name) themeSelect.value = name;
  }

  if (themeSelect) {
    for (const [name, theme] of Object.entries(window.ADEX_THEMES)) {
      const opt = document.createElement("option");
      opt.value = name;
      opt.textContent = theme.label;
      themeSelect.appendChild(opt);
    }
  }

  applyTheme(localStorage.getItem("anymousdex-theme") || "dark");
  if (window.AdexSettings) applyAccent(AdexSettings.get("accentColor"));

  // ------------------------------------------------------------------ //
  // Configurações
  // ------------------------------------------------------------------ //

  const overlay = $("settings-overlay");
  const termFont = $("set-term-font");
  const termFontVal = $("set-term-font-val");
  const cursorBlink = $("set-cursor-blink");
  const scrollback = $("set-scrollback");
  const homepage = $("set-homepage");
  const editorFont = $("set-editor-font");
  const editorFontVal = $("set-editor-font-val");
  const widgetsChk = $("set-widgets");
  const accentInput = $("set-accent");
  const accentReset = $("set-accent-reset");

  function applyAccent(color) {
    const root = document.documentElement;
    const vars = ["--accent", "--accent-fill", "--accent-2", "--accent-fill-2"];
    if (color) {
      for (const v of vars) root.style.setProperty(v, color);
    } else {
      for (const v of vars) root.style.removeProperty(v);
    }
  }

  function openSettings() {
    syncSettingsInputs();
    overlay.classList.remove("hidden");
  }

  function closeSettings() {
    overlay.classList.add("hidden");
  }

  function syncSettingsInputs() {
    const S = window.AdexSettings;
    termFont.value = S.get("termFontSize");
    termFontVal.textContent = `${S.get("termFontSize")}px`;
    cursorBlink.checked = S.get("cursorBlink");
    scrollback.value = S.get("scrollback");
    homepage.value = S.get("homepage");
    editorFont.value = S.get("editorFontSize");
    editorFontVal.textContent = `${S.get("editorFontSize")}px`;
    if (widgetsChk) widgetsChk.checked = S.get("showWidgets") !== false;
    if (accentInput) {
      accentInput.value =
        S.get("accentColor") ||
        getComputedStyle(document.documentElement).getPropertyValue("--accent-fill").trim() ||
        "#0078d4";
    }
    if (themeSelect) themeSelect.value = document.documentElement.dataset.theme;
  }

  $("settings-close").addEventListener("click", closeSettings);
  overlay.addEventListener("click", (ev) => {
    if (ev.target === overlay) closeSettings();
  });

  termFont.addEventListener("input", () => {
    termFontVal.textContent = `${termFont.value}px`;
    AdexSettings.set("termFontSize", parseFloat(termFont.value));
  });
  cursorBlink.addEventListener("change", () => AdexSettings.set("cursorBlink", cursorBlink.checked));
  scrollback.addEventListener("change", () =>
    AdexSettings.set("scrollback", Math.max(500, parseInt(scrollback.value, 10) || 5000))
  );
  homepage.addEventListener("change", () =>
    AdexSettings.set("homepage", homepage.value.trim() || "https://duckduckgo.com")
  );
  editorFont.addEventListener("input", () => {
    editorFontVal.textContent = `${editorFont.value}px`;
    AdexSettings.set("editorFontSize", parseInt(editorFont.value, 10));
  });
  if (widgetsChk) {
    widgetsChk.addEventListener("change", () => AdexSettings.set("showWidgets", widgetsChk.checked));
  }
  if (themeSelect) themeSelect.addEventListener("change", () => applyTheme(themeSelect.value));
  if (accentInput) {
    accentInput.addEventListener("input", () => {
      AdexSettings.set("accentColor", accentInput.value);
      applyAccent(accentInput.value);
    });
  }
  if (accentReset) {
    accentReset.addEventListener("click", () => {
      AdexSettings.set("accentColor", "");
      applyAccent("");
      syncSettingsInputs();
    });
  }

  const settingsLock = $("settings-lock");
  if (settingsLock) {
    settingsLock.addEventListener("click", () => {
      closeSettings();
      if (window.AdexFlyouts) window.AdexFlyouts.lock();
    });
  }

  $("settings-reset").addEventListener("click", () => {
    AdexSettings.reset();
    syncSettingsInputs();
    applyTheme("dark");
    applyAccent("");
    applyWallpaper();
  });

  syncSettingsInputs();

  // ------------------------------------------------------------------ //
  // Papel de parede
  // ------------------------------------------------------------------ //

  function applyWallpaper() {
    const resolved = window.AdexWallpapers ? AdexWallpapers.resolve(AdexSettings.get("wallpaper")) : null;
    const area = $("desktop-area");
    if (resolved) {
      area.classList.add("custom-wall");
      area.style.backgroundImage = `url("${resolved}")`;
    } else {
      area.classList.remove("custom-wall");
      area.style.backgroundImage = "";
    }
    for (const thumb of document.querySelectorAll(".wall-thumb")) {
      thumb.classList.toggle("active", thumb.dataset.wall === AdexSettings.get("wallpaper"));
    }
  }

  function buildWallpaperGallery() {
    const gallery = $("wallpaper-gallery");
    if (!gallery || !window.AdexWallpapers) return;
    for (const preset of AdexWallpapers.list) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "wall-thumb";
      btn.title = preset.label;
      btn.dataset.wall = `preset:${preset.id}`;
      btn.style.backgroundImage = `url("${AdexWallpapers.resolve(btn.dataset.wall)}")`;
      btn.addEventListener("click", () => {
        AdexSettings.set("wallpaper", btn.dataset.wall);
        applyWallpaper();
      });
      gallery.appendChild(btn);
    }
  }

  function downscaleImage(dataUrl, maxW = 1920, maxH = 1200, quality = 0.85) {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxW / img.width, maxH / img.height);
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", quality));
      };
      img.onerror = () => resolve(null);
      img.src = dataUrl;
    });
  }

  $("set-wallpaper").addEventListener("click", async () => {
    const res = await window.anymousdex.dialog.openImage();
    if (!res || !res.dataUrl) return;
    const compressed = await downscaleImage(res.dataUrl);
    if (compressed) {
      AdexSettings.set("wallpaper", compressed);
      applyWallpaper();
    }
  });

  AdexSettings.onChange((key) => {
    if (key === "wallpaper" || key === "*") applyWallpaper();
    if (key === "showWidgets" || key === "*") {
      if (widgetsChk) widgetsChk.checked = AdexSettings.get("showWidgets") !== false;
    }
    if (key === "accentColor" || key === "*") {
      applyAccent(AdexSettings.get("accentColor"));
      if (accentInput) syncSettingsInputs();
    }
  });

  buildWallpaperGallery();
  applyWallpaper();

  // ------------------------------------------------------------------ //
  // Abas do terminal
  // ------------------------------------------------------------------ //

  $("tab-add").addEventListener("click", () => window.AdexTerm.newTab());

  // ------------------------------------------------------------------ //
  // Atalhos
  // ------------------------------------------------------------------ //

  document.addEventListener("keydown", (ev) => {
    if (window.AdexFlyouts && window.AdexFlyouts.isLocked && window.AdexFlyouts.isLocked()) return;

    const keyLower = ev.key ? ev.key.toLowerCase() : "";
    if ((ev.ctrlKey && ev.altKey && keyLower === "l") || (ev.metaKey && !ev.ctrlKey && !ev.altKey && keyLower === "l")) {
      ev.preventDefault();
      if (window.AdexFlyouts) window.AdexFlyouts.lock();
      return;
    }

    if (ev.key === "F11") {
      ev.preventDefault();
      window.anymousdex.window.fullscreen();
      return;
    }

    if (ev.key === "Escape" && !overlay.classList.contains("hidden")) {
      closeSettings();
      return;
    }

    if (ev.ctrlKey && ev.shiftKey) {
      const k = ev.key.toLowerCase();
      if (k === "t") {
        ev.preventDefault();
        window.AdexDesktop.openApp("terminal");
        window.AdexTerm.newTab();
      } else if (k === "w") {
        ev.preventDefault();
        const tab = window.AdexTerm.activeTab;
        if (tab) window.AdexTerm.closeTab(tab);
      }
      return;
    }

    if (ev.ctrlKey && !ev.shiftKey && !ev.altKey) {
      if (ev.key === "1") window.AdexDesktop.openApp("terminal");
      else if (ev.key === "2") window.AdexDesktop.openApp("browser");
      else if (ev.key === "3") window.AdexDesktop.openApp("editor");
      else if (ev.key === "4") openSettings();
      else if (ev.key.toLowerCase() === "e") {
        ev.preventDefault();
        window.AdexDesktop.openApp("files");
      } else if (ev.key.toLowerCase() === "k") {
        ev.preventDefault();
        window.AdexDesktop.focusSearch();
      }
    }
  });

  // ------------------------------------------------------------------ //
  // Resize
  // ------------------------------------------------------------------ //

  let resizeTimer = null;
  window.addEventListener("resize", () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      if (window.AdexTerm) window.AdexTerm.refitActive();
    }, 80);
  });

  // ------------------------------------------------------------------ //
  // Boot
  // ------------------------------------------------------------------ //

  window.AdexDesktop.openApp("files");
  window.AdexDesktop.openApp("terminal");
  if (window.AdexTerm) window.AdexTerm.newTab();

  // ------------------------------------------------------------------ //
  // Splash de inicialização
  // ------------------------------------------------------------------ //

  const splash = $("splash");
  if (splash) {
    setTimeout(() => {
      splash.classList.add("done");
      setTimeout(() => splash.remove(), 700);
    }, 1400);
  }

  window.AdexShell = {
    switchView: (name) => window.AdexDesktop.openApp(name),
    openApp: (name) => window.AdexDesktop.openApp(name),
    openSettings,
    closeSettings,
  };
})();
