export type WorldFloorTone = 'honey' | 'walnut' | 'birch' | 'lavender';
export type WorldLightingMood = 'cozy' | 'cinema' | 'daylight' | 'neon';
export type WorldZoneId =
  | 'hall'
  | 'cinema'
  | 'mezzanine'
  | 'kitchen'
  | 'reading'
  | 'games'
  | 'yard'
  | 'firepit';

export interface ServerWorldFurniture {
  plants: boolean;
  fairyLights: boolean;
  coffeeTable: boolean;
  ottoman: boolean;
  armchairs: boolean;
  lamp: boolean;
  bookshelf: boolean;
  starryWalls: boolean;
  kittyBed: boolean;
}

export interface ServerWorldTvState {
  mode: 'idle' | 'ambient' | 'video' | 'embed';
  ambientPreset: 'lofi' | 'fireplace' | 'rain' | 'aurora';
  title: string;
  url: string;
  isPlaying: boolean;
  mediaId?: string;
  tmdbId?: string;
  mediaType?: 'movie' | 'series';
  season?: number;
  episode?: number;
  updatedAt?: number;
}

export interface ServerWorldDesign {
  wallColor: string;
  wainscotColor: string;
  floorTone: WorldFloorTone;
  rugColor: string;
  sofaColor: string;
  accentColor: string;
  lightingMood: WorldLightingMood;
  avatarOutfit: string;
  avatarHair: string;
  furniture: ServerWorldFurniture;
  tvState: ServerWorldTvState;
}

export const WORLD_WALL_PRESETS: Array<{ label: string; wall: string; wainscot: string }> = [
  { label: 'Starry Plum', wall: '#2f1d45', wainscot: '#1f1230' },
  { label: 'Berry Milk', wall: '#4b2346', wainscot: '#30152d' },
  { label: 'Midnight', wall: '#1d2542', wainscot: '#12182d' },
  { label: 'Matcha', wall: '#213f36', wainscot: '#142923' },
  { label: 'Warm Cocoa', wall: '#4a312b', wainscot: '#311f1b' },
  { label: 'Cloud Slate', wall: '#273044', wainscot: '#192030' },
];

export const WORLD_FLOOR_PRESETS: Array<{ id: WorldFloorTone; label: string; base: string; grain: string }> = [
  { id: 'honey', label: 'Honey Oak', base: '#a56e44', grain: '#7d4d2c' },
  { id: 'walnut', label: 'Walnut', base: '#623d28', grain: '#422617' },
  { id: 'birch', label: 'Birch', base: '#c9a47e', grain: '#a8815b' },
  { id: 'lavender', label: 'Moon Wood', base: '#493c61', grain: '#322845' },
];

export const WORLD_RUG_PRESETS: Array<{ label: string; hex: string }> = [
  { label: 'Plum', hex: '#4c1d6e' },
  { label: 'Burgundy', hex: '#6e213e' },
  { label: 'Indigo', hex: '#232e66' },
  { label: 'Sage', hex: '#21544b' },
  { label: 'Cream', hex: '#d8cbb8' },
];

export const WORLD_SOFA_PRESETS: Array<{ label: string; hex: string }> = [
  { label: 'Terracotta', hex: '#c85e3a' },
  { label: 'Violet', hex: '#6e45b8' },
  { label: 'Teal', hex: '#14727f' },
  { label: 'Blush', hex: '#c76482' },
  { label: 'Ochre', hex: '#c89b3c' },
];

export const WORLD_ACCENT_PRESETS: Array<{ label: string; hex: string }> = [
  { label: 'Violet', hex: '#a855f7' },
  { label: 'Pink', hex: '#ec4899' },
  { label: 'Cyan', hex: '#22d3ee' },
  { label: 'Amber', hex: '#f59e0b' },
  { label: 'Mint', hex: '#34d399' },
];

export const WORLD_OUTFIT_PRESETS: Array<{ label: string; hex: string }> = [
  { label: 'Purple', hex: '#7c3aed' },
  { label: 'Rose', hex: '#ec4899' },
  { label: 'Mint', hex: '#10b981' },
  { label: 'Sky', hex: '#38bdf8' },
  { label: 'Coral', hex: '#fb7185' },
  { label: 'Gold', hex: '#f59e0b' },
];

