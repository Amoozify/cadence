export type DecorationCategory =
  | 'Cosmic & Energy'
  | 'Arcane & Mythic'
  | 'Cyber & Neon';

export interface AvatarDecorationItem {
  id: string;
  name: string;
  category: DecorationCategory;
  price: number;
  description: string;
  accentColor: string;
  badgeTag?: string;
}

export const AVATAR_DECORATIONS: AvatarDecorationItem[] = [
  {
    id: 'cyclops_visor',
    name: 'Optic Visor',
    category: 'Cosmic & Energy',
    price: 150,
    description: 'Golden tactical visor perched above your avatar with a glowing ruby beam.',
    accentColor: '#FACC15',
    badgeTag: 'Popular',
  },
  {
    id: 'gambit_cards',
    name: 'Kinetic Cards',
    category: 'Arcane & Mythic',
    price: 220,
    description: 'Charged magenta playing cards and neon kinetic energy swirling around you.',
    accentColor: '#EC4899',
    badgeTag: 'Animated',
  },
  {
    id: 'nightcrawler_mist',
    name: 'Shadow Mist',
    category: 'Arcane & Mythic',
    price: 200,
    description: 'Swirling violet brimstone smoke crackling along the edge of your portrait.',
    accentColor: '#A855F7',
  },
  {
    id: 'golden_rings',
    name: 'Ten Golden Rings',
    category: 'Cosmic & Energy',
    price: 250,
    description: 'Mystic golden rings orbiting smoothly with a warm solar flare aura.',
    accentColor: '#F59E0B',
    badgeTag: 'Featured',
  },
  {
    id: 'sakura_petals',
    name: 'Sakura Drift',
    category: 'Arcane & Mythic',
    price: 140,
    description: 'Soft cherry-blossom petals drifting across a spring rosewood ring.',
    accentColor: '#FB7185',
  },
  {
    id: 'cyber_circuit',
    name: 'Neon Overdrive',
    category: 'Cyber & Neon',
    price: 180,
    description: 'Rotating cyan and indigo holographic HUD arcs with crisp corner ticks.',
    accentColor: '#38BDF8',
  },
  {
    id: 'galaxy_orbit',
    name: 'Astral Orbit',
    category: 'Cosmic & Energy',
    price: 240,
    description: 'Deep starlight halo with twinkling constellations and an orbiting ringed planet.',
    accentColor: '#818CF8',
  },
  {
    id: 'inferno_crown',
    name: 'Solar Crown',
    category: 'Cosmic & Energy',
    price: 260,
    description: 'Radiant golden-amber crown emblem hovering over blazing solar flares.',
    accentColor: '#FB923C',
  },
  {
    id: 'frost_crystal',
    name: 'Glacial Shard',
    category: 'Arcane & Mythic',
    price: 160,
    description: 'Sharp crystalline ice diamonds and arctic shimmer framing your avatar.',
    accentColor: '#67E8F9',
  },
  {
    id: 'cat_ears_neon',
    name: 'Neko Headset',
    category: 'Cyber & Neon',
    price: 120,
    description: 'Playful neon-lit cat ears and glowing audio sparks perched on your frame.',
    accentColor: '#C084FC',
  },
  {
    id: 'pixel_arcade',
    name: '8-Bit Champion',
    category: 'Cyber & Neon',
    price: 130,
    description: 'Retro arcade laurels and crisp golden sparkles celebrating high scores.',
    accentColor: '#48E58B',
  },
  {
    id: 'emerald_aura',
    name: 'Emerald Pulse',
    category: 'Cyber & Neon',
    price: 190,
    description: 'Electric mint equalizer arcs pulsing softly around your profile.',
    accentColor: '#34D399',
  },
];

export const AVATAR_DECORATION_MAP = new Map<string, AvatarDecorationItem>(
  AVATAR_DECORATIONS.map((item) => [item.id, item])
);

export function getAvatarDecorationById(
  id: string | null | undefined
): AvatarDecorationItem | null {
  if (!id) return null;
  const clean = id.startsWith('deco:') ? id.slice(5) : id;
  return AVATAR_DECORATION_MAP.get(clean) ?? null;
}

export function normalizeDecorationId(
  id: string | null | undefined
): string | null {
  const item = getAvatarDecorationById(id);
  return item ? item.id : null;
}

export function sanitizeOwnedDecorations(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const entry of raw) {
    const clean = normalizeDecorationId(typeof entry === 'string' ? entry : '');
    if (clean && !seen.has(clean)) {
      seen.add(clean);
      out.push(clean);
    }
  }
  return out;
}
