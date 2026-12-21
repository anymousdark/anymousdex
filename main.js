'use strict';

const { app, BrowserWindow, ipcMain, dialog } = require('electron');
const path = require('path');
const os = require('os');
const fs = require('fs');
const crypto = require('crypto');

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

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 960,
    minHeight: 600,
    backgroundColor: '#2e3440',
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

  mainWindow.loadFile(path.join(__dirname, 'src', 'index.html'));
  mainWindow.once('ready-to-show', () => mainWindow.show());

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

function registerWindowIpc() {
  ipcMain.on('win:minimize', () => mainWindow && mainWindow.minimize());
  ipcMain.on('win:maximize', () => {
    if (!mainWindow) return;
    if (mainWindow.isMaximized()) mainWindow.unmaximize();
    else mainWindow.maximize();
  });
  ipcMain.on('win:close', () => mainWindow && mainWindow.close());
  ipcMain.on('win:fullscreen', () => {
    if (!mainWindow) return;
    mainWindow.setFullScreen(!mainWindow.isFullScreen());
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
let staticInfo = null;

async function getStaticInfo() {
  if (staticInfo) return staticInfo;
  const cpu = await si.cpu();
  const osInfo = await si.osInfo();
  staticInfo = {
    cpuBrand: `${cpu.manufacturer || ''} ${cpu.brand || ''}`.replace(/\s+/g, ' ').trim(),
    cores: cpu.cores,
    hostname: osInfo.hostname,
    distro: `${osInfo.distro || ''} ${osInfo.release || ''}`.trim() || osInfo.platform,
    arch: osInfo.arch,
  };
  return staticInfo;
}

function pushStats() {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  mainWindow.webContents.send('sys:stats', {
    ...stats.light,
    ...stats.heavy,
    uptime: os.uptime(),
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
    const list = (procs.list || [])
      .slice()
      .sort((a, b) => b.cpu - a.cpu)
      .slice(0, 8)
      .map((p) => ({
        pid: p.pid,
        name: p.name,
        cpu: Math.round(p.cpu * 10) / 10,
        mem: Math.round(p.mem * 10) / 10,
      }));
    stats.heavy = {
      processes: { all: procs.all, running: procs.running, list },
      temp: temp && temp.main > 0 ? temp.main : null,
      disks: (disks || []).map((d) => ({ mount: d.mount, size: d.size, used: d.used })),
    };
    pushStats();
  } catch (err) {
    /* ignora falhas pontuais */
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
  for (const it of items.slice(0, 400)) {
    entries.push({ name: it.name, dir: it.isDirectory(), link: it.isSymbolicLink() });
  }
  entries.sort((a, b) => (a.dir === b.dir ? a.name.localeCompare(b.name) : a.dir ? -1 : 1));
  return { cwd: dir, entries };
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
// Ciclo de vida
// ---------------------------------------------------------------------------

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (!mainWindow) return;
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.focus();
  });

  // Links com target=_blank ou window.open vão para o navegador embutido.
  app.on('web-contents-created', (event, contents) => {
    if (contents.getType() === 'webview') {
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

    setInterval(pollLight, 1000);
    setInterval(pollHeavy, 3000);
    pollLight();
    pollHeavy();

    ipcMain.handle('sys:static', () => getStaticInfo());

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
