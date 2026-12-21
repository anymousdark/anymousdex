/* Widgets da área de trabalho: relógio/data, desempenho (CPU/RAM/rede) e notas rápidas. */

(() => {
  const $ = (id) => document.getElementById(id);

  const widgets = $("widgets");
  const clockTime = $("w-clock-time");
  const clockDate = $("w-clock-date");
  const clockWeek = $("w-clock-week");
  const cpuBar = $("w-cpu-bar");
  const ramBar = $("w-ram-bar");
  const cpuPct = $("w-cpu-pct");
  const ramPct = $("w-ram-pct");
  const ramText = $("w-ram-text");
  const netText = $("w-net-text");
  const sysHost = $("w-sys-host");
  const noteArea = $("w-note-area");
  const noteClear = $("w-note-clear");
  const NOTE_KEY = "anymousdex-widget-note";

  // ------------------------------------------------------------------ //
  // Relógio / data
  // ------------------------------------------------------------------ //

  function tick() {
    const now = new Date();
    clockTime.textContent = now.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
    const weekday = now.toLocaleDateString("pt-BR", { weekday: "long" });
    clockWeek.textContent = weekday.charAt(0).toUpperCase() + weekday.slice(1);
    const day = now.getDate();
    const month = now.toLocaleDateString("pt-BR", { month: "long" });
    clockDate.textContent = `${day} de ${month} de ${now.getFullYear()}`;
  }

  tick();
  setInterval(tick, 1000);

  // ------------------------------------------------------------------ //
  // Desempenho (CPU / RAM / rede)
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
    if (s.net) {
      netText.textContent = `RX ${fmtRate(s.net.rx)}  TX ${fmtRate(s.net.tx)}`;
    } else {
      netText.textContent = "";
    }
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
  }

  if (window.AdexSettings) {
    AdexSettings.onChange((key) => {
      if (key === "showWidgets" || key === "*") applyVisibility();
    });
  }
  applyVisibility();

  // ------------------------------------------------------------------ //
  // Notas rápidas
  // ------------------------------------------------------------------ //

  noteArea.value = localStorage.getItem(NOTE_KEY) || "";
  let saveTimer = null;
  noteArea.addEventListener("input", () => {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => localStorage.setItem(NOTE_KEY, noteArea.value), 300);
  });
  noteArea.addEventListener("blur", () => {
    clearTimeout(saveTimer);
    localStorage.setItem(NOTE_KEY, noteArea.value);
  });
  noteArea.addEventListener("keydown", (ev) => ev.stopPropagation());
  noteClear.addEventListener("click", () => {
    noteArea.value = "";
    localStorage.setItem(NOTE_KEY, "");
    noteArea.focus();
  });

  window.AdexWidgets = { applyStats };
})();
