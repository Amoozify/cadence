export const STRIKE_ZONE_ASSETS = {
  cover: '/src/assets/images/strike_zone_cover_1797840731912.jpg',
  arenaFloor: '/src/assets/images/strike_zone_arena_floor_1797840733045.jpg',
  crateWood: '/src/assets/images/strike_zone_crate_wood_1797840732904.jpg',
  lobbyBg: '/src/assets/images/strike_zone_lobby_bg_1797840734063.jpg',
  heroBanner: '/src/assets/images/strike_zone_hero_banner_1797840733816.jpg',
} as const;

export type StrikeZoneCharacterId =
  | 'vanguard'
  | 'phantom'
  | 'titan'
  | 'valkyrie';

export interface StrikeZoneCharacterDef {
  id: StrikeZoneCharacterId;
  name: string;
  role: string;
  weaponName: string;
  description: string;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  visorColor: string;
  maxHp: number;
  maxShield: number;
  speed: number;
  damage: number;
  pellets: number;
  spreadRad: number;
  fireCooldownMs: number;
  bulletSpeed: number;
  bulletRange: number;
  magSize: number;
  reloadMs: number;
  dashCooldownMs: number;
  dashSpeed: number;
  stats: {
    armor: number;
    mobility: number;
    firepower: number;
    range: number;
  };
}

export const STRIKE_ZONE_CHARACTERS: StrikeZoneCharacterDef[] = [
  {
    id: 'vanguard',
    name: 'Vanguard',
    role: 'Assault',
    weaponName: 'M4 Pulse Rifle',
    description: 'Balanced armor and rapid laser-accurate rifle bursts.',
    primaryColor: '#3B82F6',
    secondaryColor: '#1E3A8A',
    accentColor: '#7DD3FC',
    visorColor: '#FDE047',
    maxHp: 120,
    maxShield: 40,
    speed: 265,
    damage: 22,
    pellets: 1,
    spreadRad: 0.045,
    fireCooldownMs: 135,
    bulletSpeed: 1080,
    bulletRange: 760,
    magSize: 28,
    reloadMs: 1250,
    dashCooldownMs: 2400,
    dashSpeed: 760,
    stats: { armor: 65, mobility: 68, firepower: 76, range: 82 },
  },
  {
    id: 'phantom',
    name: 'Phantom',
    role: 'Recon',
    weaponName: 'Volt SMG',
    description: 'Blistering speed, agile dash, and rapid close-range sprays.',
    primaryColor: '#10B981',
    secondaryColor: '#065F46',
    accentColor: '#6EE7B7',
    visorColor: '#38BDF8',
    maxHp: 95,
    maxShield: 35,
    speed: 320,
    damage: 15,
    pellets: 1,
    spreadRad: 0.09,
    fireCooldownMs: 85,
    bulletSpeed: 980,
    bulletRange: 560,
    magSize: 36,
    reloadMs: 1050,
    dashCooldownMs: 1650,
    dashSpeed: 880,
    stats: { armor: 46, mobility: 96, firepower: 74, range: 54 },
  },
  {
    id: 'titan',
    name: 'Titan',
    role: 'Heavy',
    weaponName: 'Breacher Shotgun',
    description: 'Reinforced exo-suit with a devastating 5-pellet spread blast.',
    primaryColor: '#F59E0B',
    secondaryColor: '#92400E',
    accentColor: '#FDE047',
    visorColor: '#F43F5E',
    maxHp: 165,
    maxShield: 60,
    speed: 222,
    damage: 16,
    pellets: 5,
    spreadRad: 0.24,
    fireCooldownMs: 620,
    bulletSpeed: 860,
    bulletRange: 390,
    magSize: 7,
    reloadMs: 1550,
    dashCooldownMs: 2800,
    dashSpeed: 690,
    stats: { armor: 96, mobility: 45, firepower: 92, range: 38 },
  },
  {
    id: 'valkyrie',
    name: 'Valkyrie',
    role: 'Marksman',
    weaponName: 'Rail Sniper',
    description: 'Precision high-velocity rail bolts that shred shields from afar.',
    primaryColor: '#F43F5E',
    secondaryColor: '#881337',
    accentColor: '#FDA4AF',
    visorColor: '#FDE047',
    maxHp: 100,
    maxShield: 35,
    speed: 274,
    damage: 64,
    pellets: 1,
    spreadRad: 0.008,
    fireCooldownMs: 740,
    bulletSpeed: 1520,
    bulletRange: 1120,
    magSize: 6,
    reloadMs: 1400,
    dashCooldownMs: 2300,
    dashSpeed: 770,
    stats: { armor: 50, mobility: 72, firepower: 96, range: 100 },
  },
];

export function getCharacterDef(
  id: StrikeZoneCharacterId | string | undefined
): StrikeZoneCharacterDef {
  return (
    STRIKE_ZONE_CHARACTERS.find((c) => c.id === id) ?? STRIKE_ZONE_CHARACTERS[0]
  );
}

export const ARENA_WIDTH = 1800;
export const ARENA_HEIGHT = 1100;
export const PLAYER_RADIUS = 22;
export const MATCH_DURATION_SEC = 150;
export const TARGET_SCORE_LIMIT = 15;
export const MAX_LOBBY_PLAYERS = 4;

export interface ArenaObstacle {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  kind: 'crate' | 'concrete' | 'barrier' | 'pillar';
}

