/* Explorador de Arquivos estilo Windows 10:
   navegação com histórico, locais, ordenação, busca, nova pasta, renomear e Lixeira. */

(() => {
  const $ = (id) => document.getElementById(id);

  const win = document.querySelector('.win[data-app="files"]');
  const winTitle = win.querySelector(".win-title");
  const explorer = $("explorer");
  const rowsEl = $("exp-rows");
  const sideEl = $("exp-side");
  const pathInput = $("exp-path");
  const searchInput = $("exp-search");
  const hiddenChk = $("exp-hidden");
  const statusEl = $("exp-status");
  const emptyEl = $("exp-empty");
  const listWrap = $("exp-list-wrap");
  const menuEl = $("exp-menu");
  const btnBack = $("exp-back");
  const btnFwd = $("exp-fwd");
  const btnUp = $("exp-up");
  const btnRefresh = $("exp-refresh");
  const btnNewFolder = $("exp-new-folder");
  const btnRename = $("exp-rename");
  const btnDelete = $("exp-delete");

  const IMAGE_EXT = new Set(["png", "jpg", "jpeg", "gif", "webp", "bmp", "svg", "ico", "avif"]);
  const AUDIO_EXT = new Set(["mp3", "wav", "ogg", "flac", "m4a", "opus", "aac"]);
  const VIDEO_EXT = new Set(["mp4", "mkv", "webm", "avi", "mov", "wmv"]);
  const ARCHIVE_EXT = new Set(["zip", "tar", "gz", "xz", "7z", "rar", "bz2", "deb", "rpm"]);
  const CODE_EXT = new Set([
    "js", "mjs", "cjs", "jsx", "ts", "tsx", "json", "html", "htm", "css", "scss", "py", "sh", "bash",
    "zsh", "c", "h", "cpp", "hpp", "java", "go", "rs", "rb", "php", "xml", "yml", "yaml", "toml",
  ]);

  const EXT_TYPES = {
    txt: "Documento de texto", md: "Documento Markdown", pdf: "Documento PDF",
    doc: "Documento Word", docx: "Documento Word", odt: "Documento de texto",
    xls: "Planilha", xlsx: "Planilha", ods: "Planilha", csv: "Planilha CSV",
    ppt: "Apresentação", pptx: "Apresentação", odp: "Apresentação",
    js: "Código JavaScript", mjs: "Código JavaScript", cjs: "Código JavaScript", jsx: "Código JavaScript",
    ts: "Código TypeScript", tsx: "Código TypeScript", json: "Arquivo JSON",
    html: "Documento HTML", htm: "Documento HTML", css: "Folha de estilo", scss: "Folha de estilo",
    py: "Script Python", sh: "Script Shell", bash: "Script Shell", zsh: "Script Shell",
    c: "Código C", cpp: "Código C++", h: "Cabeçalho C", hpp: "Cabeçalho C++", java: "Código Java",
    go: "Código Go", rs: "Código Rust", rb: "Código Ruby", php: "Código PHP",
    xml: "Documento XML", yml: "Arquivo YAML", yaml: "Arquivo YAML", toml: "Arquivo TOML",
    ini: "Configuração", conf: "Configuração", cfg: "Configuração", log: "Arquivo de log",
    png: "Imagem PNG", jpg: "Imagem JPEG", jpeg: "Imagem JPEG", gif: "Imagem GIF",
    webp: "Imagem WebP", svg: "Imagem SVG", bmp: "Imagem BMP", ico: "Ícone", avif: "Imagem AVIF",
    mp3: "Áudio MP3", wav: "Áudio WAV", ogg: "Áudio OGG", flac: "Áudio FLAC", m4a: "Áudio M4A",
    mp4: "Vídeo MP4", mkv: "Vídeo MKV", webm: "Vídeo WebM", avi: "Vídeo AVI", mov: "Vídeo MOV",
    zip: "Pasta compactada", tar: "Arquivo TAR", gz: "Arquivo GZ", xz: "Arquivo XZ",
    "7z": "Arquivo 7Z", rar: "Arquivo RAR", deb: "Pacote Debian", rpm: "Pacote RPM",
    exe: "Aplicativo", msi: "Instalador", iso: "Imagem de disco", appimage: "Aplicativo",
  };

  const PLACE_ICONS = {
    home: `<svg class="ic" viewBox="0 0 24 24"><path fill="#0078d4" d="M12 3l9 8h-2.6v9h-4.9v-5.6h-3V20H5.6v-9H3z"/></svg>`,
    desktop: `<svg class="ic"><use href="#icon-monitor"/></svg>`,
    documents: `<svg class="ic"><use href="#icon-editor"/></svg>`,
    downloads: `<svg class="ic" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" fill="#107c10"/><path d="M12 6.5v7.4m0 0l-3-3m3 3l3-3M7.6 17.4h8.8" fill="none" stroke="#fff" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
    pictures: `<svg class="ic"><use href="#icon-images"/></svg>`,
    music: `<svg class="ic" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" fill="#8764b8"/><path d="M10.4 16.6V8.2l6-1.5v8.4" fill="none" stroke="#fff" stroke-width="1.5" stroke-linejoin="round"/><circle cx="8.8" cy="16.6" r="1.9" fill="#fff"/><circle cx="14.8" cy="15.1" r="1.9" fill="#fff"/></svg>`,
    videos: `<svg class="ic" viewBox="0 0 24 24"><rect x="2.5" y="4.5" width="19" height="15" rx="2" fill="#c239b3"/><path d="M10 8.6l5.6 3.4L10 15.4z" fill="#fff"/></svg>`,
    root: `<svg class="ic" viewBox="0 0 24 24"><rect x="2.5" y="4" width="19" height="12" rx="1.5" fill="#4a6b8c"/><rect x="4" y="5.5" width="16" height="9" fill="#bfe3ff"/><rect x="9" y="17.4" width="6" height="1.8" fill="#4a6b8c"/><rect x="6.5" y="19.4" width="11" height="1.6" rx=".8" fill="#4a6b8c"/></svg>`,
  };

  let places = [];
  let currentDir = null;
  let entries = [];
  let history = [];
  let histIdx = -1;
  let selected = null;
  let sort = { key: "name", dir: 1 };
  let showHidden = false;
  let filterText = "";
  let loadToken = 0;
  let activeNav = 0;
  let initialized = false;

  // ------------------------------------------------------------------ //
  // Utilidades
  // ------------------------------------------------------------------ //

  function sepOf(p) {
    return p.includes("\\") && !p.includes("/") ? "\\" : "/";
  }

  function joinPath(dir, name) {
    const sep = sepOf(dir);
    return dir.endsWith(sep) ? dir + name : dir + sep + name;
  }

  function isRoot(p) {
    return p === "/" || /^[A-Za-z]:[\\/]?$/.test(p);
  }

  function parentOf(p) {
    if (!p || isRoot(p)) return p;
    const sep = sepOf(p);
    const parts = p.split(sep).filter(Boolean);
    parts.pop();
    if (sep === "\\") return parts.length ? parts.join(sep) : p;
    return "/" + parts.join("/");
  }

  function baseName(p) {
    if (!p) return "";
    if (isRoot(p)) return p;
    const parts = p.split(/[\\/]/).filter(Boolean);
    return parts[parts.length - 1] || p;
  }

  function extOf(name) {
    const idx = name.lastIndexOf(".");
    return idx > 0 ? name.slice(idx + 1).toLowerCase() : "";
  }

  function typeOf(entry) {
    if (entry.dir) return "Pasta de arquivos";
    const ext = extOf(entry.name);
    if (!ext) return "Arquivo";
    return EXT_TYPES[ext] || `Arquivo ${ext.toUpperCase()}`;
  }

  function fmtBytes(n) {
    if (!Number.isFinite(n)) return "";
    const units = ["B", "KB", "MB", "GB", "TB"];
    let i = 0;
    let v = n;
    while (v >= 1024 && i < units.length - 1) {
      v /= 1024;
      i++;
    }
    return `${v.toFixed(v >= 100 || i === 0 ? 0 : 1)} ${units[i]}`;
  }

  function fmtDate(ms) {
    if (!ms) return "";
    const d = new Date(ms);
    const pad = (x) => String(x).padStart(2, "0");
    return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }

  function fileIcon(entry) {
    if (entry.dir) {
      return `<svg viewBox="0 0 24 24"><path fill="#e6a100" d="M2 6.2A1.7 1.7 0 0 1 3.7 4.5h5.1l2.1 2.4h9.4A1.7 1.7 0 0 1 22 8.6v9.7a1.7 1.7 0 0 1-1.7 1.7H3.7A1.7 1.7 0 0 1 2 18.3z"/><path fill="#ffc83d" d="M2 9.3h20v8.6a1.7 1.7 0 0 1-1.7 1.7H3.7A1.7 1.7 0 0 1 2 17.9z"/><path fill="#ffe08a" d="M2 9.3h20v1.5H2z"/></svg>`;
    }
    const ext = extOf(entry.name);
    if (IMAGE_EXT.has(ext)) {
      return `<svg viewBox="0 0 24 24"><rect x="2.5" y="4" width="19" height="16" rx="1.8" fill="#5b4b8a"/><rect x="4.1" y="5.6" width="15.8" height="12.8" fill="#bfe3ff"/><circle cx="8.4" cy="9.4" r="1.6" fill="#ffb900"/><path d="M4.1 18.4l5-6 3 3 2.6-2.8 5.2 5.8z" fill="#3f8f4f"/></svg>`;
    }
    if (AUDIO_EXT.has(ext)) {
      return `<svg viewBox="0 0 24 24"><path d="M9 17.5V6.5l9-2.2v11" fill="none" stroke="#8764b8" stroke-width="1.8" stroke-linejoin="round"/><circle cx="7" cy="17.5" r="2.6" fill="#8764b8"/><circle cx="16" cy="15.3" r="2.6" fill="#8764b8"/></svg>`;
    }
    if (VIDEO_EXT.has(ext)) {
      return `<svg viewBox="0 0 24 24"><rect x="2.5" y="4.5" width="19" height="15" rx="2" fill="#c239b3"/><path d="M10 8.6l5.6 3.4L10 15.4z" fill="#fff"/></svg>`;
    }
    if (ARCHIVE_EXT.has(ext)) {
      return `<svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="15" rx="1.5" fill="#b07a3c"/><rect x="3" y="5" width="18" height="4" fill="#8f5f29"/><rect x="10.6" y="9.5" width="2.8" height="6" fill="#f3e2c4"/></svg>`;
    }
    if (ext === "pdf") {
      return `<svg viewBox="0 0 24 24"><path d="M6 2.5h8l4.5 4.5v14.5H6z" fill="#e81123"/><path d="M14 2.5V7h4.5" fill="#f5a3a9"/><rect x="8" y="13" width="8" height="1.6" fill="#fff"/><rect x="8" y="16" width="5" height="1.6" fill="#fff"/></svg>`;
    }
    if (CODE_EXT.has(ext)) {
      return `<svg viewBox="0 0 24 24"><path d="M6 2.5h8l4.5 4.5v14.5H6z" fill="#ffffff" stroke="#9aa5b1" stroke-width=".9"/><path d="M14 2.5V7h4.5" fill="#d9e2ec" stroke="#9aa5b1" stroke-width=".9"/><path d="M9.6 12l-2 2.4 2 2.4M14.4 12l2 2.4-2 2.4" fill="none" stroke="#0078d4" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
    }
    return `<svg viewBox="0 0 24 24"><path d="M6 2.5h8l4.5 4.5v14.5H6z" fill="#ffffff" stroke="#9aa5b1" stroke-width="1"/><path d="M14 2.5V7h4.5" fill="#d9e2ec" stroke="#9aa5b1" stroke-width="1"/><path d="M8.8 11.5h6.4M8.8 14.3h6.4M8.8 17.1h4.2" fill="none" stroke="#9aa5b1" stroke-width="1.2" stroke-linecap="round"/></svg>`;
  }

  function setStatus(msg) {
    statusEl.textContent = msg || "";
  }

  // ------------------------------------------------------------------ //
  // Sidebar (locais)
  // ------------------------------------------------------------------ //

  function renderSidebar() {
    sideEl.innerHTML = "";
    const quick = places.filter((p) => p.id !== "root" && p.exists !== false);
    const root = places.find((p) => p.id === "root");

    if (quick.length) {
      const title = document.createElement("div");
      title.className = "exp-side-title";
      title.textContent = "Acesso rápido";
      sideEl.appendChild(title);
      for (const place of quick) sideEl.appendChild(makePlaceItem(place));
    }
    if (root) {
      if (quick.length) {
        const sep = document.createElement("div");
        sep.className = "exp-side-sep";
        sideEl.appendChild(sep);
      }
      const title = document.createElement("div");
      title.className = "exp-side-title";
      title.textContent = "Este Computador";
      sideEl.appendChild(title);
      sideEl.appendChild(makePlaceItem(root));
    }
  }

  function makePlaceItem(place) {
    const btn = document.createElement("button");
    btn.className = "exp-side-item";
    btn.dataset.place = place.id;
    btn.title = place.path;
    btn.innerHTML = `${PLACE_ICONS[place.id] || PLACE_ICONS.home}<span></span>`;
    btn.querySelector("span").textContent = place.label;
    if (currentDir === place.path) btn.classList.add("active");
    btn.addEventListener("click", () => navigate(place.path));
    return btn;
  }

  function updateSidebarActive() {
    for (const btn of sideEl.querySelectorAll(".exp-side-item")) {
      const place = places.find((p) => p.id === btn.dataset.place);
      btn.classList.toggle("active", Boolean(place && place.path === currentDir));
    }
  }

  // ------------------------------------------------------------------ //
  // Listagem
  // ------------------------------------------------------------------ //

  function updateNavButtons() {
    btnBack.disabled = histIdx <= 0;
    btnFwd.disabled = histIdx >= history.length - 1;
    btnUp.disabled = !currentDir || isRoot(currentDir);
    btnRename.disabled = !selected;
    btnDelete.disabled = !selected;
  }

  function updateSortHeaders() {
    for (const th of document.querySelectorAll(".exp-table thead th[data-sort]")) {
      th.classList.toggle("sort-asc", th.dataset.sort === sort.key && sort.dir === 1);
      th.classList.toggle("sort-desc", th.dataset.sort === sort.key && sort.dir === -1);
    }
  }

  function visibleEntries() {
    let list = entries.slice();
    if (!showHidden) list = list.filter((e) => !e.name.startsWith("."));
    const q = filterText.trim().toLowerCase();
    if (q) list = list.filter((e) => e.name.toLowerCase().includes(q));
    const nameCmp = (a, b) => a.name.localeCompare(b.name, "pt-BR", { numeric: true, sensitivity: "base" });
    const dirCmp = (a, b) => (a.dir === b.dir ? 0 : a.dir ? -1 : 1);
    list.sort((a, b) => {
      let c = 0;
      if (sort.key === "name") c = dirCmp(a, b) || nameCmp(a, b);
      else if (sort.key === "size") c = (a.size || 0) - (b.size || 0) || dirCmp(a, b) || nameCmp(a, b);
      else if (sort.key === "mtime") c = (a.mtime || 0) - (b.mtime || 0) || dirCmp(a, b) || nameCmp(a, b);
      else c = typeOf(a).localeCompare(typeOf(b), "pt-BR") || dirCmp(a, b) || nameCmp(a, b);
      return c * sort.dir;
    });
    return list;
  }

  function updateStatusCount() {
    const list = visibleEntries();
    const total = entries.length;
    let msg = `${list.length} ${list.length === 1 ? "item" : "itens"}`;
    if (filterText.trim()) {
      msg += ` de ${total}`;
    } else if (!showHidden) {
      const hiddenCount = entries.filter((e) => e.name.startsWith(".")).length;
      if (hiddenCount) msg += ` (${hiddenCount} ocultos)`;
    }
    const entry = selected ? entries.find((e) => e.name === selected) : null;
    if (entry) {
      msg += entry.dir ? ` | selecionado: ${entry.name}` : ` | selecionado: ${entry.name} (${fmtBytes(entry.size)})`;
    }
    setStatus(msg);
  }

  function renderRows() {
    rowsEl.innerHTML = "";
    const list = visibleEntries();

    if (!list.length) {
      emptyEl.hidden = false;
      emptyEl.className = "exp-empty";
      if (filterText.trim()) emptyEl.textContent = `Nenhum item corresponde a "${filterText.trim()}".`;
      else if (!showHidden && entries.length) emptyEl.textContent = "Nenhum item visível (há itens ocultos).";
      else emptyEl.textContent = "Esta pasta está vazia.";
    } else {
      emptyEl.hidden = true;
    }

    const frag = document.createDocumentFragment();
    for (const entry of list) {
      const tr = document.createElement("tr");
      tr.className = "exp-row" + (selected === entry.name ? " selected" : "");
      tr.dataset.name = entry.name;
      tr.dataset.dir = entry.dir ? "1" : "0";

      const tdName = document.createElement("td");
      tdName.className = "col-name";
      const cell = document.createElement("div");
      cell.className = "cell-name";
      cell.innerHTML = fileIcon(entry);
      const span = document.createElement("span");
      span.textContent = entry.name;
      span.title = entry.name;
      cell.appendChild(span);
      tdName.appendChild(cell);

      const tdDate = document.createElement("td");
      tdDate.className = "col-date";
      tdDate.textContent = fmtDate(entry.mtime);

      const tdType = document.createElement("td");
      tdType.className = "col-type";
      tdType.textContent = typeOf(entry);

      const tdSize = document.createElement("td");
      tdSize.className = "col-size";
      tdSize.textContent = entry.dir ? "" : fmtBytes(entry.size);

      tr.append(tdName, tdDate, tdType, tdSize);
      tr.addEventListener("click", () => select(entry.name));
      tr.addEventListener("dblclick", () => openEntry(entry));
      tr.addEventListener("contextmenu", (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        select(entry.name);
        showMenu(ev.clientX, ev.clientY, [
          { label: "Abrir", run: () => openEntry(entry) },
          { label: "Renomear", run: () => startRename(entry.name) },
          { sep: true },
          { label: "Excluir", danger: true, run: trashSelected },
        ]);
      });
      frag.appendChild(tr);
    }
    rowsEl.appendChild(frag);
    updateNavButtons();
    updateStatusCount();
  }

  function select(name) {
    selected = name;
    for (const row of rowsEl.querySelectorAll(".exp-row")) {
      row.classList.toggle("selected", row.dataset.name === name);
    }
    updateNavButtons();
    updateStatusCount();
  }

  function setFolderTitle() {
    if (!winTitle) return;
    if (!currentDir) {
      winTitle.textContent = "Explorador de Arquivos";
      return;
    }
    winTitle.textContent = isRoot(currentDir) ? "Este Computador" : `${baseName(currentDir)} — Explorador de Arquivos`;
  }

  // ------------------------------------------------------------------ //
  // Navegação
  // ------------------------------------------------------------------ //

  function showError(dir, message) {
    rowsEl.innerHTML = "";
    emptyEl.hidden = false;
    emptyEl.className = "exp-empty error";
    emptyEl.textContent = `Não foi possível abrir "${dir}": ${message}`;
    pathInput.value = dir;
    updateNavButtons();
    setStatus("Erro");
  }

  async function navigate(dir, opts = {}) {
    if (!dir) return;
    const push = opts.push !== false;
    const token = ++loadToken;
    hideMenu();
    setStatus("Carregando…");
    let res = null;
    activeNav += 1;
    try {
      res = await window.anymousdex.files.list(dir);
    } catch (err) {
      res = { error: String(err.message || err) };
    } finally {
      activeNav -= 1;
    }
    if (token !== loadToken) return;

    if (!res || res.error) {
      showError(dir, res && res.error ? res.error : "pasta indisponível");
      return;
    }

    currentDir = res.cwd;
    entries = res.entries || [];
    selected = null;
    filterText = "";
    searchInput.value = "";
    searchInput.placeholder = `Pesquisar em ${isRoot(currentDir) ? "Este Computador" : baseName(currentDir)}`;

    if (push) {
      history = history.slice(0, histIdx + 1);
      history.push(currentDir);
      histIdx = history.length - 1;
    } else if (histIdx === -1) {
      history = [currentDir];
      histIdx = 0;
    } else {
      history[histIdx] = currentDir;
    }

    pathInput.value = currentDir;
    setFolderTitle();
    updateSidebarActive();
    renderRows();
    listWrap.scrollTop = 0;
  }

  async function reload(selectName) {
    if (!currentDir || activeNav > 0) return;
    const dir = currentDir;
    const token = ++loadToken;
    let res = null;
    try {
      res = await window.anymousdex.files.list(dir);
    } catch (err) {
      res = { error: String(err.message || err) };
    }
    if (token !== loadToken || dir !== currentDir) return;
    if (!res || res.error) {
      setStatus(`Erro: ${res && res.error ? res.error : "falha ao listar"}`);
      return;
    }
    entries = res.entries || [];
    if (selectName !== undefined) selected = selectName;
    if (selected && !entries.some((e) => e.name === selected)) selected = null;
    renderRows();
    if (selected) {
      const row = rowsEl.querySelector(`.exp-row[data-name="${CSS.escape(selected)}"]`);
      if (row) row.scrollIntoView({ block: "nearest" });
    }
  }

  function goBack() {
    if (histIdx <= 0) return;
    histIdx -= 1;
    navigate(history[histIdx], { push: false });
  }

  function goForward() {
    if (histIdx >= history.length - 1) return;
    histIdx += 1;
    navigate(history[histIdx], { push: false });
  }

  function goUp() {
    if (!currentDir || isRoot(currentDir)) return;
    navigate(parentOf(currentDir));
  }

  // ------------------------------------------------------------------ //
  // Ações: abrir, nova pasta, renomear, excluir
  // ------------------------------------------------------------------ //

  async function openEntry(entry) {
    const full = joinPath(currentDir, entry.name);
    if (entry.dir) {
      await navigate(full);
      return;
    }
    const ext = extOf(entry.name);
    if (IMAGE_EXT.has(ext) && window.AdexImages) {
      window.AdexImages.openPath(full);
    } else if (window.AdexEditor) {
      window.AdexEditor.openPath(full);
    }
  }

  function openSelected() {
    const entry = selected ? entries.find((e) => e.name === selected) : null;
    if (entry) openEntry(entry);
  }

  async function createFolder() {
    if (!currentDir) return;
    const res = await window.anymousdex.files.mkdir(currentDir, "Nova pasta");
    if (!res || res.error) {
      setStatus(`Erro: ${res && res.error ? res.error : "não foi possível criar a pasta"}`);
      return;
    }
    await reload(res.name);
    setStatus(`Pasta "${res.name}" criada`);
    startRename(res.name);
  }

  async function trashSelected() {
    if (!selected || !currentDir) return;
    const name = selected;
    const res = await window.anymousdex.files.trash(joinPath(currentDir, name));
    if (!res || res.error) {
      setStatus(`Erro: ${res && res.error ? res.error : "não foi possível excluir"}`);
      return;
    }
    selected = null;
    await reload();
    setStatus(`"${name}" movido para a Lixeira`);
  }

  function startRename(name) {
    const row = rowsEl.querySelector(`.exp-row[data-name="${CSS.escape(name)}"]`);
    if (!row) return;
    const nameSpan = row.querySelector(".cell-name span");
    if (!nameSpan) return;
    hideMenu();
    const old = name;
    const input = document.createElement("input");
    input.className = "rename-input";
    input.value = old;
    nameSpan.replaceWith(input);
    input.focus();
    const dot = old.lastIndexOf(".");
    if (row.dataset.dir !== "1" && dot > 0) input.setSelectionRange(0, dot);
    else input.select();

    let done = false;
    const finish = async (commit) => {
      if (done) return;
      done = true;
      const value = input.value.trim();
      if (!commit || !value || value === old) {
        await reload();
        return;
      }
      const res = await window.anymousdex.files.rename(joinPath(currentDir, old), value);
      if (!res || res.error) {
        setStatus(`Erro: ${res && res.error ? res.error : "não foi possível renomear"}`);
        await reload();
        return;
      }
      await reload(res.name);
      setStatus(`Renomeado para "${res.name}"`);
    };

    input.addEventListener("keydown", (ev) => {
      ev.stopPropagation();
      if (ev.key === "Enter") {
        ev.preventDefault();
        finish(true);
      } else if (ev.key === "Escape") {
        ev.preventDefault();
        finish(false);
      }
    });
    input.addEventListener("blur", () => finish(true));
    input.addEventListener("click", (ev) => ev.stopPropagation());
    input.addEventListener("dblclick", (ev) => ev.stopPropagation());
    input.addEventListener("contextmenu", (ev) => ev.stopPropagation());
  }

  // ------------------------------------------------------------------ //
  // Menu de contexto
  // ------------------------------------------------------------------ //

  function hideMenu() {
    menuEl.classList.add("hidden");
    menuEl.innerHTML = "";
  }

  function showMenu(x, y, items) {
    menuEl.innerHTML = "";
    for (const item of items) {
      if (item.sep) {
        const sep = document.createElement("div");
        sep.className = "sep";
        menuEl.appendChild(sep);
        continue;
      }
      const btn = document.createElement("button");
      btn.textContent = item.label;
      if (item.danger) btn.className = "danger";
      btn.addEventListener("click", () => {
        hideMenu();
        item.run();
      });
      menuEl.appendChild(btn);
    }
    menuEl.classList.remove("hidden");
    const r = listWrap.getBoundingClientRect();
    const mw = menuEl.offsetWidth;
    const mh = menuEl.offsetHeight;
    const xIn = x - r.left + listWrap.scrollLeft;
    const yIn = y - r.top + listWrap.scrollTop;
    menuEl.style.left = Math.max(listWrap.scrollLeft, Math.min(xIn, listWrap.scrollLeft + listWrap.clientWidth - mw - 4)) + "px";
    menuEl.style.top = Math.max(listWrap.scrollTop, Math.min(yIn, listWrap.scrollTop + listWrap.clientHeight - mh - 4)) + "px";
  }

  // ------------------------------------------------------------------ //
  // Eventos
  // ------------------------------------------------------------------ //

  btnBack.addEventListener("click", goBack);
  btnFwd.addEventListener("click", goForward);
  btnUp.addEventListener("click", goUp);
  btnRefresh.addEventListener("click", () => reload());
  btnNewFolder.addEventListener("click", createFolder);
  btnRename.addEventListener("click", () => selected && startRename(selected));
  btnDelete.addEventListener("click", trashSelected);

  pathInput.addEventListener("keydown", (ev) => {
    ev.stopPropagation();
    if (ev.key === "Enter") {
      let value = pathInput.value.trim();
      if (!value) return;
      if (value === "~") {
        const home = places.find((p) => p.id === "home");
        value = home ? home.path : "/";
      }
      pathInput.blur();
      navigate(value);
    } else if (ev.key === "Escape") {
      pathInput.value = currentDir || "";
      pathInput.blur();
    }
  });

  $("exp-go").addEventListener("click", () => {
    const value = pathInput.value.trim();
    if (value) navigate(value);
  });

  searchInput.addEventListener("input", () => {
    filterText = searchInput.value;
    renderRows();
  });
  searchInput.addEventListener("keydown", (ev) => {
    ev.stopPropagation();
    if (ev.key === "Escape") {
      searchInput.value = "";
      filterText = "";
      renderRows();
      searchInput.blur();
    } else if (ev.key === "Enter") {
      const list = visibleEntries();
      if (list.length) select(list[0].name);
    }
  });

  hiddenChk.addEventListener("change", () => {
    showHidden = hiddenChk.checked;
    const list = visibleEntries();
    if (selected && !list.some((e) => e.name === selected)) selected = null;
    renderRows();
  });

  for (const th of document.querySelectorAll(".exp-table thead th[data-sort]")) {
    th.addEventListener("click", () => {
      const key = th.dataset.sort;
      if (sort.key === key) sort.dir *= -1;
      else {
        sort.key = key;
        sort.dir = 1;
      }
      updateSortHeaders();
      renderRows();
    });
  }

  listWrap.addEventListener("contextmenu", (ev) => {
    if (ev.target.closest(".exp-row")) return;
    ev.preventDefault();
    showMenu(ev.clientX, ev.clientY, [
      { label: "Nova pasta", run: createFolder },
      { label: "Atualizar", run: () => reload() },
      { sep: true },
      {
        label: showHidden ? "Ocultar itens ocultos" : "Mostrar itens ocultos",
        run: () => {
          hiddenChk.checked = !hiddenChk.checked;
          hiddenChk.dispatchEvent(new Event("change"));
        },
      },
    ]);
  });

  document.addEventListener("pointerdown", (ev) => {
    if (!menuEl.classList.contains("hidden") && !menuEl.contains(ev.target)) hideMenu();
    if (win && !win.hidden && !ev.target.closest(".exp-row") && !ev.target.closest("#exp-menu") && !ev.target.closest(".exp-toolbar") && ev.target.closest(".exp-list-wrap")) {
      if (selected) {
        selected = null;
        for (const row of rowsEl.querySelectorAll(".exp-row.selected")) row.classList.remove("selected");
        updateNavButtons();
        updateStatusCount();
      }
    }
  });

  listWrap.addEventListener("scroll", hideMenu, { passive: true });

  document.addEventListener("keydown", (ev) => {
    if (!win || win.hidden || win.classList.contains("minimized") || !win.classList.contains("focused")) return;
    if (ev.target.closest("input, textarea, select")) return;
    if (ev.ctrlKey || ev.metaKey) return;

    if (ev.key === "F5") {
      ev.preventDefault();
      reload();
    } else if (ev.key === "F2") {
      ev.preventDefault();
      if (selected) startRename(selected);
    } else if (ev.key === "Delete") {
      ev.preventDefault();
      trashSelected();
    } else if (ev.key === "Enter") {
      ev.preventDefault();
      openSelected();
    } else if (ev.key === "Backspace") {
      ev.preventDefault();
      goUp();
    } else if (ev.altKey && ev.key === "ArrowLeft") {
      ev.preventDefault();
      goBack();
    } else if (ev.altKey && ev.key === "ArrowRight") {
      ev.preventDefault();
      goForward();
    } else if (ev.altKey && ev.key === "ArrowUp") {
      ev.preventDefault();
      goUp();
    } else if (ev.key === "Escape") {
      hideMenu();
    }
  });

  // ------------------------------------------------------------------ //
  // Inicialização
  // ------------------------------------------------------------------ //

  async function init() {
    if (initialized) return;
    initialized = true;
    updateSortHeaders();
    try {
      places = (await window.anymousdex.files.places()) || [];
    } catch (err) {
      places = [];
    }
    renderSidebar();
    const home = places.find((p) => p.id === "home");
    await navigate(home ? home.path : "/", { push: false });
  }

  init();

  window.AdexFiles = {
    navigate,
    refresh: () => reload(),
    onShow: () => {
      if (initialized && !rowsEl.querySelector(".rename-input")) reload();
    },
    openSelected,
    newFolder: createFolder,
    trashSelected,
    startRename,
    select,
    get currentDir() {
      return currentDir;
    },
    get entries() {
      return entries;
    },
    get places() {
      return places;
    },
    get selected() {
      return selected;
    },
  };
})();
