import {
  VoskPlusBilling,
  VoskPlusSubscription,
  VoskPlusTier,
} from '../types/voice';

export const VOSKPLUS_ASSETS = {
  heroBanner: '/src/assets/images/voskplus_hero_banner_1797613357704.jpg',
  mascotJetpack: '/src/assets/images/voskplus_mascot_jetpack_transparent.png',
  engineEarly: '/src/assets/images/voskplus_engine_early_1797613357016.jpg',
  emojiGame: '/src/assets/images/voskplus_emoji_game_1797613357364.jpg',
  hdStream: '/src/assets/images/voskplus_hd_stream_1797613359282.jpg',
  vcoin2x: '/src/assets/images/voskplus_vcoin_2x_1797617592001.jpg',
  soundpad: '/src/assets/images/voskplus_soundpad_1797617591023.jpg',
  gamesSoon: '/src/assets/images/voskplus_games_soon_1797617592693.jpg',
  adminRole: '/src/assets/images/voskplus_admin_role_1797617591493.jpg',
} as const;

export const VOSK_PLUS_QUEST_MULTIPLIER = 2;

export function getVcoinWithMultiplier(
  baseAmount: number,
  activeTier?: VoskPlusTier | null
): number {
  const clean = Math.max(0, Math.floor(baseAmount));
  if (!activeTier) return clean;
  return Math.round(clean * VOSK_PLUS_QUEST_MULTIPLIER);
}

export interface VoskPlusPlanSpec {
  tier: VoskPlusTier;
  name: string;
  tagline: string;
  monthlyPrice: number;
  yearlyPrice: number;
  yearlyPerMonth: number;
  accentColor: string;
  features: string[];
}

export const VOSK_PLUS_PLANS: Record<VoskPlusTier, VoskPlusPlanSpec> = {
  basic: {
    tier: 'basic',
    name: 'Vosk+ Core',
    tagline: 'Essential studio perks, 100,000+ Super Emojis, and 2x Quest Vcoin.',
    monthlyPrice: 1200,
    yearlyPrice: 12000,
    yearlyPerMonth: 1000,
    accentColor: '#4B55F6',
    features: [
      '100,000+ Super Emoji Vault & animated reactions',
      '2x Vcoin rewards on Daily & Voice quests',
      '50 MB media & file uploads anywhere',
      'Signature Vosk+ Core crest next to your name',
    ],
  },
  plus: {
    tier: 'plus',
    name: 'Vosk+',
    tagline: 'Full Voskchat Studio Pass — exclusive worlds, 4K streams & profile flair.',
    monthlyPrice: 2800,
    yearlyPrice: 28000,
    yearlyPerMonth: 2333,
    accentColor: '#22D3EE',
    features: [
      '12 Full-App World Themes (Cyberpunk, Vice VI, Aurora, Sakura & more)',
      '100,000+ Super Emoji Vault & unlimited Super Reactions',
      'Earn 2x more Vcoin + Voice Soundpad & Main Channel Admin Role',
      '4K 60FPS Soundstage & Screen Streaming + 1 GB uploads',
      'Online Games with friends (Coming Soon) & 2 Server Boosts',
    ],
  },
};

export type AppWorldThemeId =
  | 'default'
  | 'cyberpunk'
  | 'gtavi'
  | 'halloween'
  | 'matrix'
  | 'crimson'
  | 'aurora'
  | 'solar'
  | 'sakura'
  | 'ocean'
  | 'lavender'
  | 'mocha'
  | 'purple_glass';

export interface VoskPlusThemePreset {
  id: AppWorldThemeId;
  name: string;
  subtitle: string;
  badgeText: string;
  mode: 'dark' | 'light';
  requiresVoskPlus: boolean;
  swatchClasses: [string, string, string];
  sidebarClass: string;
  chatClass: string;
  accentClass: string;
  previewAtmosphereClass: string;
}

