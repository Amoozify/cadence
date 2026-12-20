import { PIXEL_ANIMALS, type AnimalCategory, type PixelAnimalMeta } from './pixelAnimals';

export type BuddyCategory = 'Vocal Pixel' | 'Critter Pal' | 'Hero & Mage';

export interface ScreenBuddyPalette {
  outline: string;
  skin: string;
  skinShade: string;
  hair: string;
  hairLight: string;
  hairDark: string;
  eye: string;
  eyeGlow?: string;
  outfit: string;
  outfitShade: string;
  accent: string;
  trim: string;
  shoe: string;
  extra?: string;
}

export interface ScreenBuddyItem {
  id: string;
  name: string;
  category: BuddyCategory;
  price: number;
  description: string;
  accentColor: string;
  badgeTag?: string;
  variant:
    | 'drill'
    | 'twintail'
    | 'neko'
    | 'kitsune'
    | 'knight'
    | 'mage';
  palette: ScreenBuddyPalette;
  kind?: 'human' | 'animal';
  animalCategory?: AnimalCategory;
  animalMeta?: PixelAnimalMeta;
}

export const SCREEN_BUDDIES: ScreenBuddyItem[] = [
  {
    id: 'crimson_drill',
    name: 'Crimson Drill',
    category: 'Vocal Pixel',
    price: 160,
    description:
      'Energetic pixel diva with twin crimson spiral drills, bouncing ahoge, and a snappy stage walk.',
    accentColor: '#E11D48',
    badgeTag: 'Popular',
    variant: 'drill',
    palette: {
      outline: '#11131C',
      skin: '#F5D5B8',
      skinShade: '#DFB695',
      hair: '#E11D48',
      hairLight: '#FB7185',
      hairDark: '#9F1239',
      eye: '#11131C',
      eyeGlow: '#F43F5E',
      outfit: '#262936',
      outfitShade: '#181A24',
      accent: '#F43F5E',
      trim: '#FB7185',
      shoe: '#11131C',
      extra: '#FDA4AF',
    },
  },
  {
    id: 'aqua_twintail',
    name: 'Aqua Twin-Tail',
    category: 'Vocal Pixel',
    price: 180,
    description:
      'Cheerful pixel idol with sweeping turquoise twin-tails, magenta hair ribbons, and rhythmic footsteps.',
    accentColor: '#2DD4BF',
    badgeTag: 'Featured',
    variant: 'twintail',
    palette: {
      outline: '#11131C',
      skin: '#F5D5B8',
      skinShade: '#DFB695',
      hair: '#67D4CE',
      hairLight: '#A5F3FC',
      hairDark: '#2FA6A1',
      eye: '#11131C',
      eyeGlow: '#2DD4BF',
      outfit: '#34394A',
      outfitShade: '#202430',
      accent: '#38BDF8',
      trim: '#DB2777',
      shoe: '#11131C',
      extra: '#F43F5E',
    },
  },
  {
    id: 'starlight_neko',
    name: 'Starlight Neko',
    category: 'Critter Pal',
    price: 150,
    description:
      'Playful cat-eared buddy with a swishing pixel tail, golden collar bell, and cozy lavender hoodie.',
    accentColor: '#A855F7',
    badgeTag: 'Animated',
    variant: 'neko',
    palette: {
      outline: '#11131C',
      skin: '#F9DEC9',
      skinShade: '#E2BEA2',
      hair: '#C084FC',
      hairLight: '#E9D5FF',
      hairDark: '#7E22CE',
      eye: '#11131C',
      eyeGlow: '#FACC15',
      outfit: '#4C1D95',
      outfitShade: '#2E1065',
      accent: '#FDE047',
      trim: '#F472B6',
      shoe: '#1F2937',
      extra: '#1F2937',
    },
  },
  {
    id: 'cyber_kitsune',
    name: 'Cyber Kitsune',
    category: 'Critter Pal',
    price: 210,
    description:
      'Snow-white fox spirit in a sleek tech jacket with glowing cyan eyes and a bouncy orange-tipped tail.',
    accentColor: '#FB923C',
    variant: 'kitsune',
    palette: {
      outline: '#11131C',
      skin: '#F7DBC4',
      skinShade: '#DFBC9F',
      hair: '#F8FAFC',
      hairLight: '#FFFFFF',
      hairDark: '#CBD5E1',
      eye: '#11131C',
      eyeGlow: '#38BDF8',
      outfit: '#1E293B',
      outfitShade: '#0F172A',
      accent: '#FB923C',
      trim: '#38BDF8',
      shoe: '#11131C',
      extra: '#F97316',
    },
  },
  {
    id: 'sunbeam_knight',
    name: 'Sunbeam Knight',
    category: 'Hero & Mage',
    price: 170,
    description:
      'Tiny pixel paladin with golden hair, emerald tunic, and fearless marching boots.',
    accentColor: '#48E58B',
    variant: 'knight',
    palette: {
      outline: '#11131C',
      skin: '#F5D3B3',
      skinShade: '#DCAE88',
      hair: '#FACC15',
      hairLight: '#FEF08A',
      hairDark: '#CA8A04',
      eye: '#11131C',
      eyeGlow: '#34D399',
      outfit: '#10B981',
      outfitShade: '#047857',
      accent: '#FDE047',
      trim: '#94A3B8',
      shoe: '#78350F',
      extra: '#CBD5E1',
    },
  },
  {
    id: 'midnight_mage',
    name: 'Midnight Mage',
    category: 'Hero & Mage',
    price: 220,
    description:
      'Mini pixel wizard wearing an oversized starry hat with a golden buckle and mint hair.',
    accentColor: '#6366F1',
    badgeTag: 'Rare',
    variant: 'mage',
    palette: {
      outline: '#11131C',
      skin: '#F3D4BA',
      skinShade: '#D6B192',
      hair: '#6EE7B7',
      hairLight: '#A7F3D0',
      hairDark: '#10B981',
      eye: '#11131C',
      eyeGlow: '#FDE047',
      outfit: '#312E81',
      outfitShade: '#1E1B4B',
      accent: '#FDE047',
      trim: '#818CF8',
      shoe: '#1E1B4B',
      extra: '#4F46E5',
    },
  },
];

