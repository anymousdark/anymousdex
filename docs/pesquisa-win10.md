# Pesquisa: apps e componentes padrão do Windows 10 × AnymousDEX

> **Projeto:** AnymousDEX 0.7.31 · **Data:** 23/12/2026
> **Objetivo:** mapear o que o Windows 10 traz de fábrica, o que o AnymousDEX já cobre, o que falta e o que vale a pena priorizar.
> **Fontes:** `README.md` e código em `src/` do AnymousDEX; material da Microsoft sobre os apps embutidos do Windows 10 (Windows Experience Blog, Microsoft Press Store) e páginas de referência, conferidos por busca na web.

## Legenda de status

| Status | Significado |
| --- | --- |
| **Tem** | Existe um app dedicado no AnymousDEX com a função principal do app do Windows 10. |
| **Equivalente** | Não existe o app específico, mas outro app ou parte da interface cobre boa parte do uso, com limitações. |
| **Falta** | Não há equivalente no AnymousDEX. |

---

## 1. Apps e componentes do Windows 10

A lista abaixo reúne os apps que vêm com o Windows 10 (nas versões de consumidor), agrupados por categoria. Alguns itens variam por edição, região e versão; a tabela reflete o conjunto típico.

### 1.1 Shell, sistema e ferramentas

| App do Windows 10 | O que faz | No AnymousDEX | Observação |
| --- | --- | --- | --- |
| **Configurações** | Central de ajustes do sistema: sistema, dispositivos, rede, contas, privacidade, apps, hora, acessibilidade e atualização. | **Tem** | App próprio com as seções Sistema, Aparência, Terminal, Navegador, Editor e Sobre. |
| **Explorador de Arquivos** | Navegar em discos e pastas, copiar, mover, renomear, excluir, compactar, pesquisar e abrir arquivos. | **Tem** | Multi-seleção, área de transferência, ZIP com senha, lixeira, terminal aqui, busca e ordenação. |
| **Conexão de Área de Trabalho Remota** | Conectar a outro PC via RDP. | **Falta** | O Terminal permite `ssh`, mas não há cliente RDP. |
| **Assistência Rápida** | Compartilhar a tela/controle do PC com outra pessoa para suporte. | **Falta** | — |
| **Segurança do Windows** | Antivírus, firewall, proteção contra ransomware e histórico de ameaças. | **Falta** | O escudo da bandeja apenas abre as Configurações. |
| **Loja da Microsoft** | Descobrir, instalar e atualizar apps, jogos, filmes e músicas. | **Falta** | O menu Iniciar lista apps instalados no Linux, mas não há loja. |
| **Cortana** | Assistente pessoal com voz e texto: lembretes, buscas, perguntas e comandos. | **Equivalente** | Existe a busca do menu Iniciar, mas sem assistente de voz. |
| **Pesquisa do Windows** | Buscar apps, arquivos, pastas, configurações, ações e conteúdo da web. | **Equivalente** | Busca apps e aplicativos instalados; não busca arquivos, configurações nem conteúdo. |
| **Seu Telefone (Phone Link)** | Espelhar notificações, SMS, fotos e chamadas do celular. | **Falta** | — |
| **Hub de Comentários** | Reportar problemas e enviar sugestões à Microsoft. | **Falta** | Sem equivalente interno (não faz sentido no contexto Linux). |
| **Obter Ajuda / Dicas** | Tutoriais e suporte passo a passo do sistema. | **Falta** | — |
| **Área de Tinta do Windows (Ink Workspace)** | Central de tinta: bloco de esboço, captura de tela e anotações com caneta. | **Equivalente** | Paint e Captura de tela cobrem parte do fluxo, sem suporte a caneta. |
| **Barra de Jogos do Xbox** | Sobreposição em jogos: captura, gravação, chat e widgets de desempenho. | **Falta** | — |

### 1.2 Acessórios e utilitários clássicos

