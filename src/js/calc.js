/* Calculadora com avaliador próprio (sem eval - o CSP bloqueia).
   Modos básico/científico, expressão + resultado, copiar resultado,
   histórico, memória e tratamento de erros. */

(() => {
  const display = document.getElementById("calc-display");
  const exprLine = document.getElementById("calc-expr");
  const historyBox = document.getElementById("calc-history");
  const historyList = document.getElementById("calc-history-list");
  const historyClear = document.getElementById("calc-history-clear");
  const sciKeys = document.getElementById("calc-sci-keys");
  const sciToggle = document.getElementById("calc-sci-toggle");
  const copyBtn = document.getElementById("calc-copy");
  const angleBtn = document.getElementById("calc-angle");
  const HISTORY_KEY = "anymousdex-calc-history";
  const SCI_KEY = "anymousdex-calc-sci";

  let expr = "";
  let error = false;
  let justEvaluated = null; // { expr, result } logo após "="
  let angleMode = "deg";
  let copyTimer = null;
  let history = [];
  try {
    history = JSON.parse(localStorage.getItem(HISTORY_KEY) || "[]");
  } catch (err) {
    history = [];
  }
  if (!Array.isArray(history)) history = [];

  const escapeHtml = (value) =>
    String(value).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  // ------------------------------------------------------------------ //
  // Histórico
  // ------------------------------------------------------------------ //

  function renderHistory() {
    if (!historyBox) return;
    historyBox.hidden = history.length === 0;
    historyList.innerHTML = "";
    for (const item of history.slice(0, 12)) {
      const btn = document.createElement("button");
      btn.className = "calc-history-item";
      btn.title = `${item.expr} = ${item.result}`;
      btn.innerHTML = `<span>${escapeHtml(item.expr)}</span><b>${escapeHtml(item.result)}</b>`;
      btn.addEventListener("click", () => {
        expr = String(item.result);
        error = false;
        justEvaluated = null;
        render();
      });
      historyList.appendChild(btn);
    }
  }

  function pushHistory(input, result) {
    history.unshift({ expr: input, result });
    history = history.slice(0, 20);
    try {
      localStorage.setItem(HISTORY_KEY, JSON.stringify(history));
    } catch (err) {
      /* armazenamento cheio/indisponível */
    }
    renderHistory();
  }

  if (historyClear) {
    historyClear.addEventListener("click", () => {
      history = [];
      try {
        localStorage.removeItem(HISTORY_KEY);
      } catch (err) {
        /* ignora */
      }
      renderHistory();
    });
  }
  renderHistory();

  // ------------------------------------------------------------------ //
  // Memória (MC / MR / M+ / M−)
  // ------------------------------------------------------------------ //

  let memory = 0;
  const memInd = document.getElementById("calc-mem-ind");
  const currentValue = () => {
    const result = evaluate(expr);
    return result == null ? parseFloat(expr) || 0 : result;
  };
  const renderMemory = () => {
    if (memInd) memInd.hidden = memory === 0;
  };
  for (const btn of document.querySelectorAll("[data-mem]")) {
    btn.addEventListener("click", () => {
      const op = btn.dataset.mem;
      if (op === "mc") memory = 0;
      else if (op === "mr") {
        expr = String(Math.round(memory * 1e10) / 1e10);
        error = false;
        justEvaluated = null;
        render();
      } else if (op === "m+") memory += currentValue();
      else if (op === "m-") memory -= currentValue();
      renderMemory();
    });
  }
  renderMemory();

  // ------------------------------------------------------------------ //
  // Avaliador (tokeniza e resolve com precedência)
  // ------------------------------------------------------------------ //

  const FUNCS = {
    sqrt: (v) => Math.sqrt(v),
    sin: (v) => Math.sin(toRad(v)),
    cos: (v) => Math.cos(toRad(v)),
    tan: (v) => Math.tan(toRad(v)),
    log: (v) => Math.log10(v),
    ln: (v) => Math.log(v),
  };
  const toRad = (v) => (angleMode === "deg" ? (v * Math.PI) / 180 : v);
  const FUNCTION_KEYS = new Set(["√", "sin", "cos", "tan", "log", "ln"]);

  function tokenize(input) {
    const tokens = [];
    let i = 0;
    while (i < input.length) {
      const ch = input[i];
      if (ch === " ") {
        i += 1;
        continue;
      }
      if (/[0-9.]/.test(ch)) {
        let j = i;
        while (j < input.length && /[0-9.]/.test(input[j])) j += 1;
        const raw = input.slice(i, j);
        if (raw === "." || (raw.match(/\./g) || []).length > 1) return null;
        tokens.push({ t: "num", v: parseFloat(raw) });
        i = j;
        continue;
      }
      if (ch === "π") {
        tokens.push({ t: "num", v: Math.PI });
        i += 1;
        continue;
      }
      if (ch === "e") {
        tokens.push({ t: "num", v: Math.E });
        i += 1;
        continue;
      }
      if (ch === "√") {
        tokens.push({ t: "func", name: "sqrt" });
        i += 1;
        continue;
      }
      const fn = ["sin", "cos", "tan", "log", "ln"].find((name) => input.startsWith(name, i));
      if (fn) {
        tokens.push({ t: "func", name: fn });
        i += fn.length;
        continue;
      }
      if ("+-*/^%()".includes(ch)) {
        tokens.push({ t: ch });
        i += 1;
        continue;
      }
      return null; // caractere desconhecido
    }
    return tokens;
  }

  function parseTokens(tokens) {
    let pos = 0;
    const peek = () => tokens[pos];
    const next = () => tokens[pos++];

    function parseExpr() {
      let value = parseTerm();
      while (peek() && (peek().t === "+" || peek().t === "-")) {
        const op = next().t;
        const rhs = parseTerm();
        value = op === "+" ? value + rhs : value - rhs;
      }
      return value;
    }

    function parseTerm() {
      let value = parseUnary();
      for (;;) {
        const tok = peek();
        if (!tok) break;
        if (tok.t === "*" || tok.t === "/") {
          next();
          const rhs = parseUnary();
          value = tok.t === "*" ? value * rhs : value / rhs;
        } else if (tok.t === "num" || tok.t === "(" || tok.t === "func") {
          // multiplicação implícita: 2π, 3(4+1), 2sin(30)
          value *= parseUnary();
        } else break;
      }
      return value;
    }

    function parseUnary() {
      const tok = peek();
      if (tok && tok.t === "-") {
        next();
        return -parseUnary();
      }
      if (tok && tok.t === "+") {
        next();
        return parseUnary();
      }
      return parsePower();
    }

    function parsePower() {
      const base = parsePostfix();
      if (peek() && peek().t === "^") {
        next();
        return Math.pow(base, parseUnary()); // associa à direita e aceita 2^-3
      }
      return base;
    }

    function parsePostfix() {
      let value = parsePrimary();
      while (peek() && peek().t === "%") {
        next();
        value /= 100;
      }
      return value;
    }

    function parsePrimary() {
      const tok = next();
      if (!tok) return NaN;
      if (tok.t === "num") return tok.v;
      if (tok.t === "(") {
        const value = parseExpr();
        if (!peek() || peek().t !== ")") return NaN;
        next();
        return value;
      }
      if (tok.t === "func") {
        if (!peek() || peek().t !== "(") return NaN;
        next();
        const arg = parseExpr();
        if (!peek() || peek().t !== ")") return NaN;
        next();
        const fn = FUNCS[tok.name];
        return fn ? fn(arg) : NaN;
      }
      return NaN;
    }

    const value = parseExpr();
    if (pos !== tokens.length) return null; // sobrou token: expressão inválida
    return Number.isFinite(value) ? value : null; // divisão por zero/NaN viram erro
  }

  function autoClose(input) {
    let open = 0;
    for (const ch of input) {
      if (ch === "(") open += 1;
      else if (ch === ")") open -= 1;
    }
    return open > 0 ? input + ")".repeat(open) : input;
  }

  function evaluate(input) {
    try {
      if (typeof input !== "string" || !input.trim()) return null;
      const tokens = tokenize(autoClose(input.trim()));
      if (!tokens || !tokens.length) return null;
      return parseTokens(tokens);
    } catch (err) {
      return null;
    }
  }

  // ------------------------------------------------------------------ //
  // Exibição
  // ------------------------------------------------------------------ //

  function fmt(value) {
    if (!Number.isFinite(value)) return "Erro";
    const rounded = Math.round(value * 1e10) / 1e10;
    if (!Number.isFinite(rounded)) return String(value);
    if (Object.is(rounded, -0)) return "0";
    if (rounded !== 0 && (Math.abs(rounded) >= 1e15 || Math.abs(rounded) < 1e-9)) {
      return rounded.toExponential(6).replace(/\.?0+e/, "e");
    }
    return String(rounded);
  }

  function render() {
    if (!display || !exprLine) return;
    if (justEvaluated) {
      exprLine.textContent = `${justEvaluated.expr} =`;
      display.textContent = justEvaluated.result;
      return;
    }
    exprLine.textContent = expr;
    if (error) {
      display.textContent = "Erro";
      return;
    }
    if (!expr) {
      display.textContent = "0";
      return;
    }
    const preview = evaluate(expr);
    display.textContent = preview == null ? expr : fmt(preview);
  }

  // ------------------------------------------------------------------ //
  // Teclas
  // ------------------------------------------------------------------ //

  function applyFunction(name) {
    if (!expr || /[+\-*/^(]$/.test(expr)) expr += `${name}(`;
    else expr = `${name}(${expr})`;
  }

  function negate() {
    const value = evaluate(expr);
    if (value != null) expr = fmt(-value);
    else if (expr.startsWith("-")) expr = expr.slice(1);
    else expr = `-${expr}`;
  }

  function inverse() {
    expr = expr ? `1/(${expr})` : "1/(";
  }

  function toggleAngle() {
    angleMode = angleMode === "deg" ? "rad" : "deg";
    if (angleBtn) angleBtn.textContent = angleMode === "deg" ? "DEG" : "RAD";
    render();
  }

  function press(key) {
    if (key == null) return;
    if (key === "angle") {
      toggleAngle();
      return;
    }
    // Depois de um erro, a próxima entrada recomeça (exceto "=" e backspace).
    if (error && key !== "=" && key !== "back") expr = "";
    error = false;
    if (key !== "=") justEvaluated = null;
    if (key === "C") {
      expr = "";
    } else if (key === "back") {
      expr = expr.slice(0, -1);
    } else if (key === "=") {
      const source = expr.trim();
      if (!source) return;
      const result = evaluate(source);
      if (result == null) {
        error = true;
        justEvaluated = null;
        render();
        return;
      }
      const text = fmt(result);
      pushHistory(source, text);
      expr = text;
      justEvaluated = { expr: source, result: text };
    } else if (key === "±") {
      negate();
    } else if (key === "1/x") {
      inverse();
    } else if (FUNCTION_KEYS.has(key)) {
      applyFunction(key);
    } else {
      expr += key;
    }
    render();
  }

  for (const btn of document.querySelectorAll(".calc button[data-k]")) {
    btn.addEventListener("click", () => press(btn.dataset.k));
  }

  // ------------------------------------------------------------------ //
  // Copiar resultado
  // ------------------------------------------------------------------ //

  async function writeClipboard(text) {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch (err) {
      /* cai para o fallback */
    }
    try {
      const area = document.createElement("textarea");
      area.value = text;
      area.setAttribute("readonly", "");
      area.style.position = "fixed";
      area.style.left = "-9999px";
      document.body.appendChild(area);
      area.select();
      const ok = document.execCommand("copy");
      area.remove();
      return ok;
    } catch (err) {
      return false;
    }
  }

  async function copyResult() {
    if (!display || !copyBtn) return;
    const text = display.textContent;
    if (!text || text === "Erro") return;
    const ok = await writeClipboard(text);
    copyBtn.textContent = ok ? "Copiado!" : "Falhou";
    if (copyTimer) clearTimeout(copyTimer);
    copyTimer = setTimeout(() => {
      copyBtn.textContent = "Copiar";
      copyTimer = null;
    }, 1200);
  }

  if (copyBtn) copyBtn.addEventListener("click", copyResult);

  // ------------------------------------------------------------------ //
  // Modo científico
  // ------------------------------------------------------------------ //

  function setScientific(on) {
    if (!sciKeys || !sciToggle) return;
    sciKeys.hidden = !on;
    sciToggle.classList.toggle("active", on);
    sciToggle.setAttribute("aria-pressed", String(on));
    try {
      localStorage.setItem(SCI_KEY, on ? "1" : "0");
    } catch (err) {
      /* ignora */
    }
  }

  if (sciToggle) {
    sciToggle.addEventListener("click", () => setScientific(sciKeys.hidden));
    let saved = "0";
    try {
      saved = localStorage.getItem(SCI_KEY) || "0";
    } catch (err) {
      saved = "0";
    }
    setScientific(saved === "1");
  }
  if (angleBtn) angleBtn.textContent = "DEG";

  // ------------------------------------------------------------------ //
  // Teclado
  // ------------------------------------------------------------------ //

  document.addEventListener("keydown", (ev) => {
    const win = document.querySelector('.win[data-app="calc"]');
    if (!win || win.hidden || !win.classList.contains("focused")) return;
    if (ev.target && ev.target.closest && ev.target.closest("input, textarea, select")) return;
    const k = ev.key;
    if (ev.ctrlKey || ev.metaKey) {
      if (k.toLowerCase() === "c") {
        ev.preventDefault();
        copyResult();
      }
      return;
    }
    if (/^[0-9.+\-*/()^%]$/.test(k)) press(k);
    else if (k === "Enter" || k === "=") press("=");
    else if (k === "Backspace") press("back");
    else if (k === "Escape") press("C");
    else if (k === "p" || k === "P") press("π");
    else if (k === "e" || k === "E") press("e");
  });

  render();
  window.AdexCalc = { press, evaluate };
})();
