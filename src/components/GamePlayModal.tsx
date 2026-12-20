import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Crown,
  Flame,
  RotateCcw,
  Send,
  Shield,
  Sparkles,
  Swords,
  Trophy,
  UserPlus,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { ArcadeGameItem } from '../lib/gamesCatalog';
import { MemberPresence } from '../types/voice';

export interface MatchOutcome {
  won: boolean;
  draw?: boolean;
  score: number;
  xpEarned: number;
  ratingDelta: number;
  summary: string;
}

interface GamePlayModalProps {
  game: ArcadeGameItem;
  rating: number;
  soundEnabled: boolean;
  friends?: MemberPresence[];
  onInviteFriend?: (peerUid: string, game: ArcadeGameItem) => void;
  onToggleSound: () => void;
  onMatchFinished: (outcome: MatchOutcome) => void;
  onClose: () => void;
}

function playArcadeFx(
  enabled: boolean,
  kind: 'click' | 'win' | 'lose' | 'shoot' | 'hit'
): void {
  if (!enabled || typeof window === 'undefined') return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    const now = ctx.currentTime;

    if (kind === 'win') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(523.25, now);
      osc.frequency.exponentialRampToValueAtTime(880, now + 0.16);
      gain.gain.setValueAtTime(0.11, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
      osc.start(now);
      osc.stop(now + 0.26);
    } else if (kind === 'lose') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(220, now);
      osc.frequency.exponentialRampToValueAtTime(110, now + 0.18);
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
      osc.start(now);
      osc.stop(now + 0.21);
    } else if (kind === 'shoot') {
      osc.type = 'square';
      osc.frequency.setValueAtTime(760, now);
      osc.frequency.exponentialRampToValueAtTime(260, now + 0.06);
      gain.gain.setValueAtTime(0.04, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
      osc.start(now);
      osc.stop(now + 0.08);
    } else if (kind === 'hit') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(320, now);
      osc.frequency.exponentialRampToValueAtTime(130, now + 0.08);
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
      osc.start(now);
      osc.stop(now + 0.1);
    } else {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(520, now);
      gain.gain.setValueAtTime(0.05, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
      osc.start(now);
      osc.stop(now + 0.06);
    }
  } catch {
    // ignore WebAudio failures
  }
}

/* ============================================================================
 * 1. ASTRO BLASTER (Space Shooter Canvas)
 * ============================================================================ */
const AstroBlasterStage: React.FC<{
  soundEnabled: boolean;
  onFinish: (o: MatchOutcome) => void;
}> = ({ soundEnabled, onFinish }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [hud, setHud] = useState({ score: 0, wave: 1, lives: 3, over: false });
  const [runKey, setRunKey] = useState(0);
  const finishRef = useRef(onFinish);
  finishRef.current = onFinish;
  const soundRef = useRef(soundEnabled);
  soundRef.current = soundEnabled;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = 540;
    const H = 360;
    let px = W / 2;
    const py = H - 40;
    let score = 0;
    let wave = 1;
    let lives = 3;
    let gameOver = false;
    let frame = 0;
    let raf = 0;

    const keys: Record<string, boolean> = {};
    let pointerX: number | null = null;

    const bullets: { x: number; y: number; vy: number }[] = [];
    const enemyBullets: { x: number; y: number; vy: number }[] = [];
    const enemies: { x: number; y: number; vx: number; hp: number; color: string }[] = [];
    const sparks: { x: number; y: number; vx: number; vy: number; life: number; color: string }[] = [];

    const spawnWave = (wNum: number) => {
      enemies.length = 0;
      const rows = Math.min(4, 2 + Math.floor((wNum - 1) / 2));
      const cols = 6;
      const colors = ['#48E58B', '#F43F5E', '#FDE047', '#C084FC'];
      for (let r = 0; r < rows; r += 1) {
        for (let c = 0; c < cols; c += 1) {
          enemies.push({
            x: 82 + c * 74,
            y: 44 + r * 42,
            vx: (1.05 + wNum * 0.2) * (r % 2 === 0 ? 1 : -1),
            hp: wNum >= 3 && r === 0 ? 2 : 1,
            color: colors[(r + wNum) % colors.length],
          });
        }
      }
    };
    spawnWave(1);

    const onKeyDown = (e: KeyboardEvent) => {
      keys[e.key.toLowerCase()] = true;
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keys[e.key.toLowerCase()] = false;
    };
    const updatePointer = (clientX: number) => {
      const rect = canvas.getBoundingClientRect();
      pointerX = ((clientX - rect.left) / rect.width) * W;
    };
    const onPointerMove = (e: PointerEvent) => {
      if (e.buttons > 0 || e.pointerType === 'mouse') {
        updatePointer(e.clientX);
      }
    };
    const onPointerDown = (e: PointerEvent) => updatePointer(e.clientX);

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerdown', onPointerDown);

    const tick = () => {
      frame += 1;
      if (!gameOver) {
        if (keys['arrowleft'] || keys['a']) {
          px -= 5.5;
          pointerX = null;
        }
        if (keys['arrowright'] || keys['d']) {
          px += 5.5;
          pointerX = null;
        }
        if (pointerX !== null) {
          px += (pointerX - px) * 0.25;
        }
        px = Math.max(26, Math.min(W - 26, px));

        if (frame % 13 === 0) {
          bullets.push({ x: px - 10, y: py - 16, vy: -8 });
          bullets.push({ x: px + 10, y: py - 16, vy: -8 });
          if (frame % 26 === 0) playArcadeFx(soundRef.current, 'shoot');
        }

        for (let i = bullets.length - 1; i >= 0; i -= 1) {
          bullets[i].y += bullets[i].vy;
          if (bullets[i].y < -10) bullets.splice(i, 1);
        }

        for (let i = enemyBullets.length - 1; i >= 0; i -= 1) {
          enemyBullets[i].y += enemyBullets[i].vy;
          if (enemyBullets[i].y > H + 10) {
            enemyBullets.splice(i, 1);
            continue;
          }
          if (Math.hypot(enemyBullets[i].x - px, enemyBullets[i].y - py) < 18) {
            enemyBullets.splice(i, 1);
            lives -= 1;
            playArcadeFx(soundRef.current, 'hit');
            setHud({ score, wave, lives, over: lives <= 0 });
            if (lives <= 0) {
              gameOver = true;
              const won = wave >= 2 || score >= 350;
              finishRef.current({
                won,
                score,
                xpEarned: 25 + Math.min(90, Math.floor(score / 25)),
                ratingDelta: won ? 18 : -8,
                summary: `Reached Wave ${wave} with ${score} pts`,
              });
            }
          }
        }

        let hitWall = false;
        for (const en of enemies) {
          en.x += en.vx;
          if (en.x < 28 || en.x > W - 28) hitWall = true;
          if (Math.random() < 0.0035 + wave * 0.0012) {
            enemyBullets.push({ x: en.x, y: en.y + 12, vy: 3.4 + wave * 0.25 });
          }
        }
        if (hitWall) {
          for (const en of enemies) {
            en.vx *= -1;
            en.y += 12;
          }
        }

        // Bullet vs enemy
        for (let b = bullets.length - 1; b >= 0; b -= 1) {
          const bul = bullets[b];
          let removed = false;
          for (let e = enemies.length - 1; e >= 0; e -= 1) {
            const en = enemies[e];
            if (Math.hypot(bul.x - en.x, bul.y - en.y) < 20) {
              bullets.splice(b, 1);
              removed = true;
              en.hp -= 1;
              if (en.hp <= 0) {
                score += 40;
                playArcadeFx(soundRef.current, 'hit');
                for (let k = 0; k < 6; k += 1) {
                  sparks.push({
                    x: en.x,
                    y: en.y,
                    vx: (Math.random() - 0.5) * 5,
                    vy: (Math.random() - 0.5) * 5,
                    life: 16,
                    color: en.color,
                  });
                }
                enemies.splice(e, 1);
              }
              setHud({ score, wave, lives, over: false });
              break;
            }
          }
          if (removed) continue;
        }

        // Enemy reaches player line
        if (enemies.some((en) => en.y > py - 24)) {
          gameOver = true;
          lives = 0;
          setHud({ score, wave, lives: 0, over: true });
          const won = wave >= 2 || score >= 400;
          finishRef.current({
            won,
            score,
            xpEarned: 25 + Math.min(90, Math.floor(score / 25)),
            ratingDelta: won ? 16 : -10,
            summary: `Aliens breached on Wave ${wave} (${score} pts)`,
          });
        }

        if (!gameOver && enemies.length === 0) {
          wave += 1;
          score += 120;
          playArcadeFx(soundRef.current, 'win');
          setHud({ score, wave, lives, over: false });
          spawnWave(wave);
        }
      }

      for (let i = sparks.length - 1; i >= 0; i -= 1) {
        sparks[i].x += sparks[i].vx;
        sparks[i].y += sparks[i].vy;
        sparks[i].life -= 1;
        if (sparks[i].life <= 0) sparks.splice(i, 1);
      }

      // Draw
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      for (let s = 0; s < 30; s += 1) {
        const sx = (s * 73) % W;
        const sy = ((s * 53 + frame * 1.6) % H);
        ctx.fillRect(sx, sy, 2, 2);
      }

      // Player ship
      ctx.fillStyle = '#38BDF8';
      ctx.strokeStyle = '#11131C';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(px, py - 20);
      ctx.lineTo(px + 20, py + 14);
      ctx.lineTo(px + 6, py + 8);
      ctx.lineTo(px, py + 18);
      ctx.lineTo(px - 6, py + 8);
      ctx.lineTo(px - 20, py + 14);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Lasers
      ctx.fillStyle = '#FDE047';
      for (const b of bullets) {
        ctx.fillRect(b.x - 2, b.y - 8, 4, 14);
      }
      ctx.fillStyle = '#FB7185';
      for (const eb of enemyBullets) {
        ctx.beginPath();
        ctx.arc(eb.x, eb.y, 4.5, 0, Math.PI * 2);
        ctx.fill();
      }

      // UFOs
      for (const en of enemies) {
        ctx.fillStyle = en.color;
        ctx.strokeStyle = '#11131C';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(en.x, en.y + 3, 19, 8, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#E0F2FE';
        ctx.beginPath();
        ctx.arc(en.x, en.y - 2, 9, Math.PI, 0);
        ctx.fill();
        ctx.stroke();
      }

      for (const sp of sparks) {
        ctx.fillStyle = sp.color;
        ctx.fillRect(sp.x - 3, sp.y - 3, 6, 6);
      }

      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerdown', onPointerDown);
    };
  }, [runKey]);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-extrabold">
        <div className="flex items-center gap-3">
          <span className="rounded-lg border-2 border-[#11131C] bg-[#FDE047] px-2.5 py-1 text-[#11131C] tabular-nums">
            Wave {hud.wave}
          </span>
          <span className="font-mono text-sm font-black tabular-nums">
            Score: {hud.score}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <span className="font-mono text-xs font-black text-[#F43F5E] tabular-nums">
            Shields: {'❤'.repeat(Math.max(0, hud.lives))}
          </span>
          <button
            type="button"
            onClick={() => {
              setHud({ score: 0, wave: 1, lives: 3, over: false });
              setRunKey((k) => k + 1);
            }}
            className="ink-btn inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1 text-xs font-black text-[#11131C]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Restart
          </button>
        </div>
      </div>

      <canvas
        ref={canvasRef}
        width={540}
        height={360}
        className="w-full touch-none rounded-2xl border-2 border-[#11131C] bg-[#0F172A] shadow-[3px_3px_0px_#11131C]"
      />
      <p className="text-center text-xs font-semibold text-[#5E6684] dark:text-[#9CA6C9]">
        Move with Mouse, Touch, or A/D / Arrow keys — twin lasers fire automatically!
      </p>
    </div>
  );
};

/* ============================================================================
 * 2. TANK CLASH (Arena Shooter vs Rival Tank)
 * ============================================================================ */
