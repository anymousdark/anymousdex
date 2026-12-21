/* Visualizador de imagens: abre pelo diálogo ou por caminho (painel Arquivos). */

(() => {
  const stage = document.getElementById("images-stage");
  const pathLabel = document.getElementById("img-path");
  const openBtn = document.getElementById("img-open");

  function show({ path, dataUrl, error } = {}) {
    if (error) {
      stage.innerHTML = `<span class="dim">erro: ${error}</span>`;
      return;
    }
    if (!dataUrl) return;
    stage.innerHTML = "";
    const img = document.createElement("img");
    img.src = dataUrl;
    img.alt = path || "imagem";
    stage.appendChild(img);
    pathLabel.textContent = path || "";
    pathLabel.title = path || "";
    if (window.AdexDesktop) AdexDesktop.openApp("images");
  }

  async function openDialog() {
    const res = await window.anymousdex.dialog.openImage();
    if (res) show(res);
  }

  async function openPath(path) {
    const res = await window.anymousdex.files.readImage(path);
    if (res) show(res);
  }

  openBtn.addEventListener("click", openDialog);

  window.AdexImages = { openDialog, openPath, show };
})();
