import React, { useEffect, useRef, useState } from 'react';
import { Play, RotateCcw, Volume2, VolumeX } from 'lucide-react';
import type { ThemeConfig } from '../data/themes';
import type { GameEntry } from '../types';

interface CanvasMiniGameProps {
  game: GameEntry;
  theme: ThemeConfig;
}

type GamePhase = 'TITLE_MENU' | 'PLAYING' | 'GAME_OVER';

function playTone(freq: number, duration = 0.08, type: OscillatorType = 'triangle', muted = false) {
  if (muted || typeof window === 'undefined') return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + duration + 0.02);
    window.setTimeout(() => {
      void ctx.close();
    }, 250);
  } catch {
    // Ignore audio context restrictions
  }
}

export const CanvasMiniGame: React.FC<CanvasMiniGameProps> = ({ game, theme }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const storageKey = `freddy_highscore_${game.id}`;

  const [phase, setPhase] = useState<GamePhase>('TITLE_MENU');
  const [score, setScore] = useState(0);
  const [highScore, setHighScore] = useState<number>(() => {
    const raw = localStorage.getItem(storageKey);
    return raw ? Number(raw) || 0 : 0;
  });
  const [statusLabel, setStatusLabel] = useState('Ready');
  const [muted, setMuted] = useState(false);

  const mutedRef = useRef(muted);
  mutedRef.current = muted;

  const updateScore = (nextScore: number) => {
    setScore(nextScore);
    setHighScore((prev) => {
      if (nextScore > prev) {
        localStorage.setItem(storageKey, String(nextScore));
        return nextScore;
      }
      return prev;
    });
  };

  useEffect(() => {
    setPhase('TITLE_MENU');
    setScore(0);
    const saved = localStorage.getItem(storageKey);
    setHighScore(saved ? Number(saved) || 0 : 0);
    setStatusLabel('Ready');
  }, [game.id, storageKey]);

  useEffect(() => {
    if (phase !== 'PLAYING') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = canvas.width;
    const H = canvas.height;
    let rafId = 0;
    let disposed = false;

    const endGame = (finalScore: number, reason: string) => {
      if (disposed) return;
      updateScore(finalScore);
      setStatusLabel(reason);
      setPhase('GAME_OVER');
      playTone(150, 0.25, 'sawtooth', mutedRef.current);
    };

    // 1. GN-MATH: PRIME DASH
    if (game.engineType === 'canvas-prime') {
      let lane = 1; // 0, 1, 2
      let localScore = 0;
      let lives = 3;
      let speed = 155;
      const laneCenters = [W * 0.22, W * 0.5, W * 0.78];

      const rules = [
        { label: 'Collect Multiples of 3', check: (n: number) => n % 3 === 0 },
        { label: 'Collect Even Numbers', check: (n: number) => n % 2 === 0 },
        { label: 'Collect Prime Numbers', check: (n: number) => [2, 3, 5, 7, 11, 13, 17, 19, 23].includes(n) },
      ];
      let ruleIdx = 0;
      setStatusLabel(`${rules[ruleIdx].label} · Lives: ${lives}`);

      interface Orb {
        lane: number;
        y: number;
        value: number;
        valid: boolean;
      }
      const orbs: Orb[] = [];
      let spawnTimer = 0;
      let lastTime = performance.now();

      const spawnRow = () => {
        const rule = rules[ruleIdx];
        const goodLane = Math.floor(Math.random() * 3);
        const candidates = Array.from({ length: 24 }, (_, i) => i + 2);
        const validNums = candidates.filter((n) => rule.check(n));
        const invalidNums = candidates.filter((n) => !rule.check(n));

        for (let l = 0; l < 3; l++) {
          const isGood = l === goodLane;
          const pool = isGood ? validNums : invalidNums;
          const val = pool[Math.floor(Math.random() * pool.length)];
          orbs.push({ lane: l, y: -32, value: val, valid: isGood });
        }
      };

      spawnRow();

      const handleKey = (e: KeyboardEvent) => {
        if (['ArrowLeft', 'ArrowRight', 'a', 'd', 'A', 'D'].includes(e.key)) {
          e.preventDefault();
        }
        if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
          lane = Math.max(0, lane - 1);
        } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
          lane = Math.min(2, lane + 1);
        }
      };

      const handleClick = (e: MouseEvent) => {
        const rect = canvas.getBoundingClientRect();
        const relX = ((e.clientX - rect.left) / rect.width) * W;
        if (relX < W / 3) lane = 0;
        else if (relX < (W * 2) / 3) lane = 1;
        else lane = 2;
      };

      window.addEventListener('keydown', handleKey);
      canvas.addEventListener('click', handleClick);

      const tick = (now: number) => {
        if (disposed) return;
        const dt = Math.min((now - lastTime) / 1000, 0.05);
        lastTime = now;

        spawnTimer += dt;
        if (spawnTimer > Math.max(0.95, 1.85 - localScore * 0.002)) {
          spawnTimer = 0;
          spawnRow();
        }

        ctx.fillStyle = '#070b14';
        ctx.fillRect(0, 0, W, H);

        // Draw lanes
        ctx.strokeStyle = 'rgba(6, 182, 212, 0.16)';
        ctx.lineWidth = 2;
        [W / 3, (W * 2) / 3].forEach((x) => {
          ctx.beginPath();
          ctx.moveTo(x, 0);
          ctx.lineTo(x, H);
          ctx.stroke();
        });

        // Update and draw orbs
        for (let i = orbs.length - 1; i >= 0; i--) {
          const orb = orbs[i];
          orb.y += speed * dt;
          const x = laneCenters[orb.lane];

          ctx.beginPath();
          ctx.arc(x, orb.y, 24, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
          ctx.fill();
          ctx.lineWidth = 2.5;
          ctx.strokeStyle = '#38bdf8';
          ctx.stroke();

          ctx.fillStyle = '#f8fafc';
          ctx.font = 'bold 16px "JetBrains Mono", monospace';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(String(orb.value), x, orb.y);

          if (orb.y >= H - 68 && orb.y <= H - 24 && orb.lane === lane) {
            if (orb.valid) {
              localScore += 25;
              speed = Math.min(340, 155 + localScore * 0.25);
              if (localScore % 100 === 0) {
                ruleIdx = (ruleIdx + 1) % rules.length;
              }
              playTone(580, 0.09, 'triangle', mutedRef.current);
            } else {
              lives -= 1;
              playTone(180, 0.14, 'sawtooth', mutedRef.current);
            }
            updateScore(localScore);
            setStatusLabel(`${rules[ruleIdx].label} · Lives: ${lives}`);
            // Clear the rest of this wave row
            const targetY = orb.y;
            for (let j = orbs.length - 1; j >= 0; j--) {
              if (Math.abs(orbs[j].y - targetY) < 12) {
                orbs.splice(j, 1);
              }
            }
            if (lives <= 0) {
              endGame(localScore, 'Out of lives');
              return;
            }
            break;
          } else if (orb.y > H + 30) {
            orbs.splice(i, 1);
          }
        }

        // Player Glider
        const px = laneCenters[lane];
        const py = H - 44;
        ctx.fillStyle = game.accentColor;
        ctx.beginPath();
        ctx.moveTo(px, py - 20);
        ctx.lineTo(px + 22, py + 16);
        ctx.lineTo(px, py + 8);
        ctx.lineTo(px - 22, py + 16);
        ctx.closePath();
        ctx.fill();

        rafId = requestAnimationFrame(tick);
      };

      rafId = requestAnimationFrame(tick);

      return () => {
        disposed = true;
        cancelAnimationFrame(rafId);
        window.removeEventListener('keydown', handleKey);
        canvas.removeEventListener('click', handleClick);
      };
    }

    // 2. GN-MATH: GEOMETRY BREAKER
    if (game.engineType === 'canvas-breaker') {
      let paddleX = W / 2 - 55;
      const paddleW = 110;
      const paddleH = 12;
      let ballX = W / 2;
      let ballY = H - 60;
      let vx = 210;
      let vy = -230;
      let localScore = 0;
      let lives = 3;

      const cols = 8;
      const rows = 4;
      const bricks: Array<{ x: number; y: number; w: number; h: number; alive: boolean; color: string }> = [];
      const colors = ['#06b6d4', '#10b981', '#38bdf8', '#f59e0b'];

      const resetBricks = () => {
        bricks.length = 0;
        const pad = 10;
        const bw = (W - pad * (cols + 1)) / cols;
        for (let r = 0; r < rows; r++) {
          for (let c = 0; c < cols; c++) {
            bricks.push({
              x: pad + c * (bw + pad),
              y: 36 + r * 30,
              w: bw,
              h: 20,
              alive: true,
              color: colors[r % colors.length],
            });
          }
        }
      };
      resetBricks();
      setStatusLabel(`Lives: ${lives} · Break all prisms`);

      const keys = { left: false, right: false };
      const onKeyDown = (e: KeyboardEvent) => {
        if (e.key === 'ArrowLeft' || e.key === 'a') keys.left = true;
        if (e.key === 'ArrowRight' || e.key === 'd') keys.right = true;
      };
      const onKeyUp = (e: KeyboardEvent) => {
        if (e.key === 'ArrowLeft' || e.key === 'a') keys.left = false;
        if (e.key === 'ArrowRight' || e.key === 'd') keys.right = false;
      };
      const onMouseMove = (e: MouseEvent) => {
        const rect = canvas.getBoundingClientRect();
        const mx = ((e.clientX - rect.left) / rect.width) * W;
        paddleX = Math.max(0, Math.min(W - paddleW, mx - paddleW / 2));
      };

      window.addEventListener('keydown', onKeyDown);
      window.addEventListener('keyup', onKeyUp);
      canvas.addEventListener('mousemove', onMouseMove);

      let lastTime = performance.now();
      const tick = (now: number) => {
        if (disposed) return;
        const dt = Math.min((now - lastTime) / 1000, 0.05);
        lastTime = now;

        if (keys.left) paddleX = Math.max(0, paddleX - 380 * dt);
        if (keys.right) paddleX = Math.min(W - paddleW, paddleX + 380 * dt);

        ballX += vx * dt;
        ballY += vy * dt;

        if (ballX <= 8 || ballX >= W - 8) {
          vx = -vx;
          ballX = Math.max(8, Math.min(W - 8, ballX));
          playTone(360, 0.05, 'sine', mutedRef.current);
        }
        if (ballY <= 8) {
          vy = -vy;
          ballY = 8;
        }

        // Paddle collision
        if (
          vy > 0 &&
          ballY >= H - 34 &&
          ballY <= H - 16 &&
          ballX >= paddleX - 6 &&
          ballX <= paddleX + paddleW + 6
        ) {
          const hitRatio = (ballX - (paddleX + paddleW / 2)) / (paddleW / 2);
          vx = hitRatio * 290;
          vy = -Math.abs(vy);
          playTone(460, 0.06, 'triangle', mutedRef.current);
        }

        // Brick collisions
        let aliveCount = 0;
        for (const b of bricks) {
          if (!b.alive) continue;
          aliveCount += 1;
          if (ballX > b.x && ballX < b.x + b.w && ballY > b.y && ballY < b.y + b.h) {
            b.alive = false;
            vy = -vy;
            localScore += 20;
            updateScore(localScore);
            playTone(620, 0.07, 'triangle', mutedRef.current);
          }
        }

        if (aliveCount === 0) {
          resetBricks();
          vy *= 1.08;
        }

        if (ballY > H + 12) {
          lives -= 1;
          setStatusLabel(`Lives: ${lives} · Keep rebounding`);
          if (lives <= 0) {
            endGame(localScore, 'Ball lost');
            return;
          }
          ballX = W / 2;
          ballY = H - 60;
          vx = 200;
          vy = -220;
        }

        ctx.fillStyle = '#070b14';
        ctx.fillRect(0, 0, W, H);

        for (const b of bricks) {
          if (!b.alive) continue;
          ctx.fillStyle = b.color;
          ctx.fillRect(b.x, b.y, b.w, b.h);
        }

        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(paddleX, H - 26, paddleW, paddleH);

        ctx.beginPath();
        ctx.arc(ballX, ballY, 8, 0, Math.PI * 2);
        ctx.fillStyle = '#38bdf8';
        ctx.fill();

        rafId = requestAnimationFrame(tick);
      };
      rafId = requestAnimationFrame(tick);

      return () => {
        disposed = true;
        cancelAnimationFrame(rafId);
        window.removeEventListener('keydown', onKeyDown);
        window.removeEventListener('keyup', onKeyUp);
        canvas.removeEventListener('mousemove', onMouseMove);
      };
    }

    // 3. LUMIN SDK: NEON SNAKE GRID
    if (game.engineType === 'canvas-snake') {
      const cellSize = 20;
      const cols = Math.floor(W / cellSize);
      const rows = Math.floor(H / cellSize);
      const snake = [
        { x: 10, y: 9 },
        { x: 9, y: 9 },
        { x: 8, y: 9 },
      ];
      let dir = { x: 1, y: 0 };
      let nextDir = { x: 1, y: 0 };
      let food = { x: 18, y: 9 };
      let localScore = 0;

      const placeFood = () => {
        food = {
          x: Math.floor(Math.random() * cols),
          y: Math.floor(Math.random() * rows),
        };
      };
      setStatusLabel('Collect cyan energy nodes');

      const onKeyDown = (e: KeyboardEvent) => {
        if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) {
          e.preventDefault();
        }
        if ((e.key === 'ArrowUp' || e.key === 'w') && dir.y !== 1) nextDir = { x: 0, y: -1 };
        if ((e.key === 'ArrowDown' || e.key === 's') && dir.y !== -1) nextDir = { x: 0, y: 1 };
        if ((e.key === 'ArrowLeft' || e.key === 'a') && dir.x !== 1) nextDir = { x: -1, y: 0 };
        if ((e.key === 'ArrowRight' || e.key === 'd') && dir.x !== -1) nextDir = { x: 1, y: 0 };
      };
      window.addEventListener('keydown', onKeyDown);

      let accum = 0;
      let lastTime = performance.now();

      const tick = (now: number) => {
        if (disposed) return;
        const dt = Math.min((now - lastTime) / 1000, 0.05);
        lastTime = now;
        accum += dt;

        const stepInterval = Math.max(0.065, 0.12 - localScore * 0.0002);
        if (accum >= stepInterval) {
          accum = 0;
          dir = nextDir;
          const head = { x: snake[0].x + dir.x, y: snake[0].y + dir.y };

          if (
            head.x < 0 ||
            head.x >= cols ||
            head.y < 0 ||
            head.y >= rows ||
            snake.some((s) => s.x === head.x && s.y === head.y)
          ) {
            endGame(localScore, 'Grid collision');
            return;
          }

          snake.unshift(head);
          if (head.x === food.x && head.y === food.y) {
            localScore += 15;
            updateScore(localScore);
            placeFood();
            playTone(660, 0.07, 'triangle', mutedRef.current);
          } else {
            snake.pop();
          }
        }

        ctx.fillStyle = '#070b14';
        ctx.fillRect(0, 0, W, H);

        // Subtle grid
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.07)';
        ctx.lineWidth = 1;
        for (let x = 0; x <= W; x += cellSize) {
          ctx.beginPath();
          ctx.moveTo(x, 0);
          ctx.lineTo(x, H);
          ctx.stroke();
        }
        for (let y = 0; y <= H; y += cellSize) {
          ctx.beginPath();
          ctx.moveTo(0, y);
          ctx.lineTo(W, y);
          ctx.stroke();
        }

        // Food
        ctx.fillStyle = '#f59e0b';
        ctx.fillRect(food.x * cellSize + 3, food.y * cellSize + 3, cellSize - 6, cellSize - 6);

        // Snake
        snake.forEach((seg, idx) => {
          ctx.fillStyle = idx === 0 ? '#38bdf8' : '#0284c7';
          ctx.fillRect(seg.x * cellSize + 2, seg.y * cellSize + 2, cellSize - 4, cellSize - 4);
        });

        rafId = requestAnimationFrame(tick);
      };
      rafId = requestAnimationFrame(tick);

      return () => {
        disposed = true;
        cancelAnimationFrame(rafId);
        window.removeEventListener('keydown', onKeyDown);
      };
    }

    // 4. LUMIN SDK: CYBER DEFENSE
    if (game.engineType === 'canvas-defender') {
      const cx = W / 2;
      const cy = H / 2;
      let coreHp = 100;
      let localScore = 0;
      let aimAngle = 0;

      interface Bullet {
        x: number;
        y: number;
        vx: number;
        vy: number;
      }
      interface Drone {
        x: number;
        y: number;
        vx: number;
        vy: number;
        r: number;
      }
      const bullets: Bullet[] = [];
      const drones: Drone[] = [];
      let spawnTimer = 0;

      setStatusLabel(`Core Integrity: ${coreHp}%`);

      const shoot = (targetX: number, targetY: number) => {
        const angle = Math.atan2(targetY - cy, targetX - cx);
        aimAngle = angle;
        bullets.push({
          x: cx + Math.cos(angle) * 24,
          y: cy + Math.sin(angle) * 24,
          vx: Math.cos(angle) * 440,
          vy: Math.sin(angle) * 440,
        });
        playTone(540, 0.05, 'triangle', mutedRef.current);
      };

      const onMouseMove = (e: MouseEvent) => {
        const rect = canvas.getBoundingClientRect();
        const mx = ((e.clientX - rect.left) / rect.width) * W;
        const my = ((e.clientY - rect.top) / rect.height) * H;
        aimAngle = Math.atan2(my - cy, mx - cx);
      };

      const onClick = (e: MouseEvent) => {
        const rect = canvas.getBoundingClientRect();
        const mx = ((e.clientX - rect.left) / rect.width) * W;
        const my = ((e.clientY - rect.top) / rect.height) * H;
        shoot(mx, my);
      };

      canvas.addEventListener('mousemove', onMouseMove);
      canvas.addEventListener('click', onClick);

      let lastTime = performance.now();
      const tick = (now: number) => {
        if (disposed) return;
        const dt = Math.min((now - lastTime) / 1000, 0.05);
        lastTime = now;

        spawnTimer += dt;
        const rate = Math.max(0.45, 1.25 - localScore * 0.0015);
        if (spawnTimer >= rate) {
          spawnTimer = 0;
          const angle = Math.random() * Math.PI * 2;
          const dist = Math.max(W, H) * 0.6;
          const dx = cx + Math.cos(angle) * dist;
          const dy = cy + Math.sin(angle) * dist;
          const speed = 75 + Math.min(110, localScore * 0.25);
          drones.push({
            x: dx,
            y: dy,
            vx: -Math.cos(angle) * speed,
            vy: -Math.sin(angle) * speed,
            r: 12,
          });
        }

        for (let i = bullets.length - 1; i >= 0; i--) {
          const b = bullets[i];
          b.x += b.vx * dt;
          b.y += b.vy * dt;
          if (b.x < -20 || b.x > W + 20 || b.y < -20 || b.y > H + 20) {
            bullets.splice(i, 1);
          }
        }

        for (let i = drones.length - 1; i >= 0; i--) {
          const d = drones[i];
          d.x += d.vx * dt;
          d.y += d.vy * dt;

          // Check bullet hits
          let destroyed = false;
          for (let j = bullets.length - 1; j >= 0; j--) {
            const b = bullets[j];
            if (Math.hypot(d.x - b.x, d.y - b.y) < d.r + 5) {
              bullets.splice(j, 1);
              drones.splice(i, 1);
              localScore += 20;
              updateScore(localScore);
              playTone(680, 0.06, 'sine', mutedRef.current);
              destroyed = true;
              break;
            }
          }
          if (destroyed) continue;

          // Core collision
          if (Math.hypot(d.x - cx, d.y - cy) < 28) {
            drones.splice(i, 1);
            coreHp = Math.max(0, coreHp - 20);
            setStatusLabel(`Core Integrity: ${coreHp}%`);
            playTone(170, 0.14, 'sawtooth', mutedRef.current);
            if (coreHp <= 0) {
              endGame(localScore, 'Core breached');
              return;
            }
          }
        }

        ctx.fillStyle = '#070b14';
        ctx.fillRect(0, 0, W, H);

        // Orbit rings
        ctx.strokeStyle = 'rgba(251, 146, 60, 0.14)';
        ctx.lineWidth = 1;
        [75, 140].forEach((r) => {
          ctx.beginPath();
          ctx.arc(cx, cy, r, 0, Math.PI * 2);
          ctx.stroke();
        });

        // Core Turret
        ctx.beginPath();
        ctx.arc(cx, cy, 20, 0, Math.PI * 2);
        ctx.fillStyle = '#fb923c';
        ctx.fill();

        ctx.strokeStyle = '#f8fafc';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + Math.cos(aimAngle) * 30, cy + Math.sin(aimAngle) * 30);
        ctx.stroke();

        // Bullets
        ctx.fillStyle = '#38bdf8';
        for (const b of bullets) {
          ctx.beginPath();
          ctx.arc(b.x, b.y, 4, 0, Math.PI * 2);
          ctx.fill();
        }

        // Drones
        for (const d of drones) {
          ctx.beginPath();
          ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
          ctx.fillStyle = '#f43f5e';
          ctx.fill();
        }

        rafId = requestAnimationFrame(tick);
      };
      rafId = requestAnimationFrame(tick);

      return () => {
        disposed = true;
        cancelAnimationFrame(rafId);
        canvas.removeEventListener('mousemove', onMouseMove);
        canvas.removeEventListener('click', onClick);
      };
    }

    return undefined;
  }, [phase, game.engineType, game.accentColor, game.id]);

  return (
    <div className="flex flex-col items-center justify-center w-full h-full p-4">
      {/* Unobtrusive Top HUD */}
      <div className="w-full max-w-[680px] flex items-center justify-between gap-4 mb-3 text-xs">
        <div className="flex items-center gap-3 tabular-nums">
          <span>
            Score: <strong className="font-mono">{score}</strong>
          </span>
          <span aria-hidden="true">·</span>
          <span style={{ color: theme.textSecondary }}>
            Best: <strong className="font-mono">{highScore}</strong>
          </span>
          <span aria-hidden="true">·</span>
          <span style={{ color: theme.accentHex }}>{statusLabel}</span>
        </div>

        <button
          type="button"
          onClick={() => setMuted((m) => !m)}
          className="p-1.5 rounded-lg border hover:opacity-80"
          style={{ borderColor: theme.borderColor, color: theme.textSecondary }}
          title={muted ? 'Unmute game audio' : 'Mute game audio'}
        >
          {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
        </button>
      </div>

      {/* Canvas Arena */}
      <div
        className="relative w-full max-w-[680px] aspect-[16/10] rounded-2xl border overflow-hidden shadow-2xl"
        style={{ borderColor: theme.borderColor, backgroundColor: '#070b14' }}
      >
        <canvas ref={canvasRef} width={680} height={420} className="w-full h-full block" />

        {phase === 'TITLE_MENU' && (
          <div className="absolute inset-0 bg-slate-950/85 backdrop-blur-sm flex flex-col items-center justify-center p-6 text-center text-slate-100">
            <div className="text-xs font-medium text-cyan-400 mb-1">
              {game.platform === 'gn-math' ? 'GN-Math' : 'Lumin SDK'} · {game.genre}
            </div>
            <h3 className="font-display text-2xl font-bold mb-2">{game.title}</h3>
            <p className="text-sm text-slate-300 max-w-md mb-2">{game.description}</p>
            <p className="text-xs font-mono text-slate-400 mb-5">Controls: {game.controls}</p>
            <button
              type="button"
              onClick={() => {
                setScore(0);
                setPhase('PLAYING');
              }}
              className="px-6 py-2.5 rounded-xl font-semibold text-sm flex items-center gap-2 transition-transform hover:scale-105"
              style={{ backgroundColor: theme.accentHex, color: theme.accentContrastText }}
            >
              <Play className="w-4 h-4 fill-current" />
              <span>Start Game</span>
            </button>
          </div>
        )}

        {phase === 'GAME_OVER' && (
          <div className="absolute inset-0 bg-slate-950/88 backdrop-blur-sm flex flex-col items-center justify-center p-6 text-center text-slate-100">
            <div className="text-xs font-medium text-amber-400 mb-1">Run Complete</div>
            <h3 className="font-display text-2xl font-bold mb-2">{statusLabel}</h3>
            <div className="text-sm text-slate-300 tabular-nums mb-5">
              Final Score: <strong className="font-mono text-white">{score}</strong> · High Score:{' '}
              <strong className="font-mono text-cyan-400">{highScore}</strong>
            </div>
            <button
              type="button"
              onClick={() => {
                setScore(0);
                setPhase('PLAYING');
              }}
              className="px-6 py-2.5 rounded-xl font-semibold text-sm flex items-center gap-2 transition-transform hover:scale-105"
              style={{ backgroundColor: theme.accentHex, color: theme.accentContrastText }}
            >
              <RotateCcw className="w-4 h-4" />
              <span>Play Again</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