| App do Windows 10 | O que faz | No AnymousDEX | Observação |
| --- | --- | --- | --- |
| **Bloco de Notas** | Editor de texto simples e extremamente rápido para anotações e arquivos de configuração. | **Tem** | Editor com CodeMirror, realce de sintaxe e abrir/salvar. |
| **WordPad** | Editor de texto rico (negrito, cores, parágrafos, imagens) e documentos RTF. | **Equivalente** | O Editor trabalha com texto puro/código, não com formatação rich text. |
| **Paint** | Desenho e edição simples de imagens: pincel, formas, texto, recorte, redimensionamento. | **Tem** | Pincel, borracha, balde, formas, abrir imagem, desfazer e salvar PNG. |
| **Paint 3D** | Criar e editar modelos 3D simples e misturar elementos 2D/3D. | **Falta** | — |
| **Visualizador 3D** | Abrir e girar modelos 3D. | **Falta** | — |
| **Ferramenta de Captura** | Capturar uma região livre, retângulo, janela ou tela inteira e anotar. | **Equivalente** | Há Captura de tela com preview, atraso e salvar como; falta recorte de região. |
| **Captura e Esboço (Snip & Sketch)** | Sucessora da Ferramenta de Captura: recorte, anotação, compartilhamento e atraso. | **Equivalente** | Mesmo caso acima; sem anotação nem recorte por região. |
| **Calculadora** | Cálculos padrão, científica, programador, datas e conversores de unidade/moeda. | **Tem** | Modo padrão com histórico persistente e memória; faltam os outros modos. |
| **Mapa de Caracteres** | Ver e inserir caracteres, símbolos e emojis de qualquer fonte. | **Falta** | — |
| **Painel de Entrada Matemática** | Escrever fórmulas à mão e inseri-las em documentos. | **Falta** | — |
| **Gravador de Passos** | Gravar cliques e telas para documentar um problema ou tutorial. | **Falta** | — |
| **Fax e Digitalização do Windows** | Enviar fax e digitalizar documentos. | **Falta** | Depende de modem/scanner e de infraestrutura do sistema. |
| **Prompt de Comando** | Shell de texto clássico do Windows. | **Tem** | Terminal com PTY real do sistema. |
| **PowerShell** | Shell e linguagem de automação do Windows. | **Tem** | Terminal com shell do sistema (bash/zsh etc.). |
| **Windows Terminal** | Terminal moderno com abas, painéis, perfis e busca. | **Tem** | Abas, truecolor, busca, novo/fechar aba. |

### 1.3 Mídia, fotos e comunicação

| App do Windows 10 | O que faz | No AnymousDEX | Observação |
| --- | --- | --- | --- |
| **Fotos** | Galeria com álbuns, linha do tempo e edição básica (recortar, girar, filtros). | **Equivalente** | Visualizador com zoom, rotação, ajustar, navegar pela pasta e definir papel de parede; sem biblioteca/edição. |
| **Câmera** | Tirar fotos e gravar vídeos com a webcam. | **Falta** | — |
| **Gravador de Voz** | Gravar, renomear, recortar e compartilhar áudio do microfone. | **Falta** | — |
| **Filmes e TV** | Reproduzir vídeos locais e comprados, com legendas e lista de reprodução. | **Falta** | O Navegador reproduz vídeo da web, mas não há player local. |
| **Groove Música** | Reproduzir música local e da nuvem, criar playlists. | **Falta** | — |
| **Reprodutor Multimídia do Windows** | Player clássico de áudio, vídeo e CDs, com biblioteca. | **Falta** | — |
| **Correio (Mail)** | Ler e enviar e-mail de várias contas, com anexos e pastas. | **Falta** | — |
| **Calendário** | Ver a agenda, criar eventos, lembretes e convites (integrado ao Correio). | **Tem** | App mensal e calendário da Central de Ações; eventos ainda são limitados. |
| **Pessoas** | Agenda de contatos integrada a contas Microsoft, Google e outros serviços. | **Falta** | — |
| **Skype** | Chamadas de voz/vídeo e mensagens. | **Falta** | Pode ser usado via Navegador web. |
| **Microsoft Teams** | Chat, reuniões e colaboração. | **Falta** | Pode ser usado via Navegador web. |
| **Xbox** | Loja e comunidade de jogos, streaming do console, conquistas e DVR. | **Falta** | — |

### 1.4 Informação, produtividade e outros

