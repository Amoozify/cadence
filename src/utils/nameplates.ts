export type NameplateCategory = 'Dark & Noir' | 'Seasonal' | 'Neon & Energy' | 'Iconic';

export interface NameplateItem {
  id: string;
  name: string;
  category: NameplateCategory;
  price: number;
  badgeTag?: string;
  /** Left-to-right gradient fade ensuring avatar + text on the left stay super legible */
  overlayGradient: string;
  /** Right-side vivid art backdrop CSS background */
  artBackground: string;
  /** Optional subtle SVG data-uri or inline pattern class rendered on the right half */
  svgMotif:
    | 'moon-clouds'
    | 'yule-cat'
    | 'ice-skate'
    | 'emerald-sparks'
    | 'blood-moon'
    | 'eyes'
    | 'wolf-eye'
    | 'snow-day'
    | 'stars-stripes'
    | 'sakura'
    | 'cyber-grid'
    | 'gold-crown'
    | 'synth-sun'
    | 'ember'
    | 'ocean-wave'
    | 'neon-bolts';
  accentColor: string;
  /** Subtle tint applied to the member row border when equipped */
  borderColor: string;
  /** Text color override if light art is used; defaults to crisp white on dark plates */
  textColor?: string;
}

export const NAMEPLATE_CATEGORIES: NameplateCategory[] = [
  'Dark & Noir',
  'Seasonal',
  'Neon & Energy',
  'Iconic',
];

