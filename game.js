/**
 * Jupiter Balloons - A fun balloon popping game with optional hand tracking
 * Built for Scrolly x Superteam UK Hackathon
 */

// =============================================================================
// CONFIGURATION
// =============================================================================
const CONFIG = {
    // Balloon settings
    balloon: {
        minSize: 35,
        maxSize: 75,
        baseSpeed: 1.2,
        wobbleAmount: 25,
        wobbleSpeed: 0.02,
        spawnInterval: 1400, // ms between spawns (starts slower)
        maxOnScreen: 12,
        colors: [
            '#FF6B6B', // Red
            '#4ECDC4', // Teal  
            '#FFE66D', // Yellow
            '#C8A3FF', // Jupiter Purple
            '#FF8E53', // Orange
            '#95E1D3', // Mint
            '#F38181', // Coral
            '#AA96DA', // Lavender
        ]
    },

    // Game settings
    game: {
        missLimit: 5, // Game over after this many missed balloons (was 10, now 5 for challenge)
        comboTimeout: 2500, // ms before combo resets (slightly longer)
        cooldown: 180, // ms between shots (slightly faster)
        difficultyIncrease: 0.15, // Speed increase per 10 pops (more aggressive)
        speedUpInterval: 15000, // Every 15 seconds, speed increases
        maxSpeedMultiplier: 2.5, // Cap speed increase
    },

    // Wind settings
    wind: {
        gustChance: 0.002, // Chance per frame to start a wind gust
        gustDuration: 2000, // ms
        gustStrength: 2, // Horizontal push
    },

    // Visual settings
    visual: {
        cloudCount: 8,
        particleCount: 12,
        shakeIntensity: 5,
        shakeDuration: 100,
    },

};

// =============================================================================
// GAME STATE
// =============================================================================
class GameState {
    constructor() {
        this.reset();
    }

    reset() {
        this.score = 0;
        this.combo = 0;
        this.bestCombo = 0;
        this.popped = 0;
        this.missed = 0;
        this.lives = CONFIG.game.missLimit;
        this.isPlaying = false;
        this.isPaused = false;
        this.lastPopTime = 0;
        this.lastShotTime = 0;
        this.difficulty = 1;
        this.gameStartTime = 0;
        this.timeBasedSpeedBonus = 0;
    }

    get livesRemaining() {
        return Math.max(0, CONFIG.game.missLimit - this.missed);
    }
}

// =============================================================================
// BALLOON CLASS
// =============================================================================
class Balloon {
    constructor(canvas) {
        this.canvas = canvas;
        this.reset();
    }

    reset() {
        const sizeRange = CONFIG.balloon.maxSize - CONFIG.balloon.minSize;
        this.radius = CONFIG.balloon.minSize + Math.random() * sizeRange;

        // Smaller balloons are faster and worth more
        const sizeRatio = 1 - (this.radius - CONFIG.balloon.minSize) / sizeRange;
        this.speed = CONFIG.balloon.baseSpeed * (1 + sizeRatio * 0.5);
        this.points = Math.floor(10 + sizeRatio * 20); // 10-30 points

        // Position
        this.x = this.radius + Math.random() * (this.canvas.width - this.radius * 2);
        this.y = this.canvas.height + this.radius;

        // Movement
        this.wobbleOffset = Math.random() * Math.PI * 2;
        this.wobbleSpeed = CONFIG.balloon.wobbleSpeed * (0.8 + Math.random() * 0.4);

        // Appearance
        this.color = CONFIG.balloon.colors[Math.floor(Math.random() * CONFIG.balloon.colors.length)];
        this.stringLength = this.radius * 1.5;

        // State
        this.alive = true;
        this.popping = false;
        this.popProgress = 0;

        return this;
    }

    update(deltaTime, speedMultiplier = 1) {
        if (this.popping) {
            this.popProgress += deltaTime * 0.01;
            if (this.popProgress >= 1) {
                this.alive = false;
            }
            return;
        }

        // Move up
        this.y -= this.speed * speedMultiplier * (deltaTime / 16);

        // Wobble side to side
        this.wobbleOffset += this.wobbleSpeed * deltaTime;
        const wobble = Math.sin(this.wobbleOffset) * CONFIG.balloon.wobbleAmount;
        this.displayX = this.x + wobble;

        // Keep balloon within horizontal bounds
        const margin = this.radius;
        if (this.displayX < margin) {
            this.displayX = margin;
            this.x = margin - wobble;
        } else if (this.displayX > this.canvas.width - margin) {
            this.displayX = this.canvas.width - margin;
            this.x = this.canvas.width - margin - wobble;
        }

        // Check if escaped
        if (this.y < -this.radius * 2) {
            this.alive = false;
            return 'escaped';
        }

        return null;
    }

