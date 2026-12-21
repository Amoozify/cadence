export type GameCategoryId = 'all' | 'shooters' | 'board' | 'arcade' | 'favorites';

export type GameSectionId = 'shooters' | 'board';

export interface ArcadeGameItem {
  id:
    | 'astro'
    | 'dustdown'
    | 'tanks'
    | 'blitz'
    | 'snake'
    | 'pong'
    | 'dodge'
    | 'bricks'
    | 'drift'
    | 'chess'
    | 'connect4'
    | 'checkers'
    | 'tictactoe'
    | 'battleship'
    | 'memory'
    | 'word'
    | 'puzzle2048';
  title: string;
  displayLabel: string;
  modeTag: string;
  section: GameSectionId;
  category: Exclude<GameCategoryId, 'all' | 'favorites'>;
  playersOnline: number;
  tagline: string;
  rules: string;
  gradientClass: string;
  accentHex: string;
  featured?: boolean;
  promoBannerHeadline?: string;
  promoBannerCopy?: string;
}

export const ARCADE_PROMO_ASSETS = {
  shootersCard: '/src/assets/images/arcade_promo_shooters_1797769658138.jpg',
  boardCard: '/src/assets/images/arcade_promo_board_1797769658148.jpg',
};

export const ARCADE_GAMES: ArcadeGameItem[] = [
  {
    id: 'astro',
    title: 'Strike Zone',
    displayLabel: 'STRIKE ZONE',
    modeTag: 'Multiplayer Shooter',
    section: 'shooters',
    category: 'shooters',
    playersOnline: 184,
    tagline:
      'Squad up with Voskchat friends, pick your operative, and dominate the textured tactical arena.',
    rules:
      'Join a Squad Lobby using your Room Code and invite Voskchat friends directly via DM. Choose from 4 tactical operatives (Vanguard, Phantom, Titan, Valkyrie). Move with WASD, aim and shoot with Mouse, Dash with Space/Shift, Reload with R, and hold Tab for the live scoreboard!',
    gradientClass: 'from-[#1E3A8A] via-[#0F172A] to-[#78350F]',
    accentHex: '#FDE047',
    featured: true,
    promoBannerHeadline: 'Strike Zone: Squad Tactical Arena',
    promoBannerCopy:
      'Create a live multiplayer room, choose your operative, see your Voskchat squadmates on the hangar pads, and battle to 15 eliminations.',
  },
  {
    id: 'dustdown',
    title: 'Dustdown 3D',
    displayLabel: 'DUSTDOWN 3D',
    modeTag: '3D Western Shooter',
    section: 'shooters',
    category: 'shooters',
    playersOnline: 247,
    tagline:
      'Step onto the sunlit dusty street outside the Saloon, pick your outlaw, and duel in full 3D.',
    rules:
      'Gather your squad in the live 3D Saloon lobby with floating Voskchat avatars above every cowboy hat. Choose El Lobo, Marshal Red, Rattler, or Mesa Kid. Click the arena to lock aim (or drag / Q & E to turn), move with WASD, Space to jump, Left Click to fire, R to reload, and hold Tab for the scoreboard!',
    gradientClass: 'from-[#7C2D12] via-[#451A03] to-[#1E3A5F]',
    accentHex: '#F5C76E',
    featured: true,
    promoBannerHeadline: 'Dustdown 3D: High Noon at the Saloon',
    promoBannerCopy:
      'Low-poly 3D Wild West multiplayer showdown with an interactive Saloon lobby, custom poncho outlaws, floating Voskchat avatars, and hitscan duels.',
  },
];

export interface ArcadeProgressState {
  rating: number;
  xp: number;
  gamesPlayed: number;
  wins: number;
  winStreak: number;
  bestScore: number;
  favorites: string[];
  soundEnabled: boolean;
}

export const DEFAULT_ARCADE_PROGRESS: ArcadeProgressState = {
  rating: 1200,
  xp: 140,
  gamesPlayed: 0,
  wins: 0,
  winStreak: 0,
  bestScore: 0,
  favorites: ['astro'],
  soundEnabled: true,
};

