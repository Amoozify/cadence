export interface ProfileThemePreset {
  id: string;
  name: string;
  subtitle: string;
  primary: string;
  secondary: string;
  accent: string;
  isDarkText?: boolean;
}

export const PROFILE_THEME_PRESETS: ProfileThemePreset[] = [
  {
    id: 'nebula',
    name: 'Nebula Pop',
    subtitle: 'Studio gradient',
    primary: '#4B55F6',
    secondary: '#C026D3',
    accent: '#22D3EE',
  },
  {
    id: 'mint',
    name: 'Mint Arcade',
    subtitle: 'Fresh emerald',
    primary: '#059669',
    secondary: '#34D399',
    accent: '#A7F3D0',
    isDarkText: true,
  },
  {
    id: 'sunset',
    name: 'Sunset Peach',
    subtitle: 'Golden dusk',
    primary: '#EA580C',
    secondary: '#FB7185',
    accent: '#FDE047',
  },
  {
    id: 'cyber',
    name: 'Cyber Neon',
    subtitle: 'Night-city cyan',
    primary: '#0284C7',
    secondary: '#06B6D4',
    accent: '#F472B6',
  },
  {
    id: 'gold',
    name: 'Royal Gold',
    subtitle: 'Elite amber',
    primary: '#B45309',
    secondary: '#F59E0B',
    accent: '#FEF08A',
  },
  {
    id: 'rose',
    name: 'Rose Velvet',
    subtitle: 'Berry silk',
    primary: '#9F1239',
    secondary: '#EC4899',
    accent: '#FBCFE8',
  },
  {
    id: 'ocean',
    name: 'Ocean Depth',
    subtitle: 'Deep sapphire',
    primary: '#0F172A',
    secondary: '#0369A1',
    accent: '#38BDF8',
  },
  {
    id: 'synth',
    name: 'Synthwave',
    subtitle: 'Retro horizon',
    primary: '#4C1D95',
    secondary: '#DB2777',
    accent: '#22D3EE',
  },
  {
    id: 'obsidian',
    name: 'Obsidian Glow',
    subtitle: 'Carbon indigo',
    primary: '#0F172A',
    secondary: '#312E81',
    accent: '#818CF8',
  },
  {
    id: 'sakura',
    name: 'Sakura Mist',
    subtitle: 'Soft blossom',
    primary: '#EC4899',
    secondary: '#F9A8D4',
    accent: '#EDE9FE',
    isDarkText: true,
  },
];

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

export function normalizeHexColor(raw: unknown, fallback = '#4B55F6'): string {
  if (typeof raw !== 'string') return fallback;
  const trimmed = raw.trim().toUpperCase();
  return HEX_COLOR_RE.test(trimmed) ? trimmed : fallback;
}

export function isValidProfileTheme(raw: unknown): raw is string {
  if (typeof raw !== 'string') return false;
  const clean = raw.trim();
  if (!clean) return false;
  if (PROFILE_THEME_PRESETS.some((p) => p.id === clean)) return true;
  if (clean.startsWith('custom:')) {
    const parts = clean.split(':');
    return (
      parts.length === 3 &&
      HEX_COLOR_RE.test(parts[1]) &&
      HEX_COLOR_RE.test(parts[2])
    );
  }
  return false;
}

export function normalizeProfileTheme(raw: unknown): string | null {
  if (!isValidProfileTheme(raw)) return null;
  const clean = raw.trim();
  if (clean.startsWith('custom:')) {
    const [, p, s] = clean.split(':');
    return `custom:${p.toUpperCase()}:${s.toUpperCase()}`;
  }
  return clean;
}

export function buildCustomProfileTheme(primary: string, secondary: string): string {
  const p = normalizeHexColor(primary, '#4B55F6');
  const s = normalizeHexColor(secondary, '#C026D3');
  return `custom:${p}:${s}`;
}

export function parseCustomProfileColors(
  themeValue: string | null | undefined
): { primary: string; secondary: string } {
  if (themeValue && themeValue.startsWith('custom:')) {
    const [, p, s] = themeValue.split(':');
    return {
      primary: normalizeHexColor(p, '#4B55F6'),
      secondary: normalizeHexColor(s, '#C026D3'),
    };
  }
  const preset = PROFILE_THEME_PRESETS.find((x) => x.id === themeValue);
  if (preset) {
    return { primary: preset.primary, secondary: preset.secondary };
  }
  return { primary: '#4B55F6', secondary: '#C026D3' };
}

function getRelativeLuminance(hex: string): number {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  const toLinear = (c: number) =>
    c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}

export interface ResolvedProfileThemeStyle {
  id: string;
  name: string;
  isCustom: boolean;
  primary: string;
  secondary: string;
  accent: string;
  cardBackground: string;
  bannerBackground: string;
  surfaceBg: string;
  surfaceBorder: string;
  textColor: string;
  subTextColor: string;
  isDarkText: boolean;
}

export function resolveProfileThemeStyle(
  themeValue: string | null | undefined
): ResolvedProfileThemeStyle | null {
  const normalized = normalizeProfileTheme(themeValue);
  if (!normalized) return null;

  let name = 'Custom Theme';
  let primary = '#4B55F6';
  let secondary = '#C026D3';
  let accent = '#FFFFFF';
  let isCustom = false;
  let forceDarkText: boolean | undefined;

  if (normalized.startsWith('custom:')) {
    const [, p, s] = normalized.split(':');
    primary = p;
    secondary = s;
    accent = s;
    isCustom = true;
  } else {
    const preset = PROFILE_THEME_PRESETS.find((x) => x.id === normalized);
    if (!preset) return null;
    name = preset.name;
    primary = preset.primary;
    secondary = preset.secondary;
    accent = preset.accent;
    forceDarkText = preset.isDarkText;
  }

  const avgLum =
    (getRelativeLuminance(primary) + getRelativeLuminance(secondary)) / 2;
  const isDarkText = forceDarkText ?? avgLum > 0.44;

  return {
    id: normalized,
    name,
    isCustom,
    primary,
    secondary,
    accent,
    cardBackground: `linear-gradient(160deg, ${primary} 0%, ${secondary} 100%)`,
    bannerBackground: `linear-gradient(125deg, ${secondary} 0%, ${primary} 100%)`,
    surfaceBg: isDarkText ? 'rgba(255, 255, 255, 0.72)' : 'rgba(10, 12, 22, 0.36)',
    surfaceBorder: isDarkText
      ? 'rgba(17, 19, 28, 0.24)'
      : 'rgba(255, 255, 255, 0.22)',
    textColor: isDarkText ? '#11131C' : '#FFFFFF',
    subTextColor: isDarkText ? 'rgba(17, 19, 28, 0.78)' : 'rgba(255, 255, 255, 0.86)',
    isDarkText,
  };
}
