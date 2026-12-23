/* Atualiza os painéis de telemetria (CPU, RAM, rede, processos) vindos do main. */

(() => {
  const $ = (id) => document.getElementById(id);

  const cpuFill = $("cpu-fill");
  const cpuPct = $("cpu-pct");
  const cpuTemp = $("cpu-temp");
  const cpuBrand = $("cpu-brand");
  const cpuCores = $("cpu-cores");
  const coresBox = $("cores");
  const ramFill = $("ram-fill");
  const ramText = $("ram-text");
  const ramPct = $("ram-pct");
  const ramDetail = $("ram-detail");
  const swapFill = $("swap-fill");
  const swapText = $("swap-text");
  const netIface = $("net-iface");
  const netRx = $("net-rx");
  const netTx = $("net-tx");
  const procTableBody = document.querySelector("#proc-table tbody");
  const procCount = $("proc-count");
  const procSearch = $("proc-search");
  const procKillPid = $("proc-kill-pid");
  const procKillBtn = $("proc-kill");
  const procInterval = $("proc-interval");
  const statusDot = $("status-dot");
  const detailsOverlay = $("proc-details-overlay");
  const detailsBody = $("proc-details-body");
  const detailsTitle = $("proc-details-title");
  const detailsFolder = $("proc-details-folder");
  const detailsClose = $("proc-details-close");
  const detailsCloseBtn = $("proc-details-close-btn");

  // Abas do Monitor
  const monTabList = $("mon-tabs");
  const monTabs = Array.from(document.querySelectorAll("#mon-tabs [role='tab']"));
  const monPanels = new Map(monTabs.map((t) => [t.dataset.panel, $(t.getAttribute("aria-controls"))]));
  const monTempNote = $("mon-temp-note");
  const monTempFill = $("mon-temp-fill");
  const diskBox = $("mon-disks");
  const diskCount = $("mon-disk-count");
  const ownBody = $("mon-own-body");
  const ownSummary = $("mon-own-summary");
  const sysField = {
    hostname: $("mon-sys-hostname"),
    os: $("mon-sys-os"),
    kernel: $("mon-sys-kernel"),
    arch: $("mon-sys-arch"),
    uptime: $("mon-sys-uptime"),
    procs: $("mon-sys-procs"),
    mem: $("mon-sys-mem"),
    cpu: $("mon-sys-cpu"),
    user: $("mon-sys-user"),
    version: $("mon-sys-version"),
  };

  const cpuHistory = [];
  const ramHistory = [];
  const netHistory = [];
  const HISTORY = 60;

  function fmtBytes(n) {
    if (!Number.isFinite(n)) return "--";
    const units = ["B", "KB", "MB", "GB", "TB"];
    let i = 0;
    while (n >= 1024 && i < units.length - 1) {
      n /= 1024;
      i++;
    }
    return `${n.toFixed(n >= 100 || i === 0 ? 0 : 1)} ${units[i]}`;
  }

  function fmtRate(n) {
    return `${fmtBytes(n)}/s`;
  }

  function fmtUptime(sec) {
    if (!Number.isFinite(sec)) return "";
    const d = Math.floor(sec / 86400);
    const h = Math.floor((sec % 86400) / 3600);
    const m = Math.floor((sec % 3600) / 60);
    if (d) return `ligado há ${d}d ${h}h`;
    if (h) return `ligado há ${h}h ${m}m`;
    return `ligado há ${m}m`;
  }

  function fmtUptimeFull(sec) {
    if (!Number.isFinite(sec)) return "--";
    const d = Math.floor(sec / 86400);
    const h = Math.floor((sec % 86400) / 3600);
    const m = Math.floor((sec % 3600) / 60);
    const parts = [];
    if (d) parts.push(`${d} d`);
    if (d || h) parts.push(`${h} h`);
    parts.push(`${m} min`);
    return parts.join(" ");
  }

  function fmtCpuTime(sec) {
    if (!Number.isFinite(sec)) return "--";
    const total = Math.max(0, sec);
    const h = Math.floor(total / 3600);
    const m = Math.floor((total % 3600) / 60);
    const s = total % 60;
    if (h) return `${h}h ${String(m).padStart(2, "0")}m ${String(Math.floor(s)).padStart(2, "0")}s`;
    if (m) return `${m}m ${s.toFixed(1)}s`;
    return `${s.toFixed(2)}s`;
  }

  // ------------------------------------------------------------------ //
  // Gráficos (canvas nítido em devicePixelRatio, linha suave e gradiente)
  // ------------------------------------------------------------------ //

  function themeColor(name, fallback) {
    const value = getComputedStyle(document.documentElement).getPropertyValue(name);
    return (value || "").trim() || fallback;
  }

  function withAlpha(color, alpha) {
    const c = String(color || "").trim();
    const hex = c.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
    if (hex) {
      let h = hex[1];
      if (h.length === 3) h = h.split("").map((ch) => ch + ch).join("");
      const n = parseInt(h, 16);
      return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
    }
    const nums = c.match(/[\d.]+/g);
    if (nums && nums.length >= 3 && /^rgba?\(/i.test(c)) {
      return `rgba(${nums[0]}, ${nums[1]}, ${nums[2]}, ${alpha})`;
    }
    return c || `rgba(76, 194, 255, ${alpha})`;
  }

  function niceMax(value) {
    if (!(value > 0)) return 1;
    const exp = Math.pow(10, Math.floor(Math.log10(value)));
    const f = value / exp;
    const nf = f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10;
    return nf * exp;
  }

  // Redimensiona o bitmap para o tamanho CSS × dpr e limpa o quadro.
  function prepareCanvas(canvas) {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return null; // aba oculta: mantém o último desenho
    const dpr = Math.max(1, window.devicePixelRatio || 1);
    const bw = Math.round(rect.width * dpr);
    const bh = Math.round(rect.height * dpr);
    if (canvas.width !== bw || canvas.height !== bh) {
      canvas.width = bw;
      canvas.height = bh;
    }
    const ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, rect.width, rect.height);
    return { ctx, w: rect.width, h: rect.height };
  }

  // Curva suave entre os pontos (bezier com controles no meio horizontal).
  function traceSmooth(ctx, pts) {
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) {
      const prev = pts[i - 1];
      const cur = pts[i];
      const mx = (prev.x + cur.x) / 2;
      ctx.bezierCurveTo(mx, prev.y, mx, cur.y, cur.x, cur.y);
    }
  }

  function drawChart(canvas, data, opts = {}) {
    if (!canvas || !Array.isArray(data) || data.length < 2) return;
    const view = prepareCanvas(canvas);
    if (!view) return;
    const { ctx, w, h } = view;

    const padL = 8;
    const padR = 8;
    const padT = 14;
    const padB = 12;
    const cw = Math.max(1, w - padL - padR);
    const ch = Math.max(1, h - padT - padB);

    const peak = Math.max(...data);
    const max = opts.max != null ? opts.max : Math.max(opts.minMax || 1, niceMax(peak * 1.1));
    const fmt = opts.format || ((v) => String(Math.round(v)));

    // Grade discreta
    const border = themeColor("--border", "#3f3f3f");
    ctx.save();
    ctx.lineWidth = 1;
    ctx.strokeStyle = withAlpha(border, 0.5);
    for (let i = 1; i <= 3; i++) {
      const y = Math.round(padT + ch - (ch * i) / 4) + 0.5;
      ctx.beginPath();
      ctx.moveTo(padL, y);
      ctx.lineTo(padL + cw, y);
      ctx.stroke();
    }
    ctx.strokeStyle = withAlpha(border, 0.9);
    const base = Math.round(padT + ch) + 0.5;
    ctx.beginPath();
    ctx.moveTo(padL, base);
    ctx.lineTo(padL + cw, base);
    ctx.stroke();
    ctx.restore();

    // Janela fixa de HISTORY amostras, alinhada à direita.
    const step = cw / Math.max(1, HISTORY - 1);
    const x0 = padL + cw - (data.length - 1) * step;
    const pts = data.map((v, i) => ({
      x: x0 + i * step,
      y: padT + ch - Math.min(1, Math.max(0, v / max)) * ch,
    }));

    const c1 = opts.color || themeColor("--accent", "#4cc2ff");
    const c2 = opts.color2 || c1;

    // Área preenchida com gradiente
    traceSmooth(ctx, pts);
    const first = pts[0];
    const last = pts[pts.length - 1];
    ctx.lineTo(last.x, padT + ch);
    ctx.lineTo(first.x, padT + ch);
    ctx.closePath();
    const fill = ctx.createLinearGradient(0, padT, 0, padT + ch);
    fill.addColorStop(0, withAlpha(c2, 0.36));
    fill.addColorStop(1, withAlpha(c2, 0.02));
    ctx.fillStyle = fill;
    ctx.fill();

    // Linha suave com gradiente horizontal
    traceSmooth(ctx, pts);
    const stroke = ctx.createLinearGradient(padL, 0, padL + cw, 0);
    stroke.addColorStop(0, c1);
    stroke.addColorStop(1, c2);
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1.6;
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    ctx.stroke();

    // Ponto da amostra atual
    ctx.beginPath();
    ctx.arc(last.x, last.y, 2.2, 0, Math.PI * 2);
    ctx.fillStyle = c2;
    ctx.fill();

    // Rótulos legíveis
    ctx.save();
    ctx.textBaseline = "top";
    ctx.font = '600 10px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = c2;
    ctx.textAlign = "left";
    ctx.fillText(fmt(data[data.length - 1]), padL, 1);
    ctx.font = '9px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = withAlpha(themeColor("--dim", "#c5c5c5"), 0.8);
    ctx.textAlign = "right";
    ctx.fillText(fmt(max), padL + cw, 1);
    ctx.textBaseline = "bottom";
    ctx.fillText(opts.windowLabel || "60 s", padL + cw, h - 0.5);
    ctx.restore();
  }

  function drawCpuChart() {
    drawChart($("cpu-spark"), cpuHistory, {
      max: 100,
      color: themeColor("--accent", "#4cc2ff"),
      color2: themeColor("--accent-2", "#0091f8"),
      format: (v) => `${v.toFixed(0)}%`,
    });
  }

  function drawRamChart() {
    const green = themeColor("--ok", "#6ccb5f");
    drawChart($("ram-spark"), ramHistory, {
      max: 100,
      color: green,
      format: (v) => `${v.toFixed(0)}%`,
    });
  }

  function drawNetChart() {
    drawChart($("net-spark"), netHistory, {
      minMax: 1024,
      color: "#38bdf8",
      color2: "#a78bfa",
      format: fmtRate,
    });
  }

  function redrawCharts() {
    drawCpuChart();
    drawRamChart();
    drawNetChart();
  }

  // ------------------------------------------------------------------ //
  // Núcleos da CPU como mini-gráficos
  // ------------------------------------------------------------------ //

  let coresInit = false;

  function renderCores(perCore) {
    if (!coresBox || !Array.isArray(perCore)) return;
    if (!coresInit || coresBox.children.length !== perCore.length) {
      coresBox.innerHTML = "";
      perCore.forEach((_, i) => {
        const div = document.createElement("div");
        div.className = "core";
        div.innerHTML = `<div class="core-bar"><i></i></div><span>cpu${i}</span>`;
        coresBox.appendChild(div);
      });
      coresInit = true;
    }
    perCore.forEach((load, i) => {
      const core = coresBox.children[i];
      const fill = core && core.querySelector("i");
      if (!fill) return;
      const value = Math.min(100, Math.max(0, load || 0));
      fill.style.height = `${value}%`;
      fill.classList.toggle("warn", value >= 70 && value < 90);
      fill.classList.toggle("crit", value >= 90);
      core.title = `cpu${i} · ${value.toFixed(0)}%`;
    });
  }

  function escapeHtml(str) {
    return String(str).replace(/[&<>"']/g, (c) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    }[c]));
  }

  function notify(body) {
    if (window.AdexFlyouts) {
      window.AdexFlyouts.notify({ title: "Monitor do Sistema", body, icon: "icon-monitor" });
    }
  }

  // ------------------------------------------------------------------ //
  // Abas (Processos / Desempenho / Sistema)
  // ------------------------------------------------------------------ //

  let activeMonTab = "processes";

  function selectMonTab(name, focus = false) {
    const tab = monTabs.find((t) => t.dataset.panel === name);
    if (!tab) return;
    activeMonTab = name;
    for (const t of monTabs) {
      const active = t === tab;
      t.setAttribute("aria-selected", active ? "true" : "false");
      t.tabIndex = active ? 0 : -1;
      t.classList.toggle("active", active);
      const panel = monPanels.get(t.dataset.panel);
      if (panel) panel.hidden = !active;
    }
    if (focus) tab.focus();
    if (name === "performance") redrawCharts();
    else if (name === "system") refreshSystemExtras();
  }

  if (monTabList) {
    monTabList.addEventListener("keydown", (ev) => {
      const idx = monTabs.findIndex((t) => t.dataset.panel === activeMonTab);
      let next = null;
      if (ev.key === "ArrowRight") next = (idx + 1) % monTabs.length;
      else if (ev.key === "ArrowLeft") next = (idx - 1 + monTabs.length) % monTabs.length;
      else if (ev.key === "Home") next = 0;
      else if (ev.key === "End") next = monTabs.length - 1;
      else return;
      ev.preventDefault();
      selectMonTab(monTabs[next].dataset.panel, true);
    });
    monTabs.forEach((t) => t.addEventListener("click", () => selectMonTab(t.dataset.panel)));
  }

  // ------------------------------------------------------------------ //
  // Processos: estado, ordenação e "processo encerrado"
  // ------------------------------------------------------------------ //

  let lastProcList = [];
  let lastProcRunning = 0;
  let lastProcAll = 0;
  let prevProcList = null;
  const endedProcs = new Map(); // pid -> { name, own, at }
  const ENDED_TTL = 6000;
  const suspendedPids = new Set();
  let sortKey = "cpu";
  let sortDir = -1;
  let endedTimer = null;

  function matchesQuery(p, q) {
    return (
      !q ||
      String(p.pid).includes(q) ||
      String(p.name).toLowerCase().includes(q) ||
      (p.own && "anymousdex".includes(q))
    );
  }

  function compareProcs(a, b) {
    if (sortKey === "name") {
      const cmp = String(a.name || "").localeCompare(String(b.name || ""), "pt-BR", { sensitivity: "base" });
      return cmp * sortDir || a.pid - b.pid;
    }
    const av = sortKey === "pid" ? a.pid : Number(a[sortKey]) || 0;
    const bv = sortKey === "pid" ? b.pid : Number(b[sortKey]) || 0;
    return (av - bv) * sortDir || a.pid - b.pid;
  }

  function procName(pid) {
    const found = lastProcList.find((p) => p.pid === pid);
    return found ? found.name : String(pid);
  }

  function noteEndedProcesses() {
    const current = new Set(lastProcList.map((p) => p.pid));
    if (prevProcList) {
      for (const p of prevProcList) {
        if (!current.has(p.pid)) endedProcs.set(p.pid, { name: p.name, own: p.own, at: Date.now() });
      }
    }
    // Um PID que voltou (reutilizado) deixa de ser "encerrado".
    for (const pid of endedProcs.keys()) if (current.has(pid)) endedProcs.delete(pid);
    prevProcList = lastProcList.slice();
  }

  function scheduleEndedCleanup() {
    clearTimeout(endedTimer);
    if (!endedProcs.size) return;
    const now = Date.now();
    let next = Infinity;
    for (const info of endedProcs.values()) next = Math.min(next, info.at + ENDED_TTL - now);
    endedTimer = setTimeout(renderProcesses, Math.max(60, next + 30));
  }

  function updateSortHeaders() {
    document.querySelectorAll("#proc-table th[data-sort]").forEach((th) => {
      const active = th.dataset.sort === sortKey;
      th.classList.toggle("sorted", active);
      th.dataset.dir = active ? (sortDir > 0 ? "asc" : "desc") : "";
      th.setAttribute("aria-sort", active ? (sortDir > 0 ? "ascending" : "descending") : "none");
    });
  }

  function renderProcRow(p) {
    const suspended = suspendedPids.has(p.pid);
    const cls = ["proc-row", p.own ? "own" : "", suspended ? "suspended" : ""].filter(Boolean).join(" ");
    return `<tr class="${cls}" data-pid="${p.pid}" data-name="${escapeHtml(p.name)}">
      <td>${p.pid}</td>
      <td><span class="proc-name">${escapeHtml(p.name)}</span>${p.own ? ' <span class="proc-tag own">AnymousDEX</span>' : ""}${suspended ? ' <span class="proc-tag suspended">suspenso</span>' : ""}</td>
      <td class="num">${Number(p.cpu || 0).toFixed(1)}</td>
      <td class="num">${Number(p.mem || 0).toFixed(1)}</td>
      <td class="proc-kill"><button data-kill-pid="${p.pid}" title="Finalizar processo"><svg class="ic"><use href="#icon-ui-close"/></svg></button></td>
    </tr>`;
  }

  function renderProcesses() {
    if (!procTableBody) return;
    const now = Date.now();
    for (const [pid, info] of endedProcs) if (now - info.at > ENDED_TTL) endedProcs.delete(pid);

    const q = (procSearch ? procSearch.value : "").trim().toLowerCase();
    const list = lastProcList.filter((p) => matchesQuery(p, q)).sort(compareProcs);
    if (procCount) procCount.textContent = `${lastProcRunning} rodando / ${lastProcAll}`;

    const rows = list.map(renderProcRow);
    for (const [pid, info] of endedProcs) {
      if (list.some((p) => p.pid === pid)) continue;
      if (!matchesQuery({ pid, name: info.name, own: info.own }, q)) continue;
      rows.push(`<tr class="proc-ended" data-ended-pid="${pid}">
        <td>${pid}</td>
        <td>${escapeHtml(info.name)} <span class="dim">· processo encerrado</span></td>
        <td class="num">--</td>
        <td class="num">--</td>
        <td></td>
      </tr>`);
    }

    procTableBody.innerHTML = rows.join("");
    scheduleEndedCleanup();
  }

  // ------------------------------------------------------------------ //
  // Ações do menu de contexto
  // ------------------------------------------------------------------ //

  async function killPid(pid) {
    const res = await window.anymousdex.system.killProcess(pid);
    if (res && res.ok) {
      endedProcs.set(pid, { name: procName(pid), own: false, at: Date.now() });
      notify(`Processo ${pid} finalizado.`);
      renderProcesses();
    } else if (res && res.error) {
      notify(res.error);
    }
  }

  async function killProcessTree(pid) {
    const res = await window.anymousdex.system.procTreeKill(pid);
    if (res && res.ok) {
      notify(`Árvore do processo ${pid} finalizada (${res.killed.length} de ${res.total} processos).`);
    } else if (res && res.error) {
      notify(res.error);
    }
  }

  async function setProcessSuspended(pid, suspend) {
    const res = await window.anymousdex.system.procSuspend(pid, suspend);
    if (res && res.ok) {
      if (suspend) suspendedPids.add(pid);
      else suspendedPids.delete(pid);
      renderProcesses();
      notify(`Processo ${pid} ${suspend ? "suspenso" : "continuado"}.`);
    } else if (res && res.error) {
      notify(res.error);
    }
  }

  async function setProcessPriority(pid, nice) {
    const res = await window.anymousdex.system.procPriority(pid, nice);
    const label = nice >= 10 ? "Baixa" : nice <= -5 ? "Alta" : "Normal";
    if (res && res.ok) {
      notify(`Prioridade do processo ${pid}: ${label} (nice ${nice}).`);
    } else if (res && res.error) {
      notify(res.error);
    }
  }

  async function copyProcessValue(value, label) {
    try {
      await window.anymousdex.clipboard.writeText(String(value));
      notify(`${label} copiado: ${value}`);
    } catch (err) {
      notify(`não foi possível copiar: ${err.message}`);
    }
  }

  async function openProcessFolder(pid, exePath) {
    let target = exePath;
    if (!target) {
      const info = await window.anymousdex.system.procDetails(pid);
      if (!info || info.error) {
        notify(info && info.error ? info.error : "processo indisponível");
        return;
      }
      target = info.exe;
    }
    if (!target) {
      notify("executável não disponível para este processo");
      return;
    }
    const res = await window.anymousdex.system.openPath(target);
    if (res && res.error) notify(res.error);
  }

  // ------------------------------------------------------------------ //
  // Menu de contexto da linha de processo
  // ------------------------------------------------------------------ //

  let procCtx = null;

  function closeProcCtx() {
    if (procCtx) {
      procCtx.remove();
      procCtx = null;
    }
  }

  function procMenuItems(p) {
    const own = Boolean(p.own);
    const suspended = suspendedPids.has(p.pid);
    return [
      { label: "Detalhes do processo", icon: "icon-monitor", run: () => showProcessDetails(p.pid) },
      { sep: true },
      { label: suspended ? "Continuar processo" : "Suspender processo", disabled: own, run: () => setProcessSuspended(p.pid, !suspended) },
      { label: "Prioridade baixa (10)", disabled: own, run: () => setProcessPriority(p.pid, 10) },
      { label: "Prioridade normal (0)", disabled: own, run: () => setProcessPriority(p.pid, 0) },
      { label: "Prioridade alta (-5)", disabled: own, run: () => setProcessPriority(p.pid, -5) },
      { sep: true },
      { label: "Finalizar processo", icon: "icon-ui-close", danger: true, disabled: own, run: () => killPid(p.pid) },
      { label: "Finalizar árvore de processos", icon: "icon-ui-close", danger: true, disabled: own, run: () => killProcessTree(p.pid) },
      { sep: true },
      { label: "Copiar PID", run: () => copyProcessValue(p.pid, "PID") },
      { label: "Copiar nome", run: () => copyProcessValue(p.name, "nome") },
      { label: "Abrir pasta do executável", icon: "icon-files", run: () => openProcessFolder(p.pid) },
    ];
  }

  function openProcCtx(proc, x, y) {
    closeProcCtx();
    const menu = document.createElement("div");
    menu.className = "ctx-menu proc-ctx";
    menu.id = "proc-ctx";
    for (const item of procMenuItems(proc)) {
      if (item.sep) {
        const sep = document.createElement("div");
        sep.className = "ctx-sep";
        menu.appendChild(sep);
        continue;
      }
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `ctx-item${item.danger ? " danger" : ""}`;
      btn.disabled = Boolean(item.disabled);
      if (item.disabled) btn.title = "Processos do próprio AnymousDEX são protegidos";
      btn.innerHTML = `${item.icon ? `<svg class="ic"><use href="#${item.icon}"/></svg>` : '<span class="ctx-noicon"></span>'}<span>${escapeHtml(item.label)}</span>`;
      btn.addEventListener("click", () => {
        closeProcCtx();
        item.run();
      });
      menu.appendChild(btn);
    }
    document.body.appendChild(menu);
    const rect = menu.getBoundingClientRect();
    menu.style.left = `${Math.max(6, Math.min(x, window.innerWidth - rect.width - 6))}px`;
    menu.style.top = `${Math.max(6, Math.min(y, window.innerHeight - rect.height - 6))}px`;
    procCtx = menu;
  }

  // ------------------------------------------------------------------ //
  // Modal de detalhes
  // ------------------------------------------------------------------ //

  let detailsPid = null;
  let detailsExe = "";

  function hideDetails() {
    if (detailsOverlay) detailsOverlay.classList.add("hidden");
    detailsPid = null;
    detailsExe = "";
  }

  async function showProcessDetails(pid) {
    if (!detailsOverlay || !detailsBody) return;
    const info = await window.anymousdex.system.procDetails(pid);
    if (!info || info.error) {
      notify(info && info.error ? info.error : "não foi possível abrir os detalhes");
      return;
    }
    detailsPid = pid;
    detailsExe = info.exe || "";
    if (detailsTitle) detailsTitle.textContent = `Detalhes do processo · ${info.name} (${info.pid})`;
    const rows = [
      ["PID", info.pid],
      ["Nome", info.name],
      ["Comando completo", info.command || "—"],
      ["Caminho do executável", info.exe || "—"],
      ["Dono", info.owner || "—"],
      ["Estado", info.stateLabel || info.state],
      ["Memória RSS", fmtBytes((info.rssKb || 0) * 1024)],
      ["Tempo de CPU", fmtCpuTime(info.cpuTimeSec)],
      ["Threads", info.threads],
      ["Prioridade", `nice ${info.nice}`],
      ["Processos na árvore", info.treeCount],
    ];
    detailsBody.innerHTML = rows
      .map(([label, value]) => `<div class="proc-detail-row"><dt>${escapeHtml(label)}</dt><dd>${escapeHtml(value)}</dd></div>`)
      .join("");
    if (detailsFolder) detailsFolder.disabled = !info.exe;
    detailsOverlay.classList.remove("hidden");
  }

  if (detailsClose) detailsClose.addEventListener("click", hideDetails);
  if (detailsCloseBtn) detailsCloseBtn.addEventListener("click", hideDetails);
  if (detailsOverlay) {
    detailsOverlay.addEventListener("click", (ev) => {
      if (ev.target === detailsOverlay) hideDetails();
    });
  }
  if (detailsFolder) {
    detailsFolder.addEventListener("click", () => {
      if (detailsPid) openProcessFolder(detailsPid, detailsExe);
    });
  }

  // ------------------------------------------------------------------ //
  // Aba Sistema: processos do AnymousDEX e complementos
  // ------------------------------------------------------------------ //

  let ownMetrics = null;

  function renderOwnProcesses() {
    if (!ownBody) return;
    if (!lastProcList.length) {
      ownBody.innerHTML = '<tr class="proc-ended"><td colspan="4">Aguardando dados…</td></tr>';
      return;
    }
    const own = lastProcList
      .filter((p) => p.own)
      .sort((a, b) => Number(b.cpu || 0) - Number(a.cpu || 0) || a.pid - b.pid);
    ownBody.innerHTML = own.length
      ? own
          .map(
            (p) => `<tr class="own" data-pid="${p.pid}">
              <td>${p.pid}</td>
              <td><span class="proc-name">${escapeHtml(p.name)}</span> <span class="proc-tag own">AnymousDEX</span></td>
              <td class="num">${Number(p.cpu || 0).toFixed(1)}</td>
              <td class="num">${Number(p.mem || 0).toFixed(1)}</td>
            </tr>`
          )
          .join("")
      : '<tr class="proc-ended"><td colspan="4">Nenhum processo do AnymousDEX visível.</td></tr>';
    if (ownSummary) {
      const memTxt = ownMetrics && ownMetrics.memoryKB ? ` · ${fmtBytes(ownMetrics.memoryKB * 1024)}` : "";
      ownSummary.textContent = `${own.length} processo${own.length === 1 ? "" : "s"}${memTxt}`;
    }
  }

  async function refreshSystemExtras() {
    if (!window.anymousdex.system || !window.anymousdex.system.metrics) return;
    try {
      const m = await window.anymousdex.system.metrics();
      if (m && !m.error) {
        ownMetrics = m;
        renderOwnProcesses();
      }
    } catch (err) {
      /* ignora */
    }
  }

  // ------------------------------------------------------------------ //
  // Discos
  // ------------------------------------------------------------------ //

  let diskSignature = "";

  function renderDisks(disks) {
    if (!diskBox) return;
    const list = (Array.isArray(disks) ? disks : []).filter((d) => d && d.mount);
    const signature = list.map((d) => d.mount).join("|");
    if (signature !== diskSignature) {
      diskSignature = signature;
      diskBox.innerHTML = list.length
        ? list
            .map(
              (d) => `<div class="mon-disk" data-mount="${escapeHtml(d.mount)}">
                <div class="mon-disk-head"><span class="mon-disk-mount">${escapeHtml(d.mount)}</span><span class="mon-disk-usage dim">--</span></div>
                <div class="meter thin"><div class="meter-fill alt"></div></div>
              </div>`
            )
            .join("")
        : '<div class="dim">Nenhum disco detectado.</div>';
    }
    if (diskCount) diskCount.textContent = list.length ? `${list.length} volume${list.length === 1 ? "" : "s"}` : "";
    list.forEach((d, i) => {
      const row = diskBox.children[i];
      if (!row || !row.querySelector) return;
      const pct = d.size ? Math.max(0, Math.min(100, (d.used / d.size) * 100)) : 0;
      const usage = row.querySelector(".mon-disk-usage");
      if (usage) usage.textContent = `${fmtBytes(d.used)} de ${fmtBytes(d.size)} · ${pct.toFixed(0)}% usado`;
      const fill = row.querySelector(".meter-fill");
      if (fill) {
        fill.style.width = `${pct}%`;
        fill.classList.toggle("warn", pct >= 80 && pct < 92);
        fill.classList.toggle("crit", pct >= 92);
      }
    });
  }

  // ------------------------------------------------------------------ //
  // Estatísticas
  // ------------------------------------------------------------------ //

  function renderStats(s) {
    if (!s) return;

    if (s.cpu) {
      const load = Math.min(100, s.cpu.load || 0);
      if (cpuFill) cpuFill.style.width = `${load}%`;
      if (cpuPct) cpuPct.textContent = `${load.toFixed(0)}%`;
      cpuHistory.push(load);
      if (cpuHistory.length > HISTORY) cpuHistory.shift();
      drawCpuChart();
      if (Array.isArray(s.cpu.perCore)) renderCores(s.cpu.perCore);
    }

    if (cpuTemp) cpuTemp.textContent = s.temp != null ? `${Math.round(s.temp)}°C` : "--°C";
    if (monTempNote) monTempNote.textContent = s.temp != null ? "Leitura do sensor da CPU" : "Sensor não disponível";
    if (monTempFill) {
      const t = Number(s.temp) || 0;
      const pct = s.temp != null ? Math.max(0, Math.min(100, ((t - 25) / 75) * 100)) : 0;
      monTempFill.style.width = `${pct}%`;
      monTempFill.classList.toggle("warn", t >= 70 && t < 85);
      monTempFill.classList.toggle("crit", t >= 85);
    }

    if (s.mem) {
      const total = Number(s.mem.total) || 0;
      const available = Number(s.mem.available) || 0;
      const used = Math.max(0, total - available);
      const pct = total ? (used / total) * 100 : 0;
      if (ramFill) {
        ramFill.style.width = `${pct}%`;
        ramFill.classList.toggle("warn", pct >= 75 && pct < 90);
        ramFill.classList.toggle("crit", pct >= 90);
      }
      if (ramText) ramText.textContent = `${fmtBytes(used)} usados de ${fmtBytes(total)}`;
      if (ramPct) ramPct.textContent = `${pct.toFixed(0)}%`;
      if (ramDetail) ramDetail.textContent = `Total instalado: ${fmtBytes(total)} · Disponível: ${fmtBytes(available)}`;
      if (sysField.mem) sysField.mem.textContent = `${fmtBytes(total)} no total · ${fmtBytes(available)} disponíveis`;
      ramHistory.push(pct);
      if (ramHistory.length > HISTORY) ramHistory.shift();
      drawRamChart();
      if (s.mem.swapTotal && swapFill && swapText) {
        const sp = (s.mem.swapUsed / s.mem.swapTotal) * 100;
        swapFill.style.width = `${sp}%`;
        swapText.textContent = `swap ${fmtBytes(s.mem.swapUsed)} / ${fmtBytes(s.mem.swapTotal)}`;
      } else if (swapFill && swapText) {
        swapFill.style.width = "0%";
        swapText.textContent = "swap desativada";
      }
    }

    if (s.net) {
      if (netIface) netIface.textContent = s.net.iface || "";
      if (netRx) netRx.textContent = fmtRate(s.net.rx);
      if (netTx) netTx.textContent = fmtRate(s.net.tx);
      netHistory.push(s.net.rx + s.net.tx);
      if (netHistory.length > HISTORY) netHistory.shift();
      drawNetChart();
    } else {
      if (netRx) netRx.textContent = "--";
      if (netTx) netTx.textContent = "--";
    }

    if (Array.isArray(s.disks)) renderDisks(s.disks);

    if (s.processes && procTableBody && procCount) {
      lastProcList = s.processes.list || [];
      lastProcRunning = s.processes.running || 0;
      lastProcAll = s.processes.all || 0;
      noteEndedProcesses();
      renderProcesses();
      renderOwnProcesses();
      if (sysField.procs) sysField.procs.textContent = `${lastProcRunning} em execução · ${lastProcAll} no total`;
    }

    if (s.uptime != null) {
      if (sysField.uptime) sysField.uptime.textContent = fmtUptimeFull(s.uptime);
      if (statusDot) {
        statusDot.title = `Sistema online · ${fmtUptime(s.uptime)}`;
        statusDot.classList.remove("busy");
      }
    }
  }

  // ------------------------------------------------------------------ //
  // Eventos da interface
  // ------------------------------------------------------------------ //

  if (procTableBody) {
    procTableBody.addEventListener("click", (ev) => {
      const btn = ev.target.closest("[data-kill-pid]");
      if (btn) killPid(Number(btn.dataset.killPid));
    });

    procTableBody.addEventListener("contextmenu", (ev) => {
      const tr = ev.target.closest("tr[data-pid]");
      if (!tr) return;
      ev.preventDefault();
      ev.stopPropagation();
      const pid = Number(tr.dataset.pid);
      const proc =
        lastProcList.find((p) => p.pid === pid) ||
        { pid, name: tr.dataset.name || String(pid), own: tr.classList.contains("own") };
      openProcCtx(proc, ev.clientX, ev.clientY);
    });
  }

  document.querySelectorAll("#proc-table th[data-sort]").forEach((th) => {
    th.addEventListener("click", () => {
      const key = th.dataset.sort;
      if (sortKey === key) {
        sortDir = -sortDir;
      } else {
        sortKey = key;
        sortDir = key === "pid" || key === "name" ? 1 : -1;
      }
      updateSortHeaders();
      renderProcesses();
    });
  });

  document.addEventListener("pointerdown", (ev) => {
    if (procCtx && !procCtx.contains(ev.target)) closeProcCtx();
  });
  document.addEventListener("scroll", closeProcCtx, true);
  let resizeTimer = null;
  window.addEventListener("resize", () => {
    closeProcCtx();
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(redrawCharts, 80);
  });
  document.addEventListener("keydown", (ev) => {
    if (ev.key !== "Escape") return;
    if (procCtx) closeProcCtx();
    else if (detailsOverlay && !detailsOverlay.classList.contains("hidden")) hideDetails();
  });

  if (procSearch) procSearch.addEventListener("input", renderProcesses);

  if (procKillBtn) {
    procKillBtn.addEventListener("click", () => {
      const pid = parseInt(procKillPid ? procKillPid.value : "", 10);
      if (Number.isInteger(pid)) {
        killPid(pid);
        if (procKillPid) procKillPid.value = "";
      }
    });
  }
  if (procKillPid) {
    procKillPid.addEventListener("keydown", (ev) => {
      ev.stopPropagation();
      if (ev.key === "Enter" && procKillBtn) procKillBtn.click();
    });
  }

  // Seletor de intervalo: controla a telemetria pesada no processo principal.
  if (procInterval && window.anymousdex.stats.setInterval) {
    let saved = null;
    try {
      saved = localStorage.getItem("anymousdex-proc-interval");
    } catch (err) {
      saved = null;
    }
    if (["1000", "2000", "5000"].includes(saved)) procInterval.value = saved;
    window.anymousdex.stats.setInterval(Number(procInterval.value));
    procInterval.addEventListener("change", () => {
      const ms = Number(procInterval.value);
      try {
        localStorage.setItem("anymousdex-proc-interval", String(ms));
      } catch (err) {
        /* sem localStorage */
      }
      window.anymousdex.stats.setInterval(ms);
    });
  }

  updateSortHeaders();

  window.anymousdex.stats.on(renderStats);

  window.anymousdex.stats.staticInfo().then((info) => {
    if (!info) return;
    if (info.cpuBrand && cpuBrand) cpuBrand.textContent = info.cpuBrand;
    if (cpuCores) cpuCores.textContent = info.cores ? `${info.cores} núcleos` : "-- núcleos";
    if (sysField.hostname) sysField.hostname.textContent = info.hostname || "--";
    if (sysField.os) sysField.os.textContent = info.distro || "--";
    if (sysField.arch) sysField.arch.textContent = info.arch || "--";
    if (sysField.cpu) {
      sysField.cpu.textContent = [info.cpuBrand, info.cores ? `${info.cores} núcleos` : ""].filter(Boolean).join(" · ") || "--";
    }
    if (sysField.user) sysField.user.textContent = [info.username, info.home].filter(Boolean).join(" · ") || "--";
    if (statusDot) statusDot.title = `${info.hostname || ""} · ${info.distro || ""}`.trim();
    document.title = `AnymousDEX — ${info.hostname || ""}`;
  });

  // Kernel e versão do app não vêm da telemetria: /proc e a API do sistema.
  if (window.anymousdex.files) {
    window.anymousdex.files
      .read("/proc/sys/kernel/osrelease")
      .then((k) => {
        if (k && k.content && sysField.kernel) sysField.kernel.textContent = k.content.trim();
      })
      .catch(() => {});
  }
  if (window.anymousdex.system && window.anymousdex.system.version) {
    window.anymousdex.system
      .version()
      .then((v) => {
        if (v && sysField.version) sysField.version.textContent = v;
      })
      .catch(() => {});
  }

  window.AnymousDEXTelemetry = { fmtBytes };
})();
