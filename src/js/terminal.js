/* Gerencia abas e instâncias do terminal (xterm.js + PTY via preload). */

(() => {
  const tabs = [];
  let activeTab = null;
  let tabSeq = 0;
  let dragTab = null;
  let copyTimer = null;

  const stack = document.getElementById("terminal-stack");
  const tabsList = document.getElementById("tabs-list");

  const FONT =
    "'JetBrains Mono', 'Fira Code', 'Cascadia Code', ui-monospace, monospace";

  const MIN_FONT = 8;
  const MAX_FONT = 32;

  const clamp = (v, min, max) => Math.max(min, Math.min(max, v));

  function currentThemeName() {
    return document.documentElement.dataset.theme || "daylight";
  }

  function xtermTheme() {
    const t = window.ADEX_THEMES[currentThemeName()] || window.ADEX_THEMES.daylight;
    return t.xterm;
  }

  // ---------------------------------------------------------------- //
  // Área de transferência
  // ---------------------------------------------------------------- //

  async function writeClipboard(text) {
    if (!text) return false;
    try {
      if (window.anymousdex && anymousdex.clipboard && anymousdex.clipboard.writeText) {
        await anymousdex.clipboard.writeText(text);
        return true;
      }
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch (err) {
      /* ignora */
    }
    return false;
  }

  async function readClipboard() {
    try {
      if (window.anymousdex && anymousdex.clipboard && anymousdex.clipboard.readText) {
        return (await anymousdex.clipboard.readText()) || "";
      }
      if (navigator.clipboard && navigator.clipboard.readText) {
        return (await navigator.clipboard.readText()) || "";
      }
    } catch (err) {
      /* ignora */
    }
    return "";
  }

  // ---------------------------------------------------------------- //
  // Fonte / zoom
  // ---------------------------------------------------------------- //

  function currentFontSize() {
    if (window.AdexSettings) {
      const value = Number(AdexSettings.get("termFontSize"));
      if (Number.isFinite(value) && value > 0) return value;
    }
    const tab = activeTab || tabs[0];
    return tab ? tab.term.options.fontSize : 13.5;
  }

  function setFontSize(size) {
    const value = clamp(Math.round(Number(size) * 10) / 10, MIN_FONT, MAX_FONT);
    if (window.AdexSettings) {
      AdexSettings.set("termFontSize", value);
    } else {
      for (const t of tabs) t.term.options.fontSize = value;
      requestAnimationFrame(() => refitActive());
    }
    return value;
  }

  function zoomFont(delta) {
    return setFontSize(currentFontSize() + delta);
  }

  function zoomReset() {
    const def =
      window.AdexSettings && AdexSettings.DEFAULTS && AdexSettings.DEFAULTS.termFontSize;
    return setFontSize(def || 13.5);
  }

  // ---------------------------------------------------------------- //
  // Abas
  // ---------------------------------------------------------------- //

  function tabTitle(tab) {
    return tab.title || `terminal ${tab.id}`;
  }

  function refreshTabTitle(tab) {
    const titleEl = tab.tabEl && tab.tabEl.querySelector(".tab-title");
    if (titleEl) titleEl.textContent = tabTitle(tab);
  }

  function startRename(tab) {
    if (!tab || !tab.tabEl || tab.renaming) return;
    const titleEl = tab.tabEl.querySelector(".tab-title");
    if (!titleEl) return;

    tab.renaming = true;
    tab.tabEl.draggable = false;

    const input = document.createElement("input");
    input.className = "tab-rename";
    input.type = "text";
    input.value = tabTitle(tab);
    input.spellcheck = false;
    input.autocomplete = "off";
    titleEl.replaceWith(input);
    input.focus();
    input.select();

    const finish = (commit) => {
      if (!tab.renaming) return;
      tab.renaming = false;
      if (commit) {
        const value = input.value.trim();
        tab.title = value || `terminal ${tab.id}`;
      }
      const span = document.createElement("span");
      span.className = "tab-title";
      span.textContent = tabTitle(tab);
      if (input.isConnected) input.replaceWith(span);
      tab.tabEl.draggable = true;
      if (activeTab === tab) tab.term.focus();
    };

    input.addEventListener("click", (ev) => ev.stopPropagation());
    input.addEventListener("dblclick", (ev) => ev.stopPropagation());
    input.addEventListener("mousedown", (ev) => ev.stopPropagation());
    input.addEventListener("keydown", (ev) => {
      ev.stopPropagation();
      if (ev.key === "Enter") {
        ev.preventDefault();
        finish(true);
      } else if (ev.key === "Escape") {
        ev.preventDefault();
        finish(false);
      }
    });
    input.addEventListener("blur", () => finish(true));
  }

  function syncOrderFromDom() {
    if (!tabsList) return;
    const ordered = [...tabsList.querySelectorAll(".tab")]
      .map((el) => tabs.find((t) => t.tabEl === el))
      .filter(Boolean);
    if (ordered.length === tabs.length) tabs.splice(0, tabs.length, ...ordered);
  }

  function closeTab(tab) {
    if (tab.sessionId) window.anymousdex.pty.kill(tab.sessionId);
    tab.term.dispose();
    tab.el.remove();
    if (tab.tabEl) tab.tabEl.remove();
    const idx = tabs.indexOf(tab);
    if (idx !== -1) tabs.splice(idx, 1);

    if (activeTab === tab) {
      activeTab = null;
      const next = tabs[Math.max(0, idx - 1)];
      if (next) setActive(next);
      else newTab();
    }
  }

  function setActive(tab) {
    if (!tab) return;
    activeTab = tab;
    for (const t of tabs) {
      const isActive = t === tab;
      t.el.classList.toggle("active", isActive);
      t.tabEl.classList.toggle("active", isActive);
      t.tabEl.setAttribute("aria-selected", isActive ? "true" : "false");
    }
    if (tab.sessionId) window.anymousdex.pty.setActive(tab.sessionId);
    if (tab.tabEl && tab.tabEl.scrollIntoView) {
      try {
        tab.tabEl.scrollIntoView({ block: "nearest", inline: "nearest" });
      } catch (err) {
        /* ignora */
      }
    }
    requestAnimationFrame(() => {
      try {
        tab.fit.fit();
      } catch (err) {
        /* container pode estar oculto */
      }
      tab.term.focus();
    });
  }

  function activeOrDefault() {
    return activeTab || tabs[0] || null;
  }

  function refitActive() {
    const tab = activeOrDefault();
    if (!tab) return;
    try {
      tab.fit.fit();
    } catch (err) {
      /* ignora */
    }
  }

  function applyThemeToTerminals() {
    for (const t of tabs) t.term.options.theme = xtermTheme();
  }

  function duplicateTab(tab) {
    const source = tab || activeTab;
    if (!source) return null;
    const created = newTab(source.cwd);
    return created;
  }

  function clearTab(tab) {
    const target = tab || activeTab;
    if (!target) return;
    target.term.clear();
    target.term.focus();
  }

  function copySelection(tab) {
    const target = tab || activeTab;
    if (!target) return Promise.resolve(false);
    const text = target.term.getSelection();
    if (!text) return Promise.resolve(false);
    return writeClipboard(text);
  }

  async function pasteClipboard(tab) {
    const target = tab || activeTab;
    if (!target) return;
    const text = await readClipboard();
    if (text) target.term.paste(text);
    target.term.focus();
  }

  async function newTab(cwd) {
    const el = document.createElement("div");
    el.className = "term-instance";
    stack.appendChild(el);

    const term = new Terminal({
      fontFamily: FONT,
      fontSize: currentFontSize(),
      lineHeight: 1.18,
      cursorBlink: window.AdexSettings ? AdexSettings.get("cursorBlink") : true,
      scrollback: window.AdexSettings ? AdexSettings.get("scrollback") : 5000,
      allowProposedApi: true,
      theme: xtermTheme(),
    });

    const fit = new FitAddon.FitAddon();
    term.loadAddon(fit);
    const search = new SearchAddon.SearchAddon();
    term.loadAddon(search);
    term.open(el);
    fit.fit();

    let sessionId = null;
    try {
      sessionId = await window.anymousdex.pty.create({
        cols: term.cols,
        rows: term.rows,
        cwd: typeof cwd === "string" && cwd ? cwd : undefined,
      });
    } catch (err) {
      term.write(
        `\r\n\x1b[31m[anymousdex] falha ao abrir o terminal: ${String(err.message || err)}\x1b[0m\r\n`
      );
    }

    const tab = {
      id: ++tabSeq,
      term,
      fit,
      search,
      el,
      sessionId,
      tabEl: null,
      title: "",
      cwd: typeof cwd === "string" ? cwd : "",
      renaming: false,
    };
    tab.title = `terminal ${tab.id}`;
    tabs.push(tab);

    const tabEl = document.createElement("div");
    tabEl.className = "tab";
    tabEl.draggable = true;
    tabEl.setAttribute("role", "tab");
    tabEl.setAttribute("aria-selected", "false");
    tabEl.innerHTML =
      '<span class="tab-title"></span><span class="tab-close" title="Fechar"><svg class="ic"><use href="#icon-ui-close"/></svg></span>';
    tabEl.querySelector(".tab-title").textContent = tabTitle(tab);
    tabEl.querySelector(".tab-close").addEventListener("click", (ev) => {
      ev.stopPropagation();
      closeTab(tab);
    });
    tabEl.addEventListener("click", () => setActive(tab));
    tabEl.addEventListener("dblclick", (ev) => {
      if (ev.target.closest(".tab-close")) return;
      startRename(tab);
    });
    tabEl.addEventListener("contextmenu", (ev) => {
      ev.preventDefault();
      setActive(tab);
      showMenu(ev.clientX, ev.clientY, tab);
    });
    tabEl.addEventListener("auxclick", (ev) => {
      if (ev.button === 1) {
        ev.preventDefault();
        closeTab(tab);
      }
    });

    // Reordenar abas arrastando.
    tabEl.addEventListener("dragstart", (ev) => {
      if (tab.renaming) {
        ev.preventDefault();
        return;
      }
      dragTab = tab;
      tabEl.classList.add("dragging");
      if (ev.dataTransfer) {
        ev.dataTransfer.effectAllowed = "move";
        try {
          ev.dataTransfer.setData("text/plain", String(tab.id));
        } catch (err) {
          /* ignora */
        }
      }
    });
    tabEl.addEventListener("dragover", (ev) => {
      if (!dragTab || dragTab === tab) return;
      ev.preventDefault();
      if (ev.dataTransfer) ev.dataTransfer.dropEffect = "move";
      const rect = tabEl.getBoundingClientRect();
      const after = ev.clientX > rect.left + rect.width / 2;
      const reference = after ? tabEl.nextSibling : tabEl;
      if (reference !== dragTab.tabEl) {
        tabsList.insertBefore(dragTab.tabEl, reference);
      }
    });
    tabEl.addEventListener("drop", (ev) => {
      if (!dragTab) return;
      ev.preventDefault();
      syncOrderFromDom();
    });
    tabEl.addEventListener("dragend", () => {
      tabEl.classList.remove("dragging");
      dragTab = null;
      syncOrderFromDom();
    });

    tabsList.appendChild(tabEl);
    tab.tabEl = tabEl;

    // Atalhos que o xterm.js não deve receber.
    term.attachCustomKeyEventHandler((ev) => {
      if (ev.type !== "keydown") return true;
      return !handleTermKey(ev, tab);
    });

    // Copiar ao selecionar (opcional).
    term.onSelectionChange(() => {
      if (!copyOnSelectEnabled()) return;
      const selection = term.getSelection();
      if (!selection) return;
      clearTimeout(copyTimer);
      copyTimer = setTimeout(() => writeClipboard(selection), 150);
    });

    el.addEventListener("contextmenu", (ev) => {
      ev.preventDefault();
      setActive(tab);
      showMenu(ev.clientX, ev.clientY, tab);
    });

    if (sessionId) {
      term.onData((data) => window.anymousdex.pty.write(sessionId, data));
      term.onResize(({ cols, rows }) => window.anymousdex.pty.resize(sessionId, cols, rows));
    }

    setActive(tab);
    hideMenu();
    return tab;
  }

  // ---------------------------------------------------------------- //
  // Menu de contexto
  // ---------------------------------------------------------------- //

  const menu = document.createElement("div");
  menu.className = "ctx-menu term-ctx hidden";
  menu.setAttribute("role", "menu");
  document.body.appendChild(menu);

  function hideMenu() {
    menu.classList.add("hidden");
    menu.innerHTML = "";
  }

  function addMenuItem(label, shortcut, action, disabled) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.setAttribute("role", "menuitem");
    const labelEl = document.createElement("span");
    labelEl.textContent = label;
    btn.appendChild(labelEl);
    if (shortcut) {
      const key = document.createElement("span");
      key.className = "ctx-key";
      key.textContent = shortcut;
      btn.appendChild(key);
    }
    if (disabled) btn.disabled = true;
    btn.addEventListener("click", () => {
      hideMenu();
      action();
    });
    menu.appendChild(btn);
    return btn;
  }

  function addMenuSep() {
    const sep = document.createElement("div");
    sep.className = "ctx-sep";
    menu.appendChild(sep);
  }

  function showMenu(x, y, tab) {
    if (!tab) return;
    menu.innerHTML = "";
    addMenuItem("Renomear aba", "", () => startRename(tab));
    addMenuItem("Duplicar aba", "Ctrl+Shift+D", () => duplicateTab(tab));
    addMenuItem("Limpar terminal", "Ctrl+L", () => clearTab(tab));
    addMenuSep();
    addMenuItem("Copiar", "Ctrl+Shift+C", () => copySelection(tab), !tab.term.getSelection());
    addMenuItem("Colar", "Ctrl+Shift+V", () => pasteClipboard(tab));
    addMenuSep();
    addMenuItem("Fechar aba", "Ctrl+Shift+W", () => closeTab(tab));

    menu.classList.remove("hidden");
    const rect = menu.getBoundingClientRect();
    const left = clamp(x, 4, window.innerWidth - rect.width - 4);
    const top = clamp(y, 4, window.innerHeight - rect.height - 4);
    menu.style.left = `${left}px`;
    menu.style.top = `${top}px`;
  }

  document.addEventListener(
    "pointerdown",
    (ev) => {
      if (!menu.classList.contains("hidden") && !menu.contains(ev.target)) hideMenu();
    },
    true
  );
  document.addEventListener("keydown", (ev) => {
    if (ev.key === "Escape") hideMenu();
  });
  window.addEventListener("blur", hideMenu);
  window.addEventListener("resize", hideMenu);

  // ---------------------------------------------------------------- //
  // Atalhos do terminal
  // ---------------------------------------------------------------- //

  function handleTermKey(ev, tab) {
    if (ev.defaultPrevented || !ev.ctrlKey || ev.altKey || ev.metaKey) return false;
    const key = ev.key || "";
    const lower = key.toLowerCase();
    const code = ev.code || "";

    // Zoom da fonte: Ctrl+= / Ctrl++ / Ctrl+- / Ctrl+0
    if (code === "Equal" || code === "NumpadAdd" || key === "=" || key === "+") {
      ev.preventDefault();
      zoomFont(1);
      return true;
    }
    if (code === "Minus" || code === "NumpadSubtract" || key === "-" || key === "_") {
      ev.preventDefault();
      zoomFont(-1);
      return true;
    }
    if (key === "0") {
      ev.preventDefault();
      zoomReset();
      return true;
    }

    if (ev.shiftKey && lower === "c") {
      ev.preventDefault();
      copySelection(tab);
      return true;
    }
    if (ev.shiftKey && lower === "v") {
      ev.preventDefault();
      pasteClipboard(tab);
      return true;
    }
    if (ev.shiftKey && lower === "d") {
      ev.preventDefault();
      duplicateTab(tab);
      return true;
    }
    if (!ev.shiftKey && lower === "l") {
      // Em tela alternativa (vim, less...) deixa o Ctrl+L para o programa.
      if (tab && tab.term.buffer.active.type === "normal") {
        ev.preventDefault();
        clearTab(tab);
        return true;
      }
    }
    return false;
  }

  // ---------------------------------------------------------------- //
  // Busca no terminal (Ctrl+Shift+F)
  // ---------------------------------------------------------------- //

  const searchBox = document.getElementById("term-search");
  const searchInput = document.getElementById("term-search-input");

  function openSearch() {
    if (!activeTab || !searchBox) return;
    searchBox.classList.remove("hidden");
    searchInput.focus();
    searchInput.select();
  }

  function closeSearch() {
    if (!searchBox) return;
    searchBox.classList.add("hidden");
    if (activeTab) activeTab.term.focus();
  }

  function runSearch(back) {
    if (!activeTab || !activeTab.search || !searchInput) return;
    const query = searchInput.value;
    if (!query) {
      searchInput.classList.remove("not-found");
      return;
    }
    const found = back
      ? activeTab.search.findPrevious(query, { caseSensitive: false })
      : activeTab.search.findNext(query, { caseSensitive: false });
    searchInput.classList.toggle("not-found", !found);
  }

  if (searchBox) {
    document.getElementById("term-search-next").addEventListener("click", () => runSearch(false));
    document.getElementById("term-search-prev").addEventListener("click", () => runSearch(true));
    document.getElementById("term-search-close").addEventListener("click", closeSearch);
    searchInput.addEventListener("input", () => runSearch(false));
    searchInput.addEventListener("keydown", (ev) => {
      ev.stopPropagation();
      if (ev.key === "Enter") {
        ev.preventDefault();
        runSearch(ev.shiftKey);
      } else if (ev.key === "Escape") {
        ev.preventDefault();
        closeSearch();
      }
    });
  }

  document.addEventListener("keydown", (ev) => {
    const win = document.querySelector('.win[data-app="terminal"]');
    if (!win || win.hidden || !win.classList.contains("focused")) return;
    if (ev.ctrlKey && ev.shiftKey && ev.key.toLowerCase() === "f") {
      ev.preventDefault();
      openSearch();
      return;
    }
    // Fallback para quando o foco não está no xterm (barra de abas etc.).
    if (!ev.defaultPrevented && activeTab) handleTermKey(ev, activeTab);
  });

  // ---------------------------------------------------------------- //
  // Copiar ao selecionar (Configurações → Terminal)
  // ---------------------------------------------------------------- //

  function copyOnSelectEnabled() {
    return Boolean(window.AdexSettings && AdexSettings.get("termCopyOnSelect"));
  }

  const copyOnSelectChk = document.getElementById("set-copy-on-select");

  function syncCopyOnSelectCheckbox() {
    if (copyOnSelectChk) copyOnSelectChk.checked = copyOnSelectEnabled();
  }

  if (copyOnSelectChk) {
    syncCopyOnSelectCheckbox();
    copyOnSelectChk.addEventListener("change", () => {
      if (window.AdexSettings) AdexSettings.set("termCopyOnSelect", copyOnSelectChk.checked);
    });
  }

  // ---------------------------------------------------------------- //
  // Encerramento
  // ---------------------------------------------------------------- //

  // Fechar o app encerra as sessões do terminal (como fechar o Windows Terminal).
  function closeAll() {
    for (const tab of tabs.slice()) {
      if (tab.sessionId) window.anymousdex.pty.kill(tab.sessionId);
      tab.term.dispose();
      tab.el.remove();
      if (tab.tabEl) tab.tabEl.remove();
    }
    tabs.length = 0;
    activeTab = null;
    hideMenu();
  }

  window.AdexTerm = {
    newTab,
    closeAll,
    openSearch,
    closeTab,
    setActive,
    refitActive,
    applyThemeToTerminals,
    startRename,
    duplicateTab,
    clearTab,
    zoomFont,
    setFontSize,
    zoomReset,
    get activeTab() {
      return activeTab;
    },
    get tabs() {
      return tabs;
    },
  };

  window.anymousdex.pty.onData(({ id, data }) => {
    const tab = tabs.find((t) => t.sessionId === id);
    if (tab) tab.term.write(data);
  });

  window.anymousdex.pty.onExit(({ id, exitCode }) => {
    const tab = tabs.find((t) => t.sessionId === id);
    if (tab) {
      tab.term.write(
        `\r\n\x1b[2m[sessão encerrada${exitCode != null ? ` · código ${exitCode}` : ""}]\x1b[0m\r\n`
      );
    }
  });

  // Aplica mudanças das configurações em todos os terminais abertos.
  if (window.AdexSettings) {
    AdexSettings.onChange((key) => {
      for (const t of tabs) {
        if (key === "termFontSize" || key === "*") t.term.options.fontSize = AdexSettings.get("termFontSize");
        if (key === "cursorBlink" || key === "*") t.term.options.cursorBlink = AdexSettings.get("cursorBlink");
        if (key === "scrollback" || key === "*") t.term.options.scrollback = AdexSettings.get("scrollback");
      }
      if (key === "termCopyOnSelect" || key === "*") syncCopyOnSelectCheckbox();
      requestAnimationFrame(() => refitActive());
    });
  }
})();
