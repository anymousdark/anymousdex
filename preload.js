'use strict';

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('anymousdex', {
  pty: {
    create: (opts) => ipcRenderer.invoke('pty:create', opts),
    write: (id, data) => ipcRenderer.send('pty:input', { id, data }),
    resize: (id, cols, rows) => ipcRenderer.send('pty:resize', { id, cols, rows }),
    kill: (id) => ipcRenderer.send('pty:kill', { id }),
    setActive: (id) => ipcRenderer.send('pty:active', { id }),
    onData: (cb) => ipcRenderer.on('pty:data', (event, payload) => cb(payload)),
    onExit: (cb) => ipcRenderer.on('pty:exit', (event, payload) => cb(payload)),
  },
  stats: {
    on: (cb) => ipcRenderer.on('sys:stats', (event, payload) => cb(payload)),
    staticInfo: () => ipcRenderer.invoke('sys:static'),
    setHeavy: (on) => ipcRenderer.send('stats:heavy', on),
  },
  hardware: {
    status: () => ipcRenderer.invoke('sys:hardware'),
    volume: (payload) => ipcRenderer.invoke('sys:volume', payload),
    wifi: (enabled) => ipcRenderer.invoke('sys:wifi', enabled),
    brightness: (action, value) => ipcRenderer.invoke('sys:brightness', action, value),
    wifiList: () => ipcRenderer.invoke('sys:wifi-list'),
    wifiConnect: (payload) => ipcRenderer.invoke('sys:wifi-connect', payload),
    btList: () => ipcRenderer.invoke('sys:bt-list'),
    btPower: (enabled) => ipcRenderer.invoke('sys:bt-power', enabled),
    btAction: (payload) => ipcRenderer.invoke('sys:bt-action', payload),
  },
  system: {
    apps: () => ipcRenderer.invoke('sys:apps'),
    version: () => ipcRenderer.invoke('sys:version'),
    screenshot: () => ipcRenderer.invoke('shell:screenshot'),
    extWindows: () => ipcRenderer.invoke('sys:ext-windows'),
    extWindowAction: (payload) => ipcRenderer.invoke('sys:ext-window-action', payload),
    launchApp: (file) => ipcRenderer.invoke('sys:launch-app', file),
    power: (action) => ipcRenderer.invoke('sys:power', action),
    killProcess: (pid) => ipcRenderer.invoke('sys:kill-process', pid),
  },
  files: {
    on: (cb) => ipcRenderer.on('fs:dir', (event, payload) => cb(payload)),
    list: (path) => ipcRenderer.invoke('fs:list', path),
    places: () => ipcRenderer.invoke('fs:places'),
    mkdir: (dir, name) => ipcRenderer.invoke('fs:mkdir', dir, name),
    rename: (oldPath, newName) => ipcRenderer.invoke('fs:rename', oldPath, newName),
    trash: (target) => ipcRenderer.invoke('fs:trash', target),
    restore: (target) => ipcRenderer.invoke('fs:trash-restore', target),
    emptyTrash: () => ipcRenderer.invoke('fs:trash-empty'),
    read: (path) => ipcRenderer.invoke('fs:read', path),
    write: (path, content) => ipcRenderer.invoke('fs:write', { path, content }),
    copy: (from, to) => ipcRenderer.invoke('fs:copy', { from, to }),
    move: (from, to) => ipcRenderer.invoke('fs:move', { from, to }),
    readImage: (path) => ipcRenderer.invoke('fs:readImage', path),
    zipCreate: (payload) => ipcRenderer.invoke('fs:zip-create', payload),
    zipExtract: (payload) => ipcRenderer.invoke('fs:zip-extract', payload),
    search: (query) => ipcRenderer.invoke('shell:search-files', query),
  },
  paint: {
    saveImage: (dataURL) => ipcRenderer.invoke('paint:saveImage', dataURL),
  },
  dialog: {
    openFile: () => ipcRenderer.invoke('dialog:openFile'),
    saveFile: (path, content) => ipcRenderer.invoke('dialog:saveFile', { path, content }),
    openImage: () => ipcRenderer.invoke('dialog:openImage'),
    openMedia: () => ipcRenderer.invoke('dialog:openMedia'),
  },
  browser: {
    onOpenUrl: (cb) => ipcRenderer.on('browser:open-url', (event, url) => cb(url)),
  },
  clipboard: {
    list: () => ipcRenderer.invoke('clipboard:list'),
    copy: (id) => ipcRenderer.invoke('clipboard:copy', id),
    remove: (id) => ipcRenderer.invoke('clipboard:remove', id),
    clear: () => ipcRenderer.invoke('clipboard:clear'),
    onChange: (cb) => ipcRenderer.on('clipboard:changed', () => cb()),
  },
  onOpenPath: (cb) => ipcRenderer.on('shell:open-path', (event, item) => cb(item)),
  window: {
    minimize: () => ipcRenderer.send('win:minimize'),
    maximize: () => ipcRenderer.send('win:maximize'),
    close: () => ipcRenderer.send('win:close'),
    fullscreen: () => ipcRenderer.send('win:fullscreen'),
  },
  app: {
    relaunch: () => ipcRenderer.send('app:relaunch'),
  },
});
