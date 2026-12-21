# AnymousDEX

Ambiente de trabalho para desktop Linux (Electron) inspirado no **Windows 10**:
janelas arrastáveis, barra de tarefas com busca, menu iniciar com tiles, widgets
na área de trabalho e um conjunto de apps que funcionam de verdade.

## O que tem

**Área de trabalho**
- Ícones de atalho (duplo clique abre; Enter também)
- **Widgets**: relógio/data, desempenho (CPU, RAM, rede) e notas rápidas (ligar/desligar nas Configurações)
- Papéis de parede embutidos: Hero (Windows 10), Fluxo, Aurora, Montanhas — ou imagem própria
- Menu de contexto no botão direito
- Tela de boot estilo Windows 10

**Barra de tarefas + menu iniciar**
- Botão Iniciar, busca de apps, Exibir Tarefas, botões dos apps abertos com rótulo
  e linha indicadora, bandeja com relógio/data, botão "mostrar área de trabalho"
- Menu iniciar: trilho lateral (Documentos, Imagens, Configurações, Desligar),
  lista de apps e **tiles coloridos**
- `Ctrl+K` foca a busca · tecla `Super` abre o menu iniciar

**Explorador de Arquivos**
- Navegação com histórico (voltar/avançar/acima), barra de endereço editável e barra lateral de locais
- Ordenação por nome, data, tipo e tamanho; busca por nome; itens ocultos
- Nova pasta, renomear (F2), mover para a Lixeira (Delete), abrir no Editor ou no Visualizador de imagens
- Menu de contexto no botão direito; atalhos F5, Enter, Backspace, Alt+←/→/↑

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

**Outros apps**
- Monitor do Sistema: CPU total e por núcleo, temperatura, RAM, swap, rede e top processos
- Calculadora, Calendário, Notas (salvamento automático) e Visualizador de imagens

**Visual**
- 4 temas planos: Claro (padrão, azul Windows), Escuro, Nord e Sakura
- Janelas com controles clássicos (minimizar/maximizar/fechar), arrastar, redimensionar,
  encaixe nas bordas, maximizar no topo, `Alt+Tab` e `Alt+F4`

## Rodar

```bash
npm install
npm start
```

Ou use o atalho instalado: `anymousdex` no terminal,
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
| `Ctrl+1` / `Ctrl+2` / `Ctrl+3` | Terminal / Navegador / Editor |
| `Ctrl+E` | Explorador de Arquivos |
| `Ctrl+4` | Configurações |
| `Ctrl+K` | Buscar apps na barra de tarefas |
| `Ctrl+Shift+T` | novo terminal |
| `Ctrl+Shift+W` | fechar aba do terminal |
| `Alt+Tab` / `Alt+F4` | alternar / fechar janela |
| `F11` | tela cheia |
| `Esc` | fechar configurações |

## Estrutura

```
main.js              processo principal (janela, PTY, telemetria, arquivos, diálogos)
preload.js           ponte segura (contextBridge) entre main e renderer
src/index.html       layout da interface
src/css/themes.css   paletas dos 4 temas
src/css/base.css     estilo geral (janelas, barra de tarefas, menu iniciar, apps)
src/js/themes.js     temas do app + temas do xterm
src/js/wallpapers.js papéis de parede SVG embutidos
src/js/settings.js   configurações persistentes (localStorage)
src/js/terminal.js   abas e instâncias do terminal
src/js/telemetry.js  painéis de CPU/RAM/rede/processos
src/js/files.js      Explorador de Arquivos
src/js/widgets.js    widgets da área de trabalho
src/js/browser.js    navegador embutido
src/js/editor.js     editor de texto
src/js/desktop.js    gerenciador de janelas, barra de tarefas, menu iniciar
src/js/app.js        relógio, temas, configurações, atalhos, splash
assets/anymousdex.svg    ícone do app
```

## Menu de aplicativos

Instalado em:
- `~/.local/bin/anymousdex` - launcher
- `~/.local/share/applications/anymousdex.desktop` - entrada do menu
- `~/.local/share/icons/hicolor/scalable/apps/anymousdex.svg` - ícone

## Licença

GPL-3.0
