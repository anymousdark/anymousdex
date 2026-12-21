/* Calendário mensal com navegação. */

(() => {
  const grid = document.getElementById("cal-grid");
  const title = document.getElementById("cal-title");
  const today = new Date();
  let view = new Date(today.getFullYear(), today.getMonth(), 1);

  function render() {
    const year = view.getFullYear();
    const month = view.getMonth();
    title.textContent = view
      .toLocaleDateString("pt-BR", { month: "long", year: "numeric" })
      .replace(/^./, (c) => c.toUpperCase());

    const firstWeekday = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    grid.innerHTML = "";
    for (let i = 0; i < firstWeekday; i++) {
      const empty = document.createElement("span");
      empty.className = "cal-day empty";
      grid.appendChild(empty);
    }
    for (let day = 1; day <= daysInMonth; day++) {
      const el = document.createElement("span");
      el.className = "cal-day";
      el.textContent = day;
      if (day === today.getDate() && month === today.getMonth() && year === today.getFullYear()) {
        el.classList.add("today");
      }
      grid.appendChild(el);
    }
  }

  document.getElementById("cal-prev").addEventListener("click", () => {
    view = new Date(view.getFullYear(), view.getMonth() - 1, 1);
    render();
  });
  document.getElementById("cal-next").addEventListener("click", () => {
    view = new Date(view.getFullYear(), view.getMonth() + 1, 1);
    render();
  });

  render();
})();