export const ARENA_OBSTACLES: ArenaObstacle[] = [
  // Center courtyard fortified cover ring
  { id: 'c_top', x: 790, y: 420, w: 220, h: 48, kind: 'barrier' },
  { id: 'c_bot', x: 790, y: 632, w: 220, h: 48, kind: 'barrier' },
  { id: 'c_mid_l', x: 640, y: 500, w: 72, h: 72, kind: 'crate' },
  { id: 'c_mid_r', x: 1088, y: 500, w: 72, h: 72, kind: 'crate' },

  // West tactical compound
  { id: 'w_crate_1', x: 290, y: 250, w: 86, h: 86, kind: 'crate' },
  { id: 'w_crate_2', x: 376, y: 250, w: 68, h: 68, kind: 'crate' },
  { id: 'w_wall', x: 260, y: 500, w: 54, h: 160, kind: 'concrete' },
  { id: 'w_crate_3', x: 310, y: 760, w: 84, h: 84, kind: 'crate' },

  // East tactical compound
  { id: 'e_crate_1', x: 1424, y: 250, w: 86, h: 86, kind: 'crate' },
  { id: 'e_crate_2', x: 1356, y: 250, w: 68, h: 68, kind: 'crate' },
  { id: 'e_wall', x: 1486, y: 500, w: 54, h: 160, kind: 'concrete' },
  { id: 'e_crate_3', x: 1406, y: 760, w: 84, h: 84, kind: 'crate' },

  // North & South flanking pillars
  { id: 'n_pillar_l', x: 600, y: 185, w: 76, h: 76, kind: 'pillar' },
  { id: 'n_pillar_r', x: 1124, y: 185, w: 76, h: 76, kind: 'pillar' },
  { id: 's_pillar_l', x: 600, y: 840, w: 76, h: 76, kind: 'pillar' },
  { id: 's_pillar_r', x: 1124, y: 840, w: 76, h: 76, kind: 'pillar' },

  // North / South sandbag barriers
  { id: 'n_bar', x: 830, y: 170, w: 140, h: 42, kind: 'barrier' },
  { id: 's_bar', x: 830, y: 888, w: 140, h: 42, kind: 'barrier' },
];

export const ARENA_SPAWN_POINTS: { x: number; y: number }[] = [
  { x: 150, y: 160 },
  { x: 1650, y: 160 },
  { x: 150, y: 940 },
  { x: 1650, y: 940 },
  { x: 900, y: 95 },
  { x: 900, y: 1005 },
  { x: 140, y: 550 },
  { x: 1660, y: 550 },
];

export interface PickupSpawnNode {
  id: string;
  x: number;
  y: number;
  kind: 'medkit' | 'shield' | 'speed';
}

export const PICKUP_SPAWN_NODES: PickupSpawnNode[] = [
  { id: 'pk_center', x: 900, y: 550, kind: 'shield' },
  { id: 'pk_nw', x: 495, y: 390, kind: 'medkit' },
  { id: 'pk_ne', x: 1305, y: 390, kind: 'medkit' },
  { id: 'pk_sw', x: 495, y: 710, kind: 'speed' },
  { id: 'pk_se', x: 1305, y: 710, kind: 'speed' },
];

export function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 4; i += 1) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return `SZ-${code}`;
}

export function normalizeRoomCode(raw: string): string {
  const cleaned = raw
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9-]/g, '');
  if (!cleaned) return '';
  if (cleaned.startsWith('SZ-')) return cleaned.slice(0, 7);
  if (cleaned.startsWith('SZ') && cleaned.length === 6) {
    return `SZ-${cleaned.slice(2)}`;
  }
  return `SZ-${cleaned.replace(/-/g, '').slice(0, 4)}`;
}

export interface StrikeZoneLobbyMember {
  uid: string;
  displayName: string;
  username: string;
  avatar: string;
  avatarDecoration?: string;
  characterId: StrikeZoneCharacterId;
  ready: boolean;
  isBot?: boolean;
  joinedAt: number;
}

export interface StrikeZoneLiveFighter {
  uid: string;
  displayName: string;
  username: string;
  avatar: string;
  characterId: StrikeZoneCharacterId;
  isBot: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  aimAngle: number;
  hp: number;
  maxHp: number;
  shield: number;
  maxShield: number;
  kills: number;
  deaths: number;
  damageDealt: number;
  alive: boolean;
  respawnAt: number;
  hitFlash: number;
  recoil: number;
  speedBoostUntil: number;
  walkPhase: number;
  dashingUntil: number;
}

export interface StrikeZoneKillFeedEntry {
  id: string;
  killerName: string;
  killerChar: StrikeZoneCharacterId;
  victimName: string;
  victimChar: StrikeZoneCharacterId;
  weaponName: string;
  timestamp: number;
}

export interface StrikeZoneActivePickup {
  id: string;
  x: number;
  y: number;
  kind: 'medkit' | 'shield' | 'speed';
  availableAt: number;
}

export interface StrikeZoneMatchSummary {
  roomCode: string;
  durationSec: number;
  winnerUid: string;
  winnerName: string;
  standings: Array<{
    uid: string;
    displayName: string;
    username: string;
    avatar: string;
    characterId: StrikeZoneCharacterId;
    isBot: boolean;
    kills: number;
    deaths: number;
    damageDealt: number;
  }>;
}
