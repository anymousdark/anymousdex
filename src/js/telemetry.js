/* Atualiza os painéis de telemetria (CPU, RAM, rede, processos) vindos do main. */

(() => {
  const $ = (id) => document.getElementById(id);

  const cpuFill = $("cpu-fill");
  const cpuPct = $("cpu-pct");
  const cpuTemp = $("cpu-temp");
  const cpuBrand = $("cpu-brand");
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

  const cpuHistory = [];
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

  function drawSpark(canvas, data, color) {
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);
    if (data.length < 2) return;

    const max = Math.max(1, ...data);
    const step = w / (HISTORY - 1);

    ctx.beginPath();
    data.forEach((v, i) => {
      const x = i * step;
      const y = h - (v / max) * (h - 4) - 2;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });

    const style = getComputedStyle(document.documentElement);
    const accent = color || style.getPropertyValue("--accent").trim() || "#0078d4";

    ctx.strokeStyle = accent;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.lineTo((data.length - 1) * step, h);
    ctx.lineTo(0, h);
    ctx.closePath();
    ctx.globalAlpha = 0.14;
    ctx.fillStyle = accent;
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  let coresInit = false;

  function renderCores(perCore) {
    if (!coresBox) return;
    if (!coresInit) {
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
      const fill = coresBox.children[i]?.querySelector("i");
      if (fill) fill.style.width = `${Math.min(100, load)}%`;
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
      drawSpark($("cpu-spark"), cpuHistory);
      if (Array.isArray(s.cpu.perCore)) renderCores(s.cpu.perCore);
    }

    if (s.temp != null && cpuTemp) cpuTemp.textContent = `${Math.round(s.temp)}°C`;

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
      drawSpark(
        $("net-spark"),
        netHistory,
        getComputedStyle(document.documentElement).getPropertyValue("--accent-2").trim() || undefined
      );
    } else {
      if (netRx) netRx.textContent = "--";
      if (netTx) netTx.textContent = "--";
    }

    if (s.processes && procTableBody && procCount) {
      lastProcList = s.processes.list || [];
      lastProcRunning = s.processes.running || 0;
      lastProcAll = s.processes.all || 0;
      noteEndedProcesses();
      renderProcesses();
    }

    if (s.uptime != null && statusDot) {
      statusDot.title = `Sistema online · ${fmtUptime(s.uptime)}`;
      statusDot.classList.remove("busy");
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
  window.addEventListener("resize", closeProcCtx);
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
    if (statusDot) statusDot.title = `${info.hostname || ""} · ${info.distro || ""}`.trim();
    document.title = `AnymousDEX — ${info.hostname || ""}`;
  });

  window.AnymousDEXTelemetry = { fmtBytes };
})();
