import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Crosshair,
  RotateCcw,
  Shield,
  Skull,
  Trophy,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import {
  ARENA_HEIGHT,
  ARENA_OBSTACLES,
  ARENA_SPAWN_POINTS,
  ARENA_WIDTH,
  ArenaObstacle,
  MATCH_DURATION_SEC,
  PICKUP_SPAWN_NODES,
  PLAYER_RADIUS,
  STRIKE_ZONE_ASSETS,
  StrikeZoneActivePickup,
  StrikeZoneCharacterId,
  StrikeZoneKillFeedEntry,
  StrikeZoneLiveFighter,
  StrikeZoneLobbyMember,
  StrikeZoneMatchSummary,
  TARGET_SCORE_LIMIT,
  getCharacterDef,
} from '../lib/strikeZoneConfig';
import { strikeZoneAudio } from '../lib/strikeZoneAudio';
import {
  PlayerHitPacket,
  PlayerStatePacket,
  StrikeZoneNetClient,
  WeaponFirePacket,
} from '../lib/strikeZoneNet';

interface StrikeZoneArenaProps {
  roomCode: string;
  selfMember: StrikeZoneLobbyMember;
  lobbyMembers: StrikeZoneLobbyMember[];
  netClient: StrikeZoneNetClient | null;
  botsEnabled: boolean;
  soundEnabled: boolean;
  isHost: boolean;
  onToggleSound: () => void;
  onExitToLobby: () => void;
  onMatchEnd: (summary: StrikeZoneMatchSummary) => void;
}

interface Bullet {
  id: string;
  ownerUid: string;
  characterId: StrikeZoneCharacterId;
  x: number;
  y: number;
  prevX: number;
  prevY: number;
  vx: number;
  vy: number;
  damage: number;
  remaining: number;
  color: string;
  isRemote: boolean;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
  gravity?: number;
  isSmoke?: boolean;
}

interface ShellCasing {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  vrot: number;
  life: number;
}

interface FloatingText {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
  scale: number;
}

interface AfterImage {
  x: number;
  y: number;
  angle: number;
  color: string;
  life: number;
}

const BOT_PROFILES: Array<{
  uid: string;
  displayName: string;
  username: string;
  characterId: StrikeZoneCharacterId;
}> = [
  { uid: 'bot_alpha', displayName: 'Atlas BOT', username: 'atlas', characterId: 'titan' },
  { uid: 'bot_bravo', displayName: 'Nova BOT', username: 'nova', characterId: 'phantom' },
  { uid: 'bot_charlie', displayName: 'Sniper BOT', username: 'kestrel', characterId: 'valkyrie' },
];

function circleHitsRect(
  cx: number,
  cy: number,
  r: number,
  rect: ArenaObstacle
): boolean {
  const closestX = Math.max(rect.x, Math.min(cx, rect.x + rect.w));
  const closestY = Math.max(rect.y, Math.min(cy, rect.y + rect.h));
  const dx = cx - closestX;
  const dy = cy - closestY;
  return dx * dx + dy * dy < r * r;
}

function resolveCircleRect(
  entity: { x: number; y: number },
  r: number,
  rect: ArenaObstacle
): void {
  const closestX = Math.max(rect.x, Math.min(entity.x, rect.x + rect.w));
  const closestY = Math.max(rect.y, Math.min(entity.y, rect.y + rect.h));
  const dx = entity.x - closestX;
  const dy = entity.y - closestY;
  const distSq = dx * dx + dy * dy;
  if (distSq >= r * r) return;

  if (distSq > 0.0001) {
    const dist = Math.sqrt(distSq);
    const push = r - dist;
    entity.x += (dx / dist) * push;
    entity.y += (dy / dist) * push;
  } else {
    const left = entity.x - rect.x;
    const right = rect.x + rect.w - entity.x;
    const top = entity.y - rect.y;
    const bottom = rect.y + rect.h - entity.y;
    const m = Math.min(left, right, top, bottom);
    if (m === left) entity.x = rect.x - r;
    else if (m === right) entity.x = rect.x + rect.w + r;
    else if (m === top) entity.y = rect.y - r;
    else entity.y = rect.y + rect.h + r;
  }
}

function hasLineOfSight(x1: number, y1: number, x2: number, y2: number): boolean {
  const steps = 10;
  for (let i = 1; i < steps; i += 1) {
    const t = i / steps;
    const px = x1 + (x2 - x1) * t;
    const py = y1 + (y2 - y1) * t;
    for (const obs of ARENA_OBSTACLES) {
      if (px >= obs.x && px <= obs.x + obs.w && py >= obs.y && py <= obs.y + obs.h) {
        return false;
      }
    }
  }
  return true;
}

function pickSpawnPoint(
  fighters: StrikeZoneLiveFighter[],
  excludeUid: string
): { x: number; y: number } {
  let best = ARENA_SPAWN_POINTS[Math.floor(Math.random() * ARENA_SPAWN_POINTS.length)];
  let bestMinDist = -1;
  for (const sp of ARENA_SPAWN_POINTS) {
    let minDist = Infinity;
    for (const f of fighters) {
      if (f.uid === excludeUid || !f.alive) continue;
      const d = Math.hypot(sp.x - f.x, sp.y - f.y);
      if (d < minDist) minDist = d;
    }
    const score = minDist + Math.random() * 120;
    if (score > bestMinDist) {
      bestMinDist = score;
      best = sp;
    }
  }
  return { x: best.x, y: best.y };
}

