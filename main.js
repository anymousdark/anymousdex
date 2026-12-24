'use strict';

const { app, BrowserWindow, ipcMain, dialog, shell, screen, clipboard, session } = require('electron');
const { execFile, spawn } = require('child_process');
const path = require('path');
const { pathToFileURL } = require('url');
const os = require('os');
const fs = require('fs');
const crypto = require('crypto');

// Perfil isolado para testes (DEX_USER_DATA=/tmp/...), sem conflitar com a instância real.
if (process.env.DEX_USER_DATA) {
  app.setPath('userData', process.env.DEX_USER_DATA);
} else if (app.getName() !== 'Nordex') {
  // Migra os dados do nome antigo (Nordex) para o nome novo (AnymousDEX) uma única vez.
  try {
    const appData = app.getPath('appData');
    const oldDir = path.join(appData, 'Nordex');
    const newDir = app.getPath('userData');
    const oldStorage = path.join(oldDir, 'Local Storage');
    const newStorage = path.join(newDir, 'Local Storage');
    if (fs.existsSync(oldStorage) && !fs.existsSync(newStorage)) {
      fs.mkdirSync(newDir, { recursive: true });
      fs.cpSync(oldStorage, newStorage, { recursive: true });
    }
  } catch (err) {
    console.error('[anymousdex] migração de perfil falhou:', err.message);
  }
}

let si = null;
try {
  si = require('systeminformation');
} catch (err) {
  console.error('[anymousdex] systeminformation indisponível:', err.message);
}

let pty = null;
try {
  pty = require('node-pty');
} catch (err) {
  console.error('[anymousdex] node-pty indisponível:', err.message);
}

let mainWindow = null;
const sessions = new Map(); // sessionId -> pty process
let activeSessionId = null;

// ---------------------------------------------------------------------------
// Janela
// ---------------------------------------------------------------------------

// Modo interface (shell): ocupa a tela inteira como um desktop de verdade.
// Ative com --shell ou ANIMOUSDEX_SHELL=1; use --windowed para forçar janela.
const SHELL_MODE =
  (process.env.ANIMOUSDEX_SHELL === '1' || process.argv.includes('--shell')) &&
  !process.argv.includes('--windowed');

// Modo econômico: menos memória/GPU, só quando pedido (--low-memory).
// Na interface real deixamos a GPU ligada para as animações ficarem suaves.
const LOW_MEMORY =
  process.env.ANIMOUSDEX_LOW_MEMORY === '1' || process.argv.includes('--low-memory');

if (LOW_MEMORY) {
  app.disableHardwareAcceleration();
  app.commandLine.appendSwitch('js-flags', '--max-old-space-size=256');
}

// Caminhos passados na linha de comando (ex.: "anymousdex /home/user") para
// integrar com o gerenciador de arquivos padrão do sistema.
function shellArgPaths(argv = process.argv) {
  const selfDir = path.resolve(__dirname);
  const result = [];
  for (const arg of argv.slice(1)) {
    if (!arg || arg.startsWith('-')) continue;
    const resolved = path.resolve(arg);
    if (resolved === selfDir) continue;
    try {
      const stat = fs.statSync(resolved);
      result.push({ path: resolved, type: stat.isDirectory() ? 'dir' : 'file' });
    } catch (err) {
      /* não é um caminho */
    }
  }
  return result;
}

function createWindow() {
  const display = screen.getPrimaryDisplay();
  const bounds = display.bounds;
  const area = display.workAreaSize || bounds;
  // Em modo janela, nunca maior que a tela (evita barra de tarefas fora da área visível).
  const winW = Math.max(720, Math.min(1440, area.width - 24));
  const winH = Math.max(480, Math.min(900, area.height - 24));
  const shellOptions = SHELL_MODE
    ? {
        x: bounds.x,
        y: bounds.y,
        width: bounds.width,
        height: bounds.height,
        skipTaskbar: true,
        resizable: false,
        maximizable: false,
      }
    : {
        width: winW,
        height: winH,
        minWidth: Math.min(960, winW),
        minHeight: Math.min(600, winH),
        center: true,
        // O redimensionamento é todo feito pelas alças da interface (estilo Win10);
        // desligar o redimensionamento nativo evita que as bordas da janela do SO
        // "engulam" cliques nas alças quando uma janela está encostada na borda.
        resizable: false,
        maximizable: false,
      };

  mainWindow = new BrowserWindow({
    ...shellOptions,
    backgroundColor: '#0a2a52',
    frame: false,
    show: false,
    title: 'AnymousDEX',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
      webviewTag: true,
      spellcheck: false,
      additionalArguments: SHELL_MODE ? ['--adex-shell'] : [],
      backgroundThrottling: true,
    },
  });

  // Segurança do navegador embutido: webviews nunca ganham preload nem Node.
  mainWindow.webContents.on('will-attach-webview', (event, webPreferences, params) => {
    delete webPreferences.preload;
    webPreferences.nodeIntegration = false;
    webPreferences.contextIsolation = true;
    webPreferences.sandbox = true;
    if (!/^(https?:\/\/|about:blank)/i.test(params.src || '')) event.preventDefault();
  });

  if (SHELL_MODE) mainWindow.setMenuBarVisibility(false);
  mainWindow.loadFile(path.join(__dirname, 'src', 'index.html'));
  mainWindow.webContents.on('did-finish-load', () => {
    const target = shellArgPaths()[0];
    if (target) mainWindow.webContents.send('shell:open-path', target);
  });
  mainWindow.once('ready-to-show', () => {
    if (SHELL_MODE) {
      mainWindow.setBounds(bounds);
      // Garante que a interface cubra o monitor mesmo que o compositor
      // ignore o tamanho pedido (ex.: cage/Wayland). Na sessão labwc a
      // janela fica no tamanho da tela sem entrar em fullscreen, para os
      // apps externos poderem abrir por cima e serem gerenciados.
      if (process.env.ANIMOUSDEX_NO_FULLSCREEN !== '1') mainWindow.setFullScreen(true);
    }
    mainWindow.show();
  });

  // Modo de captura para testes visuais: DEX_SHOT=/caminho.png npm start
  if (process.env.DEX_SHOT) {
    mainWindow.webContents.once('did-finish-load', () => {
      setTimeout(async () => {
        try {
          if (process.env.DEX_EXEC || process.env.DEX_EXEC_FILE) {
            const code = process.env.DEX_EXEC_FILE
              ? fs.readFileSync(process.env.DEX_EXEC_FILE, 'utf8')
              : process.env.DEX_EXEC;
            const result = await mainWindow.webContents.executeJavaScript(code);
            if (result !== undefined) console.log('[DEX_EXEC]', result);
            await new Promise((resolve) => setTimeout(resolve, 1200));
          }
          const image = await mainWindow.webContents.capturePage();
          fs.writeFileSync(process.env.DEX_SHOT, image.toPNG());
        } catch (err) {
          console.error('[anymousdex] falha na captura:', err.message);
        }
        app.quit();
      }, 5000);
    });
  }

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

function runCmd(cmd, args, timeout = 2500, cwd = undefined) {
  return new Promise((resolve) => {
    execFile(cmd, args, { timeout, cwd }, (err, stdout, stderr) => {
      resolve({
        ok: !err,
        out: String(stdout || '').trim(),
        err: err ? String(stderr || err.message).trim() : '',
      });
    });
  });
}

async function hardwareStatus() {
  const hw = { volume: null, wifi: null, bluetooth: null, battery: null };

  const vol = await runCmd('wpctl', ['get-volume', '@DEFAULT_AUDIO_SINK@']);
  if (vol.ok) {
    const m = vol.out.match(/Volume:\s*([\d.]+)/);
    hw.volume = { percent: m ? Math.round(parseFloat(m[1]) * 100) : null, muted: /\bMUTED\b/.test(vol.out) };
  }

  const radio = await runCmd('nmcli', ['radio', 'wifi']);
  if (radio.ok) {
    const list = await runCmd('nmcli', ['-t', '-f', 'ACTIVE,SSID', 'dev', 'wifi']);
    const active = list.ok ? list.out.split('\n').find((l) => l.startsWith('yes:')) : null;
    hw.wifi = { enabled: radio.out.includes('enabled'), ssid: active ? active.slice(4) : null };
  }

  const bt = await runCmd('bluetoothctl', ['show']);
  if (bt.ok) hw.bluetooth = { enabled: /Powered:\s*yes/.test(bt.out) };

  try {
    const supplies = fs.readdirSync('/sys/class/power_supply');
    for (const name of supplies) {
      const base = path.join('/sys/class/power_supply', name);
      let type = '';
      try {
        type = fs.readFileSync(path.join(base, 'type'), 'utf8').trim();
      } catch (err) {
        continue;
      }
      if (type !== 'Battery') continue;
      const percent = parseInt(fs.readFileSync(path.join(base, 'capacity'), 'utf8'), 10);
      const stateText = fs.readFileSync(path.join(base, 'status'), 'utf8').trim();
      hw.battery = { percent, status: stateText, charging: /Charging|Full/.test(stateText) };
      break;
    }
  } catch (err) {
    /* sem bateria */
  }

  return hw;
}

const iconCache = new Map();

function resolveIconDataUrl(icon) {
  if (!icon) return null;
  if (iconCache.has(icon)) return iconCache.get(icon);
  const candidates = [];
  if (path.isAbsolute(icon)) {
    candidates.push(icon);
  } else {
    const bases = [
      '/usr/share/icons/hicolor/48x48/apps',
      '/usr/share/icons/hicolor/64x64/apps',
      '/usr/share/icons/hicolor/128x128/apps',
      '/usr/share/icons/hicolor/scalable/apps',
      '/usr/share/icons/Adwaita/48x48/apps',
      '/usr/share/icons/Adwaita/scalable/apps',
      '/usr/share/pixmaps',
    ];
    for (const base of bases) {
      for (const ext of ['.png', '.svg']) candidates.push(path.join(base, icon + ext));
    }
  }
  let result = null;
  for (const file of candidates) {
    try {
      const stat = fs.statSync(file);
      if (!stat.isFile() || stat.size > 512 * 1024) continue;
      const ext = path.extname(file).toLowerCase();
      const mime = ext === '.svg' ? 'image/svg+xml' : ext === '.png' ? 'image/png' : ext === '.jpg' || ext === '.jpeg' ? 'image/jpeg' : null;
      if (!mime) continue;
      result = `data:${mime};base64,${fs.readFileSync(file).toString('base64')}`;
      break;
    } catch (err) {
      /* tenta o próximo */
    }
  }
  iconCache.set(icon, result);
  return result;
}