const TankClashStage: React.FC<{
  soundEnabled: boolean;
  onFinish: (o: MatchOutcome) => void;
}> = ({ soundEnabled, onFinish }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [hud, setHud] = useState({ pScore: 0, aiScore: 0, over: false });
  const [runKey, setRunKey] = useState(0);
  const finishRef = useRef(onFinish);
  finishRef.current = onFinish;
  const soundRef = useRef(soundEnabled);
  soundRef.current = soundEnabled;
  const keysRef = useRef<Record<string, boolean>>({});

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = 540;
    const H = 340;
    let pScore = 0;
    let aiScore = 0;
    let over = false;
    let frame = 0;
    let raf = 0;

    const player = { x: 70, y: H / 2, angle: 0, cooldown: 0 };
    const ai = { x: W - 70, y: H / 2, vy: 2.2, cooldown: 30 };
    const blocks = [
      { x: W / 2 - 18, y: 55, w: 36, h: 72 },
      { x: W / 2 - 18, y: H - 127, w: 36, h: 72 },
    ];
    const shells: { x: number; y: number; vx: number; vy: number; owner: 'p' | 'ai' }[] = [];

    const onKeyDown = (e: KeyboardEvent) => {
      keysRef.current[e.key.toLowerCase()] = true;
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keysRef.current[e.key.toLowerCase()] = false;
    };

    const fireAt = (clientX: number, clientY: number) => {
      if (over || player.cooldown > 0) return;
      const rect = canvas.getBoundingClientRect();
      const tx = ((clientX - rect.left) / rect.width) * W;
      const ty = ((clientY - rect.top) / rect.height) * H;
      const ang = Math.atan2(ty - player.y, tx - player.x);
      player.angle = ang;
      shells.push({
        x: player.x + Math.cos(ang) * 22,
        y: player.y + Math.sin(ang) * 22,
        vx: Math.cos(ang) * 6.5,
        vy: Math.sin(ang) * 6.5,
        owner: 'p',
      });
      player.cooldown = 18;
      playArcadeFx(soundRef.current, 'shoot');
    };

    const onPointerDown = (e: PointerEvent) => fireAt(e.clientX, e.clientY);

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    canvas.addEventListener('pointerdown', onPointerDown);

    const hitsBlock = (x: number, y: number, r: number) =>
      blocks.some(
        (b) => x + r > b.x && x - r < b.x + b.w && y + r > b.y && y - r < b.y + b.h
      );

    const tick = () => {
      frame += 1;
      if (!over) {
        const k = keysRef.current;
        let nx = player.x;
        let ny = player.y;
        if (k['w'] || k['arrowup']) ny -= 3;
        if (k['s'] || k['arrowdown']) ny += 3;
        if (k['a'] || k['arrowleft']) nx -= 3;
        if (k['d'] || k['arrowright']) nx += 3;
        nx = Math.max(24, Math.min(W - 24, nx));
        ny = Math.max(24, Math.min(H - 24, ny));
        if (!hitsBlock(nx, ny, 16)) {
          player.x = nx;
          player.y = ny;
        }
        if (player.cooldown > 0) player.cooldown -= 1;

        // AI patrol & fire
        ai.y += ai.vy;
        if (ai.y < 34 || ai.y > H - 34) ai.vy *= -1;
        ai.x = W - 65 + Math.sin(frame * 0.03) * 35;
        if (ai.cooldown > 0) ai.cooldown -= 1;
        else {
          const ang = Math.atan2(player.y - ai.y, player.x - ai.x) + (Math.random() - 0.5) * 0.25;
          shells.push({
            x: ai.x + Math.cos(ang) * 22,
            y: ai.y + Math.sin(ang) * 22,
            vx: Math.cos(ang) * 5.2,
            vy: Math.sin(ang) * 5.2,
            owner: 'ai',
          });
          ai.cooldown = 48;
        }

        for (let i = shells.length - 1; i >= 0; i -= 1) {
          const s = shells[i];
          s.x += s.vx;
          s.y += s.vy;
          if (s.x < 0 || s.x > W || s.y < 0 || s.y > H || hitsBlock(s.x, s.y, 4)) {
            shells.splice(i, 1);
            continue;
          }
          if (s.owner === 'p' && Math.hypot(s.x - ai.x, s.y - ai.y) < 19) {
            shells.splice(i, 1);
            pScore += 1;
            playArcadeFx(soundRef.current, 'hit');
            if (pScore >= 5) {
              over = true;
              playArcadeFx(soundRef.current, 'win');
              finishRef.current({
                won: true,
                score: pScore * 150 - aiScore * 30,
                xpEarned: 55,
                ratingDelta: 22,
                summary: `Won Tank Clash ${pScore}–${aiScore}!`,
              });
            }
            setHud({ pScore, aiScore, over });
          } else if (s.owner === 'ai' && Math.hypot(s.x - player.x, s.y - player.y) < 19) {
            shells.splice(i, 1);
            aiScore += 1;
            playArcadeFx(soundRef.current, 'hit');
            if (aiScore >= 5) {
              over = true;
              playArcadeFx(soundRef.current, 'lose');
              finishRef.current({
                won: false,
                score: pScore * 100,
                xpEarned: 20,
                ratingDelta: -12,
                summary: `Rival Tank won ${aiScore}–${pScore}`,
              });
            }
            setHud({ pScore, aiScore, over });
          }
        }
      }

      // Draw Arena
      ctx.fillStyle = '#334155';
      ctx.fillRect(0, 0, W, H);
      ctx.strokeStyle = 'rgba(255,255,255,0.08)';
      ctx.lineWidth = 2;
      for (let gx = 0; gx < W; gx += 45) {
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, H);
        ctx.stroke();
      }

      for (const b of blocks) {
        ctx.fillStyle = '#F59E0B';
        ctx.strokeStyle = '#11131C';
        ctx.lineWidth = 3;
        ctx.fillRect(b.x, b.y, b.w, b.h);
        ctx.strokeRect(b.x, b.y, b.w, b.h);
      }

      // Draw Tank helper
      const drawTank = (x: number, y: number, ang: number, body: string) => {
        ctx.save();
        ctx.translate(x, y);
        ctx.fillStyle = body;
        ctx.strokeStyle = '#11131C';
        ctx.lineWidth = 3;
        ctx.fillRect(-16, -14, 32, 28);
        ctx.strokeRect(-16, -14, 32, 28);
        ctx.rotate(ang);
        ctx.fillStyle = '#E2E8F0';
        ctx.fillRect(0, -4, 24, 8);
        ctx.strokeRect(0, -4, 24, 8);
        ctx.beginPath();
        ctx.arc(0, 0, 9, 0, Math.PI * 2);
        ctx.fillStyle = body;
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      };

      drawTank(player.x, player.y, player.angle, '#48E58B');
      drawTank(
        ai.x,
        ai.y,
        Math.atan2(player.y - ai.y, player.x - ai.x),
        '#F43F5E'
      );

      for (const s of shells) {
        ctx.fillStyle = s.owner === 'p' ? '#FDE047' : '#FB7185';
        ctx.strokeStyle = '#11131C';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(s.x, s.y, 5.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      canvas.removeEventListener('pointerdown', onPointerDown);
    };
  }, [runKey]);

  const setKey = (k: string, val: boolean) => {
    keysRef.current[k] = val;
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between text-xs font-extrabold">
        <div className="flex items-center gap-3 font-mono text-sm font-black tabular-nums">
          <span className="text-[#10B981]">YOU: {hud.pScore}/5</span>
          <span>vs</span>
          <span className="text-[#F43F5E]">BOT: {hud.aiScore}/5</span>
        </div>
        <button
          type="button"
          onClick={() => {
            setHud({ pScore: 0, aiScore: 0, over: false });
            setRunKey((k) => k + 1);
          }}
          className="ink-btn inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1 text-xs font-black text-[#11131C]"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Reset
        </button>
      </div>

      <canvas
        ref={canvasRef}
        width={540}
        height={340}
        className="w-full cursor-crosshair touch-none rounded-2xl border-2 border-[#11131C] shadow-[3px_3px_0px_#11131C]"
      />

      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-semibold text-[#5E6684] dark:text-[#9CA6C9]">
          Move with WASD/Arrows & click/tap anywhere in the arena to fire!
        </p>
        <div className="flex items-center gap-1 sm:hidden">
          {(['w', 'a', 's', 'd'] as const).map((k) => (
            <button
              key={k}
              type="button"
              onPointerDown={() => setKey(k, true)}
              onPointerUp={() => setKey(k, false)}
              onPointerLeave={() => setKey(k, false)}
              className="ink-btn h-8 w-8 rounded-lg bg-white font-mono text-xs font-black uppercase text-[#11131C]"
            >
              {k}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
 * 3. TARGET BLITZ (30s Aim Shooter)
 * ============================================================================ */
const TargetBlitzStage: React.FC<{
  soundEnabled: boolean;
  onFinish: (o: MatchOutcome) => void;
}> = ({ soundEnabled, onFinish }) => {
  const [running, setRunning] = useState(false);
  const [timeLeft, setTimeLeft] = useState(30);
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [targets, setTargets] = useState<
    { id: number; x: number; y: number; gold: boolean }[]
  >([]);
  const scoreRef = useRef(0);
  scoreRef.current = score;

  const spawnTargets = useCallback(() => {
    const next = Array.from({ length: 3 }).map((_, idx) => ({
      id: Date.now() + idx + Math.random(),
      x: 10 + Math.random() * 78,
      y: 12 + Math.random() * 72,
      gold: Math.random() < 0.25,
    }));
    setTargets(next);
  }, []);

  useEffect(() => {
    if (!running) return;
    if (timeLeft <= 0) {
      setRunning(false);
      const finalScore = scoreRef.current;
      const won = finalScore >= 400;
      playArcadeFx(soundEnabled, won ? 'win' : 'lose');
      onFinish({
        won,
        score: finalScore,
        xpEarned: 25 + Math.min(70, Math.floor(finalScore / 15)),
        ratingDelta: won ? 16 : -6,
        summary: `Target Blitz: ${finalScore} pts in 30s`,
      });
      return;
    }
    const t = window.setTimeout(() => setTimeLeft((s) => s - 1), 1000);
    return () => window.clearTimeout(t);
  }, [onFinish, running, soundEnabled, timeLeft]);

  const startRound = () => {
    setScore(0);
    setCombo(0);
    setTimeLeft(30);
    setRunning(true);
    spawnTargets();
  };

  const handleHit = (
    e: React.MouseEvent,
    target: { id: number; gold: boolean }
  ) => {
    e.stopPropagation();
    if (!running) return;
    const nextCombo = combo + 1;
    const pts = (target.gold ? 45 : 15) + Math.min(30, nextCombo * 2);
    setCombo(nextCombo);
    setScore((s) => s + pts);
    playArcadeFx(soundEnabled, 'hit');
    setTargets((prev) => [
      ...prev.filter((item) => item.id !== target.id),
      {
        id: Date.now() + Math.random(),
        x: 10 + Math.random() * 78,
        y: 12 + Math.random() * 72,
        gold: Math.random() < 0.25,
      },
    ]);
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between text-xs font-extrabold">
        <div className="flex items-center gap-3 font-mono text-sm font-black tabular-nums">
          <span className="rounded-lg border-2 border-[#11131C] bg-[#FDE047] px-2.5 py-0.5 text-[#11131C]">
            {timeLeft}s
          </span>
          <span>Score: {score}</span>
          <span className="text-[#48E58B]">Combo x{combo}</span>
        </div>
        <button
          type="button"
          onClick={startRound}
          className="ink-btn rounded-xl bg-[#4B55F6] px-3 py-1.5 text-xs font-black text-white"
        >
          {running ? 'Restart' : 'Start 30s Round'}
        </button>
      </div>

      <div
        onClick={() => {
          if (running) setCombo(0);
        }}
        className="relative h-72 w-full cursor-crosshair overflow-hidden rounded-2xl border-2 border-[#11131C] bg-gradient-to-br from-[#1E1B4B] via-[#312E81] to-[#4C1D95] shadow-[3px_3px_0px_#11131C]"
      >
        {!running && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/45 p-4 text-center text-white">
            <p className="font-display text-lg font-black">
              Score 400+ pts in 30 seconds to win!
            </p>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                startRound();
              }}
              className="ink-btn mt-3 rounded-xl bg-[#FDE047] px-5 py-2 font-display text-sm font-black text-[#11131C]"
            >
              Start Shooting
            </button>
          </div>
        )}
        {running &&
          targets.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={(e) => handleHit(e, t)}
              aria-label="Target"
              style={{ left: `${t.x}%`, top: `${t.y}%` }}
              className={`absolute flex h-12 w-12 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-[#11131C] shadow-[2px_2px_0px_#11131C] transition-transform active:scale-90 ${
                t.gold ? 'bg-[#FDE047]' : 'bg-[#F43F5E]'
              }`}
            >
              <span className="flex h-6 w-6 items-center justify-center rounded-full border-2 border-[#11131C] bg-white">
                <span className="h-2.5 w-2.5 rounded-full bg-[#11131C]" />
              </span>
            </button>
          ))}
      </div>
    </div>
  );
};

