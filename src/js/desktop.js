/* Ambiente de trabalho: janelas arrastáveis/redimensionáveis, barra de
   tarefas, menu iniciar, exibir tarefas e ícones da área de trabalho. */

(() => {
  const $ = (id) => document.getElementById(id);
  const layer = $("windows-layer");
  const taskbarApps = $("taskbar-apps");
  const startMenu = $("start-menu");
  const startBtn = $("start-btn");
  const searchInput = $("taskbar-search");
  const desktopArea = $("desktop-area");

  const APPS = {
    terminal: { title: "Terminal", icon: "icon-terminal", w: 950, h: 600 },
    browser: { title: "Navegador", icon: "icon-browser", w: 920, h: 620 },
    editor: { title: "Editor", icon: "icon-editor", w: 800, h: 560 },
    monitor: { title: "Monitor do Sistema", icon: "icon-monitor", w: 420, h: 700 },
    files: { title: "Explorador de Arquivos", icon: "icon-files", w: 900, h: 560 },
    calc: { title: "Calculadora", icon: "icon-calc", w: 320, h: 440 },
    calendar: { title: "Calendário", icon: "icon-calendar", w: 360, h: 430 },
    notes: { title: "Notas", icon: "icon-notes", w: 480, h: 420 },
    images: { title: "Imagens", icon: "icon-images", w: 720, h: 540 },
  };

  const wins = new Map(); // app -> { app, el, taskBtn, minimized, maximized, prevRect }
  let zCounter = 10;
  let cascade = 0;
  let activeApp = null;

  const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
  const layerRect = () => layer.getBoundingClientRect();

  function loadGeometry(app) {
    try {
      return JSON.parse(localStorage.getItem(`anymousdex-geo-${app}`));
    } catch (err) {
      return null;
    }
  }

  function saveGeometry(app, el) {
    if (!el || el.classList.contains("maximized")) return;
    localStorage.setItem(
      `anymousdex-geo-${app}`,
      JSON.stringify({ left: el.offsetLeft, top: el.offsetTop, width: el.offsetWidth, height: el.offsetHeight })
    );
  }

  // ------------------------------------------------------------------ //
  // Abrir / fechar / focar
  // ------------------------------------------------------------------ //

  function openApp(app) {
    if (app === "settings") {
      if (window.AdexShell) window.AdexShell.openSettings();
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

      const area = layerRect();
      const saved = loadGeometry(app);
      if (saved) {
        el.style.left = saved.left + "px";
        el.style.top = saved.top + "px";
        el.style.width = saved.width + "px";
        el.style.height = saved.height + "px";
      } else {
        const x = clamp(110 + cascade * 38, 0, Math.max(0, area.width - conf.w - 10));
        const y = clamp(24 + cascade * 30, 0, Math.max(0, area.height - conf.h - 10));
        cascade = (cascade + 1) % 6;
        el.style.width = Math.min(conf.w, Math.max(340, area.width - 16)) + "px";
        el.style.height = Math.min(conf.h, Math.max(220, area.height - 16)) + "px";
        el.style.left = x + "px";
        el.style.top = y + "px";
      }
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
      if (app === "terminal" && window.AdexTerm) window.AdexTerm.refitActive();
      if (app === "editor" && window.AdexEditor) window.AdexEditor.refresh();
      if (app === "files" && window.AdexFiles && window.AdexFiles.onShow) window.AdexFiles.onShow();
    });
  }

  function closeApp(app) {
    const w = wins.get(app);
    if (!w) return;
    w.el.hidden = true;
    w.minimized = false;
    w.maximized = false;
    w.el.classList.remove("maximized", "minimized", "focused");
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

  function refreshTaskView() {
    const overlay = $("task-view-overlay");
    if (!overlay || overlay.classList.contains("hidden")) return;
    const running = [...wins.values()].filter((w) => !w.el.hidden);
    const grid = overlay.querySelector(".tv-grid");
    if (!grid) return;
    if (!running.length) {
      grid.innerHTML = `<div class="tv-empty">Nenhuma janela aberta</div>`;
      return;
    }
    grid.innerHTML = running
      .map(
        (w) => `<button class="tv-card" data-app="${w.app}">
          <svg class="ic"><use href="#${APPS[w.app].icon}"/></svg>
          <span>${APPS[w.app].title}</span>
        </button>`
      )
      .join("");
    for (const card of grid.querySelectorAll(".tv-card")) {
      card.addEventListener("click", () => {
        const app = card.dataset.app;
        toggleTaskView(false);
        openApp(app);
      });
    }
  }

  function toggleTaskView(force) {
    let overlay = $("task-view-overlay");
    const show = force != null ? force : !overlay;
    if (show) {
      if (!overlay) {
        overlay = document.createElement("div");
        overlay.id = "task-view-overlay";
        overlay.innerHTML = `<div class="tv-title">Exibir tarefas</div><div class="tv-grid"></div>`;
        overlay.addEventListener("click", (ev) => {
          if (ev.target === overlay) toggleTaskView(false);
        });
        desktopArea.appendChild(overlay);
      }
      overlay.classList.remove("hidden");
      refreshTaskView();
    } else if (overlay) {
      overlay.remove();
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
    btn.title = APPS[w.app].title;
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
    btn.addEventListener("contextmenu", (ev) => {
      ev.preventDefault();
      const items = w.el.hidden
        ? [{ label: "Abrir", icon: APPS[w.app].icon, run: () => openApp(w.app) }]
        : [
            { label: "Minimizar", icon: APPS[w.app].icon, run: () => minimizeApp(w.app) },
            { label: "Fechar", icon: APPS[w.app].icon, run: () => closeApp(w.app) },
          ];
      showTaskCtx(ev.clientX, ev.clientY, items);
    });
    taskbarApps.appendChild(btn);
    w.taskBtn = btn;
  }

  // ------------------------------------------------------------------ //
  // Arrastar e redimensionar
  // ------------------------------------------------------------------ //

  function startDrag(w, ev) {
    const el = w.el;
    const area = layerRect();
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
      maybeSnap(w, area);
      saveGeometry(w.app, el);
    };
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up);
  }

  function maybeSnap(w, area) {
    const rect = w.el.getBoundingClientRect();
    const top = rect.top - area.top;
    const left = rect.left - area.left;
    const threshold = 10;
    if (top <= threshold && !w.maximized) {
      toggleMaximize(w);
    } else if (left <= threshold) {
      snapHalf(w, "left");
    } else if (left + rect.width >= area.width - threshold) {
      snapHalf(w, "right");
    }
  }

  function snapHalf(w, side) {
    const area = layerRect();
    if (w.maximized) {
      w.el.classList.remove("maximized");
      w.maximized = false;
    }
    w.el.style.top = "0px";
    w.el.style.height = area.height + "px";
    w.el.style.width = area.width / 2 + "px";
    w.el.style.left = (side === "left" ? 0 : area.width / 2) + "px";
    afterShow(w.app);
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
      saveGeometry(w.app, el);
      afterShow(w.app);
    };
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up);
  }

  // ------------------------------------------------------------------ //
  // Menu de contexto da barra de tarefas
  // ------------------------------------------------------------------ //

  const taskCtx = document.createElement("div");
  taskCtx.id = "ctx-menu";
  taskCtx.className = "hidden";
  document.body.appendChild(taskCtx);

  function hideTaskCtx() {
    taskCtx.classList.add("hidden");
    taskCtx.innerHTML = "";
  }

  function showTaskCtx(x, y, items) {
    taskCtx.innerHTML = items
      .map(
        (item, i) =>
          `<button class="ctx-item" data-idx="${i}"><svg class="ic"><use href="#${item.icon}"/></svg><span>${item.label}</span></button>`
      )
      .join("");
    taskCtx.classList.remove("hidden");
    const r = taskCtx.getBoundingClientRect();
    taskCtx.style.left = Math.min(x, window.innerWidth - r.width - 6) + "px";
    taskCtx.style.top = Math.min(y, window.innerHeight - r.height - 6) + "px";
    taskCtx.querySelectorAll(".ctx-item").forEach((btn) => {
      btn.addEventListener("click", () => {
        const item = items[parseInt(btn.dataset.idx, 10)];
        hideTaskCtx();
        item.run();
      });
    });
  }

  // ------------------------------------------------------------------ //
  // Menu iniciar + busca
  // ------------------------------------------------------------------ //

  function toggleStart(force) {
    const show = force != null ? force : startMenu.classList.contains("hidden");
    startMenu.classList.toggle("hidden", !show);
    startBtn.classList.toggle("active", show);
    if (!show) {
      searchInput.value = "";
      filterStart("");
    }
  }

  function filterStart(query) {
    const q = (query || "").trim().toLowerCase();
    const tiles = startMenu.querySelector(".start-tiles");
    if (tiles) tiles.classList.toggle("hidden", Boolean(q));
    for (const item of startMenu.querySelectorAll(".start-apps .start-app")) {
      const label = (item.dataset.label || item.textContent || "").toLowerCase();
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
    });
  }

  async function resolvePlacePath(id) {
    if (window.AdexFiles && window.AdexFiles.places.length) {
      const found = window.AdexFiles.places.find((p) => p.id === id);
      if (found) return found.path;
    }
    try {
      const all = await window.anymousdex.files.places();
      const found = (all || []).find((p) => p.id === id);
      if (found) return found.path;
    } catch (err) {
      /* ignora */
    }
    return null;
  }

  for (const btn of startMenu.querySelectorAll(".rail-btn[data-rail]")) {
    btn.addEventListener("click", async () => {
      const rail = btn.dataset.rail;
      if (rail === "power") {
        window.anymousdex.window.close();
        return;
      }
      if (rail === "settings") {
        toggleStart(false);
        openApp("settings");
        return;
      }
      if (rail === "documents" || rail === "pictures") {
        toggleStart(false);
        openApp("files");
        const path = await resolvePlacePath(rail);
        if (path && window.AdexFiles) window.AdexFiles.navigate(path);
      }
    });
  }

  const startUser = $("start-user");
  if (startUser) {
    startUser.addEventListener("click", async () => {
      try {
        const info = await window.anymousdex.stats.staticInfo();
        if (info && info.hostname) startUser.title = `${info.hostname} · ${info.distro || ""}`;
      } catch (err) {
        /* ignora */
      }
      toggleStart(false);
      openApp("settings");
    });
  }

  const taskViewBtn = $("task-view");
  if (taskViewBtn) taskViewBtn.addEventListener("click", () => toggleTaskView());

  searchInput.addEventListener("input", () => {
    filterStart(searchInput.value);
    if (searchInput.value.trim()) toggleStart(true);
  });

  searchInput.addEventListener("keydown", (ev) => {
    if (ev.key === "Enter") {
      const first =
        startMenu.querySelector(".start-apps .start-app:not(.hidden)") ||
        startMenu.querySelector(".start-app:not(.hidden)");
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
  // Alt+Tab, Alt+F4, tecla Super
  // ------------------------------------------------------------------ //

  let switcher = null;
  let switcherList = [];
  let switcherIndex = 0;

  function renderSwitcher() {
    if (!switcher) return;
    switcher.innerHTML = switcherList
      .map(
        (w, i) => `<div class="alt-tab-item ${i === switcherIndex ? "active" : ""}">
          <svg class="ic"><use href="#${APPS[w.app].icon}"/></svg>
          <span>${APPS[w.app].title}</span>
        </div>`
      )
      .join("");
  }

  function openSwitcher() {
    switcherList = [...wins.values()].filter((w) => !w.el.hidden);
    if (!switcherList.length) return;
    switcherIndex = switcherList.length > 1 ? switcherList.length - 1 : 0;
    switcher = document.createElement("div");
    switcher.id = "alt-tab";
    desktopArea.appendChild(switcher);
    renderSwitcher();
  }

  function closeSwitcher(apply) {
    if (!switcher) return;
    const chosen = switcherList[switcherIndex];
    switcher.remove();
    switcher = null;
    if (apply && chosen) {
      chosen.el.hidden = false;
      chosen.minimized = false;
      chosen.el.classList.remove("minimized");
      focusWin(chosen);
    }
  }

  document.addEventListener("keydown", (ev) => {
    if (ev.key === "Tab" && ev.altKey) {
      ev.preventDefault();
      if (!switcher) {
        openSwitcher();
      } else {
        switcherIndex = (switcherIndex + (ev.shiftKey ? -1 : 1) + switcherList.length) % switcherList.length;
        renderSwitcher();
      }
    } else if (ev.key === "F4" && ev.altKey) {
      ev.preventDefault();
      if (activeApp) closeApp(activeApp);
    } else if (ev.key === "Meta" && !ev.repeat) {
      toggleStart();
    } else if (ev.key === "Escape" && switcher) {
      closeSwitcher(false);
    } else if (ev.key === "Escape" && $("task-view-overlay")) {
      toggleTaskView(false);
    }
  });

  document.addEventListener("keyup", (ev) => {
    if (ev.key === "Alt" && switcher) closeSwitcher(true);
  });

  // ------------------------------------------------------------------ //
  // Menu de contexto (botão direito na área de trabalho)
  // ------------------------------------------------------------------ //

  const ctx = document.createElement("div");
  ctx.id = "desktop-ctx";
  ctx.className = "ctx-menu hidden";
  document.body.appendChild(ctx);

  const CTX_ITEMS = [
    { label: "Abrir Explorador de Arquivos", icon: "icon-files", run: () => openApp("files") },
    { label: "Novo terminal", icon: "icon-terminal", run: () => { openApp("terminal"); window.AdexTerm.newTab(); } },
    { label: "Abrir navegador", icon: "icon-browser", run: () => openApp("browser") },
    { label: "Abrir editor", icon: "icon-editor", run: () => openApp("editor") },
    { sep: true },
    { label: "Monitor do Sistema", icon: "icon-monitor", run: () => openApp("monitor") },
    { label: "Exibir tarefas", icon: "icon-tasks", run: () => toggleTaskView(true) },
    { sep: true },
    { label: "Configurações", icon: "icon-settings", run: () => openApp("settings") },
    { label: "Tela cheia (F11)", icon: "icon-monitor", run: () => window.anymousdex.window.fullscreen() },
  ];

  function hideCtx() {
    ctx.classList.add("hidden");
  }

  function showCtx(x, y) {
    ctx.innerHTML = CTX_ITEMS.map((item, i) =>
      item.sep
        ? '<div class="ctx-sep"></div>'
        : `<button class="ctx-item" data-idx="${i}"><svg class="ic"><use href="#${item.icon}"/></svg><span>${item.label}</span></button>`
    ).join("");
    ctx.classList.remove("hidden");
    const r = ctx.getBoundingClientRect();
    ctx.style.left = Math.min(x, window.innerWidth - r.width - 6) + "px";
    ctx.style.top = Math.min(y, window.innerHeight - r.height - 6) + "px";
    ctx.querySelectorAll(".ctx-item").forEach((btn) => {
      btn.addEventListener("click", () => {
        hideCtx();
        CTX_ITEMS[parseInt(btn.dataset.idx, 10)].run();
      });
    });
  }

  document.addEventListener("contextmenu", (ev) => {
    if (
      ev.target.closest(".win") ||
      ev.target.closest("#taskbar") ||
      ev.target.closest("#start-menu") ||
      ev.target.closest("#settings-overlay") ||
      ev.target.closest("#ctx-menu") ||
      ev.target.closest("#desktop-ctx")
    ) {
      return;
    }
    ev.preventDefault();
    showCtx(ev.clientX, ev.clientY);
  });

  document.addEventListener("pointerdown", (ev) => {
    if (!ctx.contains(ev.target)) hideCtx();
    if (!taskCtx.contains(ev.target)) hideTaskCtx();
    const tv = $("task-view-overlay");
    if (tv && !tv.contains(ev.target)) toggleTaskView(false);
  });

  // ------------------------------------------------------------------ //
  // Mostrar área de trabalho
  // ------------------------------------------------------------------ //

  const showDesktopBtn = $("show-desktop");
  if (showDesktopBtn) {
    showDesktopBtn.addEventListener("click", () => {
      for (const w of wins.values()) {
        if (!w.el.hidden && !w.minimized) minimizeApp(w.app);
      }
    });
  }

  // ------------------------------------------------------------------ //
  // API
  // ------------------------------------------------------------------ //

  window.AdexDesktop = {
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
    toggleStart,
    toggleTaskView,
    apps: APPS,
  };
})();
