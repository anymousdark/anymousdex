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
  const taskbarLabelsChk = $("set-taskbar-labels");
  const tileSizeSel = $("set-tile-size");
  const iconStyleSel = $("set-icon-style");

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
    if (window.AdexDesktop) window.AdexDesktop.openApp("settings");
    refreshSettingsHardware();
  }

  function closeSettings() {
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
    if (autoSyncChk) autoSyncChk.checked = S.get("autoSync") !== false;
    if (transparencyChk) transparencyChk.checked = S.get("transparency") !== false;
    if (deskIconSizeSel) deskIconSizeSel.value = localStorage.getItem("anymousdex-desktop-icon-size") || "medium";
    if (taskbarIconSizeSel) taskbarIconSizeSel.value = localStorage.getItem("anymousdex-taskbar-icon-size") || "medium";
    if (uiScaleSel) uiScaleSel.value = String(S.get("uiScale") || 100);
    if (taskbarLabelsChk) taskbarLabelsChk.checked = Boolean(S.get("taskbarLabels"));
    if (autoHideTaskbarChk) autoHideTaskbarChk.checked = Boolean(S.get("autoHideTaskbar"));
    if (tileSizeSel) tileSizeSel.value = S.get("tileSize") || "medium";
    if (iconStyleSel) iconStyleSel.value = S.get("iconStyle") || "color";
    if (restoreAppsChk) restoreAppsChk.checked = Boolean(S.get("restoreApps"));
    if (dndChk && window.AdexFlyouts) dndChk.checked = Boolean(AdexFlyouts.getQuickActions().dnd);
    if (accentInput) {
      accentInput.value =
        S.get("accentColor") ||
        getComputedStyle(document.documentElement).getPropertyValue("--accent-fill").trim() ||
        "#0078d4";
    }
    if (themeSelect) themeSelect.value = document.documentElement.dataset.theme;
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

  if (window.anymousdex.system && $("settings-version")) {
    window.anymousdex.system
      .version()
      .then((v) => {
        $("settings-version").textContent = v || "--";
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
    clockSecondsChk.addEventListener("change", () => AdexSettings.set("clockSeconds", clockSecondsChk.checked));
  }
  if (autoLockSelect) {
    autoLockSelect.addEventListener("change", () =>
      AdexSettings.set("autoLockMinutes", parseInt(autoLockSelect.value, 10) || 0)
    );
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
    });
  }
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

  $("settings-reset").addEventListener("click", () => {
    AdexSettings.reset();
    syncSettingsInputs();
    applyTheme("dark");
    applyAccent("");
    applyReduceMotion(false);
    applyIconStyle(AdexSettings.get("iconStyle"));
    applyWallpaper();
    tickClock();
  });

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
    if (key === "accentColor" || key === "*") {
      applyAccent(AdexSettings.get("accentColor"));
      if (accentInput) syncSettingsInputs();
    }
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
