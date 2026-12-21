/* Bloco de notas rápido com salvamento automático. */

(() => {
  const area = document.getElementById("notes-area");
  const status = document.getElementById("notes-status");
  const KEY = "anymousdex-notes";

  area.value = localStorage.getItem(KEY) || "";

  let timer = null;

  area.addEventListener("input", () => {
    status.textContent = "editando…";
    clearTimeout(timer);
    timer = setTimeout(() => {
      localStorage.setItem(KEY, area.value);
      status.textContent = `salvo ${new Date().toLocaleTimeString("pt-BR", { hour12: false })}`;
    }, 400);
  });

  if (area.value) status.textContent = "carregado";
})();