/* ============================================================================
 * 4. GRAND CHESS (Full 8x8 Chess vs Bot or 2P Local)
 * ============================================================================ */
type ChessColor = 'w' | 'b';
type ChessKind = 'K' | 'Q' | 'R' | 'B' | 'N' | 'P';
interface ChessPiece {
  color: ChessColor;
  kind: ChessKind;
}
type ChessBoard = (ChessPiece | null)[][];

const CHESS_SYMBOLS: Record<string, string> = {
  wK: '♔',
  wQ: '♕',
  wR: '♖',
  wB: '♗',
  wN: '♘',
  wP: '♙',
  bK: '♚',
  bQ: '♛',
  bR: '♜',
  bB: '♝',
  bN: '♞',
  bP: '♟',
};

const PIECE_VALUE: Record<ChessKind, number> = {
  P: 10,
  N: 30,
  B: 32,
  R: 50,
  Q: 90,
  K: 900,
};

function createInitialChessBoard(): ChessBoard {
  const back: ChessKind[] = ['R', 'N', 'B', 'Q', 'K', 'B', 'N', 'R'];
  const board: ChessBoard = Array.from({ length: 8 }, () =>
    Array.from({ length: 8 }, () => null)
  );
  for (let c = 0; c < 8; c += 1) {
    board[0][c] = { color: 'b', kind: back[c] };
    board[1][c] = { color: 'b', kind: 'P' };
    board[6][c] = { color: 'w', kind: 'P' };
    board[7][c] = { color: 'w', kind: back[c] };
  }
  return board;
}

function getChessMoves(board: ChessBoard, r: number, c: number): [number, number][] {
  const p = board[r][c];
  if (!p) return [];
  const moves: [number, number][] = [];
  const inBounds = (rr: number, cc: number) =>
    rr >= 0 && rr < 8 && cc >= 0 && cc < 8;

  const slide = (dirs: [number, number][]) => {
    for (const [dr, dc] of dirs) {
      let nr = r + dr;
      let nc = c + dc;
      while (inBounds(nr, nc)) {
        const target = board[nr][nc];
        if (!target) {
          moves.push([nr, nc]);
        } else {
          if (target.color !== p.color) moves.push([nr, nc]);
          break;
        }
        nr += dr;
        nc += dc;
      }
    }
  };

  if (p.kind === 'P') {
    const dir = p.color === 'w' ? -1 : 1;
    const startRow = p.color === 'w' ? 6 : 1;
    if (inBounds(r + dir, c) && !board[r + dir][c]) {
      moves.push([r + dir, c]);
      if (r === startRow && !board[r + dir * 2][c]) {
        moves.push([r + dir * 2, c]);
      }
    }
    for (const dc of [-1, 1]) {
      if (inBounds(r + dir, c + dc)) {
        const cap = board[r + dir][c + dc];
        if (cap && cap.color !== p.color) moves.push([r + dir, c + dc]);
      }
    }
  } else if (p.kind === 'N') {
    for (const [dr, dc] of [
      [-2, -1],
      [-2, 1],
      [-1, -2],
      [-1, 2],
      [1, -2],
      [1, 2],
      [2, -1],
      [2, 1],
    ]) {
      const nr = r + dr;
      const nc = c + dc;
      if (inBounds(nr, nc) && board[nr][nc]?.color !== p.color) {
        moves.push([nr, nc]);
      }
    }
  } else if (p.kind === 'B') {
    slide([
      [-1, -1],
      [-1, 1],
      [1, -1],
      [1, 1],
    ]);
  } else if (p.kind === 'R') {
    slide([
      [-1, 0],
      [1, 0],
      [0, -1],
      [0, 1],
    ]);
  } else if (p.kind === 'Q') {
    slide([
      [-1, -1],
      [-1, 1],
      [1, -1],
      [1, 1],
      [-1, 0],
      [1, 0],
      [0, -1],
      [0, 1],
    ]);
  } else if (p.kind === 'K') {
    for (let dr = -1; dr <= 1; dr += 1) {
      for (let dc = -1; dc <= 1; dc += 1) {
        if (dr === 0 && dc === 0) continue;
        const nr = r + dr;
        const nc = c + dc;
        if (inBounds(nr, nc) && board[nr][nc]?.color !== p.color) {
          moves.push([nr, nc]);
        }
      }
    }
  }
  return moves;
}

const GrandChessStage: React.FC<{
  soundEnabled: boolean;
  onFinish: (o: MatchOutcome) => void;
}> = ({ soundEnabled, onFinish }) => {
  const [board, setBoard] = useState<ChessBoard>(() => createInitialChessBoard());
  const [turn, setTurn] = useState<ChessColor>('w');
  const [selected, setSelected] = useState<[number, number] | null>(null);
  const [vsBot, setVsBot] = useState(true);
  const [winner, setWinner] = useState<ChessColor | null>(null);
  const [moveCount, setMoveCount] = useState(0);

  const legalMoves = useMemo(
    () => (selected ? getChessMoves(board, selected[0], selected[1]) : []),
    [board, selected]
  );

  const applyMove = useCallback(
    (
      b: ChessBoard,
      fr: number,
      fc: number,
      tr: number,
      tc: number,
      currentTurn: ChessColor
    ) => {
      const next = b.map((row) => row.slice());
      const moving = next[fr][fc];
      if (!moving) return;
      const captured = next[tr][tc];
      const promotedKind: ChessKind =
        moving.kind === 'P' && (tr === 0 || tr === 7) ? 'Q' : moving.kind;
      next[tr][tc] = { color: moving.color, kind: promotedKind };
      next[fr][fc] = null;
      setBoard(next);
      setSelected(null);
      setMoveCount((m) => m + 1);
      playArcadeFx(soundEnabled, captured ? 'hit' : 'click');

      if (captured?.kind === 'K') {
        setWinner(currentTurn);
        const userWon = currentTurn === 'w' || !vsBot;
        playArcadeFx(soundEnabled, userWon ? 'win' : 'lose');
        onFinish({
          won: userWon,
          score: 300 + moveCount * 10,
          xpEarned: userWon ? 75 : 25,
          ratingDelta: userWon ? 24 : -14,
          summary: `${currentTurn === 'w' ? 'White' : 'Black'} captured the King in ${
            moveCount + 1
          } moves!`,
        });
        return;
      }

      setTurn(currentTurn === 'w' ? 'b' : 'w');
    },
    [moveCount, onFinish, soundEnabled, vsBot]
  );

  // Bot move for Black
  useEffect(() => {
    if (!vsBot || turn !== 'b' || winner) return;
    const t = window.setTimeout(() => {
      const candidates: {
        fr: number;
        fc: number;
        tr: number;
        tc: number;
        val: number;
      }[] = [];
      for (let r = 0; r < 8; r += 1) {
        for (let c = 0; c < 8; c += 1) {
          if (board[r][c]?.color === 'b') {
            for (const [tr, tc] of getChessMoves(board, r, c)) {
              const target = board[tr][tc];
              const capScore = target ? PIECE_VALUE[target.kind] * 10 : 0;
              const centerBias =
                (3.5 - Math.abs(3.5 - tr)) + (3.5 - Math.abs(3.5 - tc));
              candidates.push({
                fr: r,
                fc: c,
                tr,
                tc,
                val: capScore + centerBias + Math.random() * 2,
              });
            }
          }
        }
      }
      if (candidates.length === 0) return;
      candidates.sort((a, b) => b.val - a.val);
      const best = candidates[0];
      applyMove(board, best.fr, best.fc, best.tr, best.tc, 'b');
    }, 380);
    return () => window.clearTimeout(t);
  }, [applyMove, board, turn, vsBot, winner]);

  const handleSquareClick = (r: number, c: number) => {
    if (winner) return;
    if (vsBot && turn === 'b') return;

    if (selected && legalMoves.some(([lr, lc]) => lr === r && lc === c)) {
      applyMove(board, selected[0], selected[1], r, c, turn);
      return;
    }

    const piece = board[r][c];
    if (piece && piece.color === turn) {
      setSelected([r, c]);
    } else {
      setSelected(null);
    }
  };

  const resetChess = () => {
    setBoard(createInitialChessBoard());
    setTurn('w');
    setSelected(null);
    setWinner(null);
    setMoveCount(0);
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-extrabold">
        <div className="flex items-center gap-2">
          <span
            className={`rounded-lg border-2 border-[#11131C] px-2.5 py-1 ${
              turn === 'w' ? 'bg-white text-[#11131C]' : 'bg-[#1E293B] text-white'
            }`}
          >
            {winner
              ? `${winner === 'w' ? 'White' : 'Black'} Wins!`
              : `${turn === 'w' ? 'White' : 'Black'}'s Turn`}
          </span>
          <span className="font-mono text-xs text-[#5E6684] dark:text-[#9CA6C9]">
            Moves: {moveCount}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setVsBot((v) => !v);
              resetChess();
            }}
            className="ink-btn inline-flex items-center gap-1 rounded-lg bg-[#EEF1FF] px-2.5 py-1 text-xs font-black text-[#11131C]"
          >
            <Users className="h-3.5 w-3.5" />
            {vsBot ? 'vs Bot' : '2P Local'}
          </button>
          <button
            type="button"
            onClick={resetChess}
            className="ink-btn inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1 text-xs font-black text-[#11131C]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            New Game
          </button>
        </div>
      </div>

      <div className="mx-auto grid max-w-[380px] grid-cols-8 overflow-hidden rounded-2xl border-2 border-[#11131C] shadow-[4px_4px_0px_#11131C]">
        {board.map((row, r) =>
          row.map((piece, c) => {
            const isDark = (r + c) % 2 === 1;
            const isSel = selected?.[0] === r && selected?.[1] === c;
            const isLegal = legalMoves.some(([lr, lc]) => lr === r && lc === c);
            return (
              <button
                key={`${r}-${c}`}
                type="button"
                onClick={() => handleSquareClick(r, c)}
                className={`relative flex aspect-square items-center justify-center text-2xl sm:text-[28px] transition-colors ${
                  isSel
                    ? 'bg-[#FDE047]'
                    : isDark
                    ? 'bg-[#4F46E5] text-white'
                    : 'bg-[#EEF2FF] text-[#11131C]'
                }`}
              >
                {isLegal && !piece && (
                  <span className="h-3 w-3 rounded-full bg-[#48E58B] border border-[#11131C]" />
                )}
                {isLegal && piece && (
                  <span className="absolute inset-1 rounded-lg border-2 border-[#F43F5E]" />
                )}
                {piece && (
                  <span
                    className={`select-none leading-none drop-shadow-[0_1px_0_rgba(0,0,0,0.45)] ${
                      piece.color === 'w' ? 'text-white' : 'text-[#11131C]'
                    }`}
                  >
                    {CHESS_SYMBOLS[`${piece.color}${piece.kind}`]}
                  </span>
                )}
              </button>
            );
          })
        )}
      </div>
    </div>
  );
};

/* ============================================================================
 * 5. CONNECT FOUR (vs Bot or 2P Local)
 * ============================================================================ */
