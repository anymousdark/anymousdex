# AnymousDEX

Ambiente de trabalho para desktop Linux (Electron) inspirado no **Windows 10**:
janelas arrastáveis e redimensionáveis, barra de tarefas com busca, menu iniciar
com tiles, central de ações, widgets na área de trabalho e um conjunto de apps
que funcionam de verdade.

## Novidades da v0.8.0

- **Notas** com múltiplas notas (lista lateral, busca, renomear e salvamento automático).
- **Explorador de Arquivos** com abas (cada aba com seu próprio estado).
- **Histórico da área de transferência** (`Super+V`).
- **Busca global** no menu Iniciar (apps, configurações/ações e arquivos).
- **Mídia**: reprodutor de áudio/vídeo local com playlist e controles.
- **Captura de tela** com editor: recorte, caneta, retângulo, seta, texto, desfazer e restaurar.

## Capturas

| Área de trabalho | Menu Iniciar |
| --- | --- |
| ![Área de trabalho](docs/desktop.jpg) | ![Menu Iniciar](docs/menu-iniciar.jpg) |

| Central de Ações |
| --- |
| ![Central de Ações](docs/central-de-acoes.jpg) |

## O que tem

**Visual**
- Tema **escuro como padrão** (estilo Windows 10 dark), com 4 temas planos:
  Escuro (padrão), Claro, Nord e Sakura