| App do Windows 10 | O que faz | No AnymousDEX | Observação |
| --- | --- | --- | --- |
| **Mapas** | Mapa mundial, busca de lugares, rotas e trânsito. | **Falta** | — |
| **Tempo** | Previsão atual e por hora/dia para várias cidades. | **Falta** | — |
| **Notícias** | Notícias agregadas por assunto e fonte. | **Falta** | — |
| **Esportes** | Placar, notícias e tabelas de campeonatos. | **Falta** | — |
| **Finanças (Money)** | Cotações, notícias de mercado e simuladores. | **Falta** | — |
| **OneNote** | Caderno digital com seções, páginas, tinta e sincronização. | **Falta** | O app Notas cobre anotações simples. |
| **Notas Adesivas** | Post-its na área de trabalho que ficam abertos e são salvos. | **Tem** | Notas com lista, pesquisa e salvamento automático. |
| **Alarmes e Relógio** | Alarme, timer, cronômetro e relógio mundial. | **Equivalente** | Há Cronômetro com voltas; faltam alarme, timer e relógio mundial. |
| **OneDrive** | Sincronizar arquivos entre PC, celular e nuvem. | **Falta** | — |
| **Hub do Office** | Atalhos para Word, Excel, PowerPoint e documentos recentes. | **Falta** | — |
| **Portal de Realidade Misturada** | Central de VR/AR do Windows. | **Falta** | Fora do escopo provável. |
| **Paciência (Solitaire Collection)** | Jogos de cartas: Klondike, Spider, FreeCell, Pirâmide e TriPeaks. | **Falta** | — |

### 1.5 Acessibilidade

| App do Windows 10 | O que faz | No AnymousDEX | Observação |
| --- | --- | --- | --- |
| **Lupa** | Ampliar parte da tela ou a tela inteira. | **Falta** | Não há zoom de interface além do zoom do Navegador e do Editor. |
| **Teclado Virtual** | Digitar com mouse, toque ou caneta a partir de uma imagem de teclado. | **Falta** | — |
| **Narrador** | Leitor de tela por voz para navegar e operar o sistema. | **Falta** | Requer cuidado de acessibilidade em toda a interface. |
| **Reconhecimento de Fala** | Controlar o Windows e ditar texto por voz. | **Falta** | — |

### 1.6 Navegadores

| App do Windows 10 | O que faz | No AnymousDEX | Observação |
| --- | --- | --- | --- |
| **Microsoft Edge** | Navegador padrão do Windows 10, com abas, favoritos, downloads, modo privado e leitura. | **Equivalente** | Navegador próprio com abas, favoritos e zoom; faltam downloads, histórico e modo privado. |
| **Internet Explorer** | Navegador legado mantido por compatibilidade. | **Equivalente** | O Navegador cobre o uso básico. |

### 1.7 Resumo

Das 58 entradas mapeadas:

- **10 têm** app dedicado no AnymousDEX (Configurações, Explorador de Arquivos, Bloco de Notas, Paint, Calculadora, Prompt de Comando, PowerShell, Windows Terminal, Calendário e Notas Adesivas);
- **10 têm equivalente** (Cortana, Pesquisa do Windows, Área de Tinta, WordPad, Ferramenta de Captura, Captura e Esboço, Fotos, Alarmes e Relógio, Edge e Internet Explorer);
- **38 faltam**.

A maior lacuna está em **mídia** (música, vídeo, câmera, gravador de voz), **comunicação** (correio, contatos, chat), **acessibilidade** (lupa, teclado virtual, narrador), **informação** (tempo, mapas, notícias) e **utilitários de captura/anotação**.

---

## 2. O que o AnymousDEX já cobre bem

O projeto não é só um tema: a base existente já entrega um ambiente de trabalho utilizável.

- **Shell completo:** menu Iniciar com tiles, busca, trilho lateral, menu do usuário, barra de tarefas, bandeja, Exibir Tarefas e desktops virtuais.
- **Central de Ações:** volume real, Wi-Fi, Bluetooth, modo avião, luz noturna, calendário e notificações.
- **Janelas:** arrastar, redimensionar pelas 8 bordas, encaixe, maximizar/restaurar, Alt+Tab, Alt+F4, F11, geometria salva.
- **Produtividade:** Explorador de Arquivos avançado, Terminal com PTY, Navegador com abas/favoritos, Editor com realce de sintaxe.
- **Criação e mídia:** Paint, Visualizador de imagens, Captura de tela.
- **Utilidades:** Calculadora, Calendário, Notas, Cronômetro, Tarefas, Monitor do Sistema.
- **Personalização:** 4 temas, 8 papéis de parede, widgets, ícones do Windows 10, Configurações independentes.

---

## 3. As 20 funcionalidades mais importantes que faltam

Ordenadas por impacto esperado no uso diário e no efeito de "desktop completo". A prioridade é uma recomendação, não uma obrigação.

