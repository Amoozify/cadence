import React, { useEffect, useRef, useState } from 'react';
import { ArcadeGameItem } from '../lib/gamesCatalog';
import { STRIKE_ZONE_ASSETS } from '../lib/strikeZoneConfig';
import { DUSTDOWN_COVER_IMAGE } from '../lib/dustdownConfig';

interface GameTrailerCanvasProps {
  gameId: ArcadeGameItem['id'];
  paused: boolean;
}

interface Tracer {
  x: number;
  y: number;
  vx: number;
  vy: number;
  len: number;
  color: string;
}

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  color: string;
}

export const GameTrailerCanvas: React.FC<GameTrailerCanvasProps> = ({
  gameId,
  paused,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pausedRef = useRef(paused);
  const isDustdown = gameId === 'dustdown';
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [gameId]);

  useEffect(() => {
    pausedRef.current = paused;
  }, [paused]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let width = 1280;
    let height = 720;
    let lastTs = performance.now();
    let tracerTimer = 0;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = Math.max(320, Math.round(rect.width));
      height = Math.max(240, Math.round(rect.height));
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    const tracers: Tracer[] = [];
    const sparks: Spark[] = Array.from({ length: 42 }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      vx: isDustdown ? 28 + Math.random() * 44 : -18 - Math.random() * 35,
      vy: isDustdown ? -6 + Math.random() * 14 : -25 - Math.random() * 45,
      size: isDustdown ? 2 + Math.random() * 3.2 : 1.5 + Math.random() * 2.8,
      alpha: 0.25 + Math.random() * 0.5,
      color: isDustdown
        ? Math.random() > 0.45
          ? '#F5C76E'
          : '#E5CFA3'
        : Math.random() > 0.35
        ? '#FDE047'
        : '#FB923C',
    }));

    const tick = (ts: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
      lastTs = ts;

      if (!pausedRef.current) {
        tracerTimer -= dt;
        if (tracerTimer <= 0) {
          tracerTimer = isDustdown ? 0.55 + Math.random() * 0.75 : 0.28 + Math.random() * 0.45;
          const fromRight = Math.random() > 0.45;
          const y = height * (0.28 + Math.random() * 0.46);
          const ang = fromRight
            ? Math.PI + (Math.random() - 0.5) * 0.16
            : (Math.random() - 0.5) * 0.16;
          const speed = 1350 + Math.random() * 420;
          tracers.push({
            x: fromRight ? width + 60 : -60,
            y,
            vx: Math.cos(ang) * speed,
            vy: Math.sin(ang) * speed,
            len: 95 + Math.random() * 85,
            color: isDustdown ? '#FFE066' : Math.random() > 0.25 ? '#FDE047' : '#7DD3FC',
          });
        }

        for (let i = tracers.length - 1; i >= 0; i -= 1) {
          const t = tracers[i];
          t.x += t.vx * dt;
          t.y += t.vy * dt;
          if (t.x < -220 || t.x > width + 220) {
            tracers.splice(i, 1);
          }
        }

        for (const s of sparks) {
          s.x += s.vx * dt;
          s.y += s.vy * dt;
          if (isDustdown) {
            if (s.x > width + 12) {
              s.x = -12;
              s.y = Math.random() * height;
            }
          } else if (s.y < -10 || s.x < -10) {
            s.x = width * (0.35 + Math.random() * 0.7);
            s.y = height + 10;
          }
        }
      }

      ctx.clearRect(0, 0, width, height);

      // Ambient drifting ember sparks / desert dust motes
      for (const s of sparks) {
        ctx.globalAlpha = s.alpha;
        ctx.fillStyle = s.color;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // High-velocity golden tracer streaks
      for (const t of tracers) {
        const mag = Math.hypot(t.vx, t.vy) || 1;
        const dx = (t.vx / mag) * t.len;
        const dy = (t.vy / mag) * t.len;
        const grad = ctx.createLinearGradient(t.x - dx, t.y - dy, t.x, t.y);
        grad.addColorStop(0, 'rgba(253,224,71,0)');
        grad.addColorStop(1, t.color);
        ctx.strokeStyle = grad;
        ctx.lineWidth = 3.2;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(t.x - dx, t.y - dy);
        ctx.lineTo(t.x, t.y);
        ctx.stroke();
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, [isDustdown]);

  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 overflow-hidden ${
        isDustdown ? 'bg-[#2e5f76]' : 'bg-[#090B12]'
      }`}
    >
      {!imgFailed && (
        <img
          src={isDustdown ? DUSTDOWN_COVER_IMAGE : STRIKE_ZONE_ASSETS.heroBanner}
          alt=""
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className={`h-full w-full object-cover ${
            isDustdown ? 'object-[70%_28%]' : 'object-center'
          } transition-transform duration-[16000ms] ease-linear ${
            paused ? 'scale-100' : 'scale-105'
          }`}
        />
      )}
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" />
    </div>
  );
};
