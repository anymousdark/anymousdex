/* Navegador de arquivos: segue o diretório do terminal ativo. */

(() => {
  const list = document.getElementById("files-list");
  const pathEl = document.getElementById("files-path");

  let currentDir = null;

  function shorten(p) {
    if (!p) return "";
    // mostra apenas os 2 últimos segmentos pra caber no painel
    const parts = p.split("/").filter(Boolean);
    if (parts.length <= 2) return p;
    return "…/" + parts.slice(-2).join("/");
  }

  function render({ cwd, entries, error }) {
    currentDir = cwd;
    pathEl.textContent = shorten(cwd);
    pathEl.title = cwd;
    list.innerHTML = "";

    if (error) {
      const li = document.createElement("li");
      li.textContent = `[erro] ${error}`;
      list.appendChild(li);
      return;
    }

    for (const entry of entries) {
      const li = document.createElement("li");
      li.className = entry.dir ? "dir" : "file";
      li.innerHTML = `<span class="ficon">${entry.dir ? "▸" : "·"}</span><span class="fname"></span>`;
      li.querySelector(".fname").textContent = entry.name;
      if (entry.dir) {
        li.addEventListener("click", async () => {
          const result = await window.anymousdex.files.list(`${cwd.replace(/\/$/, "")}/${entry.name}`);
          if (result) render(result);
        });
      } else {
        li.addEventListener("click", () => {
          const full = `${cwd.replace(/\/$/, "")}/${entry.name}`;
          if (/\.(png|jpe?g|gif|webp|bmp|svg)$/i.test(entry.name) && window.AdexImages) {
            window.AdexImages.openPath(full);
          } else if (window.AdexEditor) {
            window.AdexEditor.openPath(full);
          }
        });
      }
      list.appendChild(li);
    }
  }

  window.anymousdex.files.on((payload) => render(payload));

  window.AdexFiles = {
    get currentDir() {
      return currentDir;
    },
    render,
  };
})();