export const VOSK_PLUS_THEMES: VoskPlusThemePreset[] = [
  {
    id: 'default',
    name: 'Voskchat Classic',
    subtitle: 'Original crisp studio workspace',
    badgeText: 'FREE',
    mode: 'dark',
    requiresVoskPlus: false,
    swatchClasses: ['bg-[#151928]', 'bg-[#4B55F6]', 'bg-[#48E58B]'],
    sidebarClass: 'bg-[#151928] text-[#CBD3F2]',
    chatClass: 'bg-[#1D2235] text-[#F1F4FF]',
    accentClass: 'bg-[#4B55F6] text-white',
    previewAtmosphereClass: 'from-[#151928] via-[#1D2235] to-[#262E4D]',
  },
  {
    id: 'purple_glass',
    name: 'Purple Glass',
    subtitle: 'Frosted obsidian-violet glass with soft translucent depth',
    badgeText: 'FREE',
    mode: 'dark',
    requiresVoskPlus: false,
    swatchClasses: ['bg-[#120A21]', 'bg-[#9333EA]', 'bg-[#C4B5FD]'],
    sidebarClass: 'bg-[#160D28]/70 text-[#EDE9FE]',
    chatClass: 'bg-[#1E1236]/65 text-[#F5F3FF]',
    accentClass: 'bg-gradient-to-r from-[#7C3AED] to-[#C084FC] text-white',
    previewAtmosphereClass: 'from-[#0E071B] via-[#2B1452] to-[#5B21B6]',
  },
  {
    id: 'cyberpunk',
    name: 'Cyberpunk 2099',
    subtitle: 'Neon Night-City HUD, scanlines & acid cyan glow',
    badgeText: 'VOSK+ WORLD',
    mode: 'dark',
    requiresVoskPlus: true,
    swatchClasses: ['bg-[#090B16]', 'bg-[#00F0FF]', 'bg-[#FCEE0A]'],
    sidebarClass: 'bg-[#090B16] text-[#8FFBFF]',
    chatClass: 'bg-[#0E1324] text-[#FCEE0A]',
    accentClass: 'bg-[#00F0FF] text-[#050814]',
    previewAtmosphereClass: 'from-[#060916] via-[#0B152B] to-[#300B2E]',
  },
  {
    id: 'gtavi',
    name: 'Vice City VI',
    subtitle: 'Miami palm dusk, hot sunset neon & coastal haze',
    badgeText: 'VOSK+ WORLD',
    mode: 'dark',
    requiresVoskPlus: true,
    swatchClasses: ['bg-[#1A0B2E]', 'bg-[#FF4DA6]', 'bg-[#FF9F43]'],
    sidebarClass: 'bg-[#1A0B2E] text-[#FFD1E8]',
    chatClass: 'bg-[#24103D] text-[#FFF0F8]',
    accentClass: 'bg-gradient-to-r from-[#FF4DA6] to-[#FF9F43] text-white',
    previewAtmosphereClass: 'from-[#1A0B2E] via-[#4C1259] to-[#D95B43]',
  },
  {
    id: 'halloween',
    name: 'Spooky Hollow',
    subtitle: 'Drifting bats, pumpkin embers & spectral violet fog',
    badgeText: 'VOSK+ WORLD',
    mode: 'dark',
    requiresVoskPlus: true,
    swatchClasses: ['bg-[#140B1C]', 'bg-[#FF6B1A]', 'bg-[#9D4EDD]'],
    sidebarClass: 'bg-[#140B1C] text-[#FCD9B8]',
    chatClass: 'bg-[#1D1029] text-[#FFF3E6]',
    accentClass: 'bg-[#FF6B1A] text-[#140B1C]',
    previewAtmosphereClass: 'from-[#120A19] via-[#2B123F] to-[#4A1B0D]',
  },
  {
    id: 'matrix',
    name: 'Synth Grid',
    subtitle: 'Terminal emerald matrix & phosphor pulse',
    badgeText: 'VOSK+ WORLD',
    mode: 'dark',
    requiresVoskPlus: true,
    swatchClasses: ['bg-[#04110A]', 'bg-[#00FF87]', 'bg-[#10B981]'],
    sidebarClass: 'bg-[#04110A] text-[#A7F3D0]',
    chatClass: 'bg-[#071A10] text-[#ECFDF5]',
    accentClass: 'bg-[#00FF87] text-[#04110A]',
    previewAtmosphereClass: 'from-[#030D07] via-[#062414] to-[#0C3D23]',
  },
  {
    id: 'crimson',
    name: 'Crimson Arcade',
    subtitle: 'Ruby neon, warm coral & obsidian shadows',
    badgeText: 'VOSK+ WORLD',
    mode: 'dark',
    requiresVoskPlus: true,
    swatchClasses: ['bg-[#1A080C]', 'bg-[#F43F5E]', 'bg-[#FB7185]'],
    sidebarClass: 'bg-[#1A080C] text-[#FECDD3]',
    chatClass: 'bg-[#260D12] text-[#FFF1F2]',
    accentClass: 'bg-gradient-to-r from-[#E11D48] to-[#F97316] text-white',
    previewAtmosphereClass: 'from-[#18070B] via-[#3A0E18] to-[#6B1226]',
  },
  {
    id: 'aurora',
    name: 'Aurora Borealis',
    subtitle: 'Northern lights teal, icy cyan & violet sky',
    badgeText: 'VOSK+ WORLD',
    mode: 'dark',
    requiresVoskPlus: true,
    swatchClasses: ['bg-[#08151E]', 'bg-[#2DD4BF]', 'bg-[#818CF8]'],
    sidebarClass: 'bg-[#08151E] text-[#CCFBF1]',
    chatClass: 'bg-[#0D212F] text-[#F0FDFA]',
    accentClass: 'bg-gradient-to-r from-[#14B8A6] to-[#6366F1] text-white',
    previewAtmosphereClass: 'from-[#07141C] via-[#0F313D] to-[#2B1F56]',
  },
  {
    id: 'solar',
    name: 'Solar Gold',
    subtitle: 'Molten amber, studio gold & dark espresso',
    badgeText: 'VOSK+ WORLD',
    mode: 'dark',
    requiresVoskPlus: true,
    swatchClasses: ['bg-[#1A1206]', 'bg-[#F59E0B]', 'bg-[#FDE047]'],
    sidebarClass: 'bg-[#1A1206] text-[#FEF3C7]',
    chatClass: 'bg-[#261A09] text-[#FFFBEB]',
    accentClass: 'bg-gradient-to-r from-[#D97706] to-[#FBBF24] text-[#1A1206]',
    previewAtmosphereClass: 'from-[#181005] via-[#382307] to-[#6E4409]',
  },
  {
    id: 'sakura',
    name: 'Sakura Bloom',
    subtitle: 'Soft blossom rose, petal blush & velvet plum',
    badgeText: 'VOSK+ WORLD',
    mode: 'light',
    requiresVoskPlus: true,
    swatchClasses: ['bg-[#FFF0F6]', 'bg-[#EC4899]', 'bg-[#F9A8D4]'],
    sidebarClass: 'bg-[#2A1020] text-[#FBCFE8]',
    chatClass: 'bg-[#36162B] text-[#FDF2F8]',
    accentClass: 'bg-gradient-to-r from-[#EC4899] to-[#F472B6] text-white',
    previewAtmosphereClass: 'from-[#2A1020] via-[#5C1C41] to-[#BE185D]',
  },
  {
    id: 'ocean',
    name: 'Deep Abyss',
    subtitle: 'Sapphire trench, electric cobalt & aqua mist',
    badgeText: 'VOSK+ WORLD',
    mode: 'dark',
    requiresVoskPlus: true,
    swatchClasses: ['bg-[#061224]', 'bg-[#0EA5E9]', 'bg-[#38BDF8]'],
    sidebarClass: 'bg-[#061224] text-[#BAE6FD]',
    chatClass: 'bg-[#0A1D38] text-[#F0F9FF]',
    accentClass: 'bg-gradient-to-r from-[#0284C7] to-[#38BDF8] text-white',
    previewAtmosphereClass: 'from-[#040E1C] via-[#0B2B52] to-[#0E5E84]',
  },
  {
    id: 'lavender',
    name: 'Velvet Lavender',
    subtitle: 'Dreamy lilac, royal orchid & deep indigo',
    badgeText: 'VOSK+ WORLD',
    mode: 'light',
    requiresVoskPlus: true,
    swatchClasses: ['bg-[#F3E8FF]', 'bg-[#9333EA]', 'bg-[#C084FC]'],
    sidebarClass: 'bg-[#1D1030] text-[#E9D5FF]',
    chatClass: 'bg-[#281642] text-[#FAF5FF]',
    accentClass: 'bg-gradient-to-r from-[#7E22CE] to-[#A855F7] text-white',
    previewAtmosphereClass: 'from-[#1C0F2E] via-[#3B1966] to-[#6B21A8]',
  },
  {
    id: 'mocha',
    name: 'Espresso Studio',
    subtitle: 'Cozy roasted cocoa, caramel & warm cream',
    badgeText: 'VOSK+ WORLD',
    mode: 'dark',
    requiresVoskPlus: true,
    swatchClasses: ['bg-[#1C1410]', 'bg-[#C27848]', 'bg-[#E6B89C]'],
    sidebarClass: 'bg-[#1C1410] text-[#EED9C4]',
    chatClass: 'bg-[#261B15] text-[#FAF3EB]',
    accentClass: 'bg-gradient-to-r from-[#B45309] to-[#D97706] text-white',
    previewAtmosphereClass: 'from-[#18100C] via-[#352217] to-[#6B442A]',
  },
];