async function listSystemApps() {
  const dirs = [
    '/usr/share/applications',
    '/usr/local/share/applications',
    path.join(os.homedir(), '.local/share/applications'),
  ];
  const seen = new Set();
  const apps = [];
  for (const dir of dirs) {
    let files = [];
    try {
      files = fs.readdirSync(dir).filter((f) => f.endsWith('.desktop'));
    } catch (err) {
      continue;
    }
    for (const file of files) {
      const full = path.join(dir, file);
      let text = '';
      try {
        text = fs.readFileSync(full, 'utf8');
      } catch (err) {
        continue;
      }
      const section = text.match(/\[Desktop Entry\]([\s\S]*?)(?:\n\[|$)/);
      const body = section ? section[1] : text;
      const get = (key) => {
        const m = body.match(new RegExp('^' + key + '=(.*)$', 'm'));
        return m ? m[1].trim() : '';
      };
      if (get('Type') !== 'Application') continue;
      if (get('NoDisplay') === 'true') continue;
      if (file === 'anymousdex.desktop') continue;
      const name = get('Name');
      const exec = get('Exec');
      if (!name || !exec) continue;
      if (seen.has(name.toLowerCase())) continue;
      seen.add(name.toLowerCase());
      apps.push({
        name,
        exec,
        file: full,
        terminal: get('Terminal') === 'true',
        iconUrl: resolveIconDataUrl(get('Icon')),
      });
      if (apps.length >= 300) break;
    }
  }
  apps.sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
  return apps;
}

// ---------------------------------------------------------------------------
// Pacotes de ícones do sistema (/usr/share/icons, ~/.local/share/icons)
// ---------------------------------------------------------------------------

// Chave interna (src/js/icons-data.js e apps dinâmicos) -> nomes freedesktop
// equivalentes, em ordem de preferência. Derivado das chaves reais do tema
// embutido (assets/icons/win10/manifest.json).
const ICON_KEY_FREEDESKTOP = {
  browser: ['internet-web-browser', 'web-browser', 'firefox', 'org.mozilla.firefox'],
  calc: ['accessories-calculator', 'calculator', 'org.gnome.Calculator'],
  calendar: ['x-office-calendar', 'calendar'],
  computer: ['computer'],
  desktop: ['user-desktop', 'desktop'],
  documents: ['folder-documents', 'x-office-document'],
  downloads: ['folder-downloads', 'folder-download'],
  editor: ['text-editor', 'accessories-text-editor', 'org.gnome.TextEditor', 'gedit'],
  files: ['system-file-manager', 'org.gnome.Nautilus'],
  folder: ['folder'],
  home: ['user-home', 'go-home'],
  images: ['image-x-generic', 'folder-pictures'],
  'mime-archive': ['application-x-compress', 'package-x-generic'],
  'mime-audio': ['audio-x-generic'],
  'mime-code': ['text-x-code', 'text-x-generic'],
  'mime-doc': ['application-msword', 'text-x-generic'],
  'mime-exec': ['application-x-executable'],
  'mime-generic': ['application-x-generic', 'text-x-generic'],
  'mime-html': ['text-html'],
  'mime-image': ['image-x-generic'],
  'mime-pdf': ['application-pdf'],
  'mime-sheet': ['application-vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'application-x-spreadsheet', 'text-x-generic'],
  'mime-text': ['text-x-generic'],
  'mime-video': ['video-x-generic'],
  monitor: ['system-monitor', 'utilities-system-monitor', 'org.gnome.SystemMonitor'],
  music: ['folder-music', 'audio-x-generic'],
  network: ['network-wired', 'network-server'],
  notes: ['accessories-text-editor', 'text-editor'],
  pictures: ['folder-pictures'],
  remote: ['network-remote'],
  settings: ['preferences-system', 'org.gnome.ControlCenter'],
  terminal: ['utilities-terminal', 'terminal', 'org.gnome.Terminal', 'konsole'],
  trash: ['user-trash'],
  videos: ['folder-videos', 'video-x-generic'],
  // Apps dinâmicos do desktop.js (sem chave própria no tema embutido):
  media: ['multimedia-player', 'video-x-generic', 'audio-x-generic'],
  timer: ['alarm-clock', 'preferences-system-time'],
  todo: ['x-office-calendar', 'task-due'],
  weather: ['weather-clear', 'weather-few-clouds'],
  screenshot: ['accessories-screenshot', 'org.gnome.Screenshot'],
  mines: ['applications-games'],
};

const ICON_FILE_EXTS = ['.png', '.svg', '.xpm'];

function iconThemeBases() {
  const bases = [];
  const dataHome = process.env.XDG_DATA_HOME || path.join(os.homedir(), '.local', 'share');
  bases.push(path.join(dataHome, 'icons'));
  bases.push('/usr/local/share/icons');
  const dataDirs = (process.env.XDG_DATA_DIRS || '/usr/local/share:/usr/share').split(':').filter(Boolean);
  for (const dir of dataDirs) bases.push(path.join(dir, 'icons'));
  if (!bases.includes('/usr/share/icons')) bases.push('/usr/share/icons');
  return [...new Set(bases)];
}

function parseIconThemeFile(themeDir) {
  const info = { name: '', inherits: [], directories: [], sizes: new Map() };
  let text = '';
  try {
    text = fs.readFileSync(path.join(themeDir, 'index.theme'), 'utf8');
  } catch (err) {
    return info;
  }
  let section = '';
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const sec = line.match(/^\[(.*)\]$/);
    if (sec) {
      section = sec[1].trim();
      if (!info.sizes.has(section)) info.sizes.set(section, {});
      continue;
    }
    const eq = line.indexOf('=');
    if (eq === -1) continue;
    const key = line.slice(0, eq).trim();
    const val = line.slice(eq + 1).trim();
    if (section === 'Icon Theme') {
      if (key === 'Name') info.name = val;
      else if (key === 'Inherits') info.inherits = val.split(',').map((s) => s.trim()).filter(Boolean);
      else if (key === 'Directories') info.directories = val.split(',').map((s) => s.trim()).filter(Boolean);
    } else if (section) {
      info.sizes.get(section)[key] = val;
    }
  }
  return info;
}

function isIconThemeDir(dir) {
  try {
    if (fs.existsSync(path.join(dir, 'index.theme'))) return true;
  } catch (err) {
    /* segue para a verificação por subpastas */
  }
  let entries = [];
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch (err) {
    return false;
  }
  return entries.some((ent) => {
    const looksSized =
      /^\d+x\d+(@\d+x?)?$/.test(ent.name) ||
      ent.name === 'scalable' ||
      /^(apps|places|mimetypes|devices|actions|categories|status|emblems|emotes|stock)$/.test(ent.name);
    if (!looksSized) return false;
    try {
      return fs.statSync(path.join(dir, ent.name)).isDirectory();
    } catch (err) {
      return false;
    }
  });
}

function listIconThemes() {
  const byName = new Map();
  const seenReal = new Set();
  for (const base of iconThemeBases()) {
    let entries = [];
    try {
      entries = fs.readdirSync(base, { withFileTypes: true });
    } catch (err) {
      continue;
    }
    entries.sort((a, b) => a.name.localeCompare(b.name));
    for (const ent of entries) {
      if (byName.has(ent.name)) continue; // a base do utilizador vence (ordem freedesktop)
      const dir = path.join(base, ent.name);
      let stat = null;
      try {
        stat = fs.statSync(dir);
      } catch (err) {
        continue;
      }
      if (!stat.isDirectory() || !isIconThemeDir(dir)) continue;
      let real = dir;
      try {
        real = fs.realpathSync(dir);
      } catch (err) {
        /* mantém o caminho direto */
      }
      if (seenReal.has(real)) continue;
      seenReal.add(real);
      const info = parseIconThemeFile(dir);
      byName.set(ent.name, { name: ent.name, displayName: info.name || ent.name, path: dir });
    }
  }
  return [...byName.values()].sort(
    (a, b) => a.displayName.localeCompare(b.displayName, 'pt-BR') || a.name.localeCompare(b.name)
  );
}

function resolveIconThemeDir(theme) {
  if (typeof theme !== 'string' || !theme.trim()) return null;
  const value = theme.trim();
  if (path.isAbsolute(value)) {
    const resolved = path.resolve(value);
    const inside = iconThemeBases().some((base) => {
      const root = path.resolve(base);
      return resolved === root || resolved.startsWith(root + path.sep);
    });
    if (!inside) return null;
    try {
      return fs.statSync(resolved).isDirectory() ? resolved : null;
    } catch (err) {
      return null;
    }
  }
  if (value.includes('/') || value.includes('\\')) return null;
  for (const base of iconThemeBases()) {
    const dir = path.join(base, value);
    try {
      if (fs.statSync(dir).isDirectory()) return dir;
    } catch (err) {
      /* tenta a próxima base */
    }
  }
  return null;
}

function iconThemeChain(themeDir) {
  const chain = [];
  const seen = new Set();
  const queue = [themeDir];
  const realOf = (dir) => {
    try {
      return fs.realpathSync(dir);
    } catch (err) {
      return dir;
    }
  };
  while (queue.length && chain.length < 12) {
    const dir = queue.shift();
    const real = realOf(dir);
    if (seen.has(real)) continue;
    seen.add(real);
    chain.push(dir);
    for (const parentName of parseIconThemeFile(dir).inherits) {
      const parent = resolveIconThemeDir(parentName);
      if (parent) queue.push(parent);
    }
  }
  const hicolor = resolveIconThemeDir('hicolor');
  if (hicolor && !seen.has(realOf(hicolor))) chain.push(hicolor);
  return chain;
}

function dirIconMeta(info, relDir) {
  const fromIndex = relDir ? info.sizes.get(relDir) : null;
  const first = relDir ? relDir.split('/')[0] : '';
  let size = fromIndex ? parseInt(fromIndex.Size, 10) : NaN;
  let scale = fromIndex ? parseInt(fromIndex.Scale, 10) : NaN;
  const type = fromIndex ? String(fromIndex.Type || '').toLowerCase() : '';
  if (!Number.isFinite(scale) || scale < 1) {
    const sm = first.match(/@(\d+)x?$/) || (relDir ? relDir.match(/@(\d+)x?(?:\/|$)/) : null);
    scale = sm ? parseInt(sm[1], 10) : 1;
  }
  const scalable = type === 'scalable' || first.startsWith('scalable');
  if (!Number.isFinite(size) || size <= 0) {
    const zm = first.match(/^(\d+)x\d+/);
    size = scalable ? 256 : zm ? parseInt(zm[1], 10) : 48;
  }
  if (scalable) size = Math.max(size, 256);
  return { size, scale, symbolic: relDir.split('/').includes('symbolic') };
}

function collectIconFiles(dir, rel, depth, info, wanted, byName) {
  let entries = [];
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch (err) {
    return;
  }
  for (const ent of entries) {
    const full = path.join(dir, ent.name);
    let isDir = ent.isDirectory();
    let isFile = ent.isFile();
    if (ent.isSymbolicLink()) {
      try {
        const stat = fs.statSync(full);
        isDir = stat.isDirectory();
        isFile = stat.isFile();
      } catch (err) {
        continue; // link quebrado: ignora em vez de entregar um <img> morto
      }
    }
    const relPath = rel ? `${rel}/${ent.name}` : ent.name;
    if (isDir) {
      if (ent.name !== 'cursors' && depth < 3) collectIconFiles(full, relPath, depth + 1, info, wanted, byName);
      continue;
    }
    if (!isFile) continue;
    const ext = path.extname(ent.name).toLowerCase();
    if (!ICON_FILE_EXTS.includes(ext)) continue;
    const baseName = ent.name.slice(0, ent.name.length - ext.length);
    if (!wanted.has(baseName)) continue;
    const meta = dirIconMeta(info, rel);
    if (!byName.has(baseName)) byName.set(baseName, []);
    byName.get(baseName).push({ size: meta.size, scale: meta.scale, symbolic: meta.symbolic, file: full });
  }
}

function resolveSystemIconFiles(themeDir) {
  const wanted = new Set();
  for (const names of Object.values(ICON_KEY_FREEDESKTOP)) {
    for (const name of names) wanted.add(name);
  }
  const byName = new Map();
  for (const dir of iconThemeChain(themeDir)) {
    collectIconFiles(dir, '', 0, parseIconThemeFile(dir), wanted, byName);
  }
  const files = {};
  for (const [key, names] of Object.entries(ICON_KEY_FREEDESKTOP)) {
    for (const name of names) {
      const candidates = byName.get(name);
      if (!candidates || !candidates.length) continue;
      let pool = candidates.filter((c) => !c.symbolic);
      if (!pool.length) pool = candidates;
      const seenSize = new Set();
      const picked = [];
      for (const cand of pool) {
        const dedupeKey = `${cand.size}@${cand.scale}`;
        if (seenSize.has(dedupeKey)) continue;
        seenSize.add(dedupeKey);
        picked.push({ size: cand.size, scale: cand.scale, url: pathToFileURL(cand.file).href });
      }
      picked.sort((a, b) => a.size - b.size || a.scale - b.scale);
      if (picked.length) {
        files[key] = picked.map(({ size, url }) => ({ size, url }));
        break;
      }
    }
  }
  return files;
}

// ---------------------------------------------------------------------------
// Histórico da área de transferência (estilo Win+V, somente em memória)
// ---------------------------------------------------------------------------

const CLIP_MAX_ITEMS = 25;
const CLIP_MAX_CHARS = 100 * 1024; // ~100 KB por item
const CLIP_POLL_MS = 700;

let clipHistory = []; // [{ id, text, time }] — mais recente primeiro
let clipNextId = 1;
let clipLastText = null;
let clipPolling = false;

function notifyClipboardChanged() {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('clipboard:changed');
  }
}