export const ALL_SCREEN_COMPANIONS: ScreenBuddyItem[] = [
  ...SCREEN_BUDDIES,
  ...PIXEL_ANIMALS,
];

export const SCREEN_BUDDY_MAP = new Map<string, ScreenBuddyItem>(
  ALL_SCREEN_COMPANIONS.map((item) => [item.id, item])
);

export function getScreenBuddyById(
  id: string | null | undefined
): ScreenBuddyItem | null {
  if (!id) return null;
  return SCREEN_BUDDY_MAP.get(id.trim()) ?? null;
}

export function sanitizeOwnedPets(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const entry of raw) {
    if (typeof entry !== 'string') continue;
    const item = getScreenBuddyById(entry);
    if (item && !seen.has(item.id)) {
      seen.add(item.id);
      out.push(item.id);
    }
  }
  return out;
}

export const MAX_ACTIVE_SCREEN_BUDDIES = 3;

export function sanitizeActivePets(
  raw: unknown,
  ownedPets: string[]
): string[] {
  if (!Array.isArray(raw)) return [];
  const ownedSet = new Set(ownedPets);
  const seen = new Set<string>();
  const out: string[] = [];
  for (const entry of raw) {
    if (typeof entry !== 'string') continue;
    const clean = entry.trim();
    if (ownedSet.has(clean) && !seen.has(clean)) {
      seen.add(clean);
      out.push(clean);
    }
  }
  return out.slice(0, MAX_ACTIVE_SCREEN_BUDDIES);
}

export interface ScreenBuddyBehaviorPrefs {
  animationsEnabled: boolean;
  conversationsEnabled: boolean;
}

const BUDDY_PREFS_STORAGE_KEY = 'cadence_screen_buddy_prefs_v1';
export const SCREEN_BUDDY_PREFS_EVENT = 'cadence:screen-buddy-prefs-changed';

export function getScreenBuddyPrefs(): ScreenBuddyBehaviorPrefs {
  if (typeof window === 'undefined') {
    return { animationsEnabled: true, conversationsEnabled: true };
  }
  try {
    const raw = window.localStorage.getItem(BUDDY_PREFS_STORAGE_KEY);
    if (!raw) return { animationsEnabled: true, conversationsEnabled: true };
    const parsed = JSON.parse(raw) as Partial<ScreenBuddyBehaviorPrefs>;
    return {
      animationsEnabled: parsed.animationsEnabled !== false,
      conversationsEnabled: parsed.conversationsEnabled !== false,
    };
  } catch {
    return { animationsEnabled: true, conversationsEnabled: true };
  }
}

export function setScreenBuddyPrefs(
  patch: Partial<ScreenBuddyBehaviorPrefs>
): ScreenBuddyBehaviorPrefs {
  const current = getScreenBuddyPrefs();
  const next: ScreenBuddyBehaviorPrefs = {
    animationsEnabled:
      patch.animationsEnabled !== undefined
        ? patch.animationsEnabled
        : current.animationsEnabled,
    conversationsEnabled:
      patch.conversationsEnabled !== undefined
        ? patch.conversationsEnabled
        : current.conversationsEnabled,
  };
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(BUDDY_PREFS_STORAGE_KEY, JSON.stringify(next));
      window.dispatchEvent(
        new CustomEvent<ScreenBuddyBehaviorPrefs>(SCREEN_BUDDY_PREFS_EVENT, {
          detail: next,
        })
      );
    } catch {
      // Ignore storage / event errors
    }
  }
  return next;
}

