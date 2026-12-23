/* Campo Minado clássico: grade, bandeiras, abertura em cascata,
   cronômetro, recordes por nível e atalhos de teclado. */

(() => {
  const $ = (id) => document.getElementById(id);
  const win = document.querySelector('.win[data-app="mines"]');
  if (!win) return;

  const boardEl = $("mines-board");
  const levelSel = $("mines-level");
  const counterEl = $("mines-counter");
  const timerEl = $("mines-timer");
  const faceBtn = $("mines-face");
  const statusEl = $("mines-status");
  const recordsEl = $("mines-records");

  const LEVELS = {
    easy: { rows: 9, cols: 9, mines: 10, label: "Fácil" },
    medium: { rows: 16, cols: 16, mines: 40, label: "Médio" },
    hard: { rows: 16, cols: 24, mines: 60, label: "Difícil" },
  };
  const LEVEL_KEYS = Object.keys(LEVELS);
  const RECORD_KEY = "anymousdex-mines-records";
  const MAX_TIME = 999;

  // ------------------------------------------------------------------ //
  // Ícones desenhados em SVG (nada de emoji)
  // ------------------------------------------------------------------ //

  const FLAG_SVG = `<svg class="ms-ic ms-flag" viewBox="0 0 16 16" aria-hidden="true">
    <path d="M4.3 2.2v11.2" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
    <path d="M5.2 2.7h7.1l-2.3 2.9 2.3 2.9H5.2z" fill="#e53935"/>
    <path d="M2.6 13.6h5.8" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
  </svg>`;

  const MINE_SVG = `<svg class="ms-ic ms-mine" viewBox="0 0 20 20" aria-hidden="true">
    <g class="ms-mine-spikes" stroke-width="1.6" stroke-linecap="round">
      <path d="M10 1.6v16.8M1.6 10h16.8M3.8 3.8l12.4 12.4M16.2 3.8L3.8 16.2"/>
    </g>
    <circle class="ms-mine-body" cx="10" cy="10" r="5.7"/>
    <circle cx="8.2" cy="8.2" r="1.4" fill="#ffffff" opacity=".75"/>
  </svg>`;

  function faceSvg(mood) {
    const eyes =
      mood === "lost"
        ? '<path d="M10.4 11.4l4 4M14.4 11.4l-4 4M17.6 11.4l4 4M21.6 11.4l-4 4" stroke="#2b2b2b" stroke-width="1.9" stroke-linecap="round"/>'
        : mood === "won"
          ? '<path d="M6.8 12.2h7.4v4.4H6.8zM17.8 12.2h7.4v4.4h-7.4zM14.2 13.4h3.6v1.8h-3.6z" fill="#1b1b1b"/>'
          : '<circle cx="11.4" cy="12.4" r="2.2" fill="#2b2b2b"/><circle cx="20.6" cy="12.4" r="2.2" fill="#2b2b2b"/>';
    const mouth =
      mood === "lost"
        ? '<path d="M10.2 23.4c2.2-2.8 9.4-2.8 11.6 0" stroke="#2b2b2b" stroke-width="1.9" fill="none" stroke-linecap="round"/>'
        : mood === "won"
          ? '<path d="M9.8 20.2c1.6 4 10.8 4 12.4 0z" fill="#2b2b2b"/>'
          : '<path d="M10.4 20.2c1.8 3 9.4 3 11.2 0" stroke="#2b2b2b" stroke-width="1.9" fill="none" stroke-linecap="round"/>';
    return `<svg class="ms-face-svg" viewBox="0 0 32 32" aria-hidden="true">
      <circle cx="16" cy="16" r="14" fill="#ffd54f" stroke="#a88400" stroke-width="1.6"/>${eyes}${mouth}
    </svg>`;
  }

  // ------------------------------------------------------------------ //
  // Estado
  // ------------------------------------------------------------------ //

  let level = "easy";
  let rows = 0;
  let cols = 0;
  let mineCount = 0;
  let cells = [];
  let started = false;
  let over = false;
  let won = false;
  let flags = 0;
  let revealedCount = 0;
  let startTime = 0;
  let elapsedMs = 0;
  let timerId = null;
  let chordUsed = false;
  let pressCell = null;

  const at = (x, y) => (x >= 0 && y >= 0 && x < cols && y < rows ? cells[y * cols + x] : null);

  function neighbors(c) {
    const list = [];
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue;
        const n = at(c.x + dx, c.y + dy);
        if (n) list.push(n);
      }
    }
    return list;
  }

  const pad3 = (n) => {
    const v = Math.max(0, Math.min(MAX_TIME, Math.floor(n)));
    return String(v).padStart(3, "0");
  };

  function fmtCounter(n) {
    const v = Math.max(-99, Math.min(999, n));
    if (v < 0) return "-" + String(Math.abs(v)).padStart(2, "0");
    return String(v).padStart(3, "0");
  }

  function currentMs() {
    if (started && !over && timerId) return performance.now() - startTime;
    return elapsedMs;
  }

  const currentSeconds = () => Math.min(MAX_TIME, Math.floor(currentMs() / 1000));

  // ------------------------------------------------------------------ //
  // Recordes (localStorage)
  // ------------------------------------------------------------------ //

  function readRecords() {
    try {
      const value = JSON.parse(localStorage.getItem(RECORD_KEY) || "{}");
      return value && typeof value === "object" ? value : {};
    } catch (err) {
      return {};
    }
  }

  function renderRecords() {
    const records = readRecords();
    recordsEl.innerHTML = LEVEL_KEYS.map((key) => {
      const rec = records[key];
      return `<span class="mines-record${rec ? "" : " empty"}" data-level="${key}">
        <b>${LEVELS[key].label}</b><span>${rec ? `${pad3(rec.time)} s` : "--"}</span>
      </span>`;
    }).join("");
  }

  function saveRecord(seconds) {
    const records = readRecords();
    const best = records[level];
    if (best && Number(best.time) <= seconds) return false;
    records[level] = { time: seconds, at: Date.now() };
    try {
      localStorage.setItem(RECORD_KEY, JSON.stringify(records));
    } catch (err) {
      return false;
    }
    renderRecords();
    return true;
  }

  // ------------------------------------------------------------------ //
  // Desenho
  // ------------------------------------------------------------------ //

  function renderCell(c) {
    const el = c.el;
    const cls = ["ms-cell"];
    if (c.revealed) cls.push("revealed");
    if (c.flagged && !c.revealed) cls.push("flagged");
    if (c.revealed && c.mine) cls.push("mine");
    if (c.exploded) cls.push("exploded");
    if (c.wrong) cls.push("wrong");
    if (c.revealed && !c.mine && c.adjacent) cls.push("n" + c.adjacent);
    el.className = cls.join(" ");
    if (c.revealed) {
      el.innerHTML = c.mine ? MINE_SVG : c.adjacent ? String(c.adjacent) : "";
    } else {
      el.innerHTML = c.flagged ? FLAG_SVG : "";
    }
  }

  function renderCounter() {
    counterEl.textContent = fmtCounter(mineCount - flags);
  }

  function renderTimer() {
    timerEl.textContent = pad3(currentSeconds());
  }

  function updateFace(mood) {
    faceBtn.innerHTML = faceSvg(mood);
    faceBtn.title =
      mood === "lost"
        ? "Você perdeu - clique para tentar de novo (R)"
        : mood === "won"
          ? "Você venceu - clique para jogar de novo (R)"
          : "Novo jogo (R)";
  }

  function setStatus(text, tone) {
    statusEl.textContent = text;
    statusEl.className = "mines-status" + (tone ? " " + tone : "");
  }

  // ------------------------------------------------------------------ //
  // Regras
  // ------------------------------------------------------------------ //

  function placeMines(safeX, safeY) {
    const total = rows * cols;
    const safeIndex = safeY * cols + safeX;
    const pool = [];
    for (let i = 0; i < total; i++) if (i !== safeIndex) pool.push(i);
    for (let i = 0; i < mineCount; i++) {
      const j = i + Math.floor(Math.random() * (pool.length - i));
      const tmp = pool[i];
      pool[i] = pool[j];
      pool[j] = tmp;
      cells[pool[i]].mine = true;
    }
    for (const c of cells) c.adjacent = neighbors(c).filter((n) => n.mine).length;
  }

  function startTimer() {
    if (timerId) clearInterval(timerId);
    startTime = performance.now() - elapsedMs;
    timerId = setInterval(() => {
      elapsedMs = performance.now() - startTime;
      renderTimer();
    }, 250);
    renderTimer();
  }

  function stopTimer() {
    if (timerId) {
      clearInterval(timerId);
      timerId = null;
    }
    if (started) elapsedMs = performance.now() - startTime;
    renderTimer();
  }

  function floodReveal(from) {
    const stack = [from];
    while (stack.length) {
      const c = stack.pop();
      if (c.revealed || c.flagged || c.mine) continue;
      c.revealed = true;
      revealedCount++;
      renderCell(c);
      if (c.adjacent === 0) {
        for (const n of neighbors(c)) {
          if (!n.revealed && !n.flagged && !n.mine) stack.push(n);
        }
      }
    }
  }

  function lose(exploded) {
    over = true;
    won = false;
    stopTimer();
    for (const c of cells) {
      if (c.mine && !c.flagged && !c.revealed) {
        c.revealed = true;
        renderCell(c);
      } else if (c.flagged && !c.mine) {
        c.wrong = true;
        renderCell(c);
      }
    }
    exploded.exploded = true;
    renderCell(exploded);
    boardEl.classList.add("lost");
    updateFace("lost");
    setStatus("Você perdeu! Pressione R para jogar de novo.", "lost");
    renderCounter();
  }

  function checkWin() {
    if (over) return;
    if (revealedCount < rows * cols - mineCount) return;
    over = true;
    won = true;
    stopTimer();
    for (const c of cells) {
      if (c.mine && !c.flagged) {
        c.flagged = true;
        flags++;
        renderCell(c);
      }
    }
    boardEl.classList.add("won");
    updateFace("won");
    renderCounter();
    const seconds = currentSeconds();
    const record = saveRecord(seconds);
    setStatus(
      `Você venceu em ${pad3(seconds)} s!${record ? " Novo recorde!" : ""} Pressione R para jogar de novo.`,
      "won"
    );
  }

  function reveal(x, y) {
    if (over) return false;
    const c = at(x, y);
    if (!c || c.flagged || c.revealed) return false;
    if (!started) {
      started = true;
      placeMines(x, y);
      startTimer();
      setStatus("Boa sorte!", "");
    }
    if (c.mine) {
      lose(c);
      return true;
    }
    floodReveal(c);
    checkWin();
    return true;
  }

  function toggleFlag(x, y) {
    if (over) return false;
    const c = at(x, y);
    if (!c || c.revealed) return false;
    c.flagged = !c.flagged;
    flags += c.flagged ? 1 : -1;
    renderCell(c);
    renderCounter();
    return true;
  }

  function chord(x, y) {
    if (over) return false;
    const c = at(x, y);
    if (!c || !c.revealed || !c.adjacent) return false;
    const around = neighbors(c);
    if (around.filter((n) => n.flagged).length !== c.adjacent) return false;
    for (const n of around) {
      if (!n.flagged && !n.revealed) reveal(n.x, n.y);
    }
    return true;
  }

  // ------------------------------------------------------------------ //
  // Novo jogo
  // ------------------------------------------------------------------ //

  function newGame(nextLevel) {
    if (nextLevel && LEVELS[nextLevel]) level = nextLevel;
    if (timerId) {
      clearInterval(timerId);
      timerId = null;
    }
    const conf = LEVELS[level];
    rows = conf.rows;
    cols = conf.cols;
    mineCount = conf.mines;
    started = false;
    over = false;
    won = false;
    flags = 0;
    revealedCount = 0;
    elapsedMs = 0;
    startTime = 0;
    chordUsed = false;
    pressCell = null;
    cells = [];
    levelSel.value = level;
    boardEl.dataset.level = level;
    boardEl.classList.remove("won", "lost");
    boardEl.style.setProperty("--cols", cols);
    boardEl.innerHTML = "";
    const frag = document.createDocumentFragment();
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        const el = document.createElement("button");
        el.type = "button";
        el.className = "ms-cell";
        el.dataset.x = x;
        el.dataset.y = y;
        el.setAttribute("aria-label", `Linha ${y + 1}, coluna ${x + 1}`);
        const c = { x, y, mine: false, adjacent: 0, revealed: false, flagged: false, exploded: false, wrong: false, el };
        cells.push(c);
        frag.appendChild(el);
      }
    }
    boardEl.appendChild(frag);
    renderCounter();
    renderTimer();
    updateFace("smile");
    setStatus("Clique em qualquer casa para começar.", "");
  }

  function setLevel(name) {
    if (!LEVELS[name] || name === level) {
      if (name === level) newGame();
      return;
    }
    newGame(name);
  }

  // ------------------------------------------------------------------ //
  // Eventos
  // ------------------------------------------------------------------ //

  boardEl.addEventListener("mousedown", (ev) => {
    const cell = ev.target.closest(".ms-cell");
    if (!cell) return;
    const x = Number(cell.dataset.x);
    const y = Number(cell.dataset.y);
    if (ev.button === 1 || ev.buttons === 3) {
      ev.preventDefault();
      chordUsed = true;
      chord(x, y);
    } else if (ev.button === 2) {
      toggleFlag(x, y);
    } else if (ev.button === 0) {
      chordUsed = false;
      pressCell = cell;
    }
  });

  boardEl.addEventListener("mouseup", (ev) => {
    if (ev.button !== 0) return;
    const cell = ev.target.closest(".ms-cell");
    const pressed = pressCell;
    pressCell = null;
    if (chordUsed) {
      chordUsed = false;
      return;
    }
    if (!cell || cell !== pressed) return;
    reveal(Number(cell.dataset.x), Number(cell.dataset.y));
  });

  boardEl.addEventListener("contextmenu", (ev) => ev.preventDefault());
  boardEl.addEventListener("auxclick", (ev) => ev.preventDefault());

  levelSel.addEventListener("change", () => setLevel(levelSel.value));
  faceBtn.addEventListener("click", () => newGame());

  document.addEventListener("keydown", (ev) => {
    if (win.hidden || win.classList.contains("minimized") || !win.classList.contains("focused")) return;
    if (ev.ctrlKey || ev.altKey || ev.metaKey) return;
    const target = ev.target;
    if (target && target.closest && target.closest("input, textarea, select")) return;
    if (ev.key === "r" || ev.key === "R") {
      ev.preventDefault();
      newGame();
    } else if (ev.key === "1") setLevel("easy");
    else if (ev.key === "2") setLevel("medium");
    else if (ev.key === "3") setLevel("hard");
  });

  // ------------------------------------------------------------------ //
  // API de teste / integração
  // ------------------------------------------------------------------ //

  window.AdexMines = {
    newGame,
    setLevel,
    reveal,
    toggleFlag,
    chord,
    getRecords: readRecords,
    state: () => ({
      level,
      rows,
      cols,
      mines: mineCount,
      flags,
      minesLeft: mineCount - flags,
      started,
      over,
      won,
      revealed: revealedCount,
      safeCells: rows * cols - mineCount,
      time: currentSeconds(),
      records: readRecords(),
      board: cells.map((c) => ({
        x: c.x,
        y: c.y,
        mine: c.mine,
        adjacent: c.adjacent,
        revealed: c.revealed,
        flagged: c.flagged,
        exploded: c.exploded,
      })),
    }),
  };

  renderRecords();
  newGame("easy");
})();
