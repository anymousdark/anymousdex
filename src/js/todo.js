/* Lista de tarefas com filtros e persistência. */

(() => {
  const $ = (id) => document.getElementById(id);
  const input = $("todo-input");
  const addBtn = $("todo-add");
  const list = $("todo-list");
  const count = $("todo-count");
  const clearBtn = $("todo-clear");
  const KEY = "anymousdex-todos";

  const escapeHtml = (value) =>
    String(value).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  let todos = [];
  try {
    todos = JSON.parse(localStorage.getItem(KEY) || "[]");
  } catch (err) {
    todos = [];
  }
  if (!Array.isArray(todos)) todos = [];
  let filter = "all";

  const save = () => localStorage.setItem(KEY, JSON.stringify(todos));

  function render() {
    list.innerHTML = "";
    const shown = todos.filter((t) => (filter === "all" ? true : filter === "active" ? !t.done : t.done));
    if (!shown.length) {
      list.innerHTML = `<div class="todo-empty">${todos.length ? "Nada por aqui neste filtro." : "Nenhuma tarefa ainda. Adicione a primeira!"}</div>`;
    }
    for (const todo of shown) {
      const row = document.createElement("div");
      row.className = "todo-row" + (todo.done ? " done" : "");
      row.innerHTML = `<label><input type="checkbox" ${todo.done ? "checked" : ""}><span>${escapeHtml(todo.text)}</span></label>
        <button class="todo-del" title="Remover"><svg class="ic"><use href="#icon-ui-close"/></svg></button>`;
      row.querySelector("input").addEventListener("change", () => {
        todo.done = !todo.done;
        save();
        render();
      });
      row.querySelector(".todo-del").addEventListener("click", () => {
        todos = todos.filter((t) => t !== todo);
        save();
        render();
      });
      list.appendChild(row);
    }
    const left = todos.filter((t) => !t.done).length;
    count.textContent = `${left} ${left === 1 ? "tarefa" : "tarefas"} pendente${left === 1 ? "" : "s"}`;
    clearBtn.disabled = !todos.some((t) => t.done);
  }

  function add() {
    const text = input.value.trim();
    if (!text) return;
    todos.unshift({ text, done: false, id: Date.now() });
    input.value = "";
    save();
    render();
    input.focus();
  }

  addBtn.addEventListener("click", add);
  input.addEventListener("keydown", (ev) => {
    ev.stopPropagation();
    if (ev.key === "Enter") add();
  });
  clearBtn.addEventListener("click", () => {
    todos = todos.filter((t) => !t.done);
    save();
    render();
  });
  for (const btn of document.querySelectorAll("[data-todo-filter]")) {
    btn.addEventListener("click", () => {
      filter = btn.dataset.todoFilter;
      for (const b of document.querySelectorAll("[data-todo-filter]")) b.classList.toggle("active", b === btn);
      render();
    });
  }

  window.AdexTodo = { render };
  render();
})();
