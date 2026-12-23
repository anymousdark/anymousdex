/* Gerenciador de notas com lista, pesquisa e salvamento automático. */

(() => {
  const $ = (id) => document.getElementById(id);
  const win = document.querySelector('.win[data-app="notes"]');
  const area = $("notes-area");
  const status = $("notes-status");
  const titleInput = $("notes-title");
  const listEl = $("notes-list");
  const searchInput = $("notes-search");
  const newBtn = $("notes-new");
  const delBtn = $("notes-delete");
  const countEl = $("notes-count");
  const emptyEl = $("notes-empty");
  const footerEl = $("notes-footer");
  const toolbarEl = $("notes-toolbar");
  const previewEl = $("notes-preview");
  const previewBtn = $("notes-preview-toggle");
  const pinBtn = $("notes-pin");
  const duplicateBtn = $("notes-duplicate");
  const colorsEl = $("notes-colors");
  const sortSelect = $("notes-sort");
  const exportBtn = $("notes-export");
  const importBtn = $("notes-import");
  const importInput = $("notes-import-input");
  if (!area || !status || !listEl) return;

  const KEY = "anymousdex-notes-v2";
  const LEGACY_KEY = "anymousdex-notes";
  const SORT_KEY = "anymousdex-notes-sort";
  const COLORS = ["yellow", "blue", "green", "red", "purple"];
  const COLOR_NAMES = {
    yellow: "Amarela",
    blue: "Azul",
    green: "Verde",
    red: "Vermelha",
    purple: "Roxa",
  };

  let notes = [];
  let currentId = null;
  let saveTimer = null;
  let dirty = false;
  let previewing = false;
  let sortMode = localStorage.getItem(SORT_KEY) === "title" ? "title" : "recent";

  const uid = () => `n-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

  const norm = (value) =>
    String(value)
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase();

  const titleOf = (note) => note.title.trim() || "Sem título";

  const stamp = () => new Date().toLocaleTimeString("pt-BR", { hour12: false });

  function persist() {
    try {
      localStorage.setItem(KEY, JSON.stringify(notes));
      return true;
    } catch (err) {
      status.textContent = "falha ao salvar";
      return false;
    }
  }

  function normalizeNote(raw) {
    return {
      id: typeof raw.id === "string" && raw.id ? raw.id : uid(),
      title: typeof raw.title === "string" ? raw.title : "",
      content: typeof raw.content === "string" ? raw.content : "",
      updatedAt: Number(raw.updatedAt) || Date.now(),
      pinned: raw.pinned === true,
      color: COLORS.includes(raw.color) ? raw.color : "",
    };
  }

  function deriveTitle(text) {
    const line = String(text).split(/\r?\n/).map((l) => l.trim()).find(Boolean) || "";
    return line.replace(/^#+\s*/, "").slice(0, 60) || "Nota migrada";
  }

  function load() {
    const raw = localStorage.getItem(KEY);
    if (raw !== null) {
      try {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) notes = parsed.filter((n) => n && typeof n === "object").map(normalizeNote);
      } catch (err) {
        notes = [];
      }
      return;
    }
    // Migra o conteúdo do bloco de notas antigo (texto puro), uma única vez.
    const legacy = localStorage.getItem(LEGACY_KEY);
    if (legacy && legacy.trim()) {
      notes = [normalizeNote({ id: uid(), title: deriveTitle(legacy), content: legacy, updatedAt: Date.now() })];
      localStorage.setItem(KEY, JSON.stringify(notes));
    }
  }

  const current = () => notes.find((n) => n.id === currentId) || null;

  function sortNotes(list) {
    return [...list].sort((a, b) => {
      if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
      if (sortMode === "title") return titleOf(a).localeCompare(titleOf(b), "pt-BR", { sensitivity: "base" });
      return b.updatedAt - a.updatedAt;
    });
  }

  function filtered() {
    const q = norm(searchInput.value.trim());
    const base = q ? notes.filter((n) => norm(`${n.title}\n${n.content}`).includes(q)) : notes;
    return sortNotes(base);
  }

  function snippetOf(note) {
    const text = note.content.replace(/\s+/g, " ").trim();
    if (!text) return "Sem conteúdo";
    return text.length > 70 ? `${text.slice(0, 70)}…` : text;
  }

  function flushSave() {
    clearTimeout(saveTimer);
    saveTimer = null;
    if (!dirty) return;
    dirty = false;
    if (!current()) return;
    if (persist()) status.textContent = `salvo ${stamp()}`;
  }

  /* ----------------------------- Markdown ----------------------------- */

  function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }

  function safeUrl(raw) {
    const url = String(raw).trim();
    return /^(https?:\/\/|mailto:)/i.test(url) ? url : "";
  }

  function renderInline(escaped) {
    const codes = [];
    let out = escaped.replace(/`([^`\n]+)`/g, (m, code) => {
      codes.push(code);
      return `\u0000${codes.length - 1}\u0000`;
    });
    out = out.replace(/\*\*([^*\n]+)\*\*/g, "<strong>$1</strong>");
    out = out.replace(/__([^_\n]+)__/g, "<strong>$1</strong>");
    out = out.replace(/(^|[^*])\*([^*\n]+)\*/g, "$1<em>$2</em>");
    out = out.replace(/(^|[^_])_([^_\n]+)_/g, "$1<em>$2</em>");
    out = out.replace(/\[([^\]\n]+)\]\(([^()\s]*(?:\([^()\s]*\)[^()\s]*)*)\)/g, (m, label, url) => {
      const href = safeUrl(url);
      if (!href) return label;
      return `<a href="${href}" rel="noopener noreferrer">${label}</a>`;
    });
    out = out.replace(/\u0000(\d+)\u0000/g, (m, i) => `<code>${codes[Number(i)]}</code>`);
    return out;
  }

  function renderMarkdown(source) {
    const lines = String(source ?? "").replace(/\r\n?/g, "\n").split("\n");
    const html = [];
    let inCode = false;
    let codeLines = [];
    let listType = null;

    const closeList = () => {
      if (!listType) return;
      html.push(`</${listType}>`);
      listType = null;
    };
    const openList = (type) => {
      if (listType === type) return;
      closeList();
      html.push(`<${type}>`);
      listType = type;
    };

    for (const line of lines) {
      if (/^```/.test(line.trim())) {
        if (inCode) {
          html.push(`<pre><code>${escapeHtml(codeLines.join("\n"))}</code></pre>`);
          codeLines = [];
          inCode = false;
        } else {
          closeList();
          inCode = true;
        }
        continue;
      }
      if (inCode) {
        codeLines.push(line);
        continue;
      }
      if (!line.trim()) {
        closeList();
        continue;
      }
      const heading = /^(#{1,6})\s+(.*)$/.exec(line);
      if (heading) {
        closeList();
        const level = heading[1].length;
        html.push(`<h${level}>${renderInline(escapeHtml(heading[2].trim()))}</h${level}>`);
        continue;
      }
      const ul = /^\s*[-*+]\s+(.*)$/.exec(line);
      if (ul) {
        openList("ul");
        html.push(`<li>${renderInline(escapeHtml(ul[1]))}</li>`);
        continue;
      }
      const ol = /^\s*\d+[.)]\s+(.*)$/.exec(line);
      if (ol) {
        openList("ol");
        html.push(`<li>${renderInline(escapeHtml(ol[1]))}</li>`);
        continue;
      }
      const quote = /^\s*>\s?(.*)$/.exec(line);
      if (quote) {
        closeList();
        html.push(`<blockquote>${renderInline(escapeHtml(quote[1]))}</blockquote>`);
        continue;
      }
      closeList();
      html.push(`<p>${renderInline(escapeHtml(line))}</p>`);
    }
    if (inCode) html.push(`<pre><code>${escapeHtml(codeLines.join("\n"))}</code></pre>`);
    closeList();
    return html.join("\n");
  }

  /* ------------------------------ Render ------------------------------ */

  function updateNoteControls(note) {
    if (previewBtn) {
      previewBtn.classList.toggle("active", previewing);
      previewBtn.setAttribute("aria-pressed", previewing ? "true" : "false");
      previewBtn.textContent = previewing ? "Editar" : "Pré-visualizar";
    }
    if (pinBtn) {
      const pinned = Boolean(note && note.pinned);
      pinBtn.classList.toggle("active", pinned);
      pinBtn.setAttribute("aria-pressed", pinned ? "true" : "false");
      pinBtn.title = pinned ? "Desafixar nota" : "Fixar nota";
    }
    if (colorsEl) {
      colorsEl.querySelectorAll(".notes-color").forEach((btn) => {
        const on = Boolean(note && btn.dataset.color === note.color);
        btn.setAttribute("aria-pressed", on ? "true" : "false");
      });
    }
  }

  function renderEditor() {
    const note = current();
    const has = Boolean(note);
    titleInput.hidden = !has;
    area.hidden = !has || previewing;
    footerEl.hidden = !has;
    emptyEl.hidden = has;
    if (toolbarEl) toolbarEl.hidden = !has;
    if (previewEl) previewEl.hidden = !has || !previewing;
    if (!has) {
      titleInput.value = "";
      area.value = "";
      if (previewEl) previewEl.innerHTML = "";
      updateNoteControls(null);
      return;
    }
    titleInput.value = note.title;
    area.value = note.content;
    if (previewEl && previewing) previewEl.innerHTML = renderMarkdown(note.content);
    updateNoteControls(note);
  }

  function renderList() {
    const hadFocus = listEl.contains(document.activeElement);
    const scroll = listEl.scrollTop;
    const shown = filtered();
    listEl.innerHTML = "";

    for (const note of shown) {
      const item = document.createElement("div");
      item.className = "notes-item" + (note.id === currentId ? " active" : "") + (note.pinned ? " pinned" : "");
      item.dataset.id = note.id;
      item.tabIndex = 0;
      item.setAttribute("role", "option");
      item.setAttribute("aria-selected", note.id === currentId ? "true" : "false");

      const title = document.createElement("div");
      title.className = "notes-item-title";

      const dot = document.createElement("span");
      dot.className = "notes-item-color";
      if (note.color) dot.dataset.color = note.color;

      const titleText = document.createElement("span");
      titleText.className = "notes-item-title-text";
      titleText.textContent = titleOf(note);

      title.append(dot, titleText);
      if (note.pinned) {
        title.insertAdjacentHTML("beforeend", '<svg class="ic notes-item-pin"><use href="#icon-ui-star"/></svg>');
      }

      const snip = document.createElement("div");
      snip.className = "notes-item-snippet";
      snip.textContent = snippetOf(note);

      const del = document.createElement("button");
      del.type = "button";
      del.className = "notes-item-del";
      del.title = "Excluir nota";
      del.innerHTML = '<svg class="ic"><use href="#icon-ui-close"/></svg>';
      del.addEventListener("click", (ev) => {
        ev.stopPropagation();
        deleteNote(note.id);
      });

      item.append(title, snip, del);
      item.addEventListener("click", () => selectNote(note.id));
      item.addEventListener("dblclick", () => selectNote(note.id, true));
      item.addEventListener("keydown", (ev) => {
        if (ev.key === "Enter") {
          ev.preventDefault();
          selectNote(note.id, true);
        } else if (ev.key === "Delete") {
          ev.preventDefault();
          deleteNote(note.id);
        } else if (ev.key === "ArrowDown" || ev.key === "ArrowUp") {
          ev.preventDefault();
          const sib = ev.key === "ArrowDown" ? item.nextElementSibling : item.previousElementSibling;
          if (sib && sib.classList.contains("notes-item")) sib.focus();
        }
      });
      listEl.appendChild(item);
    }

    if (!shown.length) {
      const msg = document.createElement("div");
      msg.className = "notes-list-empty";
      msg.textContent = notes.length ? "Nada encontrado." : "Nenhuma nota ainda.";
      listEl.appendChild(msg);
    }

    const searching = Boolean(searchInput.value.trim());
    countEl.textContent = searching
      ? `${shown.length} de ${notes.length}`
      : `${notes.length} nota${notes.length === 1 ? "" : "s"}`;

    listEl.scrollTop = scroll;
    if (hadFocus) {
      const active = listEl.querySelector(".notes-item.active");
      if (active) active.focus();
    }
  }

  function render() {
    renderList();
    renderEditor();
  }

  function selectNote(id, focusTitle = false) {
    if (id === currentId && !focusTitle) return;
    flushSave();
    currentId = id;
    render();
    if (focusTitle) {
      titleInput.focus();
      titleInput.select();
    }
  }

  function newNote() {
    flushSave();
    const note = normalizeNote({ id: uid(), title: "", content: "", updatedAt: Date.now() });
    notes.unshift(note);
    currentId = note.id;
    searchInput.value = "";
    persist();
    render();
    titleInput.focus();
    status.textContent = "nova nota";
  }

  function deleteNote(id) {
    const note = notes.find((n) => n.id === id);
    if (!note) return;
    if ((note.title.trim() || note.content.trim()) && !window.confirm(`Excluir a nota “${titleOf(note)}”?`)) return;
    if (id === currentId) {
      clearTimeout(saveTimer);
      saveTimer = null;
      dirty = false;
    } else {
      flushSave();
    }
    notes = notes.filter((n) => n.id !== id);
    if (currentId === id) {
      const ordered = sortNotes(notes);
      currentId = ordered.length ? ordered[0].id : null;
    }
    persist();
    render();
    status.textContent = "nota excluída";
  }

  function togglePin() {
    const note = current();
    if (!note) return;
    flushSave();
    note.pinned = !note.pinned;
    persist();
    render();
    status.textContent = note.pinned ? "nota fixada" : "nota desafixada";
  }

  function setColor(color) {
    const note = current();
    if (!note || !COLORS.includes(color)) return;
    flushSave();
    note.color = note.color === color ? "" : color;
    persist();
    renderList();
    updateNoteControls(note);
    status.textContent = note.color ? `cor: ${COLOR_NAMES[note.color]}` : "cor removida";
  }

  function duplicateNote() {
    const note = current();
    if (!note) return;
    flushSave();
    const copy = normalizeNote({
      ...note,
      id: uid(),
      title: note.title.trim() ? `${note.title} (cópia)` : note.title,
      updatedAt: Date.now(),
    });
    notes.push(copy);
    currentId = copy.id;
    persist();
    render();
    status.textContent = "nota duplicada";
  }

  function togglePreview() {
    const note = current();
    if (!note) return;
    previewing = !previewing;
    renderEditor();
    if (!previewing) area.focus();
  }

  function exportPayload() {
    return JSON.stringify(
      {
        app: "anymousdex-notes",
        version: 1,
        exportedAt: new Date().toISOString(),
        notes: notes.map((n) => ({ ...n })),
      },
      null,
      2
    );
  }

  async function exportNotes() {
    flushSave();
    const res = await window.anymousdex.dialog.saveFile(null, exportPayload());
    if (!res) return;
    if (res.error) {
      status.textContent = `erro ao exportar: ${res.error}`;
      return;
    }
    status.textContent = `exportado: ${res.path.split("/").pop()}`;
  }

  function importFromText(text) {
    let parsed;
    try {
      parsed = JSON.parse(text);
    } catch (err) {
      status.textContent = "JSON inválido";
      return;
    }
    const list = Array.isArray(parsed) ? parsed : parsed && Array.isArray(parsed.notes) ? parsed.notes : null;
    if (!list) {
      status.textContent = "arquivo sem lista de notas";
      return;
    }
    flushSave();
    let added = 0;
    let updated = 0;
    for (const raw of list) {
      if (!raw || typeof raw !== "object") continue;
      const note = normalizeNote(raw);
      const idx = notes.findIndex((n) => n.id === note.id);
      if (idx >= 0) {
        notes[idx] = note;
        updated += 1;
      } else {
        notes.push(note);
        added += 1;
      }
    }
    persist();
    render();
    status.textContent = `importadas: ${added} nova${added === 1 ? "" : "s"}, ${updated} atualizada${updated === 1 ? "" : "s"}`;
  }

  function onEdit() {
    const note = current();
    if (!note) return;
    note.title = titleInput.value;
    note.content = area.value;
    note.updatedAt = Date.now();
    dirty = true;
    status.textContent = "editando…";
    if (previewing && previewEl) previewEl.innerHTML = renderMarkdown(area.value);
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      const saved = persist();
      dirty = false;
      renderList();
      if (saved) status.textContent = `salvo ${stamp()}`;
    }, 400);
  }

  titleInput.addEventListener("input", onEdit);
  area.addEventListener("input", onEdit);
  titleInput.addEventListener("blur", flushSave);
  area.addEventListener("blur", flushSave);
  titleInput.addEventListener("keydown", (ev) => {
    if (ev.key === "Enter") {
      ev.preventDefault();
      flushSave();
      area.focus();
    }
  });

  searchInput.addEventListener("input", renderList);
  searchInput.addEventListener("keydown", (ev) => {
    if (ev.key === "Escape") {
      ev.stopPropagation();
      searchInput.value = "";
      renderList();
    } else if (ev.key === "ArrowDown") {
      ev.preventDefault();
      const first = listEl.querySelector(".notes-item");
      if (first) first.focus();
    } else if (ev.key === "Enter") {
      const first = listEl.querySelector(".notes-item");
      if (first) selectNote(first.dataset.id);
    }
  });

  newBtn.addEventListener("click", newNote);
  delBtn.addEventListener("click", () => {
    if (currentId) deleteNote(currentId);
  });
  if (pinBtn) pinBtn.addEventListener("click", togglePin);
  if (duplicateBtn) duplicateBtn.addEventListener("click", duplicateNote);
  if (previewBtn) previewBtn.addEventListener("click", togglePreview);
  if (colorsEl) {
    colorsEl.addEventListener("click", (ev) => {
      const btn = ev.target.closest(".notes-color");
      if (btn && btn.dataset.color) setColor(btn.dataset.color);
    });
  }
  if (sortSelect) {
    sortSelect.value = sortMode;
    sortSelect.addEventListener("change", () => {
      sortMode = sortSelect.value === "title" ? "title" : "recent";
      localStorage.setItem(SORT_KEY, sortMode);
      renderList();
    });
  }
  if (exportBtn) exportBtn.addEventListener("click", exportNotes);
  if (importBtn && importInput) {
    importBtn.addEventListener("click", () => importInput.click());
    importInput.addEventListener("change", async () => {
      const file = importInput.files && importInput.files[0];
      if (!file) return;
      try {
        importFromText(await file.text());
      } catch (err) {
        status.textContent = "falha ao ler o arquivo";
      }
      importInput.value = "";
    });
  }
  if (previewEl) {
    previewEl.addEventListener("click", (ev) => {
      const link = ev.target.closest("a");
      if (!link) return;
      ev.preventDefault();
      const href = link.getAttribute("href");
      if (!href || href === "#") return;
      if (window.AdexDesktop) window.AdexDesktop.openApp("browser");
      if (window.AdexBrowser) window.AdexBrowser.navigate(href);
    });
  }

  // Atalhos só quando a janela de Notas está visível e em foco.
  document.addEventListener("keydown", (ev) => {
    if (!win || win.hidden || win.classList.contains("minimized") || !win.classList.contains("focused")) return;
    const mod = ev.ctrlKey || ev.metaKey;
    if (!mod || ev.shiftKey || ev.altKey) return;
    const key = ev.key.toLowerCase();
    if (key === "n") {
      ev.preventDefault();
      newNote();
    } else if (key === "f") {
      ev.preventDefault();
      searchInput.focus();
      searchInput.select();
    } else if (key === "s") {
      ev.preventDefault();
      flushSave();
    } else if (key === "p") {
      ev.preventDefault();
      togglePreview();
    }
  });

  window.addEventListener("beforeunload", flushSave);

  load();
  currentId = notes.length ? sortNotes(notes)[0].id : null;
  render();
  if (notes.length) status.textContent = "carregado";

  window.AdexNotes = {
    render,
    newNote,
    selectNote,
    deleteNote,
    togglePin,
    duplicateNote,
    setColor,
    togglePreview,
    exportJSON: () => exportPayload(),
    importJSON: (text) => importFromText(text),
    getNotes: () => notes.map((n) => ({ ...n })),
    getCurrentId: () => currentId,
    getSort: () => sortMode,
    renderMarkdown,
  };
})();
