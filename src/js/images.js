/* Visualizador de imagens: abrir, navegar na pasta, zoom, rotação,
   recorte (salva PNG pelo Paint), slideshow, editar no Paint, excluir
   para a Lixeira e informações do arquivo. */

(() => {
  const $ = (id) => document.getElementById(id);
  const stage = $("images-stage");
  const pathLabel = $("img-path");
  const zoomLabel = $("img-zoom");
  const openBtn = $("img-open");
  const cropBtn = $("img-crop");
  const cropCancelBtn = $("img-crop-cancel");
  const editBtn = $("img-edit-paint");
  const deleteBtn = $("img-delete");
  const slideBtn = $("img-slideshow");
  const infoBox = $("img-info");
  const statusLabel = $("img-status");
  const win = document.querySelector('.win[data-app="images"]');
  const IMAGE_EXT = new Set(["png", "jpg", "jpeg", "gif", "webp", "bmp", "svg", "ico", "avif"]);
  const SLIDE_MS = 3000;

  let list = [];
  let index = -1;
  let current = null; // { path, dataUrl, width, height }
  let zoom = 1;
  let rotation = 0;
  let selection = null; // { x, y, w, h } em px relativo à stage
  let dragStart = null;
  let overlay = null;
  let slideTimer = null;
  let statusTimer = null;

  const extOf = (name) => {
    const dot = name.lastIndexOf(".");
    return dot === -1 ? "" : name.slice(dot + 1).toLowerCase();
  };

  const dirOf = (path) => path.replace(/[\\/][^\\/]*$/, "") || "/";
  const baseName = (path) => String(path || "").split(/[\\/]/).pop() || String(path || "");

  function fmtSize(bytes) {
    if (!Number.isFinite(bytes)) return "";
    const units = ["B", "KB", "MB", "GB", "TB"];
    let value = bytes;
    let unit = 0;
    while (value >= 1024 && unit < units.length - 1) {
      value /= 1024;
      unit += 1;
    }
    const text = unit === 0 || value >= 10 ? Math.round(value) : value.toFixed(1);
    return `${text} ${units[unit]}`;
  }

  function fmtDate(ms) {
    try {
      return new Date(ms).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });
    } catch (err) {
      return "";
    }
  }

  function setStatus(text) {
    if (!statusLabel) return;
    statusLabel.textContent = text || "";
    statusLabel.title = text || "";
    if (statusTimer) clearTimeout(statusTimer);
    statusTimer = setTimeout(() => {
      statusLabel.textContent = "";
      statusLabel.title = "";
      statusTimer = null;
    }, 4500);
  }

  async function refreshInfo() {
    if (!infoBox) return;
    if (!current) {
      infoBox.textContent = "nenhuma imagem aberta";
      infoBox.title = "";
      return;
    }
    const snap = current;
    const parts = [baseName(snap.path)];
    if (snap.width) parts.push(`${snap.width}×${snap.height}`);
    try {
      const st = await window.anymousdex.files.stat(snap.path);
      if (st && !st.error && current === snap) {
        if (Number.isFinite(st.size)) parts.push(fmtSize(st.size));
        if (st.mtime) parts.push(fmtDate(st.mtime));
      }
    } catch (err) {
      /* sem metadados */
    }
    if (current !== snap) return;
    infoBox.textContent = parts.join(" · ");
    infoBox.title = snap.path;
  }

  // ------------------------------------------------------------------ //
  // Renderização
  // ------------------------------------------------------------------ //

  function drawSelection() {
    if (!stage) return;
    if (!overlay || !overlay.isConnected) {
      overlay = document.createElement("div");
      overlay.className = "images-selection";
      stage.appendChild(overlay);
    }
    if (!selection) {
      overlay.hidden = true;
      return;
    }
    overlay.hidden = false;
    overlay.style.left = `${selection.x}px`;
    overlay.style.top = `${selection.y}px`;
    overlay.style.width = `${selection.w}px`;
    overlay.style.height = `${selection.h}px`;
  }

  function updateCropButtons() {
    if (cropBtn) cropBtn.disabled = !selection;
    if (cropCancelBtn) cropCancelBtn.hidden = !selection;
  }

  function render() {
    if (!stage) return;
    if (!current) {
      stage.innerHTML = '<span class="dim">nenhuma imagem aberta</span>';
      if (zoomLabel) zoomLabel.textContent = "100%";
      refreshInfo();
      return;
    }
    stage.innerHTML = "";
    const img = document.createElement("img");
    img.src = current.dataUrl;
    img.alt = current.path || "imagem";
    img.draggable = false;
    img.style.transform = `scale(${zoom}) rotate(${rotation}deg)`;
    img.addEventListener("load", () => {
      if (stage.querySelector("img") !== img) return; // trocou de imagem enquanto carregava
      current.width = img.naturalWidth;
      current.height = img.naturalHeight;
      if (pathLabel) {
        pathLabel.textContent = `${current.path} · ${img.naturalWidth}×${img.naturalHeight}`;
        pathLabel.title = current.path;
      }
      refreshInfo();
    });
    stage.appendChild(img);
    drawSelection();
    if (zoomLabel) zoomLabel.textContent = `${Math.round(zoom * 100)}%`;
  }

  async function loadAt(i, opts = {}) {
    if (!list.length) return;
    const reveal = opts.reveal !== false;
    index = ((i % list.length) + list.length) % list.length;
    const path = list[index];
    const res = await window.anymousdex.files.readImage(path);
    if (res && res.dataUrl) {
      current = { path, dataUrl: res.dataUrl, width: 0, height: 0 };
      selection = null;
      updateCropButtons();
      render();
      if (reveal && window.AdexDesktop) AdexDesktop.openApp("images");
    } else {
      stage.innerHTML = `<span class="dim">erro: ${(res && res.error) || "não foi possível abrir"}</span>`;
      if (reveal && window.AdexDesktop) AdexDesktop.openApp("images");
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
      current = { path: res.path || "imagem", dataUrl: res.dataUrl, width: 0, height: 0 };
      list = [current.path];
      index = 0;
      render();
      if (window.AdexDesktop) AdexDesktop.openApp("images");
    }
  }

  function show(res) {
    if (!res) return;
    if (res.path) openList(res.path);
    else if (res.dataUrl) {
      current = { path: res.path || "imagem", dataUrl: res.dataUrl, width: 0, height: 0 };
      list = [current.path];
      index = 0;
      render();
      if (window.AdexDesktop) AdexDesktop.openApp("images");
    }
  }

  // ------------------------------------------------------------------ //
  // Zoom / rotação
  // ------------------------------------------------------------------ //

  function setZoom(value) {
    zoom = Math.max(0.2, Math.min(5, Math.round(value * 10) / 10));
    selection = null;
    updateCropButtons();
    render();
  }

  function rotate() {
    rotation = (rotation + 90) % 360;
    selection = null;
    updateCropButtons();
    render();
  }

  // ------------------------------------------------------------------ //
  // Recorte
  // ------------------------------------------------------------------ //

  function stagePoint(ev) {
    const rect = stage.getBoundingClientRect();
    return {
      x: Math.max(0, Math.min(rect.width, ev.clientX - rect.left)),
      y: Math.max(0, Math.min(rect.height, ev.clientY - rect.top)),
    };
  }

  function toImagePoint(sx, sy) {
    const rect = stage.getBoundingClientRect();
    const img = stage.querySelector("img");
    const nw = img ? img.naturalWidth || 1 : 1;
    const nh = img ? img.naturalHeight || 1 : 1;
    const dx = sx - rect.width / 2;
    const dy = sy - rect.height / 2;
    const rad = (rotation * Math.PI) / 180;
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);
    // desfaz a rotação do CSS (sentido horário) e o zoom
    const rx = dx * cos + dy * sin;
    const ry = -dx * sin + dy * cos;
    return { x: rx / zoom + nw / 2, y: ry / zoom + nh / 2 };
  }

  async function cropSelection() {
    if (!current || !selection) return;
    const img = stage.querySelector("img");
    if (!img || !img.complete || !img.naturalWidth) {
      setStatus("Imagem ainda carregando");
      return;
    }
    const nw = img.naturalWidth;
    const nh = img.naturalHeight;
    const s = selection;
    const corners = [
      toImagePoint(s.x, s.y),
      toImagePoint(s.x + s.w, s.y),
      toImagePoint(s.x, s.y + s.h),
      toImagePoint(s.x + s.w, s.y + s.h),
    ];
    const left = Math.max(0, Math.floor(Math.min(...corners.map((c) => c.x))));
    const top = Math.max(0, Math.floor(Math.min(...corners.map((c) => c.y))));
    const right = Math.min(nw, Math.ceil(Math.max(...corners.map((c) => c.x))));
    const bottom = Math.min(nh, Math.ceil(Math.max(...corners.map((c) => c.y))));
    const sw = right - left;
    const sh = bottom - top;
    if (sw < 2 || sh < 2) {
      setStatus("Seleção pequena demais");
      return;
    }
    const canvas = document.createElement("canvas");
    canvas.width = sw;
    canvas.height = sh;
    canvas.getContext("2d").drawImage(img, left, top, sw, sh, 0, 0, sw, sh);
    let dataUrl = "";
    try {
      dataUrl = canvas.toDataURL("image/png");
    } catch (err) {
      setStatus(`Erro ao recortar: ${err.message}`);
      return;
    }
    try {
      const res = await window.anymousdex.paint.saveImage(dataUrl);
      if (res && res.ok) setStatus(`Recorte salvo em ${res.path}`);
      else if (res && res.canceled) setStatus("Recorte cancelado");
      else setStatus(`Erro: ${(res && res.error) || "falha ao salvar recorte"}`);
    } catch (err) {
      setStatus(`Erro: ${err.message}`);
    }
  }

  function clearSelection() {
    selection = null;
    dragStart = null;
    updateCropButtons();
    drawSelection();
  }

  if (stage) {
    stage.addEventListener("pointerdown", (ev) => {
      if (ev.button !== 0 || !current) return;
      const p = stagePoint(ev);
      dragStart = p;
      selection = { x: p.x, y: p.y, w: 0, h: 0 };
      try {
        stage.setPointerCapture(ev.pointerId);
      } catch (err) {
        /* ignora */
      }
      updateCropButtons();
      drawSelection();
      ev.preventDefault();
    });
    stage.addEventListener("pointermove", (ev) => {
      if (!dragStart) return;
      const p = stagePoint(ev);
      selection = {
        x: Math.min(dragStart.x, p.x),
        y: Math.min(dragStart.y, p.y),
        w: Math.abs(p.x - dragStart.x),
        h: Math.abs(p.y - dragStart.y),
      };
      drawSelection();
    });
    const finishDrag = () => {
      if (!dragStart) return;
      dragStart = null;
      if (selection && (selection.w < 4 || selection.h < 4)) selection = null;
      updateCropButtons();
      drawSelection();
    };
    stage.addEventListener("pointerup", finishDrag);
    stage.addEventListener("pointercancel", finishDrag);
  }

  // ------------------------------------------------------------------ //
  // Slideshow
  // ------------------------------------------------------------------ //

  function stopSlideshow() {
    if (slideTimer) {
      clearInterval(slideTimer);
      slideTimer = null;
    }
    if (slideBtn) {
      slideBtn.classList.remove("active");
      slideBtn.textContent = "Slideshow";
    }
  }

  function startSlideshow() {
    if (slideTimer) return;
    if (list.length < 2) {
      setStatus("Abra uma pasta com mais de uma imagem");
      return;
    }
    slideTimer = setInterval(() => {
      if (!win || win.hidden || win.classList.contains("minimized")) {
        stopSlideshow();
        return;
      }
      loadAt(index + 1, { reveal: false });
    }, SLIDE_MS);
    if (slideBtn) {
      slideBtn.classList.add("active");
      slideBtn.textContent = "Parar";
    }
  }

  function toggleSlideshow(force) {
    const on = force == null ? !slideTimer : force;
    if (on) startSlideshow();
    else stopSlideshow();
  }

  // ------------------------------------------------------------------ //
  // Editar no Paint
  // ------------------------------------------------------------------ //

  function loadImage(src) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error("não foi possível carregar a imagem"));
      img.src = src;
    });
  }

  async function editInPaint() {
    if (!current) {
      setStatus("Nenhuma imagem aberta");
      return;
    }
    if (window.AdexDesktop) window.AdexDesktop.openApp("paint");
    let img = null;
    try {
      img = await loadImage(current.dataUrl);
    } catch (err) {
      setStatus(`Erro: ${err.message}`);
      return;
    }
    // espera o Paint ser exibido e o canvas dele ser dimensionado
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    await new Promise((resolve) => setTimeout(resolve, 200));
    const canvas = document.getElementById("paint-canvas");
    if (!canvas) {
      setStatus("Paint indisponível");
      return;
    }
    const ctx = canvas.getContext("2d");
    const dpr = window.devicePixelRatio || 1;
    const viewW = canvas.width / dpr;
    const viewH = canvas.height / dpr;
    if (!viewW || !viewH) {
      setStatus("Paint ainda não está pronto");
      return;
    }
    const scale = Math.min(viewW / img.naturalWidth, viewH / img.naturalHeight, 1);
    const w = img.naturalWidth * scale;
    const h = img.naturalHeight * scale;
    const x = (viewW - w) / 2;
    const y = (viewH - h) / 2;
    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, viewW, viewH);
    ctx.drawImage(img, x, y, w, h);
    ctx.restore();
    const paintStatus = document.getElementById("paint-status");
    if (paintStatus) paintStatus.textContent = `Imagem aberta: ${current.path}`;
    setStatus("Imagem enviada para o Paint");
  }

  // ------------------------------------------------------------------ //
  // Excluir (Lixeira)
  // ------------------------------------------------------------------ //

  async function deleteCurrent() {
    if (!current || !current.path) return;
    const target = current.path;
    try {
      const res = await window.anymousdex.files.trash(target);
      if (res && res.error) {
        setStatus(`Erro ao excluir: ${res.error}`);
        return;
      }
    } catch (err) {
      setStatus(`Erro ao excluir: ${err.message}`);
      return;
    }
    if (window.AdexFlyouts && window.AdexFlyouts.notify) {
      window.AdexFlyouts.notify({
        title: "Lixeira",
        body: `"${baseName(target)}" foi movido para a Lixeira.`,
        icon: "icon-trash",
      });
    }
    const removedIndex = index;
    list = list.filter((p) => p !== target);
    if (!list.length) {
      current = null;
      index = -1;
      selection = null;
      updateCropButtons();
      render();
    } else {
      await loadAt(Math.min(removedIndex, list.length - 1));
    }
    setStatus("Imagem movida para a Lixeira");
  }

  // ------------------------------------------------------------------ //
  // Botões
  // ------------------------------------------------------------------ //

  openBtn.addEventListener("click", openDialog);
  $("img-prev").addEventListener("click", () => loadAt(index - 1));
  $("img-next").addEventListener("click", () => loadAt(index + 1));
  $("img-zoom-in").addEventListener("click", () => setZoom(zoom + 0.2));
  $("img-zoom-out").addEventListener("click", () => setZoom(zoom - 0.2));
  $("img-fit").addEventListener("click", () => setZoom(1));
  $("img-rotate").addEventListener("click", rotate);
  if (cropBtn) cropBtn.addEventListener("click", cropSelection);
  if (cropCancelBtn) cropCancelBtn.addEventListener("click", clearSelection);
  if (editBtn) editBtn.addEventListener("click", editInPaint);
  if (deleteBtn) deleteBtn.addEventListener("click", deleteCurrent);
  if (slideBtn) slideBtn.addEventListener("click", () => toggleSlideshow());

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

  // ------------------------------------------------------------------ //
  // Teclado
  // ------------------------------------------------------------------ //

  document.addEventListener("keydown", (ev) => {
    if (!win || win.hidden || !win.classList.contains("focused")) return;
    if (ev.target && ev.target.closest && ev.target.closest("input, textarea, select")) return;
    const key = ev.key;
    if (key === "+" || key === "=") setZoom(zoom + 0.2);
    else if (key === "-") setZoom(zoom - 0.2);
    else if (key === "0") setZoom(1);
    else if (key.toLowerCase() === "r") rotate();
    else if (key.toLowerCase() === "s") toggleSlideshow();
    else if (key === "ArrowLeft") loadAt(index - 1);
    else if (key === "ArrowRight") loadAt(index + 1);
    else if (key === "Delete") deleteCurrent();
    else if (key === "Escape") clearSelection();
    else return;
    ev.preventDefault();
  });

  updateCropButtons();
  window.AdexImages = { openDialog, openPath: openList, show };
})();
