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
  const swapFill = $("swap-fill");
  const swapText = $("swap-text");
  const netIface = $("net-iface");
  const netRx = $("net-rx");
  const netTx = $("net-tx");
  const procTableBody = document.querySelector("#proc-table tbody");
  const procCount = $("proc-count");
  const statusDot = $("status-dot");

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
      const used = s.mem.total - s.mem.available;
      const pct = s.mem.total ? (used / s.mem.total) * 100 : 0;
      if (ramFill) ramFill.style.width = `${pct}%`;
      if (ramText) ramText.textContent = `${fmtBytes(used)} / ${fmtBytes(s.mem.total)}`;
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
      lastProcRunning = s.processes.running;
      lastProcAll = s.processes.all;
      renderProcesses();
    }

    if (s.uptime != null && statusDot) {
      statusDot.title = `Sistema online · ${fmtUptime(s.uptime)}`;
      statusDot.classList.remove("busy");
    }
  }

  let lastProcList = [];
  let lastProcRunning = 0;
  let lastProcAll = 0;
  const procSearch = document.getElementById("proc-search");
  const procKillPid = document.getElementById("proc-kill-pid");
  const procKillBtn = document.getElementById("proc-kill");

  function renderProcesses() {
    if (!procTableBody) return;
    const q = (procSearch ? procSearch.value : "").trim().toLowerCase();
    const list = lastProcList.filter(
      (p) =>
        !q ||
        String(p.pid).includes(q) ||
        String(p.name).toLowerCase().includes(q) ||
        (p.own && "anymousdex".includes(q))
    );
    if (procCount) procCount.textContent = `${lastProcRunning} rodando / ${lastProcAll}`;
    procTableBody.innerHTML = list
      .map(
        (p) =>
          `<tr><td>${p.pid}</td><td>${escapeHtml(p.name)}${p.own ? ' <span class="dim">· AnymousDEX</span>' : ""}</td><td class="num">${Number(p.cpu).toFixed(1)}</td><td class="num">${Number(p.mem).toFixed(1)}</td><td class="proc-kill"><button data-kill-pid="${p.pid}" title="Finalizar processo"><svg class="ic"><use href="#icon-ui-close"/></svg></button></td></tr>`
      )
      .join("");
  }

  async function killPid(pid) {
    const res = await window.anymousdex.system.killProcess(pid);
    if (res && res.ok && window.AdexFlyouts) {
      window.AdexFlyouts.notify({ title: "Monitor do Sistema", body: `Processo ${pid} finalizado.`, icon: "icon-monitor" });
    } else if (res && res.error && window.AdexFlyouts) {
      window.AdexFlyouts.notify({ title: "Monitor do Sistema", body: res.error, icon: "icon-monitor" });
    }
  }

  if (procTableBody) {
    procTableBody.addEventListener("click", (ev) => {
      const btn = ev.target.closest("[data-kill-pid]");
      if (btn) killPid(Number(btn.dataset.killPid));
    });
  }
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
      if (ev.key === "Enter") procKillBtn.click();
    });
  }

  window.anymousdex.stats.on(renderStats);

  window.anymousdex.stats.staticInfo().then((info) => {
    if (!info) return;
    if (info.cpuBrand && cpuBrand) cpuBrand.textContent = info.cpuBrand;
    if (statusDot) statusDot.title = `${info.hostname || ""} · ${info.distro || ""}`.trim();
    document.title = `AnymousDEX — ${info.hostname || ""}`;
  });

  window.AnymousDEXTelemetry = { fmtBytes };
})();
