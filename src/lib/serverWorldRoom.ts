export type WorldFloorTone = 'honey' | 'walnut' | 'birch' | 'lavender';
export type WorldLightingMood = 'cozy' | 'cinema' | 'daylight' | 'neon';
export type WorldZoneId =
  | 'hall'
  | 'cinema'
  | 'mezzanine'
  | 'kitchen'
  | 'bar'
  | 'reading'
  | 'games'
  | 'yard'
  | 'firepit';

export type WorldHairStyle =
  | 'swoop'
  | 'bun'
  | 'spiky'
  | 'bob'
  | 'afro'
  | 'ponytail'
  | 'mohawk'
  | 'curly'
  | 'sleek'
  | 'long';

export type WorldAccessory =
  | 'none'
  | 'glasses'
  | 'shades'
  | 'headphones'
  | 'cap'
  | 'beanie'
  | 'crown'
  | 'cat_ears'
  | 'bow'
  | 'halo';

export type WorldDrinkEffect = 'none' | 'tipsy' | 'speed' | 'bounce' | 'sparkle';

export interface WorldCharacterPreset {
  id: string;
  name: string;
  tagline: string;
  emoji: string;
  outfitHex: string;
  hairHex: string;
  skinHex: string;
  pantsHex: string;
  shoeHex: string;
  hairStyle: WorldHairStyle;
  accessory: WorldAccessory;
}

export interface WorldBarDrink {
  id: string;
  name: string;
  emoji: string;
  price: number;
  color: string;
  effect: WorldDrinkEffect;
  effectLabel: string;
  description: string;
  marcoLine: string;
  toastText: string;
}

export const WORLD_CHARACTERS: WorldCharacterPreset[] = [
  {
    id: 'luna',
    name: 'Luna',
    tagline: 'Cozy Cat-Ear Hoodie',
    emoji: '🐱',
    outfitHex: '#7c3aed',
    hairHex: '#3b1d5e',
    skinHex: '#f6cfb6',
    pantsHex: '#1f2937',
    shoeHex: '#a855f7',
    hairStyle: 'long',
    accessory: 'cat_ears',
  },
  {
    id: 'kai',
    name: 'Kai',
    tagline: 'Teal Streetwear Cap',
    emoji: '🧢',
    outfitHex: '#0d9488',
    hairHex: '#1d1d2b',
    skinHex: '#e8b490',
    pantsHex: '#1e293b',
    shoeHex: '#2dd4bf',
    hairStyle: 'spiky',
    accessory: 'cap',
  },
  {
    id: 'maya',
    name: 'Maya',
    tagline: 'Studio Glasses Chic',
    emoji: '👓',
    outfitHex: '#e11d48',
    hairHex: '#5a3222',
    skinHex: '#f1c2a0',
    pantsHex: '#312e81',
    shoeHex: '#fb7185',
    hairStyle: 'bun',
    accessory: 'glasses',
  },
  {
    id: 'leo',
    name: 'Leo',
    tagline: 'Golden Retro Shades',
    emoji: '🕶️',
    outfitHex: '#d97706',
    hairHex: '#3e2723',
    skinHex: '#c68a63',
    pantsHex: '#1e293b',
    shoeHex: '#fbbf24',
    hairStyle: 'curly',
    accessory: 'shades',
  },
  {
    id: 'nova',
    name: 'Nova',
    tagline: 'Lo-Fi Beats DJ',
    emoji: '🎧',
    outfitHex: '#4f46e5',
    hairHex: '#0f172a',
    skinHex: '#f6cfb6',
    pantsHex: '#1e1b4b',
    shoeHex: '#818cf8',
    hairStyle: 'bob',
    accessory: 'headphones',
  },
  {
    id: 'zara',
    name: 'Zara',
    tagline: 'Velvet Bow Idol',
    emoji: '🎀',
    outfitHex: '#db2777',
    hairHex: '#b85c52',
    skinHex: '#e9b997',
    pantsHex: '#3f1d38',
    shoeHex: '#f472b6',
    hairStyle: 'ponytail',
    accessory: 'bow',
  },
  {
    id: 'milo',
    name: 'Milo',
    tagline: 'Mint Skater Beanie',
    emoji: '🛹',
    outfitHex: '#059669',
    hairHex: '#d6ab66',
    skinHex: '#f6d4bc',
    pantsHex: '#334155',
    shoeHex: '#34d399',
    hairStyle: 'swoop',
    accessory: 'beanie',
  },
  {
    id: 'kora',
    name: 'Kora',
    tagline: 'Royal Villa Crown',
    emoji: '👑',
    outfitHex: '#be123c',
    hairHex: '#18181b',
    skinHex: '#8d5524',
    pantsHex: '#1f2937',
    shoeHex: '#facc15',
    hairStyle: 'afro',
    accessory: 'crown',
  },
  {
    id: 'arlo',
    name: 'Arlo',
    tagline: 'Cloud Halo Punk',
    emoji: '😇',
    outfitHex: '#475569',
    hairHex: '#e2e8f0',
    skinHex: '#f3c8ad',
    pantsHex: '#0f172a',
    shoeHex: '#fde047',
    hairStyle: 'mohawk',
    accessory: 'halo',
  },
  {
    id: 'sora',
    name: 'Sora',
    tagline: 'Ocean Breeze Ace',
    emoji: '🌊',
    outfitHex: '#0284c7',
    hairHex: '#9b72cf',
    skinHex: '#e2ae88',
    pantsHex: '#0c4a6e',
    shoeHex: '#38bdf8',
    hairStyle: 'sleek',
    accessory: 'none',
  },
];