export interface ArcadeRankTier {
  name: string;
  minXp: number;
  badgeBg: string;
  badgeText: string;
}

export const ARCADE_RANKS: ArcadeRankTier[] = [
  { name: 'Rookie', minXp: 0, badgeBg: 'bg-[#E2E8F0]', badgeText: 'text-[#11131C]' },
  { name: 'Challenger', minXp: 300, badgeBg: 'bg-[#7DD3FC]', badgeText: 'text-[#11131C]' },
  { name: 'Strategist', minXp: 900, badgeBg: 'bg-[#48E58B]', badgeText: 'text-[#11131C]' },
  { name: 'Ace Pilot', minXp: 2000, badgeBg: 'bg-[#FDE047]', badgeText: 'text-[#11131C]' },
  { name: 'Grandmaster', minXp: 4000, badgeBg: 'bg-[#FB923C]', badgeText: 'text-[#11131C]' },
  { name: 'Legend', minXp: 7500, badgeBg: 'bg-[#C084FC]', badgeText: 'text-white' },
];

export function getArcadeRankProgress(xp: number): {
  current: ArcadeRankTier;
  next: ArcadeRankTier | null;
  percent: number;
} {
  let currentIdx = 0;
  for (let i = 0; i < ARCADE_RANKS.length; i += 1) {
    if (xp >= ARCADE_RANKS[i].minXp) {
      currentIdx = i;
    }
  }
  const current = ARCADE_RANKS[currentIdx];
  const next = ARCADE_RANKS[currentIdx + 1] ?? null;
  if (!next) {
    return { current, next: null, percent: 100 };
  }
  const span = Math.max(1, next.minXp - current.minXp);
  const progress = Math.max(0, Math.min(100, ((xp - current.minXp) / span) * 100));
  return { current, next, percent: progress };
}

export function loadArcadeProgress(uid: string): ArcadeProgressState {
  try {
    const raw = window.localStorage.getItem(`vosk_games_progress_v2_${uid}`);
    if (!raw) return DEFAULT_ARCADE_PROGRESS;
    const parsed = JSON.parse(raw) as Partial<ArcadeProgressState>;
    return {
      rating:
        typeof parsed.rating === 'number' && Number.isFinite(parsed.rating)
          ? Math.max(400, Math.round(parsed.rating))
          : DEFAULT_ARCADE_PROGRESS.rating,
      xp:
        typeof parsed.xp === 'number' && Number.isFinite(parsed.xp)
          ? Math.max(0, Math.round(parsed.xp))
          : DEFAULT_ARCADE_PROGRESS.xp,
      gamesPlayed:
        typeof parsed.gamesPlayed === 'number'
          ? Math.max(0, Math.round(parsed.gamesPlayed))
          : 0,
      wins:
        typeof parsed.wins === 'number' ? Math.max(0, Math.round(parsed.wins)) : 0,
      winStreak:
        typeof parsed.winStreak === 'number'
          ? Math.max(0, Math.round(parsed.winStreak))
          : 0,
      bestScore:
        typeof parsed.bestScore === 'number'
          ? Math.max(0, Math.round(parsed.bestScore))
          : 0,
      favorites: Array.isArray(parsed.favorites)
        ? parsed.favorites.filter((id): id is string => typeof id === 'string')
        : DEFAULT_ARCADE_PROGRESS.favorites,
      soundEnabled:
        typeof parsed.soundEnabled === 'boolean' ? parsed.soundEnabled : true,
    };
  } catch {
    return DEFAULT_ARCADE_PROGRESS;
  }
}

export function saveArcadeProgress(uid: string, state: ArcadeProgressState): void {
  try {
    window.localStorage.setItem(
      `vosk_games_progress_v2_${uid}`,
      JSON.stringify(state)
    );
  } catch {
    // ignore storage errors
  }
}
