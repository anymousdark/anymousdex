/* Ambiente de trabalho: janelas arrastáveis/redimensionáveis (8 alças),
   encaixe (snap) estilo Windows 10, barra de tarefas, menu iniciar,
   exibir tarefas e ícones da área de trabalho. */

(() => {
  const $ = (id) => document.getElementById(id);
  const layer = $("windows-layer");
  const taskbarApps = $("taskbar-apps");
  const startMenu = $("start-menu");
  const startBtn = $("start-btn");
  const searchInput = $("taskbar-search");
  const desktopArea = $("desktop-area");
  const snapPreview = $("snap-preview");

  const APPS = {
    terminal: { title: "Terminal", icon: "icon-terminal", w: 950, h: 600 },
    browser: { title: "Navegador", icon: "icon-browser", w: 920, h: 620 },
    editor: { title: "Editor", icon: "icon-editor", w: 720, h: 480 },
    monitor: { title: "Monitor do Sistema", icon: "icon-monitor", w: 620, h: 520 },
    files: { title: "Explorador de Arquivos", icon: "icon-files", w: 1024, h: 620 },
    calc: { title: "Calculadora", icon: "icon-calc", w: 340, h: 520 },
    calendar: { title: "Calendário", icon: "icon-calendar", w: 400, h: 500 },
    notes: { title: "Notas", icon: "icon-notes", w: 520, h: 460 },
    images: { title: "Imagens", icon: "icon-images", w: 900, h: 620 },
    media: { title: "Mídia", icon: "icon-video", w: 980, h: 620 },
    paint: { title: "Paint", icon: "icon-editor", w: 920, h: 620 },
    timer: { title: "Cronômetro", icon: "icon-timer", w: 430, h: 460 },
    todo: { title: "Tarefas", icon: "icon-todo", w: 500, h: 560 },
    mines: { title: "Campo Minado", icon: "icon-mines", w: 720, h: 620 },
    screenshot: { title: "Captura de tela", icon: "icon-images", w: 760, h: 560 },
    weather: { title: "Clima", icon: "icon-weather", w: 560, h: 640 },
    settings: { title: "Configurações", icon: "icon-settings", w: 980, h: 640 },
  };

  const MIN_W = 340;
  const MIN_H = 220;
  const RESIZE_DIRS = ["n", "s", "e", "w", "ne", "nw", "se", "sw"];

  const wins = new Map(); // app -> { app, el, taskBtn, minimized, maximized, prevRect }
  let zCounter = 10;
  let cascade = 0;
  let activeApp = null;
  let desktops = [{ id: 1, name: "Área de trabalho 1" }];
  let activeDesktop = 1;
  let desktopSeq = 1;

  const appIcon = (app, size, cls) => {
    const themed = window.AdexIcons ? window.AdexIcons.img(app, size, cls) : "";
    if (themed) return themed;
    const conf = APPS[app];
    if (!conf) return "";
    return `<svg class="ic${cls ? " " + cls : ""}" style="width:${size}px;height:${size}px"><use href="#${conf.icon}"/></svg>`;
  };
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
    const conf = APPS[app];
    if (!conf) return;

    let w = wins.get(app);
    if (!w) {
      const el = document.querySelector(`.win[data-app="${app}"]`);
      if (!el) return;
      w = { app, el, taskBtn: null, minimized: false, maximized: false, prevRect: null, desktop: activeDesktop };
      setupWindow(w);
      wins.set(app, w);

      const area = layerRect();
      const saved = loadGeometry(app);
      if (saved) {
        const ww = clamp(parseFloat(saved.width) || conf.w, MIN_W, Math.max(MIN_W, area.width));
        const wh = clamp(parseFloat(saved.height) || conf.h, MIN_H, Math.max(MIN_H, area.height));
        const x = clamp(parseFloat(saved.left) || 0, -ww + 120, Math.max(0, area.width - 120));
        const y = clamp(parseFloat(saved.top) || 0, 0, Math.max(0, area.height - 32));
        el.style.left = x + "px";
        el.style.top = y + "px";
        el.style.width = ww + "px";
        el.style.height = wh + "px";
      } else {
        const ww = Math.min(conf.w, Math.max(MIN_W, area.width - 16));
        const wh = Math.min(conf.h, Math.max(MIN_H, area.height - 16));
        const x = clamp(110 + cascade * 38, 0, Math.max(0, area.width - ww - 10));
        const y = clamp(24 + cascade * 30, 0, Math.max(0, area.height - wh - 10));
        cascade = (cascade + 1) % 6;
        el.style.width = ww + "px";
        el.style.height = wh + "px";
        el.style.left = x + "px";
        el.style.top = y + "px";
      }
    }

    w.desktop = activeDesktop;
    w.el.hidden = false;
    w.minimized = false;
    w.el.classList.remove("minimized");
    focusWin(w);
  }

  function focusWin(w) {
    activeApp = w.app;
    // Ao trocar de app, tira o foco do textarea escondido do xterm para os
    // atalhos (Ctrl+C/V/A, Delete…) funcionarem no app que está na frente.
    if (w.app !== "terminal") {
      const active = document.activeElement;
      if (active && active.closest && active.closest('.win[data-app="terminal"]') && active.blur) active.blur();
    }
    w.el.style.zIndex = ++zCounter;
    updateTaskbar();
    afterShow(w.app);
  }

  function afterShow(app) {
    requestAnimationFrame(() => {
      if (app === "terminal" && window.AdexTerm) {
        if (!window.AdexTerm.tabs.length) window.AdexTerm.newTab();
        window.AdexTerm.refitActive();
      }
      if (app === "editor" && window.AdexEditor) window.AdexEditor.refresh();
      if (app === "files" && window.AdexFiles && window.AdexFiles.onShow) window.AdexFiles.onShow();
      if (app === "paint" && window.AdexPaint) window.AdexPaint.refresh();
      if (app === "browser" && window.AdexBrowser && window.AdexBrowser.onShow) window.AdexBrowser.onShow();
    });
  }

  function closeApp(app) {
    const w = wins.get(app);
    if (!w) return;
    w.el.hidden = true;
    w.minimized = false;
    w.maximized = false;
    w.el.classList.remove("maximized", "minimized", "focused");
    syncMaxButton(w);
    if (activeApp === app) activeApp = null;
    updateTaskbar();
    // Fechar o app encerra o estado/processos dele (reabre limpo).
    if (app === "browser" && window.AdexBrowser && window.AdexBrowser.reset) window.AdexBrowser.reset();
    if (app === "terminal" && window.AdexTerm && window.AdexTerm.closeAll) window.AdexTerm.closeAll();
  }

  function minimizeApp(app) {
    const w = wins.get(app);
    if (!w) return;
    w.minimized = true;
    w.el.classList.add("minimized");
    if (activeApp === app) activeApp = null;
    updateTaskbar();
  }

  function getMinimizedApps() {
    return [...wins.values()]
      .filter((w) => w.minimized && !w.el.hidden)
      .map((w) => (APPS[w.app] ? APPS[w.app].title : w.app));
  }

  function closeMinimizedApps() {
    let closed = 0;
    for (const w of [...wins.values()]) {
      if (!w.minimized || w.el.hidden) continue;
      closeApp(w.app);
      closed += 1;
    }
    return closed;
  }

  function animateSnap(w) {
    w.el.classList.add("snapping");
    setTimeout(() => w.el.classList.remove("snapping"), 220);
  }

  function syncMaxButton(w) {
    const btn = w.el.querySelector('[data-win-action="maximize"]');
    if (!btn) return;
    if (w.maximized) {
      btn.title = "Restaurar";
      btn.innerHTML =
        '<svg viewBox="0 0 10 10" class="wsvg"><rect x="2.5" y="0.5" width="7" height="7"/><path d="M2.5 2.5H0.5v7h7v-2"/></svg>';
    } else {
      btn.title = "Maximizar";
      btn.innerHTML = '<svg viewBox="0 0 10 10" class="wsvg"><rect x="0.5" y="0.5" width="9" height="9"/></svg>';
    }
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
    animateSnap(w);
    syncMaxButton(w);
    afterShow(w.app);
    updateTaskbar();
  }

  function switchDesktop(id) {
    if (!desktops.some((d) => d.id === id) || id === activeDesktop) return;
    activeDesktop = id;
    updateTaskbar();
    const first = [...wins.values()].find((w) => w.desktop === id && !w.el.hidden && !w.minimized);
    if (first) focusWin(first);
    else {
      activeApp = null;
      updateTaskbar();
    }
    refreshTaskView();
  }

  function addDesktop() {
    desktopSeq += 1;
    desktops.push({ id: desktopSeq, name: `Área de trabalho ${desktopSeq}` });
    activeDesktop = desktopSeq;
    updateTaskbar();
    refreshTaskView();
  }

  function switchDesktopRelative(delta) {
    const idx = desktops.findIndex((d) => d.id === activeDesktop);
    const next = desktops[(idx + delta + desktops.length) % desktops.length];
    if (next) switchDesktop(next.id);
  }

  let saveAppsTimer = null;
  function saveOpenApps() {
    clearTimeout(saveAppsTimer);
    saveAppsTimer = setTimeout(() => {
      try {
        const apps = [...wins.values()].filter((w) => !w.el.hidden).map((w) => w.app);
        localStorage.setItem("anymousdex-open-apps", JSON.stringify(apps));
      } catch (err) {
        /* ignora */
      }
    }, 300);
  }

  let heavyStatsOn = null;
  function updateHeavyStats() {
    const monitor = wins.get("monitor");
    const monitorOpen = Boolean(monitor && !monitor.el.hidden);
    const widgets = document.querySelector("#widgets");
    const widgetsVisible = Boolean(widgets && !widgets.classList.contains("hidden"));
    const want = monitorOpen || widgetsVisible;
    if (want === heavyStatsOn) return;
    heavyStatsOn = want;
    if (window.anymousdex.stats && window.anymousdex.stats.setHeavy) window.anymousdex.stats.setHeavy(want);
  }

  function updateTaskbar() {
    syncTaskButtons();
    for (const w of wins.values()) {
      const btn = taskButtons.get(w.app);
      if (!btn) continue;
      const onCurrent = w.desktop === activeDesktop;
      const open = !w.el.hidden;
      const running = open && onCurrent;
      const focused = running && !w.minimized && activeApp === w.app;
      btn.classList.toggle("other-desktop", open && !onCurrent);
      btn.classList.toggle("running", running);
      btn.classList.toggle("focused", focused);
      w.taskBtn = btn;
      w.el.classList.toggle("other-desktop", !onCurrent);
      w.el.classList.toggle("focused", focused);
    }
    refreshTaskView();
    saveOpenApps();
    updateHeavyStats();
  }

  function refreshTaskView() {
    const overlay = $("task-view-overlay");
    if (!overlay || overlay.classList.contains("hidden")) return;
    const running = [...wins.values()].filter((w) => !w.el.hidden && w.desktop === activeDesktop);
    const grid = overlay.querySelector(".tv-grid");
    if (!grid) return;
    const deskBar = overlay.querySelector(".tv-desktops");
    if (deskBar) {
      deskBar.innerHTML =
        desktops
          .map((d) => {
            const count = [...wins.values()].filter((w) => w.desktop === d.id && !w.el.hidden).length;
            return `<button class="tv-desk${d.id === activeDesktop ? " active" : ""}" data-desk="${d.id}">
              <span class="tv-desk-name">${d.name}</span>
              <span class="tv-desk-count">${count} ${count === 1 ? "janela" : "janelas"}</span>
            </button>`;
          })
          .join("") +
        `<button class="tv-desk tv-desk-add" title="Novo desktop"><svg class="ic"><use href="#icon-ui-plus"/></svg><span class="tv-desk-name">Novo</span></button>`;
    }
    if (!running.length) {
      grid.innerHTML = `<div class="tv-empty">Nenhuma janela aberta</div>`;
      return;
    }
    grid.innerHTML = running
      .map(
        (w) => `<button class="tv-card" data-app="${w.app}">
          ${appIcon(w.app, 40)}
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
        overlay.innerHTML = `<div class="tv-title">Exibir tarefas</div><div class="tv-grid"></div><div class="tv-desktops"></div>`;
        overlay.addEventListener("click", (ev) => {
          if (ev.target === overlay) {
            toggleTaskView(false);
            return;
          }
          const desk = ev.target.closest("[data-desk]");
          if (desk) {
            switchDesktop(Number(desk.dataset.desk));
            return;
          }
          if (ev.target.closest(".tv-desk-add")) addDesktop();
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
  // Configuração de cada janela (alças de redimensionamento etc.)
  // ------------------------------------------------------------------ //

  function setupWindow(w) {
    const { el } = w;
    const titlebar = el.querySelector(".win-titlebar");

    titlebar.addEventListener("pointerdown", (ev) => {
      if (ev.target.closest("button")) return;
      if (ev.button !== undefined && ev.button !== 0) return;
      focusWin(w);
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

    // uma alça para cada borda e canto (n, s, e, w, ne, nw, se, sw)
    for (const dir of RESIZE_DIRS) {
      const handle = document.createElement("div");
      handle.className = `rz rz-${dir}`;
      handle.dataset.dir = dir;
      handle.title = "";
      handle.addEventListener("pointerdown", (ev) => {
        if (ev.button !== undefined && ev.button !== 0) return;
        ev.preventDefault();
        ev.stopPropagation();
        if (w.maximized) return;
        focusWin(w);
        startResize(w, dir, ev);
      });
      el.appendChild(handle);
    }

    syncMaxButton(w);

    // botão correspondente na barra de tarefas (somente ícone)
    w.taskBtn = ensureTaskButton(w.app);
  }

  // ------------------------------------------------------------------ //
  // Barra de tarefas: apps fixados e jump list
  // ------------------------------------------------------------------ //

  const PINNED_KEY = "anymousdex-taskbar-pinned";
  const taskButtons = new Map(); // app -> botão único na barra
  let pinnedApps = readPinnedApps();

  function readPinnedApps() {
    try {
      const value = JSON.parse(localStorage.getItem(PINNED_KEY) || "[]");
      return Array.isArray(value) ? value.filter((app) => APPS[app]) : [];
    } catch (err) {
      return [];
    }
  }

  function savePinnedApps() {
    try {
      localStorage.setItem(PINNED_KEY, JSON.stringify(pinnedApps));
    } catch (err) {
      /* ignora */
    }
  }

  const isPinned = (app) => pinnedApps.includes(app);

  function pinApp(app) {
    if (!APPS[app] || isPinned(app)) return;
    pinnedApps.push(app);
    savePinnedApps();
    updateTaskbar();
  }

  function unpinApp(app) {
    if (!isPinned(app)) return;
    pinnedApps = pinnedApps.filter((item) => item !== app);
    savePinnedApps();
    updateTaskbar();
  }

  function ensureTaskButton(app) {
    let btn = taskButtons.get(app);
    if (btn) return btn;
    const conf = APPS[app];
    btn = document.createElement("button");
    btn.className = "task-btn";
    btn.dataset.app = app;
    btn.title = conf.title;
    btn.innerHTML = `${appIcon(app, 26, "tb-img")}<span>${conf.title}</span>`;
    btn.addEventListener("click", () => activateTaskButton(app));
    btn.addEventListener("contextmenu", (ev) => {
      ev.preventDefault();
      showJumpList(app, ev.clientX, ev.clientY);
    });
    taskButtons.set(app, btn);
    return btn;
  }

  function activateTaskButton(app) {
    const w = wins.get(app);
    if (!w || w.el.hidden || w.minimized || w.desktop !== activeDesktop) {
      openApp(app);
      return;
    }
    if (activeApp === app) minimizeApp(app);
    else focusWin(w);
  }

  function showJumpList(app, x, y) {
    const conf = APPS[app];
    if (!conf) return;
    const w = wins.get(app);
    const open = Boolean(w && !w.el.hidden);
    const items = [];
    if (!open) {
      items.push({ label: "Abrir", icon: conf.icon, run: () => openApp(app) });
    } else {
      items.push({ label: "Abrir", icon: conf.icon, run: () => activateTaskButton(app) });
      if (!w.minimized) items.push({ label: "Minimizar", icon: "icon-ui-arrow-down", run: () => minimizeApp(app) });
      items.push({ label: "Fechar janela", icon: "icon-ui-close", run: () => closeApp(app) });
    }
    items.push({ sep: true });
    if (isPinned(app)) {
      items.push({ label: "Desafixar da barra de tarefas", icon: "icon-ui-close", run: () => unpinApp(app) });
    } else {
      items.push({ label: "Fixar na barra de tarefas", icon: "icon-ui-plus", run: () => pinApp(app) });
    }
    showTaskCtx(x, y, items);
  }

  // Mantém um único botão por app: fixados primeiro, depois janelas abertas.
  function syncTaskButtons() {
    const openApps = [];
    for (const w of wins.values()) if (!w.el.hidden) openApps.push(w.app);
    const keep = new Set([...pinnedApps, ...openApps]);
    for (const [app, btn] of [...taskButtons]) {
      if (keep.has(app)) continue;
      btn.remove();
      taskButtons.delete(app);
    }
    const order = [...pinnedApps];
    for (const app of openApps) if (!order.includes(app)) order.push(app);
    for (const app of order) {
      const btn = ensureTaskButton(app);
      btn.classList.toggle("pinned", isPinned(app));
      const w = wins.get(app);
      btn.classList.toggle("running", Boolean(w && !w.el.hidden));
    }
    const current = [...taskbarApps.children];
    const ordered = order.every((app, i) => current[i] === taskButtons.get(app));
    if (ordered) return;
    const firstExt = taskbarApps.querySelector(".ext-task");
    for (const app of order) {
      const btn = taskButtons.get(app);
      if (firstExt && firstExt.parentNode === taskbarApps) taskbarApps.insertBefore(btn, firstExt);
      else taskbarApps.appendChild(btn);
    }
  }

  syncTaskButtons();

  // ------------------------------------------------------------------ //
  // Arrastar, encaixar (snap) e redimensionar
  // ------------------------------------------------------------------ //

  function zoneRect(zone, area) {
    const hw = Math.round(area.width / 2);
    const hh = Math.round(area.height / 2);
    switch (zone) {
      case "max":
        return { left: 0, top: 0, width: area.width, height: area.height };
      case "left":
        return { left: 0, top: 0, width: hw, height: area.height };
      case "right":
        return { left: hw, top: 0, width: area.width - hw, height: area.height };
      case "tl":
        return { left: 0, top: 0, width: hw, height: hh };
      case "tr":
        return { left: hw, top: 0, width: area.width - hw, height: hh };
      case "bl":
        return { left: 0, top: hh, width: hw, height: area.height - hh };
      case "br":
        return { left: hw, top: hh, width: area.width - hw, height: area.height - hh };
      default:
        return null;
    }
  }

  function snapZoneAt(e, area) {
    const relX = e.clientX - area.left;
    const relY = e.clientY - area.top;
    if (relY <= 6) {
      if (relX <= 56) return "tl";
      if (relX >= area.width - 56) return "tr";
      return "max";
    }
    if (relX <= 6) return relY >= area.height - 56 ? "bl" : "left";
    if (relX >= area.width - 6) return relY >= area.height - 56 ? "br" : "right";
    return null;
  }

  function showSnapPreview(zone, area) {
    if (!snapPreview) return;
    const r = zoneRect(zone, area);
    if (!r) {
      hideSnapPreview();
      return;
    }
    snapPreview.style.left = r.left + "px";
    snapPreview.style.top = r.top + "px";
    snapPreview.style.width = r.width + "px";
    snapPreview.style.height = r.height + "px";
    snapPreview.dataset.zone = zone;
    snapPreview.classList.remove("hidden");
  }

  function hideSnapPreview() {
    if (!snapPreview) return;
    snapPreview.classList.add("hidden");
    delete snapPreview.dataset.zone;
  }

  function applySnap(w, zone) {
    const area = layerRect();
    const r = zoneRect(zone, area);
    if (!r) return;
    if (zone === "max") {
      if (!w.maximized) toggleMaximize(w);
      return;
    }
    if (w.maximized) {
      w.maximized = false;
      w.el.classList.remove("maximized");
      w.prevRect = null;
      syncMaxButton(w);
    }
    w.el.style.left = r.left + "px";
    w.el.style.top = r.top + "px";
    w.el.style.width = r.width + "px";
    w.el.style.height = r.height + "px";
    animateSnap(w);
    saveGeometry(w.app, w.el);
    afterShow(w.app);
    updateTaskbar();
  }

  function startDrag(w, ev) {
    const el = w.el;
    const area = layerRect();
    const rect = el.getBoundingClientRect();
    const startClientX = ev.clientX;
    const startClientY = ev.clientY;
    const ratioX = clamp((ev.clientX - rect.left) / Math.max(1, rect.width), 0.05, 0.95);
    let offX = ev.clientX - rect.left;
    let offY = ev.clientY - rect.top;
    let moved = false;
    let lastZone = null;
    let pointerId = ev.pointerId;
    let captureTarget = ev.currentTarget;

    try {
      if (captureTarget && captureTarget.setPointerCapture && pointerId != null) {
        captureTarget.setPointerCapture(pointerId);
      }
    } catch (err) {
      /* eventos sintéticos podem não ter captura */
    }

    const restoreFromMaximized = (e) => {
      const prev = w.prevRect || {};
      const rw = clamp(parseFloat(prev.width) || 800, MIN_W, Math.max(MIN_W, area.width));
      const rh = clamp(parseFloat(prev.height) || 560, MIN_H, Math.max(MIN_H, area.height));
      w.el.classList.remove("maximized");
      w.maximized = false;
      w.prevRect = null;
      const left = clamp(e.clientX - area.left - rw * ratioX, 0, Math.max(0, area.width - rw));
      const top = clamp(e.clientY - area.top - 16, 0, Math.max(0, area.height - rh));
      el.style.width = rw + "px";
      el.style.height = rh + "px";
      el.style.left = left + "px";
      el.style.top = top + "px";
      offX = e.clientX - (area.left + left);
      offY = e.clientY - (area.top + top);
      syncMaxButton(w);
    };

    const move = (e) => {
      if (!moved) {
        if (Math.hypot(e.clientX - startClientX, e.clientY - startClientY) < 4) return;
        moved = true;
        document.body.classList.add("dragging");
        if (w.maximized) restoreFromMaximized(e);
      }
      if (w.maximized) return;
      const x = clamp(e.clientX - area.left - offX, -el.offsetWidth + 120, area.width - 120);
      const y = clamp(e.clientY - area.top - offY, 0, Math.max(0, area.height - 32));
      el.style.left = x + "px";
      el.style.top = y + "px";

      const zone = snapZoneAt(e, area);
      if (zone !== lastZone) {
        lastZone = zone;
        if (zone) showSnapPreview(zone, area);
        else hideSnapPreview();
      }
    };

    const finish = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", finish);
      window.removeEventListener("pointercancel", finish);
      window.removeEventListener("blur", finish);
      document.body.classList.remove("dragging");
      try {
        if (captureTarget && captureTarget.releasePointerCapture && pointerId != null) {
          captureTarget.releasePointerCapture(pointerId);
        }
      } catch (err) {
        /* ignora */
      }
      hideSnapPreview();
      if (moved) {
        if (lastZone) applySnap(w, lastZone);
        else saveGeometry(w.app, el);
      }
    };

    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", finish);
    window.addEventListener("pointercancel", finish);
    window.addEventListener("blur", finish);
  }

  function startResize(w, dir, ev) {
    const el = w.el;
    const area = layerRect();
    const startX = ev.clientX;
    const startY = ev.clientY;
    const startLeft = el.offsetLeft;
    const startTop = el.offsetTop;
    const startW = el.offsetWidth;
    const startH = el.offsetHeight;
    const hasE = dir.includes("e");
    const hasW = dir.includes("w");
    const hasS = dir.includes("s");
    const hasN = dir.includes("n");
    const pointerId = ev.pointerId;
    const captureTarget = ev.currentTarget;

    document.body.classList.add("resizing");
    try {
      if (captureTarget && captureTarget.setPointerCapture && pointerId != null) {
        captureTarget.setPointerCapture(pointerId);
      }
    } catch (err) {
      /* eventos sintéticos podem não ter captura */
    }

    const move = (e) => {
      const dx = e.clientX - startX;
      const dy = e.clientY - startY;
      let left = startLeft;
      let top = startTop;
      let width = startW;
      let height = startH;

      if (hasE) width = clamp(startW + dx, MIN_W, Math.max(MIN_W, area.width - startLeft));
      if (hasS) height = clamp(startH + dy, MIN_H, Math.max(MIN_H, area.height - startTop));
      if (hasW) {
        const right = startLeft + startW;
        left = clamp(startLeft + dx, 0, Math.max(0, right - MIN_W));
        width = right - left;
      }
      if (hasN) {
        const bottom = startTop + startH;
        top = clamp(startTop + dy, 0, Math.max(0, bottom - MIN_H));
        height = bottom - top;
      }

      el.style.left = left + "px";
      el.style.top = top + "px";
      el.style.width = width + "px";
      el.style.height = height + "px";
    };

    const finish = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", finish);
      window.removeEventListener("pointercancel", finish);
      window.removeEventListener("blur", finish);
      document.body.classList.remove("resizing");
      try {
        if (captureTarget && captureTarget.releasePointerCapture && pointerId != null) {
          captureTarget.releasePointerCapture(pointerId);
        }
      } catch (err) {
        /* ignora */
      }
      saveGeometry(w.app, el);
      afterShow(w.app);
    };

    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", finish);
    window.addEventListener("pointercancel", finish);
    window.addEventListener("blur", finish);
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
      .map((item, i) => {
        if (item.sep) return '<div class="ctx-sep"></div>';
        return `<button class="ctx-item" data-idx="${i}"><svg class="ic"><use href="#${item.icon}"/></svg><span>${item.label}</span></button>`;
      })
      .join("");
    taskCtx.classList.remove("hidden");
    const r = taskCtx.getBoundingClientRect();
    taskCtx.style.left = Math.min(x, window.innerWidth - r.width - 6) + "px";
    taskCtx.style.top = Math.min(y, window.innerHeight - r.height - 6) + "px";
    taskCtx.querySelectorAll(".ctx-item").forEach((btn) => {
      btn.addEventListener("click", () => {
        const item = items[parseInt(btn.dataset.idx, 10)];
        hideTaskCtx();
        if (item && item.run) item.run();
      });
    });
  }

  // ------------------------------------------------------------------ //
  // Menu iniciar + busca
  // ------------------------------------------------------------------ //

  const startResults = $("start-results");
  const SEARCH_DEBOUNCE = 220;
  const IMAGE_EXT = new Set(["png", "jpg", "jpeg", "gif", "webp", "bmp", "svg", "ico", "avif"]);
  let searchTimer = null;
  let searchSeq = 0;
  let searchFiles = [];
  let searchFilesQuery = "";
  let searchFilesLoading = false;
  let searchItems = [];
  let searchSelected = -1;

  function toggleStart(force) {
    const show = force != null ? force : startMenu.classList.contains("hidden");
    startMenu.classList.toggle("hidden", !show);
    startBtn.classList.toggle("active", show);
    if (autoHideTaskbar) setTaskbarRevealed(show || taskbarHover);
    if (!show) {
      searchInput.value = "";
      filterStart("");
    }
  }

  const normText = (value) =>
    String(value || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase();

  function filterStart(query) {
    const q = normText(query).trim();
    startMenu.classList.toggle("searching", Boolean(q));
    const tiles = startMenu.querySelector(".start-tiles");
    if (tiles) tiles.classList.toggle("hidden", Boolean(q));
    for (const item of startMenu.querySelectorAll(".start-apps .start-app")) {
      const label = normText(item.dataset.label || item.textContent || "");
      item.classList.toggle("hidden", Boolean(q) && !label.includes(q));
    }
    if (!q) resetSearchState();
  }

  function resetSearchState() {
    if (searchTimer) {
      clearTimeout(searchTimer);
      searchTimer = null;
    }
    searchSeq += 1;
    searchFiles = [];
    searchFilesQuery = "";
    searchFilesLoading = false;
    searchItems = [];
    searchSelected = -1;
    if (startResults) {
      startResults.classList.add("hidden");
      startResults.innerHTML = "";
    }
  }

  // Índice local de configurações e ações da busca global.
  const SEARCH_ACTIONS = [
    { name: "Aparência", keywords: ["tema", "cor", "cores", "aparência", "aparencia", "tema escuro", "tema claro", "modo escuro"], icon: "icon-settings", run: () => openSettingsSection("personalizacao") },
    { name: "Papel de parede", keywords: ["papel de parede", "wallpaper", "fundo", "plano de fundo"], icon: "icon-images", run: () => openSettingsSection("personalizacao") },
    { name: "Qualidade gráfica", keywords: ["qualidade", "gráfica", "grafica", "desempenho", "performance", "blur", "animações", "animacoes", "fps"], icon: "icon-monitor", run: () => openSettingsSection("desempenho") },
    { name: "Configurações", keywords: ["configurações", "configuracoes", "ajustes", "definições", "definicoes", "sistema"], icon: "icon-settings", app: "settings", run: () => openApp("settings") },
    { name: "Volume", keywords: ["volume", "som", "áudio", "audio", "mudo", "alto-falante"], icon: "icon-volume", run: () => openActionCenterSearch() },
    { name: "Brilho", keywords: ["brilho", "luminosidade"], icon: "icon-monitor", run: () => openActionCenterSearch() },
    { name: "Wi-Fi e rede", keywords: ["wifi", "wi-fi", "rede", "redes", "internet"], icon: "icon-wifi", run: () => openNetworkSearch("wifi") },
    { name: "Bluetooth", keywords: ["bluetooth", "bt"], icon: "icon-bluetooth", run: () => openNetworkSearch("bt") },
    { name: "Central de Ações", keywords: ["central de ações", "central de acoes", "ações rápidas", "acoes rapidas", "notificações", "notificacoes"], icon: "icon-bell", run: () => openActionCenterSearch() },
    { name: "Bloquear tela", keywords: ["bloquear", "bloqueio", "lock"], icon: "icon-lock", run: () => { if (window.AdexFlyouts) window.AdexFlyouts.lock(); } },
    { name: "Tela cheia", keywords: ["tela cheia", "fullscreen", "f11"], icon: "icon-monitor", run: () => window.anymousdex.window.fullscreen() },
    { name: "Calendário", keywords: ["calendário", "calendario", "agenda", "data"], icon: "icon-calendar", app: "calendar", run: () => openApp("calendar") },
    { name: "Captura de tela", keywords: ["captura", "screenshot", "print"], icon: "icon-images", app: "screenshot", run: () => openApp("screenshot") },
    { name: "Terminal", keywords: ["terminal", "console", "prompt", "shell"], icon: "icon-terminal", app: "terminal", run: () => openApp("terminal") },
    { name: "Calculadora", keywords: ["calculadora", "calc", "conta", "cálculo", "calculo"], icon: "icon-calc", app: "calc", run: () => openApp("calc") },
    { name: "Paint", keywords: ["paint", "pintura", "desenho"], icon: "icon-editor", app: "paint", run: () => openApp("paint") },
  ];

  function openSettingsSection(section) {
    openApp("settings");
    const btn = document.querySelector(`[data-settings-section="${section}"]`);
    if (btn) btn.click();
  }

  function openActionCenterSearch() {
    if (!window.AdexFlyouts) return;
    window.AdexFlyouts.closeAll();
    window.AdexFlyouts.toggleActionCenter(true);
  }

  function openNetworkSearch(tab) {
    const netBtn = $("tray-net");
    if (netBtn) netBtn.click();
    if (!tab) return;
    const tabBtn = document.querySelector(`.nf-tab[data-nf-tab="${tab}"]`);
    if (tabBtn) tabBtn.click();
  }

  function actionMatches(entry, q) {
    const nq = normText(q);
    if (normText(entry.name).includes(nq)) return true;
    return entry.keywords.some((k) => normText(k).includes(nq));
  }

  function startAppIcon(el, size) {
    const iconEl = el.querySelector(".sa-icon img, .sa-icon svg");
    if (iconEl && iconEl.tagName === "IMG" && iconEl.getAttribute("src")) {
      return `<img class="ic" src="${iconEl.getAttribute("src")}" width="${size}" height="${size}" alt="" draggable="false">`;
    }
    if (iconEl && iconEl.tagName === "svg") return iconEl.outerHTML;
    const key = el.dataset.app || (el.dataset.place === "trash" ? "trash" : el.dataset.place === "root" ? "root" : "");
    if (key && window.AdexIcons) {
      const themed = window.AdexIcons.img(key, size);
      if (themed) return themed;
    }
    return el.dataset.app ? appIcon(el.dataset.app, size) : `<svg class="ic"><use href="#icon-files"/></svg>`;
  }

  function openSearchFile(file) {
    if (!file || !file.path) return;
    if (file.dir) {
      openApp("files");
      (async () => {
        if (!window.AdexFiles) return;
        try {
          if (window.AdexFiles.ready) await window.AdexFiles.ready;
          await window.AdexFiles.navigate(file.path);
        } catch (err) {
          /* ignora */
        }
      })();
      return;
    }
    const ext = (String(file.name || "").split(".").pop() || "").toLowerCase();
    if (IMAGE_EXT.has(ext)) {
      openApp("images");
      if (window.AdexImages) window.AdexImages.openPath(file.path);
      return;
    }
    openApp("editor");
    if (window.AdexEditor) window.AdexEditor.openPath(file.path);
  }

  function renderSearchResults(q) {
    if (!startResults) return;
    if (!q) {
      resetSearchState();
      return;
    }

    const appItems = [];
    const seenApps = new Set();
    for (const el of startMenu.querySelectorAll(".start-apps .start-app:not(.hidden)")) {
      const label = el.dataset.label || (el.querySelector(".sa-name") || el).textContent.trim();
      const key = (el.dataset.app || el.dataset.place || label).toLowerCase();
      if (seenApps.has(key)) continue;
      seenApps.add(key);
      appItems.push({
        name: label,
        sub: el.dataset.place ? "Local" : "Aplicativo",
        icon: startAppIcon(el, 22),
        run: () => el.click(),
      });
    }

    const actionItems = [];
    for (const entry of SEARCH_ACTIONS) {
      if (actionItems.length >= 8) break;
      if (entry.app && seenApps.has(entry.app)) continue;
      if (!actionMatches(entry, q)) continue;
      actionItems.push({
        name: entry.name,
        sub: "Configuração",
        icon: `<svg class="ic"><use href="#${entry.icon}"/></svg>`,
        run: entry.run,
      });
    }

    const fileItems = [];
    if (searchFilesQuery === q) {
      for (const file of searchFiles.slice(0, 15)) {
        const ext = (String(file.name || "").split(".").pop() || "").toLowerCase();
        const iconId = file.dir ? "icon-folder" : IMAGE_EXT.has(ext) ? "icon-images" : "icon-file-text";
        fileItems.push({
          name: file.name,
          sub: file.path,
          icon: `<svg class="ic"><use href="#${iconId}"/></svg>`,
          run: () => openSearchFile(file),
        });
      }
    }

    searchItems = [...appItems, ...actionItems, ...fileItems];
    if (searchSelected >= searchItems.length) searchSelected = searchItems.length - 1;

    const groups = [
      { title: "Aplicativos", items: appItems },
      { title: "Configurações e ações", items: actionItems },
      { title: "Arquivos", items: fileItems },
    ];
    let html = "";
    let idx = 0;
    for (const group of groups) {
      if (!group.items.length) continue;
      html += `<div class="sr-group"><div class="sr-group-title">${group.title}</div>`;
      for (const item of group.items) {
        html += `<button class="sr-item${idx === searchSelected ? " selected" : ""}" data-idx="${idx}" role="option">
          <span class="sr-icon">${item.icon || ""}</span>
          <span class="sr-text"><span class="sr-name">${escapeHtml(item.name)}</span>${
            item.sub ? `<span class="sr-sub">${escapeHtml(item.sub)}</span>` : ""
          }</span>
        </button>`;
        idx += 1;
      }
      html += "</div>";
    }
    if (!html) {
      html = `<div class="sr-empty">${searchFilesQuery === q ? "Nenhum resultado." : "Pesquisando…"}</div>`;
    } else if (searchFilesLoading && searchFilesQuery !== q) {
      html += `<div class="sr-hint">Pesquisando arquivos…</div>`;
    }
    startResults.innerHTML = html;
    startResults.classList.remove("hidden");
    const selectedEl = startResults.querySelector(".sr-item.selected");
    if (selectedEl) selectedEl.scrollIntoView({ block: "nearest" });
  }

  function updateSearchSelection() {
    if (!startResults) return;
    const rows = startResults.querySelectorAll(".sr-item");
    rows.forEach((row, i) => row.classList.toggle("selected", i === searchSelected));
    const selectedEl = rows[searchSelected];
    if (selectedEl) selectedEl.scrollIntoView({ block: "nearest" });
  }

  function moveSearchSelection(delta) {
    if (!searchItems.length) return;
    if (searchSelected < 0) searchSelected = delta > 0 ? 0 : searchItems.length - 1;
    else searchSelected = (searchSelected + delta + searchItems.length) % searchItems.length;
    updateSearchSelection();
  }

  function runSearchItem(idx) {
    const item = searchItems[idx];
    if (!item) return;
    toggleStart(false);
    try {
      item.run();
    } catch (err) {
      console.error("[anymousdex] busca:", err);
    }
  }

  if (startResults) {
    startResults.addEventListener("click", (ev) => {
      const row = ev.target.closest(".sr-item");
      if (!row) return;
      runSearchItem(parseInt(row.dataset.idx, 10));
    });
  }

  startBtn.addEventListener("click", () => {
    if (window.AdexFlyouts && window.AdexFlyouts.closeAll) window.AdexFlyouts.closeAll();
    toggleStart();
  });

  document.addEventListener("pointerdown", (ev) => {
    if (startMenu.classList.contains("hidden")) return;
    if (startMenu.contains(ev.target)) return;
    if (startBtn.contains(ev.target) || searchInput === ev.target) return;
    toggleStart(false);
  });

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

  async function openPlace(id) {
    openApp("files");
    const path = await resolvePlacePath(id);
    if (!path || !window.AdexFiles) return;
    try {
      if (window.AdexFiles.ready) await window.AdexFiles.ready;
      await window.AdexFiles.navigate(path);
    } catch (err) {
      /* ignora */
    }
  }

  for (const btn of document.querySelectorAll(".start-app")) {
    btn.addEventListener("click", () => {
      toggleStart(false);
      if (btn.dataset.place) openPlace(btn.dataset.place);
      else openApp(btn.dataset.app);
    });
    btn.addEventListener("contextmenu", (ev) => {
      const app = btn.dataset.app;
      if (!app || !APPS[app]) return;
      if (btn.closest(".tiles-grid")) return; // tiles têm menu próprio (showTileMenu)
      ev.preventDefault();
      ev.stopPropagation();
      const items = [
        {
          label: "Abrir",
          icon: APPS[app].icon,
          run: () => {
            toggleStart(false);
            openApp(app);
          },
        },
        { sep: true },
      ];
      if (isPinned(app)) {
        items.push({ label: "Desafixar da barra de tarefas", icon: "icon-ui-close", run: () => unpinApp(app) });
      } else {
        items.push({ label: "Fixar na barra de tarefas", icon: "icon-ui-plus", run: () => pinApp(app) });
      }
      showTaskCtx(ev.clientX, ev.clientY, items);
    });
  }

  for (const btn of startMenu.querySelectorAll(".rail-btn[data-rail]")) {
    btn.addEventListener("click", async () => {
      const rail = btn.dataset.rail;
      if (rail === "power") {
        if (window.AdexFlyouts) window.AdexFlyouts.togglePowerMenu(btn);
        return;
      }
      if (rail === "settings") {
        toggleStart(false);
        openApp("settings");
        return;
      }
      if (rail === "documents" || rail === "pictures") {
        toggleStart(false);
        openPlace(rail);
      }
    });
  }

  // ------------------------------------------------------------------ //
  // Janelas de apps externos na barra de tarefas (EWMH/X11)
  // ------------------------------------------------------------------ //

  const extButtons = new Map();

  async function refreshExtWindows() {
    if (document.hidden) return;
    if (!window.anymousdex.system || !window.anymousdex.system.extWindows) return;
    let list = [];
    try {
      list = await window.anymousdex.system.extWindows();
    } catch (err) {
      list = [];
    }
    if (!Array.isArray(list)) list = [];
    const ids = new Set(list.map((w) => w.id));
    for (const [id, btn] of extButtons) {
      if (!ids.has(id)) {
        btn.remove();
        extButtons.delete(id);
      }
    }
    for (const win of list) {
      if (extButtons.has(win.id)) continue;
      const btn = document.createElement("button");
      btn.className = "task-btn ext-task";
      btn.title = win.title;
      btn.innerHTML = `${appIcon("monitor", 22, "tb-img")}<span>${escapeHtml(win.title)}</span>`;
      btn.addEventListener("click", () => {
        window.anymousdex.system.extWindowAction({ id: win.id, action: "activate" });
      });
      btn.addEventListener("contextmenu", (ev) => {
        ev.preventDefault();
        showTaskCtx(ev.clientX, ev.clientY, [
          { label: "Ativar", icon: "icon-monitor", run: () => window.anymousdex.system.extWindowAction({ id: win.id, action: "activate" }) },
          { label: "Minimizar", icon: "icon-monitor", run: () => window.anymousdex.system.extWindowAction({ id: win.id, action: "minimize" }) },
          { label: "Fechar", icon: "icon-power", run: () => window.anymousdex.system.extWindowAction({ id: win.id, action: "close" }) },
        ]);
      });
      taskbarApps.appendChild(btn);
      extButtons.set(win.id, btn);
    }
  }

  setInterval(refreshExtWindows, 5000);
  refreshExtWindows();

  // ------------------------------------------------------------------ //
  // Personalização dos tiles do menu iniciar
  // ------------------------------------------------------------------ //

  const tilesGrid = startMenu.querySelector(".tiles-grid");
  const TILE_ORDER_KEY = "anymousdex-tile-order";
  const TILE_HIDDEN_KEY = "anymousdex-tiles-hidden";
  const readList = (key) => {
    try {
      const value = JSON.parse(localStorage.getItem(key) || "[]");
      return Array.isArray(value) ? value : [];
    } catch (err) {
      return [];
    }
  };
  const tileKey = (tile) => tile.dataset.extraKey || tile.dataset.app || tile.dataset.place || "";
  const saveTileOrder = () =>
    localStorage.setItem(TILE_ORDER_KEY, JSON.stringify([...tilesGrid.querySelectorAll(".tile")].map(tileKey)));
  const saveHiddenTiles = (list) => localStorage.setItem(TILE_HIDDEN_KEY, JSON.stringify(list));

  const TILE_FREE_KEY = "anymousdex-tile-free";
  const readFree = () => {
    try {
      const value = JSON.parse(localStorage.getItem(TILE_FREE_KEY) || "{}");
      return value && typeof value === "object" ? value : {};
    } catch (err) {
      return {};
    }
  };
  const saveFree = (value) => localStorage.setItem(TILE_FREE_KEY, JSON.stringify(value));

  const EXTRA_TILES_KEY = "anymousdex-extra-tiles";

  const readExtras = () => {
    try {
      const value = JSON.parse(localStorage.getItem(EXTRA_TILES_KEY) || "[]");
      return Array.isArray(value) ? value : [];
    } catch (err) {
      return [];
    }
  };
  const saveExtras = (list) => localStorage.setItem(EXTRA_TILES_KEY, JSON.stringify(list));

  function startTileKey(btn) {
    if (btn.dataset.app) return btn.dataset.app;
    if (btn.dataset.place) return btn.dataset.place;
    if (btn.dataset.extFile) return `ext:${btn.dataset.extFile}`;
    return `name:${(btn.dataset.label || btn.textContent || "").trim()}`;
  }

  function createTileFromDef(def, persist) {
    if (!def || !def.key) return null;
    if ([...tilesGrid.querySelectorAll(".tile")].some((t) => tileKey(t) === def.key)) return null;
    const tile = document.createElement("button");
    tile.className = `tile ${def.color || "tile-blue"} start-app`;
    tile.dataset.label = def.label || def.key;
    tile.dataset.extraKey = def.key;
    if (def.app) tile.dataset.app = def.app;
    if (def.place) tile.dataset.place = def.place;
    if (def.extFile) tile.dataset.extFile = def.extFile;
    tile.innerHTML = `${def.icon || ""}<span class="tile-label"></span>`;
    tile.querySelector(".tile-label").textContent = def.label || def.key;
    tile.addEventListener("click", () => {
      toggleStart(false);
      if (tile.dataset.extFile) window.anymousdex.system.launchApp(tile.dataset.extFile);
      else if (tile.dataset.place) openPlace(tile.dataset.place);
      else openApp(tile.dataset.app);
    });
    tilesGrid.appendChild(tile);
    setupTile(tile);
    if (persist) {
      const list = readExtras().filter((d) => d.key !== def.key);
      list.push(def);
      saveExtras(list);
      saveTileOrder();
    }
    return tile;
  }

  function addTileFromStart(btn) {
    const key = startTileKey(btn);
    const label = btn.dataset.label || (btn.querySelector(".sa-name") ? btn.querySelector(".sa-name").textContent : btn.textContent).trim();
    const iconEl = btn.querySelector(".sa-icon");
    const colors = ["tile-blue", "tile-navy", "tile-dark", "tile-indigo", "tile-teal", "tile-gray", "tile-magenta", "tile-orange", "tile-purple", "tile-rose", "tile-cyan", "tile-lime"];
    createTileFromDef(
      {
        key,
        label,
        app: btn.dataset.app || "",
        place: btn.dataset.place || "",
        extFile: btn.dataset.extFile || "",
        icon: iconEl ? iconEl.innerHTML : "",
        color: colors[tilesGrid.querySelectorAll(".tile").length % colors.length],
      },
      true
    );
  }

  function setupTile(tile) {
    tile.draggable = false;
    let drag = null;
    tile.addEventListener("pointerdown", (ev) => {
      if (ev.button !== 0) return;
      drag = { x0: ev.clientX, y0: ev.clientY, moved: false, ox: 0, oy: 0 };
      try {
        tile.setPointerCapture(ev.pointerId);
      } catch (err) {
        /* ignora */
      }
    });
    tile.addEventListener("pointermove", (ev) => {
      if (!drag) return;
      const dx = ev.clientX - drag.x0;
      const dy = ev.clientY - drag.y0;
      if (!drag.moved && Math.hypot(dx, dy) < 6) return;
      if (!drag.moved) {
        drag.moved = true;
        const gridRect = tilesGrid.getBoundingClientRect();
        const rect = tile.getBoundingClientRect();
        drag.ox = rect.left - gridRect.left;
        drag.oy = rect.top - gridRect.top;
        tile.classList.add("free", "dragging");
        tile.style.left = `${drag.ox}px`;
        tile.style.top = `${drag.oy}px`;
      }
      const gridRect = tilesGrid.getBoundingClientRect();
      const x = Math.max(0, Math.min(gridRect.width - tile.offsetWidth, drag.ox + dx));
      const y = Math.max(0, Math.min(gridRect.height - tile.offsetHeight, drag.oy + dy));
      tile.style.left = `${x}px`;
      tile.style.top = `${y}px`;
      ev.preventDefault();
    });
    const end = () => {
      if (drag && drag.moved) {
        const free = readFree();
        free[tileKey(tile)] = { x: parseInt(tile.style.left, 10) || 0, y: parseInt(tile.style.top, 10) || 0 };
        saveFree(free);
        tile.dataset.suppress = "1";
        setTimeout(() => delete tile.dataset.suppress, 250);
      }
      tile.classList.remove("dragging");
      drag = null;
    };
    tile.addEventListener("pointerup", end);
    tile.addEventListener("pointercancel", end);
    tile.addEventListener(
      "click",
      (ev) => {
        if (tile.dataset.suppress) {
          ev.preventDefault();
          ev.stopImmediatePropagation();
        }
      },
      true
    );
    tile.addEventListener("contextmenu", (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      showTileMenu(tile, ev.clientX, ev.clientY);
    });
  }

  function showTileMenu(tile, x, y) {
    const key = tileKey(tile);
    const items = [
      { label: "Abrir", icon: "icon-files", run: () => tile.click() },
      {
        label: "Mover para o início",
        icon: "icon-tasks",
        run: () => {
          const free = readFree();
          delete free[key];
          saveFree(free);
          tile.classList.remove("free");
          tile.style.left = "";
          tile.style.top = "";
          tilesGrid.insertBefore(tile, tilesGrid.firstChild);
          saveTileOrder();
        },
      },
      {
        label: "Restaurar posição",
        icon: "icon-ui-refresh",
        run: () => {
          const free = readFree();
          delete free[key];
          saveFree(free);
          tile.classList.remove("free");
          tile.style.left = "";
          tile.style.top = "";
        },
      },
      ...(tile.dataset.app && APPS[tile.dataset.app]
        ? [
            isPinned(tile.dataset.app)
              ? {
                  label: "Desafixar da barra de tarefas",
                  icon: "icon-ui-close",
                  run: () => unpinApp(tile.dataset.app),
                }
              : {
                  label: "Fixar na barra de tarefas",
                  icon: "icon-ui-plus",
                  run: () => pinApp(tile.dataset.app),
                },
          ]
        : []),
      {
        label: "Remover do mosaico",
        icon: "icon-monitor",
        run: () => {
          const hidden = readList(TILE_HIDDEN_KEY);
          if (!hidden.includes(key)) hidden.push(key);
          saveHiddenTiles(hidden);
          tile.classList.add("hidden");
        },
      },
      {
        label: "Adicionar app ao mosaico",
        icon: "icon-ui-plus",
        run: () => showAddTileMenu(x, y),
      },
    ];
    if (tile.dataset.extraKey) {
      items.push({
        label: "Excluir tile",
        icon: "icon-trash",
        run: () => {
          const key = tile.dataset.extraKey;
          saveExtras(readExtras().filter((d) => d.key !== key));
          tile.remove();
          saveTileOrder();
        },
      });
    }
    if (readList(TILE_HIDDEN_KEY).length) {
      items.push({
        label: "Restaurar tiles ocultos",
        icon: "icon-ui-refresh",
        run: () => {
          saveHiddenTiles([]);
          for (const t of tilesGrid.querySelectorAll(".tile")) t.classList.remove("hidden");
        },
      });
    }
    showTaskCtx(x, y, items);
  }

  function addTile(app) {
    if (!APPS[app] || tilesGrid.querySelector(`.tile[data-app="${app}"]`)) return;
    const conf = APPS[app];
    const btn = document.createElement("button");
    btn.className = "tile tile-blue start-app";
    btn.dataset.app = app;
    btn.dataset.label = conf.title;
    const icon = window.AdexIcons ? AdexIcons.img(app, 34) : "";
    btn.innerHTML = `${icon || `<svg class="ic"><use href="#${conf.icon}"/></svg>`}<span class="tile-label">${escapeHtml(conf.title)}</span>`;
    btn.addEventListener("click", () => {
      toggleStart(false);
      openApp(app);
    });
    tilesGrid.appendChild(btn);
    setupTile(btn);
    saveTileOrder();
  }

  function applyTilePrefs() {
    for (const def of readExtras()) createTileFromDef(def, false);
    const order = readList(TILE_ORDER_KEY);
    if (order.length) {
      const tiles = [...tilesGrid.querySelectorAll(".tile")];
      tiles.sort((a, b) => {
        const ia = order.indexOf(tileKey(a));
        const ib = order.indexOf(tileKey(b));
        return (ia === -1 ? order.length : ia) - (ib === -1 ? order.length : ib);
      });
      for (const tile of tiles) tilesGrid.appendChild(tile);
    }
    const hidden = readList(TILE_HIDDEN_KEY);
    const free = readFree();
    for (const tile of tilesGrid.querySelectorAll(".tile")) {
      tile.classList.toggle("hidden", hidden.includes(tileKey(tile)));
      const pos = free[tileKey(tile)];
      if (pos) {
        tile.classList.add("free");
        tile.style.left = `${pos.x}px`;
        tile.style.top = `${pos.y}px`;
      }
      setupTile(tile);
    }
  }

  function showAddTileMenu(x, y) {
    const tiled = new Set([...tilesGrid.querySelectorAll(".tile")].map(tileKey));
    const options = [];
    const seen = new Set();
    for (const btn of document.querySelectorAll(".start-apps .start-app")) {
      const key = startTileKey(btn);
      if (tiled.has(key) || seen.has(key)) continue;
      seen.add(key);
      const label = btn.dataset.label || btn.textContent.trim();
      options.push({ label: `Adicionar ${label}`, icon: "icon-ui-plus", run: () => addTileFromStart(btn) });
    }
    if (!options.length) options.push({ label: "Todos os apps já estão no mosaico", run: () => {} });
    showTaskCtx(x, y, options.slice(0, 24));
  }

  tilesGrid.addEventListener("contextmenu", (ev) => {
    if (ev.target.closest(".tile")) return;
    ev.preventDefault();
    showAddTileMenu(ev.clientX, ev.clientY);
  });

  applyTilePrefs();

  // ------------------------------------------------------------------ //
  // Aplicativos instalados no sistema (integração com o Linux)
  // ------------------------------------------------------------------ //

  // Tamanho do menu iniciar (arrastar o canto superior direito).
  const START_SIZE_KEY = "anymousdex-start-size";
  (function initStartSize() {
    try {
      const size = JSON.parse(localStorage.getItem(START_SIZE_KEY) || "null");
      if (size && size.w && size.h) {
        startMenu.style.width = `${size.w}px`;
        startMenu.style.height = `${size.h}px`;
      }
    } catch (err) {
      /* tamanho padrão */
    }
    const handle = $("start-resize");
    if (!handle) return;
    handle.addEventListener("pointerdown", (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      const rect = startMenu.getBoundingClientRect();
      const startX = ev.clientX;
      const startY = ev.clientY;
      const w0 = rect.width;
      const h0 = rect.height;
      const move = (e) => {
        const w = Math.max(420, Math.min(window.innerWidth - 20, w0 + (e.clientX - startX)));
        const h = Math.max(320, Math.min(window.innerHeight - 60, h0 - (e.clientY - startY)));
        startMenu.style.width = `${Math.round(w)}px`;
        startMenu.style.height = `${Math.round(h)}px`;
      };
      const up = () => {
        document.removeEventListener("pointermove", move);
        localStorage.setItem(
          START_SIZE_KEY,
          JSON.stringify({ w: parseInt(startMenu.style.width, 10), h: parseInt(startMenu.style.height, 10) })
        );
      };
      document.addEventListener("pointermove", move);
      document.addEventListener("pointerup", up, { once: true });
    });
  })();

  const startAppsBox = startMenu.querySelector(".start-apps");
  const escapeHtml = (value) =>
    String(value).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  async function loadSystemApps() {
    if (!startAppsBox || !window.anymousdex.system) return;
    let apps = [];
    try {
      apps = await window.anymousdex.system.apps();
    } catch (err) {
      apps = [];
    }
    if (!Array.isArray(apps) || !apps.length) return;

    const sep = document.createElement("div");
    sep.className = "start-sep";
    startAppsBox.appendChild(sep);

    const title = document.createElement("div");
    title.className = "start-list-title start-list-sub";
    title.textContent = "Aplicativos do sistema";
    startAppsBox.appendChild(title);

    for (const app of apps) {
      const btn = document.createElement("button");
      btn.className = "start-app ext-app";
      btn.dataset.label = app.name;
      btn.dataset.extFile = app.file;
      btn.title = app.name;
      const iconHtml = app.iconUrl
        ? `<img class="ic" src="${app.iconUrl}" width="20" height="20" alt="" draggable="false">`
        : `<svg class="ic"><use href="#icon-terminal"/></svg>`;
      btn.innerHTML = `<span class="sa-icon">${iconHtml}</span><span class="sa-name">${escapeHtml(app.name)}</span>`;
      btn.addEventListener("click", () => {
        toggleStart(false);
        window.anymousdex.system.launchApp(app.file).then((res) => {
          if (res && res.error && window.AdexFlyouts) {
            window.AdexFlyouts.notify({
              title: "Aplicativos",
              body: `Não foi possível abrir ${app.name}: ${res.error}`,
              icon: "icon-terminal",
            });
          }
        });
      });
      startAppsBox.appendChild(btn);
    }
  }

  loadSystemApps();

  const startUser = $("start-user");
  if (startUser) {
    startUser.addEventListener("click", () => {
      if (window.AdexFlyouts && window.AdexFlyouts.toggleUserMenu) {
        window.AdexFlyouts.toggleUserMenu(startUser);
        return;
      }
      toggleStart(false);
      openApp("settings");
    });
  }

  const taskViewBtn = $("task-view");
  if (taskViewBtn) taskViewBtn.addEventListener("click", () => toggleTaskView());

  searchInput.addEventListener("input", () => {
    const raw = searchInput.value;
    filterStart(raw);
    const q = raw.trim().toLowerCase();
    if (!q) return;
    toggleStart(true);
    if (searchTimer) {
      clearTimeout(searchTimer);
      searchTimer = null;
    }
    const seq = ++searchSeq;
    searchFiles = [];
    searchFilesQuery = "";
    searchFilesLoading = true;
    searchSelected = -1;
    renderSearchResults(q);
    searchTimer = setTimeout(() => {
      searchTimer = null;
      const finish = (items) => {
        if (seq !== searchSeq) return;
        searchFiles = items;
        searchFilesQuery = q;
        searchFilesLoading = false;
        renderSearchResults(q);
      };
      if (!window.anymousdex.files || !window.anymousdex.files.search) {
        finish([]);
        return;
      }
      window.anymousdex.files
        .search(q)
        .then((res) => finish(res && Array.isArray(res.items) ? res.items : []))
        .catch(() => finish([]));
    }, SEARCH_DEBOUNCE);
  });

  searchInput.addEventListener("keydown", (ev) => {
    if (ev.key === "ArrowDown") {
      if (!searchItems.length) return;
      ev.preventDefault();
      moveSearchSelection(1);
    } else if (ev.key === "ArrowUp") {
      if (!searchItems.length) return;
      ev.preventDefault();
      moveSearchSelection(-1);
    } else if (ev.key === "Enter") {
      if (searchSelected >= 0 && searchItems[searchSelected]) {
        ev.preventDefault();
        runSearchItem(searchSelected);
        return;
      }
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

  function openDeskIcon(icon) {
    if (icon.dataset.place) openPlace(icon.dataset.place);
    else openApp(icon.dataset.app);
  }

  const iconsWrap = $("desktop-icons");
  const DESK_POS_KEY = "anymousdex-desktop-icon-positions";
  const DESK_HIDE_KEY = "anymousdex-desktop-icons-hidden";
  const DESK_SIZE_KEY = "anymousdex-desktop-icon-size";

  function readJSON(key, fallback) {
    try {
      const value = JSON.parse(localStorage.getItem(key) || "null");
      return value && typeof value === "object" ? value : fallback;
    } catch (err) {
      return fallback;
    }
  }

  let deskPositions = readJSON(DESK_POS_KEY, {});
  let deskIconsHidden = localStorage.getItem(DESK_HIDE_KEY) === "1";
  let deskIconSize = localStorage.getItem(DESK_SIZE_KEY) || "medium";

  const deskIconKey = (icon) => icon.dataset.app || icon.dataset.place || icon.textContent.trim();

  function applyDeskIconPrefs() {
    iconsWrap.classList.toggle("hidden", deskIconsHidden);
    iconsWrap.classList.remove("icons-small", "icons-medium", "icons-large");
    iconsWrap.classList.add(`icons-${deskIconSize}`);
  }

  function layoutDeskIcons() {
    const icons = [...iconsWrap.querySelectorAll(".desk-icon")];
    const naturals = new Map();
    for (const icon of icons) naturals.set(icon, { x: icon.offsetLeft, y: icon.offsetTop });
    for (const icon of icons) {
      const key = deskIconKey(icon);
      if (!deskPositions[key]) deskPositions[key] = naturals.get(icon);
      const pos = deskPositions[key];
      icon.classList.add("positioned");
      icon.style.left = `${pos.x}px`;
      icon.style.top = `${pos.y}px`;
    }
    localStorage.setItem(DESK_POS_KEY, JSON.stringify(deskPositions));
  }

  function resetDeskIcons() {
    deskPositions = {};
    localStorage.removeItem(DESK_POS_KEY);
    for (const icon of iconsWrap.querySelectorAll(".desk-icon")) {
      icon.classList.remove("positioned");
      icon.style.left = "";
      icon.style.top = "";
    }
    void iconsWrap.offsetWidth;
    layoutDeskIcons();
  }

  function setDeskIconSize(size) {
    deskIconSize = size;
    localStorage.setItem(DESK_SIZE_KEY, size);
    applyDeskIconPrefs();
    resetDeskIcons();
  }

  function toggleDeskIcons() {
    deskIconsHidden = !deskIconsHidden;
    localStorage.setItem(DESK_HIDE_KEY, deskIconsHidden ? "1" : "0");
    applyDeskIconPrefs();
  }

  function saveDeskPositions() {
    localStorage.setItem(DESK_POS_KEY, JSON.stringify(deskPositions));
  }

  function sortDeskIcons(mode) {
    const icons = [...iconsWrap.querySelectorAll(".desk-icon")];
    const label = (icon) => icon.textContent.trim().toLowerCase();
    icons.sort((a, b) => {
      if (mode === "type") {
        const ta = a.dataset.place ? 0 : 1;
        const tb = b.dataset.place ? 0 : 1;
        if (ta !== tb) return ta - tb;
      }
      return label(a).localeCompare(label(b), "pt-BR", { numeric: true, sensitivity: "base" });
    });
    const colHeight = iconsWrap.clientHeight;
    let x = 0;
    let y = 0;
    for (const icon of icons) {
      icon.classList.add("positioned");
      icon.style.left = `${x}px`;
      icon.style.top = `${y}px`;
      deskPositions[deskIconKey(icon)] = { x, y };
      y += icon.offsetHeight + 6;
      if (y + icon.offsetHeight > colHeight) {
        x += 96;
        y = 0;
      }
    }
    saveDeskPositions();
  }

  function showOsd(title, percent, icon) {
    let osd = $("media-osd");
    if (!osd) {
      osd = document.createElement("div");
      osd.id = "media-osd";
      document.body.appendChild(osd);
    }
    const pct = Math.max(0, Math.min(100, Math.round(percent)));
    osd.innerHTML = `<svg class="ic"><use href="#${icon}"/></svg>
      <div class="osd-body"><b>${title}</b><div class="osd-bar"><i style="width:${pct}%"></i></div></div>
      <span>${pct}%</span>`;
    osd.classList.add("show");
    clearTimeout(showOsd.timer);
    showOsd.timer = setTimeout(() => osd.classList.remove("show"), 1800);
  }

  const MEDIA_KEYS = {
    F6: "vol-down",
    F7: "vol-up",
    F8: "mute",
    F9: "bright-down",
    F10: "bright-up",
    XF86AudioLowerVolume: "vol-down",
    XF86AudioRaiseVolume: "vol-up",
    XF86AudioMute: "mute",
    XF86MonBrightnessDown: "bright-down",
    XF86MonBrightnessUp: "bright-up",
    // Nomes DomKey do Chromium (sessão Wayland/labwc entrega estes, não XF86…)
    AudioVolumeDown: "vol-down",
    AudioVolumeUp: "vol-up",
    AudioMute: "mute",
    BrightnessDown: "bright-down",
    BrightnessUp: "bright-up",
  };

  async function handleMediaKey(action) {
    if (!window.anymousdex.hardware) return;
    if (action === "vol-down" || action === "vol-up" || action === "mute") {
      const res = await window.anymousdex.hardware.volume({ action: action === "mute" ? "mute" : action === "vol-up" ? "up" : "down" });
      if (res) showOsd("Volume", res.percent != null ? res.percent : 0, res.muted ? "icon-volume-mute" : "icon-volume");
    } else if (action === "bright-down" || action === "bright-up") {
      const res = await window.anymousdex.hardware.brightness(action === "bright-up" ? "up" : "down");
      if (res && !res.error) showOsd("Brilho", res.percent != null ? res.percent : 0, "icon-monitor");
      else if (res && res.error && window.AdexFlyouts) {
        window.AdexFlyouts.notify({ title: "Brilho", body: res.error, icon: "icon-monitor" });
      }
    }
  }

  async function takeScreenshot() {
    try {
      const res = await window.anymousdex.system.screenshot();
      if (res && res.ok && window.AdexFlyouts) {
        window.AdexFlyouts.notify({ title: "Captura de tela", body: `Salva em ${res.path}`, icon: "icon-images" });
      }
    } catch (err) {
      /* ignora */
    }
  }

  applyDeskIconPrefs();
  layoutDeskIcons();

  const DESK_HIDDEN_ITEMS_KEY = "anymousdex-desktop-hidden-items";
  const readHiddenItems = () => {
    try {
      const value = JSON.parse(localStorage.getItem(DESK_HIDDEN_ITEMS_KEY) || "[]");
      return Array.isArray(value) ? value : [];
    } catch (err) {
      return [];
    }
  };
  const saveHiddenItems = (list) => localStorage.setItem(DESK_HIDDEN_ITEMS_KEY, JSON.stringify(list));

  for (const key of readHiddenItems()) {
    const icon = [...iconsWrap.querySelectorAll(".desk-icon")].find((i) => deskIconKey(i) === key);
    if (icon) icon.classList.add("hidden");
  }

  let deskDrag = null;

  for (const icon of document.querySelectorAll(".desk-icon")) {
    icon.addEventListener("pointerdown", (ev) => {
      if (ev.button !== 0) return;
      deskDrag = {
        icon,
        id: ev.pointerId,
        sx: ev.clientX,
        sy: ev.clientY,
        ox: parseFloat(icon.style.left) || 0,
        oy: parseFloat(icon.style.top) || 0,
        moved: false,
      };
      try {
        icon.setPointerCapture(ev.pointerId);
      } catch (err) {
        /* ignora */
      }
    });

    icon.addEventListener("pointermove", (ev) => {
      if (!deskDrag || deskDrag.icon !== icon || ev.pointerId !== deskDrag.id) return;
      const dx = ev.clientX - deskDrag.sx;
      const dy = ev.clientY - deskDrag.sy;
      if (!deskDrag.moved && Math.hypot(dx, dy) < 4) return;
      if (!deskDrag.moved) {
        deskDrag.moved = true;
        icon.classList.add("dragging");
      }
      ev.preventDefault();
      const maxX = iconsWrap.clientWidth - icon.offsetWidth;
      const maxY = iconsWrap.clientHeight - icon.offsetHeight;
      icon.style.left = `${Math.max(0, Math.min(maxX, deskDrag.ox + dx))}px`;
      icon.style.top = `${Math.max(0, Math.min(maxY, deskDrag.oy + dy))}px`;
    });

    const endDrag = () => {
      if (!deskDrag || deskDrag.icon !== icon) return;
      if (deskDrag.moved) {
        const snap = 8;
        const x = Math.max(0, Math.round((parseFloat(icon.style.left) || 0) / snap) * snap);
        const y = Math.max(0, Math.round((parseFloat(icon.style.top) || 0) / snap) * snap);
        icon.style.left = `${x}px`;
        icon.style.top = `${y}px`;
        deskPositions[deskIconKey(icon)] = { x, y };
        saveDeskPositions();
        icon.dataset.suppressClick = "1";
        setTimeout(() => delete icon.dataset.suppressClick, 250);
      }
      icon.classList.remove("dragging");
      deskDrag = null;
    };

    icon.addEventListener("pointerup", endDrag);
    icon.addEventListener("pointercancel", endDrag);

    icon.addEventListener("click", (ev) => {
      if (icon.dataset.suppressClick) {
        ev.preventDefault();
        ev.stopPropagation();
        return;
      }
      document.querySelectorAll(".desk-icon.selected").forEach((i) => i.classList.remove("selected"));
      icon.classList.add("selected");
    });
    icon.addEventListener("contextmenu", (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      const app = icon.dataset.app;
      const place = icon.dataset.place;
      const label = icon.querySelector("span") ? icon.querySelector("span").textContent : icon.textContent.trim();
      showTaskCtx(ev.clientX, ev.clientY, [
        { label: "Abrir", icon: app && APPS[app] ? APPS[app].icon : "icon-files", run: () => openDeskIcon(icon) },
        ...(app && APPS[app]
          ? [{ label: "Fixar na barra de tarefas", icon: APPS[app].icon, run: () => pinApp(app) }]
          : []),
        ...(app
          ? [{ label: "Fixar no menu Iniciar", icon: "icon-taskbar", run: () => addTile(app) }]
          : []),
        { sep: true },
        {
          label: "Propriedades",
          icon: "icon-shield",
          run: () => {
            if (window.AdexFlyouts) {
              window.AdexFlyouts.notify({
                title: "Propriedades",
                body: `${label} · ${app ? "Aplicativo" : "Local do sistema"} · ${app || place || ""}`,
                icon: app && APPS[app] ? APPS[app].icon : "icon-files",
              });
            }
          },
        },
        {
          label: "Ocultar do desktop",
          icon: "icon-monitor",
          run: () => {
            const hidden = readHiddenItems();
            if (!hidden.includes(deskIconKey(icon))) hidden.push(deskIconKey(icon));
            saveHiddenItems(hidden);
            icon.classList.add("hidden");
          },
        },
      ]);
    });

    icon.addEventListener("dblclick", (ev) => {
      if (icon.dataset.suppressClick) {
        ev.preventDefault();
        return;
      }
      openDeskIcon(icon);
    });
    icon.addEventListener("keydown", (ev) => {
      if (ev.key === "Enter") openDeskIcon(icon);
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
          ${appIcon(w.app, 28)}
          <span>${APPS[w.app].title}</span>
        </div>`
      )
      .join("");
  }

  function openSwitcher() {
    switcherList = [...wins.values()].filter((w) => !w.el.hidden && w.desktop === activeDesktop);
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

  let metaDown = false;
  let metaUsed = false;
  let deskShown = null;

  function toggleShowDesktop() {
    if (deskShown) {
      for (const app of deskShown) {
        const w = wins.get(app);
        if (w) {
          w.el.hidden = false;
          w.minimized = false;
          w.el.classList.remove("minimized");
        }
      }
      const first = [...deskShown][0];
      if (first && wins.get(first)) focusWin(wins.get(first));
      deskShown = null;
    } else {
      deskShown = new Set();
      for (const w of wins.values()) {
        if (!w.el.hidden && !w.minimized && w.desktop === activeDesktop) {
          deskShown.add(w.app);
          minimizeApp(w.app);
        }
      }
    }
  }

  function handleMetaCombo(ev) {
    const key = ev.key.toLowerCase();
    if (key === "d") {
      toggleShowDesktop();
      return true;
    }
    if (key === "e") {
      openApp("files");
      return true;
    }
    if (key === "i") {
      openApp("settings");
      return true;
    }
    if (key === "tab") {
      toggleTaskView(true);
      return true;
    }
    if (key === "v" && !ev.ctrlKey && !ev.altKey) {
      if (window.AdexFlyouts && window.AdexFlyouts.toggleClipboard) window.AdexFlyouts.toggleClipboard();
      return true;
    }
    if (key === "s" && ev.shiftKey) {
      takeScreenshot();
      return true;
    }
    if (key.startsWith("arrow")) {
      if (ev.ctrlKey) {
        if (key === "arrowleft" || key === "arrowright") {
          switchDesktopRelative(key === "arrowleft" ? -1 : 1);
          return true;
        }
        return false;
      }
      const w = activeApp ? wins.get(activeApp) : null;
      if (!w) return false;
      if (key === "arrowleft") applySnap(w, "left");
      else if (key === "arrowright") applySnap(w, "right");
      else if (key === "arrowup") applySnap(w, "max");
      else if (w.maximized) toggleMaximize(w);
      else minimizeApp(w.app);
      return true;
    }
    return false;
  }

  // Captura antes do terminal (xterm) para atalhos globais funcionarem mesmo com o foco nele.
  document.addEventListener(
    "keydown",
    (ev) => {
      if (window.AdexFlyouts && window.AdexFlyouts.isLocked && window.AdexFlyouts.isLocked()) return;
      if (ev.altKey && ev.key === "F12") {
        // Recarrega a interface no lugar, sem sair da sessão (atualiza após instalar nova versão).
        ev.preventDefault();
        ev.stopPropagation();
        location.reload();
      } else if (ev.key === "Tab" && ev.altKey) {
        ev.preventDefault();
        ev.stopPropagation();
        if (!switcher) {
          openSwitcher();
        } else {
          switcherIndex = (switcherIndex + (ev.shiftKey ? -1 : 1) + switcherList.length) % switcherList.length;
          renderSwitcher();
        }
      } else if (ev.key === "F4" && ev.altKey) {
        ev.preventDefault();
        ev.stopPropagation();
        if (activeApp) closeApp(activeApp);
      } else if (ev.key === "PrintScreen") {
        ev.preventDefault();
        takeScreenshot();
      } else if (MEDIA_KEYS[ev.key] && !ev.ctrlKey && !ev.altKey && !ev.shiftKey && !ev.metaKey) {
        ev.preventDefault();
        ev.stopPropagation();
        handleMediaKey(MEDIA_KEYS[ev.key]);
      } else if (ev.key === "F1") {
        ev.preventDefault();
        openApp("settings");
      } else if (ev.key === "Escape" && ev.ctrlKey && ev.shiftKey) {
        ev.preventDefault();
        openApp("monitor");
      } else if (ev.key === "Meta" && !ev.repeat) {
        if (ev.altKey) return;
        metaDown = true;
        metaUsed = false;
      } else if (metaDown && handleMetaCombo(ev)) {
        metaUsed = true;
        ev.preventDefault();
        ev.stopPropagation();
      } else if (metaDown && ev.key.toLowerCase() === "l") {
        // deixa o atalho global de bloqueio (app.js) cuidar
        metaUsed = true;
      } else if (ev.key === "Escape" && switcher) {
        ev.preventDefault();
        ev.stopPropagation();
        closeSwitcher(false);
      } else if (ev.key === "Escape" && $("task-view-overlay")) {
        ev.preventDefault();
        ev.stopPropagation();
        toggleTaskView(false);
      }
    },
    true
  );

  document.addEventListener("keyup", (ev) => {
    if (ev.key === "Meta") {
      const used = metaUsed;
      metaDown = false;
      metaUsed = false;
      if (!used && !ev.altKey && !ev.ctrlKey && !ev.shiftKey) toggleStart();
    }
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
    { label: "Abrir Lixeira", icon: "icon-trash", run: () => openPlace("trash") },
    { label: "Novo terminal", icon: "icon-terminal", run: () => { openApp("terminal"); window.AdexTerm.newTab(); } },
    { label: "Abrir navegador", icon: "icon-browser", run: () => openApp("browser") },
    { label: "Abrir editor", icon: "icon-editor", run: () => openApp("editor") },
    { sep: true },
    { label: "Monitor do Sistema", icon: "icon-monitor", run: () => openApp("monitor") },
    { label: "Exibir tarefas", icon: "icon-tasks", run: () => toggleTaskView(true) },
    { sep: true },
    {
      label: () => (deskIconsHidden ? "Mostrar ícones da área de trabalho" : "Ocultar ícones da área de trabalho"),
      icon: "icon-monitor",
      check: () => !deskIconsHidden,
      run: toggleDeskIcons,
    },
    { label: "Ícones grandes", icon: "icon-images", check: () => deskIconSize === "large", run: () => setDeskIconSize("large") },
    { label: "Ícones médios", icon: "icon-images", check: () => deskIconSize === "medium", run: () => setDeskIconSize("medium") },
    { label: "Ícones pequenos", icon: "icon-images", check: () => deskIconSize === "small", run: () => setDeskIconSize("small") },
    { label: "Organizar ícones", icon: "icon-ui-refresh", run: resetDeskIcons },
    {
      label: "Restaurar ícones ocultos",
      icon: "icon-ui-refresh",
      when: () => readHiddenItems().length > 0,
      run: () => {
        saveHiddenItems([]);
        for (const icon of iconsWrap.querySelectorAll(".desk-icon.hidden")) icon.classList.remove("hidden");
      },
    },
    { label: "Classificar por nome", icon: "icon-files", run: () => sortDeskIcons("name") },
    { label: "Classificar por tipo", icon: "icon-files", run: () => sortDeskIcons("type") },
    { sep: true },
    { label: "Configurações", icon: "icon-settings", run: () => openApp("settings") },
    { label: "Bloquear tela", icon: "icon-lock", run: () => window.AdexFlyouts && window.AdexFlyouts.lock() },
    { label: "Recarregar interface (Alt+F12)", icon: "icon-ui-refresh", run: () => location.reload() },
    ...(window.anymousdex.isShell
      ? []
      : [{ label: "Tela cheia (F11)", icon: "icon-monitor", run: () => window.anymousdex.window.fullscreen() }]),
  ];

  function hideCtx() {
    ctx.classList.add("hidden");
  }

  function showCtx(x, y) {
    const items = CTX_ITEMS.filter((item) => !item.when || item.when());
    ctx.innerHTML = items.map((item, i) => {
      if (item.sep) return '<div class="ctx-sep"></div>';
      const label = typeof item.label === "function" ? item.label() : item.label;
      const check = item.check
        ? `<svg class="ic ctx-check${item.check() ? "" : " empty"}"><use href="#icon-ui-check"/></svg>`
        : "";
      return `<button class="ctx-item" data-idx="${i}"><svg class="ic"><use href="#${item.icon}"/></svg><span>${label}</span>${check}</button>`;
    }).join("");
    ctx.classList.remove("hidden");
    const r = ctx.getBoundingClientRect();
    ctx.style.left = Math.min(x, window.innerWidth - r.width - 6) + "px";
    ctx.style.top = Math.min(y, window.innerHeight - r.height - 6) + "px";
    ctx.querySelectorAll(".ctx-item").forEach((btn) => {
      btn.addEventListener("click", () => {
        hideCtx();
        items[parseInt(btn.dataset.idx, 10)].run();
      });
    });
  }

  document.addEventListener("contextmenu", (ev) => {
    if (
      ev.target.closest(".win") ||
      ev.target.closest("#taskbar") ||
      ev.target.closest("#widgets") ||
      ev.target.closest("#start-menu") ||
      ev.target.closest("#settings-overlay") ||
      ev.target.closest(".flyout-panel") ||
      ev.target.closest(".flyout-menu") ||
      ev.target.closest("#toast-stack") ||
      ev.target.closest("#lock-screen") ||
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
  // Ocultar a barra de tarefas automaticamente
  // ------------------------------------------------------------------ //

  const taskbarEl = $("taskbar");
  let autoHideTaskbar = false;
  let taskbarHover = false;
  let autoHideTimer = null;
  let lastPointerY = null;

  function taskbarAtTop() {
    return window.AdexSettings ? AdexSettings.get("taskbarPosition") === "top" : false;
  }

  function applyTaskbarPosition(position) {
    document.body.classList.toggle("taskbar-top", position === "top");
  }

  const nearTaskbarEdge = (y) => (taskbarAtTop() ? y <= 6 : y >= window.innerHeight - 6);
  const awayFromTaskbar = (y) => (taskbarAtTop() ? y > 48 : y < window.innerHeight - 48);

  function menusNeedTaskbar() {
    if (!startMenu.classList.contains("hidden")) return true;
    if ($("task-view-overlay")) return true;
    if (document.querySelector("#ctx-menu:not(.hidden), #desktop-ctx:not(.hidden)")) return true;
    if (document.querySelector(".flyout-panel:not(.hidden), .flyout-menu:not(.hidden)")) return true;
    return false;
  }

  function setTaskbarRevealed(on) {
    document.body.classList.toggle("taskbar-reveal", Boolean(on));
  }

  function applyAutoHide(on) {
    autoHideTaskbar = Boolean(on);
    document.body.classList.toggle("taskbar-autohide", autoHideTaskbar);
    if (!autoHideTaskbar) setTaskbarRevealed(false);
    if (autoHideTimer) {
      clearInterval(autoHideTimer);
      autoHideTimer = null;
    }
    if (autoHideTaskbar) {
      // Recolhe quando flyouts/menus fecham sem o mouse se mover.
      autoHideTimer = setInterval(() => {
        const nearEdge = lastPointerY != null && nearTaskbarEdge(lastPointerY);
        setTaskbarRevealed(taskbarHover || nearEdge || menusNeedTaskbar());
      }, 600);
    }
  }

  document.addEventListener(
    "pointermove",
    (ev) => {
      if (!autoHideTaskbar) return;
      lastPointerY = ev.clientY;
      taskbarHover = Boolean(taskbarEl && taskbarEl.contains(ev.target));
      if (taskbarHover || menusNeedTaskbar() || nearTaskbarEdge(ev.clientY)) {
        setTaskbarRevealed(true);
      } else if (awayFromTaskbar(ev.clientY)) {
        setTaskbarRevealed(false);
      }
    },
    { passive: true }
  );

  document.addEventListener("pointerdown", (ev) => {
    if (!autoHideTaskbar) return;
    taskbarHover = Boolean(taskbarEl && taskbarEl.contains(ev.target));
  });

  if (taskbarEl) {
    taskbarEl.addEventListener("pointerenter", () => {
      taskbarHover = true;
      if (autoHideTaskbar) setTaskbarRevealed(true);
    });
    taskbarEl.addEventListener("pointerleave", () => {
      taskbarHover = false;
    });
  }

  if (window.AdexSettings) {
    applyAutoHide(AdexSettings.get("autoHideTaskbar"));
    applyTaskbarPosition(AdexSettings.get("taskbarPosition"));
    AdexSettings.onChange((key) => {
      if (key === "autoHideTaskbar" || key === "*") applyAutoHide(AdexSettings.get("autoHideTaskbar"));
      if (key === "taskbarPosition" || key === "*") applyTaskbarPosition(AdexSettings.get("taskbarPosition"));
    });
  }

  // ------------------------------------------------------------------ //
  // Cantos ativos (hot corners)
  // ------------------------------------------------------------------ //

  const HOT_CORNER_PX = 8;
  let hotCornerArmed = true;

  function inHotCorner(x, y) {
    if (!window.AdexSettings) return false;
    const pos = AdexSettings.get("hotCornerPosition") || "bottom-right";
    if (x < window.innerWidth - HOT_CORNER_PX) return false;
    return pos === "top-right" ? y <= HOT_CORNER_PX : y >= window.innerHeight - HOT_CORNER_PX;
  }

  function fireHotCorner() {
    const mode = window.AdexSettings ? AdexSettings.get("hotCorner") : "off";
    if (!mode || mode === "off") return;
    if (window.AdexFlyouts && window.AdexFlyouts.isLocked && window.AdexFlyouts.isLocked()) return;
    if (mode === "start") toggleStart();
    else if (mode === "tasks") toggleTaskView();
    else if (mode === "action-center" && window.AdexFlyouts) window.AdexFlyouts.toggleActionCenter();
  }

  document.addEventListener(
    "pointermove",
    (ev) => {
      const mode = window.AdexSettings ? AdexSettings.get("hotCorner") : "off";
      if (!mode || mode === "off") {
        hotCornerArmed = true;
        return;
      }
      const inside = inHotCorner(ev.clientX, ev.clientY);
      if (inside && hotCornerArmed) {
        hotCornerArmed = false;
        fireHotCorner();
      } else if (!inside) {
        hotCornerArmed = true;
      }
    },
    { passive: true }
  );

  // ------------------------------------------------------------------ //
  // API
  // ------------------------------------------------------------------ //

  // Restaura os apps abertos na sessão anterior (opcional).
  if (window.AdexSettings && AdexSettings.get("restoreApps")) {
    try {
      const saved = JSON.parse(localStorage.getItem("anymousdex-open-apps") || "[]");
      if (Array.isArray(saved) && saved.length) {
        setTimeout(() => {
          for (const app of saved) {
            if (APPS[app] && app !== "settings") openApp(app);
          }
        }, 500);
      }
    } catch (err) {
      /* ignora */
    }
  }

  // Teclas F/volume vindas da webview (quando o navegador está focado).
  if (window.anymousdex.onMediaKey) {
    window.anymousdex.onMediaKey((key) => {
      if (window.AdexFlyouts && window.AdexFlyouts.isLocked && window.AdexFlyouts.isLocked()) return;
      if (MEDIA_KEYS[key]) handleMediaKey(MEDIA_KEYS[key]);
      else if (key === "F1") openApp("settings");
      else if (key === "F11" && !window.anymousdex.isShell) window.anymousdex.window.fullscreen();
      else if (key === "PrintScreen") takeScreenshot();
    });
  }

  // Alt+F12 com foco na webview do navegador: recarrega a interface.
  if (window.anymousdex.onReloadInterface) {
    window.anymousdex.onReloadInterface(() => {
      if (window.AdexFlyouts && window.AdexFlyouts.isLocked && window.AdexFlyouts.isLocked()) return;
      location.reload();
    });
  }

  // Super pressionado com foco na webview do navegador: abre/fecha o menu iniciar.
  if (window.anymousdex.onShellMeta) {
    window.anymousdex.onShellMeta((phase) => {
      if (phase === "up") toggleStart();
    });
  }

  // Abre caminho vindo do sistema (ex.: clicar numa pasta no gerenciador externo).
  if (window.anymousdex.onOpenPath) {
    window.anymousdex.onOpenPath(async (item) => {
      if (!item || !item.path) return;
      if (item.type === "dir") {
        openApp("files");
        if (window.AdexFiles && AdexFiles.ready) await AdexFiles.ready;
        if (window.AdexFiles) await AdexFiles.navigate(item.path);
      } else if (/\.(png|jpe?g|gif|webp|bmp|svg|ico|avif)$/i.test(item.path)) {
        if (window.AdexImages) window.AdexImages.openPath(item.path);
      } else if (window.AdexEditor) {
        window.AdexEditor.openPath(item.path);
      }
    });
  }

  // Bloqueio automático por inatividade (Configurações → Sistema).
  let lastActivity = Date.now();
  for (const type of ["pointermove", "pointerdown", "keydown", "wheel"]) {
    document.addEventListener(type, () => { lastActivity = Date.now(); }, { passive: true, capture: true });
  }
  setInterval(() => {
    const minutes = window.AdexSettings ? Number(AdexSettings.get("autoLockMinutes")) || 0 : 0;
    if (!minutes) return;
    if (Date.now() - lastActivity < minutes * 60000) return;
    if (window.AdexFlyouts && window.AdexFlyouts.isLocked && window.AdexFlyouts.isLocked()) return;
    lastActivity = Date.now();
    if (window.AdexFlyouts) window.AdexFlyouts.lock();
  }, 5000);

  window.AdexDesktop = {
    updateHeavyStats,
    setIconSize: setDeskIconSize,
    openApp,
    openPlace,
    closeApp,
    minimizeApp,
    getMinimizedApps,
    closeMinimizedApps,
    pinApp,
    unpinApp,
    isPinned,
    toggleMaximize: (app) => {
      const w = wins.get(app);
      if (w) toggleMaximize(w);
    },
    snapWindow: (app, zone) => {
      const w = wins.get(app);
      if (w) applySnap(w, zone);
    },
    getWindow: (app) => wins.get(app) || null,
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
