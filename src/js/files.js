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
          const result = await window.nordex.files.list(`${cwd.replace(/\/$/, "")}/${entry.name}`);
          if (result) render(result);
        });
      } else {
        li.addEventListener("click", () => {
          if (window.NordexEditor) {
            window.NordexEditor.openPath(`${cwd.replace(/\/$/, "")}/${entry.name}`);
          }
        });
      }
      list.appendChild(li);
    }
  }

  window.nordex.files.on((payload) => render(payload));

  window.NordexFiles = {
    get currentDir() {
      return currentDir;
    },
    render,
  };
})();
