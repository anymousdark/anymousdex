/* Captura de tela: captura via IPC e edição estilo Snip & Sketch
   (seleção/recorte, caneta, retângulo, seta, texto, desfazer e salvar). */

(() => {
  const $ = (id) => document.getElementById(id);
  const win = document.querySelector('.win[data-app="screenshot"]');
  const canvas = $("shot-canvas");
  const empty = $("shot-empty");
  const status = $("shot-status");
  const captureBtn = $("shot-capture");
  const delayBtn = $("shot-delay");
  const saveBtn = $("shot-save");
  const cropBtn = $("shot-crop");
  const undoBtn = $("shot-undo");
  const restoreBtn = $("shot-restore");
  const colorInput = $("shot-color");
  const sizeInput = $("shot-size");
  const textInput = $("shot-text");
  const toolBtns = [...document.querySelectorAll(".shot-tool[data-shot-tool]")];

  if (!win || !canvas || !empty || !status || !captureBtn || !saveBtn) return;

  const ctx = canvas.getContext("2d", { willReadFrequently: true });

  const TOOL_LABELS = {
    select: "Selecionar região",
    pen: "Caneta",
    rect: "Retângulo",
    arrow: "Seta",
    text: "Texto",
  };
  const HISTORY_MAX = 12;

  let tool = "select";
  let lastPath = "";
  let original = null; // canvas fora de tela com a captura original
  let selection = null; // { x, y, w, h } em pixels do canvas
  let selSnap = null; // ImageData limpo antes da seleção atual
  let drag = null;
  let edited = false;
  const history = []; // ImageData das edições anteriores

  const setStatus = (msg) => {
    status.textContent = msg;
  };

  const hasImage = () => !!original;

  function getState() {
    return {
      hasImage: hasImage(),
      width: hasImage() ? canvas.width : 0,
      height: hasImage() ? canvas.height : 0,
      tool,
      color: colorInput ? colorInput.value : "",
      size: sizeInput ? Number(sizeInput.value) : 0,
      text: textInput ? textInput.value : "",
      selection: selection ? { ...selection } : null,
      canUndo: history.length > 0,
      undoDepth: history.length,
      edited,
      path: lastPath,
    };
  }

  function updateButtons() {
    const img = hasImage();
    if (cropBtn) cropBtn.disabled = !(img && selection);
    if (undoBtn) undoBtn.disabled = !(img && history.length > 0);
    if (restoreBtn) restoreBtn.disabled = !img;
    saveBtn.disabled = !img;
    for (const b of toolBtns) b.disabled = !img;
    if (colorInput) colorInput.disabled = !img;
    if (sizeInput) sizeInput.disabled = !img;
    if (textInput) textInput.disabled = !img;
  }

  function pushHistory() {
    if (!hasImage()) return;
    try {
      history.push(ctx.getImageData(0, 0, canvas.width, canvas.height));
      if (history.length > HISTORY_MAX) history.shift();
    } catch (err) {
      /* canvas vazio ou grande demais */
    }
    updateButtons();
  }

  /* ------------------------------------------------------------------ */
  /* Desenho                                                            */
  /* ------------------------------------------------------------------ */

  function applyStyle(c) {
    c.strokeStyle = colorInput ? colorInput.value || "#e81123" : "#e81123";
    c.fillStyle = c.strokeStyle;
    c.lineWidth = sizeInput ? Number(sizeInput.value) || 6 : 6;
    c.lineCap = "round";
    c.lineJoin = "round";
  }

  function drawPen(a, b) {
    ctx.save();
    applyStyle(ctx);
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
    ctx.restore();
  }

  function drawRectShape(c, a, b) {
    c.save();
    applyStyle(c);
    c.strokeRect(
      Math.min(a.x, b.x),
      Math.min(a.y, b.y),
      Math.abs(b.x - a.x),
      Math.abs(b.y - a.y)
    );
    c.restore();
  }

  function drawArrow(c, a, b) {
    c.save();
    applyStyle(c);
    const angle = Math.atan2(b.y - a.y, b.x - a.x);
    const head = Math.max(12, c.lineWidth * 5);
    c.beginPath();
    c.moveTo(a.x, a.y);
    c.lineTo(b.x, b.y);
    c.stroke();
    c.beginPath();
    c.moveTo(b.x, b.y);
    c.lineTo(b.x - head * Math.cos(angle - Math.PI / 7), b.y - head * Math.sin(angle - Math.PI / 7));
    c.moveTo(b.x, b.y);
    c.lineTo(b.x - head * Math.cos(angle + Math.PI / 7), b.y - head * Math.sin(angle + Math.PI / 7));
    c.stroke();
    c.restore();
  }

  function drawText(p, text) {
    const stroke = sizeInput ? Number(sizeInput.value) || 6 : 6;
    const fontSize = Math.max(14, stroke * 5);
    ctx.save();
    applyStyle(ctx);
    ctx.font = `600 ${fontSize}px "Segoe UI", system-ui, sans-serif`;
    ctx.textBaseline = "top";
    String(text)
      .split("\n")
      .forEach((line, i) => ctx.fillText(line, p.x, p.y + i * fontSize * 1.2));
    ctx.restore();
  }

  function drawSelectionRect(c, r) {
    const lw = Math.max(1, Math.round(canvas.width / 500));
    c.save();
    c.lineWidth = lw;
    c.setLineDash([lw * 5, lw * 4]);
    c.strokeStyle = "#000000";
    c.strokeRect(r.x + 0.5, r.y + 0.5, r.w, r.h);
    c.strokeStyle = "#ffffff";
    c.lineDashOffset = lw * 5;
    c.strokeRect(r.x + 0.5, r.y + 0.5, r.w, r.h);
    c.setLineDash([]);

    const label = `${r.w}×${r.h}`;
    const fs = Math.max(12, Math.round(canvas.width / 70));
    c.font = `${fs}px "Segoe UI", system-ui, sans-serif`;
    const tw = c.measureText(label).width;
    let lx = r.x + r.w - tw - fs / 2;
    let ly = r.y + r.h + fs + 2;
    if (ly > canvas.height - 2) ly = Math.max(fs, r.y - 4);
    if (lx < 2) lx = 2;
    c.fillStyle = "rgba(0, 0, 0, 0.7)";
    c.fillRect(lx - 4, ly - fs - 2, tw + 8, fs + 6);
    c.fillStyle = "#ffffff";
    c.textBaseline = "alphabetic";
    c.fillText(label, lx, ly);
    c.restore();
  }

  /* ------------------------------------------------------------------ */
  /* Seleção e recorte                                                  */
  /* ------------------------------------------------------------------ */

  function normRect(a, b) {
    return {
      x: Math.round(Math.min(a.x, b.x)),
      y: Math.round(Math.min(a.y, b.y)),
      w: Math.round(Math.abs(b.x - a.x)),
      h: Math.round(Math.abs(b.y - a.y)),
    };
  }

  function clampRect(r) {
    const x = Math.max(0, Math.min(canvas.width, Math.round(r.x)));
    const y = Math.max(0, Math.min(canvas.height, Math.round(r.y)));
    const w = Math.max(0, Math.min(canvas.width - x, Math.round(r.w)));
    const h = Math.max(0, Math.min(canvas.height - y, Math.round(r.h)));
    return { x, y, w, h };
  }

  function clearSelection() {
    if (!selection) return false;
    if (selSnap) ctx.putImageData(selSnap, 0, 0);
    selection = null;
    selSnap = null;
    updateButtons();
    return true;
  }

  function crop(rect = selection) {
    if (!hasImage() || !rect) return false;
    const r = clampRect(rect);
    if (r.w < 1 || r.h < 1) return false;
    if (selection) clearSelection();
    pushHistory();
    const snap = document.createElement("canvas");
    snap.width = r.w;
    snap.height = r.h;
    snap.getContext("2d").drawImage(canvas, r.x, r.y, r.w, r.h, 0, 0, r.w, r.h);
    canvas.width = r.w;
    canvas.height = r.h;
    ctx.drawImage(snap, 0, 0);
    edited = true;
    updateButtons();
    setStatus(`Recortado para ${r.w}×${r.h}`);
    return true;
  }

  function undo() {
    if (selection) clearSelection();
    const img = history.pop();
    if (!img) {
      setStatus("Nada para desfazer");
      updateButtons();
      return false;
    }
    canvas.width = img.width;
    canvas.height = img.height;
    ctx.putImageData(img, 0, 0);
    edited = true;
    updateButtons();
    setStatus("Desfeito");
    return true;
  }

  function restoreOriginal() {
    if (!original) return false;
    if (selection) clearSelection();
    pushHistory();
    canvas.width = original.width;
    canvas.height = original.height;
    ctx.drawImage(original, 0, 0);
    edited = false;
    updateButtons();
    setStatus("Captura original restaurada");
    return true;
  }

  /* ------------------------------------------------------------------ */
  /* Ponteiro                                                           */
  /* ------------------------------------------------------------------ */

  function pointOf(ev) {
    const r = canvas.getBoundingClientRect();
    const sx = canvas.width / (r.width || 1);
    const sy = canvas.height / (r.height || 1);
    return { x: (ev.clientX - r.left) * sx, y: (ev.clientY - r.top) * sy };
  }

  function onDown(ev) {
    if (ev.button !== 0 || !hasImage()) return;
    if (selection) clearSelection();
    const p = pointOf(ev);

    if (tool === "text") {
      const value = textInput ? textInput.value : "";
      if (!value.trim()) {
        setStatus("Digite o texto antes de clicar no canvas");
        if (textInput) textInput.focus();
        return;
      }
      pushHistory();
      drawText(p, value);
      edited = true;
      updateButtons();
      setStatus("Texto inserido");
      ev.preventDefault();
      return;
    }

    if (tool === "select") {
      drag = {
        tool,
        start: p,
        last: p,
        snap: ctx.getImageData(0, 0, canvas.width, canvas.height),
        rect: null,
      };
    } else {
      pushHistory();
      drag = {
        tool,
        start: p,
        last: p,
        snap: tool === "pen" ? null : ctx.getImageData(0, 0, canvas.width, canvas.height),
      };
      if (tool === "pen") drawPen(p, { x: p.x + 0.01, y: p.y + 0.01 });
    }
    try {
      canvas.setPointerCapture(ev.pointerId);
    } catch (err) {
      /* evento sintético ou ponteiro inativo */
    }
    ev.preventDefault();
  }

  function onMove(ev) {
    if (!drag) return;
    const p = pointOf(ev);
    if (drag.tool === "pen") {
      drawPen(drag.last, p);
    } else if (drag.tool === "rect") {
      ctx.putImageData(drag.snap, 0, 0);
      drawRectShape(ctx, drag.start, p);
    } else if (drag.tool === "arrow") {
      ctx.putImageData(drag.snap, 0, 0);
      drawArrow(ctx, drag.start, p);
    } else if (drag.tool === "select") {
      ctx.putImageData(drag.snap, 0, 0);
      drag.rect = clampRect(normRect(drag.start, p));
      if (drag.rect.w > 0 && drag.rect.h > 0) drawSelectionRect(ctx, drag.rect);
    }
    drag.last = p;
    ev.preventDefault();
  }

  function onUp(ev) {
    if (!drag) return;
    if (drag.tool === "select") {
      if (drag.rect && drag.rect.w >= 2 && drag.rect.h >= 2) {
        selection = drag.rect;
        selSnap = drag.snap;
        setStatus(`Seleção ${selection.w}×${selection.h} — Recortar para aplicar`);
      } else {
        if (drag.snap) ctx.putImageData(drag.snap, 0, 0);
        setStatus("Seleção cancelada");
      }
    } else {
      edited = true;
    }
    drag = null;
    updateButtons();
    try {
      canvas.releasePointerCapture(ev.pointerId);
    } catch (err) {
      /* ignora */
    }
  }

  canvas.addEventListener("pointerdown", onDown);
  canvas.addEventListener("pointermove", onMove);
  canvas.addEventListener("pointerup", onUp);
  canvas.addEventListener("pointercancel", onUp);

  /* ------------------------------------------------------------------ */
  /* Carregar, capturar e salvar                                        */
  /* ------------------------------------------------------------------ */

  function loadDataUrl(dataUrl) {
    return new Promise((resolve, reject) => {
      if (!dataUrl || typeof dataUrl !== "string") {
        reject(new Error("dataURL inválido"));
        return;
      }
      const img = new Image();
      img.onload = () => {
        const w = img.naturalWidth || img.width;
        const h = img.naturalHeight || img.height;
        if (!w || !h) {
          reject(new Error("imagem vazia"));
          return;
        }
        canvas.width = w;
        canvas.height = h;
        ctx.drawImage(img, 0, 0);
        original = document.createElement("canvas");
        original.width = w;
        original.height = h;
        original.getContext("2d").drawImage(img, 0, 0);
        history.length = 0;
        selection = null;
        selSnap = null;
        drag = null;
        edited = false;
        empty.hidden = true;
        canvas.hidden = false;
        updateButtons();
        setStatus(`Captura carregada (${w}×${h})`);
        resolve(true);
      };
      img.onerror = () => reject(new Error("não foi possível carregar a imagem"));
      img.src = dataUrl;
    });
  }

  async function capture(delay = 0) {
    if (delay) {
      setStatus(`Capturando em ${delay}s…`);
      await new Promise((resolve) => setTimeout(resolve, delay * 1000));
    }
    setStatus("Capturando…");
    try {
      const res = await window.anymousdex.system.screenshot();
      if (!res || !res.ok) {
        setStatus(`Erro: ${(res && res.error) || "falha na captura"}`);
        return false;
      }
      lastPath = res.path || "";
      await loadDataUrl(res.dataUrl);
      setStatus(`Capturado: ${lastPath || "captura pronta"}`);
      return true;
    } catch (err) {
      setStatus(`Erro: ${err.message}`);
      return false;
    }
  }

  async function save() {
    if (!hasImage()) return null;
    if (selection) clearSelection();
    const dataUrl = canvas.toDataURL("image/png");
    try {
      const res = await window.anymousdex.paint.saveImage(dataUrl);
      if (res && res.ok) setStatus(`Salvo em ${res.path}`);
      else if (res && res.canceled) setStatus("Salvamento cancelado");
      else setStatus(`Erro: ${(res && res.error) || "falha ao salvar"}`);
    } catch (err) {
      setStatus(`Erro: ${err.message}`);
    }
    return dataUrl;
  }

  /* ------------------------------------------------------------------ */
  /* Ferramentas e eventos                                              */
  /* ------------------------------------------------------------------ */

  function setTool(name) {
    if (!TOOL_LABELS[name]) return;
    if (selection) clearSelection();
    tool = name;
    for (const b of toolBtns) b.classList.toggle("active", b.dataset.shotTool === name);
    canvas.style.cursor = name === "text" ? "text" : "crosshair";
    setStatus(TOOL_LABELS[name]);
  }

  captureBtn.addEventListener("click", () => capture(0));
  if (delayBtn) delayBtn.addEventListener("click", () => capture(3));
  saveBtn.addEventListener("click", () => save());
  if (cropBtn) cropBtn.addEventListener("click", () => crop());
  if (undoBtn) undoBtn.addEventListener("click", () => undo());
  if (restoreBtn) restoreBtn.addEventListener("click", () => restoreOriginal());
  for (const btn of toolBtns) {
    btn.addEventListener("click", () => setTool(btn.dataset.shotTool));
  }
  if (colorInput) colorInput.addEventListener("input", () => setStatus(`Cor ${colorInput.value}`));
  if (sizeInput) sizeInput.addEventListener("input", () => setStatus(`Traço ${sizeInput.value}px`));
  if (textInput) {
    textInput.addEventListener("keydown", (ev) => {
      if (ev.key === "Enter") {
        ev.preventDefault();
        setTool("text");
        setStatus("Clique no canvas para inserir o texto");
      }
    });
  }

  document.addEventListener("keydown", (ev) => {
    if (!win || win.hidden || !win.classList.contains("focused")) return;
    if (ev.target && ev.target.closest && ev.target.closest("input, textarea, select")) return;
    const mod = ev.ctrlKey || ev.metaKey;
    const key = ev.key.toLowerCase();
    if (mod && key === "z") {
      ev.preventDefault();
      undo();
    } else if (mod && key === "s") {
      ev.preventDefault();
      save();
    } else if (ev.key === "Escape" && selection) {
      ev.preventDefault();
      clearSelection();
      setStatus("Seleção cancelada");
    } else if (ev.key === "Enter" && selection) {
      ev.preventDefault();
      crop();
    }
  });

  const api = {
    capture,
    loadDataUrl,
    getState,
    getDataUrl: () => canvas.toDataURL("image/png"),
    undo,
    restore: restoreOriginal,
    crop,
    setTool,
    clearSelection,
    canvas,
  };
  Object.defineProperty(api, "state", { get: getState });
  window.AdexScreenshot = api;

  updateButtons();
})();