    draw(ctx) {
        if (!this.alive) return;

        const x = this.displayX || this.x;
        const y = this.y;

        ctx.save();

        if (this.popping) {
            // Pop animation
            const scale = 1 + this.popProgress * 0.5;
            const alpha = 1 - this.popProgress;
            ctx.globalAlpha = alpha;
            ctx.translate(x, y);
            ctx.scale(scale, scale);
            ctx.translate(-x, -y);
        }

        // String
        ctx.beginPath();
        ctx.moveTo(x, y + this.radius);
        ctx.quadraticCurveTo(
            x + Math.sin(this.wobbleOffset) * 10,
            y + this.radius + this.stringLength / 2,
            x,
            y + this.radius + this.stringLength
        );
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
        ctx.lineWidth = 2;
        ctx.stroke();

        // Balloon body (oval shape)
        ctx.beginPath();
        ctx.ellipse(x, y, this.radius * 0.85, this.radius, 0, 0, Math.PI * 2);

        // Gradient fill
        const gradient = ctx.createRadialGradient(
            x - this.radius * 0.3, y - this.radius * 0.3, 0,
            x, y, this.radius
        );
        gradient.addColorStop(0, this.lightenColor(this.color, 40));
        gradient.addColorStop(0.7, this.color);
        gradient.addColorStop(1, this.darkenColor(this.color, 20));

        ctx.fillStyle = gradient;
        ctx.fill();

        // Highlight
        ctx.beginPath();
        ctx.ellipse(
            x - this.radius * 0.25,
            y - this.radius * 0.3,
            this.radius * 0.15,
            this.radius * 0.25,
            -0.3,
            0, Math.PI * 2
        );
        ctx.fillStyle = 'rgba(255, 255, 255, 0.4)';
        ctx.fill();

        // Knot
        ctx.beginPath();
        ctx.moveTo(x - 5, y + this.radius);
        ctx.lineTo(x, y + this.radius + 8);
        ctx.lineTo(x + 5, y + this.radius);
        ctx.fillStyle = this.darkenColor(this.color, 30);
        ctx.fill();

        ctx.restore();
    }

    hitTest(px, py, pointerRadius = 20) {
        if (!this.alive || this.popping) return false;
        const x = this.displayX || this.x;
        const dx = px - x;
        const dy = py - this.y;
        const distance = Math.sqrt(dx * dx + dy * dy);
        return distance < this.radius + pointerRadius;
    }

    pop() {
        if (this.popping) return false;
        this.popping = true;
        this.popProgress = 0;
        return true;
    }

    lightenColor(color, percent) {
        const num = parseInt(color.replace('#', ''), 16);
        const amt = Math.round(2.55 * percent);
        const R = Math.min(255, (num >> 16) + amt);
        const G = Math.min(255, ((num >> 8) & 0x00FF) + amt);
        const B = Math.min(255, (num & 0x0000FF) + amt);
        return `rgb(${R}, ${G}, ${B})`;
    }

    darkenColor(color, percent) {
        const num = parseInt(color.replace('#', ''), 16);
        const amt = Math.round(2.55 * percent);
        const R = Math.max(0, (num >> 16) - amt);
        const G = Math.max(0, ((num >> 8) & 0x00FF) - amt);
        const B = Math.max(0, (num & 0x0000FF) - amt);
        return `rgb(${R}, ${G}, ${B})`;
    }
}

// =============================================================================
// PARTICLE SYSTEM
// =============================================================================
class Particle {
    constructor(x, y, color) {
        this.x = x;
        this.y = y;
        this.color = color;

        const angle = Math.random() * Math.PI * 2;
        const speed = 2 + Math.random() * 5;
        this.vx = Math.cos(angle) * speed;
        this.vy = Math.sin(angle) * speed - 2; // Slight upward bias

        this.size = 3 + Math.random() * 5;
        this.life = 1;
        this.decay = 0.02 + Math.random() * 0.02;
        this.gravity = 0.1;
        this.rotation = Math.random() * Math.PI * 2;
        this.rotationSpeed = (Math.random() - 0.5) * 0.2;
    }

    update(deltaTime) {
        const dt = deltaTime / 16;
        this.x += this.vx * dt;
        this.y += this.vy * dt;
        this.vy += this.gravity * dt;
        this.life -= this.decay * dt;
        this.rotation += this.rotationSpeed * dt;
        return this.life > 0;
    }

    draw(ctx) {
        ctx.save();
        ctx.translate(this.x, this.y);
        ctx.rotate(this.rotation);
        ctx.globalAlpha = this.life;
        ctx.fillStyle = this.color;

        // Draw as small rubber fragment
        ctx.beginPath();
        ctx.ellipse(0, 0, this.size, this.size * 0.6, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
    }
}

class ParticleSystem {
    constructor() {
        this.particles = [];
    }

    emit(x, y, color, count = CONFIG.visual.particleCount) {
        for (let i = 0; i < count; i++) {
            this.particles.push(new Particle(x, y, color));
        }
    }

    update(deltaTime) {
        this.particles = this.particles.filter(p => p.update(deltaTime));
    }

