/* Editor de texto (CodeMirror 5) com abrir/salvar via diálogos do Electron. */

(() => {
  const $ = (id) => document.getElementById(id);

  const PREF_KEY = "anymousdex-editor-prefs";
  const PREF_DEFAULTS = { wrap: true, tabSize: 2, autosave: false };

  let editor = null;
  let currentPath = null;
  let dirty = false;
  let applying = false;
  let autosaveTimer = null;

  const prefs = loadPrefs();

  const MODES = {
    js: "javascript",
    mjs: "javascript",
    cjs: "javascript",
    json: { name: "javascript", json: true },
    html: "htmlmixed",
    htm: "htmlmixed",
    xml: "xml",
    svg: "xml",
    css: "css",
    md: "markdown",
    markdown: "markdown",
    sh: "shell",
    bash: "shell",
    zsh: "shell",
    py: "python",
    c: "text/x-csrc",
    h: "text/x-csrc",
    cpp: "text/x-c++src",
    hpp: "text/x-c++src",
    yml: "yaml",
    yaml: "yaml",
  };

  function loadPrefs() {
    const out = { ...PREF_DEFAULTS };
    try {
      const raw = JSON.parse(localStorage.getItem(PREF_KEY) || "{}");
      if (typeof raw.wrap === "boolean") out.wrap = raw.wrap;
      if ([2, 4, 8].includes(Number(raw.tabSize))) out.tabSize = Number(raw.tabSize);
      if (typeof raw.autosave === "boolean") out.autosave = raw.autosave;
    } catch (err) {
      /* preferências corrompidas: usa o padrão */
    }
    return out;
  }

  function savePrefs() {
    try {
      localStorage.setItem(PREF_KEY, JSON.stringify(prefs));
    } catch (err) {
      /* localStorage indisponível: segue só em memória */
    }
  }

  function modeFor(filePath) {
    const ext = (filePath || "").split(".").pop().toLowerCase();
    return MODES[ext] || null;
  }

  function setStatus(msg) {
    $("ed-status").textContent = msg || "";
    if (msg) {
      clearTimeout(setStatus.timer);
      setStatus.timer = setTimeout(() => {
        $("ed-status").textContent = "";
      }, 4000);
    }
  }

  function setFileLabel() {
    const name = currentPath ? currentPath.split("/").pop() : "sem arquivo";
    $("ed-file").textContent = `${dirty ? "● " : ""}${name}`;
    $("ed-file").title = currentPath || "";
  }

  function setDirty(value) {
    if (dirty === value) return;
    dirty = value;
    setFileLabel();
  }

  function updateStatus() {
    if (!editor) return;
    const cur = editor.getCursor();
    const total = editor.lineCount();
    $("ed-pos").textContent = `Ln ${cur.line + 1}, Col ${cur.ch + 1}`;
    $("ed-total").textContent = `${total} linha${total === 1 ? "" : "s"}`;
    const sel = editor.getSelection();
    const selEl = $("ed-sel");
    if (selEl) {
      selEl.hidden = !sel;
      selEl.textContent = sel ? `${sel.length} sel.` : "";
    }
    const modeEl = $("ed-mode");
    if (modeEl) {
      const mode = editor.getOption("mode");
      modeEl.textContent = typeof mode === "string" ? mode : (mode && mode.name) || "texto";
    }
  }

  function applyWrap() {
    const btn = $("ed-wrap");
    if (btn) {
      btn.setAttribute("aria-pressed", prefs.wrap ? "true" : "false");
      btn.classList.toggle("active", prefs.wrap);
    }
    if (!editor) return;
    editor.setOption("lineWrapping", prefs.wrap);
    editor.refresh();
  }

  function toggleWrap() {
    prefs.wrap = !prefs.wrap;
    savePrefs();
    applyWrap();
    setStatus(prefs.wrap ? "quebra de linha ativada" : "quebra de linha desativada");
  }

  function applyTabSize() {
    const sel = $("ed-tab-size");
    if (sel) sel.value = String(prefs.tabSize);
    if (!editor) return;
    editor.setOption("tabSize", prefs.tabSize);
    editor.setOption("indentUnit", prefs.tabSize);
  }

  function applyAutosave() {
    const box = $("ed-autosave");
    if (box) box.checked = prefs.autosave;
  }

  function duplicateLines() {
    if (!editor) return;
    const from = editor.getCursor("from");
    const to = editor.getCursor("to");
    const startLine = from.line;
    const endLine = to.ch === 0 && to.line > from.line ? to.line - 1 : to.line;
    const empty = from.line === to.line && from.ch === to.ch;
    editor.operation(() => {
      const text = editor.getRange(
        { line: startLine, ch: 0 },
        { line: endLine, ch: editor.getLine(endLine).length }
      );
      editor.replaceRange(`\n${text}`, { line: endLine, ch: editor.getLine(endLine).length });
      const offset = endLine - startLine + 1;
      if (empty) {
        editor.setCursor({ line: from.line + offset, ch: from.ch });
      } else {
        editor.setSelection(
          { line: startLine + offset, ch: from.ch },
          { line: endLine + offset, ch: to.ch }
        );
      }
    });
    setStatus("linha duplicada");
  }

  function scheduleAutosave() {
    clearTimeout(autosaveTimer);
    autosaveTimer = null;
    if (!prefs.autosave || !currentPath || !dirty) return;
    autosaveTimer = setTimeout(runAutosave, 1000);
  }

  async function runAutosave() {
    autosaveTimer = null;
    if (!prefs.autosave || !editor || !currentPath || !dirty) return;
    const path = currentPath;
    const content = editor.getValue();
    const res = await window.anymousdex.files.write(path, content);
    if (res && res.error) {
      setStatus(`autosave: ${res.error}`);
      return;
    }
    if (path !== currentPath) return;
    if (editor.getValue() === content) setDirty(false);
    setStatus("salvo automaticamente");
  }

  function ensureEditor() {
    if (editor) return editor;
    editor = CodeMirror($("editor-host"), {
      value: "",
      lineNumbers: true,
      matchBrackets: true,
      autoCloseBrackets: true,
      styleActiveLine: true,
      lineWrapping: prefs.wrap,
      indentUnit: prefs.tabSize,
      tabSize: prefs.tabSize,
      indentWithTabs: false,
      phrase: (text) => {
        const PT = {
          "Jump to line:": "Ir para linha:",
          "(Use line:column or scroll% syntax)": "(use linha:coluna ou % de rolagem)",
        };
        return PT[text] || text;
      },
    });

    editor.setOption("extraKeys", {
      "Ctrl-S": () => save(),
      "Cmd-S": () => save(),
      "Ctrl-Shift-S": () => saveAs(),
      "Cmd-Shift-S": () => saveAs(),
      "Ctrl-O": () => openDialog(),
      "Cmd-O": () => openDialog(),
      "Ctrl-F": "find",
      "Ctrl-H": "replace",
      "Shift-Ctrl-F": "findPersistent",
      "Ctrl-G": "jumpToLine",
      "Alt-G": "jumpToLine",
      "Ctrl-D": duplicateLines,
      "Cmd-D": duplicateLines,
      "Ctrl-/": "toggleComment",
      "Cmd-/": "toggleComment",
      "Alt-Z": toggleWrap,
    });

    editor.on("change", () => {
      updateStatus();
      if (applying) return;
      setDirty(true);
      scheduleAutosave();
    });
    editor.on("cursorActivity", updateStatus);

    applyFontSize();
    if (window.AdexSettings) {
      AdexSettings.onChange((key) => {
        if (key === "editorFontSize" || key === "*") applyFontSize();
      });
    }
    return editor;
  }

  function applyFontSize() {
    const host = $("editor-host");
    const size = window.AdexSettings ? AdexSettings.get("editorFontSize") : 13;
    host.style.setProperty("--editor-font-size", `${size}px`);
    const cm = host.querySelector(".CodeMirror");
    if (cm) cm.style.fontSize = `${size}px`;
    if (editor) editor.refresh();
  }

  function applyContent(filePath, content) {
    // mostra a janela do editor ANTES de criar/medir o CodeMirror
    if (window.AdexShell) window.AdexShell.switchView("editor");
    ensureEditor();
    currentPath = filePath || null;
    applying = true;
    editor.setValue(content ?? "");
    editor.clearHistory();
    applying = false;
    clearTimeout(autosaveTimer);
    autosaveTimer = null;
    editor.setOption("mode", modeFor(currentPath));
    dirty = false;
    setFileLabel();
    updateStatus();
    setTimeout(() => {
      editor.refresh();
      editor.focus();
    }, 60);
  }

  async function openPath(filePath) {
    const res = await window.anymousdex.files.read(filePath);
    if (!res || res.error) {
      setStatus(`erro: ${res ? res.error : "não foi possível ler"}`);
      return;
    }
    applyContent(res.path, res.content);
  }

  async function openDialog() {
    const res = await window.anymousdex.dialog.openFile();
    if (!res) return;
    if (res.error) {
      setStatus(`erro: ${res.error}`);
      return;
    }
    applyContent(res.path, res.content);
  }

  async function save() {
    if (!editor) return;
    clearTimeout(autosaveTimer);
    autosaveTimer = null;
    const res = await window.anymousdex.dialog.saveFile(currentPath, editor.getValue());
    if (!res) return;
    if (res.error) {
      setStatus(`erro: ${res.error}`);
      return;
    }
    currentPath = res.path;
    dirty = false;
    setFileLabel();
    editor.setOption("mode", modeFor(currentPath));
    updateStatus();
    setStatus("salvo");
  }

  async function saveAs() {
    if (!editor) return;
    clearTimeout(autosaveTimer);
    autosaveTimer = null;
    const res = await window.anymousdex.dialog.saveFile(null, editor.getValue());
    if (!res) return;
    if (res.error) {
      setStatus(`erro: ${res.error}`);
      return;
    }
    currentPath = res.path;
    dirty = false;
    setFileLabel();
    editor.setOption("mode", modeFor(currentPath));
    updateStatus();
    setStatus("salvo");
  }

  $("ed-open").addEventListener("click", openDialog);
  $("ed-save").addEventListener("click", save);
  $("ed-save-as").addEventListener("click", saveAs);
  $("ed-find").addEventListener("click", () => editor && editor.execCommand("find"));
  $("ed-replace").addEventListener("click", () => editor && editor.execCommand("replace"));
  $("ed-goto").addEventListener("click", () => editor && editor.execCommand("jumpToLine"));
  $("ed-wrap").addEventListener("click", toggleWrap);
  $("ed-autosave").addEventListener("change", (ev) => {
    prefs.autosave = ev.target.checked;
    savePrefs();
    if (prefs.autosave && !currentPath) setStatus("autosave: salve o arquivo uma vez para ativar");
    if (!prefs.autosave) {
      clearTimeout(autosaveTimer);
      autosaveTimer = null;
    }
  });
  $("ed-tab-size").addEventListener("change", (ev) => {
    const value = Number(ev.target.value);
    if (![2, 4, 8].includes(value)) return;
    prefs.tabSize = value;
    savePrefs();
    applyTabSize();
    setStatus(`tabulação: ${value} espaços`);
  });

  applyWrap();
  applyTabSize();
  applyAutosave();

  window.AdexEditor = {
    openPath,
    openDialog,
    save,
    saveAs,
    refresh: () => editor && editor.refresh(),
    getPrefs: () => ({ ...prefs }),
    get path() {
      return currentPath;
    },
  };
})();
