export interface ServerBadgeTone {
  railClass: string;
  staticClass: string;
  ringClass: string;
}

/**
 * Soft, muted tinted surface tones matching the Add Server (+) button style
 * in both light and dark modes (flat fill, no heavy outline, matching text hue).
 */
export const SERVER_BADGE_TONES: readonly ServerBadgeTone[] = [
  {
    railClass:
      'bg-[#E3E8FF] text-[#4B55F6] hover:bg-[#D5DCFF] dark:bg-[#22284A] dark:text-[#96A7FF] dark:hover:bg-[#2B335E]',
    staticClass: 'bg-[#E3E8FF] text-[#4B55F6] dark:bg-[#22284A] dark:text-[#96A7FF]',
    ringClass: 'ring-[#4B55F6]/50 dark:ring-[#96A7FF]/55',
  },
  {
    railClass:
      'bg-[#FFE4EC] text-[#E11D48] hover:bg-[#FFCEDC] dark:bg-[#381B2C] dark:text-[#FB7185] dark:hover:bg-[#4A2239]',
    staticClass: 'bg-[#FFE4EC] text-[#E11D48] dark:bg-[#381B2C] dark:text-[#FB7185]',
    ringClass: 'ring-[#E11D48]/45 dark:ring-[#FB7185]/50',
  },
  {
    railClass:
      'bg-[#DCFCE7] text-[#059669] hover:bg-[#BBF7D0] dark:bg-[#143329] dark:text-[#34D399] dark:hover:bg-[#1B4537]',
    staticClass: 'bg-[#DCFCE7] text-[#059669] dark:bg-[#143329] dark:text-[#34D399]',
    ringClass: 'ring-[#059669]/45 dark:ring-[#34D399]/50',
  },
  {
    railClass:
      'bg-[#FEF3C7] text-[#D97706] hover:bg-[#FDE68A] dark:bg-[#382714] dark:text-[#FBBF24] dark:hover:bg-[#493219]',
    staticClass: 'bg-[#FEF3C7] text-[#D97706] dark:bg-[#382714] dark:text-[#FBBF24]',
    ringClass: 'ring-[#D97706]/45 dark:ring-[#FBBF24]/50',
  },
  {
    railClass:
      'bg-[#F3E8FF] text-[#9333EA] hover:bg-[#E9D5FF] dark:bg-[#2F1D44] dark:text-[#C084FC] dark:hover:bg-[#3E2759]',
    staticClass: 'bg-[#F3E8FF] text-[#9333EA] dark:bg-[#2F1D44] dark:text-[#C084FC]',
    ringClass: 'ring-[#9333EA]/45 dark:ring-[#C084FC]/50',
  },
  {
    railClass:
      'bg-[#E0F2FE] text-[#0284C7] hover:bg-[#BAE6FD] dark:bg-[#152B3E] dark:text-[#7DD3FC] dark:hover:bg-[#1C3A52]',
    staticClass: 'bg-[#E0F2FE] text-[#0284C7] dark:bg-[#152B3E] dark:text-[#7DD3FC]',
    ringClass: 'ring-[#0284C7]/45 dark:ring-[#7DD3FC]/50',
  },
  {
    railClass:
      'bg-[#CCFBF1] text-[#0D9488] hover:bg-[#99F6E4] dark:bg-[#133232] dark:text-[#5EEAD4] dark:hover:bg-[#1A4242]',
    staticClass: 'bg-[#CCFBF1] text-[#0D9488] dark:bg-[#133232] dark:text-[#5EEAD4]',
    ringClass: 'ring-[#0D9488]/45 dark:ring-[#5EEAD4]/50',
  },
  {
    railClass:
      'bg-[#FFEDD5] text-[#EA580C] hover:bg-[#FED7AA] dark:bg-[#3A2218] dark:text-[#FDBA74] dark:hover:bg-[#4B2C1F]',
    staticClass: 'bg-[#FFEDD5] text-[#EA580C] dark:bg-[#3A2218] dark:text-[#FDBA74]',
    ringClass: 'ring-[#EA580C]/45 dark:ring-[#FDBA74]/50',
  },
  {
    railClass:
      'bg-[#FCE7F3] text-[#DB2777] hover:bg-[#FBCFE8] dark:bg-[#361B31] dark:text-[#F472B6] dark:hover:bg-[#472340]',
    staticClass: 'bg-[#FCE7F3] text-[#DB2777] dark:bg-[#361B31] dark:text-[#F472B6]',
    ringClass: 'ring-[#DB2777]/45 dark:ring-[#F472B6]/50',
  },
  {
    railClass:
      'bg-[#ECFCCB] text-[#4D7C0F] hover:bg-[#D9F99D] dark:bg-[#203219] dark:text-[#A3E635] dark:hover:bg-[#2A4220]',
    staticClass: 'bg-[#ECFCCB] text-[#4D7C0F] dark:bg-[#203219] dark:text-[#A3E635]',
    ringClass: 'ring-[#4D7C0F]/45 dark:ring-[#A3E635]/50',
  },
];

export function getServerToneIndex(seed: string, fallbackIndex = 0): number {
  let h = 2166136261;
  const input = seed || String(fallbackIndex);
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  // Avalanche mixing so sequential IDs spread cleanly across distinct hues
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  return (h >>> 0) % SERVER_BADGE_TONES.length;
}

export function getServerBadgeTone(seed: string, fallbackIndex = 0): ServerBadgeTone {
  return SERVER_BADGE_TONES[getServerToneIndex(seed, fallbackIndex)];
}

/**
 * Returns only the first visible letter/character of a server name for
 * servers without a custom icon image. Handles Unicode/Persian/Emoji safely.
 */
export function getServerInitial(name?: string | null, fallback?: string | null): string {
  const source = (name || fallback || '').trim();
  if (!source) return 'S';
  const chars = Array.from(source);
  const first = chars[0] || 'S';
  return first.toUpperCase();
}
