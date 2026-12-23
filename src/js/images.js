/* Visualizador de imagens: abrir, navegar na pasta, zoom, rotação e ajuste. */

(() => {
  const $ = (id) => document.getElementById(id);
  const stage = $("images-stage");
  const pathLabel = $("img-path");
  const zoomLabel = $("img-zoom");
  const openBtn = $("img-open");
  const IMAGE_EXT = new Set(["png", "jpg", "jpeg", "gif", "webp", "bmp", "svg", "ico", "avif"]);

  let list = [];
  let index = -1;
  let current = null; // { path, dataUrl }
  let zoom = 1;
  let rotation = 0;

  const extOf = (name) => {
    const dot = name.lastIndexOf(".");
    return dot === -1 ? "" : name.slice(dot + 1).toLowerCase();
  };

  const dirOf = (path) => path.replace(/[\\/][^\\/]*$/, "") || "/";

  function render() {
    if (!current) {
      stage.innerHTML = '<span class="dim">nenhuma imagem aberta</span>';
      zoomLabel.textContent = "100%";
      return;
    }
    stage.innerHTML = "";
    const img = document.createElement("img");
    img.src = current.dataUrl;
    img.alt = current.path || "imagem";
    img.draggable = false;
    img.style.transform = `scale(${zoom}) rotate(${rotation}deg)`;
    img.addEventListener("load", () => {
      pathLabel.textContent = `${current.path} · ${img.naturalWidth}×${img.naturalHeight}`;
      pathLabel.title = current.path;
    });
    stage.appendChild(img);
    zoomLabel.textContent = `${Math.round(zoom * 100)}%`;
  }

  async function loadAt(i) {
    if (!list.length) return;
    index = ((i % list.length) + list.length) % list.length;
    const path = list[index];
    const res = await window.anymousdex.files.readImage(path);
    if (res && res.dataUrl) {
      current = { path, dataUrl: res.dataUrl };
      render();
      if (window.AdexDesktop) AdexDesktop.openApp("images");
    } else {
      stage.innerHTML = `<span class="dim">erro: ${(res && res.error) || "não foi possível abrir"}</span>`;
    }
  }

  async function openList(path) {
    const dir = dirOf(path);
    let entries = [];
    try {
      const res = await window.anymousdex.files.list(dir);
      entries = res && res.entries ? res.entries : [];
    } catch (err) {
      entries = [];
    }
    list = entries
      .filter((e) => !e.dir && IMAGE_EXT.has(extOf(e.name)))
      .map((e) => `${dir.replace(/[\\/]$/, "")}/${e.name}`)
      .sort((a, b) => a.localeCompare(b, "pt-BR", { numeric: true }));
    index = list.indexOf(path);
    if (index === -1) {
      list = [path];
      index = 0;
    }
    await loadAt(index);
  }

  async function openDialog() {
    const res = await window.anymousdex.dialog.openImage();
    if (!res) return;
    if (res.path) await openList(res.path);
    else if (res.dataUrl) {
      current = res;
      list = [res.path || "imagem"];
      index = 0;
      render();
      if (window.AdexDesktop) AdexDesktop.openApp("images");
    }
  }

  function show(res) {
    if (!res) return;
    if (res.path) openList(res.path);
    else if (res.dataUrl) {
      current = res;
      list = [res.path || "imagem"];
      index = 0;
      render();
      if (window.AdexDesktop) AdexDesktop.openApp("images");
    }
  }

  function setZoom(value) {
    zoom = Math.max(0.2, Math.min(5, Math.round(value * 10) / 10));
    render();
  }

  openBtn.addEventListener("click", openDialog);
  $("img-prev").addEventListener("click", () => loadAt(index - 1));
  $("img-next").addEventListener("click", () => loadAt(index + 1));
  $("img-zoom-in").addEventListener("click", () => setZoom(zoom + 0.2));
  $("img-zoom-out").addEventListener("click", () => setZoom(zoom - 0.2));
  $("img-fit").addEventListener("click", () => setZoom(1));
  const wallpaperBtn = $("img-wallpaper");
  if (wallpaperBtn) {
    wallpaperBtn.addEventListener("click", () => {
      if (!current || !current.dataUrl) return;
      if (current.dataUrl.length > 4 * 1024 * 1024) {
        if (window.AdexFlyouts) window.AdexFlyouts.notify({ title: "Papel de parede", body: "Imagem grande demais para guardar como papel de parede.", icon: "icon-images" });
        return;
      }
      if (window.AdexSettings) {
        AdexSettings.set("wallpaper", current.dataUrl);
        if (window.AdexFlyouts) window.AdexFlyouts.notify({ title: "Papel de parede", body: "Imagem aplicada na área de trabalho.", icon: "icon-images" });
      }
    });
  }

  $("img-rotate").addEventListener("click", () => {
    rotation = (rotation + 90) % 360;
    render();
  });

  document.addEventListener("keydown", (ev) => {
    const win = document.querySelector('.win[data-app="images"]');
    if (!win || win.hidden || !win.classList.contains("focused")) return;
    if (ev.target.closest("input, textarea")) return;
    if (ev.key === "+" || ev.key === "=") setZoom(zoom + 0.2);
    else if (ev.key === "-") setZoom(zoom - 0.2);
    else if (ev.key === "0") setZoom(1);
    else if (ev.key.toLowerCase() === "r") {
      rotation = (rotation + 90) % 360;
      render();
    } else if (ev.key === "ArrowLeft") loadAt(index - 1);
    else if (ev.key === "ArrowRight") loadAt(index + 1);
    else return;
    ev.preventDefault();
  });

  window.AdexImages = { openDialog, openPath: openList, show };
})();