const APP_WORLD_THEME_STORAGE_KEY = 'voskchat_world_theme_v1';

export function isValidAppWorldThemeId(id: unknown): id is AppWorldThemeId {
  return (
    id === 'default' ||
    id === 'cyberpunk' ||
    id === 'gtavi' ||
    id === 'halloween' ||
    id === 'matrix' ||
    id === 'crimson' ||
    id === 'aurora' ||
    id === 'solar' ||
    id === 'sakura' ||
    id === 'ocean' ||
    id === 'lavender' ||
    id === 'mocha' ||
    id === 'purple_glass'
  );
}

export function isFreeAppWorldThemeId(id: AppWorldThemeId): boolean {
  return id === 'default' || id === 'purple_glass';
}

export function getSavedAppWorldTheme(): AppWorldThemeId {
  if (typeof window === 'undefined') return 'default';
  try {
    const raw = window.localStorage.getItem(APP_WORLD_THEME_STORAGE_KEY);
    return isValidAppWorldThemeId(raw) ? raw : 'default';
  } catch {
    return 'default';
  }
}

export function applyAppWorldTheme(
  themeId: AppWorldThemeId,
  isSubscribed: boolean
): AppWorldThemeId {
  const effective: AppWorldThemeId =
    isValidAppWorldThemeId(themeId) &&
    (isSubscribed || isFreeAppWorldThemeId(themeId))
      ? themeId
      : 'default';

  if (typeof document !== 'undefined') {
    const root = document.documentElement;
    if (effective === 'default') {
      root.removeAttribute('data-vosk-theme');
    } else {
      root.setAttribute('data-vosk-theme', effective);
    }
  }
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(APP_WORLD_THEME_STORAGE_KEY, effective);
    } catch {
      // Ignore storage failures
    }
  }
  return effective;
}

