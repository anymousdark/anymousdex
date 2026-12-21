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
  const uptimeEl = $("uptime");
  const hostinfo = $("hostinfo");
  const statusDot = $("status-dot");
  const statusText = $("status-text");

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
    if (d) return `up ${d}d ${h}h`;
    if (h) return `up ${h}h ${m}m`;
    return `up ${m}m`;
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
    const accent = color || style.getPropertyValue("--accent").trim() || "#88c0d0";

    ctx.strokeStyle = accent;
    ctx.lineWidth = 1.5;
    ctx.shadowColor = accent;
    ctx.shadowBlur = 6;
    ctx.stroke();
    ctx.shadowBlur = 0;

    ctx.lineTo((data.length - 1) * step, h);
    ctx.lineTo(0, h);
    ctx.closePath();
    ctx.globalAlpha = 0.12;
    ctx.fillStyle = accent;
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  let coresInit = false;

  function renderCores(perCore) {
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
    if (s.cpu) {
      const load = Math.min(100, s.cpu.load || 0);
      cpuFill.style.width = `${load}%`;
      cpuPct.textContent = `${load.toFixed(0)}%`;
      cpuHistory.push(load);
      if (cpuHistory.length > HISTORY) cpuHistory.shift();
      drawSpark($("cpu-spark"), cpuHistory);
      if (Array.isArray(s.cpu.perCore)) renderCores(s.cpu.perCore);
    }

    if (s.temp != null) cpuTemp.textContent = `${Math.round(s.temp)}°C`;

    if (s.mem) {
      const used = s.mem.total - s.mem.available;
      const pct = s.mem.total ? (used / s.mem.total) * 100 : 0;
      ramFill.style.width = `${pct}%`;
      ramText.textContent = `${fmtBytes(used)} / ${fmtBytes(s.mem.total)}`;
      if (s.mem.swapTotal) {
        const sp = (s.mem.swapUsed / s.mem.swapTotal) * 100;
        swapFill.style.width = `${sp}%`;
        swapText.textContent = `swap ${fmtBytes(s.mem.swapUsed)} / ${fmtBytes(s.mem.swapTotal)}`;
      } else {
        swapFill.style.width = "0%";
        swapText.textContent = "swap desativada";
      }
    }

    if (s.net) {
      netIface.textContent = s.net.iface || "";
      netRx.textContent = fmtRate(s.net.rx);
      netTx.textContent = fmtRate(s.net.tx);
      netHistory.push(s.net.rx + s.net.tx);
      if (netHistory.length > HISTORY) netHistory.shift();
      drawSpark(
        $("net-spark"),
        netHistory,
        getComputedStyle(document.documentElement).getPropertyValue("--accent-2").trim() || undefined
      );
    } else {
      netRx.textContent = netTx.textContent = "--";
    }

    if (s.processes) {
      procCount.textContent = `${s.processes.running} rodando / ${s.processes.all}`;
      procTableBody.innerHTML = s.processes.list
        .map(
          (p) =>
            `<tr><td>${p.pid}</td><td>${escapeHtml(p.name)}</td><td class="num">${p.cpu.toFixed(1)}</td><td class="num">${p.mem.toFixed(1)}</td></tr>`
        )
        .join("");
    }

    if (s.uptime != null) uptimeEl.textContent = fmtUptime(s.uptime);

    if (s.uptime != null && statusText.textContent === "conectando…") {
      statusText.textContent = "online";
      statusDot.classList.remove("busy");
    }
  }

  window.anymousdex.stats.on(renderStats);

  window.anymousdex.stats.staticInfo().then((info) => {
    if (!info) return;
    if (info.cpuBrand) cpuBrand.textContent = info.cpuBrand;
    if (info.hostname) hostinfo.textContent = `${info.hostname} · ${info.distro}`;
    const startHost = document.getElementById("start-host");
    if (startHost && info.hostname) startHost.textContent = `${info.hostname} · ${info.distro}`;
    document.title = `AnymousDEX — ${info.hostname || ""}`;
  });

  window.AnymousDEXTelemetry = { fmtBytes };
})();