export function getWorldCharacter(id?: string): WorldCharacterPreset {
  return WORLD_CHARACTERS.find((c) => c.id === id) ?? WORLD_CHARACTERS[0];
}

export const BAR_DRINKS: WorldBarDrink[] = [
  {
    id: 'sunset_cocktail',
    name: 'Sunset Cocktail',
    emoji: '🍹',
    price: 25,
    color: '#fb923c',
    effect: 'sparkle',
    effectLabel: 'Golden Sparkle',
    description: 'Citrus passion fruit with a fiery rim.',
    marcoLine: 'Fresh off the shaker! Enjoy the villa sunset.',
    toastText: 'Cheers! Sunset vibes 🍹',
  },
  {
    id: 'neon_mojito',
    name: 'Neon Mojito',
    emoji: '🍸',
    price: 20,
    color: '#34d399',
    effect: 'speed',
    effectLabel: 'Speed Boost',
    description: 'Crisp mint & lime that makes you zoom!',
    marcoLine: 'Watch out — that mint kicks in fast!',
    toastText: 'Zipping around on Neon Mojito! 🍸',
  },
  {
    id: 'galaxy_shot',
    name: 'Galaxy Shot',
    emoji: '🥃',
    price: 30,
    color: '#c084fc',
    effect: 'tipsy',
    effectLabel: 'Tipsy Sway',
    description: 'Shimmering purple Nebula pour. Wobble warning!',
    marcoLine: 'Whoa, bold order! Walk straight back to the sofa!',
    toastText: 'Whoa the room is spinning! 🥃',
  },
  {
    id: 'golden_champagne',
    name: 'Golden Champagne',
    emoji: '🥂',
    price: 45,
    color: '#fde047',
    effect: 'sparkle',
    effectLabel: 'VIP Toast',
    description: 'Top-shelf bubbly for celebrating with the squad.',
    marcoLine: 'Pop the cork! VIP treatment on the house side!',
    toastText: 'VIP toast to everyone here! 🥂',
  },
  {
    id: 'espresso_martini',
    name: 'Espresso Martini',
    emoji: '☕',
    price: 25,
    color: '#92400e',
    effect: 'bounce',
    effectLabel: 'Super Jump',
    description: 'Double shot espresso — leap to the ceiling!',
    marcoLine: 'Extra foam, extra jump! Try pressing Space!',
    toastText: 'Wide awake & bouncing! ☕',
  },
  {
    id: 'berry_mocktail',
    name: 'Berry Mocktail',
    emoji: '🥤',
    price: 15,
    color: '#f472b6',
    effect: 'sparkle',
    effectLabel: 'Sweet Glow',
    description: 'Alcohol-free wild berry fizz with crushed ice.',
    marcoLine: 'Zero proof, 100% villa charm.',
    toastText: 'Sweet berry fizz! 🥤',
  },
  {
    id: 'frosty_draft',
    name: 'Frosty Draft',
    emoji: '🍺',
    price: 18,
    color: '#facc15',
    effect: 'tipsy',
    effectLabel: 'Chill Wobble',
    description: 'Ice-cold frothy mug straight from the tap.',
    marcoLine: 'Served ice cold — cheers, friend!',
    toastText: 'Cheers from the bar! 🍺',
  },
  {
    id: 'spicy_popcorn',
    name: 'Cinema Popcorn',
    emoji: '🍿',
    price: 12,
    color: '#fbbf24',
    effect: 'none',
    effectLabel: 'Movie Snack',
    description: 'Warm buttered bucket perfect for movie night.',
    marcoLine: 'Grab a seat at the giant screen!',
    toastText: 'Movie night snack time! 🍿',
  },
];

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
  playbackTimeSec?: number;
  playbackUpdatedAtMs?: number;
  isBlobStream?: boolean;
  streamOwnerUid?: string;
  rev?: number;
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
  characterId?: string;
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
  { id: 'bar', label: 'Bar & Marco' },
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
  characterId: 'luna',
  avatarOutfit: '#7c3aed',
  avatarHair: '#3b1d5e',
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
  y?: number;
  z: number;
  rotY: number;
  jumpY?: number;
  isSitting: boolean;
  isMoving: boolean;
  isSpeaking?: boolean;
  outfitColor?: string;
  hairColor?: string;
  characterId?: string;
  heldDrinkEmoji?: string;
  heldDrinkColor?: string;
  drinkEffect?: WorldDrinkEffect;
  isDancing?: boolean;
  isSipping?: boolean;
  isWaving?: boolean;
  isCheers?: boolean;
  petId?: WorldPetId;
  auraId?: WorldAuraId;
  isTyping?: boolean;
  isSwimming?: boolean;
  bubbleText?: string;
  bubbleAtMs?: number;
  reactionEmoji?: string;
  reactionAtMs?: number;
  seq?: number;
  sessionId?: string;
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

