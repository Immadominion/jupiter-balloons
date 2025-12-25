// Next, React
import { FC, useEffect, useRef, useState } from 'react';

// Home view wrapper (matches typical scaffold usage)
export const HomeView: FC = () => {
    return (
        <div className="flex items-center justify-center w-full">
            <div className="w-full max-w-[420px] aspect-[9/16] rounded-2xl overflow-hidden shadow-2xl border border-white/10">
                <GameSandbox />
            </div>
        </div>
    );
};

// 👉 THIS IS THE ONLY PART YOU EDIT FOR THE JAM 👈
// A React + Tailwind version of the Jupiter Balloons game (no canvas, touch-friendly)
const GameSandbox: FC = () => {
    // Types
    type Balloon = {
        id: number;
        x: number; // logical center x
        y: number; // logical center y
        radius: number;
        color: string;
        speed: number;
        wobbleOffset: number;
        wobbleSpeed: number;
        popping: boolean;
        popProgress: number;
        alive: boolean;
    };

    // Config (tuned to feel like our canvas game)
    const COLORS = ['#FF6B6B', '#4ECDC4', '#FFE66D', '#C8A3FF', '#FF8E53', '#95E1D3', '#F38181', '#AA96DA'];
    const MIN_SIZE = 35;
    const MAX_SIZE = 75;
    const BASE_SPEED = 1.2;
    const WOBBLE_AMOUNT = 25;
    const WOBBLE_SPEED = 0.02;
    const MISS_LIMIT = 5;

    // State
    const [score, setScore] = useState(0);
    const [combo, setCombo] = useState(0);
    const [bestCombo, setBestCombo] = useState(0);
    const [popped, setPopped] = useState(0);
    const [missed, setMissed] = useState(0);
    const [isPlaying, setIsPlaying] = useState(false);

    // UI/Settings
    const [spawnRate, setSpawnRate] = useState(1); // 0.5 - 2
    const [difficulty, setDifficulty] = useState(1); // 1 - 3
    const [shakeEnabled, setShakeEnabled] = useState(true);

    // Runtime refs
    const wrapRef = useRef<HTMLDivElement | null>(null);
    const sizeRef = useRef({ w: 360, h: 640 });
    const balloonsRef = useRef<Balloon[]>([]);
    const lastTimeRef = useRef<number>(0);
    const lastSpawnRef = useRef<number>(0);
    const spawnIntervalRef = useRef<number>(1400);
    const pointerRef = useRef({ x: 180, y: 560, canShootAt: 0 });
    const comboLastPopRef = useRef<number>(0);
    const rafRef = useRef<number | null>(null);

    // Helpers
    const livesRemaining = MISS_LIMIT - missed;

    const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

    const resetGame = () => {
        setScore(0);
        setCombo(0);
        setBestCombo(0);
        setPopped(0);
        setMissed(0);
        balloonsRef.current = [];
        comboLastPopRef.current = performance.now();
    };

    const spawnBalloon = () => {
        const { w, h } = sizeRef.current;
        const sizeRange = MAX_SIZE - MIN_SIZE;
        const radius = MIN_SIZE + Math.random() * sizeRange;
        const sizeRatio = 1 - (radius - MIN_SIZE) / sizeRange;
        const speed = BASE_SPEED * (1 + sizeRatio * 0.5);
        const x = radius + Math.random() * (w - radius * 2);
        const y = h + radius;
        const color = COLORS[Math.floor(Math.random() * COLORS.length)];

        balloonsRef.current.push({
            id: Math.random(),
            x,
            y,
            radius,
            color,
            speed,
            wobbleOffset: Math.random() * Math.PI * 2,
            wobbleSpeed: WOBBLE_SPEED * (0.8 + Math.random() * 0.4),
            popping: false,
            popProgress: 0,
            alive: true,
        });
    };

    const tryShoot = (px: number, py: number) => {
        const now = performance.now();
        if (now < pointerRef.current.canShootAt) return;
        pointerRef.current.canShootAt = now + 180; // cooldown

        // Check hit from topmost
        const balloons = balloonsRef.current;
        for (let i = balloons.length - 1; i >= 0; i--) {
            const b = balloons[i];
            if (!b.alive || b.popping) continue;
            const wobble = Math.sin(b.wobbleOffset) * WOBBLE_AMOUNT;
            const dx = px - (b.x + wobble);
            const dy = py - b.y;
            const dist = Math.sqrt(dx * dx + dy * dy);
            if (dist < b.radius + 20) {
                // Pop
                b.popping = true;
                b.popProgress = 0;

                // Score calc
                const sizeRange = MAX_SIZE - MIN_SIZE;
                const sizeRatio = 1 - (b.radius - MIN_SIZE) / sizeRange;
                const basePoints = Math.floor(10 + sizeRatio * 20);
                const points = Math.floor(basePoints * (1 + combo * 0.15));
                setScore(s => s + points);
                setPopped(p => p + 1);
                const newCombo = combo + 1;
                setCombo(newCombo);
                if (newCombo > bestCombo) setBestCombo(newCombo);
                comboLastPopRef.current = performance.now();
                return;
            }
        }

        // Miss → reset combo
        setCombo(0);
    };

    const update = (dt: number, now: number) => {
        // Combo timeout (2.5s)
        if (combo > 0 && now - comboLastPopRef.current > 2500) setCombo(0);

        // Spawn
        const spawnInterval = spawnIntervalRef.current / spawnRate / difficulty / 1.0;
        if (now - lastSpawnRef.current > spawnInterval) {
            if (balloonsRef.current.length < 12) spawnBalloon();
            lastSpawnRef.current = now;
        }

        // Difficulty multiplier
        const speedMul = clamp(1 + (popped * 0.15) / 10 + (difficulty - 1) * 0.3, 1, 2.5);

        // Move balloons
        const balloons = balloonsRef.current;
        for (let i = balloons.length - 1; i >= 0; i--) {
            const b = balloons[i];
            if (!b.alive) {
                balloons.splice(i, 1);
                continue;
            }
            if (b.popping) {
                b.popProgress += dt * 0.01;
                if (b.popProgress >= 1) b.alive = false;
                continue;
            }
            b.y -= b.speed * speedMul * (dt / 16);
            b.wobbleOffset += b.wobbleSpeed * dt;
            const wobble = Math.sin(b.wobbleOffset) * WOBBLE_AMOUNT;
            const displayX = b.x + wobble;
            const margin = b.radius;
            if (displayX < margin) b.x = margin - wobble;
            else if (displayX > sizeRef.current.w - margin) b.x = sizeRef.current.w - margin - wobble;

            // Escaped
            if (b.y < -b.radius * 2) {
                b.alive = false;
                setMissed(m => {
                    const nm = m + 1;
                    if (nm >= MISS_LIMIT) setIsPlaying(false);
                    return nm;
                });
            }
        }
    };

    // Game loop
    useEffect(() => {
        const loop = (t: number) => {
            if (lastTimeRef.current === 0) lastTimeRef.current = t;
            const dt = Math.min(t - lastTimeRef.current, 50);
            lastTimeRef.current = t;
            if (isPlaying) update(dt, t);
            rafRef.current = requestAnimationFrame(loop);
        };
        rafRef.current = requestAnimationFrame(loop);
        return () => {
            if (rafRef.current) cancelAnimationFrame(rafRef.current);
            rafRef.current = null;
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [isPlaying, spawnRate, difficulty, popped, combo]);

    // Resize observer
    useEffect(() => {
        const el = wrapRef.current;
        if (!el) return;
        const ro = new ResizeObserver(() => {
            const rect = el.getBoundingClientRect();
            sizeRef.current = { w: Math.floor(rect.width), h: Math.floor(rect.height) };
        });
        ro.observe(el);
        return () => ro.disconnect();
    }, []);

    // Start/Restart
    const startGame = () => {
        resetGame();
        setIsPlaying(true);
        spawnIntervalRef.current = 1400;
        lastSpawnRef.current = performance.now();
    };

    // UI handlers
    const onPointer = (clientX: number, clientY: number) => {
        const el = wrapRef.current;
        if (!el) return;
        const rect = el.getBoundingClientRect();
        const x = clientX - rect.left;
        const y = clientY - rect.top;
        pointerRef.current.x = x;
        pointerRef.current.y = y;
    };

    const onTap = (clientX: number, clientY: number) => {
        onPointer(clientX, clientY);
        tryShoot(pointerRef.current.x, pointerRef.current.y);
    };

    // UI derived
    const hearts = '❤️'.repeat(livesRemaining) + '🖤'.repeat(MISS_LIMIT - livesRemaining);
    const comboText = combo >= 2 ? `x${combo} COMBO!` : '';

    return (
        <div className="relative w-full h-full select-none">
            {/* Background */}
            <div className="absolute inset-0 bg-gradient-to-b from-[#0f0f23] via-[#1a1a3e] to-[#2d1b4e]" />

            {/* Wrapper (for coords) */}
            <div
                ref={wrapRef}
                className="absolute inset-0"
                onMouseMove={(e) => onPointer(e.clientX, e.clientY)}
                onMouseDown={(e) => onTap(e.clientX, e.clientY)}
                onTouchMove={(e) => {
                    const t = e.touches[0];
                    if (!t) return;
                    onPointer(t.clientX, t.clientY);
                }}
                onTouchStart={(e) => {
                    const t = e.touches[0];
                    if (!t) return;
                    onTap(t.clientX, t.clientY);
                }}
            >
                {/* HUD */}
                <div className="absolute top-0 left-0 right-0 p-4 flex justify-between z-20 pointer-events-none">
                    <div className="flex flex-col gap-1">
                        <div className="font-extrabold text-white text-2xl drop-shadow-[0_0_8px_rgba(200,163,255,0.8)]">{score}</div>
                        <div className="text-white/90 text-sm tracking-wide">{hearts}</div>
                        {comboText && (
                            <div className="text-[#FFE66D] font-semibold text-sm transition transform animate-pulse">{comboText}</div>
                        )}
                    </div>
                    <div className="flex items-start gap-2">
                        {/* Settings button */}
                        {/* Non-functional visual button for the jam UI */}
                        <button
                            className="pointer-events-auto w-10 h-10 rounded-full bg-white/10 text-white text-xl flex items-center justify-center border border-white/20"
                            title="Settings"
                            onClick={(e) => {
                                e.stopPropagation();
                                // Just a visual panel open below
                                const panel = document.getElementById('settings-panel-jam');
                                panel?.classList.toggle('hidden');
                            }}
                        >
                            ⚙️
                        </button>
                    </div>
                </div>

                {/* Balloons */}
                {balloonsRef.current.map((b) => {
                    if (!b.alive) return null;
                    const wobble = Math.sin(b.wobbleOffset) * WOBBLE_AMOUNT;
                    const x = b.x + wobble;
                    const y = b.y;
                    const scale = b.popping ? 1 + b.popProgress * 0.5 : 1;
                    const alpha = b.popping ? 1 - b.popProgress : 1;
                    const stringLen = Math.floor(b.radius * 1.5);
                    return (
                        <div
                            key={b.id}
                            className="absolute will-change-transform"
                            style={{
                                transform: `translate(${Math.round(x)}px, ${Math.round(y)}px) scale(${scale})`,
                                transition: 'transform 0.016s linear',
                            }}
                        >
                            {/* String */}
                            <div
                                style={{
                                    width: 2,
                                    height: stringLen,
                                    marginLeft: -1,
                                    marginTop: b.radius,
                                    background: 'rgba(255,255,255,0.5)',
                                    opacity: alpha,
                                }}
                            />
                            {/* Body */}
                            <div
                                style={{
                                    width: b.radius * 1.7,
                                    height: b.radius * 2,
                                    marginLeft: -b.radius * 0.85,
                                    marginTop: -b.radius,
                                    borderRadius: '50% / 60%',
                                    background: b.color,
                                    boxShadow: `inset -20px -30px 60px rgba(0,0,0,0.2), inset 20px 30px 60px rgba(255,255,255,0.35)`,
                                    opacity: alpha,
                                }}
                            />
                        </div>
                    );
                })}

                {/* Pointer dot (visual aid) */}
                {isPlaying && (
                    <div
                        className="absolute w-3 h-3 rounded-full bg-white/70"
                        style={{
                            transform: `translate(${pointerRef.current.x - 6}px, ${pointerRef.current.y - 6}px)`,
                        }}
                    />
                )}

                {/* Menu screen */}
                {!isPlaying && missed < MISS_LIMIT && (
                    <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-black/40 backdrop-blur-sm z-30">
                        <div className="text-3xl font-extrabold text-white text-center drop-shadow">
                            JUPITER
                            <br />
                            BALLOONS
                        </div>
                        <div className="text-white/80 text-sm text-center max-w-xs">
                            Tap the balloons to pop them! Don't let them escape!
                        </div>
                        <button
                            className="px-6 py-3 rounded-xl bg-gradient-to-br from-[#c8a3ff] to-[#8b5cf6] text-white font-bold shadow-lg border border-white/10"
                            onClick={startGame}
                        >
                            🎮 START GAME
                        </button>
                        <div id="settings-panel-jam" className="hidden w-64 rounded-xl bg-[#0f0f23]/90 text-white p-4 border border-white/10">
                            <div className="font-bold mb-2">Settings</div>
                            <label className="text-sm mb-1 block">Spawn Rate</label>
                            <input
                                type="range"
                                min={0.5}
                                max={2}
                                step={0.1}
                                value={spawnRate}
                                onChange={(e) => setSpawnRate(parseFloat(e.target.value))}
                                className="w-full"
                            />
                            <label className="text-sm mt-3 mb-1 block">Difficulty</label>
                            <input
                                type="range"
                                min={1}
                                max={3}
                                step={1}
                                value={difficulty}
                                onChange={(e) => setDifficulty(parseInt(e.target.value))}
                                className="w-full"
                            />
                            <label className="flex items-center gap-2 text-sm mt-3">
                                <input type="checkbox" checked={shakeEnabled} onChange={(e) => setShakeEnabled(e.target.checked)} />
                                Screen Shake
                            </label>
                        </div>
                    </div>
                )}

                {/* Game Over screen */}
                {!isPlaying && missed >= MISS_LIMIT && (
                    <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-black/50 backdrop-blur-sm z-30">
                        <div className="text-3xl font-extrabold text-white drop-shadow">GAME OVER</div>
                        <div className="text-5xl font-extrabold text-[#c8a3ff] drop-shadow">{score}</div>
                        <div className="flex gap-6">
                            <div className="text-center">
                                <div className="text-white font-bold">{popped}</div>
                                <div className="text-white/60 text-xs uppercase">Popped</div>
                            </div>
                            <div className="text-center">
                                <div className="text-white font-bold">{missed}</div>
                                <div className="text-white/60 text-xs uppercase">Missed</div>
                            </div>
                            <div className="text-center">
                                <div className="text-white font-bold">{bestCombo}</div>
                                <div className="text-white/60 text-xs uppercase">Best Combo</div>
                            </div>
                        </div>
                        <div className="flex flex-col gap-2">
                            <button
                                className="px-6 py-3 rounded-xl bg-gradient-to-br from-[#c8a3ff] to-[#8b5cf6] text-white font-bold shadow-lg border border-white/10"
                                onClick={startGame}
                            >
                                🔄 PLAY AGAIN
                            </button>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
};

export default HomeView;
