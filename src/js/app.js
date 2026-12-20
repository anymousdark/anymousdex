/* Bootstrap: relógio, temas, dock de apps, configurações e atalhos. */

(() => {
  const $ = (id) => document.getElementById(id);

  // ------------------------------------------------------------------ //
  // Relógio
  // ------------------------------------------------------------------ //

  function tickClock() {
    const now = new Date();
    $("clock-time").textContent = now.toLocaleTimeString("pt-BR", { hour12: false });
    $("clock-date").textContent = now
      .toLocaleDateString("pt-BR", { weekday: "short", day: "2-digit", month: "short", year: "numeric" })
      .replace(/\./g, "");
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
  // Dock: troca entre as apps
  // ------------------------------------------------------------------ //

  const views = {
    terminal: $("view-terminal"),
    browser: $("view-browser"),
    editor: $("view-editor"),
  };

  function switchView(name) {
    if (!views[name]) return;
    for (const [key, el] of Object.entries(views)) el.classList.toggle("active", key === name);
    document
      .querySelectorAll(".dock-item[data-view]")
      .forEach((btn) => btn.classList.toggle("active", btn.dataset.view === name));
    if (name === "terminal") requestAnimationFrame(() => window.NordexTerm.refitActive());
    if (name === "editor" && window.NordexEditor) window.NordexEditor.refresh();
  }

  document.querySelectorAll(".dock-item[data-view]").forEach((btn) => {
    btn.addEventListener("click", () => switchView(btn.dataset.view));
  });

  // ------------------------------------------------------------------ //
  // Configurações
  // ------------------------------------------------------------------ //

  const overlay = $("settings-overlay");
  const termFont = $("set-term-font");
  const termFontVal = $("set-term-font-val");
  const cursorBlink = $("set-cursor-blink");
  const scrollback = $("set-scrollback");
  const sidebarChk = $("set-sidebar");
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
    sidebarChk.checked = S.get("showSidebar");
    homepage.value = S.get("homepage");
    editorFont.value = S.get("editorFontSize");
    editorFontVal.textContent = `${S.get("editorFontSize")}px`;
    themeSelect.value = document.documentElement.dataset.theme;
  }

  function applySidebar() {
    $("sidebar").style.display = window.NordexSettings.get("showSidebar") ? "" : "none";
  }

  $("dock-settings").addEventListener("click", openSettings);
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
  sidebarChk.addEventListener("change", () => {
    NordexSettings.set("showSidebar", sidebarChk.checked);
    applySidebar();
  });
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
    applySidebar();
  });

  applySidebar();
  syncSettingsInputs();

  // ------------------------------------------------------------------ //
  // Botões da janela
  // ------------------------------------------------------------------ //

  $("btn-min").addEventListener("click", () => window.nordex.window.minimize());
  $("btn-max").addEventListener("click", () => window.nordex.window.maximize());
  $("btn-close").addEventListener("click", () => window.nordex.window.close());
  $("btn-fullscreen").addEventListener("click", () => window.nordex.window.fullscreen());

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
        switchView("terminal");
        window.NordexTerm.newTab();
      } else if (k === "w") {
        ev.preventDefault();
        const tab = window.NordexTerm.activeTab;
        if (tab) window.NordexTerm.closeTab(tab);
      }
      return;
    }

    if (ev.ctrlKey && !ev.shiftKey && !ev.altKey) {
      if (ev.key === "1") switchView("terminal");
      else if (ev.key === "2") switchView("browser");
      else if (ev.key === "3") switchView("editor");
      else if (ev.key === "4") openSettings();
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
  // Boot: abre o primeiro terminal
  // ------------------------------------------------------------------ //

  window.NordexTerm.newTab();

  window.NordexShell = { switchView, openSettings, closeSettings };
})();