const ConnectFourStage: React.FC<{
  soundEnabled: boolean;
  onFinish: (o: MatchOutcome) => void;
}> = ({ soundEnabled, onFinish }) => {
  const ROWS = 6;
  const COLS = 7;
  const [grid, setGrid] = useState<(0 | 1 | 2)[][]>(() =>
    Array.from({ length: ROWS }, () => Array(COLS).fill(0))
  );
  const [turn, setTurn] = useState<1 | 2>(1);
  const [vsBot, setVsBot] = useState(true);
  const [winner, setWinner] = useState<0 | 1 | 2 | 'draw'>(0);

  const checkWin = (g: (0 | 1 | 2)[][], player: 1 | 2) => {
    for (let r = 0; r < ROWS; r += 1) {
      for (let c = 0; c < COLS; c += 1) {
        if (g[r][c] !== player) continue;
        const dirs = [
          [0, 1],
          [1, 0],
          [1, 1],
          [1, -1],
        ];
        for (const [dr, dc] of dirs) {
          let ok = true;
          for (let k = 1; k < 4; k += 1) {
            const nr = r + dr * k;
            const nc = c + dc * k;
            if (nr < 0 || nr >= ROWS || nc < 0 || nc >= COLS || g[nr][nc] !== player) {
              ok = false;
              break;
            }
          }
          if (ok) return true;
        }
      }
    }
    return false;
  };

  const dropDisc = useCallback(
    (col: number, p: 1 | 2, g: (0 | 1 | 2)[][]) => {
      let targetRow = -1;
      for (let r = ROWS - 1; r >= 0; r -= 1) {
        if (g[r][col] === 0) {
          targetRow = r;
          break;
        }
      }
      if (targetRow === -1) return false;
      const next = g.map((row) => row.slice());
      next[targetRow][col] = p;
      setGrid(next);
      playArcadeFx(soundEnabled, 'click');

      if (checkWin(next, p)) {
        setWinner(p);
        const won = p === 1 || !vsBot;
        playArcadeFx(soundEnabled, won ? 'win' : 'lose');
        onFinish({
          won,
          score: won ? 260 : 80,
          xpEarned: won ? 55 : 20,
          ratingDelta: won ? 20 : -10,
          summary: `${p === 1 ? 'Yellow' : 'Coral'} linked 4 in a row!`,
        });
        return true;
      }
      if (next[0].every((cell) => cell !== 0)) {
        setWinner('draw');
        onFinish({
          won: false,
          draw: true,
          score: 120,
          xpEarned: 30,
          ratingDelta: 2,
          summary: 'Connect Four ended in a draw.',
        });
        return true;
      }
      setTurn(p === 1 ? 2 : 1);
      return true;
    },
    [onFinish, soundEnabled, vsBot]
  );

  useEffect(() => {
    if (!vsBot || turn !== 2 || winner !== 0) return;
    const t = window.setTimeout(() => {
      const openCols = Array.from({ length: COLS }, (_, i) => i).filter(
        (c) => grid[0][c] === 0
      );
      if (openCols.length === 0) return;
      const pick = openCols[Math.floor(Math.random() * openCols.length)];
      dropDisc(pick, 2, grid);
    }, 340);
    return () => window.clearTimeout(t);
  }, [dropDisc, grid, turn, vsBot, winner]);

  const reset = () => {
    setGrid(Array.from({ length: ROWS }, () => Array(COLS).fill(0)));
    setTurn(1);
    setWinner(0);
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between text-xs font-extrabold">
        <span className="rounded-lg border-2 border-[#11131C] bg-[#FDE047] px-2.5 py-1 text-[#11131C]">
          {winner === 'draw'
            ? 'Draw Match!'
            : winner
            ? `${winner === 1 ? 'Yellow' : 'Coral'} Wins!`
            : `${turn === 1 ? 'Yellow' : 'Coral'} Turn`}
        </span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setVsBot((v) => !v);
              reset();
            }}
            className="ink-btn rounded-lg bg-[#EEF1FF] px-2.5 py-1 text-xs font-black text-[#11131C]"
          >
            {vsBot ? 'vs Bot' : '2P Local'}
          </button>
          <button
            type="button"
            onClick={reset}
            className="ink-btn rounded-lg bg-white px-2.5 py-1 text-xs font-black text-[#11131C]"
          >
            Reset
          </button>
        </div>
      </div>

      <div className="mx-auto max-w-[380px] rounded-2xl border-2 border-[#11131C] bg-[#2563EB] p-3 shadow-[4px_4px_0px_#11131C]">
        <div className="grid grid-cols-7 gap-2">
          {grid.map((row, r) =>
            row.map((cell, c) => (
              <button
                key={`${r}-${c}`}
                type="button"
                disabled={winner !== 0 || (vsBot && turn === 2)}
                onClick={() => dropDisc(c, turn, grid)}
                aria-label={`Drop column ${c + 1}`}
                className={`aspect-square rounded-full border-2 border-[#11131C] transition-transform hover:scale-105 ${
                  cell === 1
                    ? 'bg-[#FDE047]'
                    : cell === 2
                    ? 'bg-[#F43F5E]'
                    : 'bg-[#0F172A]'
                }`}
              />
            ))
          )}
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
 * 6. CHECKERS CLASH (vs Bot or 2P Local)
 * ============================================================================ */
type CheckerPiece = { c: 'r' | 'b'; king: boolean } | null;

function createCheckersBoard(): CheckerPiece[][] {
  const b: CheckerPiece[][] = Array.from({ length: 8 }, () =>
    Array(8).fill(null)
  );
  for (let r = 0; r < 8; r += 1) {
    for (let c = 0; c < 8; c += 1) {
      if ((r + c) % 2 === 1) {
        if (r < 3) b[r][c] = { c: 'b', king: false };
        else if (r > 4) b[r][c] = { c: 'r', king: false };
      }
    }
  }
  return b;
}

function getCheckerMoves(
  b: CheckerPiece[][],
  r: number,
  c: number
): { tr: number; tc: number; jr?: number; jc?: number }[] {
  const p = b[r][c];
  if (!p) return [];
  const dirs = p.king
    ? [-1, 1]
    : p.c === 'r'
    ? [-1]
    : [1];
  const out: { tr: number; tc: number; jr?: number; jc?: number }[] = [];
  for (const dr of dirs) {
    for (const dc of [-1, 1]) {
      const nr = r + dr;
      const nc = c + dc;
      if (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) {
        if (!b[nr][nc]) {
          out.push({ tr: nr, tc: nc });
        } else if (b[nr][nc]?.c !== p.c) {
          const jr = r + dr * 2;
          const jc = c + dc * 2;
          if (jr >= 0 && jr < 8 && jc >= 0 && jc < 8 && !b[jr][jc]) {
            out.push({ tr: jr, tc: jc, jr: nr, jc: nc });
          }
        }
      }
    }
  }
  return out;
}

const CheckersStage: React.FC<{
  soundEnabled: boolean;
  onFinish: (o: MatchOutcome) => void;
}> = ({ soundEnabled, onFinish }) => {
  const [board, setBoard] = useState<CheckerPiece[][]>(() =>
    createCheckersBoard()
  );
  const [turn, setTurn] = useState<'r' | 'b'>('r');
  const [sel, setSel] = useState<[number, number] | null>(null);
  const [vsBot, setVsBot] = useState(true);
  const [winner, setWinner] = useState<'r' | 'b' | null>(null);

  const moves = useMemo(
    () => (sel ? getCheckerMoves(board, sel[0], sel[1]) : []),
    [board, sel]
  );

  const commitMove = useCallback(
    (
      b: CheckerPiece[][],
      fr: number,
      fc: number,
      m: { tr: number; tc: number; jr?: number; jc?: number },
      who: 'r' | 'b'
    ) => {
      const next = b.map((row) => row.slice());
      const piece = next[fr][fc];
      if (!piece) return;
      next[fr][fc] = null;
      if (m.jr !== undefined && m.jc !== undefined) next[m.jr][m.jc] = null;
      const king = piece.king || (who === 'r' && m.tr === 0) || (who === 'b' && m.tr === 7);
      next[m.tr][m.tc] = { c: who, king };
      setBoard(next);
      setSel(null);
      playArcadeFx(soundEnabled, m.jr !== undefined ? 'hit' : 'click');

      const opp = who === 'r' ? 'b' : 'r';
      const oppLeft = next.flat().filter((x) => x?.c === opp).length;
      if (oppLeft === 0) {
        setWinner(who);
        const userWon = who === 'r' || !vsBot;
        playArcadeFx(soundEnabled, userWon ? 'win' : 'lose');
        onFinish({
          won: userWon,
          score: userWon ? 320 : 90,
          xpEarned: userWon ? 60 : 20,
          ratingDelta: userWon ? 20 : -10,
          summary: `${who === 'r' ? 'Coral' : 'Navy'} cleared all checkers!`,
        });
        return;
      }
      setTurn(opp);
    },
    [onFinish, soundEnabled, vsBot]
  );

  useEffect(() => {
    if (!vsBot || turn !== 'b' || winner) return;
    const t = window.setTimeout(() => {
      const all: { fr: number; fc: number; m: { tr: number; tc: number; jr?: number; jc?: number } }[] = [];
      for (let r = 0; r < 8; r += 1) {
        for (let c = 0; c < 8; c += 1) {
          if (board[r][c]?.c === 'b') {
            for (const m of getCheckerMoves(board, r, c)) {
              all.push({ fr: r, fc: c, m });
            }
          }
        }
      }
      if (all.length === 0) {
        setWinner('r');
        onFinish({
          won: true,
          score: 260,
          xpEarned: 55,
          ratingDelta: 18,
          summary: 'Bot had no legal checker moves left!',
        });
        return;
      }
      const jumps = all.filter((x) => x.m.jr !== undefined);
      const pool = jumps.length > 0 ? jumps : all;
      const pick = pool[Math.floor(Math.random() * pool.length)];
      commitMove(board, pick.fr, pick.fc, pick.m, 'b');
    }, 380);
    return () => window.clearTimeout(t);
  }, [board, commitMove, onFinish, turn, vsBot, winner]);

  const reset = () => {
    setBoard(createCheckersBoard());
    setTurn('r');
    setSel(null);
    setWinner(null);
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between text-xs font-extrabold">
        <span className="rounded-lg border-2 border-[#11131C] bg-[#FDE047] px-2.5 py-1 text-[#11131C]">
          {winner
            ? `${winner === 'r' ? 'Coral' : 'Navy'} Wins!`
            : `${turn === 'r' ? 'Coral' : 'Navy'} Turn`}
        </span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setVsBot((v) => !v);
              reset();
            }}
            className="ink-btn rounded-lg bg-[#EEF1FF] px-2.5 py-1 text-xs font-black text-[#11131C]"
          >
            {vsBot ? 'vs Bot' : '2P Local'}
          </button>
          <button
            type="button"
            onClick={reset}
            className="ink-btn rounded-lg bg-white px-2.5 py-1 text-xs font-black text-[#11131C]"
          >
            Reset
          </button>
        </div>
      </div>

      <div className="mx-auto grid max-w-[360px] grid-cols-8 overflow-hidden rounded-2xl border-2 border-[#11131C] shadow-[4px_4px_0px_#11131C]">
        {board.map((row, r) =>
          row.map((cell, c) => {
            const dark = (r + c) % 2 === 1;
            const move = moves.find((m) => m.tr === r && m.tc === c);
            const isSel = sel?.[0] === r && sel?.[1] === c;
            return (
              <button
                key={`${r}-${c}`}
                type="button"
                onClick={() => {
                  if (winner || (vsBot && turn === 'b')) return;
                  if (sel && move) {
                    commitMove(board, sel[0], sel[1], move, turn);
                    return;
                  }
                  if (cell?.c === turn) setSel([r, c]);
                  else setSel(null);
                }}
                className={`flex aspect-square items-center justify-center ${
                  isSel
                    ? 'bg-[#FDE047]'
                    : dark
                    ? 'bg-[#334155]'
                    : 'bg-[#F8FAFC]'
                }`}
              >
                {move && (
                  <span className="h-3 w-3 rounded-full border border-[#11131C] bg-[#48E58B]" />
                )}
                {cell && (
                  <span
                    className={`flex h-7 w-7 items-center justify-center rounded-full border-2 border-[#11131C] text-[10px] font-black text-white ${
                      cell.c === 'r' ? 'bg-[#F43F5E]' : 'bg-[#38BDF8]'
                    }`}
                  >
                    {cell.king ? '★' : ''}
                  </span>
                )}
              </button>
            );
          })
        )}
      </div>
    </div>
  );
};

/* ============================================================================
 * 7. TIC-TAC-TOE (Smart Bot / 2P Local)
 * ============================================================================ */
