/* Bootstrap: relógio, temas, configurações, papel de parede e atalhos. */

(() => {
  const $ = (id) => document.getElementById(id);

  // Migração visual v3 (uma única vez): visual Windows 10 (wallpaper hero, widgets).
  if (!localStorage.getItem("adex-visual-v3")) {
    localStorage.setItem("adex-visual-v3", "1");
    localStorage.setItem("anymousdex-theme", "daylight");
    if (window.AdexSettings) {
      const current = AdexSettings.get("wallpaper");
      if (!current || current.startsWith("preset:")) AdexSettings.set("wallpaper", "preset:hero");
    }
  }

  // Migração visual v4 (uma única vez): tema escuro como padrão.
  if (!localStorage.getItem("adex-visual-v4")) {
    localStorage.setItem("adex-visual-v4", "1");
    localStorage.setItem("anymousdex-theme", "dark");
  }

  // Migração visual v5 (uma única vez): widgets desligados por padrão.
  if (!localStorage.getItem("adex-visual-v5")) {
    localStorage.setItem("adex-visual-v5", "1");
    if (window.AdexSettings) AdexSettings.set("showWidgets", false);
  }

  // ------------------------------------------------------------------ //
  // Relógio da barra de tarefas
  // ------------------------------------------------------------------ //

  function updateCalendarTile(now) {
    const dayEl = $("tile-cal-day");
    const monthEl = $("tile-cal-month");
    if (dayEl) dayEl.textContent = String(now.getDate());
    if (monthEl) {
      monthEl.textContent = now
        .toLocaleDateString("pt-BR", { month: "short" })
        .replace(".", "")
        .toUpperCase();
    }
  }

  function formatClockTime(now) {
    const format = window.AdexSettings ? AdexSettings.get("clockFormat") : "24h";
    const opts = { hour: "2-digit", minute: "2-digit", hour12: format === "12h" };
    if (window.AdexSettings && AdexSettings.get("clockSeconds")) opts.second = "2-digit";
    return now.toLocaleTimeString("pt-BR", opts);
  }

  function formatClockDate(now) {
    const format = window.AdexSettings ? AdexSettings.get("clockDateFormat") : "dd/mm/aaaa";
    if (format === "aaaa-mm-dd") {
      const pad = (v) => String(v).padStart(2, "0");
      return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
    }
    if (format === "long") {
      const month = now.toLocaleDateString("pt-BR", { month: "short" }).replace(".", "");
      return `${now.getDate()} de ${month}`;
    }
    return now.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric" });
  }

  function tickClock() {
    const now = new Date();
    $("tray-time").textContent = formatClockTime(now);
    $("tray-date").textContent = formatClockDate(now);
    updateCalendarTile(now);
  }

  tickClock();
  setInterval(tickClock, 1000);

  // ------------------------------------------------------------------ //
  // Temas
  // ------------------------------------------------------------------ //

  const themeSelect = $("set-theme");
  const cornerRadiusSel = $("set-corner-radius");

  function applyCornerRadius(value) {
    document.documentElement.style.setProperty("--ui-radius", `${Number(value) || 0}px`);
  }

  function applyTheme(name) {
    if (!window.ADEX_THEMES[name]) name = "dark";
    document.documentElement.dataset.theme = name;
    localStorage.setItem("anymousdex-theme", name);
    if (window.AdexTerm) window.AdexTerm.applyThemeToTerminals();
    if (themeSelect && themeSelect.value !== name) themeSelect.value = name;
  }

  if (themeSelect) {
    for (const [name, theme] of Object.entries(window.ADEX_THEMES)) {
      const opt = document.createElement("option");
      opt.value = name;
      opt.textContent = theme.label;
      themeSelect.appendChild(opt);
    }
  }

  applyTheme(localStorage.getItem("anymousdex-theme") || "dark");

  // Se o compositor entregar uma janela maior que a tela (ex.: cage/Wayland),
  // desloca a barra de tarefas e os flyouts para dentro da área visível.
  function updateScreenInsets() {
    const sw = window.screen.width || window.innerWidth;
    const sh = window.screen.height || window.innerHeight;
    const ox = typeof window.screenX === "number" ? window.screenX : 0;
    const oy = typeof window.screenY === "number" ? window.screenY : 0;
    const bottom = Math.max(0, Math.min(window.innerHeight - 80, window.innerHeight - (sh - oy)));
    const right = Math.max(0, Math.min(window.innerWidth - 200, window.innerWidth - (sw - ox)));
    document.documentElement.style.setProperty("--bottom-inset", `${Math.round(bottom)}px`);
    document.documentElement.style.setProperty("--right-inset", `${Math.round(right)}px`);
  }

  window.addEventListener("resize", updateScreenInsets);
  updateScreenInsets();
  if (window.AdexSettings) applyAccent(AdexSettings.get("accentColor"));

  // ------------------------------------------------------------------ //
  // Configurações
  // ------------------------------------------------------------------ //

  const settingsWin = document.querySelector('.win[data-app="settings"]');
  const termFont = $("set-term-font");
  const termFontVal = $("set-term-font-val");
  const cursorBlink = $("set-cursor-blink");
  const scrollback = $("set-scrollback");
  const homepage = $("set-homepage");
  const editorFont = $("set-editor-font");
  const editorFontVal = $("set-editor-font-val");
  const widgetsChk = $("set-widgets");
  const reduceMotionChk = $("set-reduce-motion");
  const performanceModeChk = $("set-performance-mode");

  function applyPerformanceMode(on) {
    document.body.classList.toggle("perf-mode", Boolean(on));
  }
  const clockSecondsChk = $("set-clock-seconds");
  const clockFormatSel = $("set-clock-format");
  const clockDateSel = $("set-clock-date-format");
  const taskbarPositionSel = $("set-taskbar-position");
  const wallpaperSlideshowSel = $("set-wallpaper-slideshow");
  const hotCornerSel = $("set-hot-corner");
  const hotCornerPositionSel = $("set-hot-corner-position");
  const systemSettingsBtn = $("set-system-settings");
  const systemSettingsStatus = $("set-system-settings-status");
  const autoLockSelect = $("set-auto-lock");
  const lockPasswordChk = $("set-lock-password");
  const autoSyncChk = $("set-auto-sync");
  const syncNowBtn = $("set-sync-now");
  const syncStatus = $("set-sync-status");

  async function syncWithSystem() {
    if (window.AdexFlyouts && window.AdexFlyouts.refreshHardware) await window.AdexFlyouts.refreshHardware();
    await refreshSettingsHardware();
    if (syncStatus) syncStatus.textContent = `Sincronizado às ${new Date().toLocaleTimeString("pt-BR")}`;
  }
  const transparencyChk = $("set-transparency");
  const deskIconSizeSel = $("set-desk-icon-size");
  const taskbarIconSizeSel = $("set-taskbar-icon-size");
  const uiScaleSel = $("set-ui-scale");
  const displayScaleSel = $("set-display-scale");
  const taskbarLabelsChk = $("set-taskbar-labels");
  const tileSizeSel = $("set-tile-size");
  const iconStyleSel = $("set-icon-style");
  const iconThemeSel = $("set-icon-theme");

  function applyTileSize(size) {
    const px = size === "small" ? 72 : size === "large" ? 112 : 92;
    document.documentElement.style.setProperty("--tile-size", `${px}px`);
  }
  const dndChk = $("set-dnd");
  const restoreAppsChk = $("set-restore-apps");
  const autoHideTaskbarChk = $("set-auto-hide-taskbar");

  function applyUiScale(scale) {
    const value = Math.max(70, Math.min(150, Number(scale) || 100));
    document.documentElement.style.zoom = value === 100 ? "" : String(value / 100);
  }

  function applyTaskbarIconSize(size) {
    const value = ["small", "medium", "large"].includes(size) ? size : "medium";
    document.body.classList.remove("tb-icons-small", "tb-icons-medium", "tb-icons-large");
    document.body.classList.add(`tb-icons-${value}`);
  }

  function applyTransparency(on) {
    document.body.classList.toggle("no-transparency", !on);
  }

  function applyIconStyle(style) {
    const value = style === "mono" || style === "contrast" ? style : "color";
    document.body.classList.remove("icons-mono", "icons-contrast");
    if (value !== "color") document.body.classList.add(`icons-${value}`);
  }

  // Pacote de ícones do sistema ("" = tema Windows 10 embutido). Os filtros
  // de applyIconStyle (mono/contraste) continuam valendo por cima das imagens.
  function applyIconTheme(theme) {
    const value = typeof theme === "string" ? theme : "";
    if (window.AdexIcons && typeof window.AdexIcons.setTheme === "function") {
      Promise.resolve(window.AdexIcons.setTheme(value)).catch(() => {});
    }
  }

  function syncIconThemeSelect() {
    if (!iconThemeSel) return;
    const value = AdexSettings.get("iconTheme") || "";
    const hasOption = [...iconThemeSel.options].some((o) => o.value === value);
    iconThemeSel.value = hasOption ? value : "";
    iconThemeSel.title = !hasOption && value ? value : "";
  }

  let iconThemeLoadPromise = null;

  async function loadIconThemes() {
    if (!iconThemeSel) return;
    if (iconThemeLoadPromise) return iconThemeLoadPromise;
    iconThemeLoadPromise = (async () => {
      const current = AdexSettings.get("iconTheme") || "";
      iconThemeSel.innerHTML = "";
      const builtin = document.createElement("option");
      builtin.value = "";
      builtin.textContent = "Windows 10 (embutido)";
      iconThemeSel.appendChild(builtin);
      let themes = [];
      try {
        const api = window.anymousdex && window.anymousdex.icons;
        if (api && typeof api.listThemes === "function") themes = (await api.listThemes()) || [];
      } catch (err) {
        themes = [];
      }
      for (const theme of themes) {
        if (!theme || !theme.path) continue;
        const opt = document.createElement("option");
        opt.value = theme.path;
        opt.textContent =
          theme.displayName && theme.displayName !== theme.name
            ? `${theme.displayName} (${theme.name})`
            : theme.displayName || theme.name;
        opt.title = theme.path;
        iconThemeSel.appendChild(opt);
      }
      syncIconThemeSelect();
      if (current) applyIconTheme(current);
    })();
    return iconThemeLoadPromise;
  }

  function applyReduceMotion(on) {
    document.body.classList.toggle("reduce-motion", Boolean(on));
  }
  const accentInput = $("set-accent");
  const accentReset = $("set-accent-reset");

  function applyAccent(color) {
    const root = document.documentElement;
    const vars = ["--accent", "--accent-fill", "--accent-2", "--accent-fill-2"];
    if (color) {
      for (const v of vars) root.style.setProperty(v, color);
    } else {
      for (const v of vars) root.style.removeProperty(v);
    }
  }

  function openSettings() {
    syncSettingsInputs();
    refreshDisplays();
    if (window.AdexDesktop) window.AdexDesktop.openApp("settings");
    refreshSettingsHardware();
    refreshSectionExtras(activeSettingsSection());
  }

  function closeSettings() {
    stopFpsMeter();
    if (window.AdexDesktop) window.AdexDesktop.closeApp("settings");
  }

  function syncSettingsInputs() {
    const S = window.AdexSettings;
    termFont.value = S.get("termFontSize");
    termFontVal.textContent = `${S.get("termFontSize")}px`;
    cursorBlink.checked = S.get("cursorBlink");
    scrollback.value = S.get("scrollback");
    homepage.value = S.get("homepage");
    editorFont.value = S.get("editorFontSize");
    editorFontVal.textContent = `${S.get("editorFontSize")}px`;
    if (widgetsChk) widgetsChk.checked = S.get("showWidgets") !== false;
    if (reduceMotionChk) reduceMotionChk.checked = Boolean(S.get("reduceMotion"));
    if (performanceModeChk) performanceModeChk.checked = Boolean(S.get("performanceMode"));
    if (clockSecondsChk) clockSecondsChk.checked = Boolean(S.get("clockSeconds"));
    if (clockFormatSel) clockFormatSel.value = S.get("clockFormat") || "24h";
    if (clockDateSel) clockDateSel.value = S.get("clockDateFormat") || "dd/mm/aaaa";
    if (taskbarPositionSel) taskbarPositionSel.value = S.get("taskbarPosition") || "bottom";
    if (wallpaperSlideshowSel) wallpaperSlideshowSel.value = String(Number(S.get("wallpaperSlideshow")) || 0);
    if (hotCornerSel) hotCornerSel.value = S.get("hotCorner") || "off";
    if (hotCornerPositionSel) hotCornerPositionSel.value = S.get("hotCornerPosition") || "bottom-right";
    if (autoLockSelect) autoLockSelect.value = String(S.get("autoLockMinutes") || 0);
    if (lockPasswordChk) lockPasswordChk.checked = Boolean(S.get("lockPassword"));
    if (autoSyncChk) autoSyncChk.checked = S.get("autoSync") !== false;
    if (transparencyChk) transparencyChk.checked = S.get("transparency") !== false;
    if (deskIconSizeSel) deskIconSizeSel.value = localStorage.getItem("anymousdex-desktop-icon-size") || "medium";
    if (taskbarIconSizeSel) taskbarIconSizeSel.value = localStorage.getItem("anymousdex-taskbar-icon-size") || "medium";
    if (uiScaleSel) uiScaleSel.value = String(S.get("uiScale") || 100);
    if (displayScaleSel) displayScaleSel.value = String(S.get("uiScale") || 100);
    if (taskbarLabelsChk) taskbarLabelsChk.checked = Boolean(S.get("taskbarLabels"));
    if (autoHideTaskbarChk) autoHideTaskbarChk.checked = Boolean(S.get("autoHideTaskbar"));
    if (tileSizeSel) tileSizeSel.value = S.get("tileSize") || "medium";
    if (iconStyleSel) iconStyleSel.value = S.get("iconStyle") || "color";
    syncIconThemeSelect();
    if (restoreAppsChk) restoreAppsChk.checked = Boolean(S.get("restoreApps"));
    if (dndChk && window.AdexFlyouts) dndChk.checked = Boolean(AdexFlyouts.getQuickActions().dnd);
    if (accentInput) {
      accentInput.value =
        S.get("accentColor") ||
        getComputedStyle(document.documentElement).getPropertyValue("--accent-fill").trim() ||
        "#0078d4";
    }
    if (themeSelect) themeSelect.value = document.documentElement.dataset.theme;
    if (cornerRadiusSel) cornerRadiusSel.value = String(S.get("cornerRadius") || 0);
    syncGraphicsQuality();
    syncGameMode();
    syncContrastIcons();
    syncMirrors();
  }

  // navegação entre as seções do app de Configurações
  const settingsNav = document.querySelectorAll("[data-settings-section]");
  for (const btn of settingsNav) {
    btn.addEventListener("click", () => {
      const target = btn.dataset.settingsSection;
      for (const b of settingsNav) b.classList.toggle("active", b === btn);
      for (const sec of document.querySelectorAll(".settings-section")) {
        sec.classList.toggle("active", sec.dataset.section === target);
      }
      refreshSectionExtras(target);
    });
  }

  // hardware real dentro das Configurações
  const setVolume = $("set-volume");
  const setVolumeVal = $("set-volume-val");
  const setWifi = $("set-wifi");
  const setWifiSsid = $("set-wifi-ssid");
  const setBattery = $("set-battery");
  const setSysinfo = $("set-sysinfo");
  let settingsVolumeTimer = null;

  async function refreshSettingsHardware() {
    if (!settingsWin || settingsWin.hidden) return;
    if (window.anymousdex.hardware) {
      try {
        const hw = await window.anymousdex.hardware.status();
        if (hw.volume) {
          if (document.activeElement !== setVolume) setVolume.value = hw.volume.percent != null ? hw.volume.percent : 0;
          setVolumeVal.textContent = `${hw.volume.percent != null ? hw.volume.percent : "--"}%${hw.volume.muted ? " (mudo)" : ""}`;
        }
        if (hw.wifi) {
          setWifi.checked = Boolean(hw.wifi.enabled);
          setWifiSsid.textContent = hw.wifi.enabled ? hw.wifi.ssid || "ligado (sem rede)" : "desligado";
        }
        setBattery.textContent = hw.battery
          ? `${hw.battery.percent}%${hw.battery.charging ? " (carregando)" : ""}`
          : "sem bateria";
      } catch (err) {
        /* ignora */
      }
    }
    if (window.anymousdex.stats) {
      try {
        const info = await window.anymousdex.stats.staticInfo();
        if (info) setSysinfo.textContent = [info.hostname, info.distro, info.arch].filter(Boolean).join(" · ");
      } catch (err) {
        /* ignora */
      }
    }
  }

  if (setVolume) {
    setVolume.addEventListener("input", () => {
      setVolumeVal.textContent = `${setVolume.value}%`;
      clearTimeout(settingsVolumeTimer);
      settingsVolumeTimer = setTimeout(async () => {
        if (!window.anymousdex.hardware) return;
        const res = await window.anymousdex.hardware.volume({ action: "set", value: Number(setVolume.value) / 100 });
        if (res) setVolumeVal.textContent = `${res.percent}%${res.muted ? " (mudo)" : ""}`;
      }, 120);
    });
  }
  if (setWifi) {
    setWifi.addEventListener("change", async () => {
      if (!window.anymousdex.hardware) return;
      await window.anymousdex.hardware.wifi(setWifi.checked);
      refreshSettingsHardware();
    });
  }

  const powerMenuBtn = $("set-power-menu");
  if (powerMenuBtn) {
    powerMenuBtn.addEventListener("click", () => {
      closeSettings();
      if (window.AdexFlyouts) window.AdexFlyouts.togglePowerMenu();
    });
  }
  const lockInline = $("set-lock-inline");
  if (lockInline) {
    lockInline.addEventListener("click", () => {
      closeSettings();
      if (window.AdexFlyouts) window.AdexFlyouts.lock();
    });
  }

  let appVersion = "--";
  if (window.anymousdex.system && $("settings-version")) {
    window.anymousdex.system
      .version()
      .then((v) => {
        appVersion = v || "--";
        $("settings-version").textContent = appVersion;
        const aboutVersion = $("set-about-version");
        if (aboutVersion) aboutVersion.textContent = appVersion;
      })
      .catch(() => {});
  }
  setInterval(refreshSettingsHardware, 5000);

  termFont.addEventListener("input", () => {
    termFontVal.textContent = `${termFont.value}px`;
    AdexSettings.set("termFontSize", parseFloat(termFont.value));
  });
  cursorBlink.addEventListener("change", () => AdexSettings.set("cursorBlink", cursorBlink.checked));
  scrollback.addEventListener("change", () =>
    AdexSettings.set("scrollback", Math.max(500, parseInt(scrollback.value, 10) || 5000))
  );
  homepage.addEventListener("change", () =>
    AdexSettings.set("homepage", homepage.value.trim() || "https://duckduckgo.com")
  );
  editorFont.addEventListener("input", () => {
    editorFontVal.textContent = `${editorFont.value}px`;
    AdexSettings.set("editorFontSize", parseInt(editorFont.value, 10));
  });
  if (widgetsChk) {
    widgetsChk.addEventListener("change", () => AdexSettings.set("showWidgets", widgetsChk.checked));
  }
  if (reduceMotionChk) {
    reduceMotionChk.addEventListener("change", () => {
      AdexSettings.set("reduceMotion", reduceMotionChk.checked);
      applyReduceMotion(reduceMotionChk.checked);
    });
  }
  if (performanceModeChk) {
    performanceModeChk.addEventListener("change", () => {
      AdexSettings.set("performanceMode", performanceModeChk.checked);
      applyPerformanceMode(performanceModeChk.checked);
    });
  }
  applyReduceMotion(AdexSettings.get("reduceMotion"));
  applyPerformanceMode(AdexSettings.get("performanceMode"));
  if (clockSecondsChk) {
    clockSecondsChk.addEventListener("change", () => {
      AdexSettings.set("clockSeconds", clockSecondsChk.checked);
      tickClock();
    });
  }
  if (autoLockSelect) {
    autoLockSelect.addEventListener("change", () => {
      AdexSettings.set("autoLockMinutes", parseInt(autoLockSelect.value, 10) || 0);
      refreshLockStatus();
    });
  }
  function askPassword(title) {
    return new Promise((resolve) => {
      const overlay = $("prompt-overlay");
      const input = $("prompt-input");
      const okBtn = $("prompt-ok");
      const cancelBtn = $("prompt-cancel");
      if (!overlay || !input) {
        resolve(null);
        return;
      }
      $("prompt-title").textContent = title;
      input.value = "";
      overlay.classList.remove("hidden");
      input.focus();
      const done = (value) => {
        overlay.classList.add("hidden");
        okBtn.removeEventListener("click", onOk);
        cancelBtn.removeEventListener("click", onCancel);
        input.removeEventListener("keydown", onKey);
        resolve(value);
      };
      const onOk = () => done(input.value);
      const onCancel = () => done(null);
      const onKey = (ev) => {
        ev.stopPropagation();
        if (ev.key === "Enter") onOk();
        else if (ev.key === "Escape") onCancel();
      };
      okBtn.addEventListener("click", onOk);
      cancelBtn.addEventListener("click", onCancel);
      input.addEventListener("keydown", onKey);
    });
  }

  if (lockPasswordChk) {
    lockPasswordChk.addEventListener("change", async () => {
      // Só ativa depois de confirmar a senha da conta (evita ficar trancado fora).
      if (!lockPasswordChk.checked) {
        AdexSettings.set("lockPassword", false);
        return;
      }
      const pass = await askPassword("Confirme a senha da sua conta para ativar o bloqueio com senha");
      if (pass == null) {
        lockPasswordChk.checked = false;
        return;
      }
      const res = await window.anymousdex.auth.check(pass);
      if (!res || !res.ok) {
        lockPasswordChk.checked = false;
        AdexSettings.set("lockPassword", false);
        if (window.AdexFlyouts) {
          window.AdexFlyouts.notify({ title: "Segurança", body: "Senha incorreta: o bloqueio com senha não foi ativado.", icon: "icon-lock" });
        }
        return;
      }
      AdexSettings.set("lockPassword", true);
    });
  }
  if (autoSyncChk) {
    autoSyncChk.addEventListener("change", () => {
      AdexSettings.set("autoSync", autoSyncChk.checked);
      if (window.AdexFlyouts && window.AdexFlyouts.setAutoSync) window.AdexFlyouts.setAutoSync(autoSyncChk.checked);
    });
  }
  if (syncNowBtn) syncNowBtn.addEventListener("click", syncWithSystem);
  if (transparencyChk) {
    transparencyChk.addEventListener("change", () => {
      AdexSettings.set("transparency", transparencyChk.checked);
      applyTransparency(transparencyChk.checked);
    });
  }
  applyTransparency(AdexSettings.get("transparency") !== false);

  if (deskIconSizeSel) {
    deskIconSizeSel.addEventListener("change", () => {
      if (window.AdexDesktop && window.AdexDesktop.setIconSize) window.AdexDesktop.setIconSize(deskIconSizeSel.value);
    });
  }
  if (taskbarIconSizeSel) {
    taskbarIconSizeSel.addEventListener("change", () => {
      localStorage.setItem("anymousdex-taskbar-icon-size", taskbarIconSizeSel.value);
      applyTaskbarIconSize(taskbarIconSizeSel.value);
    });
  }
  applyTaskbarIconSize(localStorage.getItem("anymousdex-taskbar-icon-size") || "medium");

  if (uiScaleSel) {
    uiScaleSel.addEventListener("change", () => {
      const value = parseInt(uiScaleSel.value, 10) || 100;
      AdexSettings.set("uiScale", value);
      applyUiScale(value);
      if (displayScaleSel) displayScaleSel.value = String(value);
    });
  }
  if (displayScaleSel) {
    displayScaleSel.addEventListener("change", () => {
      const value = parseInt(displayScaleSel.value, 10) || 100;
      AdexSettings.set("uiScale", value);
      applyUiScale(value);
      if (uiScaleSel) uiScaleSel.value = String(value);
    });
  }

  const COMMON_RES = [[1366, 768], [1280, 720], [1440, 900], [1600, 900], [1920, 1080], [2560, 1440], [3840, 2160]];
  async function refreshDisplays() {
    const info = $("display-info");
    if (!info) return;
    const current = [window.screen.width, window.screen.height];
    let monitors = [];
    try {
      monitors = window.anymousdex.system.displays ? await window.anymousdex.system.displays() : [];
    } catch (err) {
      monitors = [];
    }
    info.textContent = monitors.length
      ? monitors.map((d) => `${d.primary ? "Principal" : "Monitor"} ${d.size[0]}x${d.size[1]} (escala ${d.scaleFactor}x)`).join(" · ")
      : `${current[0]}x${current[1]}`;
    const cur = $("display-current");
    if (cur) cur.textContent = `${current[0]}x${current[1]} · janela ${window.innerWidth}x${window.innerHeight} · DPR ${window.devicePixelRatio}`;
    const list = $("display-res-list");
    if (list) {
      list.innerHTML = COMMON_RES.map(([w, h]) => `<span class="chip${w === current[0] && h === current[1] ? " active" : ""}">${w}x${h}</span>`).join("");
    }
  }
  refreshDisplays();
  if (taskbarLabelsChk) {
    taskbarLabelsChk.addEventListener("change", () => {
      AdexSettings.set("taskbarLabels", taskbarLabelsChk.checked);
      document.body.classList.toggle("taskbar-labels", taskbarLabelsChk.checked);
    });
  }
  if (tileSizeSel) {
    tileSizeSel.addEventListener("change", () => {
      AdexSettings.set("tileSize", tileSizeSel.value);
      applyTileSize(tileSizeSel.value);
    });
  }
  applyTileSize(AdexSettings.get("tileSize"));
  if (iconStyleSel) {
    iconStyleSel.addEventListener("change", () => {
      AdexSettings.set("iconStyle", iconStyleSel.value);
      applyIconStyle(iconStyleSel.value);
    });
  }
  applyIconStyle(AdexSettings.get("iconStyle"));
  if (iconThemeSel) {
    iconThemeSel.addEventListener("change", () => {
      AdexSettings.set("iconTheme", iconThemeSel.value);
      applyIconTheme(iconThemeSel.value);
    });
  }
  applyIconTheme(AdexSettings.get("iconTheme"));
  loadIconThemes();
  if (dndChk) {
    dndChk.addEventListener("change", () => {
      if (!window.AdexFlyouts) return;
      const current = Boolean(AdexFlyouts.getQuickActions().dnd);
      if (current !== dndChk.checked) AdexFlyouts.toggleQuickAction("dnd");
    });
  }
  if (restoreAppsChk) {
    restoreAppsChk.addEventListener("change", () => AdexSettings.set("restoreApps", restoreAppsChk.checked));
  }
  if (autoHideTaskbarChk) {
    autoHideTaskbarChk.addEventListener("change", () =>
      AdexSettings.set("autoHideTaskbar", autoHideTaskbarChk.checked)
    );
  }
  if (clockFormatSel) {
    clockFormatSel.addEventListener("change", () => {
      AdexSettings.set("clockFormat", clockFormatSel.value);
      tickClock();
    });
  }
  if (clockDateSel) {
    clockDateSel.addEventListener("change", () => {
      AdexSettings.set("clockDateFormat", clockDateSel.value);
      tickClock();
    });
  }
  if (taskbarPositionSel) {
    taskbarPositionSel.addEventListener("change", () => AdexSettings.set("taskbarPosition", taskbarPositionSel.value));
  }
  if (wallpaperSlideshowSel) {
    wallpaperSlideshowSel.addEventListener("change", () =>
      AdexSettings.set("wallpaperSlideshow", parseInt(wallpaperSlideshowSel.value, 10) || 0)
    );
  }
  if (hotCornerSel) {
    hotCornerSel.addEventListener("change", () => AdexSettings.set("hotCorner", hotCornerSel.value));
  }
  if (hotCornerPositionSel) {
    hotCornerPositionSel.addEventListener("change", () =>
      AdexSettings.set("hotCornerPosition", hotCornerPositionSel.value)
    );
  }
  if (systemSettingsBtn) {
    systemSettingsBtn.addEventListener("click", async () => {
      const showStatus = (text) => {
        if (systemSettingsStatus) systemSettingsStatus.textContent = text;
      };
      showStatus("Abrindo…");
      if (!window.anymousdex.system || !window.anymousdex.system.openSettings) {
        showStatus("configurações do sistema não encontradas");
        return;
      }
      try {
        const res = await window.anymousdex.system.openSettings();
        if (res && res.ok) showStatus("Configurações do sistema abertas.");
        else showStatus((res && res.error) || "configurações do sistema não encontradas");
      } catch (err) {
        showStatus("configurações do sistema não encontradas");
      }
    });
  }
  applyUiScale(AdexSettings.get("uiScale"));
  document.body.classList.toggle("taskbar-labels", Boolean(AdexSettings.get("taskbarLabels")));
  if (themeSelect) themeSelect.addEventListener("change", () => applyTheme(themeSelect.value));
  if (cornerRadiusSel) {
    cornerRadiusSel.addEventListener("change", () => {
      AdexSettings.set("cornerRadius", parseInt(cornerRadiusSel.value, 10) || 0);
      applyCornerRadius(cornerRadiusSel.value);
    });
  }
  applyCornerRadius(AdexSettings.get("cornerRadius"));
  if (accentInput) {
    accentInput.addEventListener("input", () => {
      AdexSettings.set("accentColor", accentInput.value);
      applyAccent(accentInput.value);
    });
  }
  if (accentReset) {
    accentReset.addEventListener("click", () => {
      AdexSettings.set("accentColor", "");
      applyAccent("");
      syncSettingsInputs();
    });
  }

  const settingsLock = $("settings-lock");
  if (settingsLock) {
    settingsLock.addEventListener("click", () => {
      closeSettings();
      if (window.AdexFlyouts) window.AdexFlyouts.lock();
    });
  }

  const breakReminderSel = $("set-break-reminder");
  const wellbeingStart = Date.now();
  let breakTimer = null;

  function fmtSession(ms) {
    const minutes = Math.floor(ms / 60000);
    const hours = Math.floor(minutes / 60);
    return `${hours}h ${String(minutes % 60).padStart(2, "0")}min`;
  }

  function updateWellbeing() {
    const session = $("wellbeing-session");
    if (session) session.textContent = fmtSession(Date.now() - wellbeingStart);
    const apps = $("wellbeing-apps");
    if (apps) apps.textContent = String([...document.querySelectorAll(".win")].filter((w) => !w.hidden).length);
  }

  function scheduleBreakReminder() {
    clearInterval(breakTimer);
    breakTimer = null;
    const minutes = Number(AdexSettings.get("breakReminderMinutes")) || 0;
    if (!minutes) return;
    breakTimer = setInterval(() => {
      if (window.AdexFlyouts) {
        window.AdexFlyouts.notify({ title: "Bem-estar", body: "Hora de uma pausa: beba água e alongue-se.", icon: "icon-bell" });
      }
    }, minutes * 60000);
  }

  if (breakReminderSel) {
    breakReminderSel.value = String(AdexSettings.get("breakReminderMinutes") || 0);
    breakReminderSel.addEventListener("change", () => {
      AdexSettings.set("breakReminderMinutes", parseInt(breakReminderSel.value, 10) || 0);
      scheduleBreakReminder();
    });
  }
  setInterval(updateWellbeing, 30000);
  updateWellbeing();
  scheduleBreakReminder();

  $("settings-reset").addEventListener("click", () => {
    AdexSettings.reset();
    syncSettingsInputs();
    applyTheme("dark");
    applyAccent("");
    applyReduceMotion(false);
    applyPerformanceMode(false);
    applyTransparency(true);
    applyUiScale(100);
    if (breakReminderSel) breakReminderSel.value = "0";
    scheduleBreakReminder();
    applyTileSize("medium");
    applyIconStyle(AdexSettings.get("iconStyle"));
    applyIconTheme(AdexSettings.get("iconTheme"));
    applyWallpaper();
    tickClock();
    syncGraphicsQuality();
    syncGameMode();
  });

  // ------------------------------------------------------------------ //
  // Configurações: categorias do Windows 10 (seções novas)
  // ------------------------------------------------------------------ //

  const esc = (value) =>
    String(value).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  function fmtBytes(bytes) {
    const n = Number(bytes);
    if (!Number.isFinite(n) || n <= 0) return "--";
    const units = ["B", "KB", "MB", "GB", "TB"];
    let value = n;
    let i = 0;
    while (value >= 1024 && i < units.length - 1) {
      value /= 1024;
      i += 1;
    }
    return `${value.toFixed(value >= 10 || i === 0 ? 0 : 1)} ${units[i]}`;
  }

  // Espelhos: controles extras que reutilizam o mesmo ajuste de um controle principal.
  function syncMirrors() {
    for (const mirror of document.querySelectorAll("[data-mirror]")) {
      const primary = document.getElementById(mirror.dataset.mirror);
      if (!primary) continue;
      if (mirror.type === "checkbox") mirror.checked = primary.checked;
      else mirror.value = primary.value;
      mirror.disabled = primary.disabled;
    }
  }

  function setupMirrors() {
    for (const mirror of document.querySelectorAll("[data-mirror]")) {
      const primary = document.getElementById(mirror.dataset.mirror);
      if (!primary) continue;
      const event = mirror.tagName === "SELECT" || mirror.type === "checkbox" ? "change" : "input";
      mirror.addEventListener(event, () => {
        if (mirror.type === "checkbox") primary.checked = mirror.checked;
        else primary.value = mirror.value;
        primary.dispatchEvent(new Event(event, { bubbles: true }));
        syncMirrors();
      });
    }
    syncMirrors();
  }

  // ---------------- Qualidade gráfica ----------------

  const graphicsQualitySel = $("set-graphics-quality");

  function graphicsQuality() {
    if (AdexSettings.get("performanceMode")) return "desempenho";
    if (AdexSettings.get("reduceMotion")) return "equilibrada";
    return "alta";
  }

  function syncGraphicsQuality() {
    if (graphicsQualitySel) graphicsQualitySel.value = graphicsQuality();
    const status = $("set-graphics-status");
    if (status) {
      status.textContent = [
        AdexSettings.get("transparency") !== false ? "transparência ligada" : "transparência desligada",
        AdexSettings.get("performanceMode") ? "sem blur" : "blur ligado",
        AdexSettings.get("reduceMotion") ? "animações reduzidas" : "animações ligadas",
      ].join(" · ");
    }
    const perfQuality = $("set-perf-quality");
    if (perfQuality) perfQuality.textContent = { alta: "Alta", equilibrada: "Equilibrada", desempenho: "Desempenho" }[graphicsQuality()];
  }

  function applyGraphicsQuality(value) {
    const preset =
      value === "desempenho"
        ? { performanceMode: true, reduceMotion: true, transparency: false }
        : value === "equilibrada"
          ? { performanceMode: false, reduceMotion: true, transparency: true }
          : { performanceMode: false, reduceMotion: false, transparency: true };
    AdexSettings.set("performanceMode", preset.performanceMode);
    AdexSettings.set("reduceMotion", preset.reduceMotion);
    AdexSettings.set("transparency", preset.transparency);
    applyPerformanceMode(preset.performanceMode);
    applyReduceMotion(preset.reduceMotion);
    applyTransparency(preset.transparency);
    syncSettingsInputs();
  }

  if (graphicsQualitySel) {
    graphicsQualitySel.addEventListener("change", () => applyGraphicsQuality(graphicsQualitySel.value));
  }
  const perfQualityOpen = $("set-perf-quality-open");
  if (perfQualityOpen) {
    perfQualityOpen.addEventListener("click", () => {
      const btn = document.querySelector('[data-settings-section="sistema"]');
      if (btn) btn.click();
    });
  }

  // ---------------- Modo jogo ----------------

  const GAME_PREV_KEY = "anymousdex-game-mode-prev";
  const gameModeChk = $("set-game-mode");

  function gameModeActive() {
    return (
      AdexSettings.get("showWidgets") === false &&
      Boolean(AdexSettings.get("reduceMotion")) &&
      Boolean(AdexSettings.get("performanceMode"))
    );
  }

  function syncGameMode() {
    if (gameModeChk) gameModeChk.checked = gameModeActive();
    const status = $("set-game-mode-status");
    if (status) status.textContent = gameModeActive() ? "Ativo: widgets ocultos e animações desligadas." : "Desligado: efeitos normais.";
  }

  if (gameModeChk) {
    gameModeChk.addEventListener("change", () => {
      if (gameModeChk.checked) {
        try {
          localStorage.setItem(
            GAME_PREV_KEY,
            JSON.stringify({
              showWidgets: AdexSettings.get("showWidgets"),
              reduceMotion: AdexSettings.get("reduceMotion"),
              performanceMode: AdexSettings.get("performanceMode"),
            })
          );
        } catch (err) {
          /* ignora */
        }
        AdexSettings.set("showWidgets", false);
        AdexSettings.set("reduceMotion", true);
        AdexSettings.set("performanceMode", true);
      } else {
        let prev = {};
        try {
          prev = JSON.parse(localStorage.getItem(GAME_PREV_KEY) || "{}");
        } catch (err) {
          prev = {};
        }
        AdexSettings.set("showWidgets", prev.showWidgets === true);
        AdexSettings.set("reduceMotion", Boolean(prev.reduceMotion));
        AdexSettings.set("performanceMode", Boolean(prev.performanceMode));
        try {
          localStorage.removeItem(GAME_PREV_KEY);
        } catch (err) {
          /* ignora */
        }
      }
      syncSettingsInputs();
      syncGameMode();
    });
  }
  const openMinesBtn = $("set-open-mines");
  if (openMinesBtn) {
    openMinesBtn.addEventListener("click", () => {
      if (window.AdexDesktop) window.AdexDesktop.openApp("mines");
    });
  }

  // ---------------- Dispositivos: Bluetooth, áudio ----------------

  const btPowerChk = $("set-bt-power");
  const btListBox = $("set-bt-list");
  const btStatus = $("set-bt-status");

  async function refreshBluetoothSettings() {
    if (!btListBox) return;
    if (!window.anymousdex.hardware || !window.anymousdex.hardware.btList) {
      btListBox.innerHTML = '<div class="settings-empty">Bluetooth indisponível neste sistema.</div>';
      return;
    }
    btListBox.innerHTML = '<div class="settings-empty">Procurando dispositivos…</div>';
    if (btStatus) btStatus.textContent = "";
    let res = null;
    try {
      res = await window.anymousdex.hardware.btList();
    } catch (err) {
      res = { error: err.message };
    }
    if (!res || res.error) {
      btListBox.innerHTML = `<div class="settings-empty">${esc((res && res.error) || "Bluetooth indisponível")}</div>`;
      return;
    }
    if (btPowerChk && document.activeElement !== btPowerChk) btPowerChk.checked = Boolean(res.enabled);
    const items = res.items || [];
    if (!items.length) {
      btListBox.innerHTML = '<div class="settings-empty">Nenhum dispositivo emparelhado.</div>';
      return;
    }
    btListBox.innerHTML = "";
    for (const dev of items) {
      const row = document.createElement("button");
      row.type = "button";
      row.className = "settings-app-row" + (dev.connected ? " connected" : "");
      row.innerHTML = `<svg class="ic"><use href="#icon-bluetooth"/></svg><span>${esc(dev.name)}</span><span class="settings-mini">${dev.connected ? "conectado" : dev.paired ? "emparelhado" : ""}</span>`;
      row.addEventListener("click", async () => {
        if (!window.anymousdex.hardware.btAction) return;
        const action = dev.connected ? "disconnect" : "connect";
        if (btStatus) btStatus.textContent = `${dev.name}: ${action === "connect" ? "conectando…" : "desconectando…"}`;
        const r = await window.anymousdex.hardware.btAction({ address: dev.address, action });
        if (btStatus) {
          btStatus.textContent =
            r && r.ok ? `${dev.name}: ${action === "connect" ? "conectado" : "desconectado"}.` : (r && r.error) || "falha no Bluetooth";
        }
        refreshBluetoothSettings();
      });
      btListBox.appendChild(row);
    }
  }

  if (btPowerChk) {
    btPowerChk.addEventListener("change", async () => {
      if (!window.anymousdex.hardware || !window.anymousdex.hardware.btPower) return;
      const res = await window.anymousdex.hardware.btPower(btPowerChk.checked);
      if (res && typeof res.enabled === "boolean") btPowerChk.checked = res.enabled;
      refreshBluetoothSettings();
    });
  }

  async function refreshAudioDevice() {
    const el = $("set-audio-device");
    if (!el) return;
    let name = "";
    try {
      const res = await window.anymousdex.files.read("/proc/asound/cards");
      if (res && res.content) {
        const line = res.content.split("\n").find((l) => /^\s*\d+\s+\[/.test(l));
        if (line) name = line.replace(/^\s*\d+\s+\[[^\]]*\]:\s*/, "").trim();
      }
    } catch (err) {
      /* sem /proc/asound */
    }
    if (!name && navigator.mediaDevices && navigator.mediaDevices.enumerateDevices) {
      try {
        const devices = await navigator.mediaDevices.enumerateDevices();
        const out = devices.find((d) => d.kind === "audiooutput" && d.label);
        if (out) name = out.label;
      } catch (err) {
        /* sem permissão */
      }
    }
    el.textContent = name || "Saída padrão do sistema (PulseAudio/PipeWire)";
  }

  // ---------------- Informações do sistema e da conta ----------------

  async function refreshSystemInfo() {
    if (!window.anymousdex.stats) return;
    try {
      const info = await window.anymousdex.stats.staticInfo();
      if (!info) return;
      const sysinfo = $("set-sysinfo");
      if (sysinfo) sysinfo.textContent = [info.hostname, info.distro, info.arch].filter(Boolean).join(" · ");
      const cpu = $("set-sys-cpu");
      if (cpu) cpu.textContent = [info.cpuBrand, info.cores ? `${info.cores} núcleos` : ""].filter(Boolean).join(" · ") || "--";
      const name = $("set-account-name");
      if (name) name.textContent = info.username || "Usuário";
      const avatar = $("set-account-avatar");
      if (avatar) avatar.textContent = (info.username || "U").slice(0, 1).toUpperCase();
      const host = $("set-account-host");
      if (host) host.textContent = [info.hostname, info.home].filter(Boolean).join(" · ") || "Conta local";
    } catch (err) {
      /* ignora */
    }
  }

  async function refreshKernelAndMemory() {
    if (!window.anymousdex.files) return;
    try {
      const k = await window.anymousdex.files.read("/proc/sys/kernel/osrelease");
      if (k && k.content) {
        const el = $("set-sys-kernel");
        if (el) el.textContent = k.content.trim();
      }
    } catch (err) {
      /* ignora */
    }
    try {
      const m = await window.anymousdex.files.read("/proc/meminfo");
      const match = m && m.content ? m.content.match(/^MemTotal:\s*(\d+)\s*kB/m) : null;
      if (match) {
        const el = $("set-sys-mem");
        if (el) el.textContent = fmtBytes(Number(match[1]) * 1024);
      }
    } catch (err) {
      /* ignora */
    }
  }

  // ---------------- Apps ----------------

  const PINNED_KEY = "anymousdex-taskbar-pinned";

  function pinnedAppList() {
    try {
      const value = JSON.parse(localStorage.getItem(PINNED_KEY) || "[]");
      return Array.isArray(value) ? value : [];
    } catch (err) {
      return [];
    }
  }

  function renderOurApps() {
    const box = $("set-apps-list");
    if (!box || !window.AdexDesktop) return;
    box.innerHTML = "";
    for (const [appName, conf] of Object.entries(AdexDesktop.apps)) {
      const row = document.createElement("button");
      row.type = "button";
      row.className = "settings-app-row";
      row.innerHTML = `<svg class="ic"><use href="#${conf.icon}"/></svg><span>${esc(conf.title)}</span>`;
      row.addEventListener("click", () => AdexDesktop.openApp(appName));
      box.appendChild(row);
    }
  }

  function renderPinnedApps() {
    const box = $("set-pinned-list");
    if (!box) return;
    const apps = pinnedAppList();
    box.innerHTML = "";
    let shown = 0;
    for (const appName of apps) {
      const conf = window.AdexDesktop && AdexDesktop.apps[appName];
      if (!conf) continue;
      shown += 1;
      const row = document.createElement("div");
      row.className = "settings-app-row";
      row.innerHTML = `<svg class="ic"><use href="#${conf.icon}"/></svg><span>${esc(conf.title)}</span>`;
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "tbtn";
      btn.textContent = "Desafixar";
      btn.addEventListener("click", () => {
        if (window.AdexDesktop) AdexDesktop.unpinApp(appName);
        renderPinnedApps();
      });
      row.appendChild(btn);
      box.appendChild(row);
    }
    if (!shown) box.innerHTML = '<div class="settings-empty">Nenhum app fixado na barra de tarefas.</div>';
  }

  let sysAppsCache = null;
  let sysAppsBusy = false;

  async function renderSystemApps(force) {
    const box = $("set-sys-apps-list");
    if (!box) return;
    if (!sysAppsCache || force) {
      if (sysAppsBusy) return;
      sysAppsBusy = true;
      box.innerHTML = '<div class="settings-empty">Carregando apps do sistema…</div>';
      try {
        sysAppsCache = (await window.anymousdex.system.apps()) || [];
      } catch (err) {
        sysAppsCache = [];
      }
      sysAppsBusy = false;
    }
    const search = $("set-sys-app-search");
    const query = (search ? search.value : "").trim().toLowerCase();
    const list = sysAppsCache.filter((item) => !query || String(item.name || "").toLowerCase().includes(query));
    const count = $("set-sys-apps-count");
    if (count) count.textContent = `${list.length} de ${sysAppsCache.length}`;
    box.innerHTML = "";
    if (!list.length) {
      box.innerHTML = '<div class="settings-empty">Nenhum app encontrado.</div>';
      return;
    }
    for (const item of list) {
      const row = document.createElement("button");
      row.type = "button";
      row.className = "settings-app-row";
      row.title = item.exec || item.file || "";
      const icon = item.iconUrl
        ? `<img class="ic" src="${item.iconUrl}" alt="" draggable="false">`
        : '<svg class="ic"><use href="#icon-files"/></svg>';
      row.innerHTML = `${icon}<span>${esc(item.name)}</span>`;
      row.addEventListener("click", async () => {
        const res = await window.anymousdex.system.launchApp(item.file);
        if (res && res.error && count) count.textContent = res.error;
      });
      box.appendChild(row);
    }
  }

  const sysAppsSearch = $("set-sys-app-search");
  if (sysAppsSearch) sysAppsSearch.addEventListener("input", () => renderSystemApps(false));

  // ---------------- Hora e Idioma ----------------

  function updateTimeInfo() {
    const now = new Date();
    const tz = $("set-timezone");
    if (tz) {
      const zone = (Intl.DateTimeFormat().resolvedOptions() || {}).timeZone || "local";
      const off = -now.getTimezoneOffset();
      const sign = off >= 0 ? "+" : "-";
      const hh = String(Math.floor(Math.abs(off) / 60)).padStart(2, "0");
      const mm = String(Math.abs(off) % 60).padStart(2, "0");
      tz.textContent = `${zone} · UTC${sign}${hh}:${mm}`;
    }
    const lang = $("set-language");
    if (lang) {
      const locale = navigator.language || "pt-BR";
      lang.textContent = `Interface: Português (Brasil) · pt-BR${locale && locale !== "pt-BR" ? ` · sistema: ${locale}` : ""}`;
    }
    const clock = $("set-current-time");
    if (clock) clock.textContent = now.toLocaleString("pt-BR", { dateStyle: "full", timeStyle: "medium" });
  }
  setInterval(updateTimeInfo, 1000);

  const dateTimeBtn = $("set-open-datetime-settings");
  if (dateTimeBtn) {
    dateTimeBtn.addEventListener("click", async () => {
      const status = $("set-datetime-status");
      if (status) status.textContent = "Abrindo…";
      if (!window.anymousdex.system || !window.anymousdex.system.openSettings) {
        if (status) status.textContent = "indisponível";
        return;
      }
      const res = await window.anymousdex.system.openSettings();
      if (status) status.textContent = res && res.ok ? "Configurações do sistema abertas." : (res && res.error) || "não encontradas";
    });
  }

  // ---------------- Privacidade ----------------

  function browserHistoryCount() {
    try {
      const list = JSON.parse(localStorage.getItem("anymousdex-browser-history") || "[]");
      return Array.isArray(list) ? list.length : 0;
    } catch (err) {
      return 0;
    }
  }

  async function refreshPrivacyCounts() {
    const notif = $("set-notif-count");
    if (notif) {
      const count = window.AdexFlyouts ? AdexFlyouts.getNotifications().length : 0;
      notif.textContent = count ? `${count} na Central de Ações` : "Nenhuma notificação";
    }
    const hist = $("set-browser-history-count");
    if (hist) hist.textContent = `${browserHistoryCount()} item(ns)`;
    const dnd = $("set-dnd");
    if (dnd && window.AdexFlyouts) dnd.checked = Boolean(AdexFlyouts.getQuickActions().dnd);
    const downloadsNote = $("set-downloads-count");
    if (downloadsNote && window.anymousdex.browser && window.anymousdex.browser.downloads) {
      try {
        const list = await window.anymousdex.browser.downloads();
        downloadsNote.textContent = `${Array.isArray(list) ? list.length : 0} arquivo(s)`;
      } catch (err) {
        downloadsNote.textContent = "--";
      }
    }
    const clipNote = $("set-clipboard-count");
    if (clipNote && window.anymousdex.clipboard && window.anymousdex.clipboard.list) {
      try {
        const list = await window.anymousdex.clipboard.list();
        clipNote.textContent = `${Array.isArray(list) ? list.length : 0} item(ns)`;
      } catch (err) {
        clipNote.textContent = "--";
      }
    }
  }

  const clearHistoryBtn = $("set-clear-browser-history");
  if (clearHistoryBtn) {
    clearHistoryBtn.addEventListener("click", () => {
      const clear = $("bw-history-clear");
      if (clear) clear.click();
      try {
        localStorage.setItem("anymousdex-browser-history", "[]");
      } catch (err) {
        /* ignora */
      }
      const status = $("set-privacy-status");
      if (status) status.textContent = "Histórico do navegador limpo.";
      refreshPrivacyCounts();
    });
  }

  const clearDownloadsBtn = $("set-clear-downloads");
  if (clearDownloadsBtn) {
    clearDownloadsBtn.addEventListener("click", () => {
      const clear = $("bw-downloads-clear");
      if (clear) clear.click();
      const status = $("set-privacy-status");
      if (status) status.textContent = "Downloads do navegador limpos.";
      setTimeout(refreshPrivacyCounts, 500);
    });
  }

  const clearClipBtn = $("set-clear-clipboard");
  if (clearClipBtn) {
    clearClipBtn.addEventListener("click", async () => {
      if (!window.anymousdex.clipboard) return;
      await window.anymousdex.clipboard.clear();
      const status = $("set-privacy-status");
      if (status) status.textContent = "Histórico da área de transferência limpo.";
      refreshPrivacyCounts();
    });
  }

  // ---------------- Atualização e Segurança ----------------

  const REPO_URL = "https://github.com/anymousdark/anymousdex";

  function openInBrowser(url) {
    if (window.AdexDesktop) window.AdexDesktop.openApp("browser");
    if (window.AdexBrowser) window.AdexBrowser.navigate(url);
  }

  async function detectSessionType() {
    const el = $("set-session-type");
    if (!el) return;
    let session = "";
    try {
      if (window.anymousdex.system && window.anymousdex.system.session) {
        const info = await window.anymousdex.system.session();
        if (info) {
          if (info.wayland) session = `Wayland (${info.wayland})`;
          else if (info.display) session = `X11 (${info.display})`;
          else if (info.sessionType) session = info.sessionType;
          if (info.ozone) session += `${session ? " · " : ""}ozone ${info.ozone}`;
          if (info.desktop) session += ` · ${info.desktop}`;
        }
      }
    } catch (err) {
      /* ignora */
    }
    if (!session) {
      try {
        const env = await window.anymousdex.files.read("/proc/self/environ");
        const vars = {};
        if (env && env.content) {
          for (const pair of env.content.split("\0")) {
            const idx = pair.indexOf("=");
            if (idx > 0) vars[pair.slice(0, idx)] = pair.slice(idx + 1);
          }
        }
        if (vars.WAYLAND_DISPLAY) session = `Wayland (${vars.WAYLAND_DISPLAY})`;
        else if (vars.DISPLAY) session = `X11 (${vars.DISPLAY})`;
        else if (vars.XDG_SESSION_TYPE) session = vars.XDG_SESSION_TYPE;
      } catch (err) {
        /* ignora */
      }
    }
    el.textContent = session || "desconhecida";
  }

  function refreshLockStatus() {
    const el = $("set-lock-status");
    if (!el) return;
    const minutes = Number(AdexSettings.get("autoLockMinutes")) || 0;
    el.textContent = minutes ? `Bloqueio automático após ${minutes} min` : "Bloqueio automático desligado";
  }

  const lockSecurityBtn = $("set-lock-security");
  if (lockSecurityBtn) {
    lockSecurityBtn.addEventListener("click", () => {
      closeSettings();
      if (window.AdexFlyouts) window.AdexFlyouts.lock();
    });
  }

  const autoUpdateChk = $("set-auto-update");
  if (autoUpdateChk) {
    autoUpdateChk.checked = AdexSettings.get("autoUpdateCheck") !== false;
    autoUpdateChk.addEventListener("change", () => AdexSettings.set("autoUpdateCheck", autoUpdateChk.checked));
  }

  function compareVersions(a, b) {
    const pa = String(a || "").replace(/^v/, "").split(".").map((n) => parseInt(n, 10) || 0);
    const pb = String(b || "").replace(/^v/, "").split(".").map((n) => parseInt(n, 10) || 0);
    for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
      if ((pa[i] || 0) !== (pb[i] || 0)) return (pa[i] || 0) - (pb[i] || 0);
    }
    return 0;
  }

  const UPDATE_CHECK_KEY = "anymousdex-last-update-check";
  let latestReleaseUrl = "";

  async function checkForUpdates(manual) {
    const status = $("set-update-status");
    try {
      localStorage.setItem(UPDATE_CHECK_KEY, String(Date.now()));
      if (manual && status) status.textContent = "Verificando…";
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 8000);
      const res = await fetch("https://api.github.com/repos/anymousdark/anymousdex/releases/latest", {
        headers: { Accept: "application/vnd.github+json" },
        signal: ctrl.signal,
      });
      clearTimeout(timer);
      const data = await res.json().catch(() => ({}));
      const latest = String(data.tag_name || "").replace(/^v/, "");
      if (!latest) throw new Error("sem resposta");
      latestReleaseUrl = data.html_url || `${REPO_URL}/releases/latest`;
      if (compareVersions(latest, appVersion) > 0) {
        if (status) status.textContent = `Nova versão v${latest} disponível (instalada: ${appVersion}).`;
        if (window.AdexFlyouts) {
          window.AdexFlyouts.notify({
            title: "Atualização disponível",
            body: `AnymousDEX v${latest} saiu. Baixa o .deb novo, instala e recarrega com Alt+F12.`,
            icon: "icon-ui-refresh",
          });
        }
        if (manual) openInBrowser(latestReleaseUrl);
        return latest;
      }
      if (status) status.textContent = `Você está na versão mais recente (${appVersion}).`;
      return "";
    } catch (err) {
      if (status) status.textContent = manual ? "Não foi possível verificar (sem internet?)." : "";
      return "";
    }
  }

  const checkUpdateBtn = $("set-check-update");
  if (checkUpdateBtn) {
    checkUpdateBtn.addEventListener("click", () => checkForUpdates(true));
  }

  // Verificação automática no arranque (no máx. de 12 em 12 horas).
  setTimeout(() => {
    if (AdexSettings.get("autoUpdateCheck") === false) return;
    const last = Number(localStorage.getItem(UPDATE_CHECK_KEY) || 0);
    if (Date.now() - last < 12 * 3600 * 1000) return;
    checkForUpdates(false);
  }, 8000);

  const openRepoBtn = $("set-open-repo");
  if (openRepoBtn) openRepoBtn.addEventListener("click", () => openInBrowser(REPO_URL));
  const aboutRepoBtn = $("set-about-repo");
  if (aboutRepoBtn) aboutRepoBtn.addEventListener("click", () => openInBrowser(REPO_URL));

  function fillAboutInfo() {
    const aboutVersion = $("set-about-version");
    if (aboutVersion) aboutVersion.textContent = appVersion;
    const base = $("set-about-electron");
    if (base) {
      const match = navigator.userAgent.match(/Electron\/([\d.]+)/);
      base.textContent = match ? `Electron ${match[1]} · Linux` : "Electron · Linux";
    }
  }

  const signoutBtn = $("set-signout");
  if (signoutBtn) {
    signoutBtn.addEventListener("click", () => {
      if (!window.confirm("Sair do AnymousDEX? Os apps abertos serão fechados.")) return;
      window.anymousdex.window.close();
    });
  }

  // ---------------- Desempenho: métricas e FPS ----------------

  async function refreshAppMetrics() {
    if (!window.anymousdex.system || !window.anymousdex.system.metrics) return;
    try {
      const metrics = await window.anymousdex.system.metrics();
      if (!metrics || metrics.error) return;
      const memory = fmtBytes((Number(metrics.memoryKB) || 0) * 1024);
      const memEl = $("set-app-memory");
      if (memEl) memEl.textContent = memory;
      const procEl = $("set-app-processes");
      if (procEl) procEl.textContent = String(metrics.processes || 0);
      const usage = $("set-app-usage");
      if (usage) usage.textContent = `${memory} em ${metrics.processes || 0} processos`;
    } catch (err) {
      /* ignora */
    }
  }

  function refreshMinimizedCount() {
    const el = $("set-minimized-count");
    if (!el) return;
    const list = window.AdexDesktop && AdexDesktop.getMinimizedApps ? AdexDesktop.getMinimizedApps() : [];
    el.textContent = list.length ? `${list.length}: ${list.join(", ")}` : "Nenhuma janela minimizada";
  }

  const closeMinBtn = $("set-close-minimized");
  if (closeMinBtn) {
    closeMinBtn.addEventListener("click", () => {
      if (window.AdexDesktop && AdexDesktop.closeMinimizedApps) AdexDesktop.closeMinimizedApps();
      refreshMinimizedCount();
    });
  }

  const clearCacheBtn = $("set-clear-browser-cache");
  if (clearCacheBtn) {
    clearCacheBtn.addEventListener("click", async () => {
      const status = $("set-browser-cache-status");
      if (status) status.textContent = "Limpando…";
      const res =
        window.anymousdex.browser && window.anymousdex.browser.clearCache
          ? await window.anymousdex.browser.clearCache()
          : { error: "indisponível" };
      if (status) status.textContent = res && res.ok ? "Cache limpo." : (res && res.error) || "falha ao limpar";
    });
  }

  const openMonitorBtn = $("set-open-monitor");
  if (openMonitorBtn) {
    openMonitorBtn.addEventListener("click", () => {
      if (window.AdexDesktop) window.AdexDesktop.openApp("monitor");
    });
  }

  const fpsCanvas = $("set-fps-canvas");
  let fpsRaf = null;
  let fpsFrames = 0;
  let fpsLast = 0;
  const fpsHistory = [];

  function drawFps() {
    if (!fpsCanvas) return;
    const ctx = fpsCanvas.getContext("2d");
    if (!ctx) return;
    const w = fpsCanvas.width;
    const h = fpsCanvas.height;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = "rgba(127,127,127,0.10)";
    ctx.fillRect(0, 0, w, h);
    const barW = w / 40;
    const accent = getComputedStyle(document.documentElement).getPropertyValue("--accent-2").trim() || "#4cc2ff";
    fpsHistory.forEach((value, i) => {
      const ratio = Math.min(1, value / 120);
      const barH = Math.max(2, ratio * (h - 4));
      ctx.fillStyle = value >= 50 ? accent : "#e8a33d";
      ctx.fillRect(i * barW + 1, h - barH, Math.max(1, barW - 2), barH);
    });
  }

  function fpsTick(now) {
    if (!fpsLast) fpsLast = now;
    fpsFrames += 1;
    const elapsed = now - fpsLast;
    if (elapsed >= 500) {
      const fps = Math.round((fpsFrames * 1000) / elapsed);
      fpsFrames = 0;
      fpsLast = now;
      const value = $("set-fps-value");
      if (value) value.textContent = String(fps);
      fpsHistory.push(fps);
      if (fpsHistory.length > 40) fpsHistory.shift();
      drawFps();
    }
    fpsRaf = requestAnimationFrame(fpsTick);
  }

  function startFpsMeter() {
    if (fpsRaf != null || document.visibilityState !== "visible") return;
    fpsLast = 0;
    fpsFrames = 0;
    fpsRaf = requestAnimationFrame(fpsTick);
  }

  function stopFpsMeter() {
    if (fpsRaf == null) return;
    cancelAnimationFrame(fpsRaf);
    fpsRaf = null;
  }

  // ---------------- Ativação por categoria ----------------

  function refreshSectionExtras(section) {
    if (section === "sistema") {
      refreshSettingsHardware();
      refreshKernelAndMemory();
      refreshSystemInfo();
      syncGraphicsQuality();
    } else if (section === "desempenho") {
      refreshAppMetrics();
      refreshMinimizedCount();
      syncGraphicsQuality();
      startFpsMeter();
    } else if (section === "dispositivos") {
      refreshBluetoothSettings();
      refreshAudioDevice();
      refreshSettingsHardware();
    } else if (section === "rede") {
      refreshSettingsHardware();
    } else if (section === "personalizacao") {
      syncGraphicsQuality();
    } else if (section === "apps") {
      renderOurApps();
      renderPinnedApps();
      renderSystemApps(false);
    } else if (section === "contas") {
      refreshSystemInfo();
    } else if (section === "hora-idioma") {
      updateTimeInfo();
    } else if (section === "jogos") {
      syncGameMode();
    } else if (section === "acessibilidade") {
      syncContrastIcons();
    } else if (section === "privacidade") {
      refreshPrivacyCounts();
    } else if (section === "atualizacao") {
      detectSessionType();
      refreshLockStatus();
      fillAboutInfo();
    } else if (section === "sobre") {
      fillAboutInfo();
    }
    if (section !== "desempenho") stopFpsMeter();
  }

  function activeSettingsSection() {
    const active = document.querySelector(".settings-section.active");
    return active ? active.dataset.section : "sistema";
  }

  // Ícones em alto contraste (Acessibilidade) reutiliza o ajuste de estilo dos ícones.
  const contrastChk = $("set-contrast-icons");
  function syncContrastIcons() {
    if (contrastChk) contrastChk.checked = AdexSettings.get("iconStyle") === "contrast";
  }
  if (contrastChk) {
    contrastChk.addEventListener("change", () => {
      const style = contrastChk.checked ? "contrast" : "color";
      AdexSettings.set("iconStyle", style);
      applyIconStyle(style);
      if (iconStyleSel) iconStyleSel.value = style;
    });
  }

  // ---------------- Botões que abrem flyouts / janelas ----------------

  function openNetworkFlyout(tab) {
    const btn = $("tray-net");
    if (btn) btn.click();
    if (!tab) return;
    const tabBtn = document.querySelector(`.nf-tab[data-nf-tab="${tab}"]`);
    if (tabBtn) tabBtn.click();
  }

  const netFlyoutBtn = $("set-open-network-flyout");
  if (netFlyoutBtn) netFlyoutBtn.addEventListener("click", () => openNetworkFlyout("bt"));
  const netBtn = $("set-open-network");
  if (netBtn) netBtn.addEventListener("click", () => openNetworkFlyout("wifi"));

  const networkSettingsBtn = $("set-system-network-settings");
  if (networkSettingsBtn) {
    networkSettingsBtn.addEventListener("click", async () => {
      const status = $("set-network-settings-status");
      if (status) status.textContent = "Abrindo…";
      if (!window.anymousdex.system || !window.anymousdex.system.openSettings) {
        if (status) status.textContent = "indisponível";
        return;
      }
      const res = await window.anymousdex.system.openSettings();
      if (status) status.textContent = res && res.ok ? "Configurações abertas." : (res && res.error) || "não encontradas";
    });
  }

  // ---------------- Intervalos de atualização ----------------

  setInterval(() => {
    if (document.visibilityState !== "visible" || !settingsWin || settingsWin.hidden) return;
    if (activeSettingsSection() === "desempenho") {
      refreshAppMetrics();
      refreshMinimizedCount();
    }
  }, 2000);

  setInterval(() => {
    if (!settingsWin || settingsWin.hidden) return;
    if (activeSettingsSection() === "privacidade") refreshPrivacyCounts();
  }, 5000);

  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible" && settingsWin && !settingsWin.hidden && activeSettingsSection() === "desempenho") {
      startFpsMeter();
    } else {
      stopFpsMeter();
    }
  });

  setupMirrors();

  syncSettingsInputs();

  // ------------------------------------------------------------------ //
  // Papel de parede
  // ------------------------------------------------------------------ //

  function applyWallpaper() {
    const resolved = window.AdexWallpapers ? AdexWallpapers.resolve(AdexSettings.get("wallpaper")) : null;
    const area = $("desktop-area");
    if (resolved) {
      area.classList.add("custom-wall");
      area.style.backgroundImage = `url("${resolved}")`;
    } else {
      area.classList.remove("custom-wall");
      area.style.backgroundImage = "";
    }
    for (const thumb of document.querySelectorAll(".wall-thumb")) {
      thumb.classList.toggle("active", thumb.dataset.wall === AdexSettings.get("wallpaper"));
    }
  }

  // Slideshow: alterna entre os papéis de parede embutidos no intervalo escolhido.
  let wallpaperSlideshowTimer = null;
  let wallpaperSlideshowAt = 0;

  function applyWallpaperSlideshow(minutes) {
    const value = Number(minutes) || 0;
    if (wallpaperSlideshowTimer) {
      clearInterval(wallpaperSlideshowTimer);
      wallpaperSlideshowTimer = null;
    }
    if (value <= 0 || !window.AdexWallpapers) return;
    wallpaperSlideshowAt = Date.now();
    wallpaperSlideshowTimer = setInterval(() => {
      const currentMinutes = Number(AdexSettings.get("wallpaperSlideshow")) || 0;
      if (currentMinutes <= 0) return;
      if (Date.now() - wallpaperSlideshowAt < currentMinutes * 60000) return;
      wallpaperSlideshowAt = Date.now();
      const list = AdexWallpapers.list || [];
      if (!list.length) return;
      const current = AdexSettings.get("wallpaper");
      const idx = list.findIndex((preset) => `preset:${preset.id}` === current);
      const next = list[(idx + 1) % list.length];
      if (next) AdexSettings.set("wallpaper", `preset:${next.id}`);
    }, 1000);
  }

  function buildWallpaperGallery() {
    const gallery = $("wallpaper-gallery");
    if (!gallery || !window.AdexWallpapers) return;
    for (const preset of AdexWallpapers.list) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "wall-thumb";
      btn.title = preset.label;
      btn.dataset.wall = `preset:${preset.id}`;
      btn.style.backgroundImage = `url("${AdexWallpapers.resolve(btn.dataset.wall)}")`;
      btn.addEventListener("click", () => {
        AdexSettings.set("wallpaper", btn.dataset.wall);
        applyWallpaper();
      });
      gallery.appendChild(btn);
    }
  }

  function downscaleImage(dataUrl, maxW = 1920, maxH = 1200, quality = 0.85) {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxW / img.width, maxH / img.height);
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", quality));
      };
      img.onerror = () => resolve(null);
      img.src = dataUrl;
    });
  }

  $("set-wallpaper").addEventListener("click", async () => {
    const res = await window.anymousdex.dialog.openImage();
    if (!res || !res.dataUrl) return;
    const compressed = await downscaleImage(res.dataUrl);
    if (compressed) {
      AdexSettings.set("wallpaper", compressed);
      applyWallpaper();
    }
  });

  AdexSettings.onChange((key) => {
    if (key === "wallpaper" || key === "*") applyWallpaper();
    if (key === "wallpaperSlideshow" || key === "*") applyWallpaperSlideshow(AdexSettings.get("wallpaperSlideshow"));
    if (key === "showWidgets" || key === "*") {
      if (widgetsChk) widgetsChk.checked = AdexSettings.get("showWidgets") !== false;
    }
    if (key === "reduceMotion" || key === "*") {
      if (reduceMotionChk) reduceMotionChk.checked = Boolean(AdexSettings.get("reduceMotion"));
      applyReduceMotion(AdexSettings.get("reduceMotion"));
    }
    if (key === "performanceMode" || key === "*") {
      if (performanceModeChk) performanceModeChk.checked = Boolean(AdexSettings.get("performanceMode"));
      applyPerformanceMode(AdexSettings.get("performanceMode"));
    }
    if (key === "transparency" || key === "*") {
      if (transparencyChk) transparencyChk.checked = AdexSettings.get("transparency") !== false;
      applyTransparency(AdexSettings.get("transparency") !== false);
    }
    if (key === "uiScale" || key === "*") {
      if (uiScaleSel) uiScaleSel.value = String(AdexSettings.get("uiScale") || 100);
      applyUiScale(AdexSettings.get("uiScale"));
    }
    if (key === "tileSize" || key === "*") {
      if (tileSizeSel) tileSizeSel.value = AdexSettings.get("tileSize") || "medium";
      applyTileSize(AdexSettings.get("tileSize"));
    }
    if (key === "taskbarLabels" || key === "*") {
      if (taskbarLabelsChk) taskbarLabelsChk.checked = Boolean(AdexSettings.get("taskbarLabels"));
      document.body.classList.toggle("taskbar-labels", Boolean(AdexSettings.get("taskbarLabels")));
    }
    if (key === "iconStyle" || key === "*") {
      if (iconStyleSel) iconStyleSel.value = AdexSettings.get("iconStyle") || "color";
      applyIconStyle(AdexSettings.get("iconStyle"));
      syncContrastIcons();
    }
    if (key === "iconTheme" || key === "*") {
      syncIconThemeSelect();
      applyIconTheme(AdexSettings.get("iconTheme"));
    }
    if (key === "accentColor" || key === "*") {
      applyAccent(AdexSettings.get("accentColor"));
      if (accentInput) syncSettingsInputs();
    }
    syncGameMode();
    syncGraphicsQuality();
    syncMirrors();
  });

  buildWallpaperGallery();
  applyWallpaper();
  applyWallpaperSlideshow(AdexSettings.get("wallpaperSlideshow"));

  // ------------------------------------------------------------------ //
  // Abas do terminal
  // ------------------------------------------------------------------ //

  $("tab-add").addEventListener("click", () => window.AdexTerm.newTab());

  // ------------------------------------------------------------------ //
  // Atalhos
  // ------------------------------------------------------------------ //

  document.addEventListener("keydown", (ev) => {
    if (window.AdexFlyouts && window.AdexFlyouts.isLocked && window.AdexFlyouts.isLocked()) return;

    const keyLower = ev.key ? ev.key.toLowerCase() : "";
    if ((ev.ctrlKey && ev.altKey && keyLower === "l") || (ev.metaKey && !ev.ctrlKey && !ev.altKey && keyLower === "l")) {
      ev.preventDefault();
      if (window.AdexFlyouts) window.AdexFlyouts.lock();
      return;
    }

    if (ev.key === "F11") {
      if (window.anymousdex.isShell) return;
      ev.preventDefault();
      window.anymousdex.window.fullscreen();
      return;
    }

    if (ev.key === "Escape" && settingsWin && !settingsWin.hidden) {
      closeSettings();
      return;
    }

    if (ev.ctrlKey && ev.shiftKey) {
      const k = ev.key.toLowerCase();
      if (k === "t") {
        ev.preventDefault();
        window.AdexDesktop.openApp("terminal");
        window.AdexTerm.newTab();
      } else if (k === "w") {
        ev.preventDefault();
        const tab = window.AdexTerm.activeTab;
        if (tab) window.AdexTerm.closeTab(tab);
      }
      return;
    }

    if (ev.ctrlKey && !ev.shiftKey && !ev.altKey) {
      if (ev.key === "1") window.AdexDesktop.openApp("terminal");
      else if (ev.key === "2") window.AdexDesktop.openApp("browser");
      else if (ev.key === "3") window.AdexDesktop.openApp("editor");
      else if (ev.key === "4") openSettings();
      else if (ev.key.toLowerCase() === "e") {
        ev.preventDefault();
        window.AdexDesktop.openApp("files");
      } else if (ev.key.toLowerCase() === "k") {
        ev.preventDefault();
        window.AdexDesktop.focusSearch();
      }
    }
  });

  // ------------------------------------------------------------------ //
  // Resize
  // ------------------------------------------------------------------ //

  let resizeTimer = null;
  window.addEventListener("resize", () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      if (window.AdexTerm) window.AdexTerm.refitActive();
    }, 80);
  });

  // ------------------------------------------------------------------ //
  // Boot
  // ------------------------------------------------------------------ //

  window.AdexDesktop.openApp("files");
  window.AdexDesktop.openApp("terminal");
  if (window.AdexTerm) window.AdexTerm.newTab();

  window.AdexShell = {
    switchView: (name) => window.AdexDesktop.openApp(name),
    openApp: (name) => window.AdexDesktop.openApp(name),
    openSettings,
    closeSettings,
  };
})();
