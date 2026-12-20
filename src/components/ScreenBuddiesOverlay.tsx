import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Heart, LocateFixed, X } from 'lucide-react';
import { getScreenBuddyById, ScreenBuddyItem } from '../utils/screenBuddies';
import {
  BuddyEyePose,
  BuddyMotionPose,
  PixelBuddySprite,
} from './PixelBuddySprite';

interface ScreenBuddiesOverlayProps {
  activeBuddyIds: string[];
  onDeactivateBuddy?: (buddyId: string) => void;
}

type BuddyAiState = 'walk' | 'idle' | 'sit' | 'hop' | 'dragged';

interface BuddyEntity {
  id: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  targetX: number;
  targetY: number;
  facing: 'right' | 'left';
  aiState: BuddyAiState;
  stateTimerMs: number;
  stepPhase: number;
  stepTimerMs: number;
  breathe: boolean;
  breatheTimerMs: number;
  eyePose: BuddyEyePose;
  blinkTimerMs: number;
  blinkDurationMs: number;
  lookTimerMs: number;
  hopOffsetY: number;
  hopVy: number;
  heartTimerMs: number;
}

const BUDDY_SIZE = 72;

function pick2DRoamTarget(
  vw: number,
  vh: number,
  currentX: number,
  currentY: number
): { targetX: number; targetY: number } {
  const minX = 76;
  const maxX = Math.max(minX + 60, vw - BUDDY_SIZE - 24);
  const minY = 80;
  const maxY = Math.max(minY + 60, vh - BUDDY_SIZE - 28);

  // Pick a varied 2D point across the viewport (up, down, left, right, center)
  for (let attempt = 0; attempt < 4; attempt++) {
    const candidateX = minX + Math.random() * (maxX - minX);
    const candidateY = minY + Math.random() * (maxY - minY);
    const dist = Math.hypot(candidateX - currentX, candidateY - currentY);
    if (dist >= 110 || attempt === 3) {
      return { targetX: candidateX, targetY: candidateY };
    }
  }
  return {
    targetX: minX + Math.random() * (maxX - minX),
    targetY: minY + Math.random() * (maxY - minY),
  };
}

function steerEntityToward(ent: BuddyEntity, speed: number): void {
  const dx = ent.targetX - ent.x;
  const dy = ent.targetY - ent.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 1) {
    ent.vx = speed;
    ent.vy = 0;
    return;
  }
  ent.vx = (dx / dist) * speed;
  ent.vy = (dy / dist) * speed;
  if (Math.abs(ent.vx) > 4) {
    ent.facing = ent.vx >= 0 ? 'right' : 'left';
  }
}

function createInitialEntity(id: string, index: number): BuddyEntity {
  const vw = typeof window !== 'undefined' ? window.innerWidth : 1200;
  const vh = typeof window !== 'undefined' ? window.innerHeight : 760;
  const startX = Math.max(
    80,
    Math.min(vw - 110, vw * (0.28 + ((index * 0.19) % 0.44)))
  );
  const startY = Math.max(
    90,
    Math.min(vh - 110, vh * (0.3 + ((index * 0.17) % 0.4)))
  );
  const { targetX, targetY } = pick2DRoamTarget(vw, vh, startX, startY);
  const ent: BuddyEntity = {
    id,
    x: startX,
    y: startY,
    vx: 0,
    vy: 0,
    targetX,
    targetY,
    facing: targetX >= startX ? 'right' : 'left',
    aiState: 'walk',
    stateTimerMs: 2800 + index * 650,
    stepPhase: 0,
    stepTimerMs: 0,
    breathe: false,
    breatheTimerMs: 0,
    eyePose: 'center',
    blinkTimerMs: 1800 + index * 650,
    blinkDurationMs: 0,
    lookTimerMs: 1200,
    hopOffsetY: 0,
    hopVy: 0,
    heartTimerMs: 0,
  };
  steerEntityToward(ent, 54 + (index % 3) * 8);
  return ent;
}

