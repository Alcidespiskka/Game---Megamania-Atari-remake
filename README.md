# 🎮 Megamania Atari Remake

> Um remake do clássico jogo de arcade **Megamania** do Atari 2600, construído com HTML5 Canvas puro, CSS e JavaScript vanilla — sem dependências externas.

[![Live Demo](https://img.shields.io/badge/▶_Jogar_Online-Demo_ao_Vivo-ff0055?style=for-the-badge)](https://alcidespiskka.github.io/Game---Megamania-Atari-remake/)
[![GitHub](https://img.shields.io/badge/GitHub-Repositório-181717?style=for-the-badge&logo=github)](https://github.com/Alcidespiskka/Game---Megamania-Atari-remake)
[![Licença](https://img.shields.io/badge/Licença-MIT-39ff14?style=for-the-badge)](LICENSE)

---

## 🕹️ Sobre o Jogo

Megamania é um clássico *shoot 'em up* de rolagem vertical do Atari 2600 (1982), desenvolvido pela Activision. Neste remake, você pilota uma espaçonave e enfrenta hordas de inimigos temáticos (hambúrgueres, biscoitos, ferros de passar, gravatas borboleta e diamantes!) enquanto gerencia uma barra de energia/combustível.

## ✨ Funcionalidades

- 🖼️ **Visual Pixel Art** com paleta de cores retro Atari
- 📺 **Efeito CRT + Scanlines** para autenticidade vintage
- 🎵 **Áudio Procedural** via Web Audio API (sem arquivos de som externos)
- 📱 **Controles Mobile** com D-Pad virtual e botão de tiro
- ⌨️ **Controles de Teclado** (← → / A D + Espaço)
- 🌊 **5 Tipos de Inimigos** que se alternam a cada fase
- ⚡ **Barra de Energia** que adiciona urgência ao gameplay
- 🏆 **High Score** persistido via `localStorage`
- ⏸️ **Sistema de Pausa** (tecla ESC)

## 🚀 Como Jogar Localmente

Este é um projeto **100% front-end estático**. Basta abrir o arquivo no navegador:

```bash
# Clone o repositório
git clone https://github.com/Alcidespiskka/Game---Megamania-Atari-remake.git

# Entre na pasta
cd Game---Megamania-Atari-remake

# Abra no navegador (qualquer um desses comandos)
start index.html          # Windows
open index.html           # macOS
xdg-open index.html       # Linux
```

> ⚠️ **Nota:** Para áudio funcionar corretamente, prefira usar um servidor local simples em vez de abrir o arquivo diretamente (protocolo `file://`). Recomendamos a extensão **Live Server** no VS Code.

## 🎮 Controles

| Ação | Teclado | Mobile |
|------|---------|--------|
| Mover Esquerda | `←` ou `A` | Botão ◀ |
| Mover Direita | `→` ou `D` | Botão ▶ |
| Atirar | `Espaço` | Botão ATIRAR |
| Pausar | `ESC` | — |

## 🏗️ Estrutura do Projeto

```
Game---Megamania-Atari-remake/
├── index.html      # Estrutura HTML — canvas, overlays, controles mobile
├── style.css       # Design system retro cyberpunk (sem frameworks)
├── game.js         # Toda a lógica do jogo (~1100 linhas de JS puro)
└── README.md       # Este arquivo
```

## 🛠️ Tecnologias

| Tecnologia | Uso |
|-----------|-----|
| **HTML5 Canvas** | Renderização do jogo (pixel art) |
| **CSS3** | Interface, efeitos CRT, animações, responsividade |
| **JavaScript ES6+** | Lógica do jogo, física, colisão, áudio |
| **Web Audio API** | Sons procedurais (laser, explosão, jingles) |
| **localStorage** | Persistência do high score |

## 🎨 Design

O visual segue a estética **Synthwave/Retro-Cyberpunk**:
- Fundo com grade perspectiva 3D (estilo Outrun)
- Fonte `Press Start 2P` (Google Fonts)
- Paleta de cores neon inspirada no Atari
- Efeitos de scanline e vinheta CRT
- Glassmorphism nos controles mobile

## 📜 Licença

Distribuído sob a licença **MIT**. Veja [LICENSE](LICENSE) para mais detalhes.

---

*Feito com ♥ e muito nostalgia dos anos 80.*
