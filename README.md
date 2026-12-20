# Nordex

Terminal sci-fi e monitor de sistema para desktop Linux (Electron), inspirado no
visual do eDEX-UI / AnymousDEX.

```
┌──────────────────────────────────────────────────────────────┐
│ NORDEX ▚  terminal · monitor de sistema        12:34:56      │
├───────────────────────────────────┬──────────────────────────┤
│  terminal 1 │ terminal 2 │ +     │  CPU · MEMÓRIA · REDE    │
│                                   │  PROCESSOS               │
│  $ ~                              │  ARQUIVOS                │
│                                   │                          │
├───────────────────────────────────┴──────────────────────────┤
│ ● online   Ctrl+Shift+T novo...      up 2h   host · distro    │
└──────────────────────────────────────────────────────────────┘
```

## O que tem

- **Terminal real** (PTY via `node-pty` + `xterm.js`) com abas, 256 cores e truecolor
- **Telemetria em tempo real**: CPU (total + por núcleo, com gráfico), temperatura,
  RAM, swap, rede (RX/TX com gráfico) e top processos por CPU
- **Navegador de arquivos** que segue o diretório do terminal ativo (via `/proc/<pid>/cwd`)
- **6 temas**: Nord, Void, Ember, Sakura, Matrix, Ice - salvos localmente
- Janela sem bordas com barra de título própria, relógio e atalhos

## Rodar

```bash
npm install
npm start
```

## Atalhos

| Atalho | Ação |
| --- | --- |
| `Ctrl+Shift+T` | novo terminal |
| `Ctrl+Shift+W` | fecha a aba atual |
| `F11` | tela cheia |

## Estrutura

```
main.js              processo principal (janela, PTY, telemetria, arquivos)
preload.js           ponte segura (contextBridge) entre main e renderer
src/index.html       layout da interface
src/css/themes.css   paletas dos 6 temas
src/css/base.css     estilo geral
src/js/themes.js     temas do app + temas do xterm
src/js/terminal.js   abas e instâncias do terminal
src/js/telemetry.js  painéis de CPU/RAM/rede/processos
src/js/files.js      navegador de arquivos
src/js/app.js        relógio, temas, botões da janela, atalhos
```

## Menu de aplicativos

O instalador cria `~/.local/bin/nordex` (launcher) e
`~/.local/share/applications/nordex.desktop`, então o app aparece no menu
como qualquer outro programa. O ícone fica em
`~/.local/share/icons/hicolor/scalable/apps/nordex.svg`.

## Licença

GPL-3.0
