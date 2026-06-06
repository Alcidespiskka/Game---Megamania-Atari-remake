// game.js - Megamania Remake Retro-Arcade

// --- CONFIGURAÇÃO DA TELA VIRTUAL ---
const VIRTUAL_WIDTH = 320;
const VIRTUAL_HEIGHT = 240;

const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

// Configura a resolução interna estática do canvas
canvas.width = VIRTUAL_WIDTH;
canvas.height = VIRTUAL_HEIGHT;

// Desabilita suavização de imagem para preservar a Pixel Art nítida
ctx.imageSmoothingEnabled = false;
ctx.mozImageSmoothingEnabled = false;
ctx.webkitImageSmoothingEnabled = false;
ctx.msImageSmoothingEnabled = false;

// --- ESTADOS DO JOGO ---
const STATES = {
    START: 'START',
    PLAYING: 'PLAYING',
    PAUSED: 'PAUSED',
    GAME_OVER: 'GAME_OVER'
};
let gameState = STATES.START;

// --- VARIÁVEIS DE CONTROLE DO JOGO ---
let score = 0;
let highScore = parseInt(localStorage.getItem('megamania_highscore')) || 0;
let lives = 3;
let level = 1;
let energy = 100; // Barra de energia/combustível (0 a 100)
let energyBurnRate = 2.0; // Perda de energia por segundo

// Listas de entidades
let player = null;
let playerProjectiles = [];
let enemyProjectiles = [];
let enemies = [];
let particles = []; // Partículas de explosões
let levelTransitionTimer = 0; // Timer para exibição "LEVEL X"

// Controle de input
const keys = {};
let touchLeft = false;
let touchRight = false;
let touchFire = false;

// Áudio Context
let audioCtx = null;

// --- ESTRUTURA DOS SPRITES EM PIXEL ART ---
// 0 = transparente, outras letras mapeiam para cores da paleta Atari
const SPRITES = {
    player: [
        "....A0110A....",
        "....A1111A....",
        "....A1881A....",
        "...AA1881AA...",
        "..AAA1111AAA..",
        ".AAAA1111AAAA.",
        "AAAAA1111AAAAA",
        "AAAA811118AAAA",
        "AA8881111888AA",
        "A88A880088A88A",
        "88AAAA00AAAA88",
        "88A..........A"
    ],
    // Hambúrguer (Fase 1) - Cores: 4 (Laranja pão), 3 (Verde alface), 1 (Amarelo queijo), 5 (Marrom carne)
    enemy1: [
        ".....444444.....",
        "....44444444....",
        "...4444444444...",
        "..444444444444..",
        "..333333333333..",
        "..111111111111..",
        ".55555555555555.",
        "..444444444444..",
        "...444444444..."
    ],
    // Biscoito/Bolacha (Fase 2) - Cores: 4 (Marrom claro), 6 (Marrom escuro/gotas chocolate)
    enemy2: [
        "....44444444....",
        "..444444444444..",
        ".44664444664444.",
        "4466644466644444",
        "4444446644446644",
        "4446646644446644",
        "4446644446644444",
        ".44444444664444.",
        "..444444444444..",
        "....44444444...."
    ],
    // Ferro de passar (Fase 3) - Cores: A (Branco/Alça), B (Cinza corpo), 2 (Vermelho botão), 7 (Ciano base)
    enemy3: [
        "......AAAAAA....",
        ".....A......A...",
        "....A...222..A..",
        ".AAAA...222..A..",
        ".A...........AA.",
        ".BBBBBBBBBBBBBBB",
        ".BBBBBBBBBBBBBBB",
        ".777777777777777"
    ],
    // Gravata Borboleta (Fase 4) - Cores: 9 (Rosa neon), 1 (Amarelo nó central)
    enemy4: [
        "999999....999999",
        ".999999..999999.",
        "..999999999999..",
        "...9999119999...",
        "....99911999....",
        "...9999119999...",
        "..999999999999..",
        ".999999..999999.",
        "999999....999999"
    ],
    // Diamante (Fase 5) - Cores: 7 (Ciano), A (Branco/Brilho)
    enemy5: [
        "......77......",
        "....777777....",
        "...777AA777...",
        "..777AAAA777..",
        ".7777AAAA7777.",
        "..7777777777..",
        "...77777777...",
        "....777777....",
        "......77......"
    ]
};

