/* Paint: desenho livre no canvas com pincel, borracha, cores, desfazer e salvar PNG. */

(() => {
  const $ = (id) => document.getElementById(id);
  const win = document.querySelector('.win[data-app="paint"]');
  const canvas = $("paint-canvas");
  const wrap = $("paint-canvas-wrap");
  if (!win || !canvas || !wrap) return;

  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  const colorInput = $("paint-color");
  const sizeInput = $("paint-size");
  const status = $("paint-status");
  const posLabel = $("paint-pos");
  const undoBtn = $("paint-undo");
  const clearBtn = $("paint-clear");
  const saveBtn = $("paint-save");
  const toolBtns = [...document.querySelectorAll(".ptool[data-paint-tool]")];

  let tool = "brush";
  let drawing = false;
  let last = null;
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
      /* canvas grande demais ou vazio */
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
    const dpr = window.devicePixelRatio || 1;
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
    canvas.width = w;
    canvas.height = h;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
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

  const strokeStyle = () => (tool === "eraser" ? "#ffffff" : colorInput.value || "#0078d4");
  const lineWidth = () => Number(sizeInput.value) || 6;

  function start(ev) {
    if (ev.button !== 0) return;
    pushUndo();
    drawing = true;
    last = pointOf(ev);
    try {
      canvas.setPointerCapture(ev.pointerId);
    } catch (err) {
      /* ignora */
    }
    ctx.strokeStyle = strokeStyle();
    ctx.lineWidth = lineWidth();
    ctx.beginPath();
    ctx.moveTo(last.x, last.y);
    ctx.lineTo(last.x + 0.01, last.y + 0.01);
    ctx.stroke();
    ev.preventDefault();
  }

  function move(ev) {
    const p = pointOf(ev);
    posLabel.textContent = `${Math.round(p.x)}, ${Math.round(p.y)}`;
    if (!drawing || !last) return;
    ctx.strokeStyle = strokeStyle();
    ctx.lineWidth = lineWidth();
    ctx.beginPath();
    ctx.moveTo(last.x, last.y);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
    last = p;
    ev.preventDefault();
  }

  function end(ev) {
    if (!drawing) return;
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

  for (const btn of toolBtns) {
    btn.addEventListener("click", () => {
      tool = btn.dataset.paintTool;
      for (const b of toolBtns) b.classList.toggle("active", b === btn);
      setStatus(tool === "eraser" ? "Borracha" : "Pincel");
    });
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
    const key = ev.key.toLowerCase();
    if ((ev.ctrlKey || ev.metaKey) && key === "z") {
      ev.preventDefault();
      undoBtn.click();
    } else if ((ev.ctrlKey || ev.metaKey) && key === "s") {
      ev.preventDefault();
      saveBtn.click();
    }
  });

  new ResizeObserver(() => resize()).observe(wrap);

  window.AdexPaint = { refresh: resize };
  resize();
})();
