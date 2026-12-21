/* Calculadora com avaliador próprio (sem eval - o CSP bloqueia). */

(() => {
  const display = document.getElementById("calc-display");
  let expr = "";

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
      expr = result == null ? expr : String(Math.round(result * 1e10) / 1e10);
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