// Paleta de Cores do Atari/Retro
const PALETTE = {
    '0': 'transparent',
    '1': '#fff600', // Amarelo Neon
    '2': '#ff0055', // Vermelho/Rosa Neon
    '3': '#39ff14', // Verde Retro
    '4': '#ff7700', // Laranja Atari
    '5': '#a0522d', // Marrom pão/carne
    '6': '#4a2511', // Marrom escuro chocolate
    '7': '#00f0ff', // Ciano Neon
    '8': '#2040ff', // Azul Elétrico
    '9': '#ff00aa', // Rosa Chiclete
    'A': '#ffffff', // Branco
    'B': '#888899'  // Cinza Metal
};

// --- SUBSISTEMA DE ÁUDIO (WEB AUDIO API) ---
function initAudio() {
    if (!audioCtx) {
        audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }
    if (audioCtx.state === 'suspended') {
        audioCtx.resume();
    }
}

// Som de laser (disparo do jogador)
function playLaserSound() {
    if (!audioCtx) return;
    initAudio();
    
    const osc = audioCtx.createOscillator();
    const gainNode = audioCtx.createGain();
    
    osc.type = 'triangle'; // Som característico de 8-bit
    osc.frequency.setValueAtTime(800, audioCtx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(100, audioCtx.currentTime + 0.12);
    
    gainNode.gain.setValueAtTime(0.15, audioCtx.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.12);
    
    osc.connect(gainNode);
    gainNode.connect(audioCtx.destination);
    
    osc.start();
    osc.stop(audioCtx.currentTime + 0.12);
}

// Som de explosão "crushing" (inimigo atingido)
function playExplosionSound() {
    if (!audioCtx) return;
    initAudio();
    
    const bufferSize = audioCtx.sampleRate * 0.25; // 0.25 segundos
    const buffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
    const data = buffer.getChannelData(0);
    
    // Gera ruído branco para a explosão
    for (let i = 0; i < bufferSize; i++) {
        data[i] = Math.random() * 2 - 1;
    }
    
    const noiseNode = audioCtx.createBufferSource();
    noiseNode.buffer = buffer;
    
    const filter = audioCtx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(600, audioCtx.currentTime);
    filter.frequency.exponentialRampToValueAtTime(40, audioCtx.currentTime + 0.25);
    
    const gainNode = audioCtx.createGain();
    gainNode.gain.setValueAtTime(0.3, audioCtx.currentTime);
    gainNode.gain.linearRampToValueAtTime(0.01, audioCtx.currentTime + 0.25);
    
    noiseNode.connect(filter);
    filter.connect(gainNode);
    gainNode.connect(audioCtx.destination);
    
    noiseNode.start();
    noiseNode.stop(audioCtx.currentTime + 0.25);
}

// Som de laser inimigo (disparo do inimigo)
function playEnemyLaserSound() {
    if (!audioCtx) return;
    initAudio();
    
    const osc = audioCtx.createOscillator();
    const gainNode = audioCtx.createGain();
    
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(300, audioCtx.currentTime);
    osc.frequency.linearRampToValueAtTime(80, audioCtx.currentTime + 0.15);
    
    gainNode.gain.setValueAtTime(0.06, audioCtx.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(0.005, audioCtx.currentTime + 0.15);
    
    osc.connect(gainNode);
    gainNode.connect(audioCtx.destination);
    
    osc.start();
    osc.stop(audioCtx.currentTime + 0.15);
}

// Som de alerta de pouca energia (bip sutil)
let lastWarningTime = 0;
function playEnergyWarningSound() {
    if (!audioCtx) return;
    const now = audioCtx.currentTime;
    if (now - lastWarningTime < 0.5) return; // Evita bips muito colados
    lastWarningTime = now;
    
    initAudio();
    const osc = audioCtx.createOscillator();
    const gainNode = audioCtx.createGain();
    
    osc.type = 'square';
    osc.frequency.setValueAtTime(150, audioCtx.currentTime);
    
    gainNode.gain.setValueAtTime(0.08, audioCtx.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(0.005, audioCtx.currentTime + 0.15);
    
    osc.connect(gainNode);
    gainNode.connect(audioCtx.destination);
    
    osc.start();
    osc.stop(audioCtx.currentTime + 0.15);
}

// Som de level completado (sucesso)
function playLevelCompleteSound() {
    if (!audioCtx) return;
    initAudio();
    
    const now = audioCtx.currentTime;
    const notes = [261.63, 329.63, 392.00, 523.25]; // C4, E4, G4, C5 (Arpejo maior)
    
    notes.forEach((freq, index) => {
        const osc = audioCtx.createOscillator();
        const gainNode = audioCtx.createGain();
        
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now + index * 0.1);
        
        gainNode.gain.setValueAtTime(0.12, now + index * 0.1);
        gainNode.gain.exponentialRampToValueAtTime(0.01, now + index * 0.1 + 0.15);
        
        osc.connect(gainNode);
        gainNode.connect(audioCtx.destination);
        
        osc.start(now + index * 0.1);
        osc.stop(now + index * 0.1 + 0.18);
    });
}

// Som de vida perdida (triste)
function playLifeLostSound() {
    if (!audioCtx) return;
    initAudio();
    
    const now = audioCtx.currentTime;
    const notes = [392.00, 349.23, 311.13, 220.00]; // G4, F4, Eb4, A3
    
    notes.forEach((freq, index) => {
        const osc = audioCtx.createOscillator();
        const gainNode = audioCtx.createGain();
        
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(freq, now + index * 0.15);
        
        gainNode.gain.setValueAtTime(0.15, now + index * 0.15);
        gainNode.gain.exponentialRampToValueAtTime(0.01, now + index * 0.15 + 0.2);
        
        osc.connect(gainNode);
        gainNode.connect(audioCtx.destination);
        
        osc.start(now + index * 0.15);
        osc.stop(now + index * 0.15 + 0.22);
    });
}

// --- CLASSE JOGADOR ---
class Player {
    constructor() {
        this.width = 24;
        this.height = 18;
        this.x = (VIRTUAL_WIDTH - this.width) / 2;
        this.y = VIRTUAL_HEIGHT - this.height - 22; // Deixa espaço para a barra de energia
        this.speed = 150; // Pixels por segundo
        this.sprite = SPRITES.player;
        this.canFire = true;
        this.fireCooldown = 200; // Milissegundos entre tiros
        this.lastFireTime = 0;
        this.isExploding = false;
        this.explosionTimer = 0;
    }

    update(dt) {
        if (this.isExploding) {
            this.explosionTimer += dt;
            if (this.explosionTimer > 0.8) {
                // Fim da explosão da nave
                handlePlayerDeath();
            }
            return;
        }

        // Movimentação
        let moveDir = 0;
        if (keys['ArrowLeft'] || keys['KeyA'] || touchLeft) {
            moveDir = -1;
        } else if (keys['ArrowRight'] || keys['KeyD'] || touchRight) {
            moveDir = 1;
        }

        this.x += moveDir * this.speed * dt;

        // Limites da tela
        if (this.x < 4) this.x = 4;
        if (this.x > VIRTUAL_WIDTH - this.width - 4) {
            this.x = VIRTUAL_WIDTH - this.width - 4;
        }

        // Tiro
        if ((keys['Space'] || touchFire) && this.canFire) {
            const now = Date.now();
            if (now - this.lastFireTime > this.fireCooldown) {
                this.fire();
                this.lastFireTime = now;
            }
        }
    }

    fire() {
        // Dispara o projétil da ponta da nave
        const pX = this.x + this.width / 2 - 1.5;
        const pY = this.y - 6;
        playerProjectiles.push(new Projectile(pX, pY, -350, '#ffffff'));
        playLaserSound();
    }

    draw() {
        if (this.isExploding) {
            drawExplosionParticles(this.x + this.width / 2, this.y + this.height / 2, this.explosionTimer);
            return;
        }
        drawPixelSprite(this.sprite, this.x, this.y, this.width, this.height);
    }

    triggerExplosion() {
        this.isExploding = true;
        this.explosionTimer = 0;
        playLifeLostSound();
        // Cria partículas de explosão duradouras
        createExplosionParticles(this.x + this.width / 2, this.y + this.height / 2, '#fff600', 30);
    }
}

// --- CLASSE PROJÉTIL ---
class Projectile {
    constructor(x, y, vy, color) {
        this.x = x;
        this.y = y;
        this.width = 3;
        this.height = 8;
        this.vy = vy; // Velocidade vertical (negativo para subir, positivo para descer)
        this.color = color;
    }

    update(dt) {
        this.y += this.vy * dt;
    }

    draw() {
        ctx.fillStyle = this.color;
        ctx.fillRect(Math.floor(this.x), Math.floor(this.y), this.width, this.height);
        
        // Efeito de brilho neon sutil no projétil
        ctx.fillStyle = 'rgba(255, 255, 255, 0.4)';
        ctx.fillRect(Math.floor(this.x - 1), Math.floor(this.y + 1), this.width + 2, this.height - 2);
    }
}

// --- CLASSE INIMIGO ---
class Enemy {
    constructor(x, y, row, col, typeIndex) {
        this.width = 18;
        this.height = 14;
        this.x = x;
        this.y = y;
        this.row = row;
        this.col = col;
        this.typeIndex = typeIndex; // 1 a 5 para determinar o sprite
        
        // Define o sprite com base no tipo
        this.sprite = SPRITES[`enemy${typeIndex}`];
    }

    update(xOffset, yOffset) {
        // A posição absoluta do inimigo é ditada pela onda + seu offset individual
        this.x = xOffset + this.col * 24;
        this.y = yOffset + this.row * 18;
    }

    draw() {
        drawPixelSprite(this.sprite, this.x, this.y, this.width, this.height);
    }
}

// --- SISTEMA DE ONDAS DE INIMIGOS ---
class EnemyWave {
    constructor() {
        this.rows = 3;
        this.cols = 8;
        this.x = 20; // Posição de origem da onda
        this.y = 30;
        this.width = (this.cols - 1) * 24 + 18; // Largura total da onda ocupada
        this.height = (this.rows - 1) * 18 + 14;
        
        this.direction = 1; // 1 = direita, -1 = esquerda
        
        // Aumenta a velocidade com base no nível
        const baseSpeed = 40 + (level - 1) * 10;
        this.speed = Math.min(baseSpeed, 120); // Limita a velocidade máxima
        
        this.stepDownAmount = 8; // Distância de descida a cada colisão de borda
        
        this.shootInterval = Math.max(1000 - (level * 100), 300); // Intervalo de tiros em ms
        this.lastShootTime = 0;

        this.initEnemies();
    }

    initEnemies() {
        enemies = [];
        this.x = 20;
        this.y = 30;
        this.direction = 1;
        const typeIndex = ((level - 1) % 5) + 1;
        
        for (let r = 0; r < this.rows; r++) {
            for (let c = 0; c < this.cols; c++) {
                const ex = this.x + c * 24;
                const ey = this.y + r * 18;
                enemies.push(new Enemy(ex, ey, r, c, typeIndex));
            }
        }
    }

    update(dt) {
        if (enemies.length === 0) return;

        // Movimento horizontal da onda
        this.x += this.direction * this.speed * dt;

        // Limites de colisão lateral
        let minCol = this.cols;
        let maxCol = -1;
        enemies.forEach(e => {
            if (e.col < minCol) minCol = e.col;
            if (e.col > maxCol) maxCol = e.col;
        });

        const leftLimit = 6 - (minCol * 24);
        const rightLimit = VIRTUAL_WIDTH - 6 - ((maxCol + 1) * 24);

        if (this.x < leftLimit) {
            this.x = leftLimit;
            this.direction = 1;
            this.y += this.stepDownAmount;
        } else if (this.x > rightLimit) {
            this.x = rightLimit;
            this.direction = -1;
            this.y += this.stepDownAmount;
        }

        // Atualiza posições de todos os inimigos
        enemies.forEach(enemy => {
            enemy.update(this.x, this.y);
        });

        // Colisão vertical com o jogador (usa posições atuais)
        if (player) {
            let lowestY = 0;
            enemies.forEach(e => {
                if (e.y > lowestY) lowestY = e.y;
            });
            if (lowestY + 14 >= player.y) {
                player.triggerExplosion();
                return;
            }
        }

        // Disparo de projéteis inimigos
        const now = Date.now();
        if (now - this.lastShootTime > this.shootInterval) {
            this.shoot();
            this.lastShootTime = now;
        }
    }

    shoot() {
        if (enemies.length === 0) return;
        // Apenas um tiro por vez na tela ou baseado no nível
        const maxActiveProjectiles = Math.min(1 + Math.floor(level / 2), 4);
        if (enemyProjectiles.length >= maxActiveProjectiles) return;

        // Escolhe um inimigo aleatório da fileira de baixo
        // Primeiro agrupamos inimigos por coluna e pegamos o mais baixo de cada coluna
        const bottomEnemies = [];
        const colsMap = {};
        
        enemies.forEach(e => {
            if (!colsMap[e.col] || colsMap[e.col].row < e.row) {
                colsMap[e.col] = e;
            }
        });
        
        for (let col in colsMap) {
            bottomEnemies.push(colsMap[col]);
        }
        
        if (bottomEnemies.length > 0) {
            const randomEnemy = bottomEnemies[Math.floor(Math.random() * bottomEnemies.length)];
            const pX = randomEnemy.x + randomEnemy.width / 2 - 1.5;
            const pY = randomEnemy.y + randomEnemy.height;
            
            const projectileSpeed = 100 + (level * 15);
            enemyProjectiles.push(new Projectile(pX, pY, projectileSpeed, '#ff00aa')); // Projétil rosa vibrante
            playEnemyLaserSound();
        }
    }
}

let enemyWave = null;

// --- SISTEMA DE PARTÍCULAS ---
class Particle {
    constructor(x, y, color) {
        this.x = x;
        this.y = y;
        this.vx = (Math.random() * 2 - 1) * 60;
        this.vy = (Math.random() * 2 - 1) * 60;
        this.color = color;
        this.life = 0.4 + Math.random() * 0.3; // Segundos de vida
        this.maxLife = this.life;
        this.size = Math.random() * 2 + 1;
    }

    update(dt) {
        this.x += this.vx * dt;
        this.y += this.vy * dt;
        this.life -= dt;
    }

    draw() {
        const alpha = Math.max(0, this.life / this.maxLife);
        ctx.fillStyle = this.color;
        ctx.globalAlpha = alpha;
        ctx.fillRect(Math.floor(this.x), Math.floor(this.y), Math.floor(this.size), Math.floor(this.size));
        ctx.globalAlpha = 1.0;
    }
}

function createExplosionParticles(x, y, color, count = 12) {
    for (let i = 0; i < count; i++) {
        particles.push(new Particle(x, y, color));
    }
}

function drawExplosionParticles(x, y, timer) {
    // Desenha anéis de explosão pixelada para a nave do jogador
    const radius = timer * 40;
    ctx.strokeStyle = '#fff600';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(Math.floor(x), Math.floor(y), Math.floor(radius), 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = '#ff7700';
    ctx.beginPath();
    ctx.arc(Math.floor(x), Math.floor(y), Math.floor(radius * 0.7), 0, Math.PI * 2);
    ctx.stroke();
}

// --- FUNÇÕES AUXILIARES DE DESENHO DE SPRITES ---
function drawPixelSprite(spriteArray, x, y, width, height) {
    const rows = spriteArray.length;
    const cols = spriteArray[0].length;

    for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
            const char = spriteArray[r][c];
            if (char !== '.' && char !== '0') {
                ctx.fillStyle = PALETTE[char] || '#ffffff';
                const px = Math.floor(x + (c * width) / cols);
                const py = Math.floor(y + (r * height) / rows);
                const pw = Math.floor(x + ((c + 1) * width) / cols) - px;
                const ph = Math.floor(y + ((r + 1) * height) / rows) - py;
                if (pw > 0 && ph > 0) {
                    ctx.fillRect(px, py, pw, ph);
                }
            }
        }
    }
}

// --- INICIALIZAÇÃO E REINÍCIO DO JOGO ---
function initGame() {
    score = 0;
    lives = 3;
    level = 1;
    energy = 100;
    levelTransitionTimer = 1.5;
    energyBurnRate = 3.0; // Consumo inicial

    player = new Player();
    playerProjectiles = [];
    enemyProjectiles = [];
    particles = [];
    
    enemyWave = new EnemyWave();

    updateHUDText();
}

function startNextLevel() {
    level++;
    energy = 100;
    levelTransitionTimer = 1.5;
    // Aumenta a queima de energia gradativamente por nível
    energyBurnRate = 3.0 + (level * 0.3);

    playerProjectiles = [];
    enemyProjectiles = [];
    
    enemyWave = new EnemyWave();
    playLevelCompleteSound();
    
    // Concede pontos de bônus por limpar a tela
    score += level * 500;
}

function handlePlayerDeath() {
    lives--;
    if (lives < 0) {
        gameOver();
    } else {
        // Reinicia a fase atual
        energy = 100;
        player = new Player();
        playerProjectiles = [];
        enemyProjectiles = [];
        enemyWave.initEnemies(); // Reseta os inimigos da fase
    }
}

function gameOver() {
    gameState = STATES.GAME_OVER;
    
    if (score > highScore) {
        highScore = score;
        localStorage.setItem('megamania_highscore', highScore);
    }

    document.getElementById('finalScore').textContent = score;
    document.getElementById('finalLevel').textContent = level;
    
    document.getElementById('gameOverScreen').classList.remove('hidden');
}

// --- SISTEMA DE COLISÕES (AABB) ---
function checkCollision(rect1, rect2) {
    return rect1.x < rect2.x + rect2.width &&
           rect1.x + rect1.width > rect2.x &&
           rect1.y < rect2.y + rect2.height &&
           rect1.y + rect1.height > rect2.y;
}

function updateCollisions() {
    if (player.isExploding) return;

    // 1. Projéteis do Jogador atingindo Inimigos
    for (let pi = playerProjectiles.length - 1; pi >= 0; pi--) {
        const proj = playerProjectiles[pi];
        let hit = false;

        for (let ei = enemies.length - 1; ei >= 0; ei--) {
            const enemy = enemies[ei];
            if (checkCollision(proj, enemy)) {
                // Remove inimigo e projétil
                enemies.splice(ei, 1);
                playerProjectiles.splice(pi, 1);
                hit = true;
                
                // Pontuação (Hambúrguer=50, Biscoito=60, etc.)
                const enemyBasePoints = 50 + (((level - 1) % 5) * 10);
                score += enemyBasePoints;

                // Cria explosão de pixels coloridos
                const enemyColors = { 1: '#ff7700', 2: '#a0522d', 3: '#888899', 4: '#ff00aa', 5: '#00f0ff' };
                const typeIndex = ((level - 1) % 5) + 1;
                createExplosionParticles(
                    enemy.x + enemy.width / 2, 
                    enemy.y + enemy.height / 2, 
                    enemyColors[typeIndex] || '#ffffff',
                    15
                );
                
                playExplosionSound();

                // Pequena recuperação de energia por abate
                energy = Math.min(100, energy + 2);

                break; // Sai do loop de inimigos para este projétil
            }
        }

        // Se limpou todos os inimigos
        if (enemies.length === 0 && hit) {
            // Renova a barra de energia e inicia o próximo nível
            energy = 100;
            startNextLevel();
            return;
        }
    }

    // 2. Projéteis Inimigos atingindo o Jogador
    for (let pi = enemyProjectiles.length - 1; pi >= 0; pi--) {
        const proj = enemyProjectiles[pi];
        if (checkCollision(proj, player)) {
            enemyProjectiles.splice(pi, 1);
            player.triggerExplosion();
            return;
        }
    }

    // 3. Colisão direta entre Inimigos e o Jogador
    for (let ei = 0; ei < enemies.length; ei++) {
        const enemy = enemies[ei];
        if (checkCollision(enemy, player)) {
            player.triggerExplosion();
            return;
        }
    }
}

// --- UPDATE DA LÓGICA DO JOGO ---
function updateGame(dt) {
    // Atualiza timer de transição de fase
    if (levelTransitionTimer > 0) {
        levelTransitionTimer -= dt;
    }

    // Diminui a energia gradualmente
    energy -= energyBurnRate * dt;
    
    // Alerta sonoro quando a energia está abaixo de 20%
    if (energy <= 20 && energy > 0) {
        // Alerta de energia piscando tocando som
        if (Math.floor(Date.now() / 250) % 2 === 0) {
            playEnergyWarningSound();
        }
    }

    if (energy <= 0 && !player.isExploding) {
        energy = 0;
        player.triggerExplosion();
        return;
    }

    // Atualiza jogador
    player.update(dt);

    // Atualiza onda de inimigos
    enemyWave.update(dt);

    // Atualiza projéteis do jogador
    for (let i = playerProjectiles.length - 1; i >= 0; i--) {
        playerProjectiles[i].update(dt);
        // Remove se saiu da tela
        if (playerProjectiles[i].y < 0) {
            playerProjectiles.splice(i, 1);
        }
    }

    // Atualiza projéteis dos inimigos
    for (let i = enemyProjectiles.length - 1; i >= 0; i--) {
        enemyProjectiles[i].update(dt);
        // Remove se saiu da tela
        if (enemyProjectiles[i].y > VIRTUAL_HEIGHT) {
            enemyProjectiles.splice(i, 1);
        }
    }

    // Atualiza partículas
    for (let i = particles.length - 1; i >= 0; i--) {
        particles[i].update(dt);
        if (particles[i].life <= 0) {
            particles.splice(i, 1);
        }
    }

    // Processa colisões
    updateCollisions();
}

// --- RENDERIZAÇÃO NO CANVAS ---
function drawGame() {
    // Limpa a tela com fundo preto sólido (estética Atari)
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, VIRTUAL_WIDTH, VIRTUAL_HEIGHT);

    // Desenha HUD de texto (Score e High Score) no topo da tela
    ctx.font = '8px "Press Start 2P"';
    
    // Pontuação atual
    ctx.fillStyle = '#00f0ff';
    ctx.textAlign = 'left';
    ctx.fillText(`SCORE: ${score}`, 8, 16);

    // High Score no centro/direita
    ctx.fillStyle = '#fff600';
    ctx.textAlign = 'right';
    ctx.fillText(`HI: ${highScore}`, VIRTUAL_WIDTH - 8, 16);

    // Linha divisória horizontal estilo Atari abaixo do placar
    ctx.fillStyle = '#ff7700';
    ctx.fillRect(0, 22, VIRTUAL_WIDTH, 2);

    // Desenha inimigos
    enemies.forEach(enemy => enemy.draw());

    // Desenha projéteis do jogador
    playerProjectiles.forEach(proj => proj.draw());

    // Desenha projéteis dos inimigos
    enemyProjectiles.forEach(proj => proj.draw());

    // Desenha jogador
    player.draw();

    // Desenha partículas de explosão
    particles.forEach(p => p.draw());

    // --- PAINEL INFERIOR: BARRA DE ENERGIA E VIDAS ---
    // Linha divisória inferior
    ctx.fillStyle = '#ff7700';
    ctx.fillRect(0, VIRTUAL_HEIGHT - 20, VIRTUAL_WIDTH, 2);

    // Vidas no canto inferior esquerdo (representadas por naves pequenininhas)
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'left';
    ctx.font = '6px "Press Start 2P"';
    ctx.fillText('LIVES:', 8, VIRTUAL_HEIGHT - 8);
    
    for (let i = 0; i < lives; i++) {
        // Desenha miniatura da nave para representar vidas
        ctx.fillStyle = '#00f0ff';
        ctx.fillRect(48 + i * 12, VIRTUAL_HEIGHT - 12, 8, 6);
        ctx.fillRect(51 + i * 12, VIRTUAL_HEIGHT - 14, 2, 2);
    }

    // Barra de Energia (Combustível) à direita
    const barWidth = 100;
    const barHeight = 8;
    const barX = VIRTUAL_WIDTH - barWidth - 8;
    const barY = VIRTUAL_HEIGHT - 13;

    // Borda da barra
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1;
    ctx.strokeRect(barX, barY, barWidth, barHeight);

    // Cor da barra com base no nível de energia
    let energyColor = '#39ff14'; // Verde
    if (energy <= 20) {
        // Pisca em vermelho no final
        energyColor = (Math.floor(Date.now() / 150) % 2 === 0) ? '#ff0055' : '#550011';
    } else if (energy <= 50) {
        energyColor = '#fff600'; // Amarelo
    }

    ctx.fillStyle = energyColor;
    const filledWidth = (energy / 100) * (barWidth - 2);
    ctx.fillRect(barX + 1, barY + 1, Math.max(0, filledWidth), barHeight - 2);

    // Texto de energia no centro da barra ou do lado
    ctx.fillStyle = '#ffffff';
    ctx.font = '6px "Press Start 2P"';
    ctx.textAlign = 'right';
    ctx.fillText('ENERGY', barX - 6, VIRTUAL_HEIGHT - 8);

    // Indicador da fase atual no canto inferior central
    ctx.fillStyle = '#ff7700';
    ctx.textAlign = 'center';
    ctx.font = '6px "Press Start 2P"';
    ctx.fillText(`LVL ${level}`, VIRTUAL_WIDTH / 2, VIRTUAL_HEIGHT - 8);

    // Transição de fase: texto grande "LEVEL X" no centro
    if (levelTransitionTimer > 0) {
        const alpha = Math.min(1, levelTransitionTimer * 2);
        ctx.globalAlpha = alpha;
        ctx.fillStyle = '#fff000';
        ctx.font = '16px "Press Start 2P"';
        ctx.textAlign = 'center';
        ctx.fillText(`LEVEL ${level}`, VIRTUAL_WIDTH / 2, VIRTUAL_HEIGHT / 2 - 12);
        ctx.fillStyle = '#00f0ff';
        ctx.font = '10px "Press Start 2P"';
        ctx.fillText('GO!', VIRTUAL_WIDTH / 2, VIRTUAL_HEIGHT / 2 + 14);
        ctx.globalAlpha = 1;
    }
}