function pushClipboardText(raw) {
  if (typeof raw !== 'string') return;
  if (!raw.trim()) return;
  const text = raw.length > CLIP_MAX_CHARS ? raw.slice(0, CLIP_MAX_CHARS) : raw;
  if (clipHistory.length && clipHistory[0].text === text) return;
  // Duplicado: sai do meio da lista e volta para o topo.
  clipHistory = clipHistory.filter((item) => item.text !== text);
  clipHistory.unshift({ id: clipNextId++, text, time: Date.now() });
  if (clipHistory.length > CLIP_MAX_ITEMS) clipHistory.length = CLIP_MAX_ITEMS;
  notifyClipboardChanged();
}

// O clipboard do Electron 45 é assíncrono (Promises); evita leituras concorrentes.
async function pollClipboard() {
  if (clipPolling) return;
  clipPolling = true;
  try {
    const text = await clipboard.readText();
    if (typeof text !== 'string') return;
    if (text === clipLastText) return;
    clipLastText = text;
    pushClipboardText(text);
  } catch (err) {
    // sem dono da seleção ou sem servidor gráfico: tenta de novo depois
  } finally {
    clipPolling = false;
  }
}

function registerClipboardIpc() {
  ipcMain.handle('clipboard:list', () => clipHistory.map(({ id, text, time }) => ({ id, text, time })));

  ipcMain.handle('clipboard:copy', async (event, id) => {
    const item = clipHistory.find((it) => it.id === Number(id));
    if (!item) return { ok: false };
    await clipboard.writeText(item.text);
    clipLastText = item.text;
    clipHistory = clipHistory.filter((it) => it !== item);
    item.time = Date.now();
    clipHistory.unshift(item);
    notifyClipboardChanged();
    return { ok: true };
  });

  ipcMain.handle('clipboard:remove', (event, id) => {
    const n = Number(id);
    const before = clipHistory.length;
    clipHistory = clipHistory.filter((it) => it.id !== n);
    if (clipHistory.length !== before) notifyClipboardChanged();
    return { ok: true };
  });

  ipcMain.handle('clipboard:clear', () => {
    clipHistory = [];
    notifyClipboardChanged();
    return { ok: true };
  });

  // Leitura/escrita direta usada pelo terminal (copiar/colar).
  ipcMain.handle('clipboard:read-text', async () => {
    try {
      return (await clipboard.readText()) || '';
    } catch (err) {
      return '';
    }
  });

  ipcMain.handle('clipboard:write-text', async (event, text) => {
    try {
      await clipboard.writeText(String(text ?? ''));
      return { ok: true };
    } catch (err) {
      return { ok: false, error: err.message };
    }
  });

  setInterval(pollClipboard, CLIP_POLL_MS);
  pollClipboard();
}