export const ScreenBuddiesOverlay: React.FC<ScreenBuddiesOverlayProps> = ({
  activeBuddyIds,
  onDeactivateBuddy,
}) => {
  const buddies = useMemo(
    () =>
      activeBuddyIds
        .map((id) => getScreenBuddyById(id))
        .filter((item): item is ScreenBuddyItem => Boolean(item)),
    [activeBuddyIds]
  );

  const entitiesRef = useRef<Map<string, BuddyEntity>>(new Map());
  const dragRef = useRef<{
    id: string;
    offsetX: number;
    offsetY: number;
    moved: boolean;
  } | null>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [, setRenderTick] = useState(0);

  // Sync entity map with activeBuddyIds
  useEffect(() => {
    const map = entitiesRef.current;
    const activeSet = new Set(buddies.map((b) => b.id));
    for (const key of Array.from(map.keys())) {
      if (!activeSet.has(key)) map.delete(key);
    }
    buddies.forEach((b, idx) => {
      if (!map.has(b.id)) {
        map.set(b.id, createInitialEntity(b.id, idx));
      }
    });
    setRenderTick((t) => (t + 1) % 100000);
  }, [buddies]);

  // Main animation & 2D roaming loop
  useEffect(() => {
    if (buddies.length === 0) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    let rafId = 0;
    let lastTime = performance.now();
    let uiAccMs = 0;

    const tick = (now: number) => {
      const dt = Math.min(64, Math.max(8, now - lastTime));
      lastTime = now;

      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const minX = 76;
      const maxX = Math.max(minX + 40, vw - BUDDY_SIZE - 24);
      const minY = 80;
      const maxY = Math.max(minY + 40, vh - BUDDY_SIZE - 28);

      entitiesRef.current.forEach((ent) => {
        if (ent.heartTimerMs > 0) {
          ent.heartTimerMs = Math.max(0, ent.heartTimerMs - dt);
        }

        // Breathing cycle (~620ms)
        ent.breatheTimerMs += dt;
        if (ent.breatheTimerMs >= 620) {
          ent.breatheTimerMs = 0;
          ent.breathe = !ent.breathe;
        }

        // Blinking & eye glancing
        if (ent.aiState === 'hop' || ent.heartTimerMs > 0) {
          ent.eyePose = 'happy';
        } else if (ent.blinkDurationMs > 0) {
          ent.blinkDurationMs = Math.max(0, ent.blinkDurationMs - dt);
          ent.eyePose = 'blink';
        } else {
          ent.blinkTimerMs -= dt;
          if (ent.blinkTimerMs <= 0) {
            ent.blinkDurationMs = 160;
            ent.blinkTimerMs = 2400 + Math.random() * 2600;
            ent.eyePose = 'blink';
          } else {
            ent.lookTimerMs -= dt;
            if (ent.lookTimerMs <= 0) {
              ent.lookTimerMs = 950 + Math.random() * 1400;
              if (ent.aiState === 'walk') {
                ent.eyePose = Math.random() < 0.72 ? 'right' : 'center';
              } else {
                const dirs: BuddyEyePose[] = ['left', 'center', 'right'];
                ent.eyePose = dirs[Math.floor(Math.random() * dirs.length)];
              }
            }
          }
        }

        if (ent.aiState === 'dragged') {
          ent.stepTimerMs += dt;
          if (ent.stepTimerMs >= 110) {
            ent.stepTimerMs = 0;
            ent.stepPhase = (ent.stepPhase + 1) % 4;
          }
          return;
        }

        if (prefersReducedMotion) return;

        // Hop physics
        if (ent.aiState === 'hop') {
          ent.hopOffsetY += (ent.hopVy * dt) / 1000;
          ent.hopVy += (520 * dt) / 1000;
          if (ent.hopOffsetY >= 0) {
            ent.hopOffsetY = 0;
            ent.hopVy = 0;
            ent.aiState = 'idle';
            ent.stateTimerMs = 1100 + Math.random() * 1100;
          }
          return;
        }

        // 2D Walk movement & leg cycle
        if (ent.aiState === 'walk') {
          ent.x += (ent.vx * dt) / 1000;
          ent.y += (ent.vy * dt) / 1000;

          if (ent.x <= minX) {
            ent.x = minX;
            ent.vx = Math.abs(ent.vx);
            ent.facing = 'right';
          } else if (ent.x >= maxX) {
            ent.x = maxX;
            ent.vx = -Math.abs(ent.vx);
            ent.facing = 'left';
          }

          if (ent.y <= minY) {
            ent.y = minY;
            ent.vy = Math.abs(ent.vy);
          } else if (ent.y >= maxY) {
            ent.y = maxY;
            ent.vy = -Math.abs(ent.vy);
          }

          ent.stepTimerMs += dt;
          if (ent.stepTimerMs >= 165) {
            ent.stepTimerMs = 0;
            ent.stepPhase = (ent.stepPhase + 1) % 4;
          }

          // Pick a fresh 2D waypoint or pause when arriving near target
          const distToTarget = Math.hypot(ent.targetX - ent.x, ent.targetY - ent.y);
          if (distToTarget <= 18) {
            if (Math.random() < 0.45) {
              const next = pick2DRoamTarget(vw, vh, ent.x, ent.y);
              ent.targetX = next.targetX;
              ent.targetY = next.targetY;
              steerEntityToward(ent, 48 + Math.random() * 26);
              ent.stateTimerMs = 2400 + Math.random() * 2600;
            } else {
              ent.stateTimerMs = 0;
            }
          }
        }

        // State transitions
        ent.stateTimerMs -= dt;
        if (ent.stateTimerMs <= 0) {
          const r = Math.random();
          if (ent.aiState === 'walk') {
            if (r < 0.55) {
              ent.aiState = 'idle';
              ent.stateTimerMs = 1400 + Math.random() * 1400;
            } else if (r < 0.88) {
              ent.aiState = 'sit';
              ent.stateTimerMs = 1600 + Math.random() * 1500;
            } else {
              ent.aiState = 'hop';
              ent.hopOffsetY = -1;
              ent.hopVy = -160;
            }
          } else {
            // Walk freely in any 2D direction (up, down, left, right, diagonal)
            ent.aiState = 'walk';
            const next = pick2DRoamTarget(vw, vh, ent.x, ent.y);
            ent.targetX = next.targetX;
            ent.targetY = next.targetY;
            steerEntityToward(ent, 48 + Math.random() * 28);
            ent.stateTimerMs = 2800 + Math.random() * 3400;
          }
        }
      });

      uiAccMs += dt;
      if (uiAccMs >= 45) {
        uiAccMs = 0;
        setRenderTick((t) => (t + 1) % 100000);
      }
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [buddies.length]);

  // Global pointer listeners for smooth dragging
  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      const drag = dragRef.current;
      if (!drag) return;
      const ent = entitiesRef.current.get(drag.id);
      if (!ent) return;
      drag.moved = true;
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      ent.x = Math.max(12, Math.min(vw - BUDDY_SIZE - 12, e.clientX - drag.offsetX));
      ent.y = Math.max(16, Math.min(vh - BUDDY_SIZE - 16, e.clientY - drag.offsetY));
      setRenderTick((t) => (t + 1) % 100000);
    };

    const onUp = () => {
      const drag = dragRef.current;
      if (!drag) return;
      const ent = entitiesRef.current.get(drag.id);
      if (ent) {
        if (!drag.moved) {
          // Click / pat -> happy hop!
          ent.aiState = 'hop';
          ent.hopOffsetY = -1;
          ent.hopVy = -185;
          ent.heartTimerMs = 1300;
        } else {
          ent.aiState = 'idle';
          ent.stateTimerMs = 1200;
        }
      }
      dragRef.current = null;
      setRenderTick((t) => (t + 1) % 100000);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
  }, []);

  if (buddies.length === 0) return null;

  return (
    <div
      aria-hidden="false"
      className="pointer-events-none fixed inset-0 z-40 overflow-hidden"
    >
      {buddies.map((buddy) => {
        const ent = entitiesRef.current.get(buddy.id);
        if (!ent) return null;

        let pose: BuddyMotionPose = 'stand';
        if (ent.aiState === 'hop') pose = 'hop';
        else if (ent.aiState === 'sit') pose = 'sit';
        else if (ent.aiState === 'walk' || ent.aiState === 'dragged') {
          pose =
            ent.stepPhase === 0
              ? 'walkA'
              : ent.stepPhase === 2
              ? 'walkB'
              : 'stand';
        }

        const isHovered = hoveredId === buddy.id;

        return (
          <div
            key={buddy.id}
            onMouseEnter={() => setHoveredId(buddy.id)}
            onMouseLeave={() =>
              setHoveredId((cur) => (cur === buddy.id ? null : cur))
            }
            style={{
              transform: `translate3d(${Math.round(ent.x)}px, ${Math.round(
                ent.y + ent.hopOffsetY
              )}px, 0)`,
              width: BUDDY_SIZE,
              height: BUDDY_SIZE,
            }}
            className="pointer-events-auto absolute top-0 left-0 select-none"
          >
            {/* Floating Pixel Heart when patted */}
            {ent.heartTimerMs > 0 && (
              <div className="pointer-events-none absolute -top-5 left-1/2 -translate-x-1/2 animate-bounce text-sm font-black text-[#F43F5E] drop-shadow-[0_1px_0_#11131C]">
                ♥
              </div>
            )}

            {/* Compact Hover Control Bar */}
            {isHovered && ent.aiState !== 'dragged' && (
              <div className="absolute -top-8 left-1/2 z-10 flex -translate-x-1/2 items-center gap-1 rounded-xl border-2 border-[#11131C] bg-white/95 px-1.5 py-0.5 shadow-[2px_2px_0px_#11131C] dark:border-[#353D5E] dark:bg-[#1A1F33]">
                <button
                  type="button"
                  title={`Pet ${buddy.name}`}
                  aria-label={`Pet ${buddy.name}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    ent.aiState = 'hop';
                    ent.hopOffsetY = -1;
                    ent.hopVy = -185;
                    ent.heartTimerMs = 1400;
                  }}
                  className="flex h-5 w-5 items-center justify-center rounded-md text-[#F43F5E] hover:bg-[#FFE4E8]"
                >
                  <Heart className="h-3 w-3 fill-current" />
                </button>
                <button
                  type="button"
                  title="Move to center"
                  aria-label={`Move ${buddy.name} to center`}
                  onClick={(e) => {
                    e.stopPropagation();
                    ent.x = window.innerWidth * 0.5 - BUDDY_SIZE / 2;
                    ent.y = window.innerHeight * 0.55 - BUDDY_SIZE / 2;
                    ent.aiState = 'hop';
                    ent.hopOffsetY = -1;
                    ent.hopVy = -170;
                  }}
                  className="flex h-5 w-5 items-center justify-center rounded-md text-[#4B55F6] hover:bg-[#EEF1FF] dark:text-[#8B95FF]"
                >
                  <LocateFixed className="h-3 w-3" />
                </button>
                {onDeactivateBuddy && (
                  <button
                    type="button"
                    title={`Hide ${buddy.name}`}
                    aria-label={`Hide ${buddy.name}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      onDeactivateBuddy(buddy.id);
                    }}
                    className="flex h-5 w-5 items-center justify-center rounded-md text-[#5E6684] hover:bg-[#F1F5F9] hover:text-[#11131C] dark:text-[#9CA6C9]"
                  >
                    <X className="h-3 w-3" />
                  </button>
                )}
              </div>
            )}

            {/* Draggable & Clickable Pixel Buddy Sprite */}
            <div
              role="button"
              tabIndex={0}
              aria-label={`${buddy.name} screen buddy — drag or click`}
              onPointerDown={(e) => {
                e.preventDefault();
                e.stopPropagation();
                ent.aiState = 'dragged';
                ent.hopOffsetY = 0;
                dragRef.current = {
                  id: buddy.id,
                  offsetX: e.clientX - ent.x,
                  offsetY: e.clientY - ent.y,
                  moved: false,
                };
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  ent.aiState = 'hop';
                  ent.hopOffsetY = -1;
                  ent.hopVy = -185;
                  ent.heartTimerMs = 1300;
                }
              }}
              className={`flex h-full w-full items-center justify-center transition-transform ${
                ent.aiState === 'dragged'
                  ? 'scale-110 cursor-grabbing'
                  : 'cursor-grab hover:scale-105'
              }`}
            >
              <PixelBuddySprite
                buddy={buddy}
                pose={pose}
                eyePose={ent.eyePose}
                breathe={ent.breathe}
                facing={ent.facing}
                size={BUDDY_SIZE}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
};