export function getVoskPlusPrice(
  tier: VoskPlusTier,
  billing: VoskPlusBilling
): number {
  const plan = VOSK_PLUS_PLANS[tier];
  return billing === 'yearly' ? plan.yearlyPrice : plan.monthlyPrice;
}

export function getVoskPlusUpgradePrice(
  currentSub: VoskPlusSubscription | null | undefined,
  targetTier: VoskPlusTier,
  targetBilling: VoskPlusBilling,
  nowMs: number = Date.now()
): { price: number; isUpgrade: boolean; isAlreadyCovered: boolean } {
  const fullPrice = getVoskPlusPrice(targetTier, targetBilling);
  const activeTier = getActiveVoskPlusTier(currentSub, nowMs);
  if (!activeTier) {
    return { price: fullPrice, isUpgrade: false, isAlreadyCovered: false };
  }
  if (activeTier === 'plus') {
    return { price: fullPrice, isUpgrade: false, isAlreadyCovered: true };
  }
  if (activeTier === 'basic' && targetTier === 'basic') {
    return { price: fullPrice, isUpgrade: false, isAlreadyCovered: true };
  }
  // Upgrading from active Basic -> Plus: charge only the tier difference
  const basicEquivalent = getVoskPlusPrice('basic', targetBilling);
  return {
    price: Math.max(400, fullPrice - basicEquivalent),
    isUpgrade: true,
    isAlreadyCovered: false,
  };
}

