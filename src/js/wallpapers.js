/* Papéis de parede embutidos (SVG gerado, sem dependência de arquivos). */

window.ADEX_WALLPAPERS = [
  {
    id: "bloom",
    label: "Bloom",
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="1920" height="1080">
      <defs>
        <radialGradient id="a" cx="0.28" cy="0.32" r="0.62">
          <stop offset="0" stop-color="#3b82f6" stop-opacity="0.95"/>
          <stop offset="1" stop-color="#3b82f6" stop-opacity="0"/>
        </radialGradient>
        <radialGradient id="b" cx="0.76" cy="0.72" r="0.6">
          <stop offset="0" stop-color="#8b5cf6" stop-opacity="0.9"/>
          <stop offset="1" stop-color="#8b5cf6" stop-opacity="0"/>
        </radialGradient>
        <radialGradient id="c" cx="0.62" cy="0.18" r="0.5">
          <stop offset="0" stop-color="#22d3ee" stop-opacity="0.55"/>
          <stop offset="1" stop-color="#22d3ee" stop-opacity="0"/>
        </radialGradient>
      </defs>
      <rect width="1920" height="1080" fill="#0a1120"/>
      <rect width="1920" height="1080" fill="url(#a)"/>
      <rect width="1920" height="1080" fill="url(#b)"/>
      <rect width="1920" height="1080" fill="url(#c)"/>
      <circle cx="960" cy="540" r="320" fill="none" stroke="#93c5fd" stroke-opacity="0.12" stroke-width="1.5"/>
      <circle cx="960" cy="540" r="460" fill="none" stroke="#93c5fd" stroke-opacity="0.07" stroke-width="1"/>
    </svg>`,
  },
  {
    id: "aurora",
    label: "Aurora",
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="1920" height="1080">
      <defs>
        <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#06121a"/>
          <stop offset="1" stop-color="#0c2a26"/>
        </linearGradient>
        <linearGradient id="w1" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stop-color="#34d399" stop-opacity="0"/>
          <stop offset="0.5" stop-color="#34d399" stop-opacity="0.55"/>
          <stop offset="1" stop-color="#34d399" stop-opacity="0"/>
        </linearGradient>
        <linearGradient id="w2" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stop-color="#22d3ee" stop-opacity="0"/>
          <stop offset="0.55" stop-color="#22d3ee" stop-opacity="0.4"/>
          <stop offset="1" stop-color="#22d3ee" stop-opacity="0"/>
        </linearGradient>
        <filter id="blur"><feGaussianBlur stdDeviation="28"/></filter>
      </defs>
      <rect width="1920" height="1080" fill="url(#sky)"/>
      <g filter="url(#blur)">
        <path d="M-100 420 C 400 260, 900 560, 1400 320 S 1900 240, 2100 360 L 2100 640 C 1700 520, 1300 700, 900 560 S 200 640, -100 700 Z" fill="url(#w1)"/>
        <path d="M-100 620 C 300 480, 800 760, 1300 520 S 1800 460, 2100 560 L 2100 800 C 1600 700, 1200 880, 800 720 S 200 820, -100 860 Z" fill="url(#w2)"/>
      </g>
      <g fill="#e8fff9">
        <circle cx="320" cy="180" r="1.6" opacity="0.8"/><circle cx="720" cy="120" r="1.2" opacity="0.6"/>
        <circle cx="1180" cy="200" r="1.4" opacity="0.7"/><circle cx="1520" cy="110" r="1.1" opacity="0.5"/>
        <circle cx="1750" cy="260" r="1.5" opacity="0.7"/><circle cx="540" cy="300" r="1" opacity="0.4"/>
        <circle cx="980" cy="260" r="1" opacity="0.5"/><circle cx="1420" cy="330" r="1.2" opacity="0.5"/>
      </g>
      <path d="M0 940 L 260 760 L 520 940 Z" fill="#04141a" opacity="0.9"/>
      <path d="M360 940 L 700 690 L 1040 940 Z" fill="#05171f"/>
      <path d="M900 940 L 1300 730 L 1700 940 Z" fill="#04141a" opacity="0.85"/>
      <rect y="940" width="1920" height="140" fill="#030d12"/>
    </svg>`,
  },
  {
    id: "grid",
    label: "Grid",
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="1920" height="1080">
      <defs>
        <linearGradient id="bg" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#0b0716"/>
          <stop offset="0.55" stop-color="#1a0f33"/>
          <stop offset="1" stop-color="#2a1240"/>
        </linearGradient>
        <linearGradient id="sun" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#f472b6"/>
          <stop offset="1" stop-color="#7c3aed"/>
        </linearGradient>
        <linearGradient id="floor" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#2a1240"/>
          <stop offset="1" stop-color="#0b0716"/>
        </linearGradient>
      </defs>
      <rect width="1920" height="1080" fill="url(#bg)"/>
      <circle cx="960" cy="620" r="270" fill="url(#sun)" opacity="0.9"/>
      <rect y="620" width="1920" height="460" fill="url(#floor)"/>
      <g stroke="#f472b6" stroke-opacity="0.45" stroke-width="2">
        <path d="M-400 1080 L 960 620 M 2320 1080 L 960 620"/>
        <path d="M0 1080 L 960 620 M 1920 1080 L 960 620"/>
        <path d="M480 1080 L 960 620 M 1440 1080 L 960 620"/>
        <path d="M-200 1080 L 960 620" stroke-opacity="0.2"/>
        <path d="M2120 1080 L 960 620" stroke-opacity="0.2"/>
      </g>
      <g stroke="#f472b6" stroke-opacity="0.35" stroke-width="1.5">
        <path d="M0 680 L 1920 680"/>
        <path d="M0 760 L 1920 760"/>
        <path d="M0 860 L 1920 860"/>
        <path d="M0 990 L 1920 990"/>
      </g>
      <rect width="1920" height="620" fill="none"/>
    </svg>`,
  },
  {
    id: "nord",
    label: "Nord",
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="1920" height="1080">
      <defs>
        <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#2e3440"/>
          <stop offset="0.7" stop-color="#3b4252"/>
          <stop offset="1" stop-color="#434c5e"/>
        </linearGradient>
        <linearGradient id="m1" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#4c566a"/>
          <stop offset="1" stop-color="#2e3440"/>
        </linearGradient>
        <linearGradient id="m2" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#5e81ac"/>
          <stop offset="1" stop-color="#3b4252"/>
        </linearGradient>
      </defs>
      <rect width="1920" height="1080" fill="url(#sky)"/>
      <circle cx="1420" cy="260" r="70" fill="#eceff4" opacity="0.9"/>
      <circle cx="1420" cy="260" r="100" fill="#eceff4" opacity="0.08"/>
      <g fill="#d8dee9">
        <circle cx="260" cy="160" r="1.6" opacity="0.7"/><circle cx="620" cy="120" r="1.2" opacity="0.5"/>
        <circle cx="900" cy="220" r="1.4" opacity="0.6"/><circle cx="1120" cy="140" r="1" opacity="0.45"/>
        <circle cx="1720" cy="180" r="1.3" opacity="0.6"/><circle cx="480" cy="260" r="1" opacity="0.4"/>
      </g>
      <path d="M-60 900 L 420 520 L 760 760 L 1040 560 L 1380 860 L 1620 680 L 1980 920 L 1980 1080 L -60 1080 Z" fill="url(#m1)"/>
      <path d="M-60 1000 L 300 760 L 640 940 L 980 740 L 1320 980 L 1700 800 L 1980 1000 L 1980 1080 L -60 1080 Z" fill="url(#m2)" opacity="0.85"/>
      <rect y="1000" width="1920" height="80" fill="#242933"/>
    </svg>`,
  },
];

(() => {
  function toDataUrl(svg) {
    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg.replace(/\s+/g, " ").trim())}`;
  }

  function resolve(value) {
    if (!value) return null;
    if (value.startsWith("preset:")) {
      const preset = window.ADEX_WALLPAPERS.find((w) => w.id === value.slice(7));
      return preset ? toDataUrl(preset.svg) : null;
    }
    return value; // data URL de imagem escolhida pelo usuário
  }

  window.AdexWallpapers = { resolve, list: window.ADEX_WALLPAPERS };
})();
