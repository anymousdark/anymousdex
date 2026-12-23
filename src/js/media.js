/* Mídia: reprodutor de áudio/vídeo local com playlist, progresso e volume. */

(() => {
  const $ = (id) => document.getElementById(id);
  const win = document.querySelector('.win[data-app="media"]');
  if (!win) return;

  const video = $("media-video");
  const stage = $("media-stage");
  const emptyBox = $("media-empty");
  const audioBox = $("media-audio");
  const audioName = $("media-audio-name");
  const errorBox = $("media-error");
  const listEl = $("media-list");
  const listEmpty = $("media-list-empty");
  const countEl = $("media-count");
  const seek = $("media-seek");
  const timeEl = $("media-time");
  const durationEl = $("media-duration");
  const volume = $("media-volume");
  const playBtn = $("media-play");
  const muteBtn = $("media-mute");
  const fsBtn = $("media-fullscreen");
  const mainBox = $("media-main");
  const repeatBtn = $("media-repeat");
  const shuffleBtn = $("media-shuffle");
  const speedSel = $("media-speed");
  const subtitleBtn = $("media-subtitle");
  const subsEl = $("media-subs");
  const dropEl = $("media-drop");
  const subFile = $("media-sub-file");

  const LS_LIST = "anymousdex-media-playlist";
  const LS_VOLUME = "anymousdex-media-volume";
  const LS_MUTED = "anymousdex-media-muted";
  const LS_REPEAT = "anymousdex-media-repeat";
  const LS_SHUFFLE = "anymousdex-media-shuffle";
  const LS_RATE = "anymousdex-media-rate";
  const AUDIO_EXT = /\.(mp3|m4a|aac|wav|flac|ogg|oga|opus|wma)$/i;
  const MEDIA_EXT = /\.(mp4|m4v|webm|ogv|ogg|mov|mkv|avi|mp3|m4a|aac|wav|flac|oga|opus|wma)$/i;
  const SUB_EXT = /\.(srt|vtt)$/i;

  let playlist = []; // [{ path, name }]
  let current = -1;
  let muted = false;
  let repeatMode = "off"; // off | all | one
  let shuffle = false;
  let dragIndex = -1;
  let dragDepth = 0;
  let errorTimer = null;

  // Legendas do item atual + cache por arquivo.
  let subs = []; // [{ start, end, text }]
  let subsName = "";
  let subsOn = true;
  const subsByPath = new Map();

  // ---------------------------------------------------------------- //
  // Utilidades
  // ---------------------------------------------------------------- //

  const baseName = (p) => String(p).split(/[\\/]/).pop() || String(p);

  const clamp = (v, min, max) => Math.max(min, Math.min(max, v));

  function formatTime(sec) {
    const total = Number(sec);
    if (!Number.isFinite(total) || total < 0) return "00:00";
    const s = Math.floor(total % 60);
    const m = Math.floor((total / 60) % 60);
    const h = Math.floor(total / 3600);
    const pad = (n) => String(n).padStart(2, "0");
    return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`;
  }

  // Caminho local -> URL file:// (escapando cada segmento do caminho).
  function toFileUrl(p) {
    let value = String(p).replace(/\\/g, "/");
    if (!value.startsWith("/")) value = "/" + value; // C:/pasta -> /C:/pasta
    const encoded = value.split("/").map((seg) => encodeURIComponent(seg)).join("/");
    return "file://" + encoded;
  }

  function filePath(file) {
    try {
      if (window.anymousdex && typeof anymousdex.getPathForFile === "function") {
        const p = anymousdex.getPathForFile(file);
        if (p) return p;
      }
    } catch (err) {
      /* ignora */
    }
    return file && typeof file.path === "string" ? file.path : "";
  }

  function savePlaylist() {
    try {
      localStorage.setItem(LS_LIST, JSON.stringify(playlist.map((item) => item.path)));
    } catch (err) {
      /* ignora */
    }
  }

  function loadPersisted() {
    try {
      const saved = JSON.parse(localStorage.getItem(LS_LIST) || "[]");
      if (Array.isArray(saved)) {
        playlist = saved
          .filter((p) => typeof p === "string" && p)
          .map((p) => ({ path: p, name: baseName(p) }));
      }
    } catch (err) {
      playlist = [];
    }
    const savedVolume = localStorage.getItem(LS_VOLUME);
    if (savedVolume !== null && Number.isFinite(Number(savedVolume))) {
      volume.value = String(clamp(Number(savedVolume), 0, 1));
    }
    muted = localStorage.getItem(LS_MUTED) === "1";
    const savedRepeat = localStorage.getItem(LS_REPEAT);
    if (savedRepeat === "all" || savedRepeat === "one" || savedRepeat === "off") {
      repeatMode = savedRepeat;
    }
    shuffle = localStorage.getItem(LS_SHUFFLE) === "1";
    const savedRate = Number(localStorage.getItem(LS_RATE));
    if (Number.isFinite(savedRate) && savedRate > 0) {
      speedSel.value = String(savedRate);
      video.playbackRate = savedRate;
    }
    applyVolume(false);
    updateRepeatButton();
    updateShuffleButton();
  }

  // ---------------------------------------------------------------- //
  // Volume / mudo
  // ---------------------------------------------------------------- //

  function applyVolume(persist = true) {
    const value = clamp(Number(volume.value) || 0, 0, 1);
    video.volume = value;
    video.muted = muted || value === 0;
    if (persist) {
      try {
        localStorage.setItem(LS_VOLUME, String(value));
        localStorage.setItem(LS_MUTED, muted ? "1" : "0");
      } catch (err) {
        /* ignora */
      }
    }
    updateMuteButton();
  }

  function updateMuteButton() {
    const isMuted = video.muted || Number(volume.value) === 0;
    muteBtn.querySelector("use").setAttribute("href", isMuted ? "#icon-volume-mute" : "#icon-volume");
    muteBtn.title = isMuted ? "Ativar som (M)" : "Mudo (M)";
    muteBtn.classList.toggle("active", isMuted);
  }

  function toggleMute() {
    muted = !video.muted;
    if (!muted && Number(volume.value) === 0) volume.value = "1";
    applyVolume();
  }

  // ---------------------------------------------------------------- //
  // Reprodução
  // ---------------------------------------------------------------- //

  function playVideo() {
    const attempt = video.play();
    if (attempt && attempt.catch) attempt.catch(() => updatePlayButton());
  }

  function updatePlayButton() {
    const playing = !video.paused && !video.ended && Boolean(video.currentSrc || video.src);
    playBtn.querySelector("use").setAttribute("href", playing ? "#icon-media-pause" : "#icon-media-play");
    playBtn.title = playing ? "Pausar (Espaço)" : "Reproduzir (Espaço)";
  }

  function updateTime() {
    timeEl.textContent = formatTime(video.currentTime);
    if (!seek.matches(":active")) seek.value = String(video.currentTime || 0);
  }

  function updateDuration() {
    const duration = Number.isFinite(video.duration) ? video.duration : 0;
    durationEl.textContent = formatTime(duration);
    seek.max = String(duration);
  }

  function resetView() {
    emptyBox.hidden = false;
    audioBox.hidden = true;
    errorBox.hidden = true;
    timeEl.textContent = "00:00";
    durationEl.textContent = "00:00";
    seek.max = "0";
    seek.value = "0";
    subsEl.textContent = "";
  }

  function clearVideo() {
    video.pause();
    video.removeAttribute("src");
    video.load();
    current = -1;
    subs = [];
    subsName = "";
    updateSubtitleButton();
    resetView();
    updatePlayButton();
    renderList();
  }

  function loadAt(index, autoplay = true) {
    if (!playlist.length) return;
    current = ((index % playlist.length) + playlist.length) % playlist.length;
    const item = playlist[current];
    errorBox.hidden = true;
    emptyBox.hidden = true;
    const isAudio = AUDIO_EXT.test(item.path);
    audioBox.hidden = !isAudio;
    audioName.textContent = item.name;
    video.classList.toggle("audio-mode", isAudio);
    video.src = toFileUrl(item.path);
    video.load();
    const saved = subsByPath.get(item.path);
    subs = saved ? saved.cues : [];
    subsName = saved ? saved.name : "";
    subsOn = true;
    updateSubtitleButton();
    updateSubtitle();
    if (autoplay) playVideo();
    renderList();
    updatePlayButton();
  }

  function playPause() {
    if (current < 0) {
      if (!playlist.length) {
        openDialog();
        return;
      }
      loadAt(0, true);
      return;
    }
    if (video.paused || video.ended) {
      playVideo();
    } else {
      video.pause();
    }
  }

  function stop() {
    video.pause();
    try {
      video.currentTime = 0;
    } catch (err) {
      /* sem mídia carregada */
    }
    updateTime();
    updateSubtitle();
    updatePlayButton();
  }

  function next() {
    if (!playlist.length) return;
    if (shuffle && playlist.length > 1) {
      let idx = current;
      while (idx === current) idx = Math.floor(Math.random() * playlist.length);
      loadAt(idx, true);
    } else {
      loadAt(current + 1, true);
    }
  }

  function prev() {
    if (!playlist.length) return;
    if (video.currentTime > 3 && current >= 0) {
      video.currentTime = 0;
      return;
    }
    loadAt(current - 1, true);
  }

  function handleEnded() {
    if (repeatMode === "one") {
      video.currentTime = 0;
      playVideo();
      return;
    }
    if (shuffle) {
      next();
      return;
    }
    if (current >= 0 && current < playlist.length - 1) {
      loadAt(current + 1, true);
      return;
    }
    if (repeatMode === "all" && playlist.length) {
      loadAt(0, true);
      return;
    }
    updatePlayButton();
  }

  function seekBy(delta) {
    if (current < 0 || !Number.isFinite(video.duration)) return;
    video.currentTime = clamp(video.currentTime + delta, 0, video.duration);
    updateTime();
    updateSubtitle();
  }

  function toggleFullscreen() {
    if (document.fullscreenElement) {
      document.exitFullscreen();
    } else if (mainBox && mainBox.requestFullscreen) {
      mainBox.requestFullscreen().catch(() => {});
    }
  }

  // ---------------------------------------------------------------- //
  // Repetir / aleatório / velocidade
  // ---------------------------------------------------------------- //

  const REPEAT_SVG =
    '<svg class="ic" viewBox="0 0 24 24"><path d="M17 3l3 3-3 3" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/><path d="M20 6H8a4 4 0 0 0-4 4v1" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><path d="M7 21l-3-3 3-3" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/><path d="M4 18h12a4 4 0 0 0 4-4v-1" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>';
  const REPEAT_ONE_SVG = `${REPEAT_SVG}<span class="media-badge">1</span>`;

  function updateRepeatButton() {
    repeatBtn.innerHTML = repeatMode === "one" ? REPEAT_ONE_SVG : REPEAT_SVG;
    repeatBtn.classList.toggle("active", repeatMode !== "off");
    const label = repeatMode === "off" ? "desligado" : repeatMode === "all" ? "todos" : "um";
    repeatBtn.title = `Repetir: ${label} (clique para alternar)`;
    repeatBtn.setAttribute("aria-pressed", repeatMode !== "off" ? "true" : "false");
  }

  function cycleRepeat() {
    repeatMode = repeatMode === "off" ? "all" : repeatMode === "all" ? "one" : "off";
    try {
      localStorage.setItem(LS_REPEAT, repeatMode);
    } catch (err) {
      /* ignora */
    }
    updateRepeatButton();
  }

  function updateShuffleButton() {
    shuffleBtn.classList.toggle("active", shuffle);
    shuffleBtn.title = shuffle ? "Aleatório: ligado" : "Aleatório: desligado";
    shuffleBtn.setAttribute("aria-pressed", shuffle ? "true" : "false");
  }

  function toggleShuffle() {
    shuffle = !shuffle;
    try {
      localStorage.setItem(LS_SHUFFLE, shuffle ? "1" : "0");
    } catch (err) {
      /* ignora */
    }
    updateShuffleButton();
  }

  function applyRate(rate) {
    const value = clamp(Number(rate) || 1, 0.25, 4);
    video.playbackRate = value;
    speedSel.value = String(value);
    try {
      localStorage.setItem(LS_RATE, String(value));
    } catch (err) {
      /* ignora */
    }
  }

  // ---------------------------------------------------------------- //
  // Legendas (.srt / .vtt)
  // ---------------------------------------------------------------- //

  function decodeEntities(text) {
    return text
      .replace(/&nbsp;/g, " ")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
      .replace(/&amp;/g, "&");
  }

  function timeToSeconds(h, m, s, ms) {
    return (
      (Number(h) || 0) * 3600 +
      (Number(m) || 0) * 60 +
      (Number(s) || 0) +
      Number(String(ms || "0").padEnd(3, "0")) / 1000
    );
  }

  function parseSubtitles(raw) {
    const text = String(raw || "")
      .replace(/^\uFEFF/, "")
      .replace(/\r\n?/g, "\n");
    const blocks = text.split(/\n{2,}/);
    const cues = [];
    const timeRe =
      /(?:(\d{1,3}):)?(\d{1,2}):(\d{2})[.,](\d{1,3})\s*-->\s*(?:(\d{1,3}):)?(\d{1,2}):(\d{2})[.,](\d{1,3})/;
    for (const block of blocks) {
      const lines = block.split("\n");
      if (!lines.length) continue;
      const first = lines[0].trim();
      if (!first) continue;
      if (/^(NOTE|STYLE|REGION)\b/.test(first) || first.startsWith("WEBVTT")) continue;
      const idx = lines.findIndex((line) => timeRe.test(line));
      if (idx === -1) continue;
      const match = lines[idx].match(timeRe);
      const start = timeToSeconds(match[1], match[2], match[3], match[4]);
      const end = timeToSeconds(match[5], match[6], match[7], match[8]);
      const body = lines
        .slice(idx + 1)
        .join("\n")
        .replace(/<[^>]*>/g, "")
        .trim();
      if (body && end > start) {
        cues.push({ start, end, text: decodeEntities(body) });
      }
    }
    cues.sort((a, b) => a.start - b.start);
    return cues;
  }

  function showTransientError(message) {
    clearTimeout(errorTimer);
    errorBox.textContent = message;
    errorBox.hidden = false;
    errorTimer = setTimeout(() => {
      errorBox.hidden = true;
    }, 4500);
  }

  function updateSubtitle() {
    if (!subsEl) return;
    if (!subsOn || !subs.length || current < 0) {
      subsEl.textContent = "";
      return;
    }
    const t = video.currentTime;
    const cue = subs.find((c) => t >= c.start && t < c.end);
    subsEl.textContent = cue ? cue.text : "";
  }

  function updateSubtitleButton() {
    if (!subtitleBtn) return;
    const hasSubs = subs.length > 0;
    subtitleBtn.classList.toggle("active", hasSubs && subsOn);
    subtitleBtn.title = hasSubs
      ? `${subsOn ? "Ocultar" : "Mostrar"} legendas${subsName ? ` (${subsName})` : ""} · Shift+clique para trocar`
      : "Carregar legendas (.srt/.vtt)";
    subtitleBtn.setAttribute("aria-pressed", hasSubs && subsOn ? "true" : "false");
  }

  function loadSubtitleText(text, name) {
    const cues = parseSubtitles(text);
    if (!cues.length) {
      showTransientError(`Nenhuma legenda encontrada em ${name || "arquivo"}.`);
      return false;
    }
    subs = cues;
    subsName = name || "legendas";
    subsOn = true;
    const item = playlist[current];
    if (item) subsByPath.set(item.path, { cues, name: subsName });
    updateSubtitleButton();
    updateSubtitle();
    return true;
  }

  async function loadSubtitleFile(file) {
    if (!file) return;
    try {
      const text = await file.text();
      loadSubtitleText(text, file.name);
    } catch (err) {
      showTransientError(`Não foi possível ler ${file.name || "a legenda"}.`);
    }
  }

  function openSubtitlePicker() {
    if (subFile) subFile.click();
  }

  // ---------------------------------------------------------------- //
  // Playlist
  // ---------------------------------------------------------------- //

  function clearDropMarks() {
    for (const el of listEl.querySelectorAll(".drop-before, .drop-after")) {
      el.classList.remove("drop-before", "drop-after");
    }
  }

  function moveItem(from, insertAt) {
    if (from < 0 || from >= playlist.length) return;
    if (from < insertAt) insertAt -= 1;
    insertAt = clamp(insertAt, 0, playlist.length - 1);
    if (from === insertAt) return;
    const [item] = playlist.splice(from, 1);
    playlist.splice(insertAt, 0, item);
    if (current === from) current = insertAt;
    else if (from < current && insertAt >= current) current -= 1;
    else if (from > current && insertAt <= current) current += 1;
    savePlaylist();
    renderList();
  }

  function removeAt(index) {
    if (index < 0 || index >= playlist.length) return;
    const wasPlaying = !video.paused;
    const wasCurrent = index === current;
    playlist.splice(index, 1);
    if (!playlist.length) {
      clearVideo();
    } else if (wasCurrent) {
      current = Math.min(index, playlist.length - 1);
      loadAt(current, wasPlaying);
    } else if (index < current) {
      current -= 1;
      renderList();
    } else {
      renderList();
    }
    savePlaylist();
  }

  function clearPlaylist() {
    playlist = [];
    savePlaylist();
    clearVideo();
  }

  function renderList() {
    for (const row of listEl.querySelectorAll(".media-item")) row.remove();
    playlist.forEach((item, index) => {
      const row = document.createElement("div");
      row.className = "media-item" + (index === current ? " playing" : "");
      row.dataset.index = String(index);
      row.title = item.path;
      row.draggable = true;
      row.setAttribute("role", "option");
      row.setAttribute("aria-selected", index === current ? "true" : "false");

      const icon = document.createElement("span");
      icon.className = "media-item-ic";
      const key = AUDIO_EXT.test(item.path) ? "mime-audio" : "mime-video";
      icon.innerHTML = window.AdexIcons
        ? window.AdexIcons.img(key, 16) || '<svg class="ic"><use href="#icon-video"/></svg>'
        : '<svg class="ic"><use href="#icon-video"/></svg>';

      const name = document.createElement("span");
      name.className = "media-item-name";
      name.textContent = item.name;

      const del = document.createElement("button");
      del.className = "media-item-del";
      del.title = "Remover da playlist";
      del.innerHTML = '<svg class="ic"><use href="#icon-ui-close"/></svg>';
      del.addEventListener("click", (ev) => {
        ev.stopPropagation();
        removeAt(index);
      });

      row.append(icon, name, del);
      row.addEventListener("click", () => loadAt(index, true));

      // Reordenar arrastando.
      row.addEventListener("dragstart", (ev) => {
        dragIndex = index;
        row.classList.add("dragging");
        if (ev.dataTransfer) {
          ev.dataTransfer.effectAllowed = "move";
          try {
            ev.dataTransfer.setData("text/plain", item.path);
          } catch (err) {
            /* ignora */
          }
        }
      });
      row.addEventListener("dragend", () => {
        dragIndex = -1;
        row.classList.remove("dragging");
        clearDropMarks();
      });
      row.addEventListener("dragover", (ev) => {
        if (dragIndex < 0 || dragIndex === index) return;
        ev.preventDefault();
        ev.stopPropagation();
        if (ev.dataTransfer) ev.dataTransfer.dropEffect = "move";
        const rect = row.getBoundingClientRect();
        const after = ev.clientY > rect.top + rect.height / 2;
        clearDropMarks();
        row.classList.add(after ? "drop-after" : "drop-before");
      });
      row.addEventListener("dragleave", () => {
        row.classList.remove("drop-before", "drop-after");
      });
      row.addEventListener("drop", (ev) => {
        if (dragIndex < 0) return;
        ev.preventDefault();
        ev.stopPropagation();
        const rect = row.getBoundingClientRect();
        const after = ev.clientY > rect.top + rect.height / 2;
        const from = dragIndex;
        dragIndex = -1;
        clearDropMarks();
        moveItem(from, index + (after ? 1 : 0));
      });

      listEl.insertBefore(row, listEmpty);
    });
    listEmpty.hidden = playlist.length > 0;
    countEl.textContent = String(playlist.length);
  }

  function openPaths(paths) {
    const list = (Array.isArray(paths) ? paths : [paths]).filter(
      (p) => typeof p === "string" && p.trim()
    );
    if (!list.length) return;
    if (window.AdexDesktop) window.AdexDesktop.openApp("media");
    const wasEmpty = playlist.length === 0;
    let firstIndex = -1;
    for (const p of list) {
      let index = playlist.findIndex((item) => item.path === p);
      if (index === -1) {
        playlist.push({ path: p, name: baseName(p) });
        index = playlist.length - 1;
      }
      if (firstIndex === -1) firstIndex = index;
    }
    savePlaylist();
    renderList();
    if (wasEmpty || current < 0 || video.ended) loadAt(firstIndex, true);
  }

  async function openDialog() {
    if (!window.anymousdex || !window.anymousdex.dialog || !window.anymousdex.dialog.openMedia) return;
    const result = await window.anymousdex.dialog.openMedia();
    if (Array.isArray(result) && result.length) openPaths(result);
  }

  // ---------------------------------------------------------------- //
  // Arrastar e soltar arquivos na janela
  // ---------------------------------------------------------------- //

  function hasFileDrag(ev) {
    const dt = ev.dataTransfer;
    if (!dt) return false;
    const types = dt.types ? Array.from(dt.types) : [];
    return types.includes("Files");
  }

  win.addEventListener("dragenter", (ev) => {
    if (!hasFileDrag(ev)) return;
    ev.preventDefault();
    dragDepth += 1;
    if (dropEl) dropEl.hidden = false;
  });
  win.addEventListener("dragover", (ev) => {
    if (!hasFileDrag(ev)) return;
    ev.preventDefault();
    if (ev.dataTransfer) ev.dataTransfer.dropEffect = "copy";
  });
  win.addEventListener("dragleave", (ev) => {
    if (!hasFileDrag(ev)) return;
    dragDepth = Math.max(0, dragDepth - 1);
    if (!dragDepth && dropEl) dropEl.hidden = true;
  });
  win.addEventListener("drop", async (ev) => {
    dragDepth = 0;
    if (dropEl) dropEl.hidden = true;
    if (!ev.dataTransfer) return;
    ev.preventDefault();
    const files = Array.from(ev.dataTransfer.files || []);
    const mediaPaths = [];
    for (const file of files) {
      const p = filePath(file);
      if (SUB_EXT.test(p || file.name)) {
        await loadSubtitleFile(file);
      } else if (p && MEDIA_EXT.test(p)) {
        mediaPaths.push(p);
      }
    }
    if (!mediaPaths.length) {
      const text = ev.dataTransfer.getData("text/plain") || "";
      for (const line of text.split(/\r?\n/)) {
        const p = line.trim();
        if (p && MEDIA_EXT.test(p) && (p.startsWith("/") || /^[A-Za-z]:[\\/]/.test(p))) {
          mediaPaths.push(p);
        }
      }
    }
    if (mediaPaths.length) openPaths(mediaPaths);
  });

  // ---------------------------------------------------------------- //
  // Eventos
  // ---------------------------------------------------------------- //

  video.addEventListener("play", updatePlayButton);
  video.addEventListener("pause", updatePlayButton);
  video.addEventListener("ended", handleEnded);
  video.addEventListener("timeupdate", () => {
    updateTime();
    updateSubtitle();
  });
  video.addEventListener("seeked", updateSubtitle);
  video.addEventListener("durationchange", updateDuration);
  video.addEventListener("loadedmetadata", () => {
    updateDuration();
    video.playbackRate = clamp(Number(speedSel.value) || 1, 0.25, 4);
  });
  video.addEventListener("error", () => {
    if (!video.getAttribute("src")) return;
    const item = playlist[current];
    errorBox.textContent = `Não foi possível reproduzir ${item ? item.name : "o arquivo"}.`;
    errorBox.hidden = false;
  });
  video.addEventListener("click", playPause);

  seek.addEventListener("input", () => {
    const value = Number(seek.value);
    timeEl.textContent = formatTime(value);
    if (video.readyState > 0 && Number.isFinite(video.duration)) {
      video.currentTime = clamp(value, 0, video.duration);
    }
    updateSubtitle();
  });

  volume.addEventListener("input", () => {
    if (Number(volume.value) > 0) muted = false;
    applyVolume();
  });

  muteBtn.addEventListener("click", toggleMute);
  fsBtn.addEventListener("click", toggleFullscreen);
  repeatBtn.addEventListener("click", cycleRepeat);
  shuffleBtn.addEventListener("click", toggleShuffle);
  speedSel.addEventListener("change", () => applyRate(speedSel.value));
  if (subtitleBtn) {
    subtitleBtn.addEventListener("click", (ev) => {
      if (ev.shiftKey || !subs.length) openSubtitlePicker();
      else {
        subsOn = !subsOn;
        updateSubtitleButton();
        updateSubtitle();
      }
    });
    subtitleBtn.addEventListener("contextmenu", (ev) => {
      ev.preventDefault();
      openSubtitlePicker();
    });
  }
  if (subFile) {
    subFile.addEventListener("change", async () => {
      const file = subFile.files && subFile.files[0];
      subFile.value = "";
      await loadSubtitleFile(file);
    });
  }

  $("media-open").addEventListener("click", openDialog);
  $("media-play").addEventListener("click", playPause);
  $("media-stop").addEventListener("click", stop);
  $("media-prev").addEventListener("click", prev);
  $("media-next").addEventListener("click", next);
  $("media-clear").addEventListener("click", clearPlaylist);

  document.addEventListener("keydown", (ev) => {
    if (win.hidden || !win.classList.contains("focused")) return;
    const target = ev.target;
    const typing = target && target.closest && target.closest("input, textarea, select, [contenteditable]");
    if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === "o") {
      ev.preventDefault();
      openDialog();
      return;
    }
    if (typing) return;
    const lower = ev.key.toLowerCase();
    if (ev.code === "Space" || ev.key === " ") {
      ev.preventDefault();
      playPause();
    } else if (ev.key === "ArrowLeft") {
      ev.preventDefault();
      seekBy(-5);
    } else if (ev.key === "ArrowRight") {
      ev.preventDefault();
      seekBy(5);
    } else if (lower === "m") {
      ev.preventDefault();
      toggleMute();
    } else if (lower === "f") {
      ev.preventDefault();
      toggleFullscreen();
    } else if (lower === "n") {
      ev.preventDefault();
      next();
    } else if (lower === "p") {
      ev.preventDefault();
      prev();
    }
  });

  document.addEventListener("fullscreenchange", () => {
    fsBtn.title = document.fullscreenElement ? "Sair da tela cheia (F)" : "Tela cheia (F)";
  });

  loadPersisted();
  renderList();
  resetView();
  updatePlayButton();
  updateSubtitleButton();

  window.AdexMedia = {
    openPaths,
    openDialog,
    play: playPause,
    pause: () => video.pause(),
    next,
    prev,
    stop,
    clear: clearPlaylist,
    removeAt,
    toFileUrl,
    state: () => ({
      playlist: playlist.map((item) => item.path),
      current,
      playing: !video.paused && !video.ended,
      muted: video.muted,
      volume: video.volume,
      time: video.currentTime,
      duration: Number.isFinite(video.duration) ? video.duration : 0,
      src: video.getAttribute("src") || "",
      repeat: repeatMode,
      shuffle,
      rate: video.playbackRate,
      subtitles: subs.length,
      subtitleOn: subsOn,
    }),
  };
})();
