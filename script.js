(function () {
    // --- GAME CONSTANTS ---
    const CANVAS_WIDTH = 800;
    const CANVAS_HEIGHT = 480;
    const GRAVITY = 1500;
    const TILE_SIZE = 40;

    // --- AUDIO SYSTEM (Web Audio API) ---
    const AudioSys = {
        ctx: null,
        bgmOsc: null,
        bgmGain: null,
        bgmInterval: null,

        init: function () {
            if (!this.ctx) {
                const AudioContext = window.AudioContext || window.webkitAudioContext;
                this.ctx = new AudioContext();
            }
            if (this.ctx.state === 'suspended') {
                this.ctx.resume();
            }
        },

        playTone: function (freq, type, duration, vol = 0.1) {
            if (!this.ctx) return;
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            osc.type = type;
            osc.frequency.setValueAtTime(freq, this.ctx.currentTime);
            gain.gain.setValueAtTime(vol, this.ctx.currentTime);
            gain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + duration);
            osc.connect(gain);
            gain.connect(this.ctx.destination);
            osc.start();
            osc.stop(this.ctx.currentTime + duration);
        },

        jump: function () {
            this.playTone(400, 'square', 0.1);
            setTimeout(() => this.playTone(600, 'square', 0.15), 50);
        },
        coin: function () {
            this.playTone(987, 'sine', 0.1);
            setTimeout(() => this.playTone(1318, 'sine', 0.3), 100);
        },
        stomp: function () {
            this.playTone(200, 'triangle', 0.1);
            setTimeout(() => this.playTone(150, 'triangle', 0.15), 50);
        },
        die: function () {
            this.playTone(300, 'sawtooth', 0.3);
            setTimeout(() => this.playTone(250, 'sawtooth', 0.4), 300);
            setTimeout(() => this.playTone(200, 'sawtooth', 0.5), 600);
        },
        win: function () {
            this.playTone(523, 'sine', 0.2);
            setTimeout(() => this.playTone(659, 'sine', 0.2), 200);
            setTimeout(() => this.playTone(783, 'sine', 0.4), 400);
            setTimeout(() => this.playTone(1046, 'sine', 0.6), 600);
        },

        playBGM: function () {
            if (!this.ctx) return;
            this.stopBGM();
            // Simple looping pseudo-arpeggio for BGM
            const notes = [261.63, 329.63, 392.00, 329.63, 440.00, 392.00];
            let step = 0;

            this.bgmOsc = this.ctx.createOscillator();
            this.bgmGain = this.ctx.createGain();
            this.bgmOsc.type = 'triangle';
            this.bgmGain.gain.value = 0.04;
            this.bgmOsc.connect(this.bgmGain);
            this.bgmGain.connect(this.ctx.destination);
            this.bgmOsc.start();

            this.bgmInterval = setInterval(() => {
                if (this.ctx && this.bgmOsc) {
                    this.bgmOsc.frequency.setValueAtTime(notes[step % notes.length], this.ctx.currentTime);
                    step++;
                }
            }, 250);
        },

        stopBGM: function () {
            if (this.bgmOsc) {
                try { this.bgmOsc.stop(); } catch (e) { }
                this.bgmOsc.disconnect();
                this.bgmOsc = null;
            }
            if (this.bgmInterval) {
                clearInterval(this.bgmInterval);
                this.bgmInterval = null;
            }
        }
    };

    // --- LEVELS DATA ---
    const LEVELS = [
        {
            width: 3200,
            color: '#87CEEB', // Sky blue
            groundColor: '#8B4513',
            grassColor: '#228B22',
            platforms: [
                { x: 0, y: 440, w: 900, h: 40 },
                { x: 1000, y: 440, w: 600, h: 40 },
                { x: 1750, y: 440, w: 1500, h: 40 },
                { x: 400, y: 320, w: 80, h: 40 },
                { x: 600, y: 220, w: 120, h: 40 },
                { x: 1200, y: 360, w: 60, h: 80 }, // Pipe 1
                { x: 1400, y: 320, w: 60, h: 120 }, // Pipe 2
                { x: 1900, y: 400, w: 40, h: 40 }, // Stairs
                { x: 1940, y: 360, w: 40, h: 80 },
                { x: 1980, y: 320, w: 40, h: 120 },
                { x: 2020, y: 280, w: 40, h: 160 }
            ],
            blocks: [
                { x: 300, y: 280, type: 'break' },
                { x: 340, y: 280, hasCoin: true },
                { x: 380, y: 280, type: 'break' },
                { x: 800, y: 280, hasCoin: true },
                { x: 950, y: 150, hasCoin: true }
            ],
            coins: [
                { x: 420, y: 280 },
                { x: 640, y: 180 },
                { x: 2020, y: 230 }
            ],
            enemies: [
                { x: 700, y: 400, rangeLeft: 500, rangeRight: 850 },
                { x: 1480, y: 400, rangeLeft: 1460, rangeRight: 1720 },
                { x: 2300, y: 400, rangeLeft: 2200, rangeRight: 2500 }
            ],
            flag: { x: 2800, y: 140, w: 40, h: 300 }
        },
        {
            width: 3500,
            color: '#0a0a2a', // Underground dark blue
            groundColor: '#3d1c04',
            grassColor: '#1c0c00',
            platforms: [
                { x: 0, y: 440, w: 800, h: 40 },
                { x: 900, y: 440, w: 300, h: 40 },
                { x: 1350, y: 440, w: 2200, h: 40 },
                { x: 400, y: 300, w: 200, h: 40 },
                { x: 700, y: 200, w: 100, h: 40 },
                { x: 1000, y: 280, w: 150, h: 40 },
                { x: 1450, y: 320, w: 80, h: 40 },
                { x: 1600, y: 200, w: 80, h: 40 },
                { x: 1750, y: 100, w: 80, h: 40 },
                { x: 1950, y: 300, w: 200, h: 140 },
                { x: 2400, y: 400, w: 40, h: 40 },
                { x: 2440, y: 360, w: 40, h: 80 },
                { x: 2480, y: 320, w: 40, h: 120 }
            ],
            blocks: [
                { x: 450, y: 150, hasCoin: true },
                { x: 1620, y: 300, hasCoin: true }
            ],
            coins: [
                { x: 500, y: 260 },
                { x: 730, y: 160 },
                { x: 1050, y: 240 },
                { x: 1770, y: 60 }
            ],
            enemies: [
                { x: 450, y: 260, rangeLeft: 400, rangeRight: 570 },
                { x: 1600, y: 400, rangeLeft: 1400, rangeRight: 1900 },
                { x: 2100, y: 400, rangeLeft: 2000, rangeRight: 2300 }
            ],
            flag: { x: 3300, y: 140, w: 40, h: 300 }
        },
        {
            width: 4000,
            color: '#3a0000', // Castle dark red
            groundColor: '#333333',
            grassColor: '#555555',
            platforms: [
                { x: 0, y: 440, w: 600, h: 40 },
                { x: 700, y: 440, w: 200, h: 40 },
                { x: 1000, y: 440, w: 300, h: 40 },
                { x: 1400, y: 440, w: 1000, h: 40 },
                { x: 2500, y: 440, w: 1500, h: 40 },
                { x: 400, y: 320, w: 100, h: 40 },
                { x: 800, y: 240, w: 100, h: 40 },
                { x: 1150, y: 150, w: 100, h: 40 },
                { x: 1500, y: 350, w: 80, h: 40 },
                { x: 1650, y: 280, w: 80, h: 40 },
                { x: 1800, y: 200, w: 80, h: 40 },
                { x: 2200, y: 300, w: 200, h: 40 },
                { x: 2800, y: 400, w: 50, h: 40 },
                { x: 2850, y: 360, w: 50, h: 80 },
                { x: 2900, y: 320, w: 50, h: 120 },
                { x: 2950, y: 280, w: 50, h: 160 },
                { x: 3000, y: 240, w: 50, h: 200 },
                { x: 3050, y: 200, w: 50, h: 240 }
            ],
            blocks: [
                { x: 830, y: 100, hasCoin: true },
                { x: 2280, y: 150, hasCoin: true }
            ],
            coins: [
                { x: 440, y: 280 },
                { x: 1190, y: 110 },
                { x: 1670, y: 240 }
            ],
            enemies: [
                { x: 400, y: 400, rangeLeft: 200, rangeRight: 500 },
                { x: 1050, y: 400, rangeLeft: 1000, rangeRight: 1250 },
                { x: 1900, y: 400, rangeLeft: 1800, rangeRight: 2300 },
                { x: 3200, y: 400, rangeLeft: 3100, rangeRight: 3600 }
            ],
            flag: { x: 3800, y: 140, w: 40, h: 300 }
        }
    ];

    // --- GAME ENGINE STATE ---
    let canvas, ctx;
    let lastTime = performance.now();
    let gameState = 'START'; // START, PLAYING, GAMEOVER, WIN, VICTORY
    let currentLevelIdx = 0;
    let score = 0;
    let lives = 3;

    // Level Entities
    let currentLevelData;
    let platforms = [];
    let blocks = [];
    let enemies = [];
    let coins = [];
    let player;
    let camera = { x: 0 };

    // Input
    const keys = {};
    const input = { left: false, right: false, up: false };
    const uiElements = {};

    // --- CLASSES ---

    class Player {
        constructor(x, y) {
            this.x = x;
            this.y = y;
            this.width = 30;
            this.height = 40;
            this.vx = 0;
            this.vy = 0;
            this.speed = 280;
            this.maxFallSpeed = 650;
            this.jumpForce = -700;
            this.grounded = false;
            this.facingRight = true;
            this.invulnerableTime = 0;
            this.dead = false;
        }

        update(dt) {
            if (this.dead) {
                this.vy += GRAVITY * dt;
                this.y += this.vy * dt;
                return;
            }

            if (this.invulnerableTime > 0) {
                this.invulnerableTime -= dt;
            }

            // Horizontal Movement
            if (input.left) {
                this.vx = -this.speed;
                this.facingRight = false;
            } else if (input.right) {
                this.vx = this.speed;
                this.facingRight = true;
            } else {
                this.vx = 0;
            }

            // Jumping
            if (input.up && this.grounded) {
                this.vy = this.jumpForce;
                this.grounded = false;
                input.up = false; // Require re-press to jump again
                AudioSys.jump();
            }

            // Gravity
            this.vy += GRAVITY * dt;
            if (this.vy > this.maxFallSpeed) this.vy = this.maxFallSpeed;

            // X Axis Movement & Collision
            this.x += this.vx * dt;
            if (this.x < camera.x) this.x = camera.x; // Block going too far left backward
            this.handleCollisions(true);

            // Y Axis Movement & Collision
            this.y += this.vy * dt;
            this.grounded = false;
            this.handleCollisions(false);

            // Screen bottom death
            if (this.y > CANVAS_HEIGHT + 100) {
                triggerDeath();
            }
        }

        handleCollisions(isX) {
            // AABB Collision with Epsilon for smoothness
            const eps = 0.5;
            for (let p of platforms) {
                if (this.x < p.x + p.w - eps &&
                    this.x + this.width > p.x + eps &&
                    this.y < p.y + p.height - eps &&
                    this.y + this.height > p.y + eps) {

                    if (isX) {
                        if (this.vx > 0) { // moving right
                            this.x = p.x - this.width;
                        } else if (this.vx < 0) { // moving left
                            this.x = p.x + p.w;
                        }
                        this.vx = 0;
                    } else {
                        if (this.vy > 0) { // falling
                            this.y = p.y - this.height;
                            this.vy = 0;
                            this.grounded = true;
                        } else if (this.vy < 0) { // hitting head
                            this.y = p.y + p.height;
                            this.vy = 0;
                            if (p.onHit) p.onHit();
                        }
                    }
                }
            }
        }

        draw(ctx) {
            if (this.invulnerableTime > 0 && Math.floor(this.invulnerableTime * 15) % 2 === 0) {
                return; // Blink effect
            }

            ctx.save();
            ctx.translate(this.x, this.y);

            // Modern character styling using shapes
            // Body (Overalls & Shirt)
            ctx.fillStyle = '#e52521'; // Red shirt
            ctx.beginPath();
            ctx.roundRect(4, 12, 22, 16, 4);
            ctx.fill();

            // Overalls
            ctx.fillStyle = '#0047bb'; // Blue
            ctx.beginPath();
            ctx.roundRect(4, 20, 22, 18, 3);
            ctx.fill();

            // Buttons
            ctx.fillStyle = '#ffcc00';
            ctx.beginPath();
            ctx.arc(8, 24, 2, 0, Math.PI * 2);
            ctx.arc(22, 24, 2, 0, Math.PI * 2);
            ctx.fill();

            // Head / Face
            ctx.fillStyle = '#ffcc99'; // Skin tone
            ctx.beginPath();
            ctx.arc(15, 10, 10, 0, Math.PI * 2);
            ctx.fill();

            // Hat
            ctx.fillStyle = '#e52521';
            ctx.beginPath();
            ctx.arc(15, 8, 10, Math.PI, 0);
            ctx.fill();
            if (this.facingRight) {
                ctx.fillRect(15, 6, 14, 4); // Hat brim right
            } else {
                ctx.fillRect(-1, 6, 14, 4); // Hat brim left
            }

            // Eyes / Mustache
            ctx.fillStyle = '#000';
            if (this.facingRight) {
                ctx.fillRect(18, 8, 2, 4); // Eye
                ctx.fillRect(18, 14, 6, 2); // Mustache
            } else {
                ctx.fillRect(10, 8, 2, 4);
                ctx.fillRect(6, 14, 6, 2);
            }

            ctx.restore();
        }
    }

    class Enemy {
        constructor(x, y, rangeLeft, rangeRight) {
            this.x = x;
            this.y = y;
            this.width = 30;
            this.height = 30;
            this.vx = -120; // Starts moving left
            this.vy = 0;
            this.rangeLeft = rangeLeft;
            this.rangeRight = rangeRight;
            this.dead = false;
            this.deadTimer = 0;
            this.walkTimer = 0;
        }

        update(dt) {
            if (this.dead) {
                this.deadTimer += dt;
                return;
            }

            this.walkTimer += dt * 10;
            this.vy += GRAVITY * dt;
            this.x += this.vx * dt;

            // Patrol bounds
            if (this.x < this.rangeLeft) {
                this.x = this.rangeLeft;
                this.vx = Math.abs(this.vx);
            } else if (this.x > this.rangeRight - this.width) {
                this.x = this.rangeRight - this.width;
                this.vx = -Math.abs(this.vx);
            }

            this.y += this.vy * dt;
            this.handleCollisions();
        }

        handleCollisions() {
            for (let p of platforms) {
                if (this.x < p.x + p.w &&
                    this.x + this.width > p.x &&
                    this.y < p.y + p.height &&
                    this.y + this.height > p.y) {

                    if (this.vy > 0) { // Falling
                        this.y = p.y - this.height;
                        this.vy = 0;
                    }
                }
            }
        }

        draw(ctx) {
            ctx.save();
            ctx.translate(this.x, this.y);

            if (this.dead) {
                // Flattened state
                ctx.translate(0, this.height - 10);
                ctx.fillStyle = '#8B4513';
                ctx.beginPath();
                ctx.ellipse(15, 5, 15, 5, 0, 0, Math.PI * 2);
                ctx.fill();
            } else {
                // Bobbing animation for walking
                const bob = Math.abs(Math.sin(this.walkTimer)) * 3;
                ctx.translate(0, -bob);

                // Body
                ctx.fillStyle = '#8B4513';
                ctx.beginPath();
                ctx.arc(15, 15, 15, Math.PI, 0); // half circle top
                ctx.lineTo(25, 30);
                ctx.lineTo(5, 30);
                ctx.closePath();
                ctx.fill();

                // Feet
                ctx.fillStyle = '#000';
                ctx.beginPath();
                ctx.arc(8, 30, 4, 0, Math.PI * 2);
                ctx.arc(22, 30, 4, 0, Math.PI * 2);
                ctx.fill();

                // Eyes (Angry slant)
                ctx.fillStyle = '#fff';
                ctx.beginPath();
                ctx.ellipse(10, 14, 3, 5, -0.2, 0, Math.PI * 2);
                ctx.ellipse(20, 14, 3, 5, 0.2, 0, Math.PI * 2);
                ctx.fill();

                ctx.fillStyle = '#000';
                ctx.beginPath();
                ctx.arc(10, 15, 1.5, 0, Math.PI * 2);
                ctx.arc(20, 15, 1.5, 0, Math.PI * 2);
                ctx.fill();
            }

            ctx.restore();
        }
    }

    class Block {
        constructor(x, y, hasCoin) {
            this.x = x;
            this.y = y;
            this.w = TILE_SIZE;
            this.height = TILE_SIZE; // Alias for collision system
            this.hasCoin = hasCoin;
            this.hit = false;
            this.bounceY = 0;
        }

        update(dt) {
            if (this.bounceY < 0) {
                this.bounceY += 100 * dt;
                if (this.bounceY > 0) this.bounceY = 0;
            }
        }

        draw(ctx) {
            ctx.save();
            ctx.translate(this.x, this.y + this.bounceY);

            if (this.hasCoin && !this.hit) {
                // Mystery Block
                ctx.fillStyle = '#E8A317'; // Gold
                ctx.fillRect(0, 0, this.w, this.height);

                ctx.fillStyle = '#FBB917';
                ctx.fillRect(4, 4, this.w - 8, this.height - 8);

                // Question mark
                ctx.fillStyle = '#fff';
                ctx.font = 'bold 24px Arial';
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.fillText('?', this.w / 2, this.height / 2);
            } else {
                // Empty / Brick block
                ctx.fillStyle = '#A0522D';
                ctx.fillRect(0, 0, this.w, this.height);

                // Brick pattern lines
                ctx.strokeStyle = '#8B4513';
                ctx.lineWidth = 2;
                ctx.strokeRect(0, 0, this.w, this.height);
                ctx.beginPath();
                ctx.moveTo(0, this.height / 2);
                ctx.lineTo(this.w, this.height / 2);
                ctx.moveTo(this.w / 2, 0);
                ctx.lineTo(this.w / 2, this.height / 2);
                ctx.moveTo(this.w / 4, this.height / 2);
                ctx.lineTo(this.w / 4, this.height);
                ctx.moveTo((this.w * 3) / 4, this.height / 2);
                ctx.lineTo((this.w * 3) / 4, this.height);
                ctx.stroke();
            }

            ctx.restore();
        }

        onHit() {
            if (this.hit) return; // already hit
            this.bounceY = -12;
            if (this.hasCoin) {
                this.hit = true;
                score += 100;
                updateHUD();
                AudioSys.coin();
                // Visual pop of coin out of block
                const pCoin = new Coin(this.x + 10, this.y - 20);
                pCoin.collected = true; // Auto collect
                pCoin.vy = -300; // Bounce effect
                coins.push(pCoin);
            } else {
                AudioSys.stomp(); // Thud
            }
        }
    }

    class Coin {
        constructor(x, y) {
            this.x = x;
            this.y = y;
            this.width = 20;
            this.height = 20;
            this.collected = false;
            this.vy = 0; // For particle bounce
            this.bobTime = Math.random() * Math.PI * 2;
            this.alpha = 1;
        }

        update(dt) {
            if (this.collected) {
                // Particle mode (popping out of block)
                if (this.vy !== 0) {
                    this.vy += GRAVITY * dt;
                    this.y += this.vy * dt;
                    this.alpha -= dt * 2;
                    if (this.alpha < 0) this.alpha = 0;
                }
                return;
            }
            this.bobTime += dt * 5;
            this.bobOffset = Math.sin(this.bobTime) * 6;
        }

        draw(ctx) {
            if (this.collected && this.alpha <= 0) return;

            ctx.save();
            ctx.globalAlpha = this.alpha;
            let drawY = this.y + (this.collected ? 0 : this.bobOffset);
            ctx.translate(this.x, drawY);

            ctx.fillStyle = '#FFD700'; // Gold
            ctx.beginPath();
            ctx.ellipse(10, 10, 8, 14, 0, 0, Math.PI * 2);
            ctx.fill();

            // Shininess
            ctx.fillStyle = '#FFF';
            ctx.beginPath();
            ctx.ellipse(6, 10, 2, 8, 0, 0, Math.PI * 2);
            ctx.fill();

            ctx.restore();
        }
    }

    // --- GAME ENGINE LOGIC ---

    function init() {
        canvas = document.getElementById('game-canvas');
        ctx = canvas.getContext('2d');
        canvas.width = CANVAS_WIDTH;
        canvas.height = CANVAS_HEIGHT;

        // Map UI
        uiElements.startScreen = document.getElementById('start-screen');
        uiElements.gameOverScreen = document.getElementById('game-over-screen');
        uiElements.winScreen = document.getElementById('win-screen');
        uiElements.victoryScreen = document.getElementById('victory-screen');
        uiElements.scoreDisplay = document.getElementById('score-display');
        uiElements.livesDisplay = document.getElementById('lives-display');
        uiElements.levelDisplay = document.getElementById('level-display');
        uiElements.finalScore = document.getElementById('final-score');

        // Load Save State
        const savedData = localStorage.getItem('marioCloneSave');
        if (savedData) {
            try {
                const parsed = JSON.parse(savedData);
                currentLevelIdx = parsed.level || 0;
                score = parsed.score || 0;
                lives = typeof parsed.lives !== 'undefined' ? parsed.lives : 3;
            } catch (e) { }
        }

        updateHUD();
        setupInput();

        // Event Listeners
        uiElements.startScreen.addEventListener('click', startGame);
        uiElements.startScreen.addEventListener('touchstart', (e) => { e.preventDefault(); startGame(); }, { passive: false });
        document.getElementById('restart-btn').addEventListener('click', resetSaveAndRestart);
        document.getElementById('restart-btn').addEventListener('touchstart', (e) => { e.preventDefault(); resetSaveAndRestart(); }, { passive: false });
        document.getElementById('play-again-btn').addEventListener('click', resetSaveAndRestart);
        document.getElementById('play-again-btn').addEventListener('touchstart', (e) => { e.preventDefault(); resetSaveAndRestart(); }, { passive: false });

        // Start Loop
        requestAnimationFrame(gameLoop);
    }

    function setupInput() {
        window.addEventListener('keydown', e => {
            if (gameState !== 'PLAYING') return;
            // Prevent default scrolling for arrows and space
            if (["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].indexOf(e.code) > -1) {
                e.preventDefault();
            }

            if (e.code === 'Space' || e.code === 'ArrowUp') {
                if (!keys['Jump']) {
                    input.up = true;
                    keys['Jump'] = true;
                }
            }
            if (e.code === 'ArrowLeft') input.left = true;
            if (e.code === 'ArrowRight') input.right = true;
        }, { passive: false });

        window.addEventListener('keyup', e => {
            if (e.code === 'Space' || e.code === 'ArrowUp') {
                input.up = false;
                keys['Jump'] = false;
            }
            if (e.code === 'ArrowLeft') input.left = false;
            if (e.code === 'ArrowRight') input.right = false;
        });

        // --- Mobile Touch Controls ---
        const btnLeft = document.getElementById('btn-left');
        const btnRight = document.getElementById('btn-right');
        const btnJump = document.getElementById('btn-jump');

        if (btnLeft && btnRight && btnJump) {
            // Touch Left
            btnLeft.addEventListener('touchstart', (e) => { e.preventDefault(); if (gameState === 'PLAYING') input.left = true; btnLeft.classList.add('active'); }, { passive: false });
            btnLeft.addEventListener('touchend', (e) => { e.preventDefault(); input.left = false; btnLeft.classList.remove('active'); }, { passive: false });
            btnLeft.addEventListener('touchcancel', (e) => { input.left = false; btnLeft.classList.remove('active'); }, { passive: false });

            // Touch Right
            btnRight.addEventListener('touchstart', (e) => { e.preventDefault(); if (gameState === 'PLAYING') input.right = true; btnRight.classList.add('active'); }, { passive: false });
            btnRight.addEventListener('touchend', (e) => { e.preventDefault(); input.right = false; btnRight.classList.remove('active'); }, { passive: false });
            btnRight.addEventListener('touchcancel', (e) => { input.right = false; btnRight.classList.remove('active'); }, { passive: false });

            // Touch Jump
            btnJump.addEventListener('touchstart', (e) => {
                e.preventDefault();
                btnJump.classList.add('active');
                if (gameState === 'PLAYING') {
                    if (!keys['Jump']) {
                        input.up = true;
                        keys['Jump'] = true;
                    }
                }
            }, { passive: false });

            btnJump.addEventListener('touchend', (e) => {
                e.preventDefault();
                btnJump.classList.remove('active');
                input.up = false;
                keys['Jump'] = false;
            }, { passive: false });
            btnJump.addEventListener('touchcancel', (e) => { btnJump.classList.remove('active'); input.up = false; keys['Jump'] = false; }, { passive: false });
        }
    }

    function loadLevel(idx) {
        if (idx < 0 || idx >= LEVELS.length) idx = 0;
        currentLevelIdx = idx;
        currentLevelData = LEVELS[idx];

        // Maps data shapes to game objects
        // Add .height alias to standard platforms to match blocks for AABB system
        platforms = currentLevelData.platforms.map(p => ({ ...p, height: p.h }));

        blocks = (currentLevelData.blocks || []).map(b => new Block(b.x, b.y, b.hasCoin));
        platforms = platforms.concat(blocks); // Treat blocks as platforms for collision

        enemies = (currentLevelData.enemies || []).map(e => new Enemy(e.x, e.y, e.rangeLeft, e.rangeRight));
        coins = (currentLevelData.coins || []).map(c => new Coin(c.x, c.y));

        player = new Player(100, 200);
        camera.x = 0;

        updateHUD();
        AudioSys.playBGM();
        gameState = 'PLAYING';

        // Reset inputs on fresh load
        input.left = false;
        input.right = false;
        input.up = false;
        keys['Jump'] = false;

        lastTime = performance.now();
    }

    function startGame() {
        AudioSys.init();
        uiElements.startScreen.classList.add('hidden');
        loadLevel(currentLevelIdx);
    }

    function updateHUD() {
        uiElements.scoreDisplay.innerText = `Score: ${score}`;
        uiElements.livesDisplay.innerText = `Lives: ${lives}`;
        uiElements.levelDisplay.innerText = `World: 1-${currentLevelIdx + 1}`;
    }

    function saveGame() {
        localStorage.setItem('marioCloneSave', JSON.stringify({
            level: currentLevelIdx,
            score: score,
            lives: lives
        }));
    }

    function resetSaveAndRestart() {
        localStorage.removeItem('marioCloneSave');
        score = 0;
        lives = 3;
        currentLevelIdx = 0;
        uiElements.gameOverScreen.classList.add('hidden');
        uiElements.victoryScreen.classList.add('hidden');
        loadLevel(currentLevelIdx);
    }

    function triggerDeath() {
        if (player.dead) return;
        player.dead = true;
        player.vy = -500; // Bounce up effect
        AudioSys.stopBGM();
        AudioSys.die();

        setTimeout(() => {
            lives--;
            if (lives > 0) {
                saveGame();
                loadLevel(currentLevelIdx);
            } else {
                gameState = 'GAMEOVER';
                uiElements.finalScore.innerText = score;
                uiElements.gameOverScreen.classList.remove('hidden');
                localStorage.removeItem('marioCloneSave'); // Wipe save on Game Over
            }
        }, 1500);
    }

    function completeLevel() {
        gameState = 'WIN';
        AudioSys.stopBGM();
        AudioSys.win();
        uiElements.winScreen.classList.remove('hidden');

        setTimeout(() => {
            currentLevelIdx++;
            if (currentLevelIdx >= LEVELS.length) {
                uiElements.winScreen.classList.add('hidden');
                uiElements.victoryScreen.classList.remove('hidden');
                localStorage.removeItem('marioCloneSave'); // Win! wipe save
            } else {
                saveGame();
                uiElements.winScreen.classList.add('hidden');
                loadLevel(currentLevelIdx);
            }
        }, 3000);
    }

    function drawBackground() {
        // Sky / Cave BG
        ctx.fillStyle = currentLevelData.color;
        ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

        // Parallax Clouds/Fog
        ctx.fillStyle = 'rgba(255, 255, 255, 0.4)';
        for (let i = 0; i < 15; i++) {
            let cx = ((i * 300) - (camera.x * 0.2)) % (CANVAS_WIDTH + 200) - 100;
            if (cx < -100) cx += CANVAS_WIDTH + 300;
            let cy = 40 + (i % 4) * 35;

            ctx.beginPath();
            ctx.arc(cx, cy, 30, 0, Math.PI * 2);
            ctx.arc(cx + 25, cy - 15, 35, 0, Math.PI * 2);
            ctx.arc(cx + 50, cy, 30, 0, Math.PI * 2);
            ctx.fill();
        }

        // Parallax Mountains/Hills
        ctx.fillStyle = 'rgba(0, 50, 0, 0.2)';
        for (let i = 0; i < 10; i++) {
            let mx = ((i * 400) - (camera.x * 0.5)) % (CANVAS_WIDTH + 400) - 200;
            if (mx < -200) mx += CANVAS_WIDTH + 600;
            ctx.beginPath();
            ctx.moveTo(mx, CANVAS_HEIGHT);
            ctx.lineTo(mx + 200, CANVAS_HEIGHT - 180 - (i % 2) * 50);
            ctx.lineTo(mx + 400, CANVAS_HEIGHT);
            ctx.fill();
        }
    }

    function update(dt) {
        player.update(dt);

        // Camera Follow Logic (Lock to left-center view)
        const targetCamX = player.x - CANVAS_WIDTH * 0.4;
        if (targetCamX > camera.x) {
            camera.x = targetCamX; // Only allow camera to move right normally
        }
        // Hard clamping
        if (camera.x < 0) camera.x = 0;
        const maxCam = currentLevelData.width - CANVAS_WIDTH;
        if (camera.x > maxCam) camera.x = maxCam;

        // Entities Updates
        blocks.forEach(b => b.update(dt));

        coins.forEach((coin, index) => {
            coin.update(dt);
            if (!coin.collected &&
                player.x < coin.x + coin.width &&
                player.x + player.width > coin.x &&
                player.y < coin.y + coin.height &&
                player.y + player.height > coin.y) {

                coin.collected = true;
                score += 50;
                updateHUD();
                AudioSys.coin();
                // Set vy so it floats up and fades
                coin.vy = -200;
            }
            // Remove faded out coins
            if (coin.collected && coin.alpha <= 0) {
                coins.splice(index, 1);
            }
        });

        enemies.forEach((enemy, index) => {
            enemy.update(dt);

            if (!enemy.dead && !player.dead && player.invulnerableTime <= 0) {
                // Enemy AABB Collision
                if (player.x < enemy.x + enemy.width &&
                    player.x + player.width > enemy.x &&
                    player.y < enemy.y + enemy.height &&
                    player.y + player.height > enemy.y) {

                    // Stomp Logic: If falling from above
                    // We check if player hit center/top portion
                    if (player.vy > 0 && player.y + player.height - player.vy * dt < enemy.y + 15) {
                        player.vy = player.jumpForce * 0.7; // bounce off enemy
                        enemy.dead = true;
                        score += 200;
                        updateHUD();
                        AudioSys.stomp();
                    } else {
                        // Take Damage
                        triggerDeath();
                    }
                }
            } else if (enemy.dead && enemy.deadTimer > 1) {
                enemies.splice(index, 1); // remove dead body after 1s
            }
        });

        // Level End Flag Collision
        const flag = currentLevelData.flag;
        if (!player.dead && player.x < flag.x + flag.w && player.x + player.width > flag.x) {
            score += 1000;
            updateHUD();
            completeLevel();
        }
    }

    function draw() {
        ctx.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

        drawBackground();

        // Render Game Space
        ctx.save();
        ctx.translate(-camera.x, 0);

        // Draw Flag
        const flag = currentLevelData.flag;
        ctx.fillStyle = '#C0C0C0'; // Pole
        ctx.fillRect(flag.x + 15, flag.y, 10, flag.h);
        ctx.fillStyle = '#00FF00'; // Flag Fabric
        ctx.beginPath();
        ctx.moveTo(flag.x + 25, flag.y + 10);
        ctx.lineTo(flag.x + 65, flag.y + 30);
        ctx.lineTo(flag.x + 25, flag.y + 50);
        ctx.fill();

        // Draw Static Platforms
        currentLevelData.platforms.forEach(p => {
            // Earth
            ctx.fillStyle = currentLevelData.groundColor;
            ctx.fillRect(p.x, p.y, p.w, p.h);

            // Grass / Top
            ctx.fillStyle = currentLevelData.grassColor;
            ctx.fillRect(p.x, p.y, p.w, 10);

            // Border outline
            ctx.strokeStyle = '#000';
            ctx.lineWidth = 2;
            ctx.strokeRect(p.x, p.y, p.w, p.h);
        });

        // Draw Objects
        blocks.forEach(b => b.draw(ctx));
        coins.forEach(c => c.draw(ctx));
        enemies.forEach(e => e.draw(ctx));
        player.draw(ctx);

        ctx.restore();
    }

    function gameLoop(time) {
        requestAnimationFrame(gameLoop);

        let dt = (time - lastTime) / 1000;
        if (dt > 0.1) dt = 0.1; // Cap dt to avoid huge leaps if tab pauses
        lastTime = time;

        if (gameState === 'PLAYING') {
            update(dt);
            draw();
        } else if (gameState === 'GAMEOVER' || gameState === 'WIN' || gameState === 'VICTORY') {
            // Still draw final frame state
            draw();
        }
    }

    // Auto-initialize when DOM is ready
    window.addEventListener('DOMContentLoaded', init);

})();
