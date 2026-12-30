export type AppIconId =
  | 'classic'
  | 'midnight'
  | 'manga'
  | 'slate'
  | 'frost'
  | 'hologram'
  | 'pirate'
  | 'camo'
  | 'retrowave'
  | 'cosmic'
  | 'bubble_glass'
  | 'sakura'
  | 'pastel'
  | 'gamer'
  | 'circuit'
  | 'flame'
  | 'pride'
  | 'vice_limited';

export interface AppIconSpec {
  id: AppIconId;
  name: string;
  bgClass: string;
  bgCss: string;
  requiresVoskPlus: boolean;
  limited?: boolean;
  monoColor?: string;
  orbColor?: string;
  animated?: boolean;
}

export const APP_ICONS: AppIconSpec[] = [
  {
    id: 'classic',
    name: 'Classic Purple',
    bgClass: 'bg-gradient-to-br from-[#5B63F6] to-[#4338CA]',
    bgCss: 'linear-gradient(135deg, #5B63F6, #4338CA)',
    requiresVoskPlus: false,
  },
  {
    id: 'midnight',
    name: 'Midnight Void',
    bgClass: 'bg-[#09090D]',
    bgCss: '#09090D',
    requiresVoskPlus: true,
    orbColor: '#A855F7',
  },
  {
    id: 'manga',
    name: 'Manga Burst',
    bgClass: 'bg-[repeating-conic-gradient(#ffffff_0deg_12deg,#11131C_12deg_20deg)]',
    bgCss: 'repeating-conic-gradient(#ffffff 0deg 12deg, #11131C 12deg 20deg)',
    requiresVoskPlus: true,
  },
  {
    id: 'slate',
    name: 'Matte Slate',
    bgClass: 'bg-gradient-to-br from-[#374151] to-[#1F2937]',
    bgCss: 'linear-gradient(135deg, #374151, #1F2937)',
    requiresVoskPlus: true,
  },
  {
    id: 'frost',
    name: 'Pure Frost',
    bgClass: 'bg-gradient-to-br from-[#F8FAFC] to-[#E2E8F0]',
    bgCss: 'linear-gradient(135deg, #F8FAFC, #E2E8F0)',
    requiresVoskPlus: true,
  },
  {
    id: 'hologram',
    name: 'Holo Iridescent',
    bgClass: 'bg-gradient-to-tr from-[#A5B4FC] via-[#F9A8D4] to-[#67E8F9]',
    bgCss: 'linear-gradient(45deg, #A5B4FC, #F9A8D4, #67E8F9)',
    requiresVoskPlus: true,
  },
  {
    id: 'pirate',
    name: 'Timber Oak',
    bgClass: 'bg-gradient-to-br from-[#C67C4E] via-[#9C5221] to-[#6B3513]',
    bgCss: 'linear-gradient(135deg, #C67C4E, #6B3513)',
    requiresVoskPlus: true,
  },
  {
    id: 'camo',
    name: 'Olive Camo',
    bgClass: 'bg-gradient-to-br from-[#65754A] via-[#3F4A2C] to-[#988B59]',
    bgCss: 'linear-gradient(135deg, #65754A, #3F4A2C)',
    requiresVoskPlus: true,
  },
  {
    id: 'retrowave',
    name: 'Sunset Synth',
    bgClass: 'bg-gradient-to-b from-[#FDE047] via-[#F472B6] to-[#1E1B4B]',
    bgCss: 'linear-gradient(180deg, #FDE047, #F472B6, #1E1B4B)',
    requiresVoskPlus: true,
  },
  {
    id: 'cosmic',
    name: 'Cosmic Galaxy',
    bgClass: 'bg-gradient-to-br from-[#020617] via-[#1E1B4B] to-[#312E81]',
    bgCss: 'linear-gradient(135deg, #020617, #312E81)',
    requiresVoskPlus: true,
    orbColor: '#38BDF8',
  },
  {
    id: 'bubble_glass',
    name: 'Purple Glass',
    bgClass: 'bg-gradient-to-br from-[#7C3AED] via-[#A855F7] to-[#2E1065]',
    bgCss: 'linear-gradient(135deg, #7C3AED, #2E1065)',
    requiresVoskPlus: true,
    orbColor: '#E9D5FF',
    animated: true,
  },
  {
    id: 'sakura',
    name: 'Sakura Blossom',
    bgClass: 'bg-gradient-to-br from-[#FCE7F3] via-[#F9A8D4] to-[#60A5FA]',
    bgCss: 'linear-gradient(135deg, #FCE7F3, #60A5FA)',
    requiresVoskPlus: true,
  },
  {
    id: 'pastel',
    name: 'Cotton Candy',
    bgClass: 'bg-gradient-to-tr from-[#67E8F9] via-[#E9D5FF] to-[#F9A8D4]',
    bgCss: 'linear-gradient(45deg, #67E8F9, #E9D5FF, #F9A8D4)',
    requiresVoskPlus: true,
  },
  {
    id: 'gamer',
    name: 'Acid Cyber',
    bgClass: 'bg-gradient-to-br from-[#052E16] via-[#14532D] to-[#22C55E]',
    bgCss: 'linear-gradient(135deg, #052E16, #22C55E)',
    requiresVoskPlus: true,
    orbColor: '#4ADE80',
  },
  {
    id: 'circuit',
    name: 'Circuit Board',
    bgClass: 'bg-gradient-to-br from-[#064E3B] via-[#047857] to-[#0D9488]',
    bgCss: 'linear-gradient(135deg, #064E3B, #0D9488)',
    requiresVoskPlus: true,
  },
  {
    id: 'flame',
    name: 'Blaze Aura',
    bgClass: 'bg-gradient-to-tr from-[#7F1D1D] via-[#DC2626] to-[#FACC15]',
    bgCss: 'linear-gradient(45deg, #7F1D1D, #FACC15)',
    requiresVoskPlus: true,
  },
  {
    id: 'pride',
    name: 'Rainbow Pop',
    bgClass: 'bg-gradient-to-r from-[#EF4444] via-[#FACC15] via-[#22C55E] to-[#3B82F6]',
    bgCss: 'linear-gradient(90deg, #EF4444, #FACC15, #22C55E, #3B82F6)',
    requiresVoskPlus: true,
  },
  {
    id: 'vice_limited',
    name: 'Vice Dusk',
    bgClass: 'bg-gradient-to-br from-[#F472B6] via-[#A855F7] to-[#FB923C]',
    bgCss: 'linear-gradient(135deg, #F472B6, #A855F7, #FB923C)',
    requiresVoskPlus: true,
    limited: true,
  },
];

const APP_ICON_STORAGE_KEY = 'voskchat_app_icon_v1';
export const APP_ICON_CHANGED_EVENT = 'voskchat:app-icon-changed';

export function isValidAppIconId(id: unknown): id is AppIconId {
  return APP_ICONS.some((item) => item.id === id);
}

export function getAppIconSpec(id: AppIconId): AppIconSpec {
  return APP_ICONS.find((item) => item.id === id) ?? APP_ICONS[0];
}

export function getSavedAppIcon(): AppIconId {
  if (typeof window === 'undefined') return 'classic';
  try {
    const raw = window.localStorage.getItem(APP_ICON_STORAGE_KEY);
    return isValidAppIconId(raw) ? raw : 'classic';
  } catch {
    return 'classic';
  }
}

export function saveAppIcon(id: AppIconId): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(APP_ICON_STORAGE_KEY, id);
    window.dispatchEvent(new CustomEvent(APP_ICON_CHANGED_EVENT, { detail: id }));
  } catch {
    // Ignore storage errors
  }
}