// --- EVENTOS E CONTROLADORES ---

// Controles do Teclado
window.addEventListener('keydown', e => {
    keys[e.code] = true;
    
    // Evita scroll da página ao apertar Espaço ou Setas
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
        e.preventDefault();
    }

    // Pausar jogo com ESC
    if (e.code === 'Escape' && gameState === STATES.PLAYING) {
        togglePause();
    } else if (e.code === 'Escape' && gameState === STATES.PAUSED) {
        togglePause();
    }

    // Iniciar jogo com Espaço no menu inicial
    if (e.code === 'Space') {
        if (gameState === STATES.START) {
            startGame();
        } else if (gameState === STATES.GAME_OVER) {
            restartGame();
        }
    }
});

window.addEventListener('keyup', e => {
    keys[e.code] = false;
});

// Controles de Toque (Mobile)
function setupMobileControls() {
    const btnLeft = document.getElementById('btnLeft');
    const btnRight = document.getElementById('btnRight');
    const btnFire = document.getElementById('btnFire');

    // Mapeia eventos de Pointer para funcionamento híbrido (touch/mouse)
    btnLeft.addEventListener('pointerdown', e => {
        e.preventDefault();
        touchLeft = true;
        initAudio();
    });
    btnLeft.addEventListener('pointerup', e => {
        e.preventDefault();
        touchLeft = false;
    });
    btnLeft.addEventListener('pointercancel', e => {
        e.preventDefault();
        touchLeft = false;
    });

    btnRight.addEventListener('pointerdown', e => {
        e.preventDefault();
        touchRight = true;
        initAudio();
    });
    btnRight.addEventListener('pointerup', e => {
        e.preventDefault();
        touchRight = false;
    });
    btnRight.addEventListener('pointercancel', e => {
        e.preventDefault();
        touchRight = false;
    });

    btnFire.addEventListener('pointerdown', e => {
        e.preventDefault();
        touchFire = true;
        initAudio();
    });
    btnFire.addEventListener('pointerup', e => {
        e.preventDefault();
        touchFire = false;
    });
    btnFire.addEventListener('pointercancel', e => {
        e.preventDefault();
        touchFire = false;
    });
}

