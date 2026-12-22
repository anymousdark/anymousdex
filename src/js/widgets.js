/* Widgets da área de trabalho: relógio/data, desempenho (CPU/RAM/disco/rede),
   ações rápidas e notas rápidas. */

(() => {
  const $ = (id) => document.getElementById(id);

  const widgets = $("widgets");
  const clockTime = $("w-clock-time");
  const clockDate = $("w-clock-date");
  const clockWeek = $("w-clock-week");
  const dayProgress = $("w-day-progress");
  const cpuBar = $("w-cpu-bar");
  const ramBar = $("w-ram-bar");
  const diskBar = $("w-disk-bar");
  const cpuPct = $("w-cpu-pct");
  const ramPct = $("w-ram-pct");
  const diskPct = $("w-disk-pct");
  const ramText = $("w-ram-text");
  const netText = $("w-net-text");
  const tempText = $("w-temp");
  const uptimeText = $("w-uptime");
  const sysHost = $("w-sys-host");
  const noteArea = $("w-note-area");
  const noteClear = $("w-note-clear");
  const noteOpen = $("w-note-open");
  const noteCount = $("w-note-count");
  const noteSaved = $("w-note-saved");
  const NOTE_KEY = "anymousdex-widget-note";
  const COLLAPSE_KEY = "anymousdex-widgets-collapsed";

  // ------------------------------------------------------------------ //
  // Relógio / data / progresso do dia
  // ------------------------------------------------------------------ //

  let lastMinute = "";

  function tick() {
    const now = new Date();
    const time = now.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
    if (time !== lastMinute) {
      lastMinute = time;
      clockTime.textContent = time;
      clockTime.classList.remove("tick");
      void clockTime.offsetWidth;
      clockTime.classList.add("tick");
    }
    const weekday = now.toLocaleDateString("pt-BR", { weekday: "long" });
    clockWeek.textContent = weekday.charAt(0).toUpperCase() + weekday.slice(1);
    const day = now.getDate();
    const month = now.toLocaleDateString("pt-BR", { month: "long" });
    clockDate.textContent = `${day} de ${month} de ${now.getFullYear()}`;
    const seconds = now.getHours() * 3600 + now.getMinutes() * 60 + now.getSeconds();
    dayProgress.style.width = `${((seconds / 86400) * 100).toFixed(2)}%`;
  }

  tick();
  setInterval(tick, 1000);

  // ------------------------------------------------------------------ //
  // Desempenho (CPU / RAM / disco / rede / temperatura)
  // ------------------------------------------------------------------ //

  function fmtBytes(n) {
    if (!Number.isFinite(n)) return "--";
    const units = ["B", "KB", "MB", "GB", "TB"];
    let i = 0;
    let v = n;
    while (v >= 1024 && i < units.length - 1) {
      v /= 1024;
      i++;
    }
    return `${v.toFixed(v >= 100 || i === 0 ? 0 : 1)} ${units[i]}`;
  }

  function fmtRate(n) {
    return `${fmtBytes(n)}/s`;
  }

  function fmtUptime(sec) {
    if (!Number.isFinite(sec) || sec <= 0) return "";
    const days = Math.floor(sec / 86400);
    const hours = Math.floor((sec % 86400) / 3600);
    const mins = Math.floor((sec % 3600) / 60);
    if (days) return `ligado há ${days}d ${hours}h`;
    if (hours) return `ligado há ${hours}h ${mins}min`;
    return `ligado há ${mins}min`;
  }

  function applyStats(s) {
    if (!s) return;
    if (s.cpu) {
      const load = Math.max(0, Math.min(100, s.cpu.load || 0));
      cpuBar.style.width = `${load}%`;
      cpuPct.textContent = `${load.toFixed(0)}%`;
    }
    if (s.mem && s.mem.total) {
      const used = s.mem.total - s.mem.available;
      const pct = Math.max(0, Math.min(100, (used / s.mem.total) * 100));
      ramBar.style.width = `${pct}%`;
      ramPct.textContent = `${pct.toFixed(0)}%`;
      ramText.textContent = `${fmtBytes(used)} de ${fmtBytes(s.mem.total)}`;
    }
    if (Array.isArray(s.disks) && s.disks.length) {
      const disk = s.disks.find((d) => d.mount === "/") || s.disks[0];
      const pct = disk.size ? Math.max(0, Math.min(100, (disk.used / disk.size) * 100)) : 0;
      diskBar.style.width = `${pct}%`;
      diskPct.textContent = `${pct.toFixed(0)}%`;
      diskBar.title = `${fmtBytes(disk.used)} de ${fmtBytes(disk.size)} (${disk.mount})`;
    }
    if (s.net) {
      netText.textContent = `RX ${fmtRate(s.net.rx)}  TX ${fmtRate(s.net.tx)}`;
    } else {
      netText.textContent = "";
    }
    tempText.textContent = Number.isFinite(s.temp) && s.temp > 0 ? `${Math.round(s.temp)} °C` : "";
    uptimeText.textContent = fmtUptime(s.uptime);
  }

  if (window.anymousdex && window.anymousdex.stats) {
    window.anymousdex.stats.on(applyStats);
    window.anymousdex.stats.staticInfo().then((info) => {
      if (info && info.hostname) sysHost.textContent = info.hostname;
    });
  }

  // ------------------------------------------------------------------ //
  // Visibilidade (configurável nas Configurações)
  // ------------------------------------------------------------------ //

  function applyVisibility() {
    const show = window.AdexSettings ? AdexSettings.get("showWidgets") !== false : true;
    widgets.classList.toggle("hidden", !show);
    if (window.AdexDesktop && window.AdexDesktop.updateHeavyStats) window.AdexDesktop.updateHeavyStats();
  }

  if (window.AdexSettings) {
    AdexSettings.onChange((key) => {
      if (key === "showWidgets" || key === "*") applyVisibility();
    });
  }
  applyVisibility();

  // ------------------------------------------------------------------ //
  // Recolher / expandir widgets (estado salvo)
  // ------------------------------------------------------------------ //

  let collapsed = [];
  try {
    collapsed = JSON.parse(localStorage.getItem(COLLAPSE_KEY) || "[]");
  } catch (err) {
    collapsed = [];
  }
  if (!Array.isArray(collapsed)) collapsed = [];

  function applyCollapsed() {
    for (const widget of widgets.querySelectorAll(".widget[data-widget]")) {
      widget.classList.toggle("collapsed", collapsed.includes(widget.dataset.widget));
    }
  }

  applyCollapsed();

  widgets.addEventListener("click", (ev) => {
    const toggle = ev.target.closest("[data-widget-toggle]");
    if (toggle) {
      const widget = toggle.closest(".widget[data-widget]");
      if (!widget) return;
      const id = widget.dataset.widget;
      const isCollapsed = widget.classList.toggle("collapsed");
      collapsed = collapsed.filter((v) => v !== id);
      if (isCollapsed) collapsed.push(id);
      localStorage.setItem(COLLAPSE_KEY, JSON.stringify(collapsed));
      return;
    }

    const quick = ev.target.closest("[data-quick-app]");
    if (quick) {
      if (window.AdexDesktop) window.AdexDesktop.openApp(quick.dataset.quickApp);
      return;
    }

    const action = ev.target.closest("[data-quick-action]");
    if (action && action.dataset.quickAction === "lock" && window.AdexFlyouts) {
      window.AdexFlyouts.lock();
    }
  });

  // ------------------------------------------------------------------ //
  // Notas rápidas
  // ------------------------------------------------------------------ //

  noteArea.value = localStorage.getItem(NOTE_KEY) || "";
  let saveTimer = null;

  function updateNoteCount() {
    const len = noteArea.value.length;
    noteCount.textContent = `${len} ${len === 1 ? "caractere" : "caracteres"}`;
  }

  function showSaved(text, keep) {
    noteSaved.textContent = text;
    noteSaved.classList.add("show");
    clearTimeout(showSaved.timer);
    if (!keep) {
      showSaved.timer = setTimeout(() => noteSaved.classList.remove("show"), 1500);
    }
  }

  function saveNote() {
    localStorage.setItem(NOTE_KEY, noteArea.value);
    showSaved("salvo");
  }

  updateNoteCount();

  noteArea.addEventListener("input", () => {
    updateNoteCount();
    showSaved("salvando…", true);
    clearTimeout(saveTimer);
    saveTimer = setTimeout(saveNote, 350);
  });
  noteArea.addEventListener("blur", () => {
    clearTimeout(saveTimer);
    if (noteArea.value !== localStorage.getItem(NOTE_KEY)) saveNote();
  });
  noteArea.addEventListener("keydown", (ev) => ev.stopPropagation());

  noteClear.addEventListener("click", () => {
    noteArea.value = "";
    localStorage.setItem(NOTE_KEY, "");
    updateNoteCount();
    showSaved("limpo");
    noteArea.focus();
  });

  noteOpen.addEventListener("click", () => {
    if (window.AdexDesktop) window.AdexDesktop.openApp("notes");
  });

  window.AdexWidgets = { applyStats };
})();
