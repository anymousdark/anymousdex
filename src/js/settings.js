/* Configurações persistentes do app (localStorage) com listeners. */

window.AdexSettings = (() => {
  const DEFAULTS = {
    termFontSize: 13.5,
    cursorBlink: true,
    scrollback: 2000,
    showSidebar: true,
    homepage: "https://duckduckgo.com",
    editorFontSize: 13,
    wallpaper: "preset:hero",
    showWidgets: false,
    accentColor: "",
    reduceMotion: false,
    performanceMode: false,
    autoSync: true,
    autoHideTaskbar: false,
    termCopyOnSelect: false,
    lockPassword: true,
    cornerRadius: 0,
    breakReminderMinutes: 0,
    taskbarPosition: "bottom",
    clockSeconds: false,
    clockFormat: "24h",
    clockDateFormat: "dd/mm/aaaa",
    wallpaperSlideshow: 0,
    hotCorner: "off",
    hotCornerPosition: "bottom-right",
    autoLockMinutes: 0,
    transparency: true,
    uiScale: 100,
    taskbarLabels: false,
    tileSize: "medium",
    iconStyle: "color",
    iconTheme: "",
    autoUpdateCheck: true,
    restoreApps: false,
  };

  const KEY = "anymousdex-settings";
  let data = { ...DEFAULTS };

  try {
    data = { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) || "{}") };
  } catch (err) {
    data = { ...DEFAULTS };
  }

  const listeners = new Set();

  function persist() {
    localStorage.setItem(KEY, JSON.stringify(data));
  }

  function get(key) {
    return data[key];
  }

  function set(key, value) {
    data[key] = value;
    persist();
    listeners.forEach((cb) => cb(key, value));
  }

  function reset() {
    data = { ...DEFAULTS };
    persist();
    listeners.forEach((cb) => cb("*", null));
  }

  function onChange(cb) {
    listeners.add(cb);
  }

  return { DEFAULTS, get, set, reset, onChange };
})();