export function getVoskPlusDurationMs(billing: VoskPlusBilling): number {
  const days = billing === 'yearly' ? 365 : 30;
  return days * 24 * 60 * 60 * 1000;
}

export function sanitizeVoskPlusSubscription(
  raw: unknown
): VoskPlusSubscription | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const tier =
    obj.tier === 'basic' || obj.tier === 'plus' ? obj.tier : null;
  const billing =
    obj.billing === 'monthly' || obj.billing === 'yearly'
      ? obj.billing
      : 'monthly';
  if (!tier) return null;

  const startedAtMs = Math.max(0, Math.floor(Number(obj.startedAtMs ?? 0)) || 0);
  const expiresAtMs = Math.max(0, Math.floor(Number(obj.expiresAtMs ?? 0)) || 0);
  if (expiresAtMs <= 0) return null;

  const themeAccent =
    typeof obj.themeAccent === 'string' && isValidAppWorldThemeId(obj.themeAccent.trim())
      ? obj.themeAccent.trim()
      : undefined;

  return {
    tier,
    billing,
    startedAtMs: startedAtMs || Date.now(),
    expiresAtMs,
    ...(themeAccent ? { themeAccent } : {}),
  };
}

export function isVoskPlusActive(
  sub?: VoskPlusSubscription | null,
  nowMs: number = Date.now()
): boolean {
  return Boolean(sub && sub.expiresAtMs > nowMs);
}

export function getActiveVoskPlusTier(
  sub?: VoskPlusSubscription | null,
  nowMs: number = Date.now()
): VoskPlusTier | null {
  if (!sub || sub.expiresAtMs <= nowMs) return null;
  return sub.tier;
}

export function mergeVoskPlusSubscriptions(
  a?: VoskPlusSubscription | null,
  b?: VoskPlusSubscription | null
): VoskPlusSubscription | null {
  const cleanA = sanitizeVoskPlusSubscription(a);
  const cleanB = sanitizeVoskPlusSubscription(b);
  if (!cleanA) return cleanB;
  if (!cleanB) return cleanA;
  if (cleanA.tier === 'plus' && cleanB.tier === 'basic' && cleanA.expiresAtMs > Date.now()) {
    return cleanA;
  }
  if (cleanB.tier === 'plus' && cleanA.tier === 'basic' && cleanB.expiresAtMs > Date.now()) {
    return cleanB;
  }
  return cleanB.expiresAtMs >= cleanA.expiresAtMs ? cleanB : cleanA;
}