### Prioridade alta (P1)

**1. Busca global no menu Iniciar (arquivos, configurações, ações e apps)**
Hoje a busca acha apps e aplicativos instalados no Linux. No Windows 10, digitar no Iniciar encontra arquivos, pastas, configurações, ações e páginas da web. É a porta de entrada do sistema: sem ela, o usuário depende de memória visual para navegar. Dá para começar indexando a pasta pessoal (com limites e respeito a ocultos), as seções de Configurações e as ações internas (abrir app, desligar, bloquear etc.).

**2. Histórico da área de transferência (estilo `Win+V`)**
Copiar e colar é a ação mais repetida do dia. Um histórico com itens fixados, limpar tudo e pesquisa em texto elimina recopiar a mesma coisa. O Electron expõe a área de transferência, então o esforço é baixo para um ganho enorme, e combina com o Terminal e o Editor.

**3. Reprodutor de mídia local (música e vídeo)**
Não há app que toque mídia local: o Navegador cuida da web. Um player com fila, playlists, legendas, mini player e teclas de mídia cobre Filmes e TV, Groove Música e o antigo Windows Media Player de uma vez. É uso diário básico de qualquer desktop.

**4. Captura de região com anotação (estilo Snip & Sketch)**
A captura atual salva a tela inteira (com atraso e preview). O caso mais comum é recortar uma janela ou região e mandar para alguém. Uma sobreposição de recorte (retângulo, janela, tela cheia), anotação (caneta, seta, retângulo, texto, realce) e "copiar para a área de transferência" transforma o recurso.

**5. Explorador de Arquivos: abas, visão em grade com miniaturas e propriedades**
O Explorador já é forte, mas hoje é uma janela por local e em lista. Abas (como o Navegador e o Terminal já têm), visão em grade com miniaturas e um diálogo de propriedades (tamanho, datas, permissões, tipo) aproximam do uso real do Windows e facilitam navegar em pastas de imagens e documentos.

**6. Navegador: modo privado, downloads, histórico e localizar na página**
Abas, favoritos e zoom existem. Faltam itens básicos: janela privada, gerenciador de downloads com progresso, histórico pesquisável e `Ctrl+F` para achar texto. São requisitos mínimos de privacidade e produtividade para uso diário.

**7. Calculadora científica, de programador e conversores**
A base tem histórico persistente e memória. O app do Windows 10 vai além: científica, programador (hex/dec/oct/bin), cálculo de datas e conversores de unidade, moeda e volume. O avaliador de expressões já existe, então é evolução natural com alto uso por estudantes e desenvolvedores.

**8. Editor: abas e localizar/substituir**
O CodeMirror já suporta busca. Expor abas para vários arquivos e localizar/substituir (com regex e "substituir tudo") transforma o Editor em ferramenta de trabalho de verdade, no nível do que o Terminal e o Navegador já oferecem.

**9. Calendário com eventos e lembretes**
O app é uma visão mensal; o calendário da Central de Ações mostra eventos básicos. Criar/editar/excluir eventos, lembretes com notificação, visão de semana/agenda e importar/exportar `.ics` daria utilidade real e conversaria com o app Tarefas.

**10. Notas avançadas (Markdown, fixar, tags, exportar)**
O app Notas já tem múltiplas notas, lista, pesquisa e salvamento automático. Adicionar pré-visualização Markdown, fixar no topo, tags/cores e exportação `.md/.txt` aproxima das Notas Adesivas modernas e do OneNote, sem aumentar muito a complexidade.

### Prioridade média (P2)

**11. Clima/Tempo (app + widget + tile)**
É um dos cartões mais visíveis do Windows 10 e combina com o sistema de widgets já existente. Uma API pública sem chave (como Open-Meteo) permite previsão atual, por hora e por dia, além de widget na área de trabalho.

**12. Correio e Pessoas (e-mail e contatos)**
Win10 traz Mail, Calendar e People de fábrica. Aqui não há leitura de e-mail nem contatos. IMAP/SMTP no processo principal e uma lista de contatos local completariam a parte de produtividade; é um esforço maior, mas o retorno é grande.

**13. Acessibilidade: Lupa e Teclado Virtual**
O Windows 10 traz Lupa, Teclado Virtual e Narrador. Uma lupa (zoom de tela/região) e um teclado na tela para mouse/toque são os itens mais viáveis e beneficiam usuários com baixa visão, telas sensíveis ao toque e quem está com teclado defeituoso. Também vale navegação completa por teclado e alto contraste.