// Inicializadores de telas e botões de interface
document.getElementById('startButton').addEventListener('click', () => {
    startGame();
});

document.getElementById('restartButton').addEventListener('click', () => {
    restartGame();
});

document.getElementById('resumeButton').addEventListener('click', () => {
    togglePause();
});

// Suporta clicar na tela inteira do Canvas/Bezel para começar nos celulares
document.getElementById('startScreen').addEventListener('click', () => {
    startGame();
});

// Alterna pausa
function togglePause() {
    if (gameState === STATES.PLAYING) {
        gameState = STATES.PAUSED;
        document.getElementById('pauseScreen').classList.remove('hidden');
    } else if (gameState === STATES.PAUSED) {
        gameState = STATES.PLAYING;
        document.getElementById('pauseScreen').classList.add('hidden');
        lastTime = performance.now(); // Reseta temporizador para evitar saltos enormes
    }
}

function startGame() {
    initAudio();
    gameState = STATES.PLAYING;
    document.getElementById('startScreen').classList.add('hidden');
    initGame();
    lastTime = performance.now();
}

function restartGame() {
    gameState = STATES.PLAYING;
    document.getElementById('gameOverScreen').classList.add('hidden');
    initGame();
    lastTime = performance.now();
}

function updateHUDText() {
    // Opcional se tivéssemos elementos de HUD em HTML, mas estamos desenhando tudo no Canvas!
}

// --- LOOP DO JOGO PRINCIPAL (FIXED TIMESTEP / DELTA TIME) ---
let lastTime = 0;
const MAX_DT = 0.1; // Limite máximo de delta time para evitar teletransporte/erros de colisão físicos

function gameLoop(time) {
    requestAnimationFrame(gameLoop);

    let dt = (time - lastTime) / 1000;
    lastTime = time;

    // Trata congelamentos de aba inativa do navegador
    if (dt > MAX_DT) dt = MAX_DT;

    if (gameState === STATES.PLAYING) {
        updateGame(dt);
        drawGame();
    } else if (gameState === STATES.PAUSED || gameState === STATES.GAME_OVER || gameState === STATES.START) {
        // Apenas redesenha para manter o visual sob os overlays, se necessário
        if (gameState !== STATES.START) {
            drawGame();
        }
    }
}

// Inicializações básicas ao carregar a página
setupMobileControls();
initGame();
// Desenha a tela inicial de fundo sutil para a moldura
drawGame();

// Inicia o loop
requestAnimationFrame(gameLoop);
