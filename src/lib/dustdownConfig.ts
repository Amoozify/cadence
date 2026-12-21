export type DustdownCharacterId = 'lobo' | 'marshal' | 'rattler' | 'mesakid';

export interface DustdownCharacterSpec {
  id: DustdownCharacterId;
  name: string;
  role: string;
  weaponName: string;
  weaponKind: 'revolver' | 'rifle' | 'shotgun' | 'dual';
  ponchoPrimary: string;
  ponchoStripeA: string;
  ponchoStripeB: string;
  hatColor: string;
  bandColor: string;
  featherColor: string;
  pantsColor: string;
  accentHex: string;
  maxHp: number;
  moveSpeed: number;
  fireRateMs: number;
  damage: number;
  pellets: number;
  spreadRad: number;
  magSize: number;
  reloadMs: number;
  range: number;
  hasMustache: boolean;
  isPoncho: boolean;
}

export const DUSTDOWN_CHARACTERS: DustdownCharacterSpec[] = [
  {
    id: 'lobo',
    name: 'El Lobo',
    role: 'Poncho Drifter',
    weaponName: 'Peacemaker',
    weaponKind: 'revolver',
    ponchoPrimary: '#b8422a',
    ponchoStripeA: '#d9c59d',
    ponchoStripeB: '#8e2d1d',
    hatColor: '#1f1c1a',
    bandColor: '#7a5d3b',
    featherColor: '#6f1d1b',
    pantsColor: '#4a3520',
    accentHex: '#d97706',
    maxHp: 110,
    moveSpeed: 9.2,
    fireRateMs: 420,
    damage: 34,
    pellets: 1,
    spreadRad: 0.012,
    magSize: 6,
    reloadMs: 1350,
    range: 78,
    hasMustache: true,
    isPoncho: true,
  },
  {
    id: 'marshal',
    name: 'Marshal Red',
    role: 'Sharpshooter',
    weaponName: 'Winchester',
    weaponKind: 'rifle',
    ponchoPrimary: '#243c54',
    ponchoStripeA: '#d4a346',
    ponchoStripeB: '#182838',
    hatColor: '#6b4e34',
    bandColor: '#c89b3c',
    featherColor: '#e2c07d',
    pantsColor: '#2d2621',
    accentHex: '#38bdf8',
    maxHp: 100,
    moveSpeed: 9.0,
    fireRateMs: 620,
    damage: 48,
    pellets: 1,
    spreadRad: 0.005,
    magSize: 8,
    reloadMs: 1550,
    range: 105,
    hasMustache: true,
    isPoncho: false,
  },
  {
    id: 'rattler',
    name: 'Rattler',
    role: 'Saloon Brawler',
    weaponName: 'Coach Gun',
    weaponKind: 'shotgun',
    ponchoPrimary: '#4d5d38',
    ponchoStripeA: '#d8b46e',
    ponchoStripeB: '#333e24',
    hatColor: '#3a2b20',
    bandColor: '#a63a24',
    featherColor: '#c85a32',
    pantsColor: '#3d3024',
    accentHex: '#84cc16',
    maxHp: 135,
    moveSpeed: 8.4,
    fireRateMs: 760,
    damage: 14,
    pellets: 6,
    spreadRad: 0.085,
    magSize: 4,
    reloadMs: 1700,
    range: 34,
    hasMustache: true,
    isPoncho: true,
  },
  {
    id: 'mesakid',
    name: 'Mesa Kid',
    role: 'Quickdraw',
    weaponName: 'Twin Irons',
    weaponKind: 'dual',
    ponchoPrimary: '#2f6f73',
    ponchoStripeA: '#e5b869',
    ponchoStripeB: '#9e3b24',
    hatColor: '#5c4028',
    bandColor: '#1f1c1a',
    featherColor: '#e5b869',
    pantsColor: '#3d2c1e',
    accentHex: '#fbbf24',
    maxHp: 95,
    moveSpeed: 10.6,
    fireRateMs: 210,
    damage: 20,
    pellets: 1,
    spreadRad: 0.028,
    magSize: 12,
    reloadMs: 1450,
    range: 62,
    hasMustache: false,
    isPoncho: true,
  },
];

export const DUSTDOWN_COVER_IMAGE = '/assets/aistudio/image_aebe1232.png';

export const DUSTDOWN_TARGET_KILLS = 12;
export const DUSTDOWN_ARENA_HALF_W = 28;
export const DUSTDOWN_ARENA_HALF_L = 42;

export interface DustdownLobbyMember {
  uid: string;
  displayName: string;
  username: string;
  avatar: string;
  avatarDecoration?: string;
  characterId: DustdownCharacterId;
  ready: boolean;
  joinedAt: number;
}

export interface DustdownKillFeedEntry {
  id: string;
  killerName: string;
  victimName: string;
  weaponName: string;
  isHeadshot: boolean;
  ts: number;
}

export interface DustdownStanding {
  uid: string;
  displayName: string;
  avatar: string;
  characterId: DustdownCharacterId;
  kills: number;
  deaths: number;
  damageDealt: number;
  isBot?: boolean;
}

export interface DustdownMatchSummary {
  winnerUid: string;
  winnerName: string;
  standings: DustdownStanding[];
  endedAt: number;
}

export interface DustdownCollider {
  id: string;
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
  kind: 'building' | 'cover' | 'wagon';
}

export const DUSTDOWN_SPAWN_POINTS: Array<{ x: number; z: number; yaw: number }> = [
  { x: -10, z: -20, yaw: Math.PI * 0.1 },
  { x: 10, z: 20, yaw: -Math.PI * 0.9 },
  { x: -10, z: 18, yaw: Math.PI * 0.8 },
  { x: 10, z: -18, yaw: -Math.PI * 0.2 },
  { x: 0, z: -28, yaw: 0 },
  { x: 0, z: 28, yaw: Math.PI },
  { x: -14, z: 0, yaw: Math.PI * 0.5 },
  { x: 14, z: 0, yaw: -Math.PI * 0.5 },
];

export function getDustdownCharacter(
  id: DustdownCharacterId | string | undefined
): DustdownCharacterSpec {
  return (
    DUSTDOWN_CHARACTERS.find((c) => c.id === id) ?? DUSTDOWN_CHARACTERS[0]
  );
}

export function generateDustdownRoomCode(): string {
  const digits = Math.floor(1000 + Math.random() * 9000);
  return `DD-${digits}`;
}

export function normalizeDustdownRoomCode(raw: string): string | null {
  const cleaned = raw.trim().toUpperCase().replace(/[^A-Z0-9-]/g, '');
  if (!cleaned) return null;
  if (/^DD-\d{4}$/.test(cleaned)) return cleaned;
  const digitsOnly = cleaned.replace(/\D/g, '');
  if (digitsOnly.length === 4) return `DD-${digitsOnly}`;
  if (cleaned.length >= 4 && cleaned.length <= 8) return cleaned;
  return null;
}