**14. Alarmes, timer e relógio mundial**
O Cronômetro cobre só um dos quatro modos de "Alarmes e Relógio". Timer com som, alarmes e relógio mundial são utilitários diários e podem usar as notificações já existentes.

**15. Câmera (webcam)**
O Windows 10 tem o app Câmera para foto e vídeo. Com `getUserMedia` no Electron, dá para capturar da webcam, tirar foto, gravar vídeo e salvar na pasta Imagens; também serve para testar câmera antes de chamadas.

**16. Gravador de Voz**
Gravar o microfone, listar, renomear, recortar e exportar áudio complementa a Câmera e as Notas (ex.: anexar áudio a uma nota). `MediaRecorder` resolve a gravação no renderer.

**17. Suporte a múltiplos monitores**
Um ambiente de desktop que se propõe a substituir a sessão precisa lidar com mais de uma tela: abrir janelas na tela certa, papel de parede por monitor, barra de tarefas por tela e lembrar a geometria de cada janela. A API `screen` do Electron já existe; hoje a geometria é pensada para uma tela só.

**18. Seletor de emojis e símbolos (`Win+.`)**
Inserir emoji, símbolos e caracteres especiais rapidamente é um detalhe constante do Windows 10. Um seletor interno (e, se possível, um atalho global) resolve o Mapa de Caracteres e melhora o Editor, as Notas e o Terminal.

**19. Histórico de notificações na Central de Ações**
Hoje as notificações aparecem e podem ser limpas. O Windows 10 mantém um histórico para o que passou despercebido. Persistir as notificações (com marcar como lida e abrir o app de origem) é uma mudança pequena com bom ganho de usabilidade.

**20. Loja/gerenciador de apps integrado**
O Windows 10 tem a Microsoft Store. O AnymousDEX lista apps do Linux no menu Iniciar, mas não descobre, instala nem atualiza nada. Um front-end simples para `apt`/`flatpak`/`snap` (com confirmação e sem privilégios automáticos) tornaria o ambiente autossuficiente; é o item de menor urgência da lista.

---

## 4. Sugestões de recursos extras para os apps existentes

### Calculadora (`src/js/calc.js`)
- Modo científico (trigonométricas, logaritmos, potência, raiz, parênteses) e modo programador (HEX/DEC/OCT/BIN, AND/OR/XOR).
- Conversores de unidade, moeda e data (diferença entre datas).
- Entrada completa pelo teclado físico e copiar/colar resultado.
- Memória persistente entre sessões e botão de limpar histórico com confirmação.

### Calendário (`src/js/calendar.js`)
- Criar, editar e excluir eventos com título, hora, local e cor.
- Lembretes com notificação antes do evento.
- Visões semana e agenda, além do mês.
- Importar/exportar `.ics`, mostrar feriados e integrar com o app Tarefas.

### Notas (`src/js/notes.js`)
- Pré-visualização Markdown e botão de exportar `.md`/`.txt`.
- Fixar notas no topo, tags/cores e filtro por tag.
- Atalho global para abrir uma nota rápida e opção "sempre no topo".
- Exportar/importar todas as notas em um único arquivo de backup.

### Visualizador de imagens (`src/js/images.js`)
- Modo apresentação (slideshow) com intervalo configurável.
- Faixa de miniaturas da pasta e navegação por teclado.
- Edição rápida: recortar, redimensionar, girar e salvar como.
- Excluir/renomear direto do visualizador e suporte a GIF animado.

### Paint (`src/js/paint.js`)
- Ferramenta de texto, conta-gotas e recorte da tela.
- Redimensionar/alterar o tamanho da tela e zoom com pan.
- Espessura/opacidade do traço, mais formas (seta, triângulo, estrela) e redo.
- Exportar em JPG/WebP além de PNG e colar imagem da área de transferência.

### Cronômetro (`src/js/timer.js`)
- Timer regressivo com som e notificação.
- Alarmes e relógio mundial (os outros modos de "Alarmes e Relógio").
- Preservar estado ao fechar/reabrir o app e atalhos de teclado.

### Tarefas (`src/js/todo.js`)
- Prioridade, data de entrega e lembrete por tarefa.
- Subtarefas, tags e busca além dos filtros atuais.
- Tarefas recorrentes, arquivamento e exportação.
- Integração com o Calendário (mostrar tarefas com data no mês).

