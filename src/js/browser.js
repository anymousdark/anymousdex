/* Navegador embutido (webview) com abas, favoritos, zoom, progresso e atalhos.
   Cada aba cria a sua webview só quando é ativada (economia de memória). */

(() => {
  const $ = (id) => document.getElementById(id);
  const slot = $("browser-slot");
  const urlInput = $("bw-url");
  const tabList = $("bw-tab-list");
  const progress = $("bw-progress");
  const bookmarksBar = $("bw-bookmarks");
  const zoomBtn = $("bw-zoom");
  const bookmarkBtn = $("bw-bookmark");
  const BOOKMARK_KEY = "anymousdex-browser-bookmarks";

  let tabs = [];
  let tabSeq = 0;
  let activeId = 0;
  const closedTabs = [];

  const escapeHtml = (value) =>
    String(value).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  const homepage = () => (window.AdexSettings ? AdexSettings.get("homepage") : "https://duckduckgo.com");
  const activeTab = () => tabs.find((t) => t.id === activeId) || tabs[0] || null;

  function normalizeUrl(raw) {
    const url = (raw || "").trim();
    if (!url) return null;
    if (/^(https?|file):\/\//i.test(url)) return url;
    if (/^[\w-]+(\.[\w-]+)+([\/?#].*)?$/.test(url)) return `https://${url}`;
    return `https://duckduckgo.com/?q=${encodeURIComponent(url)}`;
  }

  function safeUrl(view) {
    try {
      return view.getURL();
    } catch (err) {
      return "";
    }
  }

  // ------------------------------------------------------------------ //
  // Abas
  // ------------------------------------------------------------------ //

  function renderTabs() {
    tabList.innerHTML = "";
    for (const tab of tabs) {
      const el = document.createElement("button");
      el.className = "bw-tab" + (tab.id === activeId ? " active" : "");
      el.title = tab.title || tab.url || "Nova guia";
      el.innerHTML = `<span class="bw-tab-title">${escapeHtml(tab.title || "Nova guia")}</span>
        <span class="bw-tab-close" title="Fechar aba"><svg class="ic"><use href="#icon-ui-close"/></svg></span>`;
      el.addEventListener("click", (ev) => {
        if (ev.target.closest(".bw-tab-close")) closeTab(tab);
        else setActive(tab);
      });
      tabList.appendChild(el);
      tab.btn = el;
    }
  }

  function updateToolbar() {
    const tab = activeTab();
    const view = tab && tab.view;
    const canBack = Boolean(tab && tab.histIdx > 0);
    const canFwd = Boolean(tab && tab.histIdx >= 0 && tab.histIdx < tab.history.length - 1);
    $("bw-back").disabled = !canBack;
    $("bw-forward").disabled = !canFwd;
    zoomBtn.textContent = `${Math.round(((tab && tab.zoom) || 1) * 100)}%`;
    const url = view ? safeUrl(view) : tab && tab.url;
    bookmarkBtn.classList.toggle("active", Boolean(url && bookmarks.some((b) => b.url === url)));
    progress.classList.toggle("loading", Boolean(tab && tab.loading));
  }

  function setActive(tab) {
    if (!tab) return;
    activeId = tab.id;
    for (const t of tabs) {
      if (t.view) t.view.style.display = t === tab ? "flex" : "none";
    }
    const url = tab.view ? safeUrl(tab.view) : tab.url;
    urlInput.value = url === "about:blank" ? "" : url || "";
    for (const t of tabs) {
      if (t.btn) t.btn.classList.toggle("active", t === tab);
    }
    updateToolbar();
  }

  function ensureView(tab) {
    if (tab.view) return tab.view;
    const view = document.createElement("webview");
    view.id = `browser-view-${tab.id}`;
    view.className = "browser-webview";
    view.setAttribute("src", "about:blank");
    view.setAttribute("partition", "persist:anymousdex-browser");
    view.style.display = tab.id === activeId ? "flex" : "none";
    slot.appendChild(view);

    tab.view = view;
    tab.ready = false;
    tab.loading = false;

    view.addEventListener("dom-ready", () => {
      tab.ready = true;
      try {
        view.setZoomFactor(tab.zoom || 1);
      } catch (err) {
        /* ignora */
      }
      if (tab.pendingUrl) {
        const url = tab.pendingUrl;
        tab.pendingUrl = null;
        load(tab, url);
      }
    });

    view.addEventListener("did-start-loading", () => {
      tab.loading = true;
      if (tab.id === activeId) progress.classList.add("loading");
    });

    view.addEventListener("did-stop-loading", () => {
      tab.loading = false;
      if (tab.id === activeId) {
        progress.classList.remove("loading");
        updateToolbar();
      }
    });

    view.addEventListener("did-navigate", (ev) => {
      tab.url = ev.url;
      if (tab.pendingHistory) tab.pendingHistory = false;
      else pushHistory(tab, ev.url);
      if (tab.id === activeId) urlInput.value = ev.url;
      updateToolbar();
    });

    view.addEventListener("did-navigate-in-page", (ev) => {
      tab.url = ev.url;
      if (tab.id === activeId) urlInput.value = ev.url;
    });

    view.addEventListener("page-title-updated", (ev) => {
      if (!ev.title) return;
      tab.title = ev.title;
      if (tab.btn) {
        tab.btn.title = ev.title;
        const span = tab.btn.querySelector(".bw-tab-title");
        if (span) span.textContent = ev.title;
      }
    });

    return view;
  }

  function load(tab, url) {
    const view = ensureView(tab);
    tab.url = url;
    view.loadURL(url).catch(() => {
      /* erro de rede já aparece na própria página */
    });
  }

  function pushHistory(tab, url) {
    if (!tab || !url || tab.pendingHistory) return;
    if (tab.history[tab.histIdx] === url) return;
    tab.history = tab.history.slice(0, tab.histIdx + 1);
    tab.history.push(url);
    tab.histIdx = tab.history.length - 1;
  }

  function navigate(raw) {
    const url = normalizeUrl(raw);
    if (!url) return;
    let tab = activeTab();
    if (!tab) tab = newTab("", true);
    if (!tab) return;
    const view = ensureView(tab);
    pushHistory(tab, url);
    if (!tab.ready) tab.pendingUrl = url;
    else
      view.loadURL(url).catch(() => {
        /* erro de rede já aparece na própria página */
      });
  }

  function newTab(url, activate = true) {
    const tab = {
      id: ++tabSeq,
      title: "Nova guia",
      url: url || "",
      zoom: 1,
      view: null,
      ready: false,
      pendingUrl: null,
      history: [],
      histIdx: -1,
      pendingHistory: false,
      loading: false,
      btn: null,
    };
    tabs.push(tab);
    renderTabs();
    if (activate) {
      activeId = tab.id;
      ensureView(tab);
      if (url) navigate(url);
      setActive(tab);
      if (!url) urlInput.focus();
    }
    updateToolbar();
    return tab;
  }

  function closeTab(tab) {
    const idx = tabs.indexOf(tab);
    if (idx === -1) return;
    if (tab.url) {
      closedTabs.push({ url: tab.url, title: tab.title });
      if (closedTabs.length > 10) closedTabs.shift();
    }
    if (tab.view) tab.view.remove();
    if (tab.btn) tab.btn.remove();
    tabs.splice(idx, 1);
    if (!tabs.length) {
      newTab(homepage());
      return;
    }
    if (activeId === tab.id) setActive(tabs[Math.max(0, idx - 1)]);
    else renderTabs();
  }

  // ------------------------------------------------------------------ //
  // Favoritos
  // ------------------------------------------------------------------ //

  let bookmarks = [];
  try {
    const stored = JSON.parse(localStorage.getItem(BOOKMARK_KEY) || "[]");
    bookmarks = Array.isArray(stored) ? stored : [];
  } catch (err) {
    bookmarks = [];
  }

  function persistBookmarks() {
    localStorage.setItem(BOOKMARK_KEY, JSON.stringify(bookmarks));
  }

  function renderBookmarks() {
    bookmarksBar.innerHTML = "";
    for (const bm of bookmarks) {
      const btn = document.createElement("button");
      btn.className = "bw-bookmark";
      btn.title = bm.url;
      btn.innerHTML = `<svg class="ic"><use href="#icon-ui-star"/></svg><span>${escapeHtml(bm.title || bm.url)}</span>`;
      btn.addEventListener("click", () => navigate(bm.url));
      btn.addEventListener("contextmenu", (ev) => {
        ev.preventDefault();
        bookmarks = bookmarks.filter((b) => b.url !== bm.url);
        persistBookmarks();
        renderBookmarks();
        updateToolbar();
      });
      bookmarksBar.appendChild(btn);
    }
  }

  function toggleBookmark() {
    const tab = activeTab();
    if (!tab) return;
    const url = tab.view ? safeUrl(tab.view) : tab.url;
    if (!url || url === "about:blank") return;
    const idx = bookmarks.findIndex((b) => b.url === url);
    if (idx !== -1) bookmarks.splice(idx, 1);
    else bookmarks.push({ url, title: tab.title || url });
    persistBookmarks();
    renderBookmarks();
    updateToolbar();
  }

  // ------------------------------------------------------------------ //
  // Zoom
  // ------------------------------------------------------------------ //

  function setZoom(delta) {
    const tab = activeTab();
    if (!tab) return;
    tab.zoom = Math.max(0.5, Math.min(2, Math.round((((tab.zoom || 1) + delta) * 10)) / 10));
    if (tab.view) {
      try {
        tab.view.setZoomFactor(tab.zoom);
      } catch (err) {
        /* ignora */
      }
    }
    updateToolbar();
  }

  // ------------------------------------------------------------------ //
  // Abertura / eventos
  // ------------------------------------------------------------------ //

  // ------------------------------------------------------------------ //
  // Localizar na página, mudo e DevTools
  // ------------------------------------------------------------------ //

  function openFind() {
    const tab = activeTab();
    if (!tab || !tab.view) return;
    $("bw-find").classList.remove("hidden");
    const input = $("bw-find-input");
    input.focus();
    input.select();
  }

  function closeFind() {
    $("bw-find").classList.add("hidden");
    const tab = activeTab();
    if (tab && tab.view) tab.view.stopFindInPage("clearSelection");
  }

  function findInPage(back) {
    const tab = activeTab();
    const input = $("bw-find-input");
    if (!tab || !tab.view || !input.value) return;
    tab.view.findInPage(input.value, { forward: !back, findNext: true });
  }

  function toggleMute() {
    const tab = activeTab();
    if (!tab || !tab.view) return;
    tab.muted = !tab.muted;
    tab.view.setAudioMuted(Boolean(tab.muted));
    if (tab.btn) tab.btn.classList.toggle("muted", Boolean(tab.muted));
  }

  function onShow() {
    if (!tabs.length) newTab(homepage());
    else setActive(activeTab());
  }

  // Fechar o app encerra as abas e as webviews (nova janela limpa ao reabrir).
  function reset() {
    for (const tab of tabs) {
      if (tab.view) tab.view.remove();
    }
    tabs = [];
    tabSeq = 0;
    activeId = 0;
    closedTabs.length = 0;
    urlInput.value = "";
    renderTabs();
    updateToolbar();
  }

  urlInput.addEventListener("keydown", (ev) => {
    if (ev.key === "Enter") {
      navigate(urlInput.value);
      ev.preventDefault();
    } else if (ev.key === "Escape") {
      const tab = activeTab();
      urlInput.value = tab && tab.view ? safeUrl(tab.view) : "";
      urlInput.blur();
    }
  });

  $("bw-find-input").addEventListener("input", () => findInPage(false));
  $("bw-find-input").addEventListener("keydown", (ev) => {
    ev.stopPropagation();
    if (ev.key === "Enter") {
      ev.preventDefault();
      findInPage(ev.shiftKey);
    } else if (ev.key === "Escape") {
      ev.preventDefault();
      closeFind();
    }
  });
  $("bw-find-next").addEventListener("click", () => findInPage(false));
  $("bw-find-prev").addEventListener("click", () => findInPage(true));
  $("bw-find-close").addEventListener("click", closeFind);

  $("bw-go").addEventListener("click", () => navigate(urlInput.value));
  $("bw-home").addEventListener("click", () => navigate(homepage()));
  $("bw-new-tab").addEventListener("click", () => newTab(homepage()));
  $("bw-bookmark").addEventListener("click", toggleBookmark);
  zoomBtn.addEventListener("click", () => setZoom(1 - ((activeTab() && activeTab().zoom) || 1)));
  function goHistory(delta) {
    const tab = activeTab();
    if (!tab || !tab.view) return;
    const next = tab.histIdx + delta;
    if (next < 0 || next >= tab.history.length) return;
    tab.histIdx = next;
    tab.pendingHistory = true;
    tab.view.loadURL(tab.history[next]).catch(() => {
      tab.pendingHistory = false;
    });
    updateToolbar();
  }

  $("bw-back").addEventListener("click", () => goHistory(-1));
  $("bw-forward").addEventListener("click", () => goHistory(1));
  $("bw-reload").addEventListener("click", () => {
    const tab = activeTab();
    if (!tab) return;
    if (tab.view) tab.view.reload();
    else if (tab.url) navigate(tab.url);
  });

  document.addEventListener("keydown", (ev) => {
    const win = document.querySelector('.win[data-app="browser"]');
    if (!win || win.hidden || !win.classList.contains("focused")) return;
    const mod = ev.ctrlKey || ev.metaKey;
    const key = ev.key.toLowerCase();
    if (mod && key === "l") {
      ev.preventDefault();
      urlInput.focus();
      urlInput.select();
    } else if (mod && key === "t") {
      ev.preventDefault();
      if (ev.shiftKey) {
        const closed = closedTabs.pop();
        newTab(closed ? closed.url : homepage());
      } else {
        newTab(homepage());
      }
    } else if (mod && key === "w") {
      ev.preventDefault();
      const tab = activeTab();
      if (tab) closeTab(tab);
    } else if (mod && ev.key === "Tab") {
      ev.preventDefault();
      const idx = tabs.findIndex((t) => t.id === activeId);
      const next = tabs[(idx + (ev.shiftKey ? -1 : 1) + tabs.length) % tabs.length];
      if (next) setActive(next);
    } else if (mod && (ev.key === "+" || ev.key === "=")) {
      ev.preventDefault();
      setZoom(0.1);
    } else if (mod && ev.key === "-") {
      ev.preventDefault();
      setZoom(-0.1);
    } else if (mod && ev.key === "0") {
      ev.preventDefault();
      zoomBtn.click();
    } else if (mod && key === "f") {
      ev.preventDefault();
      openFind();
    } else if (mod && key === "m") {
      ev.preventDefault();
      toggleMute();
    } else if (ev.key === "F12") {
      ev.preventDefault();
      const tab = activeTab();
      if (tab && tab.view) tab.view.openDevTools();
    } else if (mod && key === "d") {
      ev.preventDefault();
      toggleBookmark();
    } else if (ev.key === "F5" || (mod && key === "r")) {
      ev.preventDefault();
      $("bw-reload").click();
    } else if (ev.altKey && ev.key === "ArrowLeft") {
      ev.preventDefault();
      $("bw-back").click();
    } else if (ev.altKey && ev.key === "ArrowRight") {
      ev.preventDefault();
      $("bw-forward").click();
    }
  });

  // Links que abrem nova janela (target=_blank) vão para a mesma janela.
  if (window.anymousdex.browser) {
    window.anymousdex.browser.onOpenUrl((url) => {
      if (/^https?:\/\//i.test(url)) navigate(url);
    });
  }

  renderBookmarks();
  renderTabs();
  window.AdexBrowser = { navigate, onShow, reset };
})();