export const WORLD_HAIR_PRESETS: Array<{ label: string; hex: string }> = [
  { label: 'Chestnut', hex: '#5a3222' },
  { label: 'Midnight', hex: '#1d1d2b' },
  { label: 'Lilac', hex: '#9b72cf' },
  { label: 'Blonde', hex: '#d6ab66' },
  { label: 'Strawberry', hex: '#b85c52' },
];

export const WORLD_AMBIENT_SHOWS: Array<{
  id: ServerWorldTvState['ambientPreset'];
  label: string;
  subtitle: string;
}> = [
  { id: 'lofi', label: 'Lo-Fi Night Sky', subtitle: 'Drifting stars & soft violet waves' },
  { id: 'fireplace', label: 'Cozy Fireplace', subtitle: 'Warm glowing hearth embers' },
  { id: 'rain', label: 'Rainy Window', subtitle: 'Soft rain streaks on glass' },
  { id: 'aurora', label: 'Aurora Dream', subtitle: 'Northern lights over silhouettes' },
];

export const WORLD_ZONES: Array<{ id: WorldZoneId; label: string }> = [
  { id: 'hall', label: 'Grand Hall' },
  { id: 'cinema', label: 'Cinema' },
  { id: 'mezzanine', label: 'Balcony' },
  { id: 'kitchen', label: 'Kitchen' },
  { id: 'reading', label: 'Lounge & Cat' },
  { id: 'games', label: 'Games' },
  { id: 'yard', label: 'Pool & Yard' },
  { id: 'firepit', label: 'Firepit' },
];

export const DEFAULT_SERVER_WORLD_DESIGN: ServerWorldDesign = {
  wallColor: '#2f1d45',
  wainscotColor: '#1f1230',
  floorTone: 'honey',
  rugColor: '#4c1d6e',
  sofaColor: '#c85e3a',
  accentColor: '#a855f7',
  lightingMood: 'cozy',
  avatarOutfit: '#7c3aed',
  avatarHair: '#5a3222',
  furniture: {
    plants: true,
    fairyLights: true,
    coffeeTable: true,
    ottoman: true,
    armchairs: true,
    lamp: true,
    bookshelf: true,
    starryWalls: true,
    kittyBed: true,
  },
  tvState: {
    mode: 'idle',
    ambientPreset: 'lofi',
    title: 'Voskchat 3D Cinema',
    url: '',
    isPlaying: true,
  },
};

const STORAGE_PREFIX = 'voskchat_server_world_v2_';

export function loadServerWorldDesign(serverId: string): ServerWorldDesign {
  if (typeof window === 'undefined') return DEFAULT_SERVER_WORLD_DESIGN;
  try {
    const raw = window.localStorage.getItem(`${STORAGE_PREFIX}${serverId}`);
    if (!raw) return DEFAULT_SERVER_WORLD_DESIGN;
    const parsed = JSON.parse(raw) as Partial<ServerWorldDesign>;
    return {
      ...DEFAULT_SERVER_WORLD_DESIGN,
      ...parsed,
      furniture: {
        ...DEFAULT_SERVER_WORLD_DESIGN.furniture,
        ...(parsed.furniture ?? {}),
      },
      tvState: {
        ...DEFAULT_SERVER_WORLD_DESIGN.tvState,
        ...(parsed.tvState ?? {}),
      },
    };
  } catch {
    return DEFAULT_SERVER_WORLD_DESIGN;
  }
}

export function saveServerWorldDesign(serverId: string, design: ServerWorldDesign): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(`${STORAGE_PREFIX}${serverId}`, JSON.stringify(design));
  } catch {
    // Ignore storage quota errors
  }
}

export interface WorldAvatarProjection {
  uid: string;
  name: string;
  x: number;
  y: number;
  visible: boolean;
  isSelf: boolean;
  isSpeaking?: boolean;
  isSitting?: boolean;
  bubbleText?: string;
  reactionEmoji?: string;
}

export interface WorldRemotePeerState {
  uid: string;
  displayName: string;
  x: number;
  z: number;
  rotY: number;
  isSitting: boolean;
  isMoving: boolean;
  isSpeaking?: boolean;
  outfitColor?: string;
  hairColor?: string;
  bubbleText?: string;
  bubbleAtMs?: number;
  reactionEmoji?: string;
  reactionAtMs?: number;
  updatedAtMs: number;
}

export interface WorldScreenPoint {
  x: number;
  y: number;
}

export interface WorldScreenQuad {
  visible: boolean;
  tl: WorldScreenPoint;
  tr: WorldScreenPoint;
  br: WorldScreenPoint;
  bl: WorldScreenPoint;
}