### Captura de tela (`src/js/screenshot.js`)
- Recorte de região/janela, além da tela inteira.
- Anotações (caneta, seta, retângulo, texto, realce) antes de salvar.
- Copiar direto para a área de transferência e escolher pasta/formato.
- Atraso configurável (não só 3 s) e OCR opcional do recorte.

### Monitor do Sistema (`src/js/telemetry.js`)
- Gráficos de histórico (CPU, RAM, rede) com janela de tempo.
- Uso de GPU, ventoinhas, I/O de disco por processo e espaço em disco.
- Ordenar/buscar processos, mudar prioridade (`nice`) e não só finalizar.
- Alertas por limite (ex.: RAM > 90%) e exportar métricas em CSV.

### Explorador de Arquivos (`src/js/files.js`)
- Abas e visão em grade com miniaturas.
- Diálogo de propriedades (tamanho da pasta, datas, permissões) e "Abrir com".
- Acesso rápido com locais fixados e busca recursiva/por conteúdo.
- Arrastar e soltar entre janelas, pré-visualização de arquivos e desfazer exclusão.
- Mostrar uso de disco e montar unidades/redes.

### Terminal (`src/js/terminal.js`)
- Painéis divididos (split) e perfis de shell configuráveis.
- Links clicáveis, copiar/colar com atalhos claros e renomear abas.
- Integração de shell para mostrar o diretório atual no título.
- Notificação quando um comando longo termina e ajuste de fonte/tamanho.

### Navegador (`src/js/browser.js`)
- Modo privado, gerenciador de downloads e histórico.
- Localizar na página (`Ctrl+F`), restaurar sessão e suspender abas inativas.
- Gerenciador de favoritos com pastas e modo leitura.
- Tela de permissões (câmera, microfone, notificações) por site.

### Editor (`src/js/editor.js`)
- Abas para vários arquivos e localizar/substituir com regex.
- Salvamento automático opcional, contagem de palavras e prévia Markdown.
- Lista de arquivos recentes, arrastar e soltar e escolha de codificação/fim de linha.
- Tema acompanhando o tema do sistema.

### Configurações (`src/js/settings.js`)
- Seção de atalhos de teclado (visualizar e remapear).
- Apps padrão, impressoras, data/hora e fuso, energia e idioma.
- Acessibilidade (alto contraste, tamanho de fonte, reduzir animações já existe).
- Backup/restauração das preferências, redefinir padrões e exibir atualizações/versão.

### Shell, janelas e widgets
- **Menu Iniciar/barra de tarefas:** fixar apps, listas de atalhos rápidos (jump lists), documentos recentes, "Executar" (`Win+R`), menu de contexto dos apps na barra e overflow da bandeja.
- **Central de Ações:** histórico persistente de notificações, controle de brilho, controles de mídia e personalização dos toggles.
- **Janelas:** encaixe com preview (Snap Assist), "sempre no topo", mover para outro desktop virtual pelo menu e restaurar a sessão ao reabrir.
- **Widgets:** clima, notícias, fotos e galeria; redimensionar cada widget e configurar individualmente.
- **Tela de bloqueio:** papel de parede próprio, notificações e status rápido (rede, bateria) antes do login.

---

## 5. Observações finais

- O AnymousDEX já tem uma base de shell melhor que a média dos "temas" de desktop; os maiores ganhos agora vêm de **completar apps existentes** (Explorador, Navegador, Editor, Calculadora) e **preencher lacunas de uso diário** (busca, área de transferência, mídia, captura de região).
- Itens de alto esforço (Correio, Loja, Narrador, múltiplos monitores) devem vir depois dos P1, que reaproveitam infraestrutura pronta (notificações, PTY, webview, canvas, widgets).
- Apps de nicho do Windows 10 (Finanças, Esportes, Realidade Misturada, Paciência) não são prioridade para um desktop Linux focado em produtividade.

### Fontes consultadas
- Microsoft, *A look at the great built-in apps in Windows 10* (Windows Experience Blog, 2015).
- Microsoft Press Store, *Work with apps and notifications* (capítulo sobre apps embutidos do Windows 10).
- Materiais de referência sobre Acessórios do Windows e listas de apps pré-instalados do Windows 10 (conferidos por busca na web em 23/12/2026).
- Projeto AnymousDEX: `README.md`, `package.json` e `src/js/`.
