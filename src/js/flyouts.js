/* Central de Ações, ações rápidas, notificações (toasts), calendário da bandeja,
   menus de energia/usuário, ícones ocultos e tela de bloqueio — estilo Windows 10. */

(() => {
  const $ = (id) => document.getElementById(id);

  // ------------------------------------------------------------------ //
  // Painéis flutuantes (somente um aberto por vez)
  // ------------------------------------------------------------------ //

  const PANELS = {
    actionCenter: { el: () => $("action-center"), btn: () => $("tray-bell") },
    network: { el: () => $("network-flyout"), btn: () => $("tray-net") },
    volume: { el: () => $("volume-flyout"), btn: () => $("tray-vol") },
    calendar: { el: () => $("calendar-flyout"), btn: () => $("tray-clock") },
    tray: { el: () => $("tray-menu"), btn: () => $("tray-chevron") },
    power: { el: () => $("power-menu"), btn: null },
    user: { el: () => $("user-menu"), btn: () => $("start-user") },
    clipboard: { el: () => $("clipboard-flyout"), btn: null },
  };

  let openPanel = null;
  let locked = false;
  let loginShown = false;
  let sysInfo = null;

  function closePanel(id) {
    const p = PANELS[id];
    if (!p) return;
    const el = p.el();
    if (el) el.classList.add("hidden");
    const btn = p.btn && p.btn();
    if (btn) btn.classList.remove("open");
    if (openPanel === id) openPanel = null;
  }

  function closeAll(except) {
    for (const id of Object.keys(PANELS)) {
      if (id !== except) closePanel(id);
    }
  }

  function togglePanel(id, force) {
    const p = PANELS[id];
    if (!p) return;
    const el = p.el();
    if (!el) return;
    const isOpen = !el.classList.contains("hidden") && openPanel === id;
    const show = force != null ? force : !isOpen;
    if (!show) {
      closePanel(id);
      return;
    }
    closeAll(id);
    if (id === "actionCenter") {
      markAllRead();
      renderQuickActions();
      renderNotifications();
    } else if (id === "calendar") {
      calView = new Date(calView.getFullYear(), calView.getMonth(), 1);
      renderCalendarFlyout();
    } else if (id === "tray") {
      populateTrayMenu();
    } else if (id === "clipboard") {
      refreshClipboardHistory();
    }
    el.classList.remove("hidden");
    const btn = p.btn && p.btn();
    if (btn) btn.classList.add("open");
    openPanel = id;
  }

  function toggleActionCenter(force) {
    togglePanel("actionCenter", force);
  }

  function toggleNetwork(force) {
    togglePanel("network", force);
    if (!$("network-flyout").classList.contains("hidden")) {
      loadWifiList();
      loadBtList();
    }
  }

  // ------------------------------------------------------------------ //
  // Redes Wi-Fi (nmcli)
  // ------------------------------------------------------------------ //

  async function loadWifiList() {
    const box = $("wifi-list");
    if (!box || !window.anymousdex.hardware || !window.anymousdex.hardware.wifiList) return;
    box.innerHTML = '<div class="wifi-empty">Procurando redes…</div>';
    let res = null;
    try {
      res = await window.anymousdex.hardware.wifiList();
    } catch (err) {
      res = { error: err.message };
    }
    if (!res || res.error) {
      box.innerHTML = `<div class="wifi-empty">${escapeHtml((res && res.error) || "sem redes")}</div>`;
      return;
    }
    renderWifiList(res.items || []);
  }

  async function loadBtList() {
    const box = $("bt-list");
    if (!box || !window.anymousdex.hardware || !window.anymousdex.hardware.btList) return;
    box.innerHTML = '<div class="wifi-empty">Procurando dispositivos…</div>';
    let res = null;
    try {
      res = await window.anymousdex.hardware.btList();
    } catch (err) {
      res = { error: err.message };
    }
    if (!res || res.error) {
      box.innerHTML = `<div class="wifi-empty">${escapeHtml((res && res.error) || "sem Bluetooth")}</div>`;
      return;
    }
    const power = $("nf-bt");
    if (power) power.checked = Boolean(res.enabled);
    if (!res.items.length) {
      box.innerHTML = '<div class="wifi-empty">Nenhum dispositivo emparelhado.</div>';
      return;
    }
    box.innerHTML = "";
    for (const dev of res.items) {
      const row = document.createElement("div");
      row.className = "bt-item" + (dev.connected ? " connected" : "");
      row.innerHTML = `<svg class="ic"><use href="#icon-bluetooth"/></svg><span class="wifi-ssid">${escapeHtml(dev.name)}</span><span class="wifi-signal">${dev.connected ? "conectado" : ""}</span>`;
      row.addEventListener("click", async () => {
        const action = dev.connected ? "disconnect" : "connect";
        const r = await window.anymousdex.hardware.btAction({ address: dev.address, action });
        if (r && r.ok) {
          notify({ title: "Bluetooth", body: `${dev.name}: ${action === "connect" ? "conectando…" : "desconectado"}`, icon: "icon-bluetooth" });
          loadBtList();
        } else {
          notify({ title: "Bluetooth", body: (r && r.error) || "falha no Bluetooth", icon: "icon-bluetooth" });
        }
      });
      box.appendChild(row);
    }
  }

  function connectWifi(ssid, password, saved) {
    window.anymousdex.hardware.wifiConnect({ ssid, password, saved }).then((res) => {
      if (res && res.ok) {
        notify({ title: "Wi-Fi", body: `Conectado a ${ssid}.`, icon: "icon-wifi" });
        loadWifiList();
      } else {
        notify({ title: "Wi-Fi", body: (res && res.error) || "falha ao conectar", icon: "icon-wifi-off" });
      }
    });
  }

  function renderWifiList(items) {
    const box = $("wifi-list");
    if (!box) return;
    const nfWifi = $("nf-wifi");
    if (nfWifi) nfWifi.checked = Boolean(quick.wifi);
    if (!items.length) {
      box.innerHTML = '<div class="wifi-empty">Nenhuma rede encontrada.</div>';
      return;
    }
    box.innerHTML = "";
    for (const net of items) {
      const row = document.createElement("div");
      row.className = "wifi-item" + (net.connected ? " connected" : "");
      row.innerHTML = `<svg class="ic"><use href="#icon-wifi"/></svg><span class="wifi-ssid">${escapeHtml(net.ssid)}</span>${net.saved ? '<span class="wifi-saved">salva</span>' : ""}${net.security ? '<svg class="ic wifi-lock"><use href="#icon-lock"/></svg>' : ""}<span class="wifi-signal">${net.signal}%</span>`;
      row.addEventListener("click", () => {
        if (net.connected) return;
        if (net.saved) {
          connectWifi(net.ssid, "", true);
          return;
        }
        if (net.security) {
          row.innerHTML = `<svg class="ic"><use href="#icon-wifi"/></svg><input class="wifi-pass" type="password" placeholder="Senha de ${escapeHtml(net.ssid)}" /><button class="wifi-ok tbtn">Conectar</button>`;
          const input = row.querySelector("input");
          input.focus();
          const go = () => connectWifi(net.ssid, input.value);
          row.querySelector(".wifi-ok").addEventListener("click", go);
          input.addEventListener("keydown", (ev) => {
            ev.stopPropagation();
            if (ev.key === "Enter") go();
          });
          return;
        }
        connectWifi(net.ssid, "");
      });
      box.appendChild(row);
    }
  }

  // ------------------------------------------------------------------ //
  // Ações rápidas
  // ------------------------------------------------------------------ //

  const QUICK_DEFAULT = {
    wifi: true,
    bluetooth: false,
    plane: false,
    hotspot: false,
    night: false,
    location: true,
    accessibility: false,
    project: false,
    dnd: false,
  };

  const QUICK_ACTIONS = [
    { id: "wifi", label: "Wi-Fi", icon: "icon-wifi" },
    { id: "bluetooth", label: "Bluetooth", icon: "icon-bluetooth" },
    { id: "plane", label: "Modo avião", icon: "icon-plane" },
    { id: "hotspot", label: "Rede móvel", icon: "icon-hotspot" },
    { id: "night", label: "Modo noturno", icon: "icon-night" },
    { id: "location", label: "Localização", icon: "icon-location" },
    { id: "accessibility", label: "Acessibilidade", icon: "icon-accessibility" },
    { id: "project", label: "Projetar", icon: "icon-project" },
    { id: "dnd", label: "Não perturbe", icon: "icon-bell" },
  ];

  let quick = loadQuick();

  function loadQuick() {
    try {
      const saved = JSON.parse(localStorage.getItem("anymousdex-quick-actions") || "null");
      if (saved && typeof saved === "object") return { ...QUICK_DEFAULT, ...saved };
    } catch (err) {
      /* usa padrões */
    }
    return { ...QUICK_DEFAULT };
  }

  function persistQuick() {
    localStorage.setItem("anymousdex-quick-actions", JSON.stringify(quick));
  }

  function applyQuickEffects() {
    document.body.classList.toggle("night-light", Boolean(quick.night));
    const netBtn = $("tray-net");
    if (netBtn) {
      const use = netBtn.querySelector("use");
      if (use) {
        use.setAttribute("href", quick.plane ? "#icon-plane" : quick.wifi ? "#icon-wifi" : "#icon-wifi-off");
      }
      const bellBtn = $("tray-bell");
      if (bellBtn) {
        bellBtn.classList.toggle("dnd", Boolean(quick.dnd));
        bellBtn.title = quick.dnd ? "Não perturbe ativado" : "Notificações";
      }
      netBtn.title = quick.plane
        ? "Rede: modo avião"
        : quick.wifi
          ? wifiSsid
            ? `Rede: Wi-Fi ${wifiSsid}`
            : "Rede: Wi-Fi ligado"
          : "Rede: sem conexão";
    }
  }

  function renderQuickActions() {
    const grid = $("quick-actions");
    if (!grid) return;
    grid.innerHTML = "";
    for (const qa of QUICK_ACTIONS) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "qa-tile" + (quick[qa.id] ? " active" : "");
      btn.dataset.qa = qa.id;
      btn.setAttribute("aria-pressed", quick[qa.id] ? "true" : "false");
      btn.title = `${qa.label}: ${quick[qa.id] ? "ativado" : "desativado"}`;
      btn.innerHTML = `<svg class="ic"><use href="#${qa.icon}"/></svg><span>${qa.label}</span>`;
      btn.addEventListener("click", () => toggleQuickAction(qa.id));
      grid.appendChild(btn);
    }
  }

  async function toggleQuickAction(id) {
    if (!(id in QUICK_DEFAULT)) return;
    const next = !quick[id];
    quick[id] = next;

    if (id === "plane" && next) {
      quick.wifi = false;
      quick.bluetooth = false;
      quick.hotspot = false;
    }
    if ((id === "wifi" || id === "bluetooth" || id === "hotspot") && next) {
      quick.plane = false;
    }

    persistQuick();
    applyQuickEffects();
    renderQuickActions();

    if (hasHardware()) {
      if (id === "wifi") {
        const res = await window.anymousdex.hardware.wifi(quick.wifi);
        if (res) {
          quick.wifi = Boolean(res.enabled);
          persistQuick();
          applyQuickEffects();
          renderQuickActions();
        }
      } else if (id === "plane") {
        await window.anymousdex.hardware.wifi(!next);
        if (next) await window.anymousdex.hardware.btPower(false);
      } else if (id === "bluetooth") {
        const res = await window.anymousdex.hardware.btPower(quick.bluetooth);
        if (res) {
          quick.bluetooth = Boolean(res.enabled);
          persistQuick();
          applyQuickEffects();
          renderQuickActions();
        }
      }
    }

    const labels = {
      plane: ["Modo avião", next ? "Modo avião ativado. Wi-Fi e Bluetooth foram desligados." : "Modo avião desativado."],
      night: ["Modo noturno", next ? "Modo noturno ativado. A luz azul foi reduzida." : "Modo noturno desativado."],
      project: ["Projeção", next ? "Tela duplicada neste computador." : "Projeção encerrada."],
      dnd: ["Não perturbe", next ? "Notificações silenciadas." : "Notificações ativadas."],
    };
    if (labels[id]) {
      notify({ title: labels[id][0], body: labels[id][1], icon: id === "night" ? "icon-night" : id === "plane" ? "icon-plane" : "icon-project" });
    }
  }

  // ------------------------------------------------------------------ //
  // Notificações (central de ações + toasts)
  // ------------------------------------------------------------------ //

  const notifications = [];
  let nextNotifId = 1;

  function fmtNotifTime(date) {
    const diff = Date.now() - date.getTime();
    if (diff < 60000) return "agora";
    return date.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
  }

  function updateBadge() {
    const badge = $("bell-badge");
    if (!badge) return;
    const unread = notifications.filter((n) => !n.read).length;
    badge.textContent = unread > 9 ? "9+" : String(unread);
    badge.classList.toggle("hidden", unread === 0);
  }

  function renderNotifications() {
    const list = $("ac-notif-list");
    if (!list) return;
    if (!notifications.length) {
      list.innerHTML = `<div class="ac-empty">Sem notificações</div>`;
    } else {
      list.innerHTML = notifications
        .map(
          (n) => `<div class="ac-notif" data-id="${n.id}">
            <svg class="ic"><use href="#${n.icon || "icon-bell"}"/></svg>
            <div class="ac-notif-main">
              <div class="ac-notif-title">${escapeHtml(n.title)}</div>
              <div class="ac-notif-body">${escapeHtml(n.body)}</div>
              <div class="ac-notif-time">${fmtNotifTime(n.time)}</div>
            </div>
            <button class="ac-notif-close" data-close="${n.id}" title="Dispensar"><svg class="ic"><use href="#icon-ui-close"/></svg></button>
          </div>`
        )
        .join("");
    }
    updateBadge();
  }

  function escapeHtml(str) {
    return String(str).replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
  }

  function markAllRead() {
    let changed = false;
    for (const n of notifications) {
      if (!n.read) {
        n.read = true;
        changed = true;
      }
    }
    if (changed) updateBadge();
  }

  function notify(opts) {
    const item = {
      id: nextNotifId++,
      title: opts.title || "Notificação",
      body: opts.body || "",
      icon: opts.icon || "icon-bell",
      time: new Date(),
      read: false,
    };
    notifications.unshift(item);
    if (notifications.length > 30) notifications.length = 30;
    renderNotifications();
    if (!opts.silent && !quick.dnd) showToast(item);
    return item.id;
  }

  function showToast(item) {
    const stack = $("toast-stack");
    if (!stack) return;
    const toast = document.createElement("div");
    toast.className = "toast";
    toast.dataset.id = item.id;
    toast.innerHTML = `<div class="toast-ic"><svg class="ic"><use href="#${item.icon}"/></svg></div>
      <div class="toast-main"><b>${escapeHtml(item.title)}</b><span>${escapeHtml(item.body)}</span></div>
      <button class="toast-close" title="Dispensar"><svg class="ic"><use href="#icon-ui-close"/></svg></button>`;
    const dismiss = () => {
      if (!toast.isConnected) return;
      toast.classList.add("out");
      setTimeout(() => toast.remove(), 220);
    };
    toast.querySelector(".toast-close").addEventListener("click", (ev) => {
      ev.stopPropagation();
      dismiss();
    });
    toast.addEventListener("click", () => {
      dismiss();
      togglePanel("actionCenter", true);
    });
    stack.appendChild(toast);
    while (stack.children.length > 3) stack.firstElementChild.remove();
    setTimeout(dismiss, 5200);
  }

  // ------------------------------------------------------------------ //
  // Calendário / relógio da bandeja
  // ------------------------------------------------------------------ //

  let calView = new Date();
  let calSelected = null;

  function isoDay(d) {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  }

  function calEvents(dayKey) {
    return window.AdexCalendar && window.AdexCalendar.eventsFor ? window.AdexCalendar.eventsFor(dayKey) : [];
  }

  function sameDay(a, b) {
    return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
  }

  function renderCalendarFlyout() {
    const timeEl = $("cf-time");
    const dateEl = $("cf-date");
    const titleEl = $("cf-title");
    const grid = $("cf-grid");
    if (!grid) return;
    const now = new Date();
    if (timeEl) timeEl.textContent = now.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
    if (dateEl) {
      dateEl.textContent = now.toLocaleDateString("pt-BR", {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric",
      });
    }
    if (titleEl) {
      titleEl.textContent = calView.toLocaleDateString("pt-BR", { month: "long", year: "numeric" });
    }

    const year = calView.getFullYear();
    const month = calView.getMonth();
    const first = new Date(year, month, 1);
    const startOffset = first.getDay();
    const start = new Date(year, month, 1 - startOffset);
    const frag = [];
    for (let i = 0; i < 42; i++) {
      const d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
      const muted = d.getMonth() !== month;
      const classes = ["cf-day"];
      if (muted) classes.push("muted");
      if (sameDay(d, now)) classes.push("today");
      if (calSelected && sameDay(d, calSelected)) classes.push("selected");
      const key = isoDay(d);
      const dayEvents = calEvents(key);
      if (dayEvents.length) classes.push("has-events");
      const label = d.toLocaleDateString("pt-BR", { day: "numeric", month: "long" });
      const aria = dayEvents.length ? `${label}, ${dayEvents.length} ${dayEvents.length === 1 ? "evento" : "eventos"}` : label;
      const dot = dayEvents.length
        ? `<span class="cf-dot" style="--dot:${escapeHtml(dayEvents[0].color || "#0078d7")}" aria-hidden="true"></span>`
        : "";
      frag.push(`<button class="${classes.join(" ")}" data-date="${key}" aria-label="${escapeHtml(aria)}">${d.getDate()}${dot}</button>`);
    }
    grid.innerHTML = frag.join("");

    const events = document.querySelector("#calendar-flyout .cf-events");
    if (events) {
      const target = calSelected || now;
      const key = isoDay(target);
      const list = calEvents(key);
      const label = target.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });
      if (!list.length) {
        events.innerHTML = `<svg class="ic"><use href="#icon-calendar"/></svg>
          <div><b>Nenhum evento em ${label}</b><span>Você está em dia.</span></div>`;
      } else {
        const done = list.filter((ev) => ev.done).length;
        const plural = list.length === 1 ? "evento" : "eventos";
        events.innerHTML = `<svg class="ic"><use href="#icon-calendar"/></svg>
          <div class="cf-ev-wrap">
            <b>${list.length} ${plural} em ${label}${done ? ` · ${done} concluído${done === 1 ? "" : "s"}` : ""}</b>
            <ul class="cf-ev-list">
              ${list
                .map(
                  (ev) => `<li class="cf-ev${ev.done ? " done" : ""}">
                    <span class="cf-ev-dot" style="--dot:${escapeHtml(ev.color || "#0078d7")}" aria-hidden="true"></span>
                    <span class="cf-ev-time">${ev.time || "dia todo"}</span>
                    <span class="cf-ev-title">${escapeHtml(ev.title)}</span>
                  </li>`
                )
                .join("")}
            </ul>
            <button type="button" class="cf-ev-new" id="cf-new-from-flyout">Novo evento</button>
          </div>`;
        const newBtn = document.getElementById("cf-new-from-flyout");
        if (newBtn) {
          newBtn.addEventListener("click", () => {
            togglePanel("calendar", false);
            if (window.AdexDesktop) window.AdexDesktop.openApp("calendar");
            if (window.AdexCalendar) window.AdexCalendar.startNewEvent(key);
          });
        }
      }
    }
  }

  function openDay(dateStr) {
    const [y, m, d] = dateStr.split("-").map((n) => parseInt(n, 10));
    const picked = new Date(y, m - 1, d);
    calSelected = picked;
    if (picked.getMonth() !== calView.getMonth() || picked.getFullYear() !== calView.getFullYear()) {
      calView = new Date(picked.getFullYear(), picked.getMonth(), 1);
    }
    renderCalendarFlyout();
  }

  document.addEventListener("adex-calendar-changed", () => {
    if (openPanel === "calendar") renderCalendarFlyout();
  });

  // ------------------------------------------------------------------ //
  // Bandeja: menu de ícones ocultos, volume, rede
  // ------------------------------------------------------------------ //

  let muted = localStorage.getItem("anymousdex-volume-muted") === "1";
  let volumePercent = Number(localStorage.getItem("anymousdex-volume-percent")) || 100;
  let wifiSsid = "";
  let volumeTimer = null;
  const hasHardware = () => Boolean(window.anymousdex && window.anymousdex.hardware);

  function syncVolumeUi() {
    const slider = $("ac-volume");
    if (slider && document.activeElement !== slider) slider.value = volumePercent;
    const val = $("ac-volume-val");
    if (val) val.textContent = `${volumePercent}%`;
  }

  function applyMuted() {
    const btn = $("tray-vol");
    if (btn) {
      const use = btn.querySelector("use");
      if (use) use.setAttribute("href", muted ? "#icon-volume-mute" : "#icon-volume");
      btn.title = muted ? "Volume: mudo" : "Volume";
      btn.classList.toggle("muted", muted);
    }
    const menuUse = document.querySelector('.tray-menu-icons [data-tray-action="vol"] use');
    if (menuUse) menuUse.setAttribute("href", muted ? "#icon-volume-mute" : "#icon-volume");
    const acUse = document.querySelector("#ac-vol-icon use");
    if (acUse) acUse.setAttribute("href", muted || volumePercent === 0 ? "#icon-volume-mute" : "#icon-volume");
  }

  async function toggleMute() {
    if (hasHardware()) {
      const res = await window.anymousdex.hardware.volume({ action: "mute" });
      if (res) {
        muted = Boolean(res.muted);
        if (res.percent != null) volumePercent = res.percent;
        localStorage.setItem("anymousdex-volume-muted", muted ? "1" : "0");
        localStorage.setItem("anymousdex-volume-percent", String(volumePercent));
        syncVolumeUi();
        applyMuted();
        if (muted) showToast({ id: 0, title: "Volume", body: "Som silenciado.", icon: "icon-volume-mute" });
        return;
      }
    }
    muted = !muted;
    localStorage.setItem("anymousdex-volume-muted", muted ? "1" : "0");
    applyMuted();
    if (muted) showToast({ id: 0, title: "Volume", body: "Som silenciado.", icon: "icon-volume-mute" });
  }

  async function refreshHardware() {
    if (!hasHardware()) return;
    try {
      const hw = await window.anymousdex.hardware.status();
      if (hw.volume) {
        muted = Boolean(hw.volume.muted);
        if (hw.volume.percent != null) volumePercent = hw.volume.percent;
        localStorage.setItem("anymousdex-volume-muted", muted ? "1" : "0");
        localStorage.setItem("anymousdex-volume-percent", String(volumePercent));
        syncVolumeUi();
        applyMuted();
        const slider = $("vol-slider");
        if (slider && document.activeElement !== slider) slider.value = volumePercent;
        const label = $("vol-percent");
        if (label) label.textContent = `${volumePercent}%`;
      }
      if (window.anymousdex.hardware.brightness) {
        const br = await window.anymousdex.hardware.brightness("get");
        const slider = $("ac-brightness");
        const label = $("ac-brightness-val");
        if (br && br.percent != null) {
          if (slider && document.activeElement !== slider) slider.value = br.percent;
          if (label) label.textContent = `${br.percent}%`;
        }
      }
      if (hw.wifi) {
        quick.wifi = Boolean(hw.wifi.enabled);
        wifiSsid = hw.wifi.ssid || "";
        applyQuickEffects();
        renderQuickActions();
        const uptime = $("tray-uptime");
        if (uptime) {
          uptime.textContent = hw.wifi.enabled
            ? wifiSsid
              ? `Wi-Fi: ${wifiSsid}`
              : "Wi-Fi ligado"
            : "Wi-Fi desligado";
        }
      }
    } catch (err) {
      /* sem integração disponível */
    }
  }

  function populateTrayMenu() {
    const host = $("tray-host");
    const uptime = $("tray-uptime");
    const distro = $("tray-distro");
    if (host) host.textContent = sysInfo && sysInfo.hostname ? sysInfo.hostname : "Este computador";
    if (uptime) uptime.textContent = "Sistema online";
    if (distro) distro.textContent = sysInfo ? [sysInfo.distro, sysInfo.arch].filter(Boolean).join(" · ") : "";
  }

  // ------------------------------------------------------------------ //
  // Menu de energia e menu do usuário
  // ------------------------------------------------------------------ //

  function buildPowerMenu() {
    const menu = $("power-menu");
    if (!menu) return;
    menu.innerHTML = `
      <button class="fm-item" data-power="logout"><svg class="ic"><use href="#icon-signout"/></svg><span>Sair</span></button>
      <button class="fm-item" data-power="sleep"><svg class="ic"><use href="#icon-sleep"/></svg><span>Suspender</span></button>
      <button class="fm-item" data-power="shutdown"><svg class="ic"><use href="#icon-power"/></svg><span>Desligar</span></button>
      <button class="fm-item" data-power="restart"><svg class="ic"><use href="#icon-restart"/></svg><span>Reiniciar</span></button>`;
    for (const btn of menu.querySelectorAll(".fm-item")) {
      btn.addEventListener("click", async () => {
        const action = btn.dataset.power;
        closeAll();
        if (action === "logout") {
          window.anymousdex.window.close();
          return;
        }
        if (window.anymousdex.system) {
          const map = { sleep: "suspend", shutdown: "poweroff", restart: "reboot" };
          const res = await window.anymousdex.system.power(map[action]);
          if (res && res.error) {
            notify({ title: "Energia", body: `Não foi possível: ${res.error}`, icon: "icon-power" });
          }
          return;
        }
        if (action === "sleep") window.anymousdex.window.minimize();
        else if (action === "shutdown") window.anymousdex.window.close();
        else if (action === "restart") window.anymousdex.app.relaunch();
      });
    }
  }

  function togglePowerMenu() {
    if (window.AdexDesktop) window.AdexDesktop.toggleStart(false);
    buildPowerMenu();
    togglePanel("power");
  }

  function buildUserMenu() {
    const menu = $("user-menu");
    if (!menu) return;
    const name = sysInfo && sysInfo.username ? sysInfo.username : "Usuário";
    const initial = name.slice(0, 1).toUpperCase();
    menu.innerHTML = `
      <div class="um-head">
        <span class="um-avatar">${escapeHtml(initial)}</span>
        <div><b>${escapeHtml(name)}</b><span>${escapeHtml((sysInfo && sysInfo.hostname) || "Conta local")}</span></div>
      </div>
      <div class="fm-sep"></div>
      <button class="fm-item" data-user="settings"><svg class="ic"><use href="#icon-rail-gear"/></svg><span>Configurações</span></button>
      <button class="fm-item" data-user="lock"><svg class="ic"><use href="#icon-lock"/></svg><span>Bloquear</span></button>
      <button class="fm-item" data-user="signout"><svg class="ic"><use href="#icon-signout"/></svg><span>Sair</span></button>`;
    for (const btn of menu.querySelectorAll(".fm-item")) {
      btn.addEventListener("click", () => {
        const action = btn.dataset.user;
        closeAll();
        if (action === "settings") {
          if (window.AdexDesktop) window.AdexDesktop.openApp("settings");
        } else if (action === "lock") {
          lock();
        } else if (action === "signout") {
          window.anymousdex.window.close();
        }
      });
    }
  }

  function toggleUserMenu() {
    toggleStartSafe(false);
    buildUserMenu();
    togglePanel("user");
  }

  function toggleStartSafe(force) {
    if (window.AdexDesktop && window.AdexDesktop.toggleStart) window.AdexDesktop.toggleStart(force);
  }

  // ------------------------------------------------------------------ //
  // Tela de bloqueio / login
  // ------------------------------------------------------------------ //

  function updateLockClock() {
    const timeEl = $("lock-time");
    const dateEl = $("lock-date");
    if (!timeEl || !dateEl) return;
    const now = new Date();
    timeEl.textContent = now.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
    dateEl.textContent = now.toLocaleDateString("pt-BR", {
      weekday: "long",
      day: "numeric",
      month: "long",
    });
  }

  function showLogin() {
    if (!locked || loginShown) return;
    loginShown = true;
    const login = $("lock-login");
    if (login) login.classList.remove("hidden");
    const screen = $("lock-screen");
    if (screen) screen.classList.add("login-shown");
    const pass = $("lock-pass");
    if (pass) {
      pass.value = "";
      setTimeout(() => pass.focus(), 30);
    }
  }

  function lock() {
    if (locked) return;
    closeAll();
    toggleStartSafe(false);
    if (window.AdexDesktop && window.AdexDesktop.toggleTaskView) window.AdexDesktop.toggleTaskView(false);
    locked = true;
    loginShown = false;
    document.body.classList.add("locked");
    const ls = $("lock-screen");
    if (!ls) return;
    const wall =
      window.AdexWallpapers && window.AdexSettings ? window.AdexWallpapers.resolve(window.AdexSettings.get("wallpaper")) : null;
    ls.style.backgroundImage = wall ? `url("${wall}")` : "";
    const login = $("lock-login");
    if (login) login.classList.add("hidden");
    ls.classList.remove("login-shown");
    ls.classList.remove("hidden");
    updateLockClock();
    const pass = $("lock-pass");
    if (pass) pass.value = "";
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
  }

  function unlock() {
    if (!locked) return;
    locked = false;
    loginShown = false;
    document.body.classList.remove("locked");
    const ls = $("lock-screen");
    if (ls) {
      ls.classList.add("hidden");
      ls.classList.remove("login-shown");
    }
    const login = $("lock-login");
    if (login) login.classList.add("hidden");
    const pass = $("lock-pass");
    if (pass) pass.value = "";
  }

  // ------------------------------------------------------------------ //
  // Info do sistema (nome de usuário, host etc.)
  // ------------------------------------------------------------------ //

  function applySysInfo(info) {
    if (!info) return;
    sysInfo = info;
    const name = info.username || "Usuário";
    const initial = name.slice(0, 1).toUpperCase();
    const railAvatar = $("rail-avatar");
    if (railAvatar) railAvatar.textContent = initial;
    const lockAvatar = $("lock-avatar");
    if (lockAvatar) lockAvatar.textContent = initial;
    const lockUser = $("lock-user");
    if (lockUser) lockUser.textContent = name;
    const startUser = $("start-user");
    if (startUser) startUser.title = `${name} · ${info.hostname || ""}`.trim();
    populateTrayMenu();
  }

  async function loadSysInfo() {
    try {
      const info = await window.anymousdex.stats.staticInfo();
      applySysInfo(info);
    } catch (err) {
      /* ignora */
    }
  }

  // ------------------------------------------------------------------ //
  // Eventos
  // ------------------------------------------------------------------ //

  const trayBell = $("tray-bell");
  if (trayBell) trayBell.addEventListener("click", () => toggleActionCenter());

  const trayClock = $("tray-clock");
  if (trayClock) trayClock.addEventListener("click", () => togglePanel("calendar"));

  const trayChevron = $("tray-chevron");
  if (trayChevron) trayChevron.addEventListener("click", () => togglePanel("tray"));

  const trayNet = $("tray-net");
  if (trayNet) trayNet.addEventListener("click", () => toggleNetwork(true));

  const trayVol = $("tray-vol");
  if (trayVol) {
    trayVol.addEventListener("click", () => {
      togglePanel("volume");
      const slider = $("vol-slider");
      if (slider) slider.value = volumePercent;
      const label = $("vol-percent");
      if (label) label.textContent = `${volumePercent}%`;
    });
    trayVol.addEventListener(
      "wheel",
      async (ev) => {
        ev.preventDefault();
        if (!window.anymousdex.hardware) return;
        const res = await window.anymousdex.hardware.volume({ action: ev.deltaY < 0 ? "up" : "down" });
        if (res) {
          muted = Boolean(res.muted);
          if (res.percent != null) volumePercent = res.percent;
          syncVolumeUi();
          applyMuted();
        }
      },
      { passive: false }
    );
  }

  const volFlyoutSlider = $("vol-slider");
  let volTimer = null;
  if (volFlyoutSlider) {
    volFlyoutSlider.addEventListener("input", () => {
      const label = $("vol-percent");
      if (label) label.textContent = `${volFlyoutSlider.value}%`;
      clearTimeout(volTimer);
      volTimer = setTimeout(async () => {
        if (!window.anymousdex.hardware) return;
        const res = await window.anymousdex.hardware.volume({ action: "set", value: Number(volFlyoutSlider.value) / 100 });
        if (res) {
          muted = Boolean(res.muted);
          if (res.percent != null) volumePercent = res.percent;
          syncVolumeUi();
          applyMuted();
        }
      }, 120);
    });
  }
  const volMuteBtn = $("vol-mute");
  if (volMuteBtn) volMuteBtn.addEventListener("click", toggleMute);

  const wifiRefresh = $("wifi-refresh");
  if (wifiRefresh) wifiRefresh.addEventListener("click", loadWifiList);
  const btRefresh = $("bt-refresh");
  if (btRefresh) btRefresh.addEventListener("click", loadBtList);

  for (const tab of document.querySelectorAll(".nf-tab")) {
    tab.addEventListener("click", () => {
      for (const t of document.querySelectorAll(".nf-tab")) t.classList.toggle("active", t === tab);
      for (const panel of document.querySelectorAll(".nf-panel")) {
        panel.classList.toggle("hidden", panel.dataset.nfPanel !== tab.dataset.nfTab);
      }
    });
  }

  const nfWifi = $("nf-wifi");
  if (nfWifi) {
    nfWifi.addEventListener("change", async () => {
      if (window.anymousdex.hardware) {
        await window.anymousdex.hardware.wifi(nfWifi.checked);
        loadWifiList();
      }
    });
  }
  const nfBt = $("nf-bt");
  if (nfBt) {
    nfBt.addEventListener("change", async () => {
      if (window.anymousdex.hardware) {
        const res = await window.anymousdex.hardware.btPower(nfBt.checked);
        nfBt.checked = Boolean(res && res.enabled);
        loadBtList();
      }
    });
  }

  const trayMenuIcons = document.querySelector(".tray-menu-icons");
  if (trayMenuIcons) {
    trayMenuIcons.addEventListener("click", (ev) => {
      const btn = ev.target.closest("[data-tray-action]");
      if (!btn) return;
      const action = btn.dataset.trayAction;
      if (action === "net") {
        toggleNetwork(true);
      } else if (action === "vol") {
        toggleMute();
      } else if (action === "security") {
        closeAll();
        if (window.AdexDesktop) window.AdexDesktop.openApp("settings");
      } else if (action === "power") {
        closeAll();
        togglePowerMenu();
      }
    });
  }

  const acClear = $("ac-clear-all");
  if (acClear) {
    acClear.addEventListener("click", () => {
      notifications.length = 0;
      renderNotifications();
    });
  }

  const notifList = $("ac-notif-list");
  if (notifList) {
    notifList.addEventListener("click", (ev) => {
      const closeBtn = ev.target.closest(".ac-notif-close");
      if (!closeBtn) return;
      const id = parseInt(closeBtn.dataset.close, 10);
      const idx = notifications.findIndex((n) => n.id === id);
      if (idx >= 0) notifications.splice(idx, 1);
      renderNotifications();
    });
  }

  const cfGrid = $("cf-grid");
  if (cfGrid) {
    cfGrid.addEventListener("click", (ev) => {
      const btn = ev.target.closest(".cf-day");
      if (btn) openDay(btn.dataset.date);
    });
  }
  const cfPrev = $("cf-prev");
  if (cfPrev) {
    cfPrev.addEventListener("click", () => {
      calView = new Date(calView.getFullYear(), calView.getMonth() - 1, 1);
      renderCalendarFlyout();
    });
  }
  const cfNext = $("cf-next");
  if (cfNext) {
    cfNext.addEventListener("click", () => {
      calView = new Date(calView.getFullYear(), calView.getMonth() + 1, 1);
      renderCalendarFlyout();
    });
  }
  const cfToday = $("cf-today");
  if (cfToday) {
    cfToday.addEventListener("click", () => {
      const now = new Date();
      calView = new Date(now.getFullYear(), now.getMonth(), 1);
      calSelected = now;
      renderCalendarFlyout();
    });
  }

  // ------------------------------------------------------------------ //
  // Histórico da área de transferência (Win+V)
  // ------------------------------------------------------------------ //

  let clipItems = [];
  let clipActive = 0;

  function clipboardApi() {
    return (window.anymousdex && window.anymousdex.clipboard) || null;
  }

  function clipRelativeTime(ts) {
    const secs = Math.max(0, Math.round((Date.now() - Number(ts || 0)) / 1000));
    if (secs < 60) return "agora";
    const mins = Math.floor(secs / 60);
    if (mins < 60) return `há ${mins} min`;
    const hours = Math.floor(mins / 60);
    if (hours < 24) return `há ${hours} h`;
    return `há ${Math.floor(hours / 24)} d`;
  }

  function renderClipboardHistory() {
    const list = $("cb-list");
    if (!list) return;
    const clearBtn = $("cb-clear");
    if (clearBtn) clearBtn.disabled = clipItems.length === 0;
    if (!clipItems.length) {
      list.innerHTML = '<div class="cb-empty">Nada copiado ainda.</div>';
      return;
    }
    list.innerHTML = "";
    clipItems.forEach((item, idx) => {
      const row = document.createElement("div");
      row.className = "cb-item" + (idx === clipActive ? " active" : "");
      row.dataset.id = String(item.id);
      row.title = item.text;
      row.setAttribute("role", "option");
      row.setAttribute("aria-selected", idx === clipActive ? "true" : "false");

      const text = document.createElement("div");
      text.className = "cb-text";
      text.textContent = item.text;

      const meta = document.createElement("div");
      meta.className = "cb-meta";
      const time = document.createElement("span");
      time.className = "cb-time";
      time.textContent = clipRelativeTime(item.time);
      const remove = document.createElement("button");
      remove.type = "button";
      remove.className = "cb-remove";
      remove.dataset.remove = String(item.id);
      remove.title = "Remover do histórico";
      remove.innerHTML = '<svg class="ic"><use href="#icon-ui-close"/></svg>';
      meta.appendChild(time);
      meta.appendChild(remove);

      row.appendChild(text);
      row.appendChild(meta);
      list.appendChild(row);
    });
    const active = list.querySelector(".cb-item.active");
    if (active && typeof active.scrollIntoView === "function") active.scrollIntoView({ block: "nearest" });
  }

  async function refreshClipboardHistory() {
    const api = clipboardApi();
    if (!api) return;
    let items = [];
    try {
      items = (await api.list()) || [];
    } catch (err) {
      items = [];
    }
    clipItems = items;
    if (clipActive >= clipItems.length) clipActive = Math.max(0, clipItems.length - 1);
    renderClipboardHistory();
  }

  async function copyClipboardItem(id) {
    const api = clipboardApi();
    if (!api) return;
    await api.copy(id);
    togglePanel("clipboard", false);
  }

  async function removeClipboardItem(id) {
    const api = clipboardApi();
    if (!api) return;
    await api.remove(id);
    await refreshClipboardHistory();
  }

  async function clearClipboardHistory() {
    const api = clipboardApi();
    if (!api) return;
    await api.clear();
    clipActive = 0;
    await refreshClipboardHistory();
  }

  const cbList = $("cb-list");
  if (cbList) {
    cbList.addEventListener("click", (ev) => {
      const removeBtn = ev.target.closest("[data-remove]");
      if (removeBtn) {
        ev.stopPropagation();
        removeClipboardItem(Number(removeBtn.dataset.remove));
        return;
      }
      const row = ev.target.closest(".cb-item");
      if (row) copyClipboardItem(Number(row.dataset.id));
    });
  }
  const cbClear = $("cb-clear");
  if (cbClear) cbClear.addEventListener("click", () => clearClipboardHistory());

  // Navegação por teclado enquanto o flyout está aberto (captura antes do
  // terminal/xterm para as setas e o Enter funcionarem com qualquer foco).
  document.addEventListener(
    "keydown",
    (ev) => {
      if (openPanel !== "clipboard") return;
      if (ev.metaKey || ev.ctrlKey || ev.altKey) return;
      if (ev.key === "ArrowDown" || ev.key === "ArrowUp") {
        ev.preventDefault();
        ev.stopPropagation();
        if (!clipItems.length) return;
        const dir = ev.key === "ArrowDown" ? 1 : -1;
        clipActive = (clipActive + dir + clipItems.length) % clipItems.length;
        renderClipboardHistory();
      } else if (ev.key === "Enter") {
        ev.preventDefault();
        ev.stopPropagation();
        const item = clipItems[clipActive];
        if (item) copyClipboardItem(item.id);
      } else if (ev.key === "Escape") {
        ev.preventDefault();
        ev.stopPropagation();
        togglePanel("clipboard", false);
      }
    },
    true
  );

  const clipApi = clipboardApi();
  if (clipApi && clipApi.onChange) {
    clipApi.onChange(() => {
      if (openPanel === "clipboard") refreshClipboardHistory();
    });
  }

  // Tela de bloqueio: clique mostra o login; Enter/clique em "→" entra.
  const lockScreen = $("lock-screen");
  if (lockScreen) {
    lockScreen.addEventListener("click", (ev) => {
      if (!locked || loginShown) return;
      showLogin();
    });
  }
  async function tryUnlock() {
    const pass = $("lock-pass");
    const error = $("lock-error");
    const value = pass ? pass.value : "";
    if (window.AdexSettings && AdexSettings.get("lockPassword")) {
      if (error) error.textContent = "Verificando…";
      let res = null;
      try {
        res = await window.anymousdex.auth.check(value);
      } catch (err) {
        res = { ok: false, error: err.message };
      }
      const unavailable = res && /indisponível|não carregou|não encontrado/i.test(res.error || "");
      if (unavailable) {
        if (error) error.textContent = "";
        unlock();
        return;
      }
      if (!res || !res.ok) {
        if (error) error.textContent = (res && res.error) || "Senha incorreta.";
        if (pass) {
          pass.classList.add("wrong");
          setTimeout(() => pass.classList.remove("wrong"), 400);
          pass.select();
        }
        return;
      }
    }
    if (error) error.textContent = "";
    unlock();
  }

  const lockEnter = $("lock-enter");
  if (lockEnter) lockEnter.addEventListener("click", (ev) => { ev.stopPropagation(); tryUnlock(); });
  const lockPass = $("lock-pass");
  if (lockPass) {
    lockPass.addEventListener("click", (ev) => ev.stopPropagation());
    lockPass.addEventListener("keydown", (ev) => {
      ev.stopPropagation();
      if (ev.key === "Enter") {
        ev.preventDefault();
        tryUnlock();
      }
    });
  }

  // Fecha flyouts ao clicar fora / Escape
  document.addEventListener("pointerdown", (ev) => {
    if (!openPanel) return;
    if (ev.target.closest(".flyout-panel, .flyout-menu, #tray-bell, #tray-clock, #tray-chevron, #tray-net, #start-user, .rail-btn[data-rail='power']")) {
      return;
    }
    closeAll();
  });

  document.addEventListener("keydown", (ev) => {
    if (locked) {
      if (!loginShown && (ev.key === "Enter" || ev.key === " ")) {
        ev.preventDefault();
        showLogin();
      }
      return;
    }
    if (ev.key === "Escape") {
      if (openPanel) {
        ev.preventDefault();
        closeAll();
      }
    } else if (ev.key === "Enter" && openPanel === "power") {
      /* navegação por teclado fica a cargo dos botões focados */
    }
  });

  // Relógio: atualiza flyout do calendário e tela de bloqueio
  setInterval(() => {
    if (openPanel === "calendar") {
      const now = new Date();
      const timeEl = $("cf-time");
      if (timeEl) timeEl.textContent = now.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
    }
    if (locked) updateLockClock();
  }, 1000);

  // ------------------------------------------------------------------ //
  // Inicialização
  // ------------------------------------------------------------------ //

  applyQuickEffects();
  applyMuted();
  renderQuickActions();
  notifications.unshift({
    id: nextNotifId++,
    title: "AnymousDEX",
    body: "Sistema iniciado. Pressione Ctrl+Alt+L para bloquear a tela a qualquer momento.",
    icon: "icon-start",
    time: new Date(),
    read: true,
  });
  renderNotifications();
  renderCalendarFlyout();
  updateLockClock();
  loadSysInfo();

  const brightSlider = $("ac-brightness");
  let brightnessTimer = null;
  if (brightSlider) {
    brightSlider.addEventListener("input", () => {
      const label = $("ac-brightness-val");
      if (label) label.textContent = `${brightSlider.value}%`;
      clearTimeout(brightnessTimer);
      brightnessTimer = setTimeout(async () => {
        if (!window.anymousdex.hardware) return;
        const res = await window.anymousdex.hardware.brightness("set", Number(brightSlider.value));
        if (res && res.error) {
          notify({ title: "Brilho", body: res.error, icon: "icon-monitor" });
        }
      }, 120);
    });
  }

  const volSlider = $("ac-volume");
  if (volSlider) {
    volSlider.addEventListener("input", () => {
      const val = $("ac-volume-val");
      if (val) val.textContent = `${volSlider.value}%`;
      const iconUse = document.querySelector("#ac-vol-icon use");
      if (iconUse) iconUse.setAttribute("href", Number(volSlider.value) === 0 ? "#icon-volume-mute" : "#icon-volume");
      clearTimeout(volumeTimer);
      volumeTimer = setTimeout(async () => {
        if (!hasHardware()) return;
        const res = await window.anymousdex.hardware.volume({ action: "set", value: Number(volSlider.value) / 100 });
        if (res) {
          volumePercent = res.percent != null ? res.percent : Number(volSlider.value);
          muted = Boolean(res.muted);
          localStorage.setItem("anymousdex-volume-percent", String(volumePercent));
          localStorage.setItem("anymousdex-volume-muted", muted ? "1" : "0");
          applyMuted();
        }
      }, 120);
    });
  }

  syncVolumeUi();
  applyMuted();
  refreshHardware();

  let syncTimer = null;
  function setAutoSync(on) {
    if (on && !syncTimer) syncTimer = setInterval(refreshHardware, 5000);
    else if (!on && syncTimer) {
      clearInterval(syncTimer);
      syncTimer = null;
    }
  }
  setAutoSync(!window.AdexSettings || AdexSettings.get("autoSync") !== false);

  window.AdexFlyouts = {
    notify,
    toggleActionCenter,
    togglePowerMenu,
    toggleUserMenu,
    toggleTrayMenu: (force) => togglePanel("tray", force),
    toggleCalendar: (force) => togglePanel("calendar", force),
    toggleClipboard: (force) => togglePanel("clipboard", force),
    closeAll,
    lock,
    unlock,
    isLocked: () => locked,
    isLoginShown: () => loginShown,
    showLogin,
    getNotifications: () => notifications.slice(),
    getQuickActions: () => ({ ...quick }),
    refreshHardware,
    setAutoSync,
    toggleQuickAction,
    setNightLight: (on) => {
      quick.night = Boolean(on);
      persistQuick();
      applyQuickEffects();
      renderQuickActions();
    },
  };
})();
