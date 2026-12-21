/* Ambiente de trabalho: janelas arrastáveis/redimensionáveis, barra de
   tarefas, menu iniciar e ícones da área de trabalho. */

(() => {
  const $ = (id) => document.getElementById(id);
  const layer = $("windows-layer");
  const taskbarApps = $("taskbar-apps");
  const startMenu = $("start-menu");
  const startBtn = $("start-btn");
  const searchInput = $("taskbar-search");

  const APPS = {
    terminal: { title: "Terminal", icon: "icon-terminal", w: 880, h: 540 },
    browser: { title: "Navegador", icon: "icon-browser", w: 920, h: 620 },
    editor: { title: "Editor", icon: "icon-editor", w: 800, h: 560 },
    monitor: { title: "Monitor", icon: "icon-monitor", w: 380, h: 620 },
    files: { title: "Arquivos", icon: "icon-files", w: 420, h: 500 },
  };

  const wins = new Map(); // app -> { app, el, taskBtn, minimized, maximized, prevRect }
  let zCounter = 10;
  let cascade = 0;
  let activeApp = null;

  const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
  const areaRect = () => $("desktop-area").getBoundingClientRect();

  // ------------------------------------------------------------------ //
  // Abrir / fechar / focar
  // ------------------------------------------------------------------ //

  function openApp(app) {
    if (app === "settings") {
      if (window.NordexShell) window.NordexShell.openSettings();
      return;
    }
    const conf = APPS[app];
    if (!conf) return;

    let w = wins.get(app);
    if (!w) {
      const el = document.querySelector(`.win[data-app="${app}"]`);
      if (!el) return;
      w = { app, el, taskBtn: null, minimized: false, maximized: false, prevRect: null };
      setupWindow(w);
      wins.set(app, w);

      const area = areaRect();
      const x = clamp(70 + cascade * 38, 0, Math.max(0, area.width - conf.w - 10));
      const y = clamp(24 + cascade * 30, 0, Math.max(0, area.height - conf.h - 70));
      cascade = (cascade + 1) % 6;
      el.style.width = Math.min(conf.w, area.width - 16) + "px";
      el.style.height = Math.min(conf.h, area.height - 16) + "px";
      el.style.left = x + "px";
      el.style.top = y + "px";
    }

    w.el.hidden = false;
    w.minimized = false;
    w.el.classList.remove("minimized");
    focusWin(w);
  }

  function focusWin(w) {
    activeApp = w.app;
    w.el.style.zIndex = ++zCounter;
    updateTaskbar();
    afterShow(w.app);
  }

  function afterShow(app) {
    requestAnimationFrame(() => {
      if (app === "terminal" && window.NordexTerm) window.NordexTerm.refitActive();
      if (app === "editor" && window.NordexEditor) window.NordexEditor.refresh();
    });
  }

  function closeApp(app) {
    const w = wins.get(app);
    if (!w) return;
    w.el.hidden = true;
    w.minimized = false;
    w.maximized = false;
    w.el.classList.remove("maximized", "minimized");
    if (activeApp === app) activeApp = null;
    updateTaskbar();
  }

  function minimizeApp(app) {
    const w = wins.get(app);
    if (!w) return;
    w.minimized = true;
    w.el.classList.add("minimized");
    if (activeApp === app) activeApp = null;
    updateTaskbar();
  }

  function toggleMaximize(w) {
    if (!w.maximized) {
      w.prevRect = {
        left: w.el.style.left,
        top: w.el.style.top,
        width: w.el.style.width,
        height: w.el.style.height,
      };
      w.el.classList.add("maximized");
      w.maximized = true;
    } else {
      w.el.classList.remove("maximized");
      w.maximized = false;
      if (w.prevRect) {
        Object.assign(w.el.style, w.prevRect);
      }
    }
    afterShow(w.app);
  }

  function updateTaskbar() {
    for (const w of wins.values()) {
      if (!w.taskBtn) continue;
      const running = !w.el.hidden;
      const focused = running && !w.minimized && activeApp === w.app;
      w.taskBtn.classList.toggle("running", running);
      w.taskBtn.classList.toggle("focused", focused);
      w.el.classList.toggle("focused", focused);
    }
  }

  // ------------------------------------------------------------------ //
  // Configuração de cada janela
  // ------------------------------------------------------------------ //

  function setupWindow(w) {
    const { el } = w;
    const titlebar = el.querySelector(".win-titlebar");

    titlebar.addEventListener("pointerdown", (ev) => {
      if (ev.target.closest("button")) return;
      focusWin(w);
      if (w.maximized) return;
      startDrag(w, ev);
    });

    titlebar.addEventListener("dblclick", (ev) => {
      if (ev.target.closest("button")) return;
      toggleMaximize(w);
    });

    el.addEventListener("pointerdown", () => focusWin(w), true);

    for (const btn of el.querySelectorAll("[data-win-action]")) {
      btn.addEventListener("click", () => {
        const action = btn.dataset.winAction;
        if (action === "minimize") minimizeApp(w.app);
        else if (action === "maximize") toggleMaximize(w);
        else if (action === "close") closeApp(w.app);
      });
    }

    const handle = el.querySelector(".win-resize");
    if (handle) {
      handle.addEventListener("pointerdown", (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        startResize(w, ev);
      });
    }

    // botão correspondente na barra de tarefas
    const btn = document.createElement("button");
    btn.className = "task-btn";
    btn.innerHTML = `<svg class="ic"><use href="#${APPS[w.app].icon}"/></svg><span>${APPS[w.app].title}</span>`;
    btn.addEventListener("click", () => {
      if (w.el.hidden || w.minimized) {
        w.el.hidden = false;
        w.minimized = false;
        w.el.classList.remove("minimized");
        focusWin(w);
      } else if (activeApp === w.app) {
        minimizeApp(w.app);
      } else {
        focusWin(w);
      }
    });
    taskbarApps.appendChild(btn);
    w.taskBtn = btn;
  }

  // ------------------------------------------------------------------ //
  // Arrastar e redimensionar
  // ------------------------------------------------------------------ //

  function startDrag(w, ev) {
    const el = w.el;
    const area = areaRect();
    const rect = el.getBoundingClientRect();
    const offX = ev.clientX - rect.left;
    const offY = ev.clientY - rect.top;
    el.setPointerCapture(ev.pointerId);

    const move = (e) => {
      const x = clamp(e.clientX - area.left - offX, -rect.width + 120, area.width - 120);
      const y = clamp(e.clientY - area.top - offY, 0, area.height - 46);
      el.style.left = x + "px";
      el.style.top = y + "px";
    };
    const up = () => {
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", up);
    };
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up);
  }

  function startResize(w, ev) {
    const el = w.el;
    const startX = ev.clientX;
    const startY = ev.clientY;
    const startW = el.offsetWidth;
    const startH = el.offsetHeight;
    el.setPointerCapture(ev.pointerId);

    const move = (e) => {
      el.style.width = Math.max(340, startW + e.clientX - startX) + "px";
      el.style.height = Math.max(220, startH + e.clientY - startY) + "px";
    };
    const up = () => {
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", up);
      afterShow(w.app);
    };
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up);
  }

  // ------------------------------------------------------------------ //
  // Menu iniciar + busca
  // ------------------------------------------------------------------ //

  function toggleStart(force) {
    const show = force != null ? force : startMenu.classList.contains("hidden");
    startMenu.classList.toggle("hidden", !show);
    startBtn.classList.toggle("active", show);
  }

  function filterStart(query) {
    const q = (query || "").trim().toLowerCase();
    for (const item of document.querySelectorAll(".start-app")) {
      const label = item.querySelector("span").textContent.toLowerCase();
      item.classList.toggle("hidden", Boolean(q) && !label.includes(q));
    }
  }

  startBtn.addEventListener("click", () => toggleStart());

  document.addEventListener("pointerdown", (ev) => {
    if (startMenu.classList.contains("hidden")) return;
    if (startMenu.contains(ev.target)) return;
    if (startBtn.contains(ev.target) || searchInput === ev.target) return;
    toggleStart(false);
  });

  for (const btn of document.querySelectorAll(".start-app")) {
    btn.addEventListener("click", () => {
      openApp(btn.dataset.app);
      toggleStart(false);
      searchInput.value = "";
      filterStart("");
    });
  }

  searchInput.addEventListener("input", () => {
    filterStart(searchInput.value);
    if (searchInput.value.trim()) toggleStart(true);
  });

  searchInput.addEventListener("keydown", (ev) => {
    if (ev.key === "Enter") {
      const first = document.querySelector(".start-app:not(.hidden)");
      if (first) first.click();
    } else if (ev.key === "Escape") {
      searchInput.value = "";
      filterStart("");
      toggleStart(false);
      searchInput.blur();
    }
  });

  // ------------------------------------------------------------------ //
  // Ícones da área de trabalho
  // ------------------------------------------------------------------ //

  for (const icon of document.querySelectorAll(".desk-icon")) {
    icon.addEventListener("click", () => {
      document.querySelectorAll(".desk-icon.selected").forEach((i) => i.classList.remove("selected"));
      icon.classList.add("selected");
    });
    icon.addEventListener("dblclick", () => openApp(icon.dataset.app));
    icon.addEventListener("keydown", (ev) => {
      if (ev.key === "Enter") openApp(icon.dataset.app);
    });
  }

  document.addEventListener("pointerdown", (ev) => {
    if (!ev.target.closest(".desk-icon")) {
      document.querySelectorAll(".desk-icon.selected").forEach((i) => i.classList.remove("selected"));
    }
  });

  // ------------------------------------------------------------------ //
  // API
  // ------------------------------------------------------------------ //

  window.NordexDesktop = {
    openApp,
    closeApp,
    minimizeApp,
    focusApp: (app) => {
      const w = wins.get(app);
      if (w) focusWin(w);
    },
    focusSearch: () => {
      searchInput.focus();
      searchInput.select();
    },
    apps: APPS,
  };
})();