function registerWindowIpc() {
  ipcMain.handle('sys:hardware', () => hardwareStatus());

  ipcMain.handle('sys:volume', async (event, { action, value } = {}) => {
    if (action === 'mute') {
      await runCmd('wpctl', ['set-mute', '@DEFAULT_AUDIO_SINK@', 'toggle']);
    } else if (action === 'up' || action === 'down') {
      const cur = await runCmd('wpctl', ['get-volume', '@DEFAULT_AUDIO_SINK@']);
      const m = cur.out.match(/Volume:\s*([\d.]+)/);
      const base = m ? parseFloat(m[1]) : 0.5;
      const v = Math.max(0, Math.min(1, base + (action === 'up' ? 0.05 : -0.05)));
      await runCmd('wpctl', ['set-volume', '@DEFAULT_AUDIO_SINK@', v.toFixed(2)]);
    } else if (action === 'set' && Number.isFinite(Number(value))) {
      const v = Math.max(0, Math.min(1, Number(value)));
      await runCmd('wpctl', ['set-volume', '@DEFAULT_AUDIO_SINK@', v.toFixed(2)]);
    }
    const cur = await runCmd('wpctl', ['get-volume', '@DEFAULT_AUDIO_SINK@']);
    const m = cur.out.match(/Volume:\s*([\d.]+)/);
    return { percent: m ? Math.round(parseFloat(m[1]) * 100) : null, muted: /\bMUTED\b/.test(cur.out) };
  });

  ipcMain.handle('sys:apps', () => listSystemApps());

  ipcMain.handle('icons:list-themes', () => listIconThemes());

  ipcMain.handle('icons:theme-files', (event, theme) => {
    const dir = resolveIconThemeDir(theme);
    if (!dir) return { error: 'tema de ícones inválido', files: {} };
    const info = parseIconThemeFile(dir);
    return {
      name: path.basename(dir),
      displayName: info.name || path.basename(dir),
      path: dir,
      files: resolveSystemIconFiles(dir),
    };
  });

  ipcMain.handle('sys:version', () => app.getVersion());

  // Autenticação real pelo PAM via pamtester (usa um PTY porque o PAM exige terminal).
  ipcMain.handle('auth:check', (event, password) => {
    if (typeof password !== 'string' || !password) return { ok: false, error: 'senha vazia' };
    if (!pty) return { ok: false, error: 'autenticação indisponível (node-pty não carregou)' };
    let username = '';
    try {
      username = os.userInfo().username;
    } catch (err) {
      username = os.homedir().split(path.sep).filter(Boolean).pop() || '';
    }
    return new Promise((resolve) => {
      let done = false;
      let sent = false;
      let output = '';
      const finish = (result) => {
        if (done) return;
        done = true;
        clearTimeout(timer);
        try {
          proc.kill();
        } catch (err) {
          /* já saiu */
        }
        resolve(result);
      };
      let proc;
      try {
        proc = pty.spawn('pamtester', ['login', username, 'authenticate'], {
          name: 'xterm',
          cols: 80,
          rows: 24,
          env: { ...process.env, TERM: 'xterm' },
        });
      } catch (err) {
        resolve({ ok: false, error: err.message });
        return;
      }
      const timer = setTimeout(() => finish({ ok: false, error: 'tempo esgotado' }), 8000);
      proc.onData((data) => {
        output += data;
        if (!sent && /password/i.test(output)) {
          sent = true;
          proc.write(password + '\r');
        }
        if (/authentication failure|falha/i.test(output)) {
          finish({ ok: false, error: 'senha incorreta' });
        }
      });
      proc.onExit(({ exitCode }) => {
        finish(exitCode === 0 ? { ok: true } : { ok: false, error: 'senha incorreta' });
      });
    });
  });

  // Sessão gráfica atual (X11/Wayland) para as Configurações.
  ipcMain.handle('sys:session', () => {
    const ozoneArg = process.argv.find((arg) => arg.startsWith('--ozone-platform='));
    return {
      sessionType: process.env.XDG_SESSION_TYPE || '',
      display: process.env.DISPLAY || '',
      wayland: process.env.WAYLAND_DISPLAY || '',
      desktop: process.env.XDG_CURRENT_DESKTOP || '',
      ozone: ozoneArg ? ozoneArg.split('=')[1] : '',
    };
  });

  // Uso de memória do próprio AnymousDEX (soma dos processos do app).
  ipcMain.handle('sys:app-metrics', () => {
    try {
      const metrics = app.getAppMetrics();
      let memoryKB = 0;
      for (const m of metrics) memoryKB += (m.memory && m.memory.workingSetSize) || 0;
      return { processes: metrics.length, memoryKB };
    } catch (err) {
      return { error: err.message };
    }
  });

  ipcMain.handle('shell:screenshot', async () => {
    if (!mainWindow) return { error: 'janela indisponível' };
    try {
      const image = await mainWindow.webContents.capturePage();
      const dir = path.join(os.homedir(), 'Imagens');
      fs.mkdirSync(dir, { recursive: true });
      const now = new Date();
      const pad = (v) => String(v).padStart(2, '0');
      const name = `AnymousDEX-${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}.png`;
      const file = path.join(dir, name);
      const png = image.toPNG();
      fs.writeFileSync(file, png);
      return { ok: true, path: file, dataUrl: `data:image/png;base64,${png.toString('base64')}` };
    } catch (err) {
      return { error: err.message };
    }
  });

  ipcMain.handle('sys:kill-process', async (event, pid) => {
    const id = Number(pid);
    if (!Number.isInteger(id) || id <= 1) return { error: 'PID inválido' };
    const own = new Set(app.getAppMetrics().map((m) => m.pid));
    if (own.has(id)) return { error: 'não é possível finalizar o próprio AnymousDEX' };
    const answer = await dialog.showMessageBox(mainWindow, {
      type: 'warning',
      buttons: ['Cancelar', 'Finalizar'],
      defaultId: 0,
      cancelId: 0,
      title: 'Monitor do Sistema',
      message: `Finalizar o processo ${id}?`,
      detail: 'O processo será encerrado (SIGTERM).',
    });
    if (answer.response !== 1) return { canceled: true };
    try {
      process.kill(id, 'SIGTERM');
      return { ok: true };
    } catch (err) {
      return { error: err.message };
    }
  });

  ipcMain.handle('sys:proc-details', (event, pid) => processDetails(pid));

  ipcMain.handle('sys:proc-suspend', (event, pid, suspend) => {
    const target = checkProcessTarget(pid, suspend ? 'suspender' : 'continuar');
    if (target.error) return target;
    try {
      process.kill(target.pid, suspend ? 'SIGSTOP' : 'SIGCONT');
      return { ok: true, suspended: Boolean(suspend) };
    } catch (err) {
      return { error: `não foi possível ${suspend ? 'suspender' : 'continuar'} o processo: ${err.message}` };
    }
  });

  ipcMain.handle('sys:proc-priority', async (event, pid, nice) => {
    const id = validPid(pid);
    const value = Number(nice);
    if (!id) return { error: 'PID inválido' };
    if (!Number.isInteger(value) || value < -20 || value > 19) return { error: 'prioridade inválida' };
    const target = checkProcessTarget(id, 'alterar a prioridade de');
    if (target.error) return target;
    const label = value <= -5 ? 'Alta' : value >= 10 ? 'Baixa' : 'Normal';
    try {
      os.setPriority(target.pid, value);
      return { ok: true, nice: value, label };
    } catch (err) {
      // O Node embrulha erros do libuv em ERR_SYSTEM_ERROR: o motivo real
      // (EPERM/EACCES) aparece na mensagem.
      const detail = `${err.code || ''} ${err.message || ''}`;
      if (!/EPERM|EACCES|permission denied|operation not permitted/i.test(detail)) {
        return { error: `não foi possível alterar a prioridade: ${err.message}` };
      }
      const answer = await dialog.showMessageBox(mainWindow, {
        type: 'warning',
        buttons: ['Cancelar', 'Continuar'],
        defaultId: 0,
        cancelId: 0,
        title: 'Monitor do Sistema',
        message: `Alterar a prioridade do processo ${target.pid} exige privilégio de administrador.`,
        detail: `Prioridade ${label} (nice ${value}). Deseja tentar com pkexec?`,
      });
      if (answer.response !== 1) return { canceled: true };
      const res = await runCmd('pkexec', ['renice', '-n', String(value), '-p', String(target.pid)], 30000);
      if (res.ok) return { ok: true, nice: value, label, elevated: true };
      return { error: `sem permissão para alterar a prioridade${res.err ? `: ${res.err}` : ''}` };
    }
  });

  ipcMain.handle('sys:proc-tree-kill', async (event, pid) => {
    const target = checkProcessTarget(pid, 'finalizar');
    if (target.error) return target;
    const own = ownProcessPids();
    const tree = collectProcessTree(target.pid);
    if (tree.some((id) => own.has(id))) {
      return { error: 'a árvore inclui processos do próprio AnymousDEX' };
    }
    let name = `PID ${target.pid}`;
    try {
      name = readProcStat(target.pid).name;
    } catch (err) {
      /* usa o PID como nome */
    }
    const answer = await dialog.showMessageBox(mainWindow, {
      type: 'warning',
      buttons: ['Cancelar', 'Finalizar árvore'],
      defaultId: 0,
      cancelId: 0,
      title: 'Monitor do Sistema',
      message: `Finalizar a árvore de "${name}"?`,
      detail: `Serão encerrados o PID ${target.pid} e ${tree.length - 1} processo(s) descendente(s) (SIGTERM).`,
    });
    if (answer.response !== 1) return { canceled: true };
    const killed = [];
    const failed = [];
    // Filhos primeiro, para não serem reparentados no meio do caminho.
    for (const id of tree.slice().reverse()) {
      try {
        process.kill(id, 'SIGTERM');
        killed.push(id);
      } catch (err) {
        if (err.code !== 'ESRCH') failed.push({ pid: id, error: err.message });
      }
    }
    return { ok: killed.length > 0, killed, failed, total: tree.length };
  });

  ipcMain.handle('sys:open-path', async (event, target) => {
    if (typeof target !== 'string' || !target || !path.isAbsolute(target)) return { error: 'caminho inválido' };
    let dir = target;
    try {
      const st = fs.statSync(target);
      if (!st.isDirectory()) dir = path.dirname(target);
    } catch (err) {
      return { error: 'caminho não encontrado' };
    }
    try {
      const err = await shell.openPath(dir);
      return err ? { error: err } : { ok: true, path: dir };
    } catch (err) {
      return { error: err.message };
    }
  });

  ipcMain.handle('sys:launch-app', (event, file) => {
    if (typeof file !== 'string' || !file.endsWith('.desktop') || !fs.existsSync(file)) {
      return { error: 'aplicativo inválido' };
    }
    try {
      const child = execFile('gio', ['launch', file], { detached: true }, () => {});
      child.unref();
      return { ok: true };
    } catch (err) {
      return { error: err.message };
    }
  });

  ipcMain.handle('sys:open-settings', () => {
    const candidates = ['cutefish-settings', 'gnome-control-center', 'systemsettings', 'xfce4-settings-manager'];
    for (const name of candidates) {
      const file = path.join('/usr/share/applications', `${name}.desktop`);
      if (!fs.existsSync(file)) continue;
      try {
        const child = execFile('gio', ['launch', file], { detached: true }, () => {});
        child.unref();
        return { ok: true, file };
      } catch (err) {
        return { error: err.message };
      }
    }
    return { error: 'configurações do sistema não encontradas' };
  });

  ipcMain.handle('sys:power', async (event, action) => {
    if (!['suspend', 'reboot', 'poweroff'].includes(action)) return { error: 'ação inválida' };
    const labels = { suspend: 'Suspender', reboot: 'Reiniciar', poweroff: 'Desligar' };
    const answer = await dialog.showMessageBox(mainWindow, {
      type: 'question',
      buttons: ['Cancelar', labels[action]],
      defaultId: 0,
      cancelId: 0,
      title: 'Energia',
      message: `${labels[action]} o computador?`,
      detail: 'A sessão será encerrada.',
    });
    if (answer.response !== 1) return { canceled: true };
    const res = await runCmd('systemctl', [action]);
    return res.ok ? { ok: true } : { error: res.err || 'sem permissão para a ação' };
  });

  ipcMain.handle('sys:brightness', async (event, action, value) => {
    let base = null;
    try {
      for (const name of fs.readdirSync('/sys/class/backlight')) {
        const candidate = path.join('/sys/class/backlight', name);
        if (fs.existsSync(path.join(candidate, 'brightness'))) {
          base = candidate;
          break;
        }
      }
    } catch (err) {
      base = null;
    }
    if (!base) return { error: 'sem controle de brilho neste sistema' };
    try {
      const max = parseInt(fs.readFileSync(path.join(base, 'max_brightness'), 'utf8'), 10) || 100;
      const cur = parseInt(fs.readFileSync(path.join(base, 'brightness'), 'utf8'), 10) || 0;
      const step = Math.max(1, Math.round(max * 0.05));
      if (action === 'get') return { percent: Math.round((cur / max) * 100), max };
      let next = cur;
      if (action === 'up') next = Math.min(max, cur + step);
      else if (action === 'down') next = Math.max(1, cur - step);
      else if (action === 'set' && Number.isFinite(Number(value))) {
        next = Math.max(1, Math.min(max, Math.round(max * (Number(value) / 100))));
      }
      fs.writeFileSync(path.join(base, 'brightness'), String(next));
      return { percent: Math.round((next / max) * 100), raw: next, max };
    } catch (err) {
      return { error: err.message };
    }
  });

  ipcMain.handle('sys:wifi-list', async () => {
    const res = await runCmd('nmcli', ['-t', '-f', 'IN-USE,SSID,SIGNAL,SECURITY', 'dev', 'wifi', 'list', '--rescan', 'yes'], 8000);
    if (!res.ok) return { error: res.err || 'sem Wi-Fi' };
    const cons = await runCmd('nmcli', ['-t', '-f', 'NAME,TYPE', 'connection', 'show']);
    const savedNames = new Set(
      cons.out
        .split('\n')
        .filter((l) => l.endsWith(':802-11-wireless'))
        .map((l) => l.slice(0, l.indexOf(':802-11-wireless')))
    );
    const items = [];
    for (const line of res.out.split('\n')) {
      if (!line) continue;
      const parts = [];
      let cur = '';
      for (let i = 0; i < line.length; i++) {
        const ch = line[i];
        if (ch === '\\' && line[i + 1] === ':') {
          cur += ':';
          i += 1;
        } else if (ch === ':') {
          parts.push(cur);
          cur = '';
        } else {
          cur += ch;
        }
      }
      parts.push(cur);
      const [inUse, ssid, signal, security] = parts;
      if (!ssid) continue;
      if (items.some((x) => x.ssid === ssid)) continue;
      items.push({
        ssid,
        signal: Number(signal) || 0,
        security: security || '',
        connected: String(inUse).trim() === '*',
        saved: savedNames.has(ssid),
      });
    }
    items.sort((a, b) => Number(b.connected) - Number(a.connected) || b.signal - a.signal);
    return { items };
  });

  ipcMain.handle('sys:wifi-connect', async (event, { ssid, password, saved } = {}) => {
    if (typeof ssid !== 'string' || !ssid) return { error: 'rede inválida' };
    let args;
    if (saved && !password) {
      args = ['connection', 'up', 'id', ssid];
    } else {
      args = ['dev', 'wifi', 'connect', ssid];
      if (typeof password === 'string' && password) args.push('password', password);
    }
    const res = await runCmd('nmcli', args, 20000);
    return res.ok ? { ok: true } : { error: res.err || res.out || 'falha ao conectar' };
  });

  ipcMain.handle('fs:zip-create', async (event, { dir, names, dest, password } = {}) => {
    if (typeof dir !== 'string' || !fs.existsSync(dir) || !Array.isArray(names) || !names.length) {
      return { error: 'seleção inválida' };
    }
    const target = typeof dest === 'string' && dest ? dest : path.join(dir, 'arquivos.zip');
    const args = ['-r'];
    if (typeof password === 'string' && password) args.push('-P', password);
    args.push(target, ...names);
    const res = await runCmd('zip', args, 120000, dir);
    return res.ok ? { ok: true, dest: target } : { error: res.err || res.out || 'falha ao compactar' };
  });

  ipcMain.handle('fs:zip-extract', async (event, { zip, dest, password } = {}) => {
    if (typeof zip !== 'string' || !fs.existsSync(zip)) return { error: 'arquivo ZIP inválido' };
    const outDir = typeof dest === 'string' && dest ? dest : path.dirname(zip);
    const args = [];
    if (typeof password === 'string' && password) args.push('-P', password);
    args.push('-o', zip, '-d', outDir);
    const res = await runCmd('unzip', args, 120000);
    return res.ok ? { ok: true, dest: outDir } : { error: res.err || res.out || 'falha ao extrair' };
  });

  const extWindowCache = new Map();

  ipcMain.handle('sys:ext-windows', async () => {
    const root = await runCmd('xprop', ['-root', '_NET_CLIENT_LIST'], 1500);
    if (!root.ok) return [];
    const m = root.out.match(/_NET_CLIENT_LIST\(WINDOW\)(?: = |: window id # )(.*)/);
    if (!m) return [];
    const ids = m[1].split(',').map((x) => x.trim()).filter(Boolean);
    const list = [];
    for (const id of ids) {
      let info = extWindowCache.get(id);
      if (!info) {
        const prop = await runCmd('xprop', ['-id', id, '_NET_WM_NAME', 'WM_NAME', 'WM_CLASS', '_NET_WM_PID'], 1500);
        if (!prop.ok) continue;
        const props = {};
        for (const line of prop.out.split('\n')) {
          const eq = line.indexOf('=');
          if (eq === -1) continue;
          props[line.slice(0, eq).replace(/\(.*\)/, '').trim()] = line.slice(eq + 1).trim();
        }
        const title = (props['_NET_WM_NAME'] || props['WM_NAME'] || '').replace(/^"|"$/g, '');
        const cls = (props['WM_CLASS'] || '').replace(/"/g, '');
        info = { id, title, cls, pid: parseInt(props['_NET_WM_PID'] || '0', 10), visible: Boolean(title) && !/anymousdex/i.test(title) && !/anymousdex/i.test(cls) };
        extWindowCache.set(id, info);
      }
      if (info.visible) list.push({ id: info.id, title: info.title, cls: info.cls, pid: info.pid });
    }
    for (const id of [...extWindowCache.keys()]) {
      if (!ids.includes(id)) extWindowCache.delete(id);
    }
    return list;
  });

  ipcMain.handle('sys:ext-window-action', async (event, { id, action } = {}) => {
    if (!/^0x[0-9a-f]+$/i.test(String(id))) return { error: 'janela inválida' };
    const map = { activate: 'windowactivate', minimize: 'windowminimize', close: 'windowclose' };
    const cmd = map[action];
    if (!cmd) return { error: 'ação inválida' };
    const res = await runCmd('xdotool', [cmd, id], 4000);
    return res.ok ? { ok: true } : { error: res.err || 'falha ao controlar a janela' };
  });

  ipcMain.handle('sys:bt-list', async () => {
    const power = await runCmd('bluetoothctl', ['show']);
    const enabled = /Powered:\s*yes/.test(power.out);
    const devs = await runCmd('bluetoothctl', ['devices']);
    const items = [];
    for (const line of devs.out.split('\n')) {
      const m = line.match(/^Device\s+(\S+)\s+(.*)$/);
      if (!m) continue;
      const info = await runCmd('bluetoothctl', ['info', m[1]]);
      items.push({
        address: m[1],
        name: m[2],
        connected: /Connected:\s*yes/.test(info.out),
        paired: /Paired:\s*yes/.test(info.out),
      });
    }
    items.sort((a, b) => Number(b.connected) - Number(a.connected) || a.name.localeCompare(b.name));
    return { enabled, items };
  });

  ipcMain.handle('sys:bt-power', async (event, enabled) => {
    await runCmd('bluetoothctl', ['power', enabled ? 'on' : 'off'], 8000);
    const st = await runCmd('bluetoothctl', ['show']);
    return { enabled: /Powered:\s*yes/.test(st.out) };
  });

  ipcMain.handle('sys:bt-action', async (event, { address, action } = {}) => {
    if (!/^([0-9A-F]{2}:){5}[0-9A-F]{2}$/i.test(String(address))) return { error: 'endereço inválido' };
    const cmd = action === 'disconnect' ? 'disconnect' : 'connect';
    const res = await runCmd('bluetoothctl', [cmd, address], 15000);
    return res.ok ? { ok: true } : { error: res.err || res.out || 'falha no Bluetooth' };
  });

  ipcMain.handle('sys:wifi', async (event, enabled) => {
    await runCmd('nmcli', ['radio', 'wifi', enabled ? 'on' : 'off']);
    const radio = await runCmd('nmcli', ['radio', 'wifi']);
    return { enabled: radio.out.includes('enabled') };
  });

  ipcMain.on('win:minimize', () => mainWindow && mainWindow.minimize());
  ipcMain.on('win:maximize', () => {
    if (!mainWindow) return;
    if (mainWindow.isMaximized()) mainWindow.unmaximize();
    else mainWindow.maximize();
  });
  ipcMain.on('win:close', () => mainWindow && mainWindow.close());
  ipcMain.on('app:relaunch', () => {
    // Em modo de captura de testes não reinicia de verdade (evita instância órfã).
    if (process.env.DEX_SHOT) {
      console.log('[DEX_EXEC] app:relaunch ignorado em modo teste');
      return;
    }
    for (const p of sessions.values()) {
      try {
        p.kill();
      } catch (err) {
        /* ignora */
      }
    }
    sessions.clear();
    app.relaunch();
    app.exit(0);
  });
  let unfullscreenTimer = null;
  ipcMain.on('win:fullscreen', () => {
    if (!mainWindow || SHELL_MODE) return;
    clearTimeout(unfullscreenTimer);
    if (mainWindow.isFullScreen()) {
      mainWindow.setFullScreen(false);
      // O redimensionamento nativo fica desligado (para não engolir as alças);
      // reativa só durante a transição de tela cheia e desliga logo depois.
      unfullscreenTimer = setTimeout(() => {
        if (mainWindow && !mainWindow.isDestroyed() && !mainWindow.isFullScreen()) {
          mainWindow.setResizable(false);
          mainWindow.setMaximizable(false);
        }
      }, 700);
    } else {
      mainWindow.setResizable(true);
      mainWindow.setMaximizable(true);
      mainWindow.setFullScreen(true);
    }
  });
}

// ---------------------------------------------------------------------------
// Terminais (PTY)
// ---------------------------------------------------------------------------

function shellForPlatform() {
  if (process.platform === 'win32') return process.env.COMSPEC || 'powershell.exe';
  return process.env.SHELL || '/bin/bash';
}

function registerPtyIpc() {
  ipcMain.handle('pty:create', (event, opts = {}) => {
    if (!pty) throw new Error('node-pty não carregou (rode `npm run rebuild`)');
    const id = crypto.randomUUID();
    const p = pty.spawn(shellForPlatform(), [], {
      name: 'xterm-256color',
      cols: Math.max(2, Number(opts.cols) || 80),
      rows: Math.max(2, Number(opts.rows) || 24),
      cwd: opts.cwd && fs.existsSync(opts.cwd) ? opts.cwd : os.homedir(),
      env: { ...process.env, TERM: 'xterm-256color', COLORTERM: 'truecolor' },
    });

    sessions.set(id, p);

    p.onData((data) => {
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('pty:data', { id, data });
      }
    });

    p.onExit(({ exitCode }) => {
      sessions.delete(id);
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('pty:exit', { id, exitCode });
      }
    });

    return id;
  });

  ipcMain.on('pty:input', (event, payload = {}) => {
    const p = sessions.get(payload.id);
    if (p && typeof payload.data === 'string') p.write(payload.data);
  });

  ipcMain.on('pty:resize', (event, payload = {}) => {
    const p = sessions.get(payload.id);
    if (!p) return;
    try {
      p.resize(Math.max(2, Number(payload.cols) | 0), Math.max(2, Number(payload.rows) | 0));
    } catch (err) {
      /* terminal já fechou */
    }
  });

  ipcMain.on('pty:kill', (event, payload = {}) => {
    const p = sessions.get(payload.id);
    if (!p) return;
    try {
      p.kill();
    } catch (err) {
      /* já morreu */
    }
    sessions.delete(payload.id);
  });

  ipcMain.on('pty:active', (event, payload = {}) => {
    activeSessionId = payload.id || null;
    lastCwd = null; // força reenvio do diretório
  });
}

// ---------------------------------------------------------------------------
// Telemetria do sistema
// ---------------------------------------------------------------------------

const stats = { light: {}, heavy: {} };
// Intervalo da telemetria pesada (processos, temperatura, discos), controlado
// pelo seletor do Monitor do Sistema (1s / 2s / 5s).
let heavyIntervalMs = 2000;
let staticInfo = null;

async function getStaticInfo() {
  if (staticInfo) return staticInfo;
  const cpu = await si.cpu();
  const osInfo = await si.osInfo();
  let username = '';
  try {
    username = os.userInfo().username;
  } catch (err) {
    username = os.homedir().split(path.sep).filter(Boolean).pop() || 'usuario';
  }
  staticInfo = {
    cpuBrand: `${cpu.manufacturer || ''} ${cpu.brand || ''}`.replace(/\s+/g, ' ').trim(),
    cores: cpu.cores,
    hostname: osInfo.hostname,
    distro: `${osInfo.distro || ''} ${osInfo.release || ''}`.trim() || osInfo.platform,
    arch: osInfo.arch,
    username,
    home: os.homedir(),
  };
  return staticInfo;
}

function pushStats() {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  mainWindow.webContents.send('sys:stats', {
    ...stats.light,
    ...stats.heavy,
    uptime: os.uptime(),
    interval: heavyIntervalMs,
  });
}

async function pollLight() {
  if (!si) return;
  try {
    const [load, mem, net] = await Promise.all([si.currentLoad(), si.mem(), si.networkStats()]);
    const iface = Array.isArray(net) && net.length ? net[0] : null;
    stats.light = {
      cpu: {
        load: Math.round(load.currentLoad * 10) / 10,
        perCore: load.cpus.map((c) => Math.round(c.load * 10) / 10),
      },
      mem: {
        total: mem.total,
        used: mem.active,
        available: mem.available,
        swapTotal: mem.swaptotal,
        swapUsed: mem.swapused,
      },
      net: iface
        ? { rx: Math.max(0, iface.rx_sec || 0), tx: Math.max(0, iface.tx_sec || 0), iface: iface.iface }
        : null,
    };
    pushStats();
  } catch (err) {
    /* ignora falhas pontuais */
  }
}

async function pollHeavy() {
  if (!si) return;
  try {
    const [procs, temp, disks] = await Promise.all([si.processes(), si.cpuTemperature(), si.fsSize()]);
    const ownPids = new Set(app.getAppMetrics().map((m) => m.pid));
    // A tabela do Monitor também serve para gerenciar qualquer processo, então
    // enviamos a lista completa (com um teto de segurança), mais os do próprio app.
    const sortedProcs = (procs.list || []).slice().sort((a, b) => b.cpu - a.cpu);
    const picked = sortedProcs.slice(0, 400);
    for (const p of sortedProcs) {
      if (ownPids.has(p.pid) && !picked.some((x) => x.pid === p.pid)) picked.push(p);
    }
    const list = picked.map((p) => ({
      pid: p.pid,
      name: p.name,
      cpu: Math.round(p.cpu * 10) / 10,
      mem: Math.round(p.mem * 10) / 10,
      own: ownPids.has(p.pid),
    }));
    stats.heavy = {
      processes: { all: procs.all, running: procs.running, list },
      temp: temp && temp.main > 0 ? temp.main : null,
      disks: (disks || []).map((d) => ({ mount: d.mount, size: d.size, used: d.used })),
      heavyAt: Date.now(),
    };
    pushStats();
  } catch (err) {
    /* ignora falhas pontuais */
  }
}

// ---------------------------------------------------------------------------
// Processos (ações do Monitor do Sistema)
// ---------------------------------------------------------------------------

// CLK_TCK padrão do Linux; usado para converter os ticks de CPU de /proc.
const PROC_CLK_TCK = 100;

function validPid(pid) {
  const id = Number(pid);
  return Number.isInteger(id) && id > 1 ? id : null;
}

function ownProcessPids() {
  try {
    return new Set(app.getAppMetrics().map((m) => m.pid));
  } catch (err) {
    return new Set([process.pid]);
  }
}

// Valida o PID e impede mexer nos processos do próprio AnymousDEX.
function checkProcessTarget(pid, action) {
  const id = validPid(pid);
  if (!id) return { error: 'PID inválido' };
  if (ownProcessPids().has(id)) return { error: `não é possível ${action} um processo do próprio AnymousDEX` };
  if (!fs.existsSync(`/proc/${id}`)) return { error: `o processo ${id} não está mais em execução` };
  return { pid: id };
}

function readProcStat(pid) {
  const raw = fs.readFileSync(`/proc/${pid}/stat`, 'utf8');
  const open = raw.indexOf('(');
  const close = raw.lastIndexOf(')');
  const name = raw.slice(open + 1, close);
  // Depois de "pid (nome) " vêm os campos 3.. do stat.
  const rest = raw.slice(close + 2).trim().split(/\s+/);
  return {
    pid,
    name,
    state: rest[0] || '?',
    ppid: Number(rest[1]) || 0,
    utime: Number(rest[11]) || 0,
    stime: Number(rest[12]) || 0,
    priority: Number(rest[15]) || 0,
    nice: Number(rest[16]) || 0,
    threads: Number(rest[17]) || 0,
    starttime: Number(rest[19]) || 0,
    rssPages: Number(rest[21]) || 0,
  };
}

function readProcStatus(pid) {
  const out = {};
  try {
    for (const line of fs.readFileSync(`/proc/${pid}/status`, 'utf8').split('\n')) {
      const idx = line.indexOf(':');
      if (idx > 0) out[line.slice(0, idx)] = line.slice(idx + 1).trim();
    }
  } catch (err) {
    /* processo encerrado no meio da leitura */
  }
  return out;
}

let passwdCache = null;
function uidName(uid) {
  if (!passwdCache) {
    passwdCache = new Map();
    try {
      for (const line of fs.readFileSync('/etc/passwd', 'utf8').split('\n')) {
        const parts = line.split(':');
        if (parts.length >= 3) passwdCache.set(Number(parts[2]), parts[0]);
      }
    } catch (err) {
      /* sem /etc/passwd legível */
    }
  }
  return passwdCache.get(Number(uid)) || String(uid);
}

const PROC_STATE_LABELS = {
  R: 'Executando',
  S: 'Dormindo',
  D: 'Espera de E/S',
  T: 'Suspenso',
  t: 'Rastreando',
  Z: 'Zumbi',
  X: 'Morto',
  I: 'Ocioso',
};

function procStateLabel(state) {
  return PROC_STATE_LABELS[state] || `Desconhecido (${state || '?'})`;
}

function collectProcessTree(pid) {
  const children = new Map();
  let entries = [];
  try {
    entries = fs.readdirSync('/proc');
  } catch (err) {
    return [pid];
  }
  for (const entry of entries) {
    if (!/^\d+$/.test(entry)) continue;
    try {
      const st = readProcStat(Number(entry));
      if (!children.has(st.ppid)) children.set(st.ppid, []);
      children.get(st.ppid).push(Number(entry));
    } catch (err) {
      /* processo encerrado durante a varredura */
    }
  }
  const tree = [];
  const seen = new Set();
  const stack = [pid];
  while (stack.length) {
    const cur = stack.pop();
    if (seen.has(cur)) continue;
    seen.add(cur);
    tree.push(cur);
    for (const child of children.get(cur) || []) stack.push(child);
  }
  return tree;
}

function processDetails(pid) {
  // Detalhes são somente leitura: o PID 1 também pode ser inspecionado.
  const id = Number(pid);
  if (!Number.isInteger(id) || id <= 0) return { error: 'PID inválido' };
  if (!fs.existsSync(`/proc/${id}`)) return { error: `o processo ${id} não está mais em execução` };
  try {
    const stat = readProcStat(id);
    const status = readProcStatus(id);
    let command = '';
    try {
      command = fs
        .readFileSync(`/proc/${id}/cmdline`, 'utf8')
        .split('\0')
        .filter(Boolean)
        .join(' ');
    } catch (err) {
      command = '';
    }
    let exe = '';
    try {
      exe = fs.readlinkSync(`/proc/${id}/exe`);
    } catch (err) {
      exe = '';
    }
    let owner = '';
    try {
      owner = uidName(fs.statSync(`/proc/${id}`).uid);
    } catch (err) {
      const uid = (status.Uid || '').split(/\s+/)[0];
      owner = uid ? uidName(uid) : '';
    }
    const rssKb = parseInt(status.VmRSS, 10) || stat.rssPages * 4;
    const threads = parseInt(status.Threads, 10) || stat.threads;
    return {
      ok: true,
      pid: id,
      name: stat.name,
      command: command || `[${stat.name}]`,
      exe,
      owner,
      state: stat.state,
      stateLabel: procStateLabel(stat.state),
      rssKb,
      cpuTimeSec: (stat.utime + stat.stime) / PROC_CLK_TCK,
      threads,
      ppid: stat.ppid,
      nice: stat.nice,
      priority: stat.priority,
      treeCount: collectProcessTree(id).length,
    };
  } catch (err) {
    return { error: `não foi possível ler os detalhes do processo ${id}: ${err.message}` };
  }
}

// ---------------------------------------------------------------------------
// Navegador de arquivos (segue o diretório do terminal ativo)
// ---------------------------------------------------------------------------

function listDir(dir) {
  const entries = [];
  let items = [];
  try {
    items = fs.readdirSync(dir, { withFileTypes: true });
  } catch (err) {
    return { cwd: dir, entries, error: err.message };
  }
  for (const it of items.slice(0, 2000)) {
    const entry = { name: it.name, dir: it.isDirectory(), link: it.isSymbolicLink(), size: null, mtime: null };
    try {
      const st = it.isSymbolicLink() ? fs.lstatSync(path.join(dir, it.name)) : fs.statSync(path.join(dir, it.name));
      entry.size = st.size;
      entry.mtime = st.mtimeMs;
      if (st.isDirectory()) entry.dir = true;
    } catch (err) {
      /* entrada inacessível */
    }
    entries.push(entry);
  }
  entries.sort((a, b) => (a.dir === b.dir ? a.name.localeCompare(b.name) : a.dir ? -1 : 1));
  return { cwd: dir, entries };
}

// Busca simples de arquivos/pastas no home para a pesquisa do menu Iniciar.
// Percorre em largura até a profundidade 3, sem entrar em pastas ocultas ou
// pesadas, com limite de resultados e de tempo para não travar a interface.
const SEARCH_SKIP_DIRS = new Set([
  'node_modules', '.git', '.cache', 'dist', 'build', 'vendor',
  '.local', '.config', '.npm', '.nvm', '.cargo', '.rustup', '.steam', 'snap',
]);

function searchHomeFiles(query, limit = 15, timeoutMs = 2000) {
  const norm = (value) =>
    String(value || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase();
  const q = norm(query).trim();
  if (!q) return { items: [] };
  const started = Date.now();
  const items = [];
  const queue = [{ dir: os.homedir(), depth: 1 }];
  while (queue.length && items.length < limit && Date.now() - started < timeoutMs) {
    const { dir, depth } = queue.shift();
    let entries = [];
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch (err) {
      continue;
    }
    entries.sort((a, b) => a.name.localeCompare(b.name));
    for (const ent of entries) {
      if (items.length >= limit || Date.now() - started >= timeoutMs) break;
      const name = ent.name;
      if (name.startsWith('.') || ent.isSymbolicLink()) continue;
      const full = path.join(dir, name);
      const isDir = ent.isDirectory();
      if (isDir && SEARCH_SKIP_DIRS.has(name)) continue;
      if (norm(name).includes(q)) items.push({ name, path: full, dir: isDir });
      if (isDir && depth < 3) queue.push({ dir: full, depth: depth + 1 });
    }
  }
  return { items };
}

function activeCwd() {
  const p = sessions.get(activeSessionId);
  if (p && process.platform === 'linux') {
    try {
      return fs.readlinkSync(`/proc/${p.pid}/cwd`);
    } catch (err) {
      /* usa fallback */
    }
  }
  return os.homedir();
}

let lastCwd = null;

function registerFilesIpc() {
  ipcMain.handle('fs:list', (event, dir) => {
    if (typeof dir !== 'string' || !dir) return listDir(os.homedir());
    return listDir(dir);
  });

  ipcMain.handle('fs:places', () => {
    const safe = (key, fallback) => {
      try {
        return app.getPath(key);
      } catch (err) {
        return fallback;
      }
    };
    const home = os.homedir();
    const make = (id, label, p) => ({ id, label, path: p, exists: fs.existsSync(p) });
    // Lixeira freedesktop: garante que as pastas files/ e info/ existam.
    const dataHome = process.env.XDG_DATA_HOME || path.join(home, '.local', 'share');
    const trashDir = path.join(dataHome, 'Trash');
    try {
      fs.mkdirSync(path.join(trashDir, 'files'), { recursive: true });
      fs.mkdirSync(path.join(trashDir, 'info'), { recursive: true });
    } catch (err) {
      /* mantém mesmo se não conseguir criar */
    }
    return [
      make('home', 'Início', home),
      make('desktop', 'Área de Trabalho', safe('desktop', path.join(home, 'Desktop'))),
      make('documents', 'Documentos', safe('documents', path.join(home, 'Documents'))),
      make('downloads', 'Downloads', safe('downloads', path.join(home, 'Downloads'))),
      make('pictures', 'Imagens', safe('pictures', path.join(home, 'Pictures'))),
      make('music', 'Música', safe('music', path.join(home, 'Music'))),
      make('videos', 'Vídeos', safe('videos', path.join(home, 'Videos'))),
      make('trash', 'Lixeira', path.join(trashDir, 'files')),
      make('root', 'Este Computador', path.parse(home).root),
    ];
  });

  ipcMain.handle('shell:search-files', (event, query) => searchHomeFiles(query));

  ipcMain.handle('fs:mkdir', (event, dir, name) => {
    if (typeof dir !== 'string' || !dir) return { error: 'pasta inválida' };
    let base = typeof name === 'string' && name.trim() ? name.trim() : 'Nova pasta';
    let target = path.join(dir, base);
    try {
      let n = 1;
      while (fs.existsSync(target)) {
        n += 1;
        target = path.join(dir, `${base} (${n})`);
      }
      fs.mkdirSync(target);
      return { ok: true, path: target, name: path.basename(target) };
    } catch (err) {
      return { error: err.message };
    }
  });

  ipcMain.handle('fs:rename', (event, oldPath, newName) => {
    if (typeof oldPath !== 'string' || !oldPath) return { error: 'caminho inválido' };
    const clean = String(newName || '').trim();
    if (!clean || /[\\/]/.test(clean)) return { error: 'nome inválido' };
    try {
      const target = path.join(path.dirname(oldPath), clean);
      if (target === oldPath) return { ok: true, path: target, name: clean };
      if (fs.existsSync(target)) return { error: 'já existe um item com esse nome' };
      fs.renameSync(oldPath, target);
      return { ok: true, path: target, name: clean };
    } catch (err) {
      return { error: err.message };
    }
  });

  ipcMain.handle('fs:trash', async (event, target) => {
    if (typeof target !== 'string' || !target) return { error: 'caminho inválido' };
    const resolved = path.resolve(target);
    if (resolved === path.parse(resolved).root || resolved === os.homedir()) {
      return { error: 'não é possível excluir esta pasta' };
    }
    try {
      await shell.trashItem(resolved);
      return { ok: true };
    } catch (err) {
      // Fallback freedesktop (ex.: arquivo em outro sistema de arquivos, como /tmp ou pendrive)
      try {
        const dataHome = process.env.XDG_DATA_HOME || path.join(os.homedir(), '.local', 'share');
        const trashDir = path.join(dataHome, 'Trash');
        const filesDir = path.join(trashDir, 'files');
        const infoDir = path.join(trashDir, 'info');
        fs.mkdirSync(filesDir, { recursive: true });
        fs.mkdirSync(infoDir, { recursive: true });

        const base = path.basename(resolved);
        let name = base;
        let n = 1;
        while (fs.existsSync(path.join(filesDir, name)) || fs.existsSync(path.join(infoDir, `${name}.trashinfo`))) {
          n += 1;
          const ext = path.extname(base);
          name = `${path.basename(base, ext)} ${n}${ext}`;
        }
        const now = new Date();
        const pad = (v) => String(v).padStart(2, '0');
        const stamp = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}T${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;
        const info = `[Trash Info]\nPath=${encodeURIComponent(resolved)}\nDeletionDate=${stamp}\n`;
        fs.writeFileSync(path.join(infoDir, `${name}.trashinfo`), info, 'utf8');
        try {
          fs.renameSync(resolved, path.join(filesDir, name));
        } catch (moveErr) {
          if (moveErr.code !== 'EXDEV') throw moveErr;
          fs.cpSync(resolved, path.join(filesDir, name), { recursive: true });
          fs.rmSync(resolved, { recursive: true, force: true });
        }
        return { ok: true, fallback: true };
      } catch (fallbackErr) {
        return { error: fallbackErr.message || err.message };
      }
    }
  });

  function trashRoots() {
    const roots = [];
    if (process.env.XDG_DATA_HOME) roots.push(path.join(process.env.XDG_DATA_HOME, 'Trash'));
    roots.push(path.join(os.homedir(), '.local/share/Trash'));
    return [...new Set(roots)];
  }

  ipcMain.handle('fs:trash-restore', async (event, target) => {
    if (typeof target !== 'string' || !target) return { error: 'caminho inválido' };
    const resolved = path.resolve(target);
    const root = trashRoots().find((r) => resolved.startsWith(path.join(r, 'files') + path.sep));
    if (!root) return { error: 'o item não está na Lixeira' };
    const infoFile = path.join(root, 'info', `${path.basename(resolved)}.trashinfo`);
    let original = null;
    try {
      const info = fs.readFileSync(infoFile, 'utf8');
      const m = info.match(/^Path=(.*)$/m);
      if (m) original = decodeURIComponent(m[1].trim());
    } catch (err) {
      /* sem metadados */
    }
    if (!original) return { error: 'metadados da Lixeira não encontrados' };
    if (!path.isAbsolute(original)) original = path.join(os.homedir(), original);
    try {
      let dest = original;
      if (fs.existsSync(dest)) {
        const ext = path.extname(dest);
        const base = path.basename(dest, ext);
        let n = 2;
        while (fs.existsSync(dest)) dest = path.join(path.dirname(original), `${base} (${n++})${ext}`);
      }
      fs.mkdirSync(path.dirname(dest), { recursive: true });
      try {
        fs.renameSync(resolved, dest);
      } catch (err) {
        if (err.code !== 'EXDEV') throw err;
        // Lixeira em outro sistema de arquivos (ex.: /tmp): copia e apaga.
        fs.cpSync(resolved, dest, { recursive: true });
        fs.rmSync(resolved, { recursive: true, force: true });
      }
      try {
        fs.unlinkSync(infoFile);
      } catch (err) {
        /* ignora */
      }
      return { ok: true, path: dest };
    } catch (err) {
      return { error: err.message };
    }
  });

  ipcMain.handle('fs:trash-empty', async () => {
    const answer = await dialog.showMessageBox(mainWindow, {
      type: 'warning',
      buttons: ['Cancelar', 'Esvaziar'],
      defaultId: 0,
      cancelId: 0,
      title: 'Lixeira',
      message: 'Esvaziar a Lixeira?',
      detail: 'Os itens serão apagados permanentemente.',
    });
    if (answer.response !== 1) return { canceled: true };
    let removed = 0;
    for (const root of trashRoots()) {
      for (const sub of ['files', 'info']) {
        const dir = path.join(root, sub);
        let items = [];
        try {
          items = fs.readdirSync(dir);
        } catch (err) {
          continue;
        }
        for (const item of items) {
          try {
            fs.rmSync(path.join(dir, item), { recursive: true, force: true });
            removed += 1;
          } catch (err) {
            /* ignora item com erro */
          }
        }
      }
    }
    return { ok: true, removed };
  });

  ipcMain.handle('fs:read', (event, filePath) => {
    if (typeof filePath !== 'string' || !filePath) return { error: 'caminho inválido' };
    try {
      const stat = fs.statSync(filePath);
      if (!stat.isFile()) return { error: 'não é um arquivo' };
      if (stat.size > 8 * 1024 * 1024) return { error: 'arquivo grande demais (8 MB)' };
      return { path: filePath, content: fs.readFileSync(filePath, 'utf8') };
    } catch (err) {
      return { error: err.message };
    }
  });

  ipcMain.handle('fs:stat', (event, target) => {
    if (typeof target !== 'string' || !target) return { error: 'caminho inválido' };
    try {
      const st = fs.statSync(target);
      const lst = fs.lstatSync(target);
      const mode = st.mode & 0o777;
      const bit = (mask, ch) => (mode & mask ? ch : '-');
      const perms =
        bit(0o400, 'r') + bit(0o200, 'w') + bit(0o100, 'x') +
        bit(0o040, 'r') + bit(0o020, 'w') + bit(0o010, 'x') +
        bit(0o004, 'r') + bit(0o002, 'w') + bit(0o001, 'x');
      let childCount = null;
      if (st.isDirectory()) {
        try {
          childCount = fs.readdirSync(target).length;
        } catch (err) {
          childCount = null;
        }
      }
      return {
        ok: true,
        name: path.basename(target) || target,
        path: path.resolve(target),
        isDir: st.isDirectory(),
        isFile: st.isFile(),
        isLink: lst.isSymbolicLink(),
        size: st.size,
        mtime: st.mtimeMs,
        mode,
        modeOctal: mode.toString(8).padStart(3, '0'),
        perms,
        childCount,
      };
    } catch (err) {
      return { error: err.message };
    }
  });

  ipcMain.handle('fs:copy', (event, { from, to } = {}) => {
    if (typeof from !== 'string' || typeof to !== 'string' || !from || !to) {
      return { error: 'caminhos inválidos' };
    }
    try {
      fs.cpSync(from, to, { recursive: true, errorOnExist: true, force: false });
      return { ok: true, path: to };
    } catch (err) {
      return { error: err.message };
    }
  });

  ipcMain.handle('fs:move', (event, { from, to } = {}) => {
    if (typeof from !== 'string' || typeof to !== 'string' || !from || !to) {
      return { error: 'caminhos inválidos' };
    }
    try {
      fs.renameSync(from, to);
      return { ok: true, path: to };
    } catch (err) {
      if (err.code === 'EXDEV') {
        try {
          fs.cpSync(from, to, { recursive: true });
          fs.rmSync(from, { recursive: true, force: true });
          return { ok: true, path: to };
        } catch (err2) {
          return { error: err2.message };
        }
      }
      return { error: err.message };
    }
  });

  ipcMain.handle('fs:write', (event, { path: filePath, content } = {}) => {
    if (typeof filePath !== 'string' || !filePath) return { error: 'caminho inválido' };
    try {
      fs.writeFileSync(filePath, String(content ?? ''), 'utf8');
      return { ok: true, path: filePath };
    } catch (err) {
      return { error: err.message };
    }
  });

  ipcMain.handle('dialog:openFile', async () => {
    if (!mainWindow) return null;
    const result = await dialog.showOpenDialog(mainWindow, {
      title: 'Abrir arquivo',
      properties: ['openFile'],
    });
    if (result.canceled || !result.filePaths.length) return null;
    const filePath = result.filePaths[0];
    try {
      return { path: filePath, content: fs.readFileSync(filePath, 'utf8') };
    } catch (err) {
      return { error: err.message };
    }
  });

  ipcMain.handle('dialog:saveFile', async (event, { path: filePath, content } = {}) => {
    if (!mainWindow) return null;
    let target = filePath;
    if (!target) {
      const result = await dialog.showSaveDialog(mainWindow, { title: 'Salvar como' });
      if (result.canceled || !result.filePath) return null;
      target = result.filePath;
    }
    try {
      fs.writeFileSync(target, String(content ?? ''), 'utf8');
      return { ok: true, path: target };
    } catch (err) {
      return { error: err.message };
    }
  });

  ipcMain.handle('paint:saveImage', async (event, dataURL) => {
    if (!mainWindow) return { error: 'janela indisponível' };
    if (typeof dataURL !== 'string' || !dataURL.startsWith('data:image/png;base64,')) {
      return { error: 'imagem inválida' };
    }
    const result = await dialog.showSaveDialog(mainWindow, {
      title: 'Salvar pintura',
      defaultPath: path.join(os.homedir(), 'pintura.png'),
      filters: [{ name: 'PNG', extensions: ['png'] }],
    });
    if (result.canceled || !result.filePath) return { canceled: true };
    try {
      const base64 = dataURL.slice('data:image/png;base64,'.length);
      fs.writeFileSync(result.filePath, Buffer.from(base64, 'base64'));
      return { ok: true, path: result.filePath };
    } catch (err) {
      return { error: err.message };
    }
  });

  ipcMain.handle('dialog:openMedia', async () => {
    if (!mainWindow) return null;
    const result = await dialog.showOpenDialog(mainWindow, {
      title: 'Abrir mídia',
      properties: ['openFile', 'multiSelections'],
      filters: [
        { name: 'Mídia (áudio e vídeo)', extensions: ['mp4', 'm4v', 'webm', 'ogv', 'ogg', 'mov', 'mkv', 'avi', 'mp3', 'm4a', 'aac', 'wav', 'flac', 'oga', 'opus', 'wma'] },
        { name: 'Vídeo', extensions: ['mp4', 'm4v', 'webm', 'ogv', 'mov', 'mkv', 'avi'] },
        { name: 'Áudio', extensions: ['mp3', 'm4a', 'aac', 'wav', 'flac', 'ogg', 'oga', 'opus', 'wma'] },
        { name: 'Todos os arquivos', extensions: ['*'] },
      ],
    });
    if (result.canceled || !result.filePaths.length) return null;
    return result.filePaths;
  });

  ipcMain.handle('dialog:openImage', async () => {
    if (!mainWindow) return null;
    const result = await dialog.showOpenDialog(mainWindow, {
      title: 'Escolher imagem',
      properties: ['openFile'],
      filters: [{ name: 'Imagens', extensions: ['png', 'jpg', 'jpeg', 'webp', 'gif', 'bmp'] }],
    });
    if (result.canceled || !result.filePaths.length) return null;
    return readImage(result.filePaths[0]);
  });

  ipcMain.handle('fs:readImage', (event, filePath) => {
    if (typeof filePath !== 'string' || !filePath) return { error: 'caminho inválido' };
    return readImage(filePath);
  });
}

function readImage(filePath) {
  try {
    const ext = path.extname(filePath).slice(1).toLowerCase();
    const mime =
      ext === 'png' ? 'image/png'
        : ext === 'gif' ? 'image/gif'
        : ext === 'webp' ? 'image/webp'
        : ext === 'svg' ? 'image/svg+xml'
        : ext === 'bmp' ? 'image/bmp'
        : 'image/jpeg';
    const data = fs.readFileSync(filePath);
    return { path: filePath, dataUrl: `data:${mime};base64,${data.toString('base64')}` };
  } catch (err) {
    return { error: err.message };
  }
}

// ---------------------------------------------------------------------------
// Navegador: downloads (a webview usa a partição persist:anymousdex-browser)
// ---------------------------------------------------------------------------

const BROWSER_PARTITION = 'persist:anymousdex-browser';
const downloads = new Map(); // id -> { id, name, path, url, state, received, total, item }
let downloadSeq = 0;

function downloadsDir() {
  // Pasta padrão de downloads do usuário; cria se ainda não existir.
  const dir = path.join(os.homedir(), 'Downloads');
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

function uniqueDownloadPath(dir, filename) {
  const safe = path.basename(String(filename || 'download')).replace(/[\u0000-\u001f]/g, '').trim() || 'download';
  const ext = path.extname(safe);
  const base = path.basename(safe, ext);
  let target = path.join(dir, safe);
  let n = 1;
  while (fs.existsSync(target)) {
    n += 1;
    target = path.join(dir, `${base} (${n})${ext}`);
  }
  return target;
}

function downloadSnapshot(dl) {
  return { id: dl.id, name: dl.name, path: dl.path, url: dl.url, state: dl.state, received: dl.received, total: dl.total };
}

function sendDownloadEvent(dl) {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('browser:download', { download: downloadSnapshot(dl) });
  }
}

function registerBrowserDownloads() {
  const browserSession = session.fromPartition(BROWSER_PARTITION);

  browserSession.on('will-download', (event, item) => {
    let savePath;
    try {
      savePath = uniqueDownloadPath(downloadsDir(), item.getFilename());
    } catch (err) {
      console.error('[anymousdex] pasta de downloads indisponível:', err.message);
      item.cancel();
      return;
    }
    item.setSavePath(savePath);

    const dl = {
      id: ++downloadSeq,
      name: path.basename(savePath),
      path: savePath,
      url: item.getURL(),
      state: 'progressing',
      received: 0,
      total: item.getTotalBytes(),
      item,
    };
    downloads.set(dl.id, dl);
    sendDownloadEvent(dl);

    item.on('updated', (event, state) => {
      if (dl.item !== item) return;
      dl.received = item.getReceivedBytes();
      dl.total = item.getTotalBytes() || dl.total;
      dl.state = state === 'interrupted' ? 'interrupted' : 'progressing';
      sendDownloadEvent(dl);
    });

    item.once('done', (event, state) => {
      dl.received = item.getReceivedBytes();
      dl.total = item.getTotalBytes() || dl.received || dl.total;
      dl.state = state; // completed | cancelled | interrupted
      dl.item = null;
      sendDownloadEvent(dl);
    });
  });

  ipcMain.handle('browser:downloads-list', () =>
    [...downloads.values()].sort((a, b) => b.id - a.id).map(downloadSnapshot)
  );

  ipcMain.handle('browser:download-cancel', (event, id) => {
    const dl = downloads.get(Number(id));
    if (!dl) return { error: 'download não encontrado' };
    if (dl.state !== 'progressing' || !dl.item) return { error: 'download não está em andamento' };
    dl.item.cancel();
    return { ok: true };
  });

  ipcMain.handle('browser:download-open', async (event, id) => {
    const dl = downloads.get(Number(id));
    if (!dl) return { error: 'download não encontrado' };
    if (dl.state !== 'completed') return { error: 'o download ainda não terminou' };
    if (!fs.existsSync(dl.path)) return { error: 'arquivo não encontrado' };
    const err = await shell.openPath(dl.path);
    return err ? { error: err } : { ok: true };
  });

  ipcMain.handle('browser:download-folder', async (event, id) => {
    const dl = downloads.get(Number(id));
    if (!dl) return { error: 'download não encontrado' };
    const dir = path.dirname(dl.path);
    try {
      fs.mkdirSync(dir, { recursive: true });
    } catch (err) {
      return { error: err.message };
    }
    const err = await shell.openPath(dir);
    return err ? { error: err } : { ok: true };
  });

  ipcMain.handle('browser:downloads-clear', () => {
    let removed = 0;
    for (const [id, dl] of downloads) {
      if (dl.state === 'progressing') continue;
      downloads.delete(id);
      removed += 1;
    }
    return { ok: true, removed };
  });

  ipcMain.handle('browser:clear-cache', async () => {
    try {
      await session.fromPartition(BROWSER_PARTITION).clearCache();
      return { ok: true };
    } catch (err) {
      return { error: err.message };
    }
  });
}

// ---------------------------------------------------------------------------
// Ciclo de vida
// ---------------------------------------------------------------------------

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', (event, argv) => {
    if (!mainWindow) return;
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.show();
    mainWindow.focus();
    // Reaproveita a instância aberta quando o sistema manda abrir um arquivo/pasta.
    const target = shellArgPaths(argv)[0];
    if (!target) return;
    if (mainWindow.webContents.isLoading()) {
      mainWindow.webContents.once('did-finish-load', () => mainWindow.webContents.send('shell:open-path', target));
    } else {
      mainWindow.webContents.send('shell:open-path', target);
    }
  });

  // Links com target=_blank ou window.open vão para o navegador embutido.
  app.on('web-contents-created', (event, contents) => {
    if (contents.getType() === 'webview') {
      // Encaminha a tecla Super da webview para a interface (menu iniciar).
      contents.on('before-input-event', (event, input) => {
        if (!mainWindow || mainWindow.isDestroyed()) return;
        if (input.key === 'Meta' && input.type === 'keyDown' && !input.control && !input.alt) {
          mainWindow.webContents.send('shell:meta', 'down');
        } else if (input.key === 'Meta' && input.type === 'keyUp') {
          mainWindow.webContents.send('shell:meta', 'up');
        } else if (input.type === 'keyDown' && input.alt && input.key === 'F12') {
          mainWindow.webContents.send('shell:reload-interface');
        } else if (input.type === 'keyDown' && /^(F[6-9]|F10|F1|F11|XF86Audio|XF86MonBrightness|AudioVolume|AudioMute|Brightness|PrintScreen)/.test(input.key)) {
          mainWindow.webContents.send('shell:media-key', input.key);
        }
      });
      contents.setWindowOpenHandler(({ url }) => {
        if (mainWindow && !mainWindow.isDestroyed() && /^https?:\/\//i.test(url)) {
          mainWindow.webContents.send('browser:open-url', url);
        }
        return { action: 'deny' };
      });
    }
  });

  app.whenReady().then(() => {
    createWindow();
    registerWindowIpc();
    registerPtyIpc();
    registerFilesIpc();
    registerClipboardIpc();
    registerBrowserDownloads();

    // Telemetria só roda quando a interface precisa dela: Monitor do Sistema
    // aberto ou widgets visíveis. Fora isso, zero polling em segundo plano.
    let lightTimer = null;
    let heavyTimer = null;
    function setStatsPolling(on) {
      if (on && !lightTimer) {
        pollLight();
        lightTimer = setInterval(pollLight, 1000);
        pollHeavy();
        heavyTimer = setInterval(pollHeavy, heavyIntervalMs);
      } else if (!on) {
        if (lightTimer) clearInterval(lightTimer);
        if (heavyTimer) clearInterval(heavyTimer);
        lightTimer = null;
        heavyTimer = null;
      }
    }
    // O seletor do Monitor muda o intervalo da telemetria pesada de verdade,
    // reiniciando o timer em andamento sem ligar/desligar o polling.
    function setStatsInterval(ms) {
      const value = Number(ms);
      if (![1000, 2000, 5000].includes(value)) return;
      heavyIntervalMs = value;
      if (heavyTimer) {
        clearInterval(heavyTimer);
        heavyTimer = setInterval(pollHeavy, heavyIntervalMs);
      }
    }
    ipcMain.on('stats:heavy', (event, on) => setStatsPolling(Boolean(on)));
    ipcMain.on('stats:interval', (event, ms) => setStatsInterval(ms));

    ipcMain.handle('sys:static', () => getStaticInfo());

  ipcMain.handle('sys:displays', () => {
    const primary = screen.getPrimaryDisplay();
    return screen.getAllDisplays().map((d) => ({
      id: d.id,
      primary: d.id === primary.id,
      size: [d.size.width, d.size.height],
      workArea: [d.workArea.width, d.workArea.height],
      scaleFactor: d.scaleFactor,
    }));
  });

    setInterval(() => {
      if (!mainWindow || mainWindow.isDestroyed() || mainWindow.isMinimized()) return;
      const cwd = activeCwd();
      if (cwd !== lastCwd) {
        lastCwd = cwd;
        mainWindow.webContents.send('fs:dir', listDir(cwd));
      }
    }, 1500);

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
  });

  app.on('window-all-closed', () => {
    for (const p of sessions.values()) {
      try {
        p.kill();
      } catch (err) {
        /* ignora */
      }
    }
    sessions.clear();
    app.quit();
  });
}