const TicTacToeStage: React.FC<{
  soundEnabled: boolean;
  onFinish: (o: MatchOutcome) => void;
}> = ({ soundEnabled, onFinish }) => {
  const [cells, setCells] = useState<('X' | 'O' | null)[]>(Array(9).fill(null));
  const [turn, setTurn] = useState<'X' | 'O'>('X');
  const [vsBot, setVsBot] = useState(true);
  const [status, setStatus] = useState<'play' | 'X' | 'O' | 'draw'>('play');

  const lines = [
    [0, 1, 2],
    [3, 4, 5],
    [6, 7, 8],
    [0, 3, 6],
    [1, 4, 7],
    [2, 5, 8],
    [0, 4, 8],
    [2, 4, 6],
  ];

  const evaluate = (b: ('X' | 'O' | null)[]) => {
    for (const [a, m, z] of lines) {
      if (b[a] && b[a] === b[m] && b[a] === b[z]) return b[a];
    }
    return null;
  };

  const playCell = useCallback(
    (idx: number, mark: 'X' | 'O', b: ('X' | 'O' | null)[]) => {
      if (b[idx] || status !== 'play') return;
      const next = [...b];
      next[idx] = mark;
      setCells(next);
      playArcadeFx(soundEnabled, 'click');
      const w = evaluate(next);
      if (w) {
        setStatus(w);
        const won = w === 'X' || !vsBot;
        playArcadeFx(soundEnabled, won ? 'win' : 'lose');
        onFinish({
          won,
          score: won ? 180 : 60,
          xpEarned: won ? 40 : 15,
          ratingDelta: won ? 14 : -8,
          summary: `${w} won Tic-Tac-Toe!`,
        });
        return;
      }
      if (next.every(Boolean)) {
        setStatus('draw');
        onFinish({
          won: false,
          draw: true,
          score: 100,
          xpEarned: 25,
          ratingDelta: 2,
          summary: 'Tic-Tac-Toe draw!',
        });
        return;
      }
      setTurn(mark === 'X' ? 'O' : 'X');
    },
    [onFinish, soundEnabled, status, vsBot]
  );

  useEffect(() => {
    if (!vsBot || turn !== 'O' || status !== 'play') return;
    const t = window.setTimeout(() => {
      const open = cells.map((v, i) => (v === null ? i : -1)).filter((i) => i >= 0);
      if (open.length === 0) return;
      // Win or block check
      for (const target of ['O', 'X'] as const) {
        for (const i of open) {
          const test = [...cells];
          test[i] = target;
          if (evaluate(test) === target) {
            playCell(i, 'O', cells);
            return;
          }
        }
      }
      const pick = open.includes(4)
        ? 4
        : open[Math.floor(Math.random() * open.length)];
      playCell(pick, 'O', cells);
    }, 300);
    return () => window.clearTimeout(t);
  }, [cells, playCell, status, turn, vsBot]);

  const reset = () => {
    setCells(Array(9).fill(null));
    setTurn('X');
    setStatus('play');
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between text-xs font-extrabold">
        <span className="rounded-lg border-2 border-[#11131C] bg-[#FDE047] px-2.5 py-1 text-[#11131C]">
          {status === 'play'
            ? `${turn}'s Turn`
            : status === 'draw'
            ? 'Draw!'
            : `${status} Wins!`}
        </span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setVsBot((v) => !v);
              reset();
            }}
            className="ink-btn rounded-lg bg-[#EEF1FF] px-2.5 py-1 text-xs font-black text-[#11131C]"
          >
            {vsBot ? 'vs Bot' : '2P Local'}
          </button>
          <button
            type="button"
            onClick={reset}
            className="ink-btn rounded-lg bg-white px-2.5 py-1 text-xs font-black text-[#11131C]"
          >
            Reset
          </button>
        </div>
      </div>

      <div className="mx-auto grid max-w-[280px] grid-cols-3 gap-2.5">
        {cells.map((v, i) => (
          <button
            key={i}
            type="button"
            disabled={v !== null || status !== 'play' || (vsBot && turn === 'O')}
            onClick={() => playCell(i, turn, cells)}
            className={`ink-btn flex aspect-square items-center justify-center rounded-2xl bg-white font-display text-4xl font-black dark:bg-[#232842] ${
              v === 'X' ? 'text-[#38BDF8]' : 'text-[#F43F5E]'
            }`}
          >
            {v}
          </button>
        ))}
      </div>
    </div>
  );
};

/* ============================================================================
 * 8. SEA FLEET (Battleship 6x6)
 * ============================================================================ */
function generateFleet(): Set<number> {
  const placed = new Set<number>();
  for (const len of [3, 2, 2]) {
    let tries = 0;
    while (tries < 60) {
      tries += 1;
      const horiz = Math.random() < 0.5;
      const r = Math.floor(Math.random() * (horiz ? 6 : 6 - len + 1));
      const c = Math.floor(Math.random() * (horiz ? 6 - len + 1 : 6));
      const cells = Array.from({ length: len }, (_, k) =>
        (r + (horiz ? 0 : k)) * 6 + (c + (horiz ? k : 0))
      );
      if (cells.every((id) => !placed.has(id))) {
        cells.forEach((id) => placed.add(id));
        break;
      }
    }
  }
  return placed;
}

