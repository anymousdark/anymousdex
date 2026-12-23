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
  const btnNewFile = $("exp-new-file");
  const btnRename = $("exp-rename");
  const btnDelete = $("exp-delete");
  const btnRestore = $("exp-restore");
  const btnEmptyTrash = $("exp-empty-trash");
  const tabListEl = $("exp-tab-list");
  const tabAddBtn = $("exp-tab-add");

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

  const PLACE_ICON_KEYS = {
    home: "home",
    desktop: "desktop",
    documents: "documents",
    downloads: "downloads",
    pictures: "pictures",
    music: "music",
    videos: "videos",
    trash: "trash",
    root: "computer",
  };

  function icon(key, size) {
    if (window.AdexIcons) return window.AdexIcons.img(key, size || 16);
    return "";
  }

  const PLACE_ICONS = {};
  for (const [id, key] of Object.entries(PLACE_ICON_KEYS)) PLACE_ICONS[id] = icon(key, 16);

  let places = [];
  // Abas: cada aba guarda o seu próprio estado; as variáveis abaixo são a visão da aba ativa.
  let tabs = [];
  let tabSeq = 0;
  let activeTab = null;
  let currentDir = null;
  let entries = [];
  let history = [];
  let histIdx = -1;
  let selected = null;
  let selection = new Set();
  let anchor = null;
  let clipboard = null; // { mode: "copy" | "cut", dir, names }
  let rubber = null;
  let sort = { key: "name", dir: 1 };
  let showHidden = false;
  let filterText = "";
  let loadToken = 0;
  let activeNav = 0;
  let initialized = false;
  let markReady;
  const ready = new Promise((resolve) => {
    markReady = resolve;
  });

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
    if (entry.dir) return icon("folder", 16);
    const ext = extOf(entry.name);
    if (IMAGE_EXT.has(ext)) return icon("mime-image", 16);
    if (AUDIO_EXT.has(ext)) return icon("mime-audio", 16);
    if (VIDEO_EXT.has(ext)) return icon("mime-video", 16);
    if (ARCHIVE_EXT.has(ext)) return icon("mime-archive", 16);
    if (ext === "pdf") return icon("mime-pdf", 16);
    if (ext === "html" || ext === "htm") return icon("mime-html", 16);
    if (CODE_EXT.has(ext)) return icon("mime-code", 16);
    if (ext === "doc" || ext === "docx" || ext === "odt" || ext === "rtf") return icon("mime-doc", 16);
    if (ext === "xls" || ext === "xlsx" || ext === "ods" || ext === "csv") return icon("mime-sheet", 16);
    if (ext === "sh" || ext === "run" || ext === "bin" || ext === "exe" || ext === "AppImage") return icon("mime-exec", 16);
    if (ext === "txt" || ext === "md" || ext === "log") return icon("mime-text", 16);
    return icon("mime-generic", 16);
  }

  function setStatus(msg) {
    statusEl.textContent = msg || "";
  }

  // ------------------------------------------------------------------ //
  // Abas
  // ------------------------------------------------------------------ //

  function homePath() {
    const home = places.find((p) => p.id === "home");
    return home ? home.path : "/";
  }

  function freshTabState() {
    return {
      dir: null,
      entries: [],
      history: [],
      histIdx: -1,
      selected: null,
      selection: new Set(),
      anchor: null,
      sort: { key: "name", dir: 1 },
      showHidden: false,
      filterText: "",
      scrollTop: 0,
    };
  }

  function createTab() {
    const tab = { id: ++tabSeq, ...freshTabState() };
    tabs.push(tab);
    return tab;
  }

  function snapshotActive() {
    if (!activeTab) return;
    activeTab.dir = currentDir;
    activeTab.entries = entries;
    activeTab.history = history.slice();
    activeTab.histIdx = histIdx;
    activeTab.selected = selected;
    activeTab.selection = new Set(selection);
    activeTab.anchor = anchor;
    activeTab.sort = { ...sort };
    activeTab.showHidden = showHidden;
    activeTab.filterText = filterText;
    activeTab.scrollTop = listWrap.scrollTop;
  }

  function applyTabState(tab) {
    currentDir = tab.dir;
    entries = tab.entries || [];
    history = tab.history.slice();
    histIdx = tab.histIdx;
    selected = tab.selected;
    selection = new Set(tab.selection);
    anchor = tab.anchor;
    sort = { ...tab.sort };
    showHidden = tab.showHidden;
    filterText = tab.filterText;
    searchInput.value = filterText;
    hiddenChk.checked = showHidden;
    pathInput.value = currentDir || "";
    searchInput.placeholder = currentDir ? `Pesquisar em ${dirLabel()}` : "Pesquisar";
    setFolderTitle();
    updateSortHeaders();
    updateSidebarActive();
    renderRows();
    listWrap.scrollTop = tab.scrollTop || 0;
  }

  function tabLabel(tab) {
    if (!tab.dir) return "Início";
    const place = places.find((p) => p.path === tab.dir);
    if (place) return place.label;
    return baseName(tab.dir) || tab.dir;
  }

  function renderTabBar() {
    if (!tabListEl) return;
    tabListEl.innerHTML = "";
    for (const tab of tabs) {
      const el = document.createElement("button");
      el.className = "exp-tab" + (tab === activeTab ? " active" : "");
      el.dataset.tabId = String(tab.id);
      el.title = tab.dir || "Início";
      el.setAttribute("role", "tab");
      el.setAttribute("aria-selected", tab === activeTab ? "true" : "false");

      const title = document.createElement("span");
      title.className = "exp-tab-title";
      title.textContent = tabLabel(tab);

      const close = document.createElement("span");
      close.className = "exp-tab-close";
      close.title = "Fechar aba (Ctrl+W)";
      close.innerHTML = '<svg class="ic"><use href="#icon-ui-close"/></svg>';

      el.append(title, close);
      el.addEventListener("click", (ev) => {
        if (ev.target.closest(".exp-tab-close")) return;
        setActiveTab(tab);
      });
      close.addEventListener("click", (ev) => {
        ev.stopPropagation();
        closeTab(tab);
      });
      // clique do meio (com ou sem Alt) fecha a aba
      el.addEventListener("auxclick", (ev) => {
        if (ev.button === 1) {
          ev.preventDefault();
          closeTab(tab);
        }
      });
      tabListEl.appendChild(el);
    }
  }

  function commitPendingRename() {
    const input = rowsEl.querySelector(".rename-input");
    if (input) input.blur();
  }

  function setActiveTab(tab) {
    if (!tab || tab === activeTab) return;
    commitPendingRename();
    hideMenu();
    snapshotActive();
    loadToken += 1; // descarta carregamentos pendentes da aba anterior
    activeTab = tab;
    applyTabState(tab);
    renderTabBar();
  }

  async function newTab(dir) {
    commitPendingRename();
    if (activeTab) snapshotActive();
    const tab = createTab();
    activeTab = tab;
    applyTabState(tab);
    renderTabBar();
    await navigate(dir || homePath(), { push: false });
    return tab;
  }

  function closeTab(tab) {
    const idx = tabs.indexOf(tab);
    if (idx === -1) return;
    commitPendingRename();
    if (tabs.length === 1) {
      // mantém uma aba vazia (Início)
      Object.assign(tab, freshTabState());
      if (tab !== activeTab) {
        loadToken += 1;
        activeTab = tab;
      }
      applyTabState(tab);
      renderTabBar();
      navigate(homePath(), { push: false });
      return;
    }
    const wasActive = tab === activeTab;
    tabs.splice(idx, 1);
    if (wasActive) {
      loadToken += 1;
      activeTab = tabs[Math.min(idx, tabs.length - 1)];
      applyTabState(activeTab);
    }
    renderTabBar();
  }

  function selectTabByIndex(n) {
    if (n < 1 || n > tabs.length) return;
    setActiveTab(tabs[n - 1]);
  }

  function cycleTab(delta) {
    if (!activeTab || tabs.length < 2) return;
    const idx = tabs.indexOf(activeTab);
    setActiveTab(tabs[(idx + delta + tabs.length) % tabs.length]);
  }

  function syncActiveTabDir() {
    if (!activeTab) return;
    activeTab.dir = currentDir;
    renderTabBar();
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

  function inTrash() {
    if (!currentDir) return false;
    return places.some((p) => p.id === "trash" && currentDir.startsWith(p.path));
  }

  function updateNavButtons() {
    const trash = inTrash();
    btnBack.disabled = histIdx <= 0;
    btnFwd.disabled = histIdx >= history.length - 1;
    btnUp.disabled = !currentDir || isRoot(currentDir);
    btnRename.disabled = selection.size !== 1;
    btnDelete.disabled = selection.size === 0 || trash;
    if (btnRestore) {
      btnRestore.style.display = trash ? "" : "none";
      btnRestore.disabled = selection.size === 0;
    }
    if (btnEmptyTrash) {
      btnEmptyTrash.style.display = trash ? "" : "none";
      btnEmptyTrash.disabled = !trash;
    }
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
    const chosen = [...selection]
      .map((name) => entries.find((e) => e.name === name))
      .filter(Boolean);
    if (chosen.length > 1) {
      const total = chosen.reduce((sum, e) => sum + (e.size || 0), 0);
      msg += ` | ${chosen.length} selecionados (${fmtBytes(total)})`;
    } else if (chosen.length === 1) {
      const entry = chosen[0];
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
      if (!currentDir) emptyEl.textContent = "Início";
      else if (filterText.trim()) emptyEl.textContent = `Nenhum item corresponde a "${filterText.trim()}".`;
      else if (!showHidden && entries.length) emptyEl.textContent = "Nenhum item visível (há itens ocultos).";
      else emptyEl.textContent = "Esta pasta está vazia.";
    } else {
      emptyEl.hidden = true;
    }

    const frag = document.createDocumentFragment();
    for (const entry of list) {
      const tr = document.createElement("tr");
      const isCut = clipboard && clipboard.mode === "cut" && clipboard.dir === currentDir && clipboard.names.includes(entry.name);
      tr.className = "exp-row" + (selection.has(entry.name) ? " selected" : "") + (isCut ? " cut" : "");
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
      tr.addEventListener("click", (ev) => select(entry.name, { toggle: ev.ctrlKey || ev.metaKey, range: ev.shiftKey }));
      tr.addEventListener("dblclick", () => openEntry(entry));
      tr.addEventListener("contextmenu", (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        if (!selection.has(entry.name)) select(entry.name);
        showMenu(ev.clientX, ev.clientY, [
          { label: "Abrir", run: () => openEntry(entry) },
          { label: "Copiar", run: () => copySelection(false) },
          { label: "Recortar", run: () => copySelection(true) },
          ...(clipboard ? [{ label: "Colar", run: pasteClipboard }] : []),
          { label: "Compactar em ZIP", run: () => zipSelection(false) },
          { label: "Compactar com senha…", run: () => zipSelection(true) },
          ...(entry.name.toLowerCase().endsWith(".zip")
            ? [
                { label: "Extrair aqui", run: () => extractZip(false) },
                { label: "Extrair com senha…", run: () => extractZip(true) },
              ]
            : []),
          { sep: true },
          ...(entry.dir
            ? [{ label: "Abrir terminal nesta pasta", run: () => {
                if (window.AdexDesktop) window.AdexDesktop.openApp("terminal");
                if (window.AdexTerm) window.AdexTerm.newTab(joinPath(currentDir, entry.name));
              } }]
            : []),
          { label: "Renomear", run: () => startRename(selected) },
          ...(inTrash()
            ? [{ label: "Restaurar", run: restoreSelected }]
            : [{ label: "Excluir", danger: true, run: trashSelected }]),
        ]);
      });
      frag.appendChild(tr);
    }
    rowsEl.appendChild(frag);
    updateNavButtons();
    updateStatusCount();
  }

  function paintSelection() {
    for (const row of rowsEl.querySelectorAll(".exp-row")) {
      row.classList.toggle("selected", selection.has(row.dataset.name));
    }
    updateNavButtons();
    updateStatusCount();
  }

  function setSelection(names, anchorName) {
    selection = new Set(names);
    selected = anchorName !== undefined ? anchorName : names.length ? names[names.length - 1] : null;
    anchor = selected;
    paintSelection();
  }

  function select(name, opts = {}) {
    if (opts.range && anchor && anchor !== name) {
      const list = visibleEntries().map((e) => e.name);
      const a = list.indexOf(anchor);
      const b = list.indexOf(name);
      if (a !== -1 && b !== -1) {
        const [lo, hi] = a < b ? [a, b] : [b, a];
        setSelection(list.slice(lo, hi + 1), name);
        return;
      }
    }
    if (opts.toggle) {
      if (selection.has(name)) selection.delete(name);
      else selection.add(name);
      selected = selection.has(name) ? name : selection.size ? [...selection][selection.size - 1] : null;
      anchor = name;
      paintSelection();
      return;
    }
    setSelection([name], name);
  }

  function dirLabel() {
    if (!currentDir) return "";
    if (isRoot(currentDir)) return "Este Computador";
    const trash = places.find((p) => p.id === "trash");
    if (trash && currentDir === trash.path) return "Lixeira";
    return baseName(currentDir);
  }

  function setFolderTitle() {
    if (!winTitle) return;
    if (!currentDir) {
      winTitle.textContent = "Explorador de Arquivos";
      return;
    }
    winTitle.textContent = `${dirLabel()} — Explorador de Arquivos`;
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
    selection.clear();
    anchor = null;
    filterText = "";
    searchInput.value = "";
    searchInput.placeholder = `Pesquisar em ${dirLabel()}`;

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
    syncActiveTabDir();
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
    if (selectName !== undefined) {
      selection = new Set([selectName]);
      selected = selectName;
      anchor = selectName;
    }
    selection = new Set([...selection].filter((n) => entries.some((e) => e.name === n)));
    if (selected && !selection.has(selected)) selected = selection.size ? [...selection][selection.size - 1] : null;
    if (!selected) anchor = null;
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
    const dir = currentDir;
    if (!dir) return;
    const full = joinPath(dir, entry.name);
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
    const dir = currentDir;
    if (!dir) return;
    const res = await window.anymousdex.files.mkdir(dir, "Nova pasta");
    if (currentDir !== dir) return;
    if (!res || res.error) {
      setStatus(`Erro: ${res && res.error ? res.error : "não foi possível criar a pasta"}`);
      return;
    }
    await reload(res.name);
    setStatus(`Pasta "${res.name}" criada`);
    startRename(res.name);
  }

  function askPassword(title) {
    return new Promise((resolve) => {
      const overlay = $("prompt-overlay");
      const input = $("prompt-input");
      const okBtn = $("prompt-ok");
      const cancelBtn = $("prompt-cancel");
      if (!overlay || !input) {
        resolve(null);
        return;
      }
      $("prompt-title").textContent = title;
      input.value = "";
      overlay.classList.remove("hidden");
      input.focus();
      const done = (value) => {
        overlay.classList.add("hidden");
        okBtn.removeEventListener("click", onOk);
        cancelBtn.removeEventListener("click", onCancel);
        input.removeEventListener("keydown", onKey);
        resolve(value);
      };
      const onOk = () => done(input.value);
      const onCancel = () => done(null);
      const onKey = (ev) => {
        ev.stopPropagation();
        if (ev.key === "Enter") onOk();
        else if (ev.key === "Escape") onCancel();
      };
      okBtn.addEventListener("click", onOk);
      cancelBtn.addEventListener("click", onCancel);
      input.addEventListener("keydown", onKey);
    });
  }

  async function zipSelection(withPassword) {
    const dir = currentDir;
    const names = [...selection];
    if (!names.length || !dir) return;
    const used = new Set(entries.map((e) => e.name));
    const base = names.length === 1 ? names[0].replace(/\.[^.]+$/, "") : "arquivos";
    let destName = `${base}.zip`;
    let n = 2;
    while (used.has(destName)) destName = `${base} (${n++}).zip`;
    const dest = joinPath(dir, destName);
    let password = "";
    if (withPassword) {
      password = await askPassword("Senha do ZIP");
      if (password === null) return;
      if (!password) {
        setStatus("Senha vazia: operação cancelada");
        return;
      }
    }
    const res = await window.anymousdex.files.zipCreate({ dir, names, dest, password });
    if (currentDir !== dir) return;
    if (res && res.ok) {
      setStatus(`ZIP criado: ${destName}`);
      await reload(destName);
    } else {
      setStatus(`Erro: ${(res && res.error) || "falha ao compactar"}`);
    }
  }

  async function extractZip(withPassword) {
    const dir = currentDir;
    const name = selected;
    if (!name || !dir) return;
    let password = "";
    if (withPassword) {
      password = await askPassword("Senha do ZIP");
      if (password === null) return;
    }
    const res = await window.anymousdex.files.zipExtract({ zip: joinPath(dir, name), dest: dir, password });
    if (currentDir !== dir) return;
    if (res && res.ok) {
      setStatus(`Extraído: ${name}`);
      await reload();
    } else {
      setStatus(`Erro: ${(res && res.error) || "falha ao extrair"}`);
    }
  }

  function refreshCutMarks() {
    for (const row of rowsEl.querySelectorAll(".exp-row")) {
      const isCut =
        clipboard && clipboard.mode === "cut" && clipboard.dir === currentDir && clipboard.names.includes(row.dataset.name);
      row.classList.toggle("cut", Boolean(isCut));
    }
  }

  function copySelection(cut) {
    if (!selection.size || !currentDir) return;
    clipboard = { mode: cut ? "cut" : "copy", dir: currentDir, names: [...selection] };
    refreshCutMarks();
    setStatus(`${clipboard.names.length} ${clipboard.names.length === 1 ? "item" : "itens"} ${cut ? "recortado(s)" : "copiado(s)"} — Ctrl+V para colar`);
  }

  function uniqueName(name, used) {
    if (!used.has(name)) return name;
    const dot = name.lastIndexOf(".");
    const hasExt = dot > 0;
    const base = hasExt ? name.slice(0, dot) : name;
    const ext = hasExt ? name.slice(dot) : "";
    let n = 1;
    let candidate = `${base} - cópia${ext}`;
    while (used.has(candidate)) {
      n += 1;
      candidate = `${base} - cópia ${n}${ext}`;
    }
    return candidate;
  }

  async function pasteClipboard() {
    if (!clipboard || !currentDir) return;
    const dir = currentDir;
    const clip = clipboard;
    if (clip.mode === "cut" && clip.dir === dir) {
      setStatus("Os itens já estão nesta pasta");
      return;
    }
    const used = new Set(entries.map((e) => e.name));
    let done = 0;
    let failed = 0;
    for (const name of clip.names) {
      const from = joinPath(clip.dir, name);
      const target = uniqueName(name, used);
      used.add(target);
      const to = joinPath(dir, target);
      const res =
        clip.mode === "cut"
          ? await window.anymousdex.files.move(from, to)
          : await window.anymousdex.files.copy(from, to);
      if (res && res.ok) done += 1;
      else failed += 1;
    }
    if (clip.mode === "cut" && clipboard === clip) clipboard = null;
    if (currentDir !== dir) return;
    await reload();
    refreshCutMarks();
    setStatus(`${done} ${done === 1 ? "item colado" : "itens colados"}${failed ? ` (${failed} falharam)` : ""}`);
  }

  async function createFile() {
    const dir = currentDir;
    if (!dir) return;
    const used = new Set(entries.map((e) => e.name));
    let name = "Novo arquivo.txt";
    let n = 2;
    while (used.has(name)) name = `Novo arquivo ${n++}.txt`;
    const res = await window.anymousdex.files.write(joinPath(dir, name), "");
    if (currentDir !== dir) return;
    if (!res || res.error) {
      setStatus(`Erro: ${res && res.error ? res.error : "não foi possível criar"}`);
      return;
    }
    await reload(name);
    setStatus(`Arquivo "${name}" criado`);
    startRename(name);
  }

  async function trashSelected() {
    const dir = currentDir;
    const names = [...selection];
    if (!names.length || !dir) return;
    let ok = 0;
    let failed = 0;
    for (const name of names) {
      const res = await window.anymousdex.files.trash(joinPath(dir, name));
      if (res && !res.error) ok++;
      else failed++;
    }
    if (currentDir !== dir) return;
    selected = null;
    anchor = null;
    selection.clear();
    await reload();
    const msg = ok
      ? `${ok} ${ok === 1 ? "item movido" : "itens movidos"} para a Lixeira${failed ? ` (${failed} falharam)` : ""}`
      : "não foi possível excluir";
    setStatus(msg);
    if (ok && window.AdexFlyouts && window.AdexFlyouts.notify) {
      const body = ok === 1 ? `"${names[0]}" foi movido para a Lixeira.` : `${ok} itens foram movidos para a Lixeira.`;
      window.AdexFlyouts.notify({ title: "Lixeira", body, icon: "icon-trash" });
    }
  }

  async function restoreSelected() {
    const dir = currentDir;
    const names = [...selection];
    if (!names.length || !dir) return;
    let ok = 0;
    let failed = 0;
    for (const name of names) {
      const res = await window.anymousdex.files.restore(joinPath(dir, name));
      if (res && res.ok) ok += 1;
      else failed += 1;
    }
    if (currentDir !== dir) return;
    selected = null;
    anchor = null;
    selection.clear();
    await reload();
    const msg = ok
      ? `${ok} ${ok === 1 ? "item restaurado" : "itens restaurados"}${failed ? ` (${failed} falharam)` : ""}`
      : "não foi possível restaurar";
    setStatus(msg);
    if (ok && window.AdexFlyouts && window.AdexFlyouts.notify) {
      window.AdexFlyouts.notify({ title: "Lixeira", body: msg + ".", icon: "icon-trash" });
    }
  }

  async function emptyTrash() {
    const dir = currentDir;
    const res = await window.anymousdex.files.emptyTrash();
    if (!res || !res.ok || currentDir !== dir) return;
    selected = null;
    anchor = null;
    selection.clear();
    await reload();
    const msg = `Lixeira esvaziada (${res.removed} ${res.removed === 1 ? "item" : "itens"})`;
    setStatus(msg);
    if (window.AdexFlyouts && window.AdexFlyouts.notify) {
      window.AdexFlyouts.notify({ title: "Lixeira", body: msg + ".", icon: "icon-trash" });
    }
  }

  function startRename(name) {
    const dir = currentDir;
    const row = rowsEl.querySelector(`.exp-row[data-name="${CSS.escape(name)}"]`);
    if (!row || !dir) return;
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
      const res = await window.anymousdex.files.rename(joinPath(dir, old), value);
      if (!res || res.error) {
        if (currentDir === dir) {
          setStatus(`Erro: ${res && res.error ? res.error : "não foi possível renomear"}`);
          await reload();
        }
        return;
      }
      if (currentDir !== dir) return;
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
  if (tabAddBtn) tabAddBtn.addEventListener("click", () => newTab());
  btnNewFolder.addEventListener("click", createFolder);
  if (btnNewFile) btnNewFile.addEventListener("click", createFile);
  btnRename.addEventListener("click", () => selected && startRename(selected));
  btnDelete.addEventListener("click", trashSelected);
  if (btnRestore) btnRestore.addEventListener("click", restoreSelected);
  if (btnEmptyTrash) btnEmptyTrash.addEventListener("click", emptyTrash);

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
    selection = new Set([...selection].filter((n) => list.some((e) => e.name === n)));
    if (selected && !selection.has(selected)) selected = selection.size ? [...selection][selection.size - 1] : null;
    if (!selected) anchor = null;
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
      { label: "Abrir terminal aqui", run: () => {
          if (window.AdexDesktop) window.AdexDesktop.openApp("terminal");
          if (window.AdexTerm) window.AdexTerm.newTab(currentDir);
        } },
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
    if (win && !win.hidden && !rubber && !ev.target.closest(".exp-row") && !ev.target.closest("#exp-menu") && !ev.target.closest(".exp-toolbar") && ev.target.closest(".exp-list-wrap")) {
      if (selection.size) {
        selected = null;
        anchor = null;
        selection.clear();
        for (const row of rowsEl.querySelectorAll(".exp-row.selected")) row.classList.remove("selected");
        updateNavButtons();
        updateStatusCount();
      }
    }
  });

  listWrap.addEventListener("scroll", hideMenu, { passive: true });

  // seleção múltipla arrastando o mouse na área vazia
  rowsEl.addEventListener("pointerdown", (ev) => {
    if (ev.button !== 0 || ev.target.closest(".exp-row")) return;
    rubber = {
      x0: ev.clientX,
      y0: ev.clientY,
      base: ev.ctrlKey || ev.metaKey ? new Set(selection) : new Set(),
      el: null,
    };
    try {
      rowsEl.setPointerCapture(ev.pointerId);
    } catch (err) {
      /* ignora */
    }
    ev.preventDefault();
  });

  rowsEl.addEventListener("pointermove", (ev) => {
    if (!rubber) return;
    const dx = ev.clientX - rubber.x0;
    const dy = ev.clientY - rubber.y0;
    if (!rubber.el && Math.hypot(dx, dy) < 4) return;
    if (!rubber.el) {
      rubber.el = document.createElement("div");
      rubber.el.className = "exp-rubber";
      listWrap.appendChild(rubber.el);
    }
    const wrapRect = listWrap.getBoundingClientRect();
    const left = Math.min(rubber.x0, ev.clientX);
    const top = Math.min(rubber.y0, ev.clientY);
    const width = Math.abs(dx);
    const height = Math.abs(dy);
    Object.assign(rubber.el.style, {
      left: `${left - wrapRect.left}px`,
      top: `${top - wrapRect.top}px`,
      width: `${width}px`,
      height: `${height}px`,
    });
    const next = new Set(rubber.base);
    for (const row of rowsEl.querySelectorAll(".exp-row")) {
      const r = row.getBoundingClientRect();
      if (r.left < left + width && r.right > left && r.top < top + height && r.bottom > top) {
        next.add(row.dataset.name);
      }
    }
    selection = next;
    selected = next.size ? [...next][next.size - 1] : null;
    for (const row of rowsEl.querySelectorAll(".exp-row")) {
      row.classList.toggle("selected", next.has(row.dataset.name));
    }
    updateNavButtons();
    updateStatusCount();
  });

  const endRubber = () => {
    if (!rubber) return;
    if (rubber.el) rubber.el.remove();
    rubber = null;
    anchor = selected;
  };
  rowsEl.addEventListener("pointerup", endRubber);
  rowsEl.addEventListener("pointercancel", endRubber);

  document.addEventListener("keydown", (ev) => {
    if (!win || win.hidden || win.classList.contains("minimized") || !win.classList.contains("focused")) return;

    if (ev.ctrlKey || ev.metaKey) {
      const k = ev.key.toLowerCase();
      if (!ev.shiftKey && !ev.altKey && k === "t") {
        ev.preventDefault();
        ev.stopImmediatePropagation();
        newTab();
        return;
      }
      if (!ev.shiftKey && !ev.altKey && k === "w") {
        ev.preventDefault();
        ev.stopImmediatePropagation();
        if (activeTab) closeTab(activeTab);
        return;
      }
      if (ev.key === "Tab") {
        ev.preventDefault();
        ev.stopImmediatePropagation();
        cycleTab(ev.shiftKey ? -1 : 1);
        return;
      }
      if (!ev.shiftKey && !ev.altKey && /^[1-9]$/.test(ev.key)) {
        ev.preventDefault();
        ev.stopImmediatePropagation();
        selectTabByIndex(Number(ev.key));
        return;
      }
    }

    if (ev.target.closest("input, textarea, select")) return;
    if (ev.ctrlKey || ev.metaKey) {
      const k = ev.key.toLowerCase();
      if (k === "a") {
        ev.preventDefault();
        setSelection(visibleEntries().map((e) => e.name));
      } else if (k === "c") {
        ev.preventDefault();
        copySelection(false);
      } else if (k === "x") {
        ev.preventDefault();
        copySelection(true);
      } else if (k === "v") {
        ev.preventDefault();
        pasteClipboard();
      }
      return;
    }

    if (ev.key === "F5") {
      ev.preventDefault();
      reload();
    } else if (ev.key === "F2") {
      ev.preventDefault();
      if (selected) startRename(selected);
    } else if (ev.key === "Delete") {
      ev.preventDefault();
      if (!inTrash()) trashSelected();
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
    if (!tabs.length) {
      const tab = createTab();
      activeTab = tab;
      applyTabState(tab);
      renderTabBar();
    }
    await navigate(homePath(), { push: false });
    markReady();
  }

  init();

  window.AdexFiles = {
    ready,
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
    newTab,
    closeTab: () => activeTab && closeTab(activeTab),
    get tabs() {
      return tabs;
    },
    get activeTab() {
      return activeTab;
    },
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
