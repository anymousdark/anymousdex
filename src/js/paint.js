/* Paint: desenho livre no canvas com pincel, borracha, formas, balde de tinta,
   texto, seleção retangular, conta-gotas, espelhar/girar, abrir imagem,
   desfazer e salvar PNG. */

(() => {
  const $ = (id) => document.getElementById(id);
  const win = document.querySelector('.win[data-app="paint"]');
  const canvas = $("paint-canvas");
  const preview = $("paint-preview");
  const wrap = $("paint-canvas-wrap");
  if (!win || !canvas || !preview || !wrap) return;

  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  const pctx = preview.getContext("2d");
  const colorInput = $("paint-color");
  const sizeInput = $("paint-size");
  const status = $("paint-status");
  const posLabel = $("paint-pos");
  const undoBtn = $("paint-undo");
  const clearBtn = $("paint-clear");
  const saveBtn = $("paint-save");
  const openBtn = $("paint-open");
  const copyBtn = $("paint-copy");
  const cutBtn = $("paint-cut");
  const pasteBtn = $("paint-paste");
  const deleteBtn = $("paint-delete");
  const flipHBtn = $("paint-flip-h");
  const flipVBtn = $("paint-flip-v");
  const rotateBtn = $("paint-rotate");
  const toolBtns = [...document.querySelectorAll(".ptool[data-paint-tool]")];

  const TOOL_LABELS = {
    brush: "Pincel",
    eraser: "Borracha",
    fill: "Balde de tinta",
    line: "Linha",
    rect: "Retângulo",
    ellipse: "Elipse",
    text: "Texto",
    select: "Seleção",
    eyedropper: "Conta-gotas",
  };

  let tool = "brush";
  let drawing = false;
  let last = null;
  let shape = null;
  let dpr = 1;
  let sel = null; // seleção em px CSS: { x, y, w, h }
  let selDrag = null; // arrasto criando uma nova seleção
  let moveState = null; // { offX, offY, orig } enquanto move a seleção
  let floating = null; // canvas com o conteúdo levantado da seleção
  let clipboard = null; // canvas com o conteúdo copiado
  let textInput = null;
  let lastPoint = { x: 10, y: 10 };
  const undoStack = [];
  const UNDO_MAX = 10;

  const setStatus = (msg) => {
    status.textContent = msg;
  };

  const viewW = () => canvas.width / dpr;
  const viewH = () => canvas.height / dpr;

  function pushUndo() {
    try {
      undoStack.push(ctx.getImageData(0, 0, canvas.width, canvas.height));
      if (undoStack.length > UNDO_MAX) undoStack.shift();
    } catch (err) {
      /* canvas vazio ou grande demais */
    }
  }

  function fillWhite() {
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.restore();
  }

  function resize() {
    const rect = wrap.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    dpr = window.devicePixelRatio || 1;
    const w = Math.max(1, Math.floor(rect.width * dpr));
    const h = Math.max(1, Math.floor(rect.height * dpr));
    if (canvas.width === w && canvas.height === h) return;
    let snapshot = null;
    if (canvas.width && canvas.height) {
      try {
        snapshot = canvas.toDataURL();
      } catch (err) {
        snapshot = null;
      }
    }
    for (const c of [canvas, preview]) {
      c.width = w;
      c.height = h;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    pctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    pctx.lineCap = "round";
    pctx.lineJoin = "round";
    fillWhite();
    sel = null;
    selDrag = null;
    moveState = null;
    floating = null;
    clearPreview();
    if (snapshot) {
      const img = new Image();
      img.onload = () => {
        ctx.save();
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.drawImage(img, 0, 0);
        ctx.restore();
      };
      img.src = snapshot;
    }
  }

  const pointOf = (ev) => {
    const r = canvas.getBoundingClientRect();
    return { x: ev.clientX - r.left, y: ev.clientY - r.top };
  };

  const clampPoint = (p) => ({
    x: Math.min(Math.max(0, p.x), viewW()),
    y: Math.min(Math.max(0, p.y), viewH()),
  });

  function styleFor(c) {
    c.strokeStyle = tool === "eraser" ? "#ffffff" : colorInput.value || "#0078d4";
    c.fillStyle = c.strokeStyle;
    c.lineWidth = Number(sizeInput.value) || 6;
    c.lineCap = "round";
    c.lineJoin = "round";
  }

  function drawStroke(a, b) {
    ctx.save();
    styleFor(ctx);
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
    ctx.restore();
  }

  function drawShape(c, a, b) {
    c.save();
    styleFor(c);
    c.beginPath();
    if (tool === "line") {
      c.moveTo(a.x, a.y);
      c.lineTo(b.x, b.y);
      c.stroke();
    } else if (tool === "rect") {
      c.strokeRect(Math.min(a.x, b.x), Math.min(a.y, b.y), Math.abs(b.x - a.x), Math.abs(b.y - a.y));
    } else if (tool === "ellipse") {
      c.ellipse(
        (a.x + b.x) / 2,
        (a.y + b.y) / 2,
        Math.abs(b.x - a.x) / 2,
        Math.abs(b.y - a.y) / 2,
        0,
        0,
        Math.PI * 2
      );
      c.stroke();
    }
    c.restore();
  }

  function clearPreview() {
    pctx.save();
    pctx.setTransform(1, 0, 0, 1, 0, 0);
    pctx.clearRect(0, 0, preview.width, preview.height);
    pctx.restore();
  }

  function hexToRgb(hex) {
    const m = String(hex).match(/^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i);
    if (!m) return { r: 0, g: 120, b: 212 };
    return { r: parseInt(m[1], 16), g: parseInt(m[2], 16), b: parseInt(m[3], 16) };
  }

  const rgbToHex = (r, g, b) =>
    `#${[r, g, b].map((v) => v.toString(16).padStart(2, "0")).join("")}`;

  function floodFill(x, y, hex) {
    const w = canvas.width;
    const h = canvas.height;
    const img = ctx.getImageData(0, 0, w, h);
    const data = img.data;
    const sx = Math.round(x * dpr);
    const sy = Math.round(y * dpr);
    if (sx < 0 || sy < 0 || sx >= w || sy >= h) return;
    const start = (sy * w + sx) * 4;
    const target = [data[start], data[start + 1], data[start + 2], data[start + 3]];
    const color = hexToRgb(hex);
    if (target[0] === color.r && target[1] === color.g && target[2] === color.b && target[3] === 255) return;
    const tolerance = 26;
    const matches = (i) =>
      Math.abs(data[i] - target[0]) <= tolerance &&
      Math.abs(data[i + 1] - target[1]) <= tolerance &&
      Math.abs(data[i + 2] - target[2]) <= tolerance &&
      Math.abs(data[i + 3] - target[3]) <= tolerance;
    const stack = [sx + sy * w];
    const seen = new Uint8Array(w * h);
    while (stack.length) {
      const p = stack.pop();
      if (seen[p]) continue;
      seen[p] = 1;
      const i = p * 4;
      if (!matches(i)) continue;
      data[i] = color.r;
      data[i + 1] = color.g;
      data[i + 2] = color.b;
      data[i + 3] = 255;
      const px = p % w;
      const py = (p / w) | 0;
      if (px > 0) stack.push(p - 1);
      if (px < w - 1) stack.push(p + 1);
      if (py > 0) stack.push(p - w);
      if (py < h - 1) stack.push(p + w);
    }
    ctx.putImageData(img, 0, 0);
  }

  /* ---------------- seleção ---------------- */

  function deviceRect(s) {
    const x = Math.min(Math.max(0, Math.round(s.x * dpr)), Math.max(0, canvas.width - 1));
    const y = Math.min(Math.max(0, Math.round(s.y * dpr)), Math.max(0, canvas.height - 1));
    const w = Math.max(1, Math.min(canvas.width - x, Math.round(s.w * dpr)));
    const h = Math.max(1, Math.min(canvas.height - y, Math.round(s.h * dpr)));
    return { x, y, w, h };
  }

  function drawSelectionOverlay() {
    clearPreview();
    if (floating && sel) {
      pctx.save();
      pctx.imageSmoothingEnabled = false;
      pctx.drawImage(floating, sel.x, sel.y, sel.w, sel.h);
      pctx.restore();
    }
    if (!sel) return;
    pctx.save();
    pctx.strokeStyle = "#000000";
    pctx.lineWidth = 1;
    pctx.setLineDash([4, 3]);
    pctx.strokeRect(
      Math.round(sel.x) + 0.5,
      Math.round(sel.y) + 0.5,
      Math.round(sel.w),
      Math.round(sel.h)
    );
    pctx.restore();
  }

  function clearSelectionArea() {
    if (!sel) return;
    const d = deviceRect(sel);
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(d.x, d.y, d.w, d.h);
    ctx.restore();
  }

  function copySelection() {
    if (!sel || sel.w < 1 || sel.h < 1) {
      setStatus("Nenhuma seleção para copiar");
      return false;
    }
    const d = deviceRect(sel);
    const data = ctx.getImageData(d.x, d.y, d.w, d.h);
    const off = document.createElement("canvas");
    off.width = d.w;
    off.height = d.h;
    off.getContext("2d").putImageData(data, 0, 0);
    clipboard = off;
    setStatus("Seleção copiada");
    return true;
  }

  function cutSelection() {
    if (!copySelection()) return;
    pushUndo();
    clearSelectionArea();
    drawSelectionOverlay();
    setStatus("Seleção recortada");
  }

  function pasteClipboard() {
    if (!clipboard) {
      setStatus("Nada para colar");
      return;
    }
    pushUndo();
    const w = clipboard.width / dpr;
    const h = clipboard.height / dpr;
    const base = sel || lastPoint;
    const x = Math.min(Math.max(0, base.x), Math.max(0, viewW() - w));
    const y = Math.min(Math.max(0, base.y), Math.max(0, viewH() - h));
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(clipboard, Math.round(x * dpr), Math.round(y * dpr));
    ctx.restore();
    setTool("select");
    sel = { x, y, w, h };
    drawSelectionOverlay();
    setStatus("Colado");
  }

  function deleteSelection() {
    if (!sel) {
      setStatus("Nenhuma seleção");
      return;
    }
    pushUndo();
    clearSelectionArea();
    drawSelectionOverlay();
    setStatus("Seleção apagada");
  }

  function clearSelection() {
    sel = null;
    selDrag = null;
    floating = null;
    moveState = null;
    clearPreview();
  }

  function cancelMove() {
    if (!moveState) return;
    const img = undoStack.pop();
    if (img) {
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.putImageData(img, 0, 0);
      ctx.restore();
    }
    sel = moveState.orig;
    moveState = null;
    floating = null;
    drawSelectionOverlay();
    setStatus("Movimento cancelado");
  }

  function selectStart(ev, p) {
    try {
      canvas.setPointerCapture(ev.pointerId);
    } catch (err) {
      /* ignora */
    }
    ev.preventDefault();
    if (sel && p.x >= sel.x && p.x <= sel.x + sel.w && p.y >= sel.y && p.y <= sel.y + sel.h) {
      pushUndo();
      const d = deviceRect(sel);
      const data = ctx.getImageData(d.x, d.y, d.w, d.h);
      floating = document.createElement("canvas");
      floating.width = d.w;
      floating.height = d.h;
      floating.getContext("2d").putImageData(data, 0, 0);
      clearSelectionArea();
      moveState = { offX: p.x - sel.x, offY: p.y - sel.y, orig: { ...sel } };
      drawSelectionOverlay();
      setStatus("Arraste para mover a seleção");
    } else {
      selDrag = { start: clampPoint(p) };
      sel = { x: selDrag.start.x, y: selDrag.start.y, w: 0, h: 0 };
      drawSelectionOverlay();
    }
  }

  function selectMove(p) {
    if (moveState) {
      const maxX = Math.max(0, viewW() - moveState.orig.w);
      const maxY = Math.max(0, viewH() - moveState.orig.h);
      sel = {
        x: Math.min(Math.max(0, p.x - moveState.offX), maxX),
        y: Math.min(Math.max(0, p.y - moveState.offY), maxY),
        w: moveState.orig.w,
        h: moveState.orig.h,
      };
      drawSelectionOverlay();
    } else if (selDrag) {
      const a = selDrag.start;
      const b = clampPoint(p);
      sel = {
        x: Math.min(a.x, b.x),
        y: Math.min(a.y, b.y),
        w: Math.abs(b.x - a.x),
        h: Math.abs(b.y - a.y),
      };
      drawSelectionOverlay();
    }
  }

  function selectEnd(ev) {
    if (moveState) {
      const d = deviceRect(sel);
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.drawImage(floating, d.x, d.y, floating.width, floating.height);
      ctx.restore();
      floating = null;
      moveState = null;
      drawSelectionOverlay();
      setStatus("Seleção movida");
    } else if (selDrag) {
      selDrag = null;
      if (!sel || sel.w < 2 || sel.h < 2) {
        sel = null;
        setStatus("Seleção cancelada");
      } else {
        setStatus(`Seleção ${Math.round(sel.w)}×${Math.round(sel.h)}`);
      }
      drawSelectionOverlay();
    }
    try {
      canvas.releasePointerCapture(ev.pointerId);
    } catch (err) {
      /* ignora */
    }
  }

  /* ---------------- texto ---------------- */

  function removeTextInput() {
    if (!textInput) return;
    textInput.remove();
    textInput = null;
  }

  function commitText() {
    if (!textInput) return;
    const value = textInput.value;
    const pos = {
      x: parseFloat(textInput.style.left) || 0,
      y: parseFloat(textInput.style.top) || 0,
    };
    removeTextInput();
    if (!value.trim()) {
      setStatus("Texto vazio");
      return;
    }
    const fontSize = Math.max(12, (Number(sizeInput.value) || 6) * 2);
    const fontFamily = getComputedStyle(document.body).fontFamily || "sans-serif";
    pushUndo();
    ctx.save();
    ctx.font = `${fontSize}px ${fontFamily}`;
    ctx.fillStyle = colorInput.value || "#0078d4";
    ctx.textBaseline = "top";
    ctx.fillText(value, pos.x, pos.y);
    ctx.restore();
    setStatus("Texto inserido");
  }

  function openTextInput(p) {
    removeTextInput();
    const input = document.createElement("input");
    input.type = "text";
    input.className = "paint-text-input";
    input.placeholder = "Texto…";
    input.style.left = `${Math.round(p.x)}px`;
    input.style.top = `${Math.round(p.y)}px`;
    input.addEventListener("keydown", (ev) => {
      if (ev.key === "Enter") {
        ev.preventDefault();
        commitText();
      } else if (ev.key === "Escape") {
        ev.preventDefault();
        removeTextInput();
        setStatus("Texto cancelado");
      }
    });
    wrap.appendChild(input);
    textInput = input;
    input.focus();
    setStatus("Digite o texto e pressione Enter (Esc cancela)");
  }

  /* ---------------- conta-gotas ---------------- */

  function pickColor(p) {
    const x = Math.round(p.x * dpr);
    const y = Math.round(p.y * dpr);
    if (x < 0 || y < 0 || x >= canvas.width || y >= canvas.height) return;
    const d = ctx.getImageData(x, y, 1, 1).data;
    const hex = rgbToHex(d[0], d[1], d[2]);
    colorInput.value = hex;
    setStatus(`Cor ${hex}`);
  }

  /* ---------------- espelhar / girar ---------------- */

  function transformCanvas(mode) {
    pushUndo();
    const cw = canvas.width;
    const ch = canvas.height;
    const off = document.createElement("canvas");
    off.width = cw;
    off.height = ch;
    const octx = off.getContext("2d");
    octx.fillStyle = "#ffffff";
    octx.fillRect(0, 0, cw, ch);
    if (mode === "flip-h" || mode === "flip-v") {
      octx.save();
      octx.translate(mode === "flip-h" ? cw : 0, mode === "flip-v" ? ch : 0);
      octx.scale(mode === "flip-h" ? -1 : 1, mode === "flip-v" ? -1 : 1);
      octx.drawImage(canvas, 0, 0);
      octx.restore();
    } else {
      const scale = Math.min(cw / ch, ch / cw);
      octx.save();
      octx.translate(cw / 2, ch / 2);
      octx.scale(scale, scale);
      octx.rotate(Math.PI / 2);
      octx.drawImage(canvas, -cw / 2, -ch / 2);
      octx.restore();
    }
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, cw, ch);
    ctx.drawImage(off, 0, 0);
    ctx.restore();
    clearSelection();
    setStatus(mode === "rotate" ? "Girado 90°" : "Imagem espelhada");
  }

  /* ---------------- ponteiro ---------------- */

  function start(ev) {
    if (ev.button !== 0) return;
    const p = pointOf(ev);
    lastPoint = p;
    if (tool === "text") {
      openTextInput(p);
      ev.preventDefault();
      return;
    }
    if (tool === "eyedropper") {
      pickColor(p);
      ev.preventDefault();
      return;
    }
    if (tool === "select") {
      selectStart(ev, p);
      return;
    }
    if (tool === "fill") {
      pushUndo();
      floodFill(p.x, p.y, colorInput.value || "#0078d4");
      setStatus("Preenchido");
      ev.preventDefault();
      return;
    }
    pushUndo();
    if (tool === "brush" || tool === "eraser") {
      drawing = true;
      last = p;
      drawStroke(p, { x: p.x + 0.01, y: p.y + 0.01 });
    } else {
      shape = { start: p, last: p };
    }
    try {
      canvas.setPointerCapture(ev.pointerId);
    } catch (err) {
      /* ignora */
    }
    ev.preventDefault();
  }

  function move(ev) {
    const p = pointOf(ev);
    posLabel.textContent = `${Math.round(p.x)}, ${Math.round(p.y)}`;
    if (tool === "select") {
      selectMove(p);
      ev.preventDefault();
      return;
    }
    if (drawing && last) {
      drawStroke(last, p);
      last = p;
      ev.preventDefault();
    } else if (shape) {
      shape.last = p;
      clearPreview();
      drawShape(pctx, shape.start, shape.last);
      ev.preventDefault();
    }
  }

  function end(ev) {
    if (tool === "select") {
      selectEnd(ev);
      return;
    }
    if (shape) {
      drawShape(ctx, shape.start, shape.last);
      shape = null;
      clearPreview();
    }
    drawing = false;
    last = null;
    try {
      canvas.releasePointerCapture(ev.pointerId);
    } catch (err) {
      /* ignora */
    }
  }

  canvas.addEventListener("pointerdown", start);
  canvas.addEventListener("pointermove", move);
  canvas.addEventListener("pointerup", end);
  canvas.addEventListener("pointercancel", end);

  function setTool(name) {
    if (tool === "text" && name !== "text") removeTextInput();
    tool = name;
    canvas.dataset.tool = name;
    for (const b of toolBtns) b.classList.toggle("active", b.dataset.paintTool === name);
    if (name === "select") drawSelectionOverlay();
    else clearPreview();
    setStatus(TOOL_LABELS[name] || name);
  }

  for (const btn of toolBtns) {
    btn.addEventListener("click", () => setTool(btn.dataset.paintTool));
  }

  undoBtn.addEventListener("click", () => {
    const img = undoStack.pop();
    if (!img) {
      setStatus("Nada para desfazer");
      return;
    }
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.putImageData(img, 0, 0);
    ctx.restore();
    setStatus("Desfeito");
  });

  clearBtn.addEventListener("click", () => {
    pushUndo();
    fillWhite();
    clearSelection();
    setStatus("Tela limpa");
  });

  copyBtn.addEventListener("click", () => copySelection());
  cutBtn.addEventListener("click", () => cutSelection());
  pasteBtn.addEventListener("click", () => pasteClipboard());
  deleteBtn.addEventListener("click", () => deleteSelection());
  flipHBtn.addEventListener("click", () => transformCanvas("flip-h"));
  flipVBtn.addEventListener("click", () => transformCanvas("flip-v"));
  rotateBtn.addEventListener("click", () => transformCanvas("rotate"));

  async function openImage() {
    const res = await window.anymousdex.dialog.openImage();
    if (!res || !res.dataUrl) return;
    const img = new Image();
    img.onload = () => {
      pushUndo();
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      const scale = Math.min(canvas.width / img.width, canvas.height / img.height, 1);
      const w = img.width * scale;
      const h = img.height * scale;
      ctx.drawImage(img, (canvas.width - w) / 2, (canvas.height - h) / 2, w, h);
      ctx.restore();
      clearSelection();
      setStatus(`Imagem aberta${res.path ? `: ${res.path}` : ""}`);
    };
    img.src = res.dataUrl;
  }

  openBtn.addEventListener("click", openImage);

  saveBtn.addEventListener("click", async () => {
    setStatus("Salvando…");
    try {
      const res = await window.anymousdex.paint.saveImage(canvas.toDataURL("image/png"));
      if (res && res.ok) setStatus(`Salvo em ${res.path}`);
      else if (res && res.canceled) setStatus("Salvamento cancelado");
      else setStatus(`Erro: ${(res && res.error) || "falha ao salvar"}`);
    } catch (err) {
      setStatus(`Erro: ${err.message}`);
    }
  });

  document.addEventListener("keydown", (ev) => {
    if (!win || win.hidden || !win.classList.contains("focused")) return;
    if (ev.target.closest("input, textarea, select")) return;
    const key = ev.key.toLowerCase();
    const mod = ev.ctrlKey || ev.metaKey;
    if (mod && key === "z") {
      ev.preventDefault();
      undoBtn.click();
    } else if (mod && key === "s") {
      ev.preventDefault();
      saveBtn.click();
    } else if (mod && key === "o") {
      ev.preventDefault();
      openImage();
    } else if (mod && key === "c") {
      ev.preventDefault();
      copySelection();
    } else if (mod && key === "x") {
      ev.preventDefault();
      cutSelection();
    } else if (mod && key === "v") {
      ev.preventDefault();
      pasteClipboard();
    } else if (key === "delete" || key === "backspace") {
      if (sel) {
        ev.preventDefault();
        deleteSelection();
      }
    } else if (key === "escape") {
      if (moveState) cancelMove();
      else if (sel) {
        clearSelection();
        setStatus("Seleção limpa");
      }
    } else if (!mod) {
      const map = {
        b: "brush",
        e: "eraser",
        g: "fill",
        l: "line",
        r: "rect",
        o: "ellipse",
        t: "text",
        s: "select",
        i: "eyedropper",
      };
      if (map[key]) {
        ev.preventDefault();
        setTool(map[key]);
      }
    }
  });

  new ResizeObserver(() => resize()).observe(wrap);

  canvas.dataset.tool = tool;
  window.AdexPaint = { refresh: resize };
  resize();
})();
