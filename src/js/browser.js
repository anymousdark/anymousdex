/* Navegador embutido (webview) com barra de endereço, histórico e popups. */

(() => {
  const $ = (id) => document.getElementById(id);
  const view = $("browser-view");
  const urlInput = $("bw-url");
  let homeLoaded = false;

  function normalizeUrl(raw) {
    const url = (raw || "").trim();
    if (!url) return null;
    if (/^(https?|file):\/\//i.test(url)) return url;
    if (/^[\w-]+(\.[\w-]+)+([\/?#].*)?$/.test(url)) return `https://${url}`;
    return `https://duckduckgo.com/?q=${encodeURIComponent(url)}`;
  }

  function navigate(raw) {
    const url = normalizeUrl(raw);
    if (!url) return;
    view.loadURL(url).catch(() => {
      /* erro de rede já aparece na própria página */
    });
  }

  view.addEventListener("dom-ready", () => {
    const current = view.getURL();
    if (!homeLoaded && current === "about:blank") {
      homeLoaded = true;
      navigate(window.AdexSettings ? AdexSettings.get("homepage") : "https://duckduckgo.com");
      return;
    }
    homeLoaded = true;
    urlInput.value = current;
  });

  view.addEventListener("did-navigate", (e) => {
    urlInput.value = e.url;
  });

  view.addEventListener("did-navigate-in-page", (e) => {
    urlInput.value = e.url;
  });

  view.addEventListener("page-title-updated", (e) => {
    if (e.title) urlInput.title = e.title;
  });

  urlInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      navigate(urlInput.value);
      e.preventDefault();
    }
  });

  $("bw-go").addEventListener("click", () => navigate(urlInput.value));
  $("bw-back").addEventListener("click", () => {
    if (view.canGoBack()) view.goBack();
  });
  $("bw-forward").addEventListener("click", () => {
    if (view.canGoForward()) view.goForward();
  });
  $("bw-reload").addEventListener("click", () => view.reload());

  // Links que abrem nova janela (target=_blank) vão pra mesma webview.
  if (window.anymousdex.browser) {
    window.anymousdex.browser.onOpenUrl((url) => {
      if (/^https?:\/\//i.test(url)) navigate(url);
    });
  }

  window.AdexBrowser = { navigate };
})();