    draw(ctx) {
        this.particles.forEach(p => p.draw(ctx));
    }
}

// =============================================================================
// SCORE POPUP (Floating numbers when you pop a balloon)
// =============================================================================
class ScorePopup {
    constructor(x, y, score, combo) {
        this.x = x;
        this.y = y;
        this.score = score;
        this.combo = combo;
        this.life = 1;
        this.vy = -2;
    }

    update(deltaTime) {
        const dt = deltaTime / 16;
        this.y += this.vy * dt;
        this.life -= 0.02 * dt;
        return this.life > 0;
    }

    draw(ctx) {
        ctx.save();
        ctx.globalAlpha = this.life;
        ctx.font = `bold ${this.combo > 1 ? 24 : 18}px Orbitron, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';

        // Shadow
        ctx.fillStyle = 'rgba(0,0,0,0.5)';
        ctx.fillText(`+${this.score}`, this.x + 2, this.y + 2);

        // Main text
        ctx.fillStyle = this.combo >= 3 ? '#FFE66D' : '#fff';
        ctx.fillText(`+${this.score}`, this.x, this.y);

        ctx.restore();
    }
}

// =============================================================================
// CLOUD SYSTEM
// =============================================================================
class Cloud {
    constructor(canvas, y) {
        this.canvas = canvas;
        this.y = y;
        this.reset(true);
    }

    reset(initial = false) {
        this.width = 100 + Math.random() * 150;
        this.height = this.width * 0.4;
        this.x = initial ? Math.random() * this.canvas.width : -this.width;
        this.speed = 0.2 + Math.random() * 0.3;
        this.opacity = 0.1 + Math.random() * 0.2;
        this.parallax = 0.5 + Math.random() * 0.5; // Depth factor
    }

    update(deltaTime) {
        this.x += this.speed * this.parallax * (deltaTime / 16);
        if (this.x > this.canvas.width + this.width) {
            this.reset();
        }
    }

    draw(ctx) {
        ctx.save();
        ctx.globalAlpha = this.opacity;
        ctx.fillStyle = '#ffffff';

        // Draw fluffy cloud shape
        const x = this.x;
        const y = this.y;
        const w = this.width;
        const h = this.height;

        ctx.beginPath();
        ctx.ellipse(x, y, w * 0.3, h * 0.6, 0, 0, Math.PI * 2);
        ctx.ellipse(x + w * 0.25, y - h * 0.2, w * 0.35, h * 0.7, 0, 0, Math.PI * 2);
        ctx.ellipse(x + w * 0.5, y, w * 0.3, h * 0.5, 0, 0, Math.PI * 2);
        ctx.ellipse(x + w * 0.35, y + h * 0.1, w * 0.25, h * 0.4, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
    }
}

// =============================================================================
// POINTER / CROSSHAIR
// =============================================================================
class Pointer {
    constructor() {
        this.x = 0;
        this.y = 0;
        this.targetX = 0;
        this.targetY = 0;
        this.visible = false;
        this.isPinching = false;
        this.wasPinching = false;
        this.shootCooldown = 0;
        this.pulsePhase = 0;
    }

    update(deltaTime, smoothing = 0.2) {
        // Smooth movement
        this.x += (this.targetX - this.x) * smoothing;
        this.y += (this.targetY - this.y) * smoothing;

        // Cooldown
        if (this.shootCooldown > 0) {
            this.shootCooldown -= deltaTime;
        }

        // Pulse animation
        this.pulsePhase += deltaTime * 0.005;
    }

    setPosition(x, y) {
        this.targetX = x;
        this.targetY = y;
        this.visible = true;
    }

    canShoot() {
        return this.shootCooldown <= 0;
    }

    shoot() {
        this.shootCooldown = CONFIG.game.cooldown;
    }

    draw(ctx) {
        if (!this.visible) return;

        const pulse = 1 + Math.sin(this.pulsePhase) * 0.1;
        const size = 25 * pulse;

        ctx.save();
        ctx.translate(this.x, this.y);

        // Outer ring
        ctx.beginPath();
        ctx.arc(0, 0, size, 0, Math.PI * 2);
        ctx.strokeStyle = this.isPinching ? '#4ade80' : 'rgba(200, 163, 255, 0.8)';
        ctx.lineWidth = 3;
        ctx.stroke();

        // Crosshair lines
        const lineLength = size * 0.6;
        const gap = size * 0.3;
        ctx.beginPath();
        ctx.moveTo(-lineLength, 0); ctx.lineTo(-gap, 0);
        ctx.moveTo(lineLength, 0); ctx.lineTo(gap, 0);
        ctx.moveTo(0, -lineLength); ctx.lineTo(0, -gap);
        ctx.moveTo(0, lineLength); ctx.lineTo(0, gap);
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
        ctx.lineWidth = 2;
        ctx.stroke();

        // Center dot
        ctx.beginPath();
        ctx.arc(0, 0, 4, 0, Math.PI * 2);
        ctx.fillStyle = this.isPinching ? '#4ade80' : '#c8a3ff';
        ctx.fill();

        // Shoot indicator when cooling down
        if (this.shootCooldown > 0) {
            const progress = this.shootCooldown / CONFIG.game.cooldown;
            ctx.beginPath();
            ctx.arc(0, 0, size + 5, -Math.PI / 2, -Math.PI / 2 + (1 - progress) * Math.PI * 2);
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)';
            ctx.lineWidth = 2;
            ctx.stroke();
        }

        ctx.restore();
    }
}

// =============================================================================
// AUDIO MANAGER
// =============================================================================
class AudioManager {
    constructor() {
        this.enabled = true;
        this.musicEnabled = true;
        this.audioContext = null;
        this.sounds = {};
        this.bgmGain = null;
        this.bgmOscillators = [];
        this.isPlayingBGM = false;
        this.bgmInterval = null;
        this.beatCount = 0;
    }

    init() {
        try {
            this.audioContext = new (window.AudioContext || window.webkitAudioContext)();

            // Create BGM gain node
            this.bgmGain = this.audioContext.createGain();
            this.bgmGain.gain.value = 0.12;
            this.bgmGain.connect(this.audioContext.destination);
        } catch (e) {
            console.warn('Audio not supported');
        }
    }

    // Start upbeat background music
    startBGM() {
        if (!this.musicEnabled || !this.audioContext || this.isPlayingBGM) return;

        this.isPlayingBGM = true;
        this.beatCount = 0;
        this.playBeat();
        // 140 BPM = ~428ms per beat
        this.bgmInterval = setInterval(() => this.playBeat(), 428);
    }

    playBeat() {
        if (!this.isPlayingBGM || !this.musicEnabled) return;

        const now = this.audioContext.currentTime;
        const beatInBar = this.beatCount % 16;

        // Fun, bouncy bassline pattern (pentatonic scale)
        const bassNotes = [130.81, 146.83, 164.81, 196, 220]; // C3, D3, E3, G3, A3
        const bassPattern = [0, 0, 2, 2, 3, 3, 4, 2, 0, 0, 2, 2, 3, 4, 3, 2];

        // Play bass on every beat
        this.playNote(bassNotes[bassPattern[beatInBar]], 'square', 0.15, 0.2);

        // High melody on beats 0, 4, 8, 12 (quarter notes)
        if (beatInBar % 4 === 0) {
            const melodyNotes = [523.25, 587.33, 659.25, 783.99, 880]; // C5, D5, E5, G5, A5
            const melodyPattern = [0, 2, 4, 2, 3, 1, 2, 0];
            const melodyIndex = Math.floor(beatInBar / 4) % melodyPattern.length;
            this.playNote(melodyNotes[melodyPattern[melodyIndex]], 'sine', 0.1, 0.3);
        }

        // Percussion on beats 0, 4, 8, 12 (kick)
        if (beatInBar % 4 === 0) {
            this.playKick();
        }

        // Hi-hat on every beat
        this.playHiHat(beatInBar % 2 === 0 ? 0.08 : 0.04);

        // Snare on beats 4 and 12
        if (beatInBar === 4 || beatInBar === 12) {
            this.playSnare();
        }

        this.beatCount++;
    }

    playNote(freq, type, volume, duration) {
        const osc = this.audioContext.createOscillator();
        const gain = this.audioContext.createGain();

        osc.type = type;
        osc.frequency.value = freq;

        osc.connect(gain);
        gain.connect(this.bgmGain);

        const now = this.audioContext.currentTime;
        gain.gain.setValueAtTime(volume, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

        osc.start(now);
        osc.stop(now + duration);
    }

    playKick() {
        const osc = this.audioContext.createOscillator();
        const gain = this.audioContext.createGain();

        osc.connect(gain);
        gain.connect(this.bgmGain);

        const now = this.audioContext.currentTime;
        osc.frequency.setValueAtTime(150, now);
        osc.frequency.exponentialRampToValueAtTime(40, now + 0.1);

        gain.gain.setValueAtTime(0.3, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);

        osc.start(now);
        osc.stop(now + 0.15);
    }

    playSnare() {
        // Noise burst for snare
        const bufferSize = this.audioContext.sampleRate * 0.1;
        const buffer = this.audioContext.createBuffer(1, bufferSize, this.audioContext.sampleRate);
        const data = buffer.getChannelData(0);

        for (let i = 0; i < bufferSize; i++) {
            data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
        }

        const noise = this.audioContext.createBufferSource();
        const filter = this.audioContext.createBiquadFilter();
        const gain = this.audioContext.createGain();

        noise.buffer = buffer;
        filter.type = 'highpass';
        filter.frequency.value = 1500;

        noise.connect(filter);
        filter.connect(gain);
        gain.connect(this.bgmGain);

        gain.gain.setValueAtTime(0.15, this.audioContext.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, this.audioContext.currentTime + 0.1);

        noise.start();
    }

    playHiHat(volume) {
        const bufferSize = this.audioContext.sampleRate * 0.05;
        const buffer = this.audioContext.createBuffer(1, bufferSize, this.audioContext.sampleRate);
        const data = buffer.getChannelData(0);

        for (let i = 0; i < bufferSize; i++) {
            data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / bufferSize, 2);
        }

        const noise = this.audioContext.createBufferSource();
        const filter = this.audioContext.createBiquadFilter();
        const gain = this.audioContext.createGain();

        noise.buffer = buffer;
        filter.type = 'highpass';
        filter.frequency.value = 8000;

        noise.connect(filter);
        filter.connect(gain);
        gain.connect(this.bgmGain);

        gain.gain.setValueAtTime(volume, this.audioContext.currentTime);

        noise.start();
    }

    stopBGM() {
        this.isPlayingBGM = false;
        if (this.bgmInterval) {
            clearInterval(this.bgmInterval);
            this.bgmInterval = null;
        }
    }

    setMusicEnabled(enabled) {
        this.musicEnabled = enabled;
        if (this.bgmGain) {
            this.bgmGain.gain.value = enabled ? 0.12 : 0;
        }
        if (!enabled) {
            this.stopBGM();
        } else if (!this.isPlayingBGM) {
            this.startBGM();
        }
    }

    // Generate pop sound using Web Audio API
    playPop() {
        if (!this.enabled || !this.audioContext) return;

        const osc = this.audioContext.createOscillator();
        const gain = this.audioContext.createGain();

        osc.connect(gain);
        gain.connect(this.audioContext.destination);

        osc.frequency.setValueAtTime(600, this.audioContext.currentTime);
        osc.frequency.exponentialRampToValueAtTime(100, this.audioContext.currentTime + 0.1);

        gain.gain.setValueAtTime(0.3, this.audioContext.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, this.audioContext.currentTime + 0.1);

        osc.start();
        osc.stop(this.audioContext.currentTime + 0.1);
    }

    // Generate whoosh sound
    playWhoosh() {
        if (!this.enabled || !this.audioContext) return;

        const bufferSize = this.audioContext.sampleRate * 0.15;
        const buffer = this.audioContext.createBuffer(1, bufferSize, this.audioContext.sampleRate);
        const data = buffer.getChannelData(0);

        for (let i = 0; i < bufferSize; i++) {
            data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
        }

        const noise = this.audioContext.createBufferSource();
        const filter = this.audioContext.createBiquadFilter();
        const gain = this.audioContext.createGain();

        noise.buffer = buffer;
        filter.type = 'bandpass';
        filter.frequency.value = 1000;
        filter.Q.value = 0.5;

        noise.connect(filter);
        filter.connect(gain);
        gain.connect(this.audioContext.destination);

        gain.gain.setValueAtTime(0.1, this.audioContext.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, this.audioContext.currentTime + 0.15);

        noise.start();
    }

    playCombo() {
        if (!this.enabled || !this.audioContext) return;

        const notes = [523.25, 659.25, 783.99]; // C5, E5, G5
        notes.forEach((freq, i) => {
            const osc = this.audioContext.createOscillator();
            const gain = this.audioContext.createGain();

            osc.connect(gain);
            gain.connect(this.audioContext.destination);

            osc.type = 'sine';
            osc.frequency.value = freq;

            const startTime = this.audioContext.currentTime + i * 0.05;
            gain.gain.setValueAtTime(0, startTime);
            gain.gain.linearRampToValueAtTime(0.15, startTime + 0.02);
            gain.gain.exponentialRampToValueAtTime(0.01, startTime + 0.2);

            osc.start(startTime);
            osc.stop(startTime + 0.2);
        });
    }

    toggle(enabled) {
        this.enabled = enabled;
    }
}

// =============================================================================
// MAIN GAME CLASS
// =============================================================================
class JupiterBalloons {
    constructor() {
        // Canvas setup
        this.canvas = document.getElementById('game-canvas');
        this.ctx = this.canvas.getContext('2d');

        // Systems
        this.state = new GameState();
        this.particles = new ParticleSystem();
        this.pointer = new Pointer();
        this.audio = new AudioManager();

        // Game objects
        this.balloons = [];
        this.clouds = [];
        this.scorePopups = []; // Floating score indicators

        // Timing
        this.lastTime = 0;
        this.lastSpawnTime = 0;
        this.spawnInterval = CONFIG.balloon.spawnInterval;

        // Wind system
        this.wind = {
            active: false,
            strength: 0,
            targetStrength: 0,
            direction: 1,
            timeRemaining: 0
        };

        // Detect if mobile
        this.isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);

        // Settings
        this.settings = {
            spawnRate: 1,
            difficulty: 1,
            soundEnabled: true,
            musicEnabled: true,
            shakeEnabled: true
        };

        // Screen shake
        this.shakeAmount = 0;
        this.shakeTime = 0;

        // DOM elements
        this.elements = {
            loading: document.getElementById('loading'),
            menuScreen: document.getElementById('menu-screen'),
            gameoverScreen: document.getElementById('gameover-screen'),
            settingsPanel: document.getElementById('settings-panel'),
            score: document.getElementById('score'),
            combo: document.getElementById('combo'),
            finalScore: document.getElementById('final-score'),
            statPopped: document.getElementById('stat-popped'),
            statMissed: document.getElementById('stat-missed'),
            statCombo: document.getElementById('stat-combo'),
            lives: document.getElementById('lives')
        };

        this.init();
    }

    async init() {
        // Setup canvas
        this.resize();
        window.addEventListener('resize', () => this.resize());

        // Initialize clouds
        this.initClouds();

        // Setup input handlers
        this.setupInputHandlers();
        this.setupUIHandlers();

        // Initialize audio
        this.audio.init();

        // Update initial lives display
        this.updateLivesDisplay();

        // Hide loading screen
        setTimeout(() => {
            this.elements.loading.classList.add('hidden');
        }, 500);

        // Start game loop
        this.lastTime = performance.now();
        this.gameLoop(this.lastTime);
    }

    resize() {
        const wrapper = this.canvas.parentElement;
        const rect = wrapper.getBoundingClientRect();

        // Use device pixel ratio for crisp rendering
        const dpr = Math.min(window.devicePixelRatio || 1, 2);

        this.canvas.width = rect.width * dpr;
        this.canvas.height = rect.height * dpr;
        this.canvas.style.width = rect.width + 'px';
        this.canvas.style.height = rect.height + 'px';

        this.ctx.scale(dpr, dpr);

        this.width = rect.width;
        this.height = rect.height;
    }

    initClouds() {
        this.clouds = [];
        for (let i = 0; i < CONFIG.visual.cloudCount; i++) {
            const y = (this.height * 0.1) + (this.height * 0.4) * (i / CONFIG.visual.cloudCount);
            this.clouds.push(new Cloud(this.canvas, y));
        }
    }

    setupInputHandlers() {
        // Touch / Mouse input
        const handlePointerMove = (e) => {
            e.preventDefault();
            const rect = this.canvas.getBoundingClientRect();
            const x = (e.touches ? e.touches[0].clientX : e.clientX) - rect.left;
            const y = (e.touches ? e.touches[0].clientY : e.clientY) - rect.top;

            this.pointer.setPosition(x, y);
        };

        const handlePointerDown = (e) => {
            e.preventDefault();
            const rect = this.canvas.getBoundingClientRect();
            const x = (e.touches ? e.touches[0].clientX : e.clientX) - rect.left;
            const y = (e.touches ? e.touches[0].clientY : e.clientY) - rect.top;

            this.pointer.setPosition(x, y);
            this.pointer.isPinching = true;
            this.tryShoot();
        };

        const handlePointerUp = () => {
            this.pointer.isPinching = false;
        };

        // Touch events
        this.canvas.addEventListener('touchstart', handlePointerDown, { passive: false });
        this.canvas.addEventListener('touchmove', handlePointerMove, { passive: false });
        this.canvas.addEventListener('touchend', handlePointerUp, { passive: false });

        // Mouse events (fallback)
        this.canvas.addEventListener('mousedown', handlePointerDown);
        this.canvas.addEventListener('mousemove', handlePointerMove);
        this.canvas.addEventListener('mouseup', handlePointerUp);
        this.canvas.addEventListener('mouseleave', handlePointerUp);
    }

    setupUIHandlers() {
        // Start button
        document.getElementById('start-btn').addEventListener('click', () => this.startGame());

        // Restart button
        document.getElementById('restart-btn').addEventListener('click', () => this.startGame());

        // Menu button
        document.getElementById('menu-btn').addEventListener('click', () => this.showMenu());

        // Settings
        document.getElementById('settings-btn').addEventListener('click', () => {
            this.elements.settingsPanel.classList.toggle('open');
        });

        document.getElementById('settings-close').addEventListener('click', () => {
            this.elements.settingsPanel.classList.remove('open');
        });

        // Settings sliders
        document.getElementById('spawn-rate').addEventListener('input', (e) => {
            this.settings.spawnRate = parseFloat(e.target.value);
        });

        document.getElementById('difficulty').addEventListener('input', (e) => {
            this.settings.difficulty = parseInt(e.target.value);
        });

        // Toggles
        document.getElementById('sound-toggle').addEventListener('change', (e) => {
            this.settings.soundEnabled = e.target.checked;
            this.audio.toggle(e.target.checked);
        });

        // Music toggle
        const musicToggle = document.getElementById('music-toggle');
        if (musicToggle) {
            musicToggle.addEventListener('change', (e) => {
                this.settings.musicEnabled = e.target.checked;
                this.audio.setMusicEnabled(e.target.checked);
            });
        }

        document.getElementById('shake-toggle').addEventListener('change', (e) => {
            this.settings.shakeEnabled = e.target.checked;
        });
    }

    startGame() {
        this.state.reset();
        this.state.isPlaying = true;
        this.state.gameStartTime = performance.now();
        this.balloons = [];
        this.scorePopups = [];

        this.elements.menuScreen.classList.add('hidden');
        this.elements.gameoverScreen.classList.add('hidden');
        this.elements.settingsPanel.classList.remove('open');

        this.updateHUD();
        this.updateLivesDisplay();

        // Resume audio context and start music
        if (this.audio.audioContext?.state === 'suspended') {
            this.audio.audioContext.resume();
        }
        this.audio.startBGM();
    }

    endGame() {
        this.state.isPlaying = false;
        this.audio.stopBGM();

        // Update game over screen
        this.elements.finalScore.textContent = this.state.score;
        this.elements.statPopped.textContent = this.state.popped;
        this.elements.statMissed.textContent = this.state.missed;
        this.elements.statCombo.textContent = this.state.bestCombo;

        this.elements.gameoverScreen.classList.remove('hidden');
    }

    showMenu() {
        this.state.isPlaying = false;
        this.elements.gameoverScreen.classList.add('hidden');
        this.elements.menuScreen.classList.remove('hidden');
    }

    tryShoot() {
        if (!this.state.isPlaying || !this.pointer.canShoot()) return;

        this.pointer.shoot();
        this.audio.playWhoosh();

        // Check for hits
        let hit = false;
        for (let i = this.balloons.length - 1; i >= 0; i--) {
            const balloon = this.balloons[i];
            if (balloon.hitTest(this.pointer.x, this.pointer.y)) {
                this.popBalloon(balloon);
                hit = true;
                break; // Only pop one balloon per shot
            }
        }

        if (!hit) {
            // Reset combo on miss
            this.state.combo = 0;
            this.updateComboDisplay();
        }
    }

    popBalloon(balloon) {
        if (!balloon.pop()) return;

        // Score
        const comboMultiplier = 1 + this.state.combo * 0.15; // Slightly better combo bonus
        const points = Math.floor(balloon.points * comboMultiplier);
        this.state.score += points;
        this.state.popped++;

        // Add floating score popup
        this.scorePopups.push(new ScorePopup(
            balloon.displayX || balloon.x,
            balloon.y,
            points,
            this.state.combo
        ));

        // Combo
        this.state.combo++;
        if (this.state.combo > this.state.bestCombo) {
            this.state.bestCombo = this.state.combo;
        }
        this.state.lastPopTime = performance.now();

        // Effects
        this.particles.emit(balloon.displayX || balloon.x, balloon.y, balloon.color);
        this.audio.playPop();

        if (this.state.combo >= 3) {
            this.audio.playCombo();
        }

        // Screen shake (stronger with combo)
        if (this.settings.shakeEnabled) {
            this.shakeAmount = CONFIG.visual.shakeIntensity * (1 + Math.min(this.state.combo, 5) * 0.2);
            this.shakeTime = CONFIG.visual.shakeDuration;
        }

        this.updateHUD();
        this.updateComboDisplay();
    }

    updateHUD() {
        this.elements.score.textContent = this.state.score;
    }

    updateLivesDisplay() {
        if (this.elements.lives) {
            const hearts = '❤️'.repeat(this.state.livesRemaining) +
                '🖤'.repeat(CONFIG.game.missLimit - this.state.livesRemaining);
            this.elements.lives.textContent = hearts;
        }
    }

    updateComboDisplay() {
        const comboEl = this.elements.combo;
        if (this.state.combo >= 2) {
            comboEl.textContent = `x${this.state.combo} COMBO!`;
            comboEl.classList.add('active');
        } else {
            comboEl.classList.remove('active');
        }
    }

    spawnBalloon() {
        if (this.balloons.length >= CONFIG.balloon.maxOnScreen) return;

        const balloon = new Balloon({
            width: this.width,
            height: this.height
        });
        this.balloons.push(balloon);
    }

    gameLoop(currentTime) {
        const deltaTime = Math.min(currentTime - this.lastTime, 50); // Cap delta time
        this.lastTime = currentTime;

        this.update(deltaTime, currentTime);
        this.render();

        requestAnimationFrame((t) => this.gameLoop(t));
    }

    update(deltaTime, currentTime) {
        // Update clouds (always)
        this.clouds.forEach(cloud => cloud.update(deltaTime));

        // Update particles (always)
        this.particles.update(deltaTime);

        // Update score popups
        this.scorePopups = this.scorePopups.filter(p => p.update(deltaTime));

        // Update pointer
        this.pointer.update(deltaTime, 0.5);

        // Screen shake decay
        if (this.shakeTime > 0) {
            this.shakeTime -= deltaTime;
            if (this.shakeTime <= 0) {
                this.shakeAmount = 0;
            }
        }

        if (!this.state.isPlaying) return;

        // Update wind gust
        this.updateWind(deltaTime);

        // Combo timeout
        if (this.state.combo > 0 &&
            performance.now() - this.state.lastPopTime > CONFIG.game.comboTimeout) {
            this.state.combo = 0;
            this.updateComboDisplay();
        }

        // Calculate time-based speed bonus (gets harder over time)
        const timePlayed = (currentTime - this.state.gameStartTime) / 1000; // seconds
        const timeBonus = Math.floor(timePlayed / 15) * 0.1; // +0.1 every 15 seconds
        this.state.timeBasedSpeedBonus = Math.min(timeBonus, 1); // Cap at +1

        // Spawn balloons (faster over time)
        const spawnInterval = this.spawnInterval /
            this.settings.spawnRate /
            this.settings.difficulty /
            (1 + this.state.timeBasedSpeedBonus * 0.5);
        if (currentTime - this.lastSpawnTime > spawnInterval) {
            this.spawnBalloon();
            this.lastSpawnTime = currentTime;
        }

        // Calculate speed multiplier based on progress + time
        const speedMultiplier = Math.min(
            CONFIG.game.maxSpeedMultiplier,
            1 +
            (this.state.popped * CONFIG.game.difficultyIncrease / 10) +
            (this.settings.difficulty - 1) * 0.3 +
            this.state.timeBasedSpeedBonus
        );

        // Update balloons
        for (let i = this.balloons.length - 1; i >= 0; i--) {
            const balloon = this.balloons[i];

            // Apply wind push
            if (this.wind.active) {
                balloon.x += this.wind.strength * this.wind.direction * (deltaTime / 16);
            }

            const result = balloon.update(deltaTime, speedMultiplier);

            if (result === 'escaped') {
                this.state.missed++;
                this.updateLivesDisplay();

                // Flash the screen red briefly
                if (this.settings.shakeEnabled) {
                    this.shakeAmount = 3;
                    this.shakeTime = 50;
                }

                if (this.state.missed >= CONFIG.game.missLimit) {
                    this.endGame();
                    return;
                }
            }

            if (!balloon.alive) {
                this.balloons.splice(i, 1);
            }
        }
    }

    updateWind(deltaTime) {
        // Random wind gusts
        if (!this.wind.active && Math.random() < CONFIG.wind.gustChance) {
            this.wind.active = true;
            this.wind.direction = Math.random() > 0.5 ? 1 : -1;
            this.wind.targetStrength = CONFIG.wind.gustStrength;
            this.wind.timeRemaining = CONFIG.wind.gustDuration;
        }

        if (this.wind.active) {
            // Ease wind strength in/out
            this.wind.strength += (this.wind.targetStrength - this.wind.strength) * 0.1;
            this.wind.timeRemaining -= deltaTime;

            if (this.wind.timeRemaining <= 500) {
                this.wind.targetStrength = 0;
            }

            if (this.wind.timeRemaining <= 0) {
                this.wind.active = false;
                this.wind.strength = 0;
            }
        }
    }

    render() {
        const ctx = this.ctx;

        // Apply screen shake
        ctx.save();
        if (this.shakeAmount > 0) {
            const shakeX = (Math.random() - 0.5) * this.shakeAmount * 2;
            const shakeY = (Math.random() - 0.5) * this.shakeAmount * 2;
            ctx.translate(shakeX, shakeY);
        }

        // Clear and draw background
        this.drawBackground(ctx);

        // Draw wind indicator
        if (this.wind.active && this.wind.strength > 0.5) {
            this.drawWindIndicator(ctx);
        }

        // Draw clouds
        this.clouds.forEach(cloud => cloud.draw(ctx));

        // Draw balloons
        this.balloons.forEach(balloon => balloon.draw(ctx));

        // Draw particles
        this.particles.draw(ctx);

        // Draw score popups
        this.scorePopups.forEach(popup => popup.draw(ctx));

        // Draw pointer (only during gameplay)
        if (this.state.isPlaying) {
            this.pointer.draw(ctx);
        }

        ctx.restore();
    }

    drawWindIndicator(ctx) {
        ctx.save();
        ctx.globalAlpha = Math.min(this.wind.strength / CONFIG.wind.gustStrength, 0.4);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 24px Arial';
        ctx.textAlign = 'center';

        // Draw wind arrows
        const arrow = this.wind.direction > 0 ? '→→→' : '←←←';
        ctx.fillText(`💨 ${arrow}`, this.width / 2, 80);

        ctx.restore();
    }

    drawBackground(ctx) {
        // Sky gradient
        const gradient = ctx.createLinearGradient(0, 0, 0, this.height);
        gradient.addColorStop(0, '#0f0f23');
        gradient.addColorStop(0.3, '#1a1a3e');
        gradient.addColorStop(0.6, '#2d1b4e');
        gradient.addColorStop(1, '#1a0a2e');

        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, this.width, this.height);

        // Stars
        ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
        for (let i = 0; i < 50; i++) {
            const x = (i * 137.5) % this.width;
            const y = (i * 73.3) % (this.height * 0.6);
            const size = 1 + (i % 3) * 0.5;
            ctx.beginPath();
            ctx.arc(x, y, size, 0, Math.PI * 2);
            ctx.fill();
        }
    }
}

// =============================================================================
// INITIALIZE
// =============================================================================
window.addEventListener('DOMContentLoaded', () => {
    new JupiterBalloons();
});
