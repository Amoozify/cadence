export type ThemeMode = 'light' | 'dark';

const THEME_STORAGE_KEY = 'cadence_theme_mode';

export function profileThemeToMode(profileTheme?: string | null): ThemeMode {
  return profileTheme === 'midnight' || profileTheme === 'dark' ? 'dark' : 'light';
}

export function modeToProfileTheme(mode: ThemeMode): 'periwinkle' | 'midnight' {
  return mode === 'dark' ? 'midnight' : 'periwinkle';
}

export function getInitialThemeMode(): ThemeMode {
  if (typeof window === 'undefined') return 'light';
  try {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'dark' || saved === 'light') {
      return saved;
    }
    if (window.matchMedia?.('(prefers-color-scheme: dark)').matches) {
      return 'dark';
    }
  } catch {
    // Ignore storage access failures
  }
  return 'light';
}

export function applyThemeMode(mode: ThemeMode): void {
  if (typeof document !== 'undefined') {
    const root = document.documentElement;
    if (mode === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, mode);
    } catch {
      // Ignore storage access failures
    }
  }
}
