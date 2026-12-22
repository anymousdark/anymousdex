/* Cronômetro com voltas. */

(() => {
  const $ = (id) => document.getElementById(id);
  const display = $("timer-display");
  const startBtn = $("timer-start");
  const resetBtn = $("timer-reset");
  const lapBtn = $("timer-lap");
  const lapsEl = $("timer-laps");

  let running = false;
  let startAt = 0;
  let elapsed = 0;
  let raf = null;
  let laps = [];

  const pad = (n) => String(n).padStart(2, "0");

  function fmt(ms) {
    const cs = Math.floor(ms / 10) % 100;
    const sec = Math.floor(ms / 1000) % 60;
    const min = Math.floor(ms / 60000) % 60;
    const hour = Math.floor(ms / 3600000) % 24;
    return `${pad(hour)}:${pad(min)}:${pad(sec)}.${pad(cs)}`;
  }

  const current = () => elapsed + (running ? performance.now() - startAt : 0);

  function render() {
    display.textContent = fmt(current());
    if (running) raf = requestAnimationFrame(render);
  }

  function toggle() {
    if (running) {
      elapsed += performance.now() - startAt;
      running = false;
      cancelAnimationFrame(raf);
      startBtn.textContent = "Iniciar";
      startBtn.classList.remove("running");
    } else {
      startAt = performance.now();
      running = true;
      startBtn.textContent = "Pausar";
      startBtn.classList.add("running");
      render();
    }
  }

  function renderLaps() {
    lapsEl.innerHTML = laps
      .map((t, i) => `<div class="timer-lap"><span>Volta ${laps.length - i}</span><b>${fmt(t)}</b></div>`)
      .join("");
  }

  function lap() {
    if (!running && !elapsed) return;
    laps.unshift(current());
    renderLaps();
  }

  function reset() {
    running = false;
    cancelAnimationFrame(raf);
    elapsed = 0;
    laps = [];
    display.textContent = fmt(0);
    startBtn.textContent = "Iniciar";
    startBtn.classList.remove("running");
    renderLaps();
  }

  startBtn.addEventListener("click", toggle);
  resetBtn.addEventListener("click", reset);
  lapBtn.addEventListener("click", lap);
  window.AdexTimer = { reset };
  reset();
})();