export interface WorldSpeakerState {
  isPlaying: boolean;
  stopped?: boolean;
  trackId: string;
  title: string;
  artist: string;
  streamUrl: string;
  artworkUrl?: string;
  isLive?: boolean;
  startedAtMs: number;
  updatedAt: number;
  rev?: number;
  senderNowMs?: number;
}

export type WorldWeather = 'clear' | 'rain' | 'snow' | 'sunset' | 'sakura';
export type WorldPetId = 'none' | 'kitty' | 'shiba' | 'dragon' | 'owl' | 'bunny';
export type WorldAuraId = 'none' | 'stars' | 'hearts' | 'fire' | 'mint';
export type WorldGraphicsQuality = 'ultra' | 'balanced' | 'lite';
export type WorldCameraMode = 'third' | 'first' | 'drone';
export type WorldPartyFxKind = 'confetti' | 'fireworks' | 'lanterns' | 'summon';

export const WORLD_PETS: Array<{ id: WorldPetId; name: string; emoji: string; bodyHex: string; accentHex: string }> = [
  { id: 'none', name: 'No Pet', emoji: '🚫', bodyHex: '#334155', accentHex: '#64748b' },
  { id: 'kitty', name: 'Mochi Cat', emoji: '🐱', bodyHex: '#fde68a', accentHex: '#fb923c' },
  { id: 'shiba', name: 'Koda Shiba', emoji: '🐶', bodyHex: '#f59e0b', accentHex: '#fffbeb' },
  { id: 'dragon', name: 'Nova Dragon', emoji: '🐉', bodyHex: '#7c3aed', accentHex: '#22d3ee' },
  { id: 'owl', name: 'Hoot Owl', emoji: '🦉', bodyHex: '#92400e', accentHex: '#fde68a' },
  { id: 'bunny', name: 'Bun Bun', emoji: '🐰', bodyHex: '#fce7f3', accentHex: '#f472b6' },
];