export const NAMEPLATES: NameplateItem[] = [
  {
    id: 'np-star-struck-noir',
    name: 'Star Struck Noir',
    category: 'Dark & Noir',
    price: 260,
    overlayGradient:
      'linear-gradient(90deg, rgba(16,18,26,0.96) 0%, rgba(16,18,26,0.82) 38%, rgba(16,18,26,0.22) 72%, rgba(10,12,18,0.12) 100%)',
    artBackground:
      'linear-gradient(135deg, #101219 0%, #1E2430 45%, #374151 100%)',
    svgMotif: 'moon-clouds',
    accentColor: '#E2E8F0',
    borderColor: '#64748B',
  },
  {
    id: 'np-yule-cat',
    name: 'Yule Cat',
    category: 'Seasonal',
    price: 320,
    badgeTag: 'LIMITED',
    overlayGradient:
      'linear-gradient(90deg, rgba(24,26,38,0.95) 0%, rgba(24,26,38,0.78) 36%, rgba(30,41,59,0.2) 70%, rgba(15,23,42,0.1) 100%)',
    artBackground:
      'linear-gradient(135deg, #1F2937 0%, #334155 55%, #475569 100%)',
    svgMotif: 'yule-cat',
    accentColor: '#FDE047',
    borderColor: '#EF4444',
  },
  {
    id: 'np-ice-skating',
    name: 'Frost Sky Skating',
    category: 'Seasonal',
    price: 420,
    badgeTag: 'POPULAR',
    overlayGradient:
      'linear-gradient(90deg, rgba(15,32,54,0.95) 0%, rgba(22,58,92,0.78) 38%, rgba(125,211,252,0.12) 72%, rgba(224,242,254,0.06) 100%)',
    artBackground:
      'linear-gradient(90deg, #0F2036 0%, #1D4E89 45%, #7DD3FC 80%, #E0F2FE 100%)',
    svgMotif: 'ice-skate',
    accentColor: '#BAE6FD',
    borderColor: '#38BDF8',
  },
  {
    id: 'np-emerald-doom',
    name: 'Emerald Doom',
    category: 'Neon & Energy',
    price: 380,
    overlayGradient:
      'linear-gradient(90deg, rgba(11,22,16,0.96) 0%, rgba(12,34,20,0.78) 38%, rgba(16,185,129,0.14) 72%, rgba(5,46,22,0.12) 100%)',
    artBackground:
      'linear-gradient(120deg, #09170F 0%, #064E3B 55%, #16A34A 100%)',
    svgMotif: 'emerald-sparks',
    accentColor: '#4ADE80',
    borderColor: '#22C55E',
  },
  {
    id: 'np-blood-moon',
    name: 'Dark Moon (Blood)',
    category: 'Dark & Noir',
    price: 390,
    badgeTag: 'HOT',
    overlayGradient:
      'linear-gradient(90deg, rgba(22,12,16,0.96) 0%, rgba(36,14,20,0.78) 36%, rgba(153,27,27,0.18) 68%, rgba(127,29,29,0.08) 100%)',
    artBackground:
      'linear-gradient(120deg, #160C10 0%, #450A0A 52%, #DC2626 100%)',
    svgMotif: 'blood-moon',
    accentColor: '#F87171',
    borderColor: '#EF4444',
  },
  {
    id: 'np-always-watching',
    name: 'Always Watching',
    category: 'Dark & Noir',
    price: 290,
    overlayGradient:
      'linear-gradient(90deg, rgba(8,8,12,0.97) 0%, rgba(12,12,18,0.82) 40%, rgba(12,12,18,0.18) 72%, rgba(0,0,0,0.08) 100%)',
    artBackground: 'linear-gradient(135deg, #050508 0%, #11131C 60%, #1E202B 100%)',
    svgMotif: 'eyes',
    accentColor: '#F1F5F9',
    borderColor: '#94A3B8',
  },
  {
    id: 'np-spirit-wolf',
    name: 'Spirit Wolf Noir',
    category: 'Dark & Noir',
    price: 310,
    overlayGradient:
      'linear-gradient(90deg, rgba(13,15,22,0.96) 0%, rgba(18,20,28,0.78) 38%, rgba(18,20,28,0.16) 72%, rgba(0,0,0,0.08) 100%)',
    artBackground: 'linear-gradient(135deg, #0D0F16 0%, #1F2430 55%, #4B5563 100%)',
    svgMotif: 'wolf-eye',
    accentColor: '#E5E7EB',
    borderColor: '#6B7280',
  },
  {
    id: 'np-snow-day',
    name: 'Snow Day Aurora',
    category: 'Seasonal',
    price: 260,
    overlayGradient:
      'linear-gradient(90deg, rgba(15,23,42,0.95) 0%, rgba(23,37,84,0.72) 38%, rgba(56,189,248,0.18) 72%, rgba(30,64,175,0.1) 100%)',
    artBackground:
      'linear-gradient(125deg, #0F172A 0%, #1E3A8A 52%, #38BDF8 100%)',
    svgMotif: 'snow-day',
    accentColor: '#7DD3FC',
    borderColor: '#38BDF8',
  },
  {
    id: 'np-stars-stripes',
    name: 'Liberty Stripes',
    category: 'Iconic',
    price: 340,
    badgeTag: 'CLASSIC',
    overlayGradient:
      'linear-gradient(90deg, rgba(17,24,48,0.95) 0%, rgba(23,37,84,0.76) 36%, rgba(30,58,138,0.22) 64%, rgba(159,18,57,0.08) 100%)',
    artBackground:
      'linear-gradient(90deg, #111827 0%, #1E3A8A 50%, #9F1239 100%)',
    svgMotif: 'stars-stripes',
    accentColor: '#FDE047',
    borderColor: '#F43F5E',
  },
  {
    id: 'np-sakura-breeze',
    name: 'Sakura Night',
    category: 'Seasonal',
    price: 360,
    overlayGradient:
      'linear-gradient(90deg, rgba(32,16,38,0.95) 0%, rgba(58,20,56,0.72) 38%, rgba(244,114,182,0.18) 74%, rgba(251,207,232,0.1) 100%)',
    artBackground:
      'linear-gradient(120deg, #1E1024 0%, #701A75 50%, #F472B6 100%)',
    svgMotif: 'sakura',
    accentColor: '#FBCFE8',
    borderColor: '#EC4899',
  },
  {
    id: 'np-cyber-grid',
    name: 'Cyber Horizon',
    category: 'Neon & Energy',
    price: 330,
    overlayGradient:
      'linear-gradient(90deg, rgba(14,16,34,0.96) 0%, rgba(24,22,64,0.76) 38%, rgba(6,182,212,0.2) 72%, rgba(236,72,153,0.15) 100%)',
    artBackground:
      'linear-gradient(120deg, #0E1022 0%, #312E81 48%, #06B6D4 100%)',
    svgMotif: 'cyber-grid',
    accentColor: '#22D3EE',
    borderColor: '#06B6D4',
  },
  {
    id: 'np-royal-gold',
    name: 'Royal Crown Gold',
    category: 'Iconic',
    price: 450,
    badgeTag: 'VIP',
    overlayGradient:
      'linear-gradient(90deg, rgba(22,18,12,0.96) 0%, rgba(44,30,10,0.76) 38%, rgba(245,158,11,0.18) 72%, rgba(253,224,71,0.1) 100%)',
    artBackground:
      'linear-gradient(125deg, #16120C 0%, #78350F 50%, #F59E0B 100%)',
    svgMotif: 'gold-crown',
    accentColor: '#FDE047',
    borderColor: '#FACC15',
  },
  {
    id: 'np-synth-sunset',
    name: 'Synthwave Dusk',
    category: 'Neon & Energy',
    price: 350,
    overlayGradient:
      'linear-gradient(90deg, rgba(20,12,38,0.96) 0%, rgba(46,16,74,0.72) 36%, rgba(219,39,119,0.18) 68%, rgba(251,146,60,0.12) 100%)',
    artBackground:
      'linear-gradient(120deg, #140C26 0%, #6D28D9 42%, #DB2777 72%, #FB923C 100%)',
    svgMotif: 'synth-sun',
    accentColor: '#FDE047',
    borderColor: '#EC4899',
  },
  {
    id: 'np-volcanic-ember',
    name: 'Volcanic Ember',
    category: 'Neon & Energy',
    price: 310,
    overlayGradient:
      'linear-gradient(90deg, rgba(22,11,10,0.96) 0%, rgba(48,16,10,0.76) 38%, rgba(234,88,12,0.18) 72%, rgba(250,204,21,0.1) 100%)',
    artBackground:
      'linear-gradient(125deg, #160B0A 0%, #7C2D12 52%, #EA580C 100%)',
    svgMotif: 'ember',
    accentColor: '#FDBA74',
    borderColor: '#F97316',
  },
  {
    id: 'np-ocean-abyss',
    name: 'Ocean Abyss',
    category: 'Iconic',
    price: 270,
    overlayGradient:
      'linear-gradient(90deg, rgba(8,20,34,0.96) 0%, rgba(12,42,66,0.74) 38%, rgba(14,165,233,0.18) 72%, rgba(45,212,191,0.12) 100%)',
    artBackground:
      'linear-gradient(120deg, #081422 0%, #0C4A6E 55%, #0EA5E9 100%)',
    svgMotif: 'ocean-wave',
    accentColor: '#5EEAD4',
    borderColor: '#0EA5E9',
  },
  {
    id: 'np-neon-thunder',
    name: 'Volt Lightning',
    category: 'Neon & Energy',
    price: 370,
    overlayGradient:
      'linear-gradient(90deg, rgba(14,14,28,0.96) 0%, rgba(30,27,75,0.74) 38%, rgba(168,85,247,0.2) 72%, rgba(56,189,248,0.12) 100%)',
    artBackground:
      'linear-gradient(125deg, #0E0E1C 0%, #4C1D95 52%, #A855F7 100%)',
    svgMotif: 'neon-bolts',
    accentColor: '#E9D5FF',
    borderColor: '#A855F7',
  },
];

