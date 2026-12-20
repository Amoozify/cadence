export type GameCategoryId = 'all' | 'shooters' | 'board' | 'arcade' | 'favorites';

export type GameSectionId = 'shooters' | 'board';

export interface ArcadeGameItem {
  id:
    | 'astro'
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
    title: 'Astro Blaster',
    displayLabel: 'ASTRO BLASTER',
    modeTag: 'Space Shooter',
    section: 'shooters',
    category: 'shooters',
    playersOnline: 142,
    tagline: 'Pilot your cartoon starfighter and blast waves of cosmic UFOs.',
    rules:
      'Move with Mouse, Touch, or Arrow/WASD keys. Your cannons fire automatically (or hold Space). Blast alien saucers, dodge plasma bolts, and survive as many waves as you can!',
    gradientClass: 'from-[#2563EB] via-[#4F46E5] to-[#0F172A]',
    accentHex: '#38BDF8',
    featured: true,
    promoBannerHeadline: 'Astro Blaster: Defend the Galaxy',
    promoBannerCopy:
      'Pilot your starwing through neon UFO waves, chain laser combos, and climb the arcade leaderboard.',
  },
  {
    id: 'tanks',
    title: 'Tank Clash',
    displayLabel: 'TANK CLASH',
    modeTag: '1v1 Arena Shooter',
    section: 'shooters',
    category: 'shooters',
    playersOnline: 96,
    tagline: 'Drive your cartoon tank, take cover, and outgun the rival commander.',
    rules:
      'Move with WASD/Arrows (or on-screen controls) and click/tap anywhere in the arena to fire cannon shells. First tank to score 5 hits wins the match!',
    gradientClass: 'from-[#F97316] via-[#EA580C] to-[#1E293B]',
    accentHex: '#FB923C',
    featured: true,
    promoBannerHeadline: 'Tank Clash: Armored Arena Duel',
    promoBannerCopy:
      'Outmaneuver rival tanks around comic barricades and land direct cannon shots.',
  },
  {
    id: 'blitz',
    title: 'Target Blitz',
    displayLabel: 'TARGET BLITZ',
    modeTag: 'Aim Shooter',
    section: 'shooters',
    category: 'shooters',
    playersOnline: 74,
    tagline: 'Snap-aim moving bullseyes and golden drones before time runs out.',
    rules:
      'Click or tap targets as fast as you can during the 30-second round. Golden targets award triple points and consecutive hits build your combo!',
    gradientClass: 'from-[#F43F5E] via-[#E11D48] to-[#4C1D95]',
    accentHex: '#F43F5E',
  },
  {
    id: 'snake',
    title: 'Snake Arena',
    displayLabel: 'SNAKE ARENA',
    modeTag: 'Arcade Battle',
    section: 'shooters',
    category: 'arcade',
    playersOnline: 118,
    tagline: 'Grow your neon serpent, grab power stars, and rule the arena.',
    rules:
      'Steer with Arrow keys, WASD, or the on-screen D-pad. Eat glowing energy orbs to grow longer and score higher without hitting the arena walls or yourself.',
    gradientClass: 'from-[#10B981] via-[#059669] to-[#0F172A]',
    accentHex: '#48E58B',
  },
  {
    id: 'pong',
    title: 'Neon Pong',
    displayLabel: 'NEON PONG',
    modeTag: '1v1 / 2P Duel',
    section: 'shooters',
    category: 'arcade',
    playersOnline: 63,
    tagline: 'High-speed arcade paddle clash — play vs AI or 2-Player on one screen.',
    rules:
      'Control the left paddle with your mouse, touch, or W/S keys. In 2-Player mode, Player 2 uses Up/Down arrows. First to 7 points takes the trophy!',
    gradientClass: 'from-[#06B6D4] via-[#3B82F6] to-[#312E81]',
    accentHex: '#22D3EE',
  },
  {
    id: 'dodge',
    title: 'Meteor Dodge',
    displayLabel: 'METEOR DODGE',
    modeTag: 'Reflex Survival',
    section: 'shooters',
    category: 'arcade',
    playersOnline: 51,
    tagline: 'Weave through falling cartoon asteroids and grab cosmic stars.',
    rules:
      'Slide your pod left and right with Mouse, Touch, or Arrow/A-D keys. Dodge incoming meteors while collecting yellow stars to boost your survival score.',
    gradientClass: 'from-[#A855F7] via-[#7C3AED] to-[#1E1B4B]',
    accentHex: '#C084FC',
  },
  {
    id: 'bricks',
    title: 'Brick Smash',
    displayLabel: 'BRICK SMASH',
    modeTag: 'Arcade Classic',
    section: 'shooters',
    category: 'arcade',
    playersOnline: 47,
    tagline: 'Ricochet plasma balls to shatter vibrant cartoon brick walls.',
    rules:
      'Move the bumper paddle with your mouse, touch, or Left/Right keys to bounce the ball and clear every colored brick on screen.',
    gradientClass: 'from-[#F59E0B] via-[#EF4444] to-[#7E22CE]',
    accentHex: '#FBBF24',
  },
  {
    id: 'drift',
    title: 'Turbo Drift',
    displayLabel: 'TURBO DRIFT',
    modeTag: 'Street Racer',
    section: 'shooters',
    category: 'arcade',
    playersOnline: 82,
    tagline: 'Weave between cartoon racers at high speed and collect nitro boosts.',
    rules:
      'Switch highway lanes with Left/Right (or A/D) or tap left/right side of the road. Avoid rival cars and grab golden lightning bolts for bonus points!',
    gradientClass: 'from-[#FACC15] via-[#F97316] to-[#DC2626]',
    accentHex: '#FDE047',
  },
  {
    id: 'chess',
    title: 'Grand Chess',
    displayLabel: 'GRAND CHESS',
    modeTag: '1v1 / 2P Strategy',
    section: 'board',
    category: 'board',
    playersOnline: 215,
    tagline: 'Full 8x8 cartoon chess with legal move highlights and smart AI.',
    rules:
      'Click any piece to see highlighted legal moves and capture targets. Play White vs the Vosk Chess Bot or switch to 2-Player pass-and-play!',
    gradientClass: 'from-[#4F46E5] via-[#3730A3] to-[#1E1B4B]',
    accentHex: '#818CF8',
    featured: true,
    promoBannerHeadline: 'Grand Chess: Outsmart the Board',
    promoBannerCopy:
      'Challenge the smart Chess Bot or invite a friend from your Voskchat list for a classic 8x8 match.',
  },
  {
    id: 'connect4',
    title: 'Connect Four',
    displayLabel: 'CONNECT FOUR',
    modeTag: '1v1 / 2P Board',
    section: 'board',
    category: 'board',
    playersOnline: 129,
    tagline: 'Drop bright yellow and coral discs to link four in a row.',
    rules:
      'Click any column to drop your disc to the lowest open slot. Connect 4 horizontally, vertically, or diagonally before your opponent does!',
    gradientClass: 'from-[#2563EB] via-[#1D4ED8] to-[#0F172A]',
    accentHex: '#60A5FA',
  },
  {
    id: 'checkers',
    title: 'Checkers Clash',
    displayLabel: 'CHECKERS',
    modeTag: '1v1 / 2P Board',
    section: 'board',
    category: 'board',
    playersOnline: 68,
    tagline: 'Jump rival discs across the checkered board and crown your Kings.',
    rules:
      'Move diagonally on dark squares, leap over enemy pieces to capture them, and reach the opposite row to crown a King with backward moves.',
    gradientClass: 'from-[#EF4444] via-[#B91C1C] to-[#1E293B]',
    accentHex: '#FB7185',
  },
  {
    id: 'tictactoe',
    title: 'Tic-Tac-Toe',
    displayLabel: 'TIC-TAC-TOE',
    modeTag: 'Quick 1v1 / 2P',
    section: 'board',
    category: 'board',
    playersOnline: 91,
    tagline: 'Lightning-fast 3x3 X & O duels against the bot or a friend.',
    rules:
      'Place your X marks on the 3x3 grid to complete a line of three before the bot blocks you. Switch to 2P mode anytime!',
    gradientClass: 'from-[#14B8A6] via-[#0D9488] to-[#1E3A8A]',
    accentHex: '#2DD4BF',
  },
  {
    id: 'battleship',
    title: 'Sea Fleet',
    displayLabel: 'SEA FLEET',
    modeTag: 'Naval Tactics',
    section: 'board',
    category: 'board',
    playersOnline: 59,
    tagline: 'Pinpoint hidden enemy ships across the 6x6 cartoon ocean grid.',
    rules:
      'Click enemy ocean tiles to launch torpedoes and sink all 3 hidden fleet vessels before the enemy fleet sinks yours!',
    gradientClass: 'from-[#0284C7] via-[#0369A1] to-[#0F172A]',
    accentHex: '#38BDF8',
  },
  {
    id: 'memory',
    title: 'Memory Flip',
    displayLabel: 'MEMORY FLIP',
    modeTag: 'Brain Puzzle',
    section: 'board',
    category: 'board',
    playersOnline: 44,
    tagline: 'Flip cartoon cards and match all 8 pairs in record moves.',
    rules:
      'Tap two face-down cards to reveal their icons. Match all 8 pairs using as few flips as possible to earn bonus ELO.',
    gradientClass: 'from-[#EC4899] via-[#DB2777] to-[#6B21A8]',
    accentHex: '#F472B6',
  },
  {
    id: 'word',
    title: 'Word Scramble',
    displayLabel: 'WORD DUEL',
    modeTag: 'Party Word',
    section: 'board',
    category: 'board',
    playersOnline: 55,
    tagline: 'Unscramble fast gaming & sci-fi words before the clock hits zero.',
    rules:
      'Type the unscrambled word or tap letter tiles to solve as many words as possible in a 5-round streak!',
    gradientClass: 'from-[#8B5CF6] via-[#6D28D9] to-[#312E81]',
    accentHex: '#A78BFA',
  },
  {
    id: 'puzzle2048',
    title: '2048 Pop',
    displayLabel: '2048 POP',
    modeTag: 'Number Strategy',
    section: 'board',
    category: 'board',
    playersOnline: 87,
    tagline: 'Slide and merge matching cartoon tiles up to 2048.',
    rules:
      'Use Arrow keys, WASD, or the directional buttons to slide all tiles. Matching numbers merge and double!',
    gradientClass: 'from-[#F59E0B] via-[#D97706] to-[#78350F]',
    accentHex: '#FDE047',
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
  favorites: ['astro', 'chess', 'tanks'],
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
