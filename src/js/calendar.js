/* Calendário mensal com navegação e agenda de eventos persistente. */

(() => {
  const $ = (id) => document.getElementById(id);
  const KEY = "anymousdex-calendar-events-v1";
  const CHANGE_EVENT = "adex-calendar-changed";
  const DEFAULT_COLOR = "#0078d7";
  const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;
  const TIME_RE = /^\d{2}:\d{2}(:\d{2})?$/;
  const COLOR_RE = /^#[0-9a-fA-F]{6}$/;

  const pad = (n) => String(n).padStart(2, "0");
  const isoDay = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const startOfDay = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const capitalize = (s) => String(s).replace(/^./, (c) => c.toUpperCase());
  const uid = () => `ev-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  const colorOf = (ev) => (ev && COLOR_RE.test(String(ev.color || "")) ? ev.color : DEFAULT_COLOR);

  function parseDay(key) {
    if (!DAY_RE.test(String(key || ""))) return null;
    const [y, m, d] = key.split("-").map(Number);
    const date = new Date(y, m - 1, d);
    return date.getFullYear() === y && date.getMonth() === m - 1 && date.getDate() === d ? date : null;
  }

  function normalize(raw) {
    if (!raw || typeof raw !== "object" || !DAY_RE.test(String(raw.date || ""))) return null;
    const title = String(raw.title || "").trim().slice(0, 120);
    if (!title) return null;
    return {
      id: typeof raw.id === "string" && raw.id ? raw.id : uid(),
      title,
      date: raw.date,
      time: TIME_RE.test(String(raw.time || "")) ? String(raw.time).slice(0, 5) : "",
      color: COLOR_RE.test(String(raw.color || "")) ? raw.color : DEFAULT_COLOR,
      done: Boolean(raw.done),
      createdAt: Number(raw.createdAt) || Date.now(),
    };
  }

  function load() {
    try {
      const parsed = JSON.parse(localStorage.getItem(KEY) || "[]");
      return Array.isArray(parsed) ? parsed.map(normalize).filter(Boolean) : [];
    } catch (err) {
      return [];
    }
  }

  let items = load();

  function save() {
    try {
      localStorage.setItem(KEY, JSON.stringify(items));
    } catch (err) {
      /* armazenamento indisponível: mantém em memória */
    }
    document.dispatchEvent(new CustomEvent(CHANGE_EVENT));
  }

  const sortEvents = (list) =>
    list
      .slice()
      .sort((a, b) => (a.time || "").localeCompare(b.time || "") || a.title.localeCompare(b.title, "pt-BR"));

  const eventsFor = (dayKey) => sortEvents(items.filter((ev) => ev.date === dayKey));

  // ------------------------------------------------------------------ //
  // Interface do app (janela do calendário)
  // ------------------------------------------------------------------ //

  const grid = $("cal-grid");
  const title = $("cal-title");
  const agendaTitle = $("cal-agenda-title");
  const countEl = $("cal-event-count");
  const eventList = $("cal-events");
  const form = $("cal-form");
  const formHeading = $("cal-form-heading");
  const formTitle = $("cal-form-title");
  const formDate = $("cal-form-date");
  const formTime = $("cal-form-time");
  const formColor = $("cal-form-color");
  const formDoneWrap = $("cal-form-done-wrap");
  const formDone = $("cal-form-done");
  const newBtn = $("cal-new");
  const todayBtn = $("cal-today");
  const prevBtn = $("cal-prev");
  const nextBtn = $("cal-next");
  const cancelBtn = $("cal-form-cancel");

  let view = new Date();
  view = new Date(view.getFullYear(), view.getMonth(), 1);
  let selected = startOfDay(new Date());
  let editingId = null;

  function selectDay(dayKey) {
    const day = parseDay(dayKey);
    if (!day) return;
    selected = day;
    if (form && !form.hidden && !editingId && formDate) formDate.value = dayKey;
    render();
  }

  function startNewEvent(dayKey) {
    if (!grid || !form) return;
    if (dayKey) {
      const day = parseDay(dayKey);
      if (day) {
        selected = day;
        view = new Date(day.getFullYear(), day.getMonth(), 1);
      }
    }
    render();
    openForm(null);
    requestAnimationFrame(() => formTitle && formTitle.focus());
  }

  window.AdexCalendar = {
    KEY,
    CHANGE_EVENT,
    eventsFor: (dayKey) => eventsFor(dayKey).map((ev) => ({ ...ev })),
    hasEvents: (dayKey) => eventsFor(dayKey).length > 0,
    firstColor: (dayKey) => {
      const list = eventsFor(dayKey);
      return list.length ? colorOf(list[0]) : "";
    },
    startNewEvent,
  };

  if (!grid || !title) return;

  function render() {
    renderGrid();
    renderAgenda();
  }

  function renderGrid() {
    const year = view.getFullYear();
    const month = view.getMonth();
    title.textContent = capitalize(view.toLocaleDateString("pt-BR", { month: "long", year: "numeric" }));

    const firstWeekday = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const todayKey = isoDay(new Date());
    const selectedKey = isoDay(selected);

    const frag = document.createDocumentFragment();
    for (let i = 0; i < firstWeekday; i++) {
      const empty = document.createElement("span");
      empty.className = "cal-day empty";
      empty.setAttribute("aria-hidden", "true");
      frag.appendChild(empty);
    }
    for (let day = 1; day <= daysInMonth; day++) {
      const date = new Date(year, month, day);
      const key = isoDay(date);
      const dayEvents = eventsFor(key);
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "cal-day";
      btn.dataset.date = key;
      const label = capitalize(
        date.toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" })
      );
      btn.setAttribute(
        "aria-label",
        dayEvents.length ? `${label}, ${dayEvents.length} ${dayEvents.length === 1 ? "evento" : "eventos"}` : label
      );
      if (key === todayKey) btn.classList.add("today");
      if (key === selectedKey) btn.classList.add("selected");
      if (dayEvents.length) {
        btn.classList.add("has-events");
        btn.title = `${dayEvents.length} ${dayEvents.length === 1 ? "evento" : "eventos"}`;
      }
      const num = document.createElement("span");
      num.className = "cal-day-num";
      num.textContent = day;
      btn.appendChild(num);
      if (dayEvents.length) {
        const dot = document.createElement("span");
        dot.className = "cal-dot";
        dot.style.setProperty("--dot", colorOf(dayEvents[0]));
        dot.setAttribute("aria-hidden", "true");
        btn.appendChild(dot);
      }
      frag.appendChild(btn);
    }
    grid.innerHTML = "";
    grid.appendChild(frag);
  }

  function renderAgenda() {
    const key = isoDay(selected);
    const list = eventsFor(key);
    if (agendaTitle) {
      agendaTitle.textContent = capitalize(
        selected.toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" })
      );
    }
    if (countEl) {
      const done = list.filter((ev) => ev.done).length;
      countEl.textContent = !list.length
        ? "Nenhum evento"
        : `${list.length} ${list.length === 1 ? "evento" : "eventos"}${done ? ` · ${done} concluído${done === 1 ? "" : "s"}` : ""}`;
    }
    if (!eventList) return;

    eventList.innerHTML = "";
    if (!list.length) {
      eventList.innerHTML = `<div class="cal-empty">
        <svg class="ic"><use href="#icon-calendar"/></svg>
        <div><b>Nenhum evento neste dia</b><span>Use “Novo evento” para adicionar.</span></div>
      </div>`;
      return;
    }

    for (const ev of list) {
      const row = document.createElement("article");
      row.className = "cal-event" + (ev.done ? " done" : "");
      row.dataset.id = ev.id;
      row.style.setProperty("--ev-color", colorOf(ev));

      const check = document.createElement("input");
      check.type = "checkbox";
      check.className = "cal-event-done";
      check.checked = ev.done;
      check.title = ev.done ? "Marcar como pendente" : "Marcar como concluído";
      check.setAttribute("aria-label", `${check.title}: ${ev.title}`);
      check.addEventListener("change", () => toggleDone(ev.id));

      const main = document.createElement("div");
      main.className = "cal-event-main";
      const name = document.createElement("b");
      name.className = "cal-event-title";
      name.textContent = ev.title;
      const when = document.createElement("span");
      when.className = "cal-event-time";
      when.textContent = ev.time || "dia todo";
      main.append(name, when);

      const actions = document.createElement("div");
      actions.className = "cal-event-actions";
      const editBtn = document.createElement("button");
      editBtn.type = "button";
      editBtn.className = "cal-event-act";
      editBtn.textContent = "Editar";
      editBtn.title = "Editar evento";
      editBtn.setAttribute("aria-label", `Editar evento: ${ev.title}`);
      editBtn.addEventListener("click", () => openForm(ev));
      const delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.className = "cal-event-act danger";
      delBtn.innerHTML = '<svg class="ic"><use href="#icon-ui-close"/></svg>';
      delBtn.title = "Excluir evento";
      delBtn.setAttribute("aria-label", `Excluir evento: ${ev.title}`);
      delBtn.addEventListener("click", () => deleteEvent(ev.id));
      actions.append(editBtn, delBtn);

      row.append(check, main, actions);
      eventList.appendChild(row);
    }
  }

  function openForm(ev) {
    if (!form) return;
    editingId = ev ? ev.id : null;
    if (formHeading) formHeading.textContent = ev ? "Editar evento" : "Novo evento";
    formTitle.value = ev ? ev.title : "";
    formDate.value = ev ? ev.date : isoDay(selected);
    formTime.value = ev ? ev.time : "";
    formColor.value = ev ? colorOf(ev) : DEFAULT_COLOR;
    formDoneWrap.hidden = !ev;
    formDone.checked = ev ? Boolean(ev.done) : false;
    form.hidden = false;
    formTitle.focus();
    if (ev) formTitle.select();
  }

  function closeForm() {
    if (!form) return;
    form.hidden = true;
    editingId = null;
    formTitle.removeAttribute("aria-invalid");
  }

  function saveForm(ev) {
    ev.preventDefault();
    const titleValue = formTitle.value.trim();
    if (!titleValue) {
      formTitle.setAttribute("aria-invalid", "true");
      formTitle.focus();
      return;
    }
    formTitle.removeAttribute("aria-invalid");
    const date = parseDay(formDate.value) ? formDate.value : isoDay(selected);
    const time = TIME_RE.test(formTime.value) ? formTime.value.slice(0, 5) : "";
    const color = COLOR_RE.test(formColor.value) ? formColor.value : DEFAULT_COLOR;
    const done = !formDoneWrap.hidden && formDone.checked;

    if (editingId) {
      const target = items.find((it) => it.id === editingId);
      if (target) Object.assign(target, { title: titleValue, date, time, color, done });
    } else {
      items.push({ id: uid(), title: titleValue, date, time, color, done: false, createdAt: Date.now() });
    }
    const day = parseDay(date);
    if (day) {
      selected = day;
      view = new Date(day.getFullYear(), day.getMonth(), 1);
    }
    closeForm();
    save();
    render();
  }

  function toggleDone(id) {
    const target = items.find((it) => it.id === id);
    if (!target) return;
    target.done = !target.done;
    save();
    render();
  }

  function deleteEvent(id) {
    items = items.filter((it) => it.id !== id);
    if (editingId === id) closeForm();
    save();
    render();
  }

  function shiftMonth(delta) {
    view = new Date(view.getFullYear(), view.getMonth() + delta, 1);
    const now = new Date();
    if (selected.getFullYear() !== view.getFullYear() || selected.getMonth() !== view.getMonth()) {
      selected =
        now.getFullYear() === view.getFullYear() && now.getMonth() === view.getMonth()
          ? startOfDay(now)
          : new Date(view.getFullYear(), view.getMonth(), 1);
    }
    render();
  }

  grid.addEventListener("click", (ev) => {
    const btn = ev.target.closest(".cal-day[data-date]");
    if (btn) selectDay(btn.dataset.date);
  });
  if (prevBtn) prevBtn.addEventListener("click", () => shiftMonth(-1));
  if (nextBtn) nextBtn.addEventListener("click", () => shiftMonth(1));
  if (todayBtn) {
    todayBtn.addEventListener("click", () => {
      const now = new Date();
      selected = startOfDay(now);
      view = new Date(now.getFullYear(), now.getMonth(), 1);
      render();
    });
  }
  if (newBtn) newBtn.addEventListener("click", () => openForm(null));
  if (cancelBtn) cancelBtn.addEventListener("click", closeForm);
  form.addEventListener("submit", saveForm);
  form.addEventListener("keydown", (ev) => {
    if (ev.key === "Escape") {
      ev.preventDefault();
      ev.stopPropagation();
      closeForm();
    }
  });

  window.addEventListener("storage", (ev) => {
    if (ev.key !== KEY) return;
    items = load();
    render();
  });

  render();
})();
