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
  if (!area || !status || !listEl) return;

  const KEY = "anymousdex-notes-v2";
  const LEGACY_KEY = "anymousdex-notes";

  let notes = [];
  let currentId = null;
  let saveTimer = null;
  let dirty = false;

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
      notes = [{ id: uid(), title: deriveTitle(legacy), content: legacy, updatedAt: Date.now() }];
      localStorage.setItem(KEY, JSON.stringify(notes));
    }
  }

  const current = () => notes.find((n) => n.id === currentId) || null;

  function filtered() {
    const q = norm(searchInput.value.trim());
    if (!q) return notes;
    return notes.filter((n) => norm(`${n.title}\n${n.content}`).includes(q));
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

  function renderEditor() {
    const note = current();
    const has = Boolean(note);
    titleInput.hidden = !has;
    area.hidden = !has;
    footerEl.hidden = !has;
    emptyEl.hidden = has;
    if (!has) {
      titleInput.value = "";
      area.value = "";
      return;
    }
    titleInput.value = note.title;
    area.value = note.content;
  }

  function renderList() {
    const hadFocus = listEl.contains(document.activeElement);
    const scroll = listEl.scrollTop;
    const shown = filtered();
    listEl.innerHTML = "";

    for (const note of shown) {
      const item = document.createElement("div");
      item.className = "notes-item" + (note.id === currentId ? " active" : "");
      item.dataset.id = note.id;
      item.tabIndex = 0;
      item.setAttribute("role", "option");
      item.setAttribute("aria-selected", note.id === currentId ? "true" : "false");

      const title = document.createElement("div");
      title.className = "notes-item-title";
      title.textContent = titleOf(note);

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
    const note = { id: uid(), title: "", content: "", updatedAt: Date.now() };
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
    if (currentId === id) currentId = notes.length ? notes[0].id : null;
    persist();
    render();
    status.textContent = "nota excluída";
  }

  function onEdit() {
    const note = current();
    if (!note) return;
    note.title = titleInput.value;
    note.content = area.value;
    note.updatedAt = Date.now();
    dirty = true;
    status.textContent = "editando…";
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
    }
  });

  window.addEventListener("beforeunload", flushSave);

  load();
  currentId = notes.length ? notes[0].id : null;
  render();
  if (notes.length) status.textContent = "carregado";

  window.AdexNotes = {
    render,
    newNote,
    selectNote,
    deleteNote,
    getNotes: () => notes.map((n) => ({ ...n })),
  };
})();
