/* Clima: previsão do tempo real via Open-Meteo (API gratuita, sem chave). */

(() => {
  const $ = (id) => document.getElementById(id);

  const GEO_URL = "https://geocoding-api.open-meteo.com/v1/search";
  const FORECAST_URL = "https://api.open-meteo.com/v1/forecast";
  const CITY_KEY = "anymousdex-weather-city";
  const UNIT_KEY = "anymousdex-weather-unit";

  const DEFAULT_CITY = {
    name: "São Paulo",
    admin1: "São Paulo",
    country: "Brasil",
    latitude: -23.5505,
    longitude: -46.6333,
  };

  const els = {
    app: $("weather-app"),
    input: $("weather-city"),
    searchBtn: $("weather-search"),
    refreshBtn: $("weather-refresh"),
    unit: $("weather-unit"),
    results: $("weather-results"),
    status: $("weather-status"),
    content: $("weather-content"),
    place: $("weather-place"),
    icon: $("weather-icon"),
    temp: $("weather-temp"),
    cond: $("weather-cond"),
    updated: $("weather-updated"),
    feels: $("weather-feels"),
    humidity: $("weather-humidity"),
    wind: $("weather-wind"),
    precip: $("weather-precip"),
    hours: $("weather-hours"),
    daily: $("weather-daily"),
  };

  const state = {
    city: null, // { name, admin1, country, latitude, longitude }
    unit: "c", // "c" | "f"
    loading: false,
    error: null,
    data: null, // resposta bruta da previsão
    updatedAt: 0,
    searchQuery: "",
    searchResults: [],
    searchMessage: null,
    searching: false,
  };

  let loadSeq = 0;
  let searchSeq = 0;

  // ------------------------------------------------------------------ //
  // Persistência
  // ------------------------------------------------------------------ //

  function readCity() {
    try {
      const raw = JSON.parse(localStorage.getItem(CITY_KEY) || "null");
      if (
        raw &&
        typeof raw === "object" &&
        Number.isFinite(Number(raw.latitude)) &&
        Number.isFinite(Number(raw.longitude))
      ) {
        return {
          name: String(raw.name || DEFAULT_CITY.name),
          admin1: raw.admin1 ? String(raw.admin1) : "",
          country: raw.country ? String(raw.country) : "",
          latitude: Number(raw.latitude),
          longitude: Number(raw.longitude),
        };
      }
    } catch (err) {
      /* usa o padrão */
    }
    return { ...DEFAULT_CITY };
  }

  function saveCity(city) {
    try {
      localStorage.setItem(CITY_KEY, JSON.stringify(city));
    } catch (err) {
      /* ignora */
    }
  }

  function readUnit() {
    try {
      return localStorage.getItem(UNIT_KEY) === "f" ? "f" : "c";
    } catch (err) {
      return "c";
    }
  }

  function saveUnit(unit) {
    try {
      localStorage.setItem(UNIT_KEY, unit);
    } catch (err) {
      /* ignora */
    }
  }

  // ------------------------------------------------------------------ //
  // Códigos do tempo (WMO) e ícones
  // ------------------------------------------------------------------ //

  const WMO = {
    0: ["Céu limpo", "sun"],
    1: ["Predominantemente limpo", "partly"],
    2: ["Parcialmente nublado", "partly"],
    3: ["Nublado", "cloud"],
    45: ["Nevoeiro", "fog"],
    48: ["Nevoeiro com geada", "fog"],
    51: ["Garoa fraca", "drizzle"],
    53: ["Garoa", "drizzle"],
    55: ["Garoa forte", "drizzle"],
    56: ["Garoa congelante", "drizzle"],
    57: ["Garoa congelante forte", "drizzle"],
    61: ["Chuva fraca", "rain"],
    63: ["Chuva", "rain"],
    65: ["Chuva forte", "rain"],
    66: ["Chuva congelante", "rain"],
    67: ["Chuva congelante forte", "rain"],
    71: ["Neve fraca", "snow"],
    73: ["Neve", "snow"],
    75: ["Neve forte", "snow"],
    77: ["Grãos de neve", "snow"],
    80: ["Pancadas de chuva", "rain"],
    81: ["Pancadas de chuva", "rain"],
    82: ["Pancadas fortes de chuva", "rain"],
    85: ["Pancadas de neve", "snow"],
    86: ["Pancadas fortes de neve", "snow"],
    95: ["Trovoada", "thunder"],
    96: ["Trovoada com granizo", "thunder"],
    99: ["Trovoada com granizo", "thunder"],
  };

  function describe(code) {
    const found = WMO[Number(code)];
    if (found) return { label: found[0], kind: found[1] };
    return { label: "Condição desconhecida", kind: "cloud" };
  }

  function iconHtml(kind, cls) {
    return `<svg class="w-ic ${cls || ""}" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><use href="#icon-w-${kind}"/></svg>`;
  }

  const escapeHtml = (value) =>
    String(value).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  const round = (value) => (Number.isFinite(Number(value)) ? Math.round(Number(value)) : "--");

  // ------------------------------------------------------------------ //
  // Rede
  // ------------------------------------------------------------------ //

  async function fetchJson(url) {
    const res = await fetch(url, { cache: "no-store" });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res.json();
  }

  function forecastUrl(city) {
    const params = new URLSearchParams({
      latitude: String(city.latitude),
      longitude: String(city.longitude),
      current:
        "temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,weather_code,wind_speed_10m",
      daily: "weather_code,temperature_2m_max,temperature_2m_min",
      hourly: "temperature_2m,weather_code",
      timezone: "auto",
      forecast_days: "7",
    });
    if (state.unit === "f") params.set("temperature_unit", "fahrenheit");
    return `${FORECAST_URL}?${params.toString()}`;
  }

  const networkError = () =>
    typeof navigator !== "undefined" && navigator.onLine === false
      ? "Sem conexão com a internet. Verifique sua rede e tente novamente."
      : "Não foi possível conectar ao Open-Meteo. Verifique sua conexão e tente novamente.";

  // ------------------------------------------------------------------ //
  // Previsão
  // ------------------------------------------------------------------ //

  async function loadForecast() {
    if (!state.city) return null;
    const seq = ++loadSeq;
    state.loading = true;
    state.error = null;
    renderStatus();
    if (els.app) els.app.classList.add("loading");
    try {
      const data = await fetchJson(forecastUrl(state.city));
      if (seq !== loadSeq) return null;
      state.data = data;
      state.error = null;
      state.updatedAt = Date.now();
      state.loading = false;
      render();
      return data;
    } catch (err) {
      if (seq !== loadSeq) return null;
      state.data = null;
      state.error = networkError();
      state.loading = false;
      render();
      return null;
    } finally {
      if (seq === loadSeq && els.app) els.app.classList.remove("loading");
    }
  }

  function refresh() {
    return loadForecast();
  }

  // ------------------------------------------------------------------ //
  // Busca de cidade (geocoding)
  // ------------------------------------------------------------------ //

  async function search(city) {
    const query = String(city == null ? "" : city).trim();
    state.searchQuery = query;
    if (!query) {
      state.searchResults = [];
      state.searchMessage = "Digite o nome de uma cidade para buscar.";
      renderResults();
      return [];
    }
    const seq = ++searchSeq;
    state.searching = true;
    state.searchMessage = "Buscando cidades…";
    renderResults();
    try {
      const url = `${GEO_URL}?name=${encodeURIComponent(query)}&count=5&language=pt&format=json`;
      const data = await fetchJson(url);
      if (seq !== searchSeq) return [];
      const results = Array.isArray(data.results) ? data.results : [];
      state.searchResults = results.map((item) => ({
        name: String(item.name || ""),
        admin1: String(item.admin1 || ""),
        country: String(item.country || ""),
        latitude: Number(item.latitude),
        longitude: Number(item.longitude),
      }));
      state.searchMessage = state.searchResults.length
        ? null
        : `Nenhuma cidade encontrada para “${query}”.`;
      state.searching = false;
      renderResults();
      if (state.searchResults.length) applyCity(state.searchResults[0], false);
      return state.searchResults;
    } catch (err) {
      if (seq !== searchSeq) return [];
      state.searchResults = [];
      state.searching = false;
      state.searchMessage = "Não foi possível buscar cidades. Verifique sua conexão e tente novamente.";
      renderResults();
      return [];
    }
  }

  function applyCity(city, hideResults) {
    if (!city) return;
    state.city = {
      name: city.name,
      admin1: city.admin1 || "",
      country: city.country || "",
      latitude: Number(city.latitude),
      longitude: Number(city.longitude),
    };
    saveCity(state.city);
    if (els.input) els.input.value = state.city.name;
    renderPlace();
    if (hideResults) hideResultsList();
    return loadForecast();
  }

  // ------------------------------------------------------------------ //
  // Renderização
  // ------------------------------------------------------------------ //

  function renderStatus() {
    if (!els.status) return;
    let text = "";
    let kind = "";
    if (state.loading) {
      text = "Carregando previsão…";
    } else if (state.error) {
      text = state.error;
      kind = "error";
    }
    els.status.textContent = text;
    els.status.className = `weather-status${kind ? " " + kind : ""}${text ? "" : " hidden"}`;
  }

  function renderPlace() {
    if (!els.place) return;
    const city = state.city;
    if (!city) {
      els.place.textContent = "—";
      return;
    }
    const extra = [city.admin1 && city.admin1 !== city.name ? city.admin1 : "", city.country]
      .filter(Boolean)
      .join(", ");
    els.place.textContent = extra ? `${city.name}, ${extra}` : city.name;
  }

  function renderResults() {
    if (!els.results) return;
    const list = state.searchResults;
    if (list.length) {
      els.results.innerHTML = list
        .map(
          (item, i) => `<button class="weather-result" data-idx="${i}">
            <span class="wr-name">${escapeHtml(item.name)}</span>
            <span class="wr-sub">${escapeHtml([item.admin1, item.country].filter(Boolean).join(", "))}</span>
          </button>`
        )
        .join("");
      els.results.classList.remove("hidden");
      for (const btn of els.results.querySelectorAll(".weather-result")) {
        btn.addEventListener("click", () => {
          const item = state.searchResults[Number(btn.dataset.idx)];
          if (item) applyCity(item, true);
        });
      }
      return;
    }
    if (state.searchMessage) {
      els.results.innerHTML = `<div class="weather-noresult${state.searching ? " searching" : ""}">${escapeHtml(
        state.searchMessage
      )}</div>`;
      els.results.classList.remove("hidden");
      return;
    }
    hideResultsList();
  }

  function hideResultsList() {
    state.searchMessage = null;
    if (!els.results) return;
    els.results.classList.add("hidden");
    els.results.innerHTML = "";
  }

  function parseDay(iso) {
    const [y, m, d] = String(iso).split("-").map(Number);
    return new Date(y || 1970, (m || 1) - 1, d || 1);
  }

  function renderHours(data) {
    if (!els.hours) return;
    const hourly = data.hourly || {};
    const times = Array.isArray(hourly.time) ? hourly.time : [];
    if (!times.length) {
      els.hours.innerHTML = `<span class="dim">Sem dados por hora.</span>`;
      return;
    }
    const nowHour = String((data.current && data.current.time) || "").slice(0, 13);
    let start = times.findIndex((t) => String(t).slice(0, 13) >= nowHour);
    if (start < 0) start = 0;
    const items = [];
    for (let i = start; i < times.length && items.length < 8; i += 1) {
      const date = new Date(times[i]);
      if (Number.isNaN(date.getTime())) continue;
      const info = describe(hourly.weather_code ? hourly.weather_code[i] : null);
      const label = date.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
      items.push(`<div class="weather-hour" title="${escapeHtml(info.label)}">
        <span class="wh-time">${label}</span>
        ${iconHtml(info.kind, "wh-icon")}
        <span class="wh-temp">${round(hourly.temperature_2m ? hourly.temperature_2m[i] : null)}°</span>
      </div>`);
    }
    els.hours.innerHTML = items.join("") || `<span class="dim">Sem dados por hora.</span>`;
  }

  function renderDaily(data) {
    if (!els.daily) return;
    const daily = data.daily || {};
    const times = Array.isArray(daily.time) ? daily.time : [];
    if (!times.length) {
      els.daily.innerHTML = `<span class="dim">Sem previsão diária.</span>`;
      return;
    }
    els.daily.innerHTML = times
      .map((iso, i) => {
        const date = parseDay(iso);
        const label =
          i === 0
            ? "Hoje"
            : date.toLocaleDateString("pt-BR", { weekday: "short" }).replace(".", "");
        const info = describe(daily.weather_code ? daily.weather_code[i] : null);
        return `<div class="weather-day" title="${escapeHtml(info.label)}">
          <span class="wd-name">${escapeHtml(label)}</span>
          ${iconHtml(info.kind, "wd-icon")}
          <span class="wd-cond">${escapeHtml(info.label)}</span>
          <span class="wd-range"><span class="wd-min">${round(
            daily.temperature_2m_min ? daily.temperature_2m_min[i] : null
          )}°</span><span class="wd-max">${round(daily.temperature_2m_max ? daily.temperature_2m_max[i] : null)}°</span></span>
        </div>`;
      })
      .join("");
  }

  function render() {
    renderStatus();
    const data = state.data;
    if (els.app) els.app.classList.toggle("empty", !data);
    if (!data) {
      if (els.temp) els.temp.textContent = "--°";
      if (els.cond) els.cond.textContent = state.error ? "Sem dados" : "…";
      if (els.icon) els.icon.innerHTML = iconHtml("cloud");
      if (els.feels) els.feels.textContent = "--";
      if (els.humidity) els.humidity.textContent = "--";
      if (els.wind) els.wind.textContent = "--";
      if (els.precip) els.precip.textContent = "--";
      if (els.hours) els.hours.innerHTML = "";
      if (els.daily) els.daily.innerHTML = "";
      if (els.updated) els.updated.textContent = "";
      return;
    }
    const current = data.current || {};
    const info = describe(current.weather_code);
    if (els.icon) els.icon.innerHTML = iconHtml(info.kind);
    if (els.temp) els.temp.textContent = `${round(current.temperature_2m)}°`;
    if (els.cond) els.cond.textContent = info.label;
    if (els.feels) els.feels.textContent = `${round(current.apparent_temperature)}°`;
    if (els.humidity) els.humidity.textContent = `${round(current.relative_humidity_2m)}%`;
    if (els.wind) els.wind.textContent = `${round(current.wind_speed_10m)} km/h`;
    if (els.precip) els.precip.textContent = `${Number(current.precipitation || 0).toFixed(1)} mm`;
    if (els.updated) {
      const when = state.updatedAt
        ? new Date(state.updatedAt).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })
        : "";
      els.updated.textContent = when ? `Atualizado às ${when}` : "";
    }
    renderHours(data);
    renderDaily(data);
  }

  // ------------------------------------------------------------------ //
  // Unidade
  // ------------------------------------------------------------------ //

  function setUnit(unit) {
    const next = unit === "f" ? "f" : "c";
    if (els.unit) els.unit.value = next;
    if (state.unit === next) return Promise.resolve(state.data);
    state.unit = next;
    saveUnit(next);
    if (!state.city) return Promise.resolve(null);
    return loadForecast();
  }

  // ------------------------------------------------------------------ //
  // Eventos e inicialização
  // ------------------------------------------------------------------ //

  function runSearch() {
    const value = els.input ? els.input.value : "";
    return search(value);
  }

  function bind() {
    if (els.searchBtn) els.searchBtn.addEventListener("click", runSearch);
    if (els.refreshBtn) els.refreshBtn.addEventListener("click", () => refresh());
    if (els.unit) els.unit.addEventListener("change", () => setUnit(els.unit.value));
    if (els.input) {
      els.input.addEventListener("keydown", (ev) => {
        if (ev.key === "Enter") {
          ev.preventDefault();
          runSearch();
        }
      });
    }
  }

  function setupAutoLoad() {
    const winEl = document.querySelector('.win[data-app="weather"]');
    const stale = () => !state.data || Date.now() - state.updatedAt > 10 * 60 * 1000;
    if (!winEl) return;
    if (!winEl.hidden) {
      loadForecast();
      return;
    }
    const observer = new MutationObserver(() => {
      if (winEl.hidden) return;
      if (stale()) loadForecast();
    });
    observer.observe(winEl, { attributes: true, attributeFilter: ["hidden"] });
  }

  function init() {
    if (!els.app) return;
    state.city = readCity();
    state.unit = readUnit();
    if (els.input) els.input.value = state.city.name;
    if (els.unit) els.unit.value = state.unit;
    bind();
    renderPlace();
    renderResults();
    render();
    setupAutoLoad();
  }

  init();

  window.AdexWeather = {
    search,
    refresh,
    setUnit,
    select: (index) => {
      const item = state.searchResults[Number(index) || 0];
      return item ? applyCity(item, true) : null;
    },
    state,
  };
})();
