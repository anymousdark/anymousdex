/* Editor de texto (CodeMirror 5) com abrir/salvar via diálogos do Electron. */

(() => {
  const $ = (id) => document.getElementById(id);

  let editor = null;
  let currentPath = null;
  let dirty = false;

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

  function ensureEditor() {
    if (editor) return editor;
    editor = CodeMirror($("editor-host"), {
      value: "",
      lineNumbers: true,
      matchBrackets: true,
      autoCloseBrackets: true,
      styleActiveLine: true,
      lineWrapping: true,
      indentUnit: 2,
      tabSize: 2,
    });

    editor.setOption("extraKeys", {
      "Ctrl-S": () => save(),
      "Cmd-S": () => save(),
      "Ctrl-F": "find",
      "Ctrl-H": "replace",
      "Shift-Ctrl-F": "findPersistent",
    });

    editor.on("change", () => setDirty(true));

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
    editor.setValue(content ?? "");
    editor.clearHistory();
    editor.setOption("mode", modeFor(currentPath));
    dirty = false;
    setFileLabel();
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
    setStatus("salvo");
  }

  async function saveAs() {
    if (!editor) return;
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
    setStatus("salvo");
  }

  $("ed-open").addEventListener("click", openDialog);
  $("ed-save").addEventListener("click", save);
  $("ed-save-as").addEventListener("click", saveAs);
  $("ed-find").addEventListener("click", () => editor && editor.execCommand("find"));
  $("ed-replace").addEventListener("click", () => editor && editor.execCommand("replace"));

  window.AdexEditor = {
    openPath,
    openDialog,
    save,
    saveAs,
    refresh: () => editor && editor.refresh(),
    get path() {
      return currentPath;
    },
  };
})();
