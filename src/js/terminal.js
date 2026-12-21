/* Gerencia abas e instâncias do terminal (xterm.js + PTY via preload). */

(() => {
  const tabs = [];
  let activeTab = null;
  let tabSeq = 0;

  const stack = document.getElementById("terminal-stack");
  const tabsList = document.getElementById("tabs-list");

  const FONT =
    "'JetBrains Mono', 'Fira Code', 'Cascadia Code', ui-monospace, monospace";

  function currentThemeName() {
    return document.documentElement.dataset.theme || "daylight";
  }

  function xtermTheme() {
    const t = window.ADEX_THEMES[currentThemeName()] || window.ADEX_THEMES.daylight;
    return t.xterm;
  }

  async function newTab(cwd) {
    const el = document.createElement("div");
    el.className = "term-instance";
    stack.appendChild(el);

    const term = new Terminal({
      fontFamily: FONT,
      fontSize: window.AdexSettings ? AdexSettings.get("termFontSize") : 13.5,
      lineHeight: 1.18,
      cursorBlink: window.AdexSettings ? AdexSettings.get("cursorBlink") : true,
      scrollback: window.AdexSettings ? AdexSettings.get("scrollback") : 5000,
      allowProposedApi: true,
      theme: xtermTheme(),
    });

    const fit = new FitAddon.FitAddon();
    term.loadAddon(fit);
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

    const tab = { id: ++tabSeq, term, fit, el, sessionId, tabEl: null };
    tabs.push(tab);

    const tabEl = document.createElement("button");
    tabEl.className = "tab";
    tabEl.innerHTML = `<span class="tab-title">terminal ${tab.id}</span><span class="tab-close" title="Fechar"><svg class="ic"><use href="#icon-ui-close"/></svg></span>`;
    tabEl.querySelector(".tab-close").addEventListener("click", (ev) => {
      ev.stopPropagation();
      closeTab(tab);
    });
    tabEl.addEventListener("click", () => setActive(tab));
    tabsList.appendChild(tabEl);
    tab.tabEl = tabEl;

    if (sessionId) {
      term.onData((data) => window.anymousdex.pty.write(sessionId, data));
      term.onResize(({ cols, rows }) => window.anymousdex.pty.resize(sessionId, cols, rows));
    }

    setActive(tab);
    return tab;
  }

  function closeTab(tab) {
    if (tab.sessionId) window.anymousdex.pty.kill(tab.sessionId);
    tab.term.dispose();
    tab.el.remove();
    tab.tabEl.remove();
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
    }
    if (tab.sessionId) window.anymousdex.pty.setActive(tab.sessionId);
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

  window.AdexTerm = {
    newTab,
    closeTab,
    setActive,
    refitActive,
    applyThemeToTerminals,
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
      requestAnimationFrame(() => refitActive());
    });
  }
})();
