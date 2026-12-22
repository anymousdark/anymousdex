/* Captura de tela: usa o IPC do processo principal e mostra a prévia. */

(() => {
  const $ = (id) => document.getElementById(id);
  const stage = $("shot-stage");
  const status = $("shot-status");
  const saveBtn = $("shot-save");
  let last = null;

  async function capture(delay = 0) {
    if (delay) {
      status.textContent = `Capturando em ${delay}s…`;
      await new Promise((resolve) => setTimeout(resolve, delay * 1000));
    }
    status.textContent = "Capturando…";
    try {
      const res = await window.anymousdex.system.screenshot();
      if (!res || !res.ok) {
        status.textContent = `Erro: ${(res && res.error) || "falha na captura"}`;
        return;
      }
      last = res;
      stage.innerHTML = "";
      const img = document.createElement("img");
      img.src = res.dataUrl;
      img.alt = "captura de tela";
      stage.appendChild(img);
      saveBtn.disabled = false;
      status.textContent = `Salvo em ${res.path}`;
    } catch (err) {
      status.textContent = `Erro: ${err.message}`;
    }
  }

  $("shot-capture").addEventListener("click", () => capture(0));
  $("shot-delay").addEventListener("click", () => capture(3));
  saveBtn.addEventListener("click", async () => {
    if (!last || !last.dataUrl) return;
    const res = await window.anymousdex.paint.saveImage(last.dataUrl);
    if (res && res.ok) status.textContent = `Salvo em ${res.path}`;
    else if (res && res.canceled) status.textContent = "Salvamento cancelado";
    else status.textContent = "Erro ao salvar";
  });

  window.AdexScreenshot = { capture };
})();