export const WORLD_AURAS: Array<{ id: WorldAuraId; name: string; emoji: string; color: string }> = [
  { id: 'none', name: 'None', emoji: '✨', color: '#475569' },
  { id: 'stars', name: 'Starlight', emoji: '⭐', color: '#fde047' },
  { id: 'hearts', name: 'Love Glow', emoji: '💖', color: '#f472b6' },
  { id: 'fire', name: 'Ember Ring', emoji: '🔥', color: '#fb923c' },
  { id: 'mint', name: 'Neon Mint', emoji: '💫', color: '#34d399' },
];

export const WORLD_WEATHER_OPTIONS: Array<{ id: WorldWeather; label: string; emoji: string }> = [
  { id: 'clear', label: 'Starry Night', emoji: '🌙' },
  { id: 'sunset', label: 'Golden Sunset', emoji: '🌅' },
  { id: 'rain', label: 'Cozy Rain', emoji: '🌧️' },
  { id: 'snow', label: 'Winter Snow', emoji: '❄️' },
  { id: 'sakura', label: 'Sakura Petals', emoji: '🌸' },
];

export const MIXER_INGREDIENTS = [
  { id: 'lime', name: 'Lime', emoji: '🍋', color: '#84cc16', effect: 'speed' as WorldDrinkEffect },
  { id: 'berry', name: 'Wild Berry', emoji: '🫐', color: '#a855f7', effect: 'sparkle' as WorldDrinkEffect },
  { id: 'mint', name: 'Fresh Mint', emoji: '🌿', color: '#34d399', effect: 'speed' as WorldDrinkEffect },
  { id: 'espresso', name: 'Espresso', emoji: '☕', color: '#92400e', effect: 'bounce' as WorldDrinkEffect },
  { id: 'nebula', name: 'Nebula Syrup', emoji: '🔮', color: '#c084fc', effect: 'tipsy' as WorldDrinkEffect },
  { id: 'gold', name: 'Gold Leaf', emoji: '✨', color: '#fbbf24', effect: 'sparkle' as WorldDrinkEffect },
  { id: 'peach', name: 'Peach', emoji: '🍑', color: '#fb923c', effect: 'bounce' as WorldDrinkEffect },
  { id: 'ice', name: 'Glacier Ice', emoji: '🧊', color: '#38bdf8', effect: 'none' as WorldDrinkEffect },
];

export const TRUTH_OR_DARE_PROMPTS = [
  'TRUTH: What movie have you rewatched the most?',
  'DARE: Jump in the pool and hit Dance (G)!',
  'TRUTH: Who here has the best music taste?',
  'DARE: Order a Galaxy Shot from Marco and walk straight!',
  'TRUTH: What song is stuck in your head right now?',
  'DARE: Give a VIP toast to the room with Cheers (C)!',
  'TRUTH: Late-night cozy movie or loud rooftop party?',
  'DARE: Switch to a totally random character in the Locker!',
];

export const VILLA_TRIVIA: Array<{ q: string; options: string[]; answer: number }> = [
  { q: 'Which planet has the most prominent rings?', options: ['Mars', 'Saturn', 'Venus', 'Mercury'], answer: 1 },
  { q: 'What year was the first Toy Story released?', options: ['1992', '1995', '1998', '2001'], answer: 1 },
  { q: 'How many strings does a standard guitar have?', options: ['4', '5', '6', '8'], answer: 2 },
  { q: 'Which element has the symbol Au?', options: ['Silver', 'Argon', 'Gold', 'Copper'], answer: 2 },
  { q: 'What is the largest ocean on Earth?', options: ['Atlantic', 'Indian', 'Arctic', 'Pacific'], answer: 3 },
  { q: 'Who painted the Starry Night?', options: ['Monet', 'Van Gogh', 'Picasso', 'Da Vinci'], answer: 1 },
];

export interface WorldGuestbookNote {
  id: string;
  author: string;
  text: string;
  ts: number;
}

export interface WorldOutfitPreset {
  id: string;
  name: string;
  characterId: string;
  outfitHex: string;
  hairHex: string;
  petId: WorldPetId;
  auraId: WorldAuraId;
}

export interface WorldPartyEvent {
  kind: WorldPartyFxKind;
  senderName: string;
  x?: number;
  z?: number;
  ts: number;
}

