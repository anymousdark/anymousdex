/* Bootstrap: relógio, temas, configurações e atalhos. */

(() => {
  const $ = (id) => document.getElementById(id);

  // ------------------------------------------------------------------ //
  // Relógio da barra de tarefas
  // ------------------------------------------------------------------ //

  function tickClock() {
    const now = new Date();
    $("tray-time").textContent = now.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
    $("tray-date").textContent = now
      .toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "2-digit" });
  }

  tickClock();
  setInterval(tickClock, 1000);

  // ------------------------------------------------------------------ //
  // Temas
  // ------------------------------------------------------------------ //

  const themeRow = $("theme-row");
  const themeSelect = $("set-theme");

  function applyTheme(name) {
    if (!window.NORDEX_THEMES[name]) name = "nord";
    document.documentElement.dataset.theme = name;
    localStorage.setItem("nordex-theme", name);
    if (window.NordexTerm) window.NordexTerm.applyThemeToTerminals();
    for (const dot of themeRow.children) dot.classList.toggle("active", dot.dataset.theme === name);
    if (themeSelect.value !== name) themeSelect.value = name;
  }

  for (const [name, theme] of Object.entries(window.NORDEX_THEMES)) {
    const dot = document.createElement("button");
    dot.className = "theme-dot";
    dot.dataset.theme = name;
    dot.title = theme.label;
    dot.style.background = theme.swatch;
    dot.addEventListener("click", () => applyTheme(name));
    themeRow.appendChild(dot);

    const opt = document.createElement("option");
    opt.value = name;
    opt.textContent = theme.label;
    themeSelect.appendChild(opt);
  }

  applyTheme(localStorage.getItem("nordex-theme") || "nord");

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

  function openSettings() {
    syncSettingsInputs();
    overlay.classList.remove("hidden");
  }

  function closeSettings() {
    overlay.classList.add("hidden");
  }

  function syncSettingsInputs() {
    const S = window.NordexSettings;
    termFont.value = S.get("termFontSize");
    termFontVal.textContent = `${S.get("termFontSize")}px`;
    cursorBlink.checked = S.get("cursorBlink");
    scrollback.value = S.get("scrollback");
    homepage.value = S.get("homepage");
    editorFont.value = S.get("editorFontSize");
    editorFontVal.textContent = `${S.get("editorFontSize")}px`;
    themeSelect.value = document.documentElement.dataset.theme;
  }

  $("settings-close").addEventListener("click", closeSettings);
  overlay.addEventListener("click", (ev) => {
    if (ev.target === overlay) closeSettings();
  });

  termFont.addEventListener("input", () => {
    termFontVal.textContent = `${termFont.value}px`;
    NordexSettings.set("termFontSize", parseFloat(termFont.value));
  });
  cursorBlink.addEventListener("change", () => NordexSettings.set("cursorBlink", cursorBlink.checked));
  scrollback.addEventListener("change", () =>
    NordexSettings.set("scrollback", Math.max(500, parseInt(scrollback.value, 10) || 5000))
  );
  homepage.addEventListener("change", () =>
    NordexSettings.set("homepage", homepage.value.trim() || "https://duckduckgo.com")
  );
  editorFont.addEventListener("input", () => {
    editorFontVal.textContent = `${editorFont.value}px`;
    NordexSettings.set("editorFontSize", parseInt(editorFont.value, 10));
  });
  themeSelect.addEventListener("change", () => applyTheme(themeSelect.value));

  $("settings-reset").addEventListener("click", () => {
    NordexSettings.reset();
    syncSettingsInputs();
  });

  syncSettingsInputs();

  // ------------------------------------------------------------------ //
  // Controles da janela (na barra de tarefas)
  // ------------------------------------------------------------------ //

  $("btn-min").addEventListener("click", () => window.nordex.window.minimize());
  $("btn-max").addEventListener("click", () => window.nordex.window.maximize());
  $("btn-close").addEventListener("click", () => window.nordex.window.close());

  // ------------------------------------------------------------------ //
  // Abas do terminal
  // ------------------------------------------------------------------ //

  $("tab-add").addEventListener("click", () => window.NordexTerm.newTab());

  // ------------------------------------------------------------------ //
  // Atalhos
  // ------------------------------------------------------------------ //

  document.addEventListener("keydown", (ev) => {
    if (ev.key === "F11") {
      ev.preventDefault();
      window.nordex.window.fullscreen();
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
        window.NordexDesktop.openApp("terminal");
        window.NordexTerm.newTab();
      } else if (k === "w") {
        ev.preventDefault();
        const tab = window.NordexTerm.activeTab;
        if (tab) window.NordexTerm.closeTab(tab);
      }
      return;
    }

    if (ev.ctrlKey && !ev.shiftKey && !ev.altKey) {
      if (ev.key === "1") window.NordexDesktop.openApp("terminal");
      else if (ev.key === "2") window.NordexDesktop.openApp("browser");
      else if (ev.key === "3") window.NordexDesktop.openApp("editor");
      else if (ev.key === "4") openSettings();
      else if (ev.key.toLowerCase() === "k") {
        ev.preventDefault();
        window.NordexDesktop.focusSearch();
      }
    }
  });

  // ------------------------------------------------------------------ //
  // Resize
  // ------------------------------------------------------------------ //

  let resizeTimer = null;
  window.addEventListener("resize", () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => window.NordexTerm.refitActive(), 80);
  });

  // ------------------------------------------------------------------ //
  // Boot
  // ------------------------------------------------------------------ //

  window.NordexDesktop.openApp("terminal");
  window.NordexTerm.newTab();

  window.NordexShell = {
    switchView: (name) => window.NordexDesktop.openApp(name),
    openApp: (name) => window.NordexDesktop.openApp(name),
    openSettings,
    closeSettings,
  };
})();
