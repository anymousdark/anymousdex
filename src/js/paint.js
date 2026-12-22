/* Paint: desenho livre no canvas com pincel, borracha, formas, balde de tinta,
   abrir imagem, desfazer e salvar PNG. */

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
  const toolBtns = [...document.querySelectorAll(".ptool[data-paint-tool]")];

  const TOOL_LABELS = {
    brush: "Pincel",
    eraser: "Borracha",
    fill: "Balde de tinta",
    line: "Linha",
    rect: "Retângulo",
    ellipse: "Elipse",
  };

  let tool = "brush";
  let drawing = false;
  let last = null;
  let shape = null;
  let dpr = 1;
  const undoStack = [];
  const UNDO_MAX = 10;

  const setStatus = (msg) => {
    status.textContent = msg;
  };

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

  function start(ev) {
    if (ev.button !== 0) return;
    const p = pointOf(ev);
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
    tool = name;
    for (const b of toolBtns) b.classList.toggle("active", b.dataset.paintTool === name);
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
    setStatus("Tela limpa");
  });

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
    } else if (!mod) {
      const map = { b: "brush", e: "eraser", g: "fill", l: "line", r: "rect", o: "ellipse" };
      if (map[key]) {
        ev.preventDefault();
        setTool(map[key]);
      }
    }
  });

  new ResizeObserver(() => resize()).observe(wrap);

  window.AdexPaint = { refresh: resize };
  resize();
})();
