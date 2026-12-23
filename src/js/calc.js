/* Calculadora com avaliador próprio (sem eval - o CSP bloqueia). */

(() => {
  const display = document.getElementById("calc-display");
  const historyBox = document.getElementById("calc-history");
  const historyList = document.getElementById("calc-history-list");
  const historyClear = document.getElementById("calc-history-clear");
  const HISTORY_KEY = "anymousdex-calc-history";
  let expr = "";
  let history = [];
  try {
    history = JSON.parse(localStorage.getItem(HISTORY_KEY) || "[]");
  } catch (err) {
    history = [];
  }
  if (!Array.isArray(history)) history = [];

  const escapeHtml = (value) =>
    String(value).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  function renderHistory() {
    historyBox.hidden = history.length === 0;
    historyList.innerHTML = "";
    for (const item of history.slice(0, 12)) {
      const btn = document.createElement("button");
      btn.className = "calc-history-item";
      btn.title = `${item.expr} = ${item.result}`;
      btn.innerHTML = `<span>${escapeHtml(item.expr)}</span><b>${escapeHtml(item.result)}</b>`;
      btn.addEventListener("click", () => {
        expr = item.result;
        render();
      });
      historyList.appendChild(btn);
    }
  }

  function pushHistory(input, result) {
    history.unshift({ expr: input, result });
    history = history.slice(0, 20);
    localStorage.setItem(HISTORY_KEY, JSON.stringify(history));
    renderHistory();
  }

  // memória da calculadora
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
        expr = String(memory);
        render();
      } else if (op === "m+") memory += currentValue();
      else if (op === "m-") memory -= currentValue();
      renderMemory();
    });
  }
  renderMemory();

  historyClear.addEventListener("click", () => {
    history = [];
    localStorage.removeItem(HISTORY_KEY);
    renderHistory();
  });
  renderHistory();

  // tokeniza e avalia com precedência: ( ) * / + -
  function evaluate(input) {
    const tokens = input.match(/\d+\.?\d*|\.\d+|[()+\-*/]/g);
    if (!tokens) return null;
    let pos = 0;

    function peek() {
      return tokens[pos];
    }
    function next() {
      return tokens[pos++];
    }

    function parseExpr() {
      let value = parseTerm();
      while (peek() === "+" || peek() === "-") {
        const op = next();
        const rhs = parseTerm();
        value = op === "+" ? value + rhs : value - rhs;
      }
      return value;
    }

    function parseTerm() {
      let value = parseFactor();
      while (peek() === "*" || peek() === "/") {
        const op = next();
        const rhs = parseFactor();
        value = op === "*" ? value * rhs : value / rhs;
      }
      return value;
    }

    function parseFactor() {
      const tok = next();
      if (tok === "(") {
        const value = parseExpr();
        if (peek() === ")") next();
        return value;
      }
      if (tok === "-") return -parseFactor();
      if (tok === "+") return parseFactor();
      const num = parseFloat(tok);
      return Number.isFinite(num) ? num : NaN;
    }

    try {
      const result = parseExpr();
      if (pos !== tokens.length) return null;
      return Number.isFinite(result) ? result : null;
    } catch (err) {
      return null;
    }
  }

  function render() {
    display.textContent = expr || "0";
  }

  function press(key) {
    if (key === "C") {
      expr = "";
    } else if (key === "back") {
      expr = expr.slice(0, -1);
    } else if (key === "=") {
      const result = evaluate(expr);
      if (result != null) {
        const text = String(Math.round(result * 1e10) / 1e10);
        pushHistory(expr, text);
        expr = text;
      }
    } else {
      expr += key;
    }
    render();
  }

  for (const btn of document.querySelectorAll(".calc-keys button")) {
    btn.addEventListener("click", () => press(btn.dataset.k));
  }

  document.addEventListener("keydown", (ev) => {
    const win = document.querySelector('.win[data-app="calc"]');
    if (!win || win.hidden) return;
    const k = ev.key;
    if (/^[0-9.+\-*/()]$/.test(k)) press(k);
    else if (k === "Enter") press("=");
    else if (k === "Backspace") press("back");
    else if (k === "Escape") press("C");
  });

  window.AdexCalc = { press, evaluate };
})();