const BattleshipStage: React.FC<{
  soundEnabled: boolean;
  onFinish: (o: MatchOutcome) => void;
}> = ({ soundEnabled, onFinish }) => {
  const [enemyShips, setEnemyShips] = useState<Set<number>>(() => generateFleet());
  const [playerShips, setPlayerShips] = useState<Set<number>>(() => generateFleet());
  const [playerShots, setPlayerShots] = useState<Set<number>>(() => new Set());
  const [enemyShots, setEnemyShots] = useState<Set<number>>(() => new Set());
  const [over, setOver] = useState(false);

  const enemyHits = useMemo(
    () => [...playerShots].filter((id) => enemyShips.has(id)).length,
    [enemyShips, playerShots]
  );
  const playerHitsTaken = useMemo(
    () => [...enemyShots].filter((id) => playerShips.has(id)).length,
    [enemyShots, playerShips]
  );

  const shoot = (idx: number) => {
    if (over || playerShots.has(idx)) return;
    const nextShots = new Set(playerShots);
    nextShots.add(idx);
    setPlayerShots(nextShots);

    const hit = enemyShips.has(idx);
    playArcadeFx(soundEnabled, hit ? 'hit' : 'shoot');

    const totalEnemyHits = [...nextShots].filter((id) => enemyShips.has(id)).length;
    if (totalEnemyHits >= enemyShips.size) {
      setOver(true);
      playArcadeFx(soundEnabled, 'win');
      onFinish({
        won: true,
        score: 360 - nextShots.size * 5,
        xpEarned: 65,
        ratingDelta: 22,
        summary: `Sank the rival fleet in ${nextShots.size} salvos!`,
      });
      return;
    }

    // Bot counter-salvo
    const open = Array.from({ length: 36 }, (_, i) => i).filter(
      (i) => !enemyShots.has(i)
    );
    if (open.length > 0) {
      const botPick = open[Math.floor(Math.random() * open.length)];
      const nextBotShots = new Set(enemyShots);
      nextBotShots.add(botPick);
      setEnemyShots(nextBotShots);
      const botTotalHits = [...nextBotShots].filter((id) =>
        playerShips.has(id)
      ).length;
      if (botTotalHits >= playerShips.size) {
        setOver(true);
        playArcadeFx(soundEnabled, 'lose');
        onFinish({
          won: false,
          score: totalEnemyHits * 35,
          xpEarned: 25,
          ratingDelta: -10,
          summary: 'Your fleet was sunk!',
        });
      }
    }
  };

  const reset = () => {
    setEnemyShips(generateFleet());
    setPlayerShips(generateFleet());
    setPlayerShots(new Set());
    setEnemyShots(new Set());
    setOver(false);
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-extrabold">
        <div className="flex items-center gap-3 font-mono tabular-nums">
          <span className="text-[#10B981]">
            Enemy Fleet Hit: {enemyHits}/{enemyShips.size}
          </span>
          <span className="text-[#F43F5E]">
            Your Hulls Hit: {playerHitsTaken}/{playerShips.size}
          </span>
        </div>
        <button
          type="button"
          onClick={reset}
          className="ink-btn rounded-lg bg-white px-2.5 py-1 text-xs font-black text-[#11131C]"
        >
          New Sea Map
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <p className="mb-1.5 text-center text-xs font-black">
            Enemy Waters (Click to Fire)
          </p>
          <div className="grid grid-cols-6 gap-1.5 rounded-2xl border-2 border-[#11131C] bg-[#0284C7] p-2.5">
            {Array.from({ length: 36 }).map((_, i) => {
              const fired = playerShots.has(i);
              const isHit = fired && enemyShips.has(i);
              return (
                <button
                  key={i}
                  type="button"
                  disabled={over || fired}
                  onClick={() => shoot(i)}
                  className={`flex aspect-square items-center justify-center rounded-lg border-2 border-[#11131C] text-xs font-black ${
                    isHit
                      ? 'bg-[#F43F5E] text-white'
                      : fired
                      ? 'bg-[#94A3B8] text-[#11131C]'
                      : 'bg-[#38BDF8] hover:bg-[#7DD3FC]'
                  }`}
                >
                  {isHit ? '💥' : fired ? '•' : ''}
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <p className="mb-1.5 text-center text-xs font-black">Your Fleet</p>
          <div className="grid grid-cols-6 gap-1.5 rounded-2xl border-2 border-[#11131C] bg-[#1E293B] p-2.5">
            {Array.from({ length: 36 }).map((_, i) => {
              const ship = playerShips.has(i);
              const hit = enemyShots.has(i);
              return (
                <div
                  key={i}
                  className={`flex aspect-square items-center justify-center rounded-lg border border-white/20 text-xs font-black ${
                    ship && hit
                      ? 'bg-[#F43F5E] text-white'
                      : ship
                      ? 'bg-[#48E58B] text-[#11131C]'
                      : hit
                      ? 'bg-[#64748B] text-white'
                      : 'bg-[#0F172A]'
                  }`}
                >
                  {ship && hit ? '💥' : hit ? '•' : ship ? '⛵' : ''}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
 * 9. SNAKE ARENA
 * ============================================================================ */
const SnakeArenaStage: React.FC<{
  soundEnabled: boolean;
  onFinish: (o: MatchOutcome) => void;
}> = ({ soundEnabled, onFinish }) => {
  const GRID = 16;
  const initialSnake: [number, number][] = [
    [8, 8],
    [8, 7],
    [8, 6],
  ];
  const [snake, setSnake] = useState<[number, number][]>(initialSnake);
  const [food, setFood] = useState<[number, number]>([4, 11]);
  const [dir, setDir] = useState<[number, number]>([0, 1]);
  const [score, setScore] = useState(0);
  const [over, setOver] = useState(false);

  const snakeRef = useRef<[number, number][]>(initialSnake);
  const foodRef = useRef<[number, number]>([4, 11]);
  const dirRef = useRef<[number, number]>([0, 1]);
  const lastStepDirRef = useRef<[number, number]>([0, 1]);
  const scoreRef = useRef(0);
  const overRef = useRef(false);
  const finishRef = useRef(onFinish);
  finishRef.current = onFinish;
  const soundRef = useRef(soundEnabled);
  soundRef.current = soundEnabled;

  const updateDir = useCallback((nextDir: [number, number]) => {
    const [lr, lc] = lastStepDirRef.current;
    if (nextDir[0] === -lr && nextDir[1] === -lc) return;
    dirRef.current = nextDir;
    setDir(nextDir);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (k === 'arrowup' || k === 'w') updateDir([-1, 0]);
      if (k === 'arrowdown' || k === 's') updateDir([1, 0]);
      if (k === 'arrowleft' || k === 'a') updateDir([0, -1]);
      if (k === 'arrowright' || k === 'd') updateDir([0, 1]);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [updateDir]);

  useEffect(() => {
    if (over) return;
    const id = window.setInterval(() => {
      if (overRef.current) return;
      const prev = snakeRef.current;
      const activeDir = dirRef.current;
      lastStepDirRef.current = activeDir;

      const head: [number, number] = [
        prev[0][0] + activeDir[0],
        prev[0][1] + activeDir[1],
      ];
      const ate = head[0] === foodRef.current[0] && head[1] === foodRef.current[1];
      const bodyToCheck = ate ? prev : prev.slice(0, -1);

      if (
        head[0] < 0 ||
        head[0] >= GRID ||
        head[1] < 0 ||
        head[1] >= GRID ||
        bodyToCheck.some(([r, c]) => r === head[0] && c === head[1])
      ) {
        overRef.current = true;
        setOver(true);
        const finalScore = scoreRef.current;
        const won = finalScore >= 100;
        playArcadeFx(soundRef.current, won ? 'win' : 'lose');
        finishRef.current({
          won,
          score: finalScore,
          xpEarned: 20 + Math.floor(finalScore / 10),
          ratingDelta: won ? 15 : -6,
          summary: `Snake Arena score: ${finalScore} pts`,
        });
        return;
      }

      const next = [head, ...(ate ? prev : prev.slice(0, -1))];
      snakeRef.current = next;
      setSnake(next);

      if (ate) {
        const nextScore = scoreRef.current + 20;
        scoreRef.current = nextScore;
        setScore(nextScore);
        playArcadeFx(soundRef.current, 'hit');

        const occupied = new Set(next.map(([r, c]) => `${r},${c}`));
        const freeCells: [number, number][] = [];
        for (let r = 0; r < GRID; r += 1) {
          for (let c = 0; c < GRID; c += 1) {
            if (!occupied.has(`${r},${c}`)) freeCells.push([r, c]);
          }
        }
        if (freeCells.length > 0) {
          const nextFood =
            freeCells[Math.floor(Math.random() * freeCells.length)];
          foodRef.current = nextFood;
          setFood(nextFood);
        }
      }
    }, 135);
    return () => window.clearInterval(id);
  }, [over]);

  const reset = () => {
    const startSnake: [number, number][] = [
      [8, 8],
      [8, 7],
      [8, 6],
    ];
    snakeRef.current = startSnake;
    foodRef.current = [4, 11];
    dirRef.current = [0, 1];
    lastStepDirRef.current = [0, 1];
    scoreRef.current = 0;
    overRef.current = false;
    setSnake(startSnake);
    setFood([4, 11]);
    setDir([0, 1]);
    setScore(0);
    setOver(false);
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between text-xs font-extrabold">
        <span className="font-mono text-sm font-black tabular-nums">
          Score: {score} {over ? '· Game Over' : ''}
        </span>
        <button
          type="button"
          onClick={reset}
          className="ink-btn rounded-lg bg-white px-2.5 py-1 text-xs font-black text-[#11131C]"
        >
          Restart
        </button>
      </div>

      <div className="mx-auto grid max-w-[340px] grid-cols-16 gap-0.5 rounded-2xl border-2 border-[#11131C] bg-[#0F172A] p-2">
        {Array.from({ length: GRID * GRID }).map((_, i) => {
          const r = Math.floor(i / GRID);
          const c = i % GRID;
          const isHead = snake[0][0] === r && snake[0][1] === c;
          const isBody = snake.some(([sr, sc], idx) => idx > 0 && sr === r && sc === c);
          const isFood = food[0] === r && food[1] === c;
          return (
            <div
              key={i}
              className={`aspect-square rounded-xs ${
                isHead
                  ? 'bg-[#FDE047]'
                  : isBody
                  ? 'bg-[#48E58B]'
                  : isFood
                  ? 'bg-[#F43F5E]'
                  : 'bg-white/5'
              }`}
            />
          );
        })}
      </div>

      <div className="flex items-center justify-center gap-2">
        <button type="button" onClick={() => dir[1] !== 1 && updateDir([0, -1])} className="ink-btn rounded-lg bg-white px-3 py-1 text-xs font-black text-[#11131C]">◀</button>
        <button type="button" onClick={() => dir[0] !== 1 && updateDir([-1, 0])} className="ink-btn rounded-lg bg-white px-3 py-1 text-xs font-black text-[#11131C]">▲</button>
        <button type="button" onClick={() => dir[0] !== -1 && updateDir([1, 0])} className="ink-btn rounded-lg bg-white px-3 py-1 text-xs font-black text-[#11131C]">▼</button>
        <button type="button" onClick={() => dir[1] !== -1 && updateDir([0, 1])} className="ink-btn rounded-lg bg-white px-3 py-1 text-xs font-black text-[#11131C]">▶</button>
      </div>
    </div>
  );
};

/* ============================================================================
 * 10. NEON PONG (vs AI or 2P Local)
 * ============================================================================ */
const NeonPongStage: React.FC<{
  soundEnabled: boolean;
  onFinish: (o: MatchOutcome) => void;
}> = ({ soundEnabled, onFinish }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [vsBot, setVsBot] = useState(true);
  const [score, setScore] = useState({ p1: 0, p2: 0 });
  const [runKey, setRunKey] = useState(0);
  const finishRef = useRef(onFinish);
  finishRef.current = onFinish;
  const soundRef = useRef(soundEnabled);
  soundRef.current = soundEnabled;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = 540;
    const H = 300;
    let p1y = H / 2 - 36;
    let p2y = H / 2 - 36;
    let bx = W / 2;
    let by = H / 2;
    let vx = 4.4;
    let vy = 3.1;
    let s1 = 0;
    let s2 = 0;
    let over = false;
    let raf = 0;
    const keys: Record<string, boolean> = {};

    const onKeyDown = (e: KeyboardEvent) => {
      keys[e.key.toLowerCase()] = true;
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keys[e.key.toLowerCase()] = false;
    };
    const onMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      p1y = Math.max(8, Math.min(H - 80, ((e.clientY - rect.top) / rect.height) * H - 36));
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    canvas.addEventListener('pointermove', onMove);

    const tick = () => {
      if (!over) {
        if (keys['w']) p1y -= 5;
        if (keys['s']) p1y += 5;
        p1y = Math.max(8, Math.min(H - 80, p1y));

        if (vsBot) {
          const target = by - 36;
          p2y += Math.sign(target - p2y) * Math.min(4.1, Math.abs(target - p2y));
        } else {
          if (keys['arrowup']) p2y -= 5;
          if (keys['arrowdown']) p2y += 5;
        }
        p2y = Math.max(8, Math.min(H - 80, p2y));

        bx += vx;
        by += vy;
        if (by < 8 || by > H - 8) vy *= -1;

        // Paddle collisions
        if (bx < 30 && bx > 14 && by > p1y && by < p1y + 72) {
          vx = Math.abs(vx) * 1.04;
          vy = ((by - (p1y + 36)) / 36) * 5;
          playArcadeFx(soundRef.current, 'click');
        }
        if (bx > W - 30 && bx < W - 14 && by > p2y && by < p2y + 72) {
          vx = -Math.abs(vx) * 1.04;
          vy = ((by - (p2y + 36)) / 36) * 5;
          playArcadeFx(soundRef.current, 'click');
        }

        if (bx < 0) {
          s2 += 1;
          bx = W / 2;
          by = H / 2;
          vx = 4.4;
          setScore({ p1: s1, p2: s2 });
          if (s2 >= 7) {
            over = true;
            playArcadeFx(soundRef.current, vsBot ? 'lose' : 'win');
            finishRef.current({
              won: !vsBot,
              score: s1 * 40,
              xpEarned: 25,
              ratingDelta: vsBot ? -10 : 18,
              summary: `Neon Pong finished ${s1}–${s2}`,
            });
          }
        } else if (bx > W) {
          s1 += 1;
          bx = W / 2;
          by = H / 2;
          vx = -4.4;
          setScore({ p1: s1, p2: s2 });
          if (s1 >= 7) {
            over = true;
            playArcadeFx(soundRef.current, 'win');
            finishRef.current({
              won: true,
              score: s1 * 50,
              xpEarned: 50,
              ratingDelta: 18,
              summary: `Won Neon Pong ${s1}–${s2}!`,
            });
          }
        }
      }

      ctx.fillStyle = '#0F172A';
      ctx.fillRect(0, 0, W, H);
      ctx.setLineDash([8, 8]);
      ctx.strokeStyle = 'rgba(255,255,255,0.2)';
      ctx.beginPath();
      ctx.moveTo(W / 2, 0);
      ctx.lineTo(W / 2, H);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = '#38BDF8';
      ctx.fillRect(16, p1y, 12, 72);
      ctx.fillStyle = '#F43F5E';
      ctx.fillRect(W - 28, p2y, 12, 72);

      ctx.fillStyle = '#FDE047';
      ctx.beginPath();
      ctx.arc(bx, by, 8, 0, Math.PI * 2);
      ctx.fill();

      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      canvas.removeEventListener('pointermove', onMove);
    };
  }, [runKey, vsBot]);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between text-xs font-extrabold">
        <div className="flex items-center gap-3 font-mono text-sm font-black tabular-nums">
          <span className="text-[#38BDF8]">P1: {score.p1}/7</span>
          <span>—</span>
          <span className="text-[#F43F5E]">
            {vsBot ? 'BOT' : 'P2'}: {score.p2}/7
          </span>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setVsBot((v) => !v);
              setScore({ p1: 0, p2: 0 });
              setRunKey((k) => k + 1);
            }}
            className="ink-btn rounded-lg bg-[#EEF1FF] px-2.5 py-1 text-xs font-black text-[#11131C]"
          >
            {vsBot ? 'vs Bot' : '2P Local'}
          </button>
          <button
            type="button"
            onClick={() => {
              setScore({ p1: 0, p2: 0 });
              setRunKey((k) => k + 1);
            }}
            className="ink-btn rounded-lg bg-white px-2.5 py-1 text-xs font-black text-[#11131C]"
          >
            Reset
          </button>
        </div>
      </div>

      <canvas
        ref={canvasRef}
        width={540}
        height={300}
        className="w-full touch-none rounded-2xl border-2 border-[#11131C] shadow-[3px_3px_0px_#11131C]"
      />
      <p className="text-center text-xs font-semibold text-[#5E6684] dark:text-[#9CA6C9]">
        P1: Mouse/Touch or W/S · P2 (in 2P Local): Up/Down arrows
      </p>
    </div>
  );
};

/* ============================================================================
 * 11. METEOR DODGE / BRICK SMASH / TURBO DRIFT (Action Canvas Games)
 * ============================================================================ */
const ActionCanvasStage: React.FC<{
  mode: 'dodge' | 'bricks' | 'drift';
  soundEnabled: boolean;
  onFinish: (o: MatchOutcome) => void;
}> = ({ mode, soundEnabled, onFinish }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [score, setScore] = useState(0);
  const [lives, setLives] = useState(3);
  const [runKey, setRunKey] = useState(0);
  const finishRef = useRef(onFinish);
  finishRef.current = onFinish;
  const soundRef = useRef(soundEnabled);
  soundRef.current = soundEnabled;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = 540;
    const H = 330;
    let raf = 0;
    let frame = 0;
    let curScore = 0;
    let curLives = 3;
    let over = false;
    const keys: Record<string, boolean> = {};

    // Mode states
    let px = W / 2;
    let lane = 1; // for drift
    const drops: { x: number; y: number; vy: number; star: boolean }[] = [];
    let ball = { x: W / 2, y: H - 55, vx: 3.5, vy: -3.5 };
    const bricks: { x: number; y: number; w: number; h: number; c: string; alive: boolean }[] = [];
    if (mode === 'bricks') {
      const colors = ['#F43F5E', '#FB923C', '#FDE047', '#48E58B', '#38BDF8'];
      for (let r = 0; r < 5; r += 1) {
        for (let c = 0; c < 8; c += 1) {
          bricks.push({
            x: 24 + c * 62,
            y: 28 + r * 26,
            w: 56,
            h: 18,
            c: colors[r % colors.length],
            alive: true,
          });
        }
      }
    }

    const onKeyDown = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      keys[k] = true;
      if (mode === 'drift') {
        if (k === 'arrowleft' || k === 'a') lane = Math.max(0, lane - 1);
        if (k === 'arrowright' || k === 'd') lane = Math.min(2, lane + 1);
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keys[e.key.toLowerCase()] = false;
    };
    const onPointer = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      const nx = ((e.clientX - rect.left) / rect.width) * W;
      if (mode === 'drift') {
        lane = nx < W / 3 ? 0 : nx < (2 * W) / 3 ? 1 : 2;
      } else {
        px = Math.max(35, Math.min(W - 35, nx));
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    canvas.addEventListener('pointermove', onPointer);
    canvas.addEventListener('pointerdown', onPointer);

    const endRun = (won: boolean, msg: string) => {
      if (over) return;
      over = true;
      playArcadeFx(soundRef.current, won ? 'win' : 'lose');
      finishRef.current({
        won,
        score: curScore,
        xpEarned: 25 + Math.min(70, Math.floor(curScore / 15)),
        ratingDelta: won ? 18 : -8,
        summary: msg,
      });
    };

    const tick = () => {
      frame += 1;
      if (!over) {
        if (mode !== 'drift') {
          if (keys['arrowleft'] || keys['a']) px -= 6;
          if (keys['arrowright'] || keys['d']) px += 6;
          px = Math.max(38, Math.min(W - 38, px));
        }

        if (mode === 'dodge' || mode === 'drift') {
          if (frame % 18 === 0) {
            const xPos =
              mode === 'drift'
                ? [W / 2 - 110, W / 2, W / 2 + 110][Math.floor(Math.random() * 3)]
                : 24 + Math.random() * (W - 48);
            drops.push({
              x: xPos,
              y: -20,
              vy: 3.6 + Math.min(3.5, frame * 0.002),
              star: Math.random() < 0.28,
            });
          }
          if (frame % 25 === 0) {
            curScore += 10;
            setScore(curScore);
          }

          const playerX =
            mode === 'drift' ? [W / 2 - 110, W / 2, W / 2 + 110][lane] : px;
          const playerY = H - 38;

          for (let i = drops.length - 1; i >= 0; i -= 1) {
            const d = drops[i];
            d.y += d.vy;
            if (Math.hypot(d.x - playerX, d.y - playerY) < 26) {
              drops.splice(i, 1);
              if (d.star) {
                curScore += 50;
                setScore(curScore);
                playArcadeFx(soundRef.current, 'click');
              } else {
                curLives -= 1;
                setLives(curLives);
                playArcadeFx(soundRef.current, 'hit');
                if (curLives <= 0) {
                  endRun(curScore >= 300, `Final score: ${curScore} pts`);
                }
              }
              continue;
            }
            if (d.y > H + 30) drops.splice(i, 1);
          }
        } else if (mode === 'bricks') {
          ball.x += ball.vx;
          ball.y += ball.vy;
          if (ball.x < 8 || ball.x > W - 8) ball.vx *= -1;
          if (ball.y < 8) ball.vy *= -1;

          if (ball.y > H - 40 && ball.y < H - 22 && Math.abs(ball.x - px) < 52) {
            ball.vy = -Math.abs(ball.vy);
            ball.vx = ((ball.x - px) / 52) * 5;
            playArcadeFx(soundRef.current, 'click');
          }

          for (const b of bricks) {
            if (
              b.alive &&
              ball.x > b.x &&
              ball.x < b.x + b.w &&
              ball.y > b.y &&
              ball.y < b.y + b.h
            ) {
              b.alive = false;
              ball.vy *= -1;
              curScore += 30;
              setScore(curScore);
              playArcadeFx(soundRef.current, 'hit');
              break;
            }
          }

          if (bricks.every((b) => !b.alive)) {
            endRun(true, `Cleared all bricks! ${curScore} pts`);
          }
          if (ball.y > H + 10) {
            curLives -= 1;
            setLives(curLives);
            if (curLives <= 0) {
              endRun(curScore >= 400, `Brick Smash finished with ${curScore} pts`);
            } else {
              ball = { x: px, y: H - 55, vx: 3.5, vy: -3.5 };
            }
          }
        }
      }

      // Draw
      ctx.fillStyle = mode === 'drift' ? '#1E293B' : '#0F172A';
      ctx.fillRect(0, 0, W, H);

      if (mode === 'drift') {
        ctx.fillStyle = '#334155';
        ctx.fillRect(W / 2 - 170, 0, 340, H);
        ctx.setLineDash([18, 18]);
        ctx.strokeStyle = '#FDE047';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(W / 2 - 55, (frame * 6) % 36 - 36);
        ctx.lineTo(W / 2 - 55, H);
        ctx.moveTo(W / 2 + 55, (frame * 6) % 36 - 36);
        ctx.lineTo(W / 2 + 55, H);
        ctx.stroke();
        ctx.setLineDash([]);

        const carX = [W / 2 - 110, W / 2, W / 2 + 110][lane];
        ctx.fillStyle = '#48E58B';
        ctx.strokeStyle = '#11131C';
        ctx.lineWidth = 3;
        ctx.fillRect(carX - 18, H - 64, 36, 52);
        ctx.strokeRect(carX - 18, H - 64, 36, 52);

        for (const d of drops) {
          ctx.fillStyle = d.star ? '#FDE047' : '#F43F5E';
          ctx.beginPath();
          ctx.arc(d.x, d.y, d.star ? 12 : 16, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (mode === 'dodge') {
        ctx.fillStyle = '#38BDF8';
        ctx.beginPath();
        ctx.arc(px, H - 38, 18, 0, Math.PI * 2);
        ctx.fill();
        for (const d of drops) {
          ctx.fillStyle = d.star ? '#FDE047' : '#F43F5E';
          ctx.beginPath();
          ctx.arc(d.x, d.y, d.star ? 11 : 15, 0, Math.PI * 2);
          ctx.fill();
        }
      } else {
        for (const b of bricks) {
          if (!b.alive) continue;
          ctx.fillStyle = b.c;
          ctx.fillRect(b.x, b.y, b.w, b.h);
        }
        ctx.fillStyle = '#38BDF8';
        ctx.fillRect(px - 46, H - 32, 92, 12);
        ctx.fillStyle = '#FDE047';
        ctx.beginPath();
        ctx.arc(ball.x, ball.y, 8, 0, Math.PI * 2);
        ctx.fill();
      }

      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      canvas.removeEventListener('pointermove', onPointer);
      canvas.removeEventListener('pointerdown', onPointer);
    };
  }, [mode, runKey]);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between text-xs font-extrabold">
        <div className="flex items-center gap-3 font-mono text-sm font-black tabular-nums">
          <span>Score: {score}</span>
          <span className="text-[#F43F5E]">Lives: {'❤'.repeat(Math.max(0, lives))}</span>
        </div>
        <button
          type="button"
          onClick={() => {
            setScore(0);
            setLives(3);
            setRunKey((k) => k + 1);
          }}
          className="ink-btn rounded-lg bg-white px-2.5 py-1 text-xs font-black text-[#11131C]"
        >
          Restart
        </button>
      </div>
      <canvas
        ref={canvasRef}
        width={540}
        height={330}
        className="w-full touch-none rounded-2xl border-2 border-[#11131C] shadow-[3px_3px_0px_#11131C]"
      />
    </div>
  );
};

/* ============================================================================
 * 12. MEMORY FLIP / WORD SCRAMBLE / 2048 POP
 * ============================================================================ */
const MEMORY_ICONS = ['🚀', '♟️', '🛡️', '⚡', '🎯', '🛸', '🏆', '🔥'];

const MemoryFlipStage: React.FC<{
  soundEnabled: boolean;
  onFinish: (o: MatchOutcome) => void;
}> = ({ soundEnabled, onFinish }) => {
  const createCards = () =>
    [...MEMORY_ICONS, ...MEMORY_ICONS]
      .sort(() => Math.random() - 0.5)
      .map((icon, i) => ({ id: i, icon, matched: false }));

  const [cards, setCards] = useState(createCards);
  const [flipped, setFlipped] = useState<number[]>([]);
  const [moves, setMoves] = useState(0);

  const flip = (idx: number) => {
    if (flipped.length === 2 || flipped.includes(idx) || cards[idx].matched) return;
    const nextFlipped = [...flipped, idx];
    setFlipped(nextFlipped);
    playArcadeFx(soundEnabled, 'click');

    if (nextFlipped.length === 2) {
      setMoves((m) => m + 1);
      const [a, b] = nextFlipped;
      if (cards[a].icon === cards[b].icon) {
        const nextCards = cards.map((c, i) =>
          i === a || i === b ? { ...c, matched: true } : c
        );
        setCards(nextCards);
        setFlipped([]);
        playArcadeFx(soundEnabled, 'hit');
        if (nextCards.every((c) => c.matched)) {
          playArcadeFx(soundEnabled, 'win');
          onFinish({
            won: true,
            score: Math.max(100, 420 - moves * 15),
            xpEarned: 45,
            ratingDelta: 15,
            summary: `Matched all 8 pairs in ${moves + 1} flips!`,
          });
        }
      } else {
        window.setTimeout(() => setFlipped([]), 550);
      }
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between text-xs font-extrabold">
        <span className="font-mono text-sm font-black tabular-nums">
          Flips: {moves}
        </span>
        <button
          type="button"
          onClick={() => {
            setCards(createCards());
            setFlipped([]);
            setMoves(0);
          }}
          className="ink-btn rounded-lg bg-white px-2.5 py-1 text-xs font-black text-[#11131C]"
        >
          Shuffle
        </button>
      </div>
      <div className="mx-auto grid max-w-[340px] grid-cols-4 gap-2.5">
        {cards.map((c, idx) => {
          const open = c.matched || flipped.includes(idx);
          return (
            <button
              key={c.id}
              type="button"
              onClick={() => flip(idx)}
              className={`ink-btn flex aspect-square items-center justify-center rounded-2xl text-2xl transition-colors ${
                c.matched
                  ? 'bg-[#48E58B]'
                  : open
                  ? 'bg-[#FDE047]'
                  : 'bg-[#4B55F6] text-white'
              }`}
            >
              {open ? c.icon : '?'}
            </button>
          );
        })}
      </div>
    </div>
  );
};

const WORD_BANK = ['STARSHIP', 'KNIGHT', 'BLASTER', 'SHIELD', 'CHECKMATE', 'GALAXY', 'ROCKET', 'VICTORY'];

const WordScrambleStage: React.FC<{
  soundEnabled: boolean;
  onFinish: (o: MatchOutcome) => void;
}> = ({ soundEnabled, onFinish }) => {
  const [round, setRound] = useState(0);
  const [score, setScore] = useState(0);
  const [guess, setGuess] = useState('');
  const [target, setTarget] = useState(() => WORD_BANK[0]);
  const scrambled = useMemo(
    () =>
      target
        .split('')
        .sort(() => Math.random() - 0.5)
        .join(''),
    [target]
  );

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const correct = guess.trim().toUpperCase() === target;
    const nextScore = score + (correct ? 100 : 0);
    setScore(nextScore);
    playArcadeFx(soundEnabled, correct ? 'hit' : 'lose');
    if (round + 1 >= 5) {
      const won = nextScore >= 300;
      playArcadeFx(soundEnabled, won ? 'win' : 'lose');
      onFinish({
        won,
        score: nextScore,
        xpEarned: 35 + Math.floor(nextScore / 20),
        ratingDelta: won ? 16 : -6,
        summary: `Solved ${nextScore / 100}/5 words!`,
      });
    } else {
      setRound((r) => r + 1);
      setTarget(WORD_BANK[(round + 1 + Math.floor(Math.random() * 3)) % WORD_BANK.length]);
      setGuess('');
    }
  };

  return (
    <div className="mx-auto max-w-md space-y-4 text-center">
      <div className="flex items-center justify-between text-xs font-extrabold">
        <span>Round {round + 1} / 5</span>
        <span className="font-mono text-sm font-black tabular-nums">Score: {score}</span>
      </div>
      <div className="rounded-2xl border-2 border-[#11131C] bg-[#8B5CF6] p-6 text-white shadow-[3px_3px_0px_#11131C]">
        <p className="text-xs font-bold uppercase tracking-wider text-white/80">
          Unscramble this word
        </p>
        <p className="mt-2 font-mono text-3xl font-black tracking-[0.22em] text-[#FDE047]">
          {scrambled}
        </p>
      </div>
      <form onSubmit={submit} className="flex gap-2">
        <input
          type="text"
          value={guess}
          onChange={(e) => setGuess(e.target.value)}
          placeholder="Type answer..."
          className="flex-1 rounded-xl border-2 border-[#11131C] bg-white px-3 py-2 font-mono text-sm font-black uppercase text-[#11131C]"
        />
        <button
          type="submit"
          className="ink-btn rounded-xl bg-[#48E58B] px-4 py-2 text-xs font-black text-[#11131C]"
        >
          Submit
        </button>
      </form>
    </div>
  );
};

const Puzzle2048Stage: React.FC<{
  soundEnabled: boolean;
  onFinish: (o: MatchOutcome) => void;
}> = ({ soundEnabled, onFinish }) => {
  const spawn = (b: number[][]) => {
    const empty: [number, number][] = [];
    for (let r = 0; r < 4; r += 1) {
      for (let c = 0; c < 4; c += 1) {
        if (b[r][c] === 0) empty.push([r, c]);
      }
    }
    if (empty.length === 0) return b;
    const [r, c] = empty[Math.floor(Math.random() * empty.length)];
    const next = b.map((row) => row.slice());
    next[r][c] = Math.random() < 0.9 ? 2 : 4;
    return next;
  };

  const initGrid = () => spawn(spawn(Array.from({ length: 4 }, () => [0, 0, 0, 0])));
  const [grid, setGrid] = useState<number[][]>(initGrid);
  const [score, setScore] = useState(0);

  const slideRow = (row: number[]) => {
    const nums = row.filter((n) => n > 0);
    let gained = 0;
    for (let i = 0; i < nums.length - 1; i += 1) {
      if (nums[i] === nums[i + 1]) {
        nums[i] *= 2;
        gained += nums[i];
        nums.splice(i + 1, 1);
      }
    }
    while (nums.length < 4) nums.push(0);
    return { nums, gained };
  };

  const move = useCallback(
    (dir: 'left' | 'right' | 'up' | 'down') => {
      let moved = false;
      let totalGain = 0;
      let next = grid.map((r) => r.slice());

      if (dir === 'left' || dir === 'right') {
        next = next.map((row) => {
          const ordered = dir === 'right' ? [...row].reverse() : row;
          const res = slideRow(ordered);
          totalGain += res.gained;
          const finalRow = dir === 'right' ? res.nums.reverse() : res.nums;
          if (finalRow.some((v, idx) => v !== row[idx])) moved = true;
          return finalRow;
        });
      } else {
        for (let c = 0; c < 4; c += 1) {
          const col = [next[0][c], next[1][c], next[2][c], next[3][c]];
          const ordered = dir === 'down' ? [...col].reverse() : col;
          const res = slideRow(ordered);
          totalGain += res.gained;
          const finalCol = dir === 'down' ? res.nums.reverse() : res.nums;
          for (let r = 0; r < 4; r += 1) {
            if (next[r][c] !== finalCol[r]) moved = true;
            next[r][c] = finalCol[r];
          }
        }
      }

      if (!moved) return;
      next = spawn(next);
      const updatedScore = score + totalGain;
      setGrid(next);
      setScore(updatedScore);
      playArcadeFx(soundEnabled, totalGain > 0 ? 'hit' : 'click');

      if (next.flat().includes(2048)) {
        playArcadeFx(soundEnabled, 'win');
        onFinish({
          won: true,
          score: updatedScore,
          xpEarned: 120,
          ratingDelta: 30,
          summary: `Built the 2048 tile! (${updatedScore} pts)`,
        });
      }
    },
    [grid, onFinish, score, soundEnabled]
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key === 'a') move('left');
      if (e.key === 'ArrowRight' || e.key === 'd') move('right');
      if (e.key === 'ArrowUp' || e.key === 'w') move('up');
      if (e.key === 'ArrowDown' || e.key === 's') move('down');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [move]);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between text-xs font-extrabold">
        <span className="font-mono text-sm font-black tabular-nums">Score: {score}</span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              onFinish({
                won: score >= 500,
                score,
                xpEarned: 20 + Math.floor(score / 40),
                ratingDelta: score >= 500 ? 14 : 0,
                summary: `Banked 2048 Pop score: ${score}`,
              });
            }}
            className="ink-btn rounded-lg bg-[#48E58B] px-2.5 py-1 text-xs font-black text-[#11131C]"
          >
            Save Score
          </button>
          <button
            type="button"
            onClick={() => {
              setGrid(initGrid());
              setScore(0);
            }}
            className="ink-btn rounded-lg bg-white px-2.5 py-1 text-xs font-black text-[#11131C]"
          >
            Reset
          </button>
        </div>
      </div>

      <div className="mx-auto grid max-w-[300px] grid-cols-4 gap-2 rounded-2xl border-2 border-[#11131C] bg-[#334155] p-2.5">
        {grid.flat().map((n, i) => (
          <div
            key={i}
            className={`flex aspect-square items-center justify-center rounded-xl border-2 border-[#11131C] font-mono text-lg font-black tabular-nums ${
              n === 0
                ? 'bg-[#1E293B] text-transparent'
                : n <= 4
                ? 'bg-[#FEF08A] text-[#11131C]'
                : n <= 32
                ? 'bg-[#FB923C] text-[#11131C]'
                : 'bg-[#F43F5E] text-white'
            }`}
          >
            {n || '.'}
          </div>
        ))}
      </div>

      <div className="flex items-center justify-center gap-2">
        <button type="button" onClick={() => move('left')} className="ink-btn rounded-lg bg-white px-3 py-1 text-xs font-black text-[#11131C]">◀</button>
        <button type="button" onClick={() => move('up')} className="ink-btn rounded-lg bg-white px-3 py-1 text-xs font-black text-[#11131C]">▲</button>
        <button type="button" onClick={() => move('down')} className="ink-btn rounded-lg bg-white px-3 py-1 text-xs font-black text-[#11131C]">▼</button>
        <button type="button" onClick={() => move('right')} className="ink-btn rounded-lg bg-white px-3 py-1 text-xs font-black text-[#11131C]">▶</button>
      </div>
    </div>
  );
};

/* ============================================================================
 * MODAL WRAPPER + FRIEND CHALLENGE INVITE
 * ============================================================================ */
export const GamePlayModal: React.FC<GamePlayModalProps> = ({
  game,
  rating,
  soundEnabled,
  friends = [],
  onInviteFriend,
  onToggleSound,
  onMatchFinished,
  onClose,
}) => {
  const [lastOutcome, setLastOutcome] = useState<MatchOutcome | null>(null);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [invitedUids, setInvitedUids] = useState<string[]>([]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const handleFinish = useCallback(
    (outcome: MatchOutcome) => {
      setLastOutcome(outcome);
      onMatchFinished(outcome);
    },
    [onMatchFinished]
  );

  const renderStage = () => {
    switch (game.id) {
      case 'astro':
        return <AstroBlasterStage soundEnabled={soundEnabled} onFinish={handleFinish} />;
      case 'tanks':
        return <TankClashStage soundEnabled={soundEnabled} onFinish={handleFinish} />;
      case 'blitz':
        return <TargetBlitzStage soundEnabled={soundEnabled} onFinish={handleFinish} />;
      case 'snake':
        return <SnakeArenaStage soundEnabled={soundEnabled} onFinish={handleFinish} />;
      case 'pong':
        return <NeonPongStage soundEnabled={soundEnabled} onFinish={handleFinish} />;
      case 'dodge':
      case 'bricks':
      case 'drift':
        return (
          <ActionCanvasStage
            mode={game.id}
            soundEnabled={soundEnabled}
            onFinish={handleFinish}
          />
        );
      case 'chess':
        return <GrandChessStage soundEnabled={soundEnabled} onFinish={handleFinish} />;
      case 'connect4':
        return <ConnectFourStage soundEnabled={soundEnabled} onFinish={handleFinish} />;
      case 'checkers':
        return <CheckersStage soundEnabled={soundEnabled} onFinish={handleFinish} />;
      case 'tictactoe':
        return <TicTacToeStage soundEnabled={soundEnabled} onFinish={handleFinish} />;
      case 'battleship':
        return <BattleshipStage soundEnabled={soundEnabled} onFinish={handleFinish} />;
      case 'memory':
        return <MemoryFlipStage soundEnabled={soundEnabled} onFinish={handleFinish} />;
      case 'word':
        return <WordScrambleStage soundEnabled={soundEnabled} onFinish={handleFinish} />;
      case 'puzzle2048':
        return <Puzzle2048Stage soundEnabled={soundEnabled} onFinish={handleFinish} />;
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3 backdrop-blur-xs sm:p-5"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={game.title}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="ink-card flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-3xl bg-[#EEF1FF] text-[#11131C] dark:bg-[#161928] dark:text-[#F1F4FF]"
      >
        {/* Top Modal Header */}
        <div className="flex shrink-0 items-center justify-between gap-3 border-b-2 border-[#11131C] bg-white px-4 py-3 dark:border-[#323958] dark:bg-[#1D2238] sm:px-5">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border-2 border-[#11131C] bg-gradient-to-br ${game.gradientClass} text-white shadow-[2px_2px_0px_#11131C]`}
            >
              {game.section === 'shooters' ? (
                <Swords className="h-5 w-5" />
              ) : (
                <Crown className="h-5 w-5" />
              )}
            </div>
            <div className="min-w-0">
              <h2 className="truncate font-display text-base font-black sm:text-lg">
                {game.title}
              </h2>
              <p className="truncate text-xs font-semibold text-[#5E6684] dark:text-[#9CA6C9]">
                {game.modeTag} · {game.playersOnline} online
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="hidden items-center gap-1 rounded-xl border-2 border-[#11131C] bg-[#FDE047] px-2.5 py-1 font-mono text-xs font-black text-[#11131C] tabular-nums sm:flex">
              <Trophy className="h-3.5 w-3.5" />
              <span>{rating} ELO</span>
            </div>

            {onInviteFriend && friends.length > 0 && (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setInviteOpen((v) => !v)}
                  className="ink-btn inline-flex items-center gap-1.5 rounded-xl bg-[#48E58B] px-2.5 py-1.5 text-xs font-black text-[#11131C]"
                >
                  <UserPlus className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Invite Friend</span>
                </button>
                {inviteOpen && (
                  <div className="ink-card absolute right-0 z-30 mt-2 w-60 rounded-2xl bg-white p-2 text-[#11131C] dark:bg-[#1A1F33] dark:text-white">
                    <p className="px-2 py-1 text-[11px] font-black text-[#5E6684] dark:text-[#9CA6C9]">
                      Challenge via DM
                    </p>
                    <div className="max-h-48 space-y-1 overflow-y-auto">
                      {friends.map((fr) => {
                        const sent = invitedUids.includes(fr.uid);
                        return (
                          <button
                            key={fr.uid}
                            type="button"
                            disabled={sent}
                            onClick={() => {
                              onInviteFriend(fr.uid, game);
                              setInvitedUids((prev) => [...prev, fr.uid]);
                            }}
                            className="flex w-full items-center justify-between gap-2 rounded-xl px-2 py-1.5 text-left text-xs font-bold hover:bg-[#EEF1FF] dark:hover:bg-[#232842]"
                          >
                            <span className="truncate">{fr.displayName}</span>
                            {sent ? (
                              <span className="inline-flex items-center gap-0.5 text-[#10B981]">
                                <Check className="h-3.5 w-3.5" /> Sent
                              </span>
                            ) : (
                              <Send className="h-3.5 w-3.5 text-[#4B55F6]" />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}

            <button
              type="button"
              onClick={onToggleSound}
              aria-label={soundEnabled ? 'Mute sound' : 'Enable sound'}
              className="ink-btn flex h-9 w-9 items-center justify-center rounded-xl bg-white text-[#11131C] dark:bg-[#232842] dark:text-white"
            >
              {soundEnabled ? (
                <Volume2 className="h-4 w-4" />
              ) : (
                <VolumeX className="h-4 w-4" />
              )}
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close game"
              className="ink-btn flex h-9 w-9 items-center justify-center rounded-xl bg-[#F43F5E] text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Game Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5">
          {renderStage()}

          {lastOutcome && (
            <div
              className={`mt-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border-2 border-[#11131C] px-4 py-2.5 text-xs font-extrabold shadow-[2px_2px_0px_#11131C] ${
                lastOutcome.won
                  ? 'bg-[#48E58B] text-[#11131C]'
                  : lastOutcome.draw
                  ? 'bg-[#FEF08A] text-[#11131C]'
                  : 'bg-[#FDA4AF] text-[#11131C]'
              }`}
            >
              <div className="flex items-center gap-2">
                {lastOutcome.won ? (
                  <Sparkles className="h-4 w-4" />
                ) : (
                  <Shield className="h-4 w-4" />
                )}
                <span>{lastOutcome.summary}</span>
              </div>
              <div className="flex items-center gap-3 font-mono font-black tabular-nums">
                <span>+{lastOutcome.xpEarned} XP</span>
                <span>
                  {lastOutcome.ratingDelta >= 0 ? '+' : ''}
                  {lastOutcome.ratingDelta} ELO
                </span>
              </div>
            </div>
          )}

          <div className="mt-4 rounded-2xl border-2 border-[#11131C]/15 bg-white/80 px-4 py-2.5 text-xs font-semibold text-[#3C435E] dark:border-white/10 dark:bg-[#1D2238] dark:text-[#CBD3F2]">
            <span className="inline-flex items-center gap-1 font-black text-[#11131C] dark:text-[#FDE047]">
              <Flame className="h-3.5 w-3.5" /> Controls:
            </span>{' '}
            {game.rules}
          </div>
        </div>
      </div>
    </div>
  );
};
