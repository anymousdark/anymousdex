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

  const LS_LIST = "anymousdex-media-playlist";
  const LS_VOLUME = "anymousdex-media-volume";
  const LS_MUTED = "anymousdex-media-muted";
  const AUDIO_EXT = /\.(mp3|m4a|aac|wav|flac|ogg|oga|opus|wma)$/i;

  let playlist = []; // [{ path, name }]
  let current = -1;
  let muted = false;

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
    applyVolume(false);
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
    muteBtn.title = isMuted ? "Ativar som" : "Mudo";
    muteBtn.classList.toggle("active", isMuted);
  }

  // ---------------------------------------------------------------- //
  // Reprodução
  // ---------------------------------------------------------------- //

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
  }

  function clearVideo() {
    video.pause();
    video.removeAttribute("src");
    video.load();
    current = -1;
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
    if (autoplay) {
      const attempt = video.play();
      if (attempt && attempt.catch) attempt.catch(() => updatePlayButton());
    }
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
      const attempt = video.play();
      if (attempt && attempt.catch) attempt.catch(() => updatePlayButton());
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
    updatePlayButton();
  }

  function next() {
    if (!playlist.length) return;
    loadAt(current + 1, true);
  }

  function prev() {
    if (!playlist.length) return;
    if (video.currentTime > 3 && current >= 0) {
      video.currentTime = 0;
      return;
    }
    loadAt(current - 1, true);
  }

  function seekBy(delta) {
    if (current < 0 || !Number.isFinite(video.duration)) return;
    video.currentTime = clamp(video.currentTime + delta, 0, video.duration);
    updateTime();
  }

  function toggleFullscreen() {
    if (document.fullscreenElement) {
      document.exitFullscreen();
    } else if (mainBox && mainBox.requestFullscreen) {
      mainBox.requestFullscreen().catch(() => {});
    }
  }

  // ---------------------------------------------------------------- //
  // Playlist
  // ---------------------------------------------------------------- //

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
  // Eventos
  // ---------------------------------------------------------------- //

  video.addEventListener("play", updatePlayButton);
  video.addEventListener("pause", updatePlayButton);
  video.addEventListener("ended", () => {
    if (current >= 0 && current < playlist.length - 1) loadAt(current + 1, true);
    else updatePlayButton();
  });
  video.addEventListener("timeupdate", updateTime);
  video.addEventListener("durationchange", updateDuration);
  video.addEventListener("loadedmetadata", updateDuration);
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
  });

  volume.addEventListener("input", () => {
    if (Number(volume.value) > 0) muted = false;
    applyVolume();
  });

  muteBtn.addEventListener("click", () => {
    muted = !video.muted;
    if (!muted && Number(volume.value) === 0) volume.value = "1";
    applyVolume();
  });

  fsBtn.addEventListener("click", toggleFullscreen);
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
    if (ev.code === "Space" || ev.key === " ") {
      ev.preventDefault();
      playPause();
    } else if (ev.key === "ArrowLeft") {
      ev.preventDefault();
      seekBy(-5);
    } else if (ev.key === "ArrowRight") {
      ev.preventDefault();
      seekBy(5);
    } else if (ev.key.toLowerCase() === "f") {
      ev.preventDefault();
      toggleFullscreen();
    }
  });

  document.addEventListener("fullscreenchange", () => {
    fsBtn.title = document.fullscreenElement ? "Sair da tela cheia (F)" : "Tela cheia (F)";
  });

  loadPersisted();
  renderList();
  resetView();
  updatePlayButton();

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
    }),
  };
})();