export function findNameplate(id?: string | null): NameplateItem | null {
  if (!id) return null;
  return NAMEPLATES.find((n) => n.id === id) ?? null;
}

export const NAMEPLATES_CHANGED_EVENT = 'voskchat:nameplates-changed';

const OWNED_KEY_PREFIX = 'voskchat_owned_nameplates_';
const EQUIPPED_KEY_PREFIX = 'voskchat_equipped_nameplate_';

export function getOwnedNameplateIds(uid?: string): string[] {
  if (typeof window === 'undefined' || !uid) return [];
  try {
    const raw = window.localStorage.getItem(`${OWNED_KEY_PREFIX}${uid}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x) => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export function unlockNameplateId(uid: string, nameplateId: string): string[] {
  const prev = getOwnedNameplateIds(uid);
  const next = prev.includes(nameplateId) ? prev : [...prev, nameplateId];
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(`${OWNED_KEY_PREFIX}${uid}`, JSON.stringify(next));
      window.dispatchEvent(new CustomEvent(NAMEPLATES_CHANGED_EVENT));
    } catch {
      // ignore storage errors
    }
  }
  return next;
}

export function getEquippedNameplateId(uid?: string): string | null {
  if (typeof window === 'undefined' || !uid) return null;
  try {
    const raw = window.localStorage.getItem(`${EQUIPPED_KEY_PREFIX}${uid}`);
    return raw && findNameplate(raw) ? raw : null;
  } catch {
    return null;
  }
}

export function setEquippedNameplateId(uid: string, nameplateId: string | null): void {
  if (typeof window === 'undefined') return;
  try {
    if (!nameplateId) {
      window.localStorage.removeItem(`${EQUIPPED_KEY_PREFIX}${uid}`);
    } else {
      window.localStorage.setItem(`${EQUIPPED_KEY_PREFIX}${uid}`, nameplateId);
    }
    window.dispatchEvent(new CustomEvent(NAMEPLATES_CHANGED_EVENT));
  } catch {
    // ignore storage errors
  }
}
