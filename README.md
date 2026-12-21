# AnymousDEX

Ambiente de trabalho sci-fi para desktop Linux (Electron) - terminal, navegador,
editor de texto e monitor de sistema num só app, com dock estilo XFCE.

## O que tem

**Dock de apps** (parte de baixo)
- Terminal · Navegador · Editor · Configurações
- Atalhos: `Ctrl+1` terminal, `Ctrl+2` navegador, `Ctrl+3` editor, `Ctrl+4` config

**Terminal**
- PTY real (`node-pty` + `xterm.js`), abas, 256 cores e truecolor
- `Ctrl+Shift+T` novo terminal · `Ctrl+Shift+W` fecha a aba

**Navegador próprio**
- Webview embutida com barra de endereço, voltar/avançar, recarregar
- Página inicial configurável; popups (`target=_blank`) abrem na mesma janela

**Editor de texto**
- CodeMirror com números de linha, realce de sintaxe (JS, HTML, CSS, Markdown,
  shell, Python, C/C++, YAML, JSON…), fechamento de colchetes e linha ativa
- `Ctrl+O` abrir · `Ctrl+S` salvar · `Ctrl+Shift+S` salvar como
- Clique em um arquivo no painel ARQUIVOS da sidebar pra abrir direto no editor

**Monitor de sistema**
- CPU total + por núcleo com gráfico, temperatura, RAM, swap
- Rede (RX/TX com gráfico), top processos por CPU
- Navegador de arquivos que segue o diretório do terminal ativo

**Visual**
- 6 temas: Nord, Void, Ember, Sakura, Matrix, Ice (salvos localmente)
- Janela sem bordas, barra de título própria, relógio e fonte de tamanho ajustável

## Rodar

```bash
npm install
npm start
```

Ou use o atalho instalado: `anymousdex` no terminal (alias `nordex` também funciona),
ou o ícone no menu de aplicativos.

## Build

```bash
npm run build:deb   # gera dist/anymousdex_<versao>_amd64.deb
npm run build:win   # gera dist/AnymousDEX-win32-x64-<versao>.zip (com AnymousDEX.exe)
```

O instalador `.exe` (NSIS) precisa do Wine numa máquina Linux - o pacote Windows
sai como portátil (`.exe` + arquivos ao lado) dentro do zip.

## Atalhos gerais

| Atalho | Ação |
| --- | --- |
| `Ctrl+1..4` | trocar de app no dock |
| `Ctrl+Shift+T` | novo terminal |
| `Ctrl+Shift+W` | fechar aba do terminal |
| `F11` | tela cheia |
| `Esc` | fechar configurações |

## Estrutura

```
main.js              processo principal (janela, PTY, telemetria, arquivos, diálogos)
preload.js           ponte segura (contextBridge) entre main e renderer
src/index.html       layout da interface
src/css/themes.css   paletas dos 6 temas
src/css/base.css     estilo geral (dock, painéis, editor, navegador, configurações)
src/js/themes.js     temas do app + temas do xterm
src/js/settings.js   configurações persistentes (localStorage)
src/js/terminal.js   abas e instâncias do terminal
src/js/telemetry.js  painéis de CPU/RAM/rede/processos
src/js/files.js      navegador de arquivos
src/js/browser.js    navegador embutido
src/js/editor.js     editor de texto
src/js/app.js        relógio, temas, dock, configurações, atalhos
assets/nordex.svg    ícone do app
```

## Menu de aplicativos

Instalado em:
- `~/.local/bin/nordex` - launcher
- `~/.local/share/applications/nordex.desktop` - entrada do menu
- `~/.local/share/icons/hicolor/scalable/apps/nordex.svg` - ícone

## Licença

GPL-3.0