- **Ícones do Windows 10**: subconjunto do tema de ícones Windows 10 para Linux
  do [B00merang Project](https://github.com/B00merang-Artwork/Windows-10),
  embutido em `assets/icons/win10/` (créditos em `assets/icons/win10/README.md`)
- Cantos retos, azul de destaque `#0078d4` (cor de destaque personalizável nas Configurações), papel de parede Hero do Windows 10
- **Efeitos acrílicos (blur)** na barra de tarefas, menu iniciar, flyouts e menus, com opção de desligar
- **Estilo dos ícones** configurável (colorido, monocromático ou alto contraste)
- **Pacote de ícones** à escolha entre os temas instalados no sistema
  (`/usr/share/icons`) ou o Windows 10 embutido, com fallback automático
- **Desempenho**: telemetria pesada só roda com o Monitor aberto ou widgets visíveis, cache das janelas externas e sem blur nas janelas (mantém fluidez ao arrastar/redimensionar)
- Métricas no padrão do Windows 10: barra de título de 32px e barra de tarefas de 40px
- **App de Configurações independente** no formato do Windows 10: Sistema, Desempenho, Dispositivos, Rede e Internet,
  Personalização, Apps, Contas, Hora e Idioma, Jogos, Acessibilidade, Privacidade, Atualização e Segurança e Sobre,
  com relógio 12/24h, formato de data, posição da barra, slideshow, cantos ativos, qualidade gráfica e FPS ao vivo
  volume/Wi-Fi reais, tema, cor de destaque, papel de parede e **reduzir animações**
- A janela se ajusta à tela (nunca fica maior que o monitor); se o compositor
  entregar uma janela maior, a barra de tarefas e os flyouts são reposicionados
  para dentro da área visível
- **Captura de tela** (`PrintScreen` ou `Super+Shift+S`) salva em `~/Imagens`
- **Bloqueio automático** por inatividade, relógio com segundos opcionais e **Não perturbe**
- Ícones da área de trabalho classificáveis por nome/tipo pelo menu de contexto

**Área de trabalho**
- Ícones de atalho (duplo clique abre; Enter também), **arrastáveis** com posição salva,
  redimensionáveis (pequeno/médio/grande), ocultáveis e reorganizáveis pelo menu de contexto
- **Widgets opcionais** (desligados por padrão, ligar nas Configurações): relógio/data com
  progresso do dia, desempenho (CPU, RAM, disco, rede, temperatura e tempo ligado), ações
  rápidas (apps + bloquear) e notas rápidas com contador/indicador de salvamento; cada
  widget recolhe/expande com animação e o estado é salvo
- **8 papéis de parede embutidos**: Hero (Windows 10), Fluxo, Aurora, Montanhas,
  Pôr do sol, Oceano, Floresta e Grafite — ou imagem própria
- Menu de contexto no botão direito (com Exibir ícones, tamanhos e organizar)
- Tela de boas-vindas preta com letras azul neon

**Barra de tarefas + menu iniciar**
- **Menu iniciar redimensionável** (arraste o canto superior direito; tamanho salvo)
- **Desktops virtuais** no Exibir Tarefas (criar, trocar e ver quantas janelas em cada um;
  `Ctrl+Super+←/→` alterna)
- **Janelas de apps externos do sistema** aparecem na barra de tarefas (ativar, minimizar e fechar pelo menu de contexto)
- **Fixar apps** na barra, **jump lists** no botão direito e **auto-hide** configurável
- Botão Iniciar, busca de apps, Exibir Tarefas, botões dos apps abertos **só com ícone**
  (sem nomes) e linha indicadora, bandeja com relógio/data, botão "mostrar área de trabalho"
- Bandeja clicável: rede abre a Central de Ações, volume silencia/ativa o som,
  escudo abre as Configurações, energia abre Suspender/Desligar/Reiniciar
  (**ações reais do sistema**, com confirmação)
- Menu iniciar: trilho lateral (Documentos, Imagens, Configurações, Desligar),
  lista de apps (os nossos + **aplicativos instalados no Linux**, com ícones e busca)
  e **tiles coloridos** (arrastáveis livremente pelo mosaico, ocultáveis e adicionáveis
  pelo menu de contexto; tile do calendário ao vivo com dia e mês)
- Menu do usuário (iniciais, Configurações, Bloquear, Sair)
- `Ctrl+K` foca a busca · tecla `Super` abre o menu iniciar

**Central de Ações, calendário e notificações**
- **Flyout de Rede e Bluetooth** (abas Wi-Fi/Bluetooth): lista de redes Wi-Fi reais
  (SSID, sinal, conectar, selo "salva" para conexões guardadas no sistema),
  dispositivos Bluetooth emparelhados (conectar/desconectar),
  toggles de Wi-Fi e Bluetooth;
- Central de Ações com
  **volume real do sistema** (slider + mudo, via PipeWire),
  **estado real do Wi-Fi** (liga/desliga e SSID conectado), Bluetooth, Modo avião,
  Ponto de acesso, Localização e Luz noturna; notificações com botão de limpar
  tudo e contador (badge) no sino
- Luz noturna aplica uma camada quente na tela; modo avião desliga Wi-Fi/Bluetooth
- Calendário completo (42 dias, mês anterior/próximo, dia atual, eventos e "Hoje")
- Toasts de confirmação (volume, lixeira, modo avião etc.)

**Tela de bloqueio**
- `Ctrl+Alt+L` ou `Meta+L` bloqueia; relógio e data grandes; clique mostra o login,
  digitar a senha e Enter (ou seta →) desbloqueia
- Atalhos são ignorados enquanto bloqueado
- Senha opcional da conta ao desbloquear (autenticação PAM via pamtester; só ativa
  depois de confirmar a senha)

**Explorador de Arquivos**
- Navegação com histórico (voltar/avançar/acima), barra de endereço editável e barra lateral de locais
- Ordenação por nome, data, tipo e tamanho; busca por nome; itens ocultos
- **Multi-seleção** (Ctrl+clique, Shift+clique, Ctrl+A e arrastando o mouse na área vazia) e **área de transferência** (Ctrl+C, Ctrl+X, Ctrl+V)
- **Abrir terminal aqui** (no menu de contexto, já no diretório atual)
- Nova pasta, **novo arquivo**, renomear (F2), mover para a Lixeira (Delete, com notificação), abrir no Editor ou no Visualizador de imagens
- **Compactar em ZIP**, **extrair ZIP** e **ZIP com senha** (criptografia) pelo menu de contexto
- **Arrastar e soltar** para pastas e locais da barra lateral (Ctrl copia), **Propriedades**
  do item e **painel de prévia** (texto, imagem e pasta)
- **Lixeira** com restaurar itens e esvaziar (confirmação antes de apagar de vez)
- Menu de contexto no botão direito; atalhos F5, Enter, Backspace, Alt+←/→/↑

**Terminal**
- PTY real (`node-pty` + `xterm.js`), abas, 256 cores e truecolor
- **Busca no terminal** (`Ctrl+Shift+F`, com próximo/anterior)
- `Ctrl+Shift+T` novo terminal · `Ctrl+Shift+W` fecha a aba

**Navegador próprio**
- **Abas** (`Ctrl+T`, `Ctrl+W`, `Ctrl+Tab`, `Ctrl+Shift+T` restaura a aba fechada), barra de endereço (`Ctrl+L`), voltar/avançar,
  recarregar (`F5`), página inicial e barra de progresso
- **Favoritos** (`Ctrl+D`; clique para abrir, botão direito remove)
- **Zoom** (`Ctrl++`, `Ctrl+-`, `Ctrl+0` restaura)
- **Downloads** com progresso, cancelar, abrir arquivo/pasta e **histórico global** com busca e limpar
- Webview criada só quando usada (economia de memória); popups (`target=_blank`) abrem na mesma janela

**Editor de texto**
- CodeMirror com números de linha, realce de sintaxe (JS, HTML, CSS, Markdown,
  shell, Python, C/C++, YAML, JSON…), fechamento de colchetes e linha ativa
- Quebra de linha, ir para linha (Ctrl+G), autosave opcional, status linha/coluna,
  duplicar linha (Ctrl+D), comentar (Ctrl+/), tabulação 2/4/8
- `Ctrl+O` abrir · `Ctrl+S` salvar · `Ctrl+Shift+S` salvar como

**Outros apps**
- Monitor do Sistema: CPU total e por núcleo, temperatura, RAM, swap, rede, top processos
  e **finalizar processo** (com confirmação)
- **Paint**: pincel, borracha, balde de tinta, formas (linha/retângulo/elipse) com pré-visualização,
  abrir imagem, desfazer e salvar PNG
- **Paint avançado**: texto, seleção com copiar/recortar/colar/apagar/mover, conta-gotas, espelhar e girar
- **Campo Minado**: níveis, bandeiras, chord, cronômetro e recordes
- **Clima**: dados reais da Open-Meteo, busca de cidade, 7 dias, próximas horas e °C/°F
- **Cronômetro** com voltas, **Tarefas** (lista com filtros e salvamento automático) e
  **Captura de tela** (preview, atraso de 3s e salvar como)
- Calculadora com **histórico** (clique para reutilizar) e **memória** (MC/MR/M+/M−),
  **Calendário com eventos** (criar/editar/excluir/concluir, cores e integração com o flyout),
  Notas com múltiplas notas (Markdown, cores, fixar, ordenar, duplicar, exportar/importar,
  salvamento automático)
- Visualizador de imagens com **zoom, rotação, ajustar, navegar pela pasta** e definir como papel de parede

**Janelas**
- Arrastar, **redimensionar pelas 8 bordas/cantos com o cursor certo** (`ns/ew/nesw/nwse-resize`),
  tamanho mínimo respeitado e geometria salva
- Encaixe nas bordas, maximizar no topo (ou duplo clique), restaurar,
  `Alt+Tab` (com ícones), `Alt+F4`, `F11` tela cheia
- Fechar um app encerra o estado/processos dele: o navegador fecha as abas/webviews
  e o terminal encerra as sessões; ao reabrir vem uma janela limpa

## Rodar

```bash
npm install
npm start
```

Ou use o atalho instalado: `anymousdex` no terminal,
ou o ícone no menu de aplicativos.

## Interface real (modo shell)

O AnymousDEX também roda como **interface de desktop em tela cheia**, ocupando a
tela inteira como um ambiente de trabalho de verdade:

```bash
anymousdex --shell        # interface em tela cheia
anymousdex --windowed     # força janela 1440x900 (desenvolvimento)
ANIMOUSDEX_SHELL=1 anymousdex
```

São **dois pacotes separados**:

- `anymousdex` — o app (abre como janela normal no seu desktop).
- `anymousdex-desktop` — a **interface real**: instala a sessão de login (labwc),
  o script de sessão e as dependências do compositor. Ele depende do app.

O pacote da interface instala a sessão de login em `/usr/share/wayland-sessions`:

- `/usr/share/xsessions/anymousdex.desktop` (X11, com openbox) para GDM, LightDM, SDDM etc.;
- `/usr/share/wayland-sessions/anymousdex.desktop` (Wayland, com o compositor **cage**)
  para gerenciadores que só listam sessões Wayland, como o cutefish-dm;
- `/usr/share/wayland-sessions/anymousdex-labwc.desktop` (Wayland com **labwc**, que
  gerencia janelas de apps externos com decorações).

Abrir uma pasta ou arquivo em outro app reaproveita a instância que já está aberta
(instância única) e abre no Explorador/Editor/Imagens certo.

Abrir uma pasta no gerenciador de arquivos do sistema agora abre o AnymousDEX
(o app é registrado como manipulador de diretórios).

Escolha "AnymousDEX" na tela de login e a interface inicia em tela cheia.
Para sair, use o menu de energia da barra de tarefas.

Para integrar na mão (sem o `.deb`):

```bash
./scripts/install-session.sh        # instala a sessão (precisa de sudo)
./scripts/install-session.sh --now  # abre a interface agora, na sessão atual
./scripts/install-session.sh --uninstall
```

O menu de aplicativos também ganha o atalho **"AnymousDEX (interface em tela cheia)"**.
Em modo shell o app usa o **modo econômico de memória** por padrão (sem GPU e com
heap limitado); use `--high-performance` para desligar.

![Interface em tela cheia](docs/interface.jpg)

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
| `Super` (Meta) | abrir/fechar o menu iniciar |
| `Super+D` | mostrar/restaurar a área de trabalho |
| `Super+E` | abrir o Explorador de Arquivos |
| `Super+I` | abrir as Configurações |
| `Super+Tab` | Exibir Tarefas |
| `Super+←/→/↑/↓` | encaixar à esquerda/direita, maximizar, restaurar/minimizar |
| `Ctrl+Alt+L` / `Meta+L` | bloquear a tela |
| `Alt+Tab` / `Alt+F4` | alternar / fechar janela |
| `Alt+F12` | recarregar a interface no lugar (sem sair da sessão) |
| `F1` | abrir Configurações |
| `PrintScreen` / `Super+Shift+S` | captura de tela |
| `Super+V` | histórico da área de transferência |
| `Ctrl+Shift+F` | buscar no terminal |
| `Ctrl+Shift+Esc` | abrir Monitor do Sistema |
| `F11` | tela cheia |
| `Esc` | fechar flyouts, menu iniciar, Exibir Tarefas e Configurações |

## Estrutura

```
main.js                    processo principal (janela, PTY, telemetria, arquivos, diálogos)
preload.js                 ponte segura (contextBridge) entre main e renderer
src/index.html             layout da interface (sprite SVG + ícones do tema)
src/css/themes.css         paletas dos 4 temas (escuro padrão)
src/css/base.css           estilo geral (janelas, barra de tarefas, menu iniciar, apps)
src/js/icons.js            carrega os ícones do tema Windows 10 (AdexIcons)
src/js/icons-data.js       manifesto de ícones por tamanho (gerado do assets)
src/js/themes.js           temas do app + temas do xterm
src/js/wallpapers.js       papéis de parede SVG embutidos
src/js/settings.js         configurações persistentes (localStorage)
src/js/terminal.js         abas e instâncias do terminal
src/js/telemetry.js        painéis de CPU/RAM/rede/processos
src/js/files.js            Explorador de Arquivos
src/js/widgets.js          widgets da área de trabalho
src/js/browser.js          navegador embutido
src/js/editor.js           editor de texto
src/js/paint.js            Paint (canvas, pincel, borracha, desfazer, salvar PNG)
src/js/timer.js            Cronômetro com voltas
src/js/todo.js             Lista de tarefas com filtros e persistência
src/js/desktop.js          gerenciador de janelas, barra de tarefas, menu iniciar
src/js/flyouts.js          Central de Ações, calendário, bandeja, poder, usuário, tela de bloqueio
src/js/app.js              relógio, temas, configurações, atalhos, splash
assets/anymousdex.svg      ícone do app
assets/icons/win10/        ícones do tema Windows 10 para Linux (ver README local)
scripts/anymousdex-session.sh  inicia a sessão X11 (openbox + shell)
scripts/anymousdex.desktop     entrada da sessão X11 em /usr/share/xsessions
scripts/anymousdex-wayland-session.sh  inicia a sessão Wayland (cage)
scripts/anymousdex-wayland.desktop     entrada da sessão Wayland
```

## Menu de aplicativos

Instalado em:
- `~/.local/bin/anymousdex` - launcher
- `~/.local/share/applications/anymousdex.desktop` - entrada do menu
- `~/.local/share/icons/hicolor/scalable/apps/anymousdex.svg` - ícone

## Créditos

- Ícones: [B00merang-Artwork/Windows-10](https://github.com/B00merang-Artwork/Windows-10)
  (B00merang Project) - subconjunto usado na interface, detalhes em
  `assets/icons/win10/README.md`.

## Licença

GPL-3.0