export const StrikeZoneArena: React.FC<StrikeZoneArenaProps> = ({
  roomCode,
  selfMember,
  lobbyMembers,
  netClient,
  botsEnabled,
  soundEnabled,
  isHost,
  onToggleSound,
  onExitToLobby,
  onMatchEnd,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [hudState, setHudState] = useState<{
    hp: number;
    maxHp: number;
    shield: number;
    maxShield: number;
    ammo: number;
    magSize: number;
    reloading: boolean;
    reloadPct: number;
    dashPct: number;
    kills: number;
    deaths: number;
    timeLeft: number;
    alive: boolean;
    respawnSec: number;
    leaderName: string;
    leaderKills: number;
    standings: StrikeZoneLiveFighter[];
  }>(() => {
    const def = getCharacterDef(selfMember.characterId);
    return {
      hp: def.maxHp,
      maxHp: def.maxHp,
      shield: def.maxShield,
      maxShield: def.maxShield,
      ammo: def.magSize,
      magSize: def.magSize,
      reloading: false,
      reloadPct: 0,
      dashPct: 1,
      kills: 0,
      deaths: 0,
      timeLeft: MATCH_DURATION_SEC,
      alive: true,
      respawnSec: 0,
      leaderName: selfMember.displayName,
      leaderKills: 0,
      standings: [],
    };
  });
  const [killFeed, setKillFeed] = useState<StrikeZoneKillFeedEntry[]>([]);
  const [showScoreboard, setShowScoreboard] = useState(false);

  const matchEndedRef = useRef(false);
  const fightersRef = useRef<Map<string, StrikeZoneLiveFighter>>(new Map());
  const bulletsRef = useRef<Bullet[]>([]);
  const particlesRef = useRef<Particle[]>([]);
  const shellsRef = useRef<ShellCasing[]>([]);
  const floatingTextsRef = useRef<FloatingText[]>([]);
  const afterImagesRef = useRef<AfterImage[]>([]);
  const pickupsRef = useRef<StrikeZoneActivePickup[]>(
    PICKUP_SPAWN_NODES.map((n) => ({ ...n, availableAt: 0 }))
  );
  const killFeedRef = useRef<StrikeZoneKillFeedEntry[]>([]);
  const botFireCooldownsRef = useRef<Map<string, number>>(new Map());
  const hitMarkerRef = useRef(0);
  const screenShakeRef = useRef(0);
  const selfNetRef = useRef({
    lastSend: 0,
    lastFire: 0,
    ammo: getCharacterDef(selfMember.characterId).magSize,
    reloadEndsAt: 0,
    dashReadyAt: 0,
  });

  // External callbacks pushed from netClient
  const callbacksRef = useRef({ onMatchEnd, isHost, botsEnabled });
  useEffect(() => {
    callbacksRef.current = { onMatchEnd, isHost, botsEnabled };
  }, [onMatchEnd, isHost, botsEnabled]);

  useEffect(() => {
    strikeZoneAudio.setEnabled(soundEnabled);
  }, [soundEnabled]);

  useEffect(() => {
    const selfDef = getCharacterDef(selfMember.characterId);
    const initialMap = new Map<string, StrikeZoneLiveFighter>();

    const makeFighter = (
      uid: string,
      displayName: string,
      username: string,
      avatar: string,
      characterId: StrikeZoneCharacterId,
      isBot: boolean,
      spawnIdx: number
    ): StrikeZoneLiveFighter => {
      const def = getCharacterDef(characterId);
      const sp = ARENA_SPAWN_POINTS[spawnIdx % ARENA_SPAWN_POINTS.length];
      return {
        uid,
        displayName,
        username,
        avatar,
        characterId,
        isBot,
        x: sp.x,
        y: sp.y,
        vx: 0,
        vy: 0,
        aimAngle: 0,
        hp: def.maxHp,
        maxHp: def.maxHp,
        shield: def.maxShield,
        maxShield: def.maxShield,
        kills: 0,
        deaths: 0,
        damageDealt: 0,
        alive: true,
        respawnAt: 0,
        hitFlash: 0,
        recoil: 0,
        speedBoostUntil: 0,
        walkPhase: 0,
        dashingUntil: 0,
      };
    };

    // Place self first
    const selfIdx = Math.max(
      0,
      lobbyMembers.findIndex((m) => m.uid === selfMember.uid)
    );
    initialMap.set(
      selfMember.uid,
      makeFighter(
        selfMember.uid,
        selfMember.displayName,
        selfMember.username,
        selfMember.avatar,
        selfMember.characterId,
        false,
        selfIdx
      )
    );

    // Place connected lobby friends
    lobbyMembers.forEach((m, i) => {
      if (m.uid === selfMember.uid) return;
      initialMap.set(
        m.uid,
        makeFighter(
          m.uid,
          m.displayName,
          m.username,
          m.avatar,
          m.characterId,
          false,
          i
        )
      );
    });

    // Optional AI bots to fill squad up to 4 total fighters
    if (botsEnabled) {
      const needed = Math.max(0, 4 - initialMap.size);
      for (let i = 0; i < needed && i < BOT_PROFILES.length; i += 1) {
        const bp = BOT_PROFILES[i];
        initialMap.set(
          bp.uid,
          makeFighter(
            bp.uid,
            bp.displayName,
            bp.username,
            '',
            bp.characterId,
            true,
            initialMap.size
          )
        );
      }
    }

    fightersRef.current = initialMap;
    selfNetRef.current.ammo = selfDef.magSize;
    selfNetRef.current.reloadEndsAt = 0;
    selfNetRef.current.dashReadyAt = 0;

    // Load real generated textures + avatar images
    const floorImg = new Image();
    let floorLoaded = false;
    floorImg.onload = () => {
      floorLoaded = true;
    };
    floorImg.src = STRIKE_ZONE_ASSETS.arenaFloor;

    const crateImg = new Image();
    let crateLoaded = false;
    crateImg.onload = () => {
      crateLoaded = true;
    };
    crateImg.src = STRIKE_ZONE_ASSETS.crateWood;

    const avatarCache = new Map<string, HTMLImageElement | 'error'>();
    const getAvatarImg = (url: string): HTMLImageElement | null => {
      if (!url) return null;
      const existing = avatarCache.get(url);
      if (existing === 'error') return null;
      if (existing) return existing.complete ? existing : null;
      const img = new Image();
      img.referrerPolicy = 'no-referrer';
      img.onload = () => {};
      img.onerror = () => {
        avatarCache.set(url, 'error');
      };
      img.src = url;
      avatarCache.set(url, img);
      return null;
    };

    const spawnBulletEffect = (
      ownerUid: string,
      characterId: StrikeZoneCharacterId,
      x: number,
      y: number,
      angles: number[],
      isRemote: boolean
    ) => {
      const def = getCharacterDef(characterId);
      angles.forEach((angle, idx) => {
        const muzzleX = x + Math.cos(angle) * 32;
        const muzzleY = y + Math.sin(angle) * 32;
        bulletsRef.current.push({
          id: `${ownerUid}_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 6)}`,
          ownerUid,
          characterId,
          x: muzzleX,
          y: muzzleY,
          prevX: muzzleX,
          prevY: muzzleY,
          vx: Math.cos(angle) * def.bulletSpeed,
          vy: Math.sin(angle) * def.bulletSpeed,
          damage: def.damage,
          remaining: def.bulletRange / def.bulletSpeed,
          color:
            characterId === 'valkyrie'
              ? '#FDA4AF'
              : characterId === 'phantom'
              ? '#6EE7B7'
              : '#FDE047',
          isRemote,
        });

        // Muzzle flash particles
        for (let p = 0; p < 3; p += 1) {
          const spread = (Math.random() - 0.5) * 0.65;
          const spd = 90 + Math.random() * 140;
          particlesRef.current.push({
            x: muzzleX,
            y: muzzleY,
            vx: Math.cos(angle + spread) * spd,
            vy: Math.sin(angle + spread) * spd,
            life: 0,
            maxLife: 0.1 + Math.random() * 0.08,
            size: 4 + Math.random() * 4,
            color: p === 0 ? '#FFFFFF' : '#FDE047',
          });
        }
      });

      // Eject brass shell casing
      const ejectAngle = angles[0] + Math.PI / 2 + (Math.random() - 0.5) * 0.5;
      shellsRef.current.push({
        x: x + Math.cos(angles[0]) * 10,
        y: y + Math.sin(angles[0]) * 10,
        vx: Math.cos(ejectAngle) * (80 + Math.random() * 60),
        vy: Math.sin(ejectAngle) * (80 + Math.random() * 60),
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 14,
        life: 6.5,
      });
      if (shellsRef.current.length > 60) shellsRef.current.shift();

      const fighter = fightersRef.current.get(ownerUid);
      if (fighter) fighter.recoil = 1;
    };

    const pushKillFeed = (entry: StrikeZoneKillFeedEntry) => {
      if (killFeedRef.current.some((e) => e.id === entry.id)) return;
      killFeedRef.current = [entry, ...killFeedRef.current].slice(0, 5);
      setKillFeed([...killFeedRef.current]);
    };

    const applyDamage = (
      attackerUid: string,
      victimUid: string,
      damage: number,
      isCrit: boolean,
      emitNetwork: boolean
    ) => {
      const victim = fightersRef.current.get(victimUid);
      const attacker = fightersRef.current.get(attackerUid);
      if (!victim || !victim.alive) return;

      victim.hitFlash = 0.14;
      let rem = damage;
      if (victim.shield > 0) {
        const absorbed = Math.min(victim.shield, rem);
        victim.shield -= absorbed;
        rem -= absorbed;
      }
      if (rem > 0) {
        victim.hp = Math.max(0, victim.hp - rem);
      }

      if (attacker) {
        attacker.damageDealt += damage;
      }

      if (attackerUid === selfMember.uid && victimUid !== selfMember.uid) {
        hitMarkerRef.current = 0.16;
        strikeZoneAudio.playHitMarker();
      }
      if (victimUid === selfMember.uid) {
        screenShakeRef.current = Math.max(screenShakeRef.current, 6);
      }

      floatingTextsRef.current.push({
        x: victim.x + (Math.random() - 0.5) * 18,
        y: victim.y - 34,
        vy: -54,
        text: isCrit ? `-${damage}!` : `-${damage}`,
        color: isCrit ? '#FDE047' : victim.shield > 0 ? '#7DD3FC' : '#FB7185',
        life: 0,
        maxLife: 0.72,
        scale: isCrit ? 1.25 : 1,
      });

      // Hit sparks
      for (let i = 0; i < 6; i += 1) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 65 + Math.random() * 140;
        particlesRef.current.push({
          x: victim.x,
          y: victim.y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          life: 0,
          maxLife: 0.25 + Math.random() * 0.2,
          size: 3 + Math.random() * 3,
          color: i % 2 === 0 ? '#F43F5E' : '#FDE047',
        });
      }

      if (emitNetwork && netClient && victimUid === selfMember.uid) {
        // Victim confirms authoritative health loss
      } else if (emitNetwork && netClient && attackerUid === selfMember.uid) {
        const hitPkt: PlayerHitPacket = {
          id: `hit_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          attackerUid,
          victimUid,
          damage,
          isCrit,
          ts: Date.now(),
        };
        netClient.sendBroadcast(
          'player:hit',
          hitPkt as unknown as Record<string, unknown>
        );
      }

      if (victim.hp <= 0) {
        victim.alive = false;
        victim.deaths += 1;
        victim.respawnAt = Date.now() + 3000;
        if (attacker && attacker.uid !== victim.uid) {
          attacker.kills += 1;
        }

        // Elimination burst
        for (let i = 0; i < 18; i += 1) {
          const ang = (Math.PI * 2 * i) / 18 + Math.random() * 0.3;
          const spd = 80 + Math.random() * 210;
          particlesRef.current.push({
            x: victim.x,
            y: victim.y,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd,
            life: 0,
            maxLife: 0.45 + Math.random() * 0.35,
            size: 5 + Math.random() * 5,
            color:
              i % 3 === 0
                ? '#FDE047'
                : i % 3 === 1
                ? '#FFFFFF'
                : getCharacterDef(victim.characterId).primaryColor,
            isSmoke: i % 4 === 0,
          });
        }
        screenShakeRef.current = Math.max(screenShakeRef.current, 9);

        if (attackerUid === selfMember.uid) {
          strikeZoneAudio.playKill();
        }

        const entry: StrikeZoneKillFeedEntry = {
          id: `kill_${Date.now()}_${victim.uid}_${attackerUid}`,
          killerName: attacker?.displayName || 'Unknown',
          killerChar: attacker?.characterId || 'vanguard',
          victimName: victim.displayName,
          victimChar: victim.characterId,
          weaponName: getCharacterDef(attacker?.characterId).weaponName,
          timestamp: Date.now(),
        };
        pushKillFeed(entry);
        if (emitNetwork && netClient) {
          netClient.sendBroadcast(
            'match:kill',
            entry as unknown as Record<string, unknown>
          );
        }
      }
    };

    // Wire live network callbacks for this match
    const handleRemoteState = (pkt: PlayerStatePacket) => {
      if (pkt.uid === selfMember.uid) return;
      let existing = fightersRef.current.get(pkt.uid);
      if (!existing) {
        const def = getCharacterDef(pkt.characterId);
        existing = {
          uid: pkt.uid,
          displayName: pkt.displayName,
          username: pkt.username,
          avatar: pkt.avatar,
          characterId: pkt.characterId,
          isBot: false,
          x: pkt.x,
          y: pkt.y,
          vx: pkt.vx,
          vy: pkt.vy,
          aimAngle: pkt.aimAngle,
          hp: pkt.hp,
          maxHp: def.maxHp,
          shield: pkt.shield,
          maxShield: def.maxShield,
          kills: pkt.kills,
          deaths: pkt.deaths,
          damageDealt: pkt.damageDealt,
          alive: pkt.alive,
          respawnAt: 0,
          hitFlash: 0,
          recoil: 0,
          speedBoostUntil: 0,
          walkPhase: 0,
          dashingUntil: pkt.dashing ? Date.now() + 180 : 0,
        };
        fightersRef.current.set(pkt.uid, existing);
      } else {
        // Smooth interpolation target
        existing.x += (pkt.x - existing.x) * 0.45;
        existing.y += (pkt.y - existing.y) * 0.45;
        existing.vx = pkt.vx;
        existing.vy = pkt.vy;
        existing.aimAngle = pkt.aimAngle;
        existing.hp = pkt.hp;
        existing.shield = pkt.shield;
        existing.kills = pkt.kills;
        existing.deaths = pkt.deaths;
        existing.damageDealt = pkt.damageDealt;
        existing.alive = pkt.alive;
        existing.characterId = pkt.characterId;
        existing.displayName = pkt.displayName;
        existing.avatar = pkt.avatar;
        if (pkt.dashing) existing.dashingUntil = Date.now() + 160;
      }
    };

    const handleRemoteFire = (pkt: WeaponFirePacket) => {
      if (pkt.shooterUid === selfMember.uid) return;
      spawnBulletEffect(
        pkt.shooterUid,
        pkt.characterId,
        pkt.x,
        pkt.y,
        pkt.angles,
        true
      );
      const self = fightersRef.current.get(selfMember.uid);
      if (self) {
        const dist = Math.hypot(self.x - pkt.x, self.y - pkt.y);
        if (dist < 1100) {
          strikeZoneAudio.playShoot(pkt.characterId, Math.max(0.08, 1 - dist / 1100));
        }
      }
    };

    const handleRemoteHit = (pkt: PlayerHitPacket) => {
      if (pkt.victimUid === selfMember.uid) {
        applyDamage(pkt.attackerUid, pkt.victimUid, pkt.damage, pkt.isCrit, false);
      }
    };

    const handleRemotePickup = (pickupId: string, _takenAt: number, nextAt: number) => {
      const p = pickupsRef.current.find((item) => item.id === pickupId);
      if (p) p.availableAt = nextAt;
    };

    // Listen through custom window bridge emitted by StrikeZoneModal
    const onNetEvent = (ev: Event) => {
      const custom = ev as CustomEvent<{
        type: string;
        payload: unknown;
      }>;
      if (!custom.detail) return;
      if (custom.detail.type === 'player:state') {
        handleRemoteState(custom.detail.payload as PlayerStatePacket);
      } else if (custom.detail.type === 'weapon:fire') {
        handleRemoteFire(custom.detail.payload as WeaponFirePacket);
      } else if (custom.detail.type === 'player:hit') {
        handleRemoteHit(custom.detail.payload as PlayerHitPacket);
      } else if (custom.detail.type === 'match:kill') {
        pushKillFeed(custom.detail.payload as StrikeZoneKillFeedEntry);
      } else if (custom.detail.type === 'pickup:take') {
        const d = custom.detail.payload as { pickupId: string; nextAt: number };
        handleRemotePickup(d.pickupId, Date.now(), d.nextAt);
      }
    };
    window.addEventListener('strikezone-net-event', onNetEvent);

    // Input state
    const keys = new Set<string>();
    const mouse = { x: 640, y: 360, down: false, worldX: 900, worldY: 550 };

    const handleKeyDown = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (k === 'tab') {
        e.preventDefault();
        setShowScoreboard(true);
        return;
      }
      if (k === ' ' || k === 'arrowup' || k === 'arrowdown' || k === 'arrowleft' || k === 'arrowright') {
        e.preventDefault();
      }
      keys.add(k);
      if (k === 'r') {
        const self = fightersRef.current.get(selfMember.uid);
        if (
          self &&
          self.alive &&
          selfNetRef.current.reloadEndsAt === 0 &&
          selfNetRef.current.ammo < selfDef.magSize
        ) {
          selfNetRef.current.reloadEndsAt = Date.now() + selfDef.reloadMs;
          strikeZoneAudio.playReload();
        }
      }
      if (k === ' ' || k === 'shift') {
        const self = fightersRef.current.get(selfMember.uid);
        const now = Date.now();
        if (self && self.alive && now >= selfNetRef.current.dashReadyAt) {
          selfNetRef.current.dashReadyAt = now + selfDef.dashCooldownMs;
          self.dashingUntil = now + 170;
          strikeZoneAudio.playDash();
          const dx =
            (keys.has('d') || keys.has('arrowright') ? 1 : 0) -
            (keys.has('a') || keys.has('arrowleft') ? 1 : 0);
          const dy =
            (keys.has('s') || keys.has('arrowdown') ? 1 : 0) -
            (keys.has('w') || keys.has('arrowup') ? 1 : 0);
          const dashAngle =
            dx !== 0 || dy !== 0 ? Math.atan2(dy, dx) : self.aimAngle;
          self.vx = Math.cos(dashAngle) * selfDef.dashSpeed;
          self.vy = Math.sin(dashAngle) * selfDef.dashSpeed;
        }
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (k === 'tab') {
        setShowScoreboard(false);
        return;
      }
      keys.delete(k);
    };

    const canvas = canvasRef.current;
    if (!canvas) return () => window.removeEventListener('strikezone-net-event', onNetEvent);
    const ctx = canvas.getContext('2d');
    if (!ctx) return () => window.removeEventListener('strikezone-net-event', onNetEvent);

    const handleMouseMove = (e: MouseEvent) => {
      const rect = canvas.getBoundingClientRect();
      mouse.x = e.clientX - rect.left;
      mouse.y = e.clientY - rect.top;
    };
    const handleMouseDown = (e: MouseEvent) => {
      if (e.button !== 0) return;
      strikeZoneAudio.unlock();
      mouse.down = true;
    };
    const handleMouseUp = () => {
      mouse.down = false;
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('mouseup', handleMouseUp);
    canvas.addEventListener('mousemove', handleMouseMove);
    canvas.addEventListener('mousedown', handleMouseDown);

    let viewW = 1280;
    let viewH = 720;
    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      viewW = Math.max(320, Math.round(rect.width));
      viewH = Math.max(240, Math.round(rect.height));
      canvas.width = Math.round(viewW * dpr);
      canvas.height = Math.round(viewH * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    const cam = { x: ARENA_WIDTH / 2, y: ARENA_HEIGHT / 2 };
    const startTs = Date.now();
    let lastTs = performance.now();
    let lastHudPush = 0;
    let rafId = 0;

    const fireWeapon = (shooter: StrikeZoneLiveFighter, emitNetwork: boolean) => {
      const def = getCharacterDef(shooter.characterId);
      const angles: number[] = [];
      for (let i = 0; i < def.pellets; i += 1) {
        const spread = (Math.random() - 0.5) * def.spreadRad * (def.pellets > 1 ? 1.25 : 1);
        angles.push(shooter.aimAngle + spread);
      }
      spawnBulletEffect(shooter.uid, shooter.characterId, shooter.x, shooter.y, angles, false);

      const self = fightersRef.current.get(selfMember.uid);
      if (shooter.uid === selfMember.uid) {
        strikeZoneAudio.playShoot(shooter.characterId, 1);
        screenShakeRef.current = Math.max(
          screenShakeRef.current,
          shooter.characterId === 'titan' ? 5.5 : shooter.characterId === 'valkyrie' ? 4.5 : 1.8
        );
      } else if (self) {
        const dist = Math.hypot(self.x - shooter.x, self.y - shooter.y);
        if (dist < 1000) {
          strikeZoneAudio.playShoot(shooter.characterId, Math.max(0.06, (1 - dist / 1000) * 0.65));
        }
      }

      if (emitNetwork && netClient) {
        const firePkt: WeaponFirePacket = {
          id: `fire_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          shooterUid: shooter.uid,
          characterId: shooter.characterId,
          x: shooter.x,
          y: shooter.y,
          angle: shooter.aimAngle,
          angles,
          ts: Date.now(),
        };
        netClient.sendBroadcast(
          'weapon:fire',
          firePkt as unknown as Record<string, unknown>
        );
      }
    };

    const drawObstacle = (obs: ArenaObstacle) => {
      // Directional hard drop shadow
      ctx.fillStyle = 'rgba(7, 10, 18, 0.42)';
      ctx.beginPath();
      ctx.roundRect(obs.x + 10, obs.y + 12, obs.w, obs.h, 8);
      ctx.fill();

      if (obs.kind === 'crate' && crateLoaded) {
        ctx.save();
        ctx.beginPath();
        ctx.roundRect(obs.x, obs.y, obs.w, obs.h, 6);
        ctx.clip();
        ctx.drawImage(crateImg, obs.x, obs.y, obs.w, obs.h);
        ctx.restore();
        ctx.strokeStyle = '#11131C';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.roundRect(obs.x, obs.y, obs.w, obs.h, 6);
        ctx.stroke();
        return;
      }

      if (obs.kind === 'barrier') {
        const g = ctx.createLinearGradient(obs.x, obs.y, obs.x, obs.y + obs.h);
        g.addColorStop(0, '#64748B');
        g.addColorStop(1, '#334155');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.roundRect(obs.x, obs.y, obs.w, obs.h, 10);
        ctx.fill();

        // Hazard diagonal yellow stripes
        ctx.save();
        ctx.beginPath();
        ctx.roundRect(obs.x + 4, obs.y + 4, obs.w - 8, obs.h - 8, 7);
        ctx.clip();
        ctx.strokeStyle = 'rgba(250, 204, 21, 0.38)';
        ctx.lineWidth = 10;
        for (let sx = obs.x - 40; sx < obs.x + obs.w + 40; sx += 28) {
          ctx.beginPath();
          ctx.moveTo(sx, obs.y + obs.h + 10);
          ctx.lineTo(sx + 26, obs.y - 10);
          ctx.stroke();
        }
        ctx.restore();

        ctx.strokeStyle = '#11131C';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.roundRect(obs.x, obs.y, obs.w, obs.h, 10);
        ctx.stroke();
        return;
      }

      // Concrete wall or pillar
      const cg = ctx.createLinearGradient(obs.x, obs.y, obs.x + obs.w, obs.y + obs.h);
      cg.addColorStop(0, '#475569');
      cg.addColorStop(1, '#1E293B');
      ctx.fillStyle = cg;
      ctx.beginPath();
      ctx.roundRect(obs.x, obs.y, obs.w, obs.h, 8);
      ctx.fill();

      // Inner bevel highlight
      ctx.strokeStyle = 'rgba(255,255,255,0.16)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(obs.x + 5, obs.y + 5, obs.w - 10, obs.h - 10, 5);
      ctx.stroke();

      // Bolts on corners
      ctx.fillStyle = '#0F172A';
      [
        [obs.x + 11, obs.y + 11],
        [obs.x + obs.w - 11, obs.y + 11],
        [obs.x + 11, obs.y + obs.h - 11],
        [obs.x + obs.w - 11, obs.y + obs.h - 11],
      ].forEach(([bx, by]) => {
        ctx.beginPath();
        ctx.arc(bx, by, 3, 0, Math.PI * 2);
        ctx.fill();
      });

      ctx.strokeStyle = '#11131C';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.roundRect(obs.x, obs.y, obs.w, obs.h, 8);
      ctx.stroke();
    };

    const drawFighter = (f: StrikeZoneLiveFighter, nowSec: number) => {
      if (!f.alive) return;
      const def = getCharacterDef(f.characterId);
      const isSelf = f.uid === selfMember.uid;
      const moving = Math.hypot(f.vx, f.vy) > 15;

      // Ground contact shadow
      ctx.fillStyle = 'rgba(6, 9, 18, 0.5)';
      ctx.beginPath();
      ctx.ellipse(f.x + 3, f.y + 9, PLAYER_RADIUS + 4, PLAYER_RADIUS - 2, 0, 0, Math.PI * 2);
      ctx.fill();

      // Subtle team/self ring on ground
      ctx.strokeStyle = isSelf ? '#FDE047' : f.isBot ? 'rgba(244,63,94,0.65)' : '#48E58B';
      ctx.lineWidth = isSelf ? 3 : 2;
      ctx.beginPath();
      ctx.arc(f.x, f.y, PLAYER_RADIUS + 7, 0, Math.PI * 2);
      ctx.stroke();

      ctx.save();
      ctx.translate(f.x, f.y);
      ctx.rotate(f.aimAngle);

      // Walk stride boots
      const stride = moving ? Math.sin(f.walkPhase) * 6 : 0;
      ctx.fillStyle = '#0F172A';
      ctx.strokeStyle = '#11131C';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(stride, -12, 8, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(-stride, 12, 8, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Armored shoulders & torso
      const shoulderSpan = f.characterId === 'titan' ? 23 : 19;
      ctx.fillStyle = f.hitFlash > 0 ? '#FFFFFF' : def.primaryColor;
      ctx.strokeStyle = '#11131C';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.roundRect(-14, -shoulderSpan, 28, shoulderSpan * 2, 12);
      ctx.fill();
      ctx.stroke();

      // Gun silhouette with kick recoil
      const recoilOffset = f.recoil * 6;
      ctx.fillStyle = '#1E293B';
      if (f.characterId === 'valkyrie') {
        ctx.fillRect(6 - recoilOffset, 5, 36, 7);
        ctx.strokeRect(6 - recoilOffset, 5, 36, 7);
        ctx.fillStyle = '#FDA4AF';
        ctx.fillRect(16 - recoilOffset, 7.5, 22, 2);
      } else if (f.characterId === 'titan') {
        ctx.fillRect(5 - recoilOffset, 4, 28, 11);
        ctx.strokeRect(5 - recoilOffset, 4, 28, 11);
        ctx.fillStyle = '#FDE047';
        ctx.fillRect(28 - recoilOffset, 5.5, 6, 8);
      } else if (f.characterId === 'phantom') {
        ctx.fillRect(6 - recoilOffset, 5, 22, 8);
        ctx.strokeRect(6 - recoilOffset, 5, 22, 8);
        ctx.fillStyle = '#38BDF8';
        ctx.fillRect(22 - recoilOffset, 7, 8, 4);
      } else {
        ctx.fillRect(6 - recoilOffset, 5, 30, 8);
        ctx.strokeRect(6 - recoilOffset, 5, 30, 8);
        ctx.fillStyle = '#7DD3FC';
        ctx.fillRect(12 - recoilOffset, 6.5, 10, 5);
      }

      // Helmet
      ctx.fillStyle = f.hitFlash > 0 ? '#FFFFFF' : def.secondaryColor;
      ctx.beginPath();
      ctx.arc(0, 0, f.characterId === 'titan' ? 14 : 12.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Glowing visor facing aim direction
      ctx.fillStyle = def.visorColor;
      ctx.beginPath();
      ctx.arc(5, 0, 7, -Math.PI * 0.42, Math.PI * 0.42);
      ctx.fill();
      ctx.strokeStyle = '#11131C';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Speed boost shimmer
      if (Date.now() < f.speedBoostUntil) {
        ctx.strokeStyle = `rgba(253, 224, 71, ${0.4 + Math.sin(nowSec * 14) * 0.25})`;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(0, 0, PLAYER_RADIUS + 11, 0, Math.PI * 2);
        ctx.stroke();
      }

      ctx.restore();

      // ---- Overhead Voskchat Profile Avatar + Name + HP Bar ----
      const plateY = f.y - 46;
      const barW = 64;
      const barX = f.x - barW / 2;

      // Segmented Health Bar
      ctx.fillStyle = 'rgba(10, 14, 24, 0.9)';
      ctx.beginPath();
      ctx.roundRect(barX - 2, plateY + 12, barW + 4, 10, 4);
      ctx.fill();

      const hpPct = Math.max(0, Math.min(1, f.hp / Math.max(1, f.maxHp)));
      ctx.fillStyle = isSelf ? '#48E58B' : f.isBot ? '#F43F5E' : '#38BDF8';
      if (hpPct > 0) {
        ctx.beginPath();
        ctx.roundRect(barX, plateY + 14, barW * hpPct, 6, 2.5);
        ctx.fill();
      }

      if (f.shield > 0) {
        const shPct = Math.max(0, Math.min(1, f.shield / Math.max(1, f.maxShield)));
        ctx.fillStyle = '#E0F2FE';
        ctx.beginPath();
        ctx.roundRect(barX, plateY + 14, barW * shPct, 2.2, 1);
        ctx.fill();
      }

      // Name Pill + Circular Voskchat Avatar
      ctx.font = '800 11px "Plus Jakarta Sans", system-ui, sans-serif';
      const label = f.isBot ? f.displayName : f.displayName;
      const textW = Math.min(115, ctx.measureText(label).width);
      const pillW = textW + 30;
      const pillX = f.x - pillW / 2;
      const pillY = plateY - 12;

      ctx.fillStyle = 'rgba(11, 15, 26, 0.88)';
      ctx.strokeStyle = isSelf ? '#FDE047' : '#11131C';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(pillX, pillY, pillW, 22, 11);
      ctx.fill();
      ctx.stroke();

      // Circular Voskchat avatar photo
      const avR = 9;
      const avCx = pillX + 12;
      const avCy = pillY + 11;
      const avImg = getAvatarImg(f.avatar);
      ctx.save();
      ctx.beginPath();
      ctx.arc(avCx, avCy, avR, 0, Math.PI * 2);
      ctx.clip();
      if (avImg) {
        ctx.drawImage(avImg, avCx - avR, avCy - avR, avR * 2, avR * 2);
      } else {
        ctx.fillStyle = def.primaryColor;
        ctx.fillRect(avCx - avR, avCy - avR, avR * 2, avR * 2);
        ctx.fillStyle = '#FFFFFF';
        ctx.font = '900 8px "Plus Jakarta Sans", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText((f.displayName || 'P').slice(0, 2).toUpperCase(), avCx, avCy + 0.5);
      }
      ctx.restore();
      ctx.strokeStyle = isSelf ? '#FDE047' : def.accentColor;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(avCx, avCy, avR, 0, Math.PI * 2);
      ctx.stroke();

      // Username text
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '800 10.5px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, pillX + 25, pillY + 11.5, textW);
    };

    const drawMinimap = () => {
      const mw = 152;
      const mh = Math.round((ARENA_HEIGHT / ARENA_WIDTH) * mw);
      const mx = viewW - mw - 14;
      const my = viewH - mh - 14;
      const sx = mw / ARENA_WIDTH;
      const sy = mh / ARENA_HEIGHT;

      ctx.save();
      ctx.fillStyle = 'rgba(10, 14, 24, 0.82)';
      ctx.strokeStyle = '#11131C';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(mx, my, mw, mh, 12);
      ctx.fill();
      ctx.stroke();

      // Walls
      ctx.fillStyle = 'rgba(148, 163, 184, 0.55)';
      for (const obs of ARENA_OBSTACLES) {
        ctx.fillRect(mx + obs.x * sx, my + obs.y * sy, obs.w * sx, obs.h * sy);
      }

      // Pickups
      const now = Date.now();
      for (const pk of pickupsRef.current) {
        if (now < pk.availableAt) continue;
        ctx.fillStyle =
          pk.kind === 'medkit' ? '#48E58B' : pk.kind === 'shield' ? '#38BDF8' : '#FDE047';
        ctx.beginPath();
        ctx.arc(mx + pk.x * sx, my + pk.y * sy, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }

      // Fighters
      fightersRef.current.forEach((f) => {
        if (!f.alive) return;
        ctx.fillStyle =
          f.uid === selfMember.uid ? '#FDE047' : f.isBot ? '#F43F5E' : '#48E58B';
        ctx.beginPath();
        ctx.arc(mx + f.x * sx, my + f.y * sy, f.uid === selfMember.uid ? 4 : 3, 0, Math.PI * 2);
        ctx.fill();
      });

      ctx.restore();
    };

    const finishMatch = () => {
      if (matchEndedRef.current) return;
      matchEndedRef.current = true;
      const sorted = Array.from(fightersRef.current.values()).sort(
        (a, b) => b.kills - a.kills || a.deaths - b.deaths || b.damageDealt - a.damageDealt
      );
      const winner = sorted[0];
      const summary: StrikeZoneMatchSummary = {
        roomCode,
        durationSec: Math.min(MATCH_DURATION_SEC, Math.round((Date.now() - startTs) / 1000)),
        winnerUid: winner?.uid || selfMember.uid,
        winnerName: winner?.displayName || selfMember.displayName,
        standings: sorted.map((f) => ({
          uid: f.uid,
          displayName: f.displayName,
          username: f.username,
          avatar: f.avatar,
          characterId: f.characterId,
          isBot: f.isBot,
          kills: f.kills,
          deaths: f.deaths,
          damageDealt: f.damageDealt,
        })),
      };
      if (callbacksRef.current.isHost && netClient) {
        netClient.sendBroadcast(
          'match:end',
          summary as unknown as Record<string, unknown>
        );
      }
      callbacksRef.current.onMatchEnd(summary);
    };

    const stepAndRender = (ts: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
      lastTs = ts;
      const now = Date.now();
      const nowSec = now / 1000;
      const elapsedSec = (now - startTs) / 1000;
      const timeLeft = Math.max(0, MATCH_DURATION_SEC - elapsedSec);

      const self = fightersRef.current.get(selfMember.uid);
      const def = getCharacterDef(selfMember.characterId);

      // Reload completion
      if (selfNetRef.current.reloadEndsAt > 0 && now >= selfNetRef.current.reloadEndsAt) {
        selfNetRef.current.ammo = def.magSize;
        selfNetRef.current.reloadEndsAt = 0;
      }

      // Respawn dead fighters
      fightersRef.current.forEach((f) => {
        if (!f.alive && f.respawnAt > 0 && now >= f.respawnAt) {
          const sp = pickSpawnPoint(Array.from(fightersRef.current.values()), f.uid);
          const fDef = getCharacterDef(f.characterId);
          f.x = sp.x;
          f.y = sp.y;
          f.hp = fDef.maxHp;
          f.shield = fDef.maxShield;
          f.alive = true;
          f.respawnAt = 0;
          if (f.uid === selfMember.uid) {
            selfNetRef.current.ammo = fDef.magSize;
            selfNetRef.current.reloadEndsAt = 0;
          }
        }
        f.hitFlash = Math.max(0, f.hitFlash - dt);
        f.recoil = Math.max(0, f.recoil - dt * 6);
      });

      // Local player movement & shooting
      if (self && self.alive && !matchEndedRef.current) {
        const dashing = now < self.dashingUntil;
        if (!dashing) {
          const ix =
            (keys.has('d') || keys.has('arrowright') ? 1 : 0) -
            (keys.has('a') || keys.has('arrowleft') ? 1 : 0);
          const iy =
            (keys.has('s') || keys.has('arrowdown') ? 1 : 0) -
            (keys.has('w') || keys.has('arrowup') ? 1 : 0);
          const mag = Math.hypot(ix, iy);
          const speedMult = now < self.speedBoostUntil ? 1.38 : 1;
          if (mag > 0) {
            self.vx = (ix / mag) * def.speed * speedMult;
            self.vy = (iy / mag) * def.speed * speedMult;
            self.walkPhase += dt * 14;
          } else {
            self.vx *= 0.72;
            self.vy *= 0.72;
          }
        } else {
          afterImagesRef.current.push({
            x: self.x,
            y: self.y,
            angle: self.aimAngle,
            color: def.accentColor,
            life: 0.22,
          });
        }

        self.x += self.vx * dt;
        self.y += self.vy * dt;
        self.x = Math.max(PLAYER_RADIUS + 14, Math.min(ARENA_WIDTH - PLAYER_RADIUS - 14, self.x));
        self.y = Math.max(PLAYER_RADIUS + 14, Math.min(ARENA_HEIGHT - PLAYER_RADIUS - 14, self.y));
        for (const obs of ARENA_OBSTACLES) resolveCircleRect(self, PLAYER_RADIUS, obs);

        mouse.worldX = cam.x - viewW / 2 + mouse.x;
        mouse.worldY = cam.y - viewH / 2 + mouse.y;
        self.aimAngle = Math.atan2(mouse.worldY - self.y, mouse.worldX - self.x);

        if (
          mouse.down &&
          selfNetRef.current.reloadEndsAt === 0 &&
          now - selfNetRef.current.lastFire >= def.fireCooldownMs
        ) {
          if (selfNetRef.current.ammo > 0) {
            selfNetRef.current.lastFire = now;
            selfNetRef.current.ammo -= 1;
            fireWeapon(self, true);
            if (selfNetRef.current.ammo === 0) {
              selfNetRef.current.reloadEndsAt = now + def.reloadMs;
              strikeZoneAudio.playReload();
            }
          }
        }

        // Send network state at ~22 Hz
        if (netClient && now - selfNetRef.current.lastSend >= 45) {
          selfNetRef.current.lastSend = now;
          const pkt: PlayerStatePacket = {
            uid: self.uid,
            displayName: self.displayName,
            username: self.username,
            avatar: self.avatar,
            characterId: self.characterId,
            x: Math.round(self.x),
            y: Math.round(self.y),
            vx: Math.round(self.vx),
            vy: Math.round(self.vy),
            aimAngle: Number(self.aimAngle.toFixed(3)),
            hp: Math.round(self.hp),
            shield: Math.round(self.shield),
            kills: self.kills,
            deaths: self.deaths,
            damageDealt: Math.round(self.damageDealt),
            alive: self.alive,
            dashing: now < self.dashingUntil,
            ts: now,
          };
          netClient.sendBroadcast('player:state', pkt as unknown as Record<string, unknown>);
        }
      }

      // Update AI Bots (only simulated locally when host or solo)
      if (callbacksRef.current.botsEnabled && !matchEndedRef.current) {
        const allFighters = Array.from(fightersRef.current.values());
        for (const bot of allFighters) {
          if (!bot.isBot || !bot.alive) continue;
          const bDef = getCharacterDef(bot.characterId);

          let target: StrikeZoneLiveFighter | null = null;
          let bestDist = Infinity;
          for (const other of allFighters) {
            if (other.uid === bot.uid || !other.alive) continue;
            const d = Math.hypot(other.x - bot.x, other.y - bot.y);
            if (d < bestDist) {
              bestDist = d;
              target = other;
            }
          }

          if (target) {
            const angToTarget = Math.atan2(target.y - bot.y, target.x - bot.x);
            const strafe = Math.sin(nowSec * 1.4 + bot.uid.length * 2) > 0 ? 1 : -1;
            const desiredDist = bot.characterId === 'titan' ? 170 : bot.characterId === 'valkyrie' ? 480 : 300;
            let moveX = Math.cos(angToTarget + (Math.PI / 2) * strafe) * 0.72;
            let moveY = Math.sin(angToTarget + (Math.PI / 2) * strafe) * 0.72;
            if (bestDist > desiredDist + 60) {
              moveX += Math.cos(angToTarget) * 0.85;
              moveY += Math.sin(angToTarget) * 0.85;
            } else if (bestDist < desiredDist - 60) {
              moveX -= Math.cos(angToTarget) * 0.7;
              moveY -= Math.sin(angToTarget) * 0.7;
            }
            const mag = Math.hypot(moveX, moveY) || 1;
            bot.vx = (moveX / mag) * bDef.speed * 0.78;
            bot.vy = (moveY / mag) * bDef.speed * 0.78;
            bot.x += bot.vx * dt;
            bot.y += bot.vy * dt;
            bot.walkPhase += dt * 11;
            bot.aimAngle = angToTarget + Math.sin(nowSec * 3.1) * 0.08;

            const lastBotShot = botFireCooldownsRef.current.get(bot.uid) || 0;
            if (
              bestDist < bDef.bulletRange * 0.92 &&
              now - lastBotShot >= bDef.fireCooldownMs * 1.9 &&
              hasLineOfSight(bot.x, bot.y, target.x, target.y)
            ) {
              botFireCooldownsRef.current.set(bot.uid, now);
              fireWeapon(bot, false);
            }
          }

          bot.x = Math.max(PLAYER_RADIUS + 16, Math.min(ARENA_WIDTH - PLAYER_RADIUS - 16, bot.x));
          bot.y = Math.max(PLAYER_RADIUS + 16, Math.min(ARENA_HEIGHT - PLAYER_RADIUS - 16, bot.y));
          for (const obs of ARENA_OBSTACLES) resolveCircleRect(bot, PLAYER_RADIUS, obs);
        }
      }

      // Check Pickups
      for (const pk of pickupsRef.current) {
        if (now < pk.availableAt) continue;
        fightersRef.current.forEach((f) => {
          if (!f.alive || now < pk.availableAt) return;
          if (Math.hypot(f.x - pk.x, f.y - pk.y) < PLAYER_RADIUS + 20) {
            pk.availableAt = now + 14000;
            if (pk.kind === 'medkit') {
              f.hp = Math.min(f.maxHp, f.hp + 55);
            } else if (pk.kind === 'shield') {
              f.shield = Math.min(f.maxShield, f.shield + 45);
            } else {
              f.speedBoostUntil = now + 5500;
            }
            if (f.uid === selfMember.uid) {
              strikeZoneAudio.playPickup();
              floatingTextsRef.current.push({
                x: f.x,
                y: f.y - 38,
                vy: -42,
                text:
                  pk.kind === 'medkit'
                    ? '+55 HP'
                    : pk.kind === 'shield'
                    ? '+45 SHIELD'
                    : 'SPEED BOOST',
                color:
                  pk.kind === 'medkit'
                    ? '#48E58B'
                    : pk.kind === 'shield'
                    ? '#38BDF8'
                    : '#FDE047',
                life: 0,
                maxLife: 1.0,
                scale: 1.1,
              });
              netClient?.sendBroadcast('pickup:take', {
                pickupId: pk.id,
                takenAt: now,
                nextAvailableAt: pk.availableAt,
              });
            }
          }
        });
      }

      // Update Bullets
      for (let i = bulletsRef.current.length - 1; i >= 0; i -= 1) {
        const b = bulletsRef.current[i];
        b.prevX = b.x;
        b.prevY = b.y;
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.remaining -= dt;

        let remove =
          b.remaining <= 0 ||
          b.x < 8 ||
          b.x > ARENA_WIDTH - 8 ||
          b.y < 8 ||
          b.y > ARENA_HEIGHT - 8;

        if (!remove) {
          for (const obs of ARENA_OBSTACLES) {
            if (circleHitsRect(b.x, b.y, 4, obs)) {
              remove = true;
              for (let p = 0; p < 5; p += 1) {
                const ang = Math.atan2(-b.vy, -b.vx) + (Math.random() - 0.5) * 1.4;
                const spd = 70 + Math.random() * 140;
                particlesRef.current.push({
                  x: b.x,
                  y: b.y,
                  vx: Math.cos(ang) * spd,
                  vy: Math.sin(ang) * spd,
                  life: 0,
                  maxLife: 0.22 + Math.random() * 0.16,
                  size: 3 + Math.random() * 2,
                  color: obs.kind === 'crate' ? '#D97706' : '#CBD5E1',
                });
              }
              break;
            }
          }
        }

        if (!remove && !b.isRemote) {
          fightersRef.current.forEach((target) => {
            if (remove || !target.alive || target.uid === b.ownerUid) return;
            if (Math.hypot(b.x - target.x, b.y - target.y) <= PLAYER_RADIUS + 4) {
              remove = true;
              const isCrit = b.characterId === 'valkyrie' || Math.random() < 0.14;
              const dmg = isCrit && b.characterId !== 'valkyrie' ? Math.round(b.damage * 1.35) : b.damage;
              applyDamage(b.ownerUid, target.uid, dmg, isCrit, true);
            }
          });
        }

        if (remove) bulletsRef.current.splice(i, 1);
      }

      // Check win condition
      const standings = Array.from(fightersRef.current.values()).sort(
        (a, b) => b.kills - a.kills || a.deaths - b.deaths || b.damageDealt - a.damageDealt
      );
      if (
        !matchEndedRef.current &&
        (timeLeft <= 0 || (standings[0] && standings[0].kills >= TARGET_SCORE_LIMIT))
      ) {
        finishMatch();
      }

      // Update Particles, Shells, Afterimages, Floating texts
      for (let i = particlesRef.current.length - 1; i >= 0; i -= 1) {
        const p = particlesRef.current[i];
        p.life += dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= 0.92;
        p.vy *= 0.92;
        if (p.life >= p.maxLife) particlesRef.current.splice(i, 1);
      }
      for (let i = shellsRef.current.length - 1; i >= 0; i -= 1) {
        const s = shellsRef.current[i];
        s.life -= dt;
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.vx *= 0.88;
        s.vy *= 0.88;
        s.rot += s.vrot * dt;
        s.vrot *= 0.88;
        if (s.life <= 0) shellsRef.current.splice(i, 1);
      }
      for (let i = afterImagesRef.current.length - 1; i >= 0; i -= 1) {
        afterImagesRef.current[i].life -= dt;
        if (afterImagesRef.current[i].life <= 0) afterImagesRef.current.splice(i, 1);
      }
      for (let i = floatingTextsRef.current.length - 1; i >= 0; i -= 1) {
        const ft = floatingTextsRef.current[i];
        ft.life += dt;
        ft.y += ft.vy * dt;
        ft.vy *= 0.95;
        if (ft.life >= ft.maxLife) floatingTextsRef.current.splice(i, 1);
      }
      hitMarkerRef.current = Math.max(0, hitMarkerRef.current - dt);
      screenShakeRef.current = Math.max(0, screenShakeRef.current - dt * 24);

      // Smooth Camera with Cursor Look-Ahead
      if (self) {
        const lookX = (mouse.x - viewW / 2) * 0.12;
        const lookY = (mouse.y - viewH / 2) * 0.12;
        const tx = self.x + lookX;
        const ty = self.y + lookY;
        cam.x += (tx - cam.x) * Math.min(1, dt * 8);
        cam.y += (ty - cam.y) * Math.min(1, dt * 8);
        const halfW = viewW / 2;
        const halfH = viewH / 2;
        cam.x = Math.max(Math.min(halfW, ARENA_WIDTH / 2), Math.min(Math.max(halfW, ARENA_WIDTH - halfW), cam.x));
        cam.y = Math.max(Math.min(halfH, ARENA_HEIGHT / 2), Math.min(Math.max(halfH, ARENA_HEIGHT - halfH), cam.y));
      }

      // ---- Render World ----
      ctx.fillStyle = '#090C15';
      ctx.fillRect(0, 0, viewW, viewH);

      ctx.save();
      const shakeX = (Math.random() - 0.5) * screenShakeRef.current * 2;
      const shakeY = (Math.random() - 0.5) * screenShakeRef.current * 2;
      ctx.translate(Math.round(viewW / 2 - cam.x + shakeX), Math.round(viewH / 2 - cam.y + shakeY));

      // Textured Tactical Courtyard Arena Floor
      if (floorLoaded) {
        ctx.drawImage(floorImg, 0, 0, ARENA_WIDTH, ARENA_HEIGHT);
      } else {
        ctx.fillStyle = '#334155';
        ctx.fillRect(0, 0, ARENA_WIDTH, ARENA_HEIGHT);
      }

      // Painted Center Objective Ring
      ctx.strokeStyle = 'rgba(253, 224, 71, 0.34)';
      ctx.lineWidth = 4;
      ctx.setLineDash([16, 12]);
      ctx.beginPath();
      ctx.arc(ARENA_WIDTH / 2, ARENA_HEIGHT / 2, 130, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // Arena Outer Steel Perimeter Wall
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 24;
      ctx.strokeRect(0, 0, ARENA_WIDTH, ARENA_HEIGHT);
      ctx.strokeStyle = '#FACC15';
      ctx.lineWidth = 3;
      ctx.strokeRect(12, 12, ARENA_WIDTH - 24, ARENA_HEIGHT - 24);

      // Brass Shell Casings on Floor
      for (const s of shellsRef.current) {
        ctx.save();
        ctx.translate(s.x, s.y);
        ctx.rotate(s.rot);
        ctx.globalAlpha = Math.min(1, s.life * 0.5);
        ctx.fillStyle = '#FBBF24';
        ctx.fillRect(-3, -1.5, 6, 3);
        ctx.restore();
      }
      ctx.globalAlpha = 1;

      // Pickups
      for (const pk of pickupsRef.current) {
        if (now < pk.availableAt) continue;
        const bob = Math.sin(nowSec * 4 + pk.x) * 4;
        const c =
          pk.kind === 'medkit' ? '#48E58B' : pk.kind === 'shield' ? '#38BDF8' : '#FDE047';
        ctx.fillStyle = `${c}33`;
        ctx.beginPath();
        ctx.arc(pk.x, pk.y, 24 + Math.sin(nowSec * 5) * 3, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#0F172A';
        ctx.strokeStyle = c;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(pk.x, pk.y + bob, 14, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = c;
        ctx.font = '900 14px system-ui';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(pk.kind === 'medkit' ? '+' : pk.kind === 'shield' ? '◆' : '⚡', pk.x, pk.y + bob + 0.5);
      }

      // Obstacles (Wooden Crates, Concrete Walls, Barriers, Pillars)
      for (const obs of ARENA_OBSTACLES) drawObstacle(obs);

      // Dash Afterimages
      for (const ai of afterImagesRef.current) {
        ctx.save();
        ctx.globalAlpha = ai.life * 2.1;
        ctx.fillStyle = ai.color;
        ctx.beginPath();
        ctx.arc(ai.x, ai.y, PLAYER_RADIUS, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Tracer Bullets
      for (const b of bulletsRef.current) {
        ctx.save();
        ctx.strokeStyle = b.color;
        ctx.lineWidth = b.characterId === 'valkyrie' ? 5 : 3.5;
        ctx.lineCap = 'round';
        ctx.shadowColor = b.color;
        ctx.shadowBlur = 10;
        ctx.beginPath();
        ctx.moveTo(b.prevX, b.prevY);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
        ctx.restore();
      }

      // Fighters + Overhead Voskchat Avatars & Names
      fightersRef.current.forEach((f) => drawFighter(f, nowSec));

      // Particles
      for (const p of particlesRef.current) {
        const a = Math.max(0, 1 - p.life / p.maxLife);
        ctx.globalAlpha = p.isSmoke ? a * 0.55 : a;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.isSmoke ? p.size * (1.8 - a) : p.size * a + 0.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // Floating Damage / Pickup Numbers
      for (const ft of floatingTextsRef.current) {
        const a = Math.max(0, 1 - ft.life / ft.maxLife);
        ctx.save();
        ctx.globalAlpha = a;
        ctx.font = `900 ${Math.round(14 * ft.scale)}px "JetBrains Mono", monospace`;
        ctx.textAlign = 'center';
        ctx.strokeStyle = '#11131C';
        ctx.lineWidth = 4;
        ctx.strokeText(ft.text, ft.x, ft.y);
        ctx.fillStyle = ft.color;
        ctx.fillText(ft.text, ft.x, ft.y);
        ctx.restore();
      }

      ctx.restore();

      // Subtle atmospheric screen edge vignette
      const vig = ctx.createRadialGradient(
        viewW / 2,
        viewH / 2,
        Math.min(viewW, viewH) * 0.35,
        viewW / 2,
        viewH / 2,
        Math.max(viewW, viewH) * 0.72
      );
      vig.addColorStop(0, 'rgba(0,0,0,0)');
      vig.addColorStop(1, 'rgba(6,8,15,0.45)');
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, viewW, viewH);

      // Minimap Radar
      drawMinimap();

      // Custom Tactical Crosshair + Hitmarker + Reload Ring
      ctx.save();
      ctx.translate(mouse.x, mouse.y);
      if (selfNetRef.current.reloadEndsAt > 0) {
        const rPct = 1 - Math.max(0, selfNetRef.current.reloadEndsAt - now) / def.reloadMs;
        ctx.strokeStyle = 'rgba(255,255,255,0.25)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, 16, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = '#FDE047';
        ctx.beginPath();
        ctx.arc(0, 0, 16, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * rPct);
        ctx.stroke();
      } else {
        const gap = 5 + (self?.recoil ?? 0) * 6;
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(-gap - 7, 0);
        ctx.lineTo(-gap, 0);
        ctx.moveTo(gap, 0);
        ctx.lineTo(gap + 7, 0);
        ctx.moveTo(0, -gap - 7);
        ctx.lineTo(0, -gap);
        ctx.moveTo(0, gap);
        ctx.lineTo(0, gap + 7);
        ctx.stroke();
        ctx.fillStyle = '#FDE047';
        ctx.beginPath();
        ctx.arc(0, 0, 2, 0, Math.PI * 2);
        ctx.fill();
      }
      if (hitMarkerRef.current > 0) {
        ctx.strokeStyle = '#FDE047';
        ctx.lineWidth = 2.8;
        ctx.beginPath();
        ctx.moveTo(-10, -10);
        ctx.lineTo(-4, -4);
        ctx.moveTo(10, -10);
        ctx.lineTo(4, -4);
        ctx.moveTo(-10, 10);
        ctx.lineTo(-4, 4);
        ctx.moveTo(10, 10);
        ctx.lineTo(4, 4);
        ctx.stroke();
      }
      ctx.restore();

      // Throttle React HUD updates (~12 Hz)
      if (now - lastHudPush > 80) {
        lastHudPush = now;
        const reloadLeft = Math.max(0, selfNetRef.current.reloadEndsAt - now);
        const dashLeft = Math.max(0, selfNetRef.current.dashReadyAt - now);
        setHudState({
          hp: Math.round(self?.hp ?? 0),
          maxHp: self?.maxHp ?? def.maxHp,
          shield: Math.round(self?.shield ?? 0),
          maxShield: self?.maxShield ?? def.maxShield,
          ammo: selfNetRef.current.ammo,
          magSize: def.magSize,
          reloading: reloadLeft > 0,
          reloadPct: reloadLeft > 0 ? 1 - reloadLeft / def.reloadMs : 0,
          dashPct: Math.max(0, Math.min(1, 1 - dashLeft / def.dashCooldownMs)),
          kills: self?.kills ?? 0,
          deaths: self?.deaths ?? 0,
          timeLeft,
          alive: Boolean(self?.alive),
          respawnSec: self && !self.alive ? Math.max(0, (self.respawnAt - now) / 1000) : 0,
          leaderName: standings[0]?.displayName || selfMember.displayName,
          leaderKills: standings[0]?.kills || 0,
          standings,
        });
      }

      rafId = window.requestAnimationFrame(stepAndRender);
    };

    rafId = window.requestAnimationFrame(stepAndRender);

    return () => {
      window.cancelAnimationFrame(rafId);
      ro.disconnect();
      window.removeEventListener('strikezone-net-event', onNetEvent);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('mouseup', handleMouseUp);
      canvas.removeEventListener('mousemove', handleMouseMove);
      canvas.removeEventListener('mousedown', handleMouseDown);
    };
  }, [roomCode, selfMember, lobbyMembers, netClient, botsEnabled]);

  const mins = Math.floor(hudState.timeLeft / 60);
  const secs = Math.floor(hudState.timeLeft % 60);
  const formattedTime = `${mins}:${String(secs).padStart(2, '0')}`;
  const hpPercent = Math.max(0, Math.min(100, (hudState.hp / Math.max(1, hudState.maxHp)) * 100));
  const shieldPercent = Math.max(
    0,
    Math.min(100, (hudState.shield / Math.max(1, hudState.maxShield)) * 100)
  );

  return (
    <div className="relative flex h-full w-full flex-col overflow-hidden bg-[#090C15] text-white select-none">
      {/* Live Shooter Canvas */}
      <canvas
        ref={canvasRef}
        className="h-full w-full cursor-none touch-none"
      />

      {/* Top Match HUD Bar */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-20 flex items-start justify-between gap-3 p-3 sm:p-4">
        <div className="pointer-events-auto flex items-center gap-2">
          <button
            type="button"
            onClick={onExitToLobby}
            className="ink-btn inline-flex items-center gap-1.5 rounded-xl bg-[#0F1322]/90 px-3 py-1.5 font-display text-xs font-black text-white backdrop-blur-md hover:bg-[#FDE047] hover:text-[#11131C]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Lobby</span>
          </button>
          <button
            type="button"
            onClick={onToggleSound}
            aria-label={soundEnabled ? 'Mute sound' : 'Unmute sound'}
            className="ink-btn flex h-8 w-8 items-center justify-center rounded-xl bg-[#0F1322]/90 text-white backdrop-blur-md hover:bg-[#FDE047] hover:text-[#11131C]"
          >
            {soundEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
          </button>
        </div>

        {/* Center Match Timer & Leader */}
        <div className="flex items-center gap-3 rounded-2xl border-2 border-[#11131C] bg-[#0F1322]/90 px-4 py-1.5 shadow-[3px_3px_0px_#11131C] backdrop-blur-md">
          <div className="flex items-center gap-1.5 font-mono text-sm font-black text-[#FDE047] tabular-nums">
            <Trophy className="h-3.5 w-3.5" />
            <span>
              {hudState.leaderKills}/{TARGET_SCORE_LIMIT}
            </span>
          </div>
          <span className="h-4 w-px bg-white/20" />
          <span className="font-mono text-base font-black text-white tabular-nums">
            {formattedTime}
          </span>
          <span className="h-4 w-px bg-white/20 hidden sm:inline-block" />
          <span className="hidden text-xs font-extrabold text-[#48E58B] sm:inline whitespace-nowrap">
            {hudState.kills} K · {hudState.deaths} D
          </span>
        </div>

        {/* Right Kill Feed */}
        <div className="flex w-52 flex-col items-end gap-1.5 sm:w-64">
          {killFeed.map((entry) => (
            <div
              key={entry.id}
              className="flex max-w-full items-center gap-1.5 rounded-lg border border-white/15 bg-[#0F1322]/85 px-2.5 py-1 text-[10px] font-extrabold backdrop-blur-md"
            >
              <span className="truncate text-[#48E58B]">{entry.killerName}</span>
              <Crosshair className="h-3 w-3 shrink-0 text-[#FDE047]" />
              <span className="truncate text-[#FB7185]">{entry.victimName}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Bottom Center Weapon / Health / Dash Dock */}
      <div className="pointer-events-none absolute bottom-3 left-1/2 z-20 flex -translate-x-1/2 items-center gap-3 rounded-2xl border-2 border-[#11131C] bg-[#0F1322]/90 px-4 py-2.5 shadow-[4px_4px_0px_#11131C] backdrop-blur-md">
        <div className="w-36 sm:w-44">
          <div className="flex items-center justify-between font-mono text-[10px] font-black tabular-nums">
            <span className="text-[#48E58B]">HP {hudState.hp}</span>
            <span className="inline-flex items-center gap-0.5 text-[#38BDF8]">
              <Shield className="h-3 w-3" /> {hudState.shield}
            </span>
          </div>
          <div className="mt-1 h-2.5 w-full overflow-hidden rounded-full border border-[#11131C] bg-[#1E2438]">
            <div
              className="h-full bg-[#48E58B] transition-all duration-100"
              style={{ width: `${hpPercent}%` }}
            />
          </div>
          <div className="mt-0.5 h-1.5 w-full overflow-hidden rounded-full bg-[#1E2438]">
            <div
              className="h-full bg-[#38BDF8] transition-all duration-100"
              style={{ width: `${shieldPercent}%` }}
            />
          </div>
        </div>

        <span className="h-9 w-px bg-white/15" />

        <div className="min-w-[82px] text-center">
          <div className="font-mono text-lg font-black leading-none text-[#FDE047] tabular-nums">
            {hudState.reloading ? (
              <span className="inline-flex items-center gap-1 text-xs text-white">
                <RotateCcw className="h-3.5 w-3.5 animate-spin text-[#FDE047]" />
                {Math.round(hudState.reloadPct * 100)}%
              </span>
            ) : (
              `${hudState.ammo}/${hudState.magSize}`
            )}
          </div>
          <div className="mt-0.5 text-[9px] font-bold uppercase tracking-wider text-[#9CA6C9]">
            {getCharacterDef(selfMember.characterId).weaponName}
          </div>
        </div>

        <span className="h-9 w-px bg-white/15" />

        <div className="flex flex-col items-center">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg border border-white/20 bg-[#1A2138]">
            <Zap
              className={`h-4 w-4 ${
                hudState.dashPct >= 1 ? 'text-[#FDE047]' : 'text-[#64748B]'
              }`}
            />
          </div>
          <div className="mt-1 h-1 w-9 overflow-hidden rounded-full bg-[#1E2438]">
            <div
              className="h-full bg-[#FDE047]"
              style={{ width: `${hudState.dashPct * 100}%` }}
            />
          </div>
        </div>
      </div>

      {/* Respawn Overlay */}
      {!hudState.alive && (
        <div className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center bg-[#090C15]/50 backdrop-blur-[2px]">
          <div className="rounded-3xl border-2 border-[#11131C] bg-[#0F1322]/92 px-8 py-5 text-center shadow-[4px_4px_0px_#11131C]">
            <Skull className="mx-auto h-9 w-9 text-[#F43F5E]" />
            <p className="mt-2 font-display text-xl font-black">Eliminated</p>
            <p className="mt-1 font-mono text-sm font-bold text-[#FDE047] tabular-nums">
              Redeploying in {hudState.respawnSec.toFixed(1)}s
            </p>
          </div>
        </div>
      )}

      {/* Hold Tab Scoreboard */}
      {showScoreboard && (
        <div className="pointer-events-none absolute inset-0 z-40 flex items-center justify-center bg-black/45 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg rounded-3xl border-2 border-[#11131C] bg-[#0F1322]/95 p-5 shadow-[5px_5px_0px_#11131C]">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="font-display text-base font-black text-[#FDE047]">
                Strike Zone · {roomCode}
              </h3>
              <span className="font-mono text-xs font-bold text-[#9CA6C9]">
                First to {TARGET_SCORE_LIMIT}
              </span>
            </div>
            <div className="space-y-2">
              {hudState.standings.map((f, idx) => (
                <div
                  key={f.uid}
                  className="flex items-center justify-between rounded-xl border border-white/10 bg-[#181F36] px-3 py-2 text-xs font-bold"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="w-4 font-mono text-[#FDE047]">{idx + 1}.</span>
                    <span className="truncate text-white">{f.displayName}</span>
                    <span className="text-[10px] text-[#9CA6C9]">
                      {getCharacterDef(f.characterId).name}
                    </span>
                  </div>
                  <div className="flex items-center gap-4 font-mono tabular-nums">
                    <span className="text-[#48E58B]">{f.kills} K</span>
                    <span className="text-[#FB7185]">{f.deaths} D</span>
                    <span className="text-[#CBD3F2]">{Math.round(f.damageDealt)} DMG</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
