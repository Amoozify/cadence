export type SoundboardCategory =
  | 'Uploaded MP3s'
  | 'MP3 Meme Remixes'
  | 'Memes & Viral'
  | 'Horns & Sirens'
  | 'Animals'
  | 'Cartoons & Boings'
  | 'Gaming & 8-Bit'
  | 'Instruments & Drops'
  | 'Sci-Fi & Chaos'
  | 'Reactions & Alerts';

export type SoundSynthArchetype =
  | 'metal_pipe'
  | 'taco_bell'
  | 'dun_dun'
  | 'dramatic_chipmunk'
  | 'fbi_knock'
  | 'bruh_thud'
  | 'huh_vocal'
  | 'cartoon_slip'
  | 'boowomp'
  | 'win_error'
  | 'discord_ping'
  | 'rizz_chord'
  | 'phonk_riff'
  | 'coffin_riff'
  | 'seinfeld_slap'
  | 'goofy_yell'
  | 'cartoon_run'
  | 'nani_zap'
  | 'crowd_ohhh'
  | 'sigma_drop'
  | 'airhorn'
  | 'mlg_triple'
  | 'honk'
  | 'foghorn'
  | 'train_horn'
  | 'siren'
  | 'vine_boom'
  | 'sad_trombone'
  | 'rimshot'
  | 'record_scratch'
  | 'bonk'
  | 'boing'
  | 'slide_up'
  | 'slide_down'
  | 'whip'
  | 'cash_register'
  | 'quack'
  | 'meow'
  | 'bark'
  | 'moo'
  | 'goat'
  | 'rooster'
  | 'frog'
  | 'fart_reverb'
  | 'laser'
  | 'explosion'
  | 'coin'
  | 'powerup'
  | 'gameover'
  | 'cowbell'
  | 'gong'
  | 'glass_shatter'
  | 'applause'
  | 'crickets'
  | 'bell'
  | 'glitch'
  | 'sub_drop'
  | 'rubber_chicken'
  | 'buzzer'
  | 'fanfare'
  | 'vocal_boo'
  | 'bubble_pop'
  | 'slap'
  | 'ufo';

export interface Mp3RemixSpec {
  sourceUrl: string;
  playbackRate: number;
  startSec?: number;
  clipDurationSec?: number;
  stutterCount?: number;
  stutterGapSec?: number;
  reverse?: boolean;
  bassBoost?: boolean;
  reverbMix?: number;
  detuneCents?: number;
}

export interface SoundPadRecipe {
  archetype: SoundSynthArchetype;
  baseHz: number;
  endHz: number;
  durationSec: number;
  modHz: number;
  modDepth: number;
  noiseMix: number;
  subMix: number;
  harmonicSpread: number;
  echoMs: number;
  reverbMix: number;
  crunch: number;
  seed: number;
}

export interface SoundboardPad {
  id: string;
  name: string;
  emoji: string;
  category: SoundboardCategory;
  accentColor: string;
  durationMs: number;
  mp3Url?: string;
  mp3Remix?: Mp3RemixSpec;
  recipe?: SoundPadRecipe;
  keywords?: string;
}

export const SOUNDBOARD_CATEGORIES: readonly SoundboardCategory[] = [
  'Uploaded MP3s',
  'MP3 Meme Remixes',
  'Memes & Viral',
  'Cartoons & Boings',
  'Horns & Sirens',
  'Animals',
  'Gaming & 8-Bit',
  'Instruments & Drops',
  'Sci-Fi & Chaos',
  'Reactions & Alerts',
] as const;

const CATEGORY_COLORS: Record<SoundboardCategory, readonly string[]> = {
  'Uploaded MP3s': ['#F43F5E', '#8B5CF6', '#EC4899', '#F59E0B', '#10B981'],
  'MP3 Meme Remixes': ['#EC4899', '#F43F5E', '#8B5CF6', '#F59E0B', '#06B6D4'],
  'Memes & Viral': ['#F43F5E', '#FB923C', '#FACC15', '#A855F7', '#EC4899'],
  'Horns & Sirens': ['#EF4444', '#F97316', '#EAB308', '#3B82F6', '#06B6D4'],
  Animals: ['#10B981', '#22C55E', '#84CC16', '#F59E0B', '#FB7185'],
  'Cartoons & Boings': ['#EC4899', '#A855F7', '#38BDF8', '#FACC15', '#4ADE80'],
  'Gaming & 8-Bit': ['#6366F1', '#3B82F6', '#06B6D4', '#22C55E', '#F43F5E'],
  'Instruments & Drops': ['#8B5CF6', '#D946EF', '#F59E0B', '#14B8A6', '#6366F1'],
  'Sci-Fi & Chaos': ['#06B6D4', '#0EA5E9', '#8B5CF6', '#EC4899', '#10B981'],
  'Reactions & Alerts': ['#F59E0B', '#10B981', '#3B82F6', '#F43F5E', '#6366F1'],
};

const URL_PIGEON = '/assets/aistudio/myinstants__6__b29a9b46.mp3';
const URL_PHONK = '/assets/aistudio/myinstants__4__24c16cea.mp3';
const URL_SKRRRAHH = '/assets/aistudio/myinstants__5__613b2483.mp3';
const URL_WAKEUP = '/assets/aistudio/myinstants__3__bea82352.mp3';
const URL_OKAY = '/assets/aistudio/myinstants_56eef55b.mp3';

const CUSTOM_UPLOADED_PADS: SoundboardPad[] = [
  {
    id: 'mp3_pigeon_kfc',
    name: 'Pigeon Shot KFC',
    emoji: '🐦',
    category: 'Uploaded MP3s',
    accentColor: '#F43F5E',
    durationMs: 11500,
    mp3Url: URL_PIGEON,
    keywords: 'pigeon kfc remix meme viral song',
  },
  {
    id: 'mp3_phonk_horn',
    name: 'Phonk Bass Horn',
    emoji: '📯',
    category: 'Uploaded MP3s',
    accentColor: '#8B5CF6',
    durationMs: 11000,
    mp3Url: URL_PHONK,
    keywords: 'phonk bass drop horn meme fart hype',
  },
  {
    id: 'mp3_skrrrahh',
    name: 'Skrrrahh Pop Pop',
    emoji: '🔥',
    category: 'Uploaded MP3s',
    accentColor: '#F59E0B',
    durationMs: 13500,
    mp3Url: URL_SKRRRAHH,
    keywords: 'big shaq ting goes skrrrahh boom pop',
  },
  {
    id: 'mp3_wake_up',
    name: 'Wake Up!',
    emoji: '⏰',
    category: 'Uploaded MP3s',
    accentColor: '#EC4899',
    durationMs: 1200,
    mp3Url: URL_WAKEUP,
    keywords: 'wake up alert voice meme',
  },
  {
    id: 'mp3_okay_okay',
    name: 'Okay! Okay!',
    emoji: '👌',
    category: 'Uploaded MP3s',
    accentColor: '#10B981',
    durationMs: 1200,
    mp3Url: URL_OKAY,
    keywords: 'okay voice meme reaction',
  },
];

// Hilarious viral remix cuts using the real uploaded MP3 buffers!
const CURATED_MP3_REMIXES: SoundboardPad[] = [
  {
    id: 'rmx_okay_chipmunk',
    name: 'Okay! Chipmunk 1.7x',
    emoji: '🐿️',
    category: 'MP3 Meme Remixes',
    accentColor: '#EC4899',
    durationMs: 850,
    mp3Remix: { sourceUrl: URL_OKAY, playbackRate: 1.7, reverbMix: 0.12 },
    keywords: 'okay chipmunk funny fast high pitch',
  },
  {
    id: 'rmx_okay_slow_rev',
    name: 'Okay... Slowed+Reverb',
    emoji: '🌌',
    category: 'MP3 Meme Remixes',
    accentColor: '#8B5CF6',
    durationMs: 2100,
    mp3Remix: { sourceUrl: URL_OKAY, playbackRate: 0.65, reverbMix: 0.72 },
    keywords: 'okay slowed reverb dramatic meme',
  },
  {
    id: 'rmx_okay_stutter',
    name: 'OK-OK-OK-OKAY!',
    emoji: '🔁',
    category: 'MP3 Meme Remixes',
    accentColor: '#10B981',
    durationMs: 1650,
    mp3Remix: {
      sourceUrl: URL_OKAY,
      playbackRate: 1.28,
      clipDurationSec: 0.36,
      stutterCount: 4,
      stutterGapSec: 0.22,
      reverbMix: 0.22,
    },
    keywords: 'okay stutter spam meme',
  },
  {
    id: 'rmx_okay_demon',
    name: 'Okay Demon Bass',
    emoji: '👹',
    category: 'MP3 Meme Remixes',
    accentColor: '#F43F5E',
    durationMs: 2300,
    mp3Remix: {
      sourceUrl: URL_OKAY,
      playbackRate: 0.54,
      bassBoost: true,
      reverbMix: 0.55,
    },
    keywords: 'okay demon cursed bass',
  },
  {
    id: 'rmx_okay_reverse',
    name: '!yakO Reverse',
    emoji: '⏪',
    category: 'MP3 Meme Remixes',
    accentColor: '#06B6D4',
    durationMs: 1200,
    mp3Remix: { sourceUrl: URL_OKAY, playbackRate: 1.1, reverse: true, reverbMix: 0.3 },
    keywords: 'okay reverse backwards cursed',
  },
  {
    id: 'rmx_wakeup_panic',
    name: 'WAKE UP x4 Panic!',
    emoji: '🚨',
    category: 'MP3 Meme Remixes',
    accentColor: '#EF4444',
    durationMs: 1800,
    mp3Remix: {
      sourceUrl: URL_WAKEUP,
      playbackRate: 1.35,
      clipDurationSec: 0.55,
      stutterCount: 4,
      stutterGapSec: 0.28,
      bassBoost: true,
    },
    keywords: 'wake up alarm panic spam meme',
  },
  {
    id: 'rmx_wakeup_squirrel',
    name: 'Wake Up! Helium',
    emoji: '🎈',
    category: 'MP3 Meme Remixes',
    accentColor: '#F472B6',
    durationMs: 900,
    mp3Remix: { sourceUrl: URL_WAKEUP, playbackRate: 1.85, reverbMix: 0.2 },
    keywords: 'wake up helium squirrel funny',
  },
  {
    id: 'rmx_wakeup_giant',
    name: 'WAKE UP! Titan Bass',
    emoji: '🗿',
    category: 'MP3 Meme Remixes',
    accentColor: '#6366F1',
    durationMs: 2400,
    mp3Remix: {
      sourceUrl: URL_WAKEUP,
      playbackRate: 0.58,
      bassBoost: true,
      reverbMix: 0.65,
    },
    keywords: 'wake up titan bass boosted slow',
  },
  {
    id: 'rmx_wakeup_reverse',
    name: '!pU ekaW Cursed',
    emoji: '👻',
    category: 'MP3 Meme Remixes',
    accentColor: '#A855F7',
    durationMs: 1400,
    mp3Remix: { sourceUrl: URL_WAKEUP, playbackRate: 0.95, reverse: true, reverbMix: 0.48 },
    keywords: 'wake up reverse spooky cursed',
  },
  {
    id: 'rmx_kfc_punchline',
    name: 'Shot By KFC! Cut',
    emoji: '🍗',
    category: 'MP3 Meme Remixes',
    accentColor: '#F59E0B',
    durationMs: 2800,
    mp3Remix: {
      sourceUrl: URL_PIGEON,
      playbackRate: 1.05,
      startSec: 2.3,
      clipDurationSec: 2.6,
      bassBoost: true,
      reverbMix: 0.25,
    },
    keywords: 'kfc shot pigeon drop meme',
  },
  {
    id: 'rmx_kfc_chipmunk',
    name: 'KFC Pigeon (Nightcore)',
    emoji: '⚡',
    category: 'MP3 Meme Remixes',
    accentColor: '#EC4899',
    durationMs: 4200,
    mp3Remix: {
      sourceUrl: URL_PIGEON,
      playbackRate: 1.48,
      startSec: 0,
      clipDurationSec: 5.5,
      reverbMix: 0.18,
    },
    keywords: 'kfc pigeon fast chipmunk nightcore',
  },
  {
    id: 'rmx_kfc_drop_bass',
    name: 'KFC DnB Bass Boost',
    emoji: '🔊',
    category: 'MP3 Meme Remixes',
    accentColor: '#F43F5E',
    durationMs: 4500,
    mp3Remix: {
      sourceUrl: URL_PIGEON,
      playbackRate: 1.0,
      startSec: 4.8,
      clipDurationSec: 4.5,
      bassBoost: true,
      reverbMix: 0.28,
    },
    keywords: 'kfc drop dnb bass boosted',
  },
  {
    id: 'rmx_kfc_slow_sad',
    name: 'Pigeon Tragedy (Slow)',
    emoji: '🎻',
    category: 'MP3 Meme Remixes',
    accentColor: '#6366F1',
    durationMs: 5200,
    mp3Remix: {
      sourceUrl: URL_PIGEON,
      playbackRate: 0.68,
      startSec: 0,
      clipDurationSec: 3.6,
      reverbMix: 0.68,
    },
    keywords: 'pigeon slow sad reverb dramatic',
  },
  {
    id: 'rmx_skrrrahh_chop',
    name: 'POP POP KA KA KA!',
    emoji: '💥',
    category: 'MP3 Meme Remixes',
    accentColor: '#EF4444',
    durationMs: 2600,
    mp3Remix: {
      sourceUrl: URL_SKRRRAHH,
      playbackRate: 1.12,
      startSec: 3.1,
      clipDurationSec: 2.5,
      bassBoost: true,
      reverbMix: 0.22,
    },
    keywords: 'skrrrahh pop ka big shaq gun',
  },
  {
    id: 'rmx_skrrrahh_chipmunk',
    name: 'Tiny Shaq 1.65x',
    emoji: '🐹',
    category: 'MP3 Meme Remixes',
    accentColor: '#F59E0B',
    durationMs: 3200,
    mp3Remix: {
      sourceUrl: URL_SKRRRAHH,
      playbackRate: 1.65,
      startSec: 0.4,
      clipDurationSec: 4.5,
      reverbMix: 0.12,
    },
    keywords: 'tiny shaq chipmunk skrrrahh',
  },
  {
    id: 'rmx_skrrrahh_stutter',
    name: 'SKRRR-SKRRR-SKRR!',
    emoji: '🔫',
    category: 'MP3 Meme Remixes',
    accentColor: '#F97316',
    durationMs: 1900,
    mp3Remix: {
      sourceUrl: URL_SKRRRAHH,
      playbackRate: 1.25,
      startSec: 1.6,
      clipDurationSec: 0.45,
      stutterCount: 4,
      stutterGapSec: 0.24,
      bassBoost: true,
    },
    keywords: 'skrr stutter remix',
  },
  {
    id: 'rmx_phonk_earthquake',
    name: 'Phonk Earthquake Bass',
    emoji: '🌋',
    category: 'MP3 Meme Remixes',
    accentColor: '#8B5CF6',
    durationMs: 3600,
    mp3Remix: {
      sourceUrl: URL_PHONK,
      playbackRate: 0.82,
      startSec: 0.2,
      clipDurationSec: 3.0,
      bassBoost: true,
      reverbMix: 0.45,
    },
    keywords: 'phonk bass earthquake meme',
  },
  {
    id: 'rmx_phonk_triple',
    name: 'Phonk Honk x3',
    emoji: '📯',
    category: 'MP3 Meme Remixes',
    accentColor: '#06B6D4',
    durationMs: 1800,
    mp3Remix: {
      sourceUrl: URL_PHONK,
      playbackRate: 1.35,
      startSec: 0.1,
      clipDurationSec: 0.55,
      stutterCount: 3,
      stutterGapSec: 0.26,
      bassBoost: true,
    },
    keywords: 'phonk triple horn remix',
  },
];

interface SignatureSeed {
  id: string;
  name: string;
  emoji: string;
  category: SoundboardCategory;
  archetype: SoundSynthArchetype;
  baseHz: number;
  endHz: number;
  durationSec: number;
  modHz?: number;
  modDepth?: number;
  noiseMix?: number;
  subMix?: number;
  harmonicSpread?: number;
  echoMs?: number;
  reverbMix?: number;
  crunch?: number;
  keywords?: string;
}

const SIGNATURE_SEEDS: SignatureSeed[] = [
  // ICONIC VIRAL MEMES FIRST
  { id: 'sig_metal_pipe', name: 'Metal Pipe Falling!', emoji: '🔧', category: 'Memes & Viral', archetype: 'metal_pipe', baseHz: 1180, endHz: 1140, durationSec: 2.0, reverbMix: 0.78, crunch: 0.45, keywords: 'metal pipe falling clang loud meme' },
  { id: 'sig_vine_boom', name: 'Vine Boom Thud', emoji: '🗿', category: 'Memes & Viral', archetype: 'vine_boom', baseHz: 145, endHz: 32, durationSec: 1.35, subMix: 0.95, noiseMix: 0.28, reverbMix: 0.62, crunch: 0.42, keywords: 'vine boom rock eyebrow thud bass' },
  { id: 'sig_boowomp', name: 'Boowomp Sad Meme', emoji: '🎺', category: 'Memes & Viral', archetype: 'boowomp', baseHz: 250, endHz: 74, durationSec: 0.95, modHz: 8, modDepth: 14, reverbMix: 0.35, keywords: 'boowomp spongebob sad meme fail' },
  { id: 'sig_bruh_thud', name: 'BRUH!! Moai Drop', emoji: '😐', category: 'Memes & Viral', archetype: 'bruh_thud', baseHz: 118, endHz: 74, durationSec: 1.15, subMix: 0.85, reverbMix: 0.55, crunch: 0.38, keywords: 'bruh moai meme voice' },
  { id: 'sig_huh_cat', name: 'HUH?! Cat Meme', emoji: '🙀', category: 'Memes & Viral', archetype: 'huh_vocal', baseHz: 235, endHz: 465, durationSec: 0.52, reverbMix: 0.22, keywords: 'huh cat goat confused meme' },
  { id: 'sig_fart_reverb', name: 'Fart Extra Reverb', emoji: '💨', category: 'Memes & Viral', archetype: 'fart_reverb', baseHz: 94, endHz: 48, durationSec: 1.7, modHz: 30, modDepth: 26, noiseMix: 0.45, reverbMix: 0.85, crunch: 0.65, keywords: 'fart reverb meme cathedral' },
  { id: 'sig_taco_bell', name: 'Taco Bell BONG!', emoji: '🔔', category: 'Memes & Viral', archetype: 'taco_bell', baseHz: 220, endHz: 218, durationSec: 2.1, harmonicSpread: 1.5, reverbMix: 0.72, crunch: 0.2, keywords: 'taco bell bong dong meme' },
  { id: 'sig_dun_dun', name: 'Law & Order DUN DUN', emoji: '⚖️', category: 'Memes & Viral', archetype: 'dun_dun', baseHz: 110, endHz: 98, durationSec: 1.45, subMix: 0.85, reverbMix: 0.68, crunch: 0.35, keywords: 'law order dun dun dramatic' },
  { id: 'sig_dramatic_chipmunk', name: 'Dun Dun DUNNN!!', emoji: '🐹', category: 'Memes & Viral', archetype: 'dramatic_chipmunk', baseHz: 220, endHz: 330, durationSec: 1.75, reverbMix: 0.62, crunch: 0.25, keywords: 'dramatic chipmunk dun dun duuun' },
  { id: 'sig_fbi_knock', name: 'FBI OPEN UP!!', emoji: '🚔', category: 'Memes & Viral', archetype: 'fbi_knock', baseHz: 165, endHz: 90, durationSec: 1.85, noiseMix: 0.75, reverbMix: 0.45, crunch: 0.55, keywords: 'fbi open up knock door break' },
  { id: 'sig_honk_booo', name: 'Honk Booo!', emoji: '📯', category: 'Memes & Viral', archetype: 'honk', baseHz: 330, endHz: 210, durationSec: 0.95, modHz: 18, modDepth: 22, subMix: 0.45, reverbMix: 0.32, crunch: 0.38, keywords: 'honk boo clown horn funny' },
  { id: 'sig_booo_crowd', name: 'BOOOO!! You Stink', emoji: '👎', category: 'Memes & Viral', archetype: 'vocal_boo', baseHz: 195, endHz: 132, durationSec: 1.45, modHz: 7, modDepth: 14, noiseMix: 0.32, reverbMix: 0.48, keywords: 'boo booo crowd fail' },
  { id: 'sig_sad_trombone', name: 'Wah Wah Waaah', emoji: '😢', category: 'Memes & Viral', archetype: 'sad_trombone', baseHz: 311, endHz: 196, durationSec: 1.85, modHz: 6, modDepth: 18, reverbMix: 0.42, keywords: 'sad trombone wah fail' },
  { id: 'sig_mlg_triple', name: 'MLG Airhorn x3!', emoji: '📣', category: 'Memes & Viral', archetype: 'mlg_triple', baseHz: 470, endHz: 456, durationSec: 1.55, harmonicSpread: 1.015, reverbMix: 0.45, crunch: 0.32, keywords: 'mlg triple airhorn hype' },
  { id: 'sig_cheems_bonk', name: 'BONK! Go To Jail', emoji: '🔨', category: 'Memes & Viral', archetype: 'bonk', baseHz: 420, endHz: 112, durationSec: 0.42, subMix: 0.55, reverbMix: 0.3, crunch: 0.45, keywords: 'bonk cheems doge hammer' },
  { id: 'sig_slap', name: 'Will Smith SLAP!', emoji: '👋', category: 'Memes & Viral', archetype: 'slap', baseHz: 480, endHz: 105, durationSec: 0.34, noiseMix: 0.85, reverbMix: 0.35, crunch: 0.62, keywords: 'slap smack meme' },
  { id: 'sig_rimshot', name: 'Ba-Dum-Tss!!', emoji: '🥁', category: 'Memes & Viral', archetype: 'rimshot', baseHz: 185, endHz: 95, durationSec: 1.0, noiseMix: 0.72, reverbMix: 0.32, keywords: 'joke drum rimshot comedy' },
  { id: 'sig_record_scratch', name: 'Record Scratch Freeze', emoji: '💿', category: 'Memes & Viral', archetype: 'record_scratch', baseHz: 640, endHz: 120, durationSec: 0.7, modHz: 36, modDepth: 220, noiseMix: 0.35, keywords: 'freeze frame yep that is me' },
  { id: 'sig_rizz_chord', name: 'Unspoken Rizz Chord', emoji: '😏', category: 'Memes & Viral', archetype: 'rizz_chord', baseHz: 349, endHz: 329, durationSec: 1.75, reverbMix: 0.62, keywords: 'rizz lightskin stare smooth chord' },
  { id: 'sig_coffin_riff', name: 'Coffin Dance Hook', emoji: '⚰️', category: 'Memes & Viral', archetype: 'coffin_riff', baseHz: 440, endHz: 523, durationSec: 1.65, reverbMix: 0.38, crunch: 0.25, keywords: 'coffin dance astronomia meme' },
  { id: 'sig_phonk_riff', name: 'Sigma Phonk Drift', emoji: '🏎️', category: 'Memes & Viral', archetype: 'phonk_riff', baseHz: 540, endHz: 480, durationSec: 1.5, subMix: 0.85, reverbMix: 0.32, crunch: 0.58, keywords: 'sigma phonk cowbell drift' },
  { id: 'sig_sigma_drop', name: 'GigaChad Bass Drop', emoji: '💪', category: 'Memes & Viral', archetype: 'sigma_drop', baseHz: 115, endHz: 34, durationSec: 1.45, subMix: 0.95, reverbMix: 0.52, crunch: 0.62, keywords: 'gigachad sigma bass drop' },
  { id: 'sig_seinfeld_slap', name: 'Seinfeld Slap Bass', emoji: '🎤', category: 'Memes & Viral', archetype: 'seinfeld_slap', baseHz: 110, endHz: 165, durationSec: 1.25, crunch: 0.32, reverbMix: 0.28, keywords: 'seinfeld slap bass comedy' },
  { id: 'sig_nani_zap', name: 'NANI?! Anime Stinger', emoji: '👁️', category: 'Memes & Viral', archetype: 'nani_zap', baseHz: 1650, endHz: 420, durationSec: 0.95, reverbMix: 0.45, crunch: 0.55, keywords: 'nani anime omae wa flash' },
  { id: 'sig_crowd_ohhh', name: 'OHHHH!! Roast Cheer', emoji: '🔥', category: 'Memes & Viral', archetype: 'crowd_ohhh', baseHz: 260, endHz: 390, durationSec: 1.55, reverbMix: 0.62, crunch: 0.28, keywords: 'supa hot fire ohhh roast' },

  // CARTOON COMEDY EFFECTS
  { id: 'sig_cartoon_slip', name: 'Banana Slip & Crash', emoji: '🍌', category: 'Cartoons & Boings', archetype: 'cartoon_slip', baseHz: 1400, endHz: 180, durationSec: 1.25, noiseMix: 0.7, reverbMix: 0.32, keywords: 'banana slip cartoon fall crash' },
  { id: 'sig_goofy_yell', name: 'Goofy Falling Yell!', emoji: '🤪', category: 'Cartoons & Boings', archetype: 'goofy_yell', baseHz: 580, endHz: 150, durationSec: 1.45, modHz: 19, modDepth: 65, reverbMix: 0.38, keywords: 'goofy yell falling scream cartoon' },
  { id: 'sig_cartoon_run', name: 'Cartoon Bongo Run!', emoji: '💨', category: 'Cartoons & Boings', archetype: 'cartoon_run', baseHz: 320, endHz: 780, durationSec: 1.15, reverbMix: 0.2, keywords: 'scooby cartoon run bongo fast' },
  { id: 'sig_boing', name: 'Doorstop Boioioing!', emoji: '🌀', category: 'Cartoons & Boings', archetype: 'boing', baseHz: 195, endHz: 460, durationSec: 0.95, modHz: 15, modDepth: 58, reverbMix: 0.28, keywords: 'spring jump bounce boing' },
  { id: 'sig_slide_up', name: 'Slide Whistle Up', emoji: '🎈', category: 'Cartoons & Boings', archetype: 'slide_up', baseHz: 380, endHz: 1550, durationSec: 0.72, modHz: 9, modDepth: 25, reverbMix: 0.24, keywords: 'whistle up rise' },
  { id: 'sig_slide_down', name: 'Slide Whistle Fail', emoji: '📉', category: 'Cartoons & Boings', archetype: 'slide_down', baseHz: 1480, endHz: 190, durationSec: 0.92, modHz: 8, modDepth: 22, reverbMix: 0.28, keywords: 'slip fall cartoon' },
  { id: 'sig_whip_crack', name: 'Johnny Test WHIP!', emoji: '⚡', category: 'Cartoons & Boings', archetype: 'whip', baseHz: 540, endHz: 2200, durationSec: 0.42, noiseMix: 0.75, reverbMix: 0.25, crunch: 0.48, keywords: 'whip snap johnny test' },
  { id: 'sig_rubber_chicken', name: 'Squeaky Chicken!', emoji: '🐔', category: 'Cartoons & Boings', archetype: 'rubber_chicken', baseHz: 520, endHz: 350, durationSec: 1.15, modHz: 22, modDepth: 75, crunch: 0.34, keywords: 'chicken scream squeeze' },
  { id: 'sig_bubble', name: 'Pop! Cork Meme', emoji: '🍾', category: 'Cartoons & Boings', archetype: 'bubble_pop', baseHz: 280, endHz: 980, durationSec: 0.22, reverbMix: 0.22, keywords: 'pop cork noice meme' },

  // REACTIONS, ALERTS & FAKEOUTS
  { id: 'sig_discord_ping', name: 'Fake Discord Ping!!', emoji: '💬', category: 'Reactions & Alerts', archetype: 'discord_ping', baseHz: 1046, endHz: 1318, durationSec: 0.42, reverbMix: 0.22, keywords: 'discord ping notification troll' },
  { id: 'sig_win_error', name: 'Windows Error Ding!', emoji: '💻', category: 'Reactions & Alerts', archetype: 'win_error', baseHz: 622, endHz: 466, durationSec: 0.85, reverbMix: 0.32, keywords: 'windows xp error brain freeze' },
  { id: 'sig_cash_register', name: 'Ka-Ching! Money', emoji: '🤑', category: 'Reactions & Alerts', archetype: 'cash_register', baseHz: 1650, endHz: 2640, durationSec: 0.88, reverbMix: 0.35, keywords: 'money coin vcoin rich' },
  { id: 'sig_applause', name: 'Golf Clap / Cheer', emoji: '👏', category: 'Reactions & Alerts', archetype: 'applause', baseHz: 1200, endHz: 900, durationSec: 1.6, noiseMix: 0.95, reverbMix: 0.42, keywords: 'clap bravo cheer' },
  { id: 'sig_fail_buzzer', name: 'LOUD Wrong Buzzer!', emoji: '❌', category: 'Reactions & Alerts', archetype: 'buzzer', baseHz: 142, endHz: 128, durationSec: 0.78, reverbMix: 0.25, crunch: 0.72, keywords: 'wrong buzzer loud incorrect' },
  { id: 'sig_doorbell', name: 'Doorbell Troll', emoji: '🚪', category: 'Reactions & Alerts', archetype: 'bell', baseHz: 880, endHz: 659, durationSec: 0.95, reverbMix: 0.45, keywords: 'doorbell ding dong troll' },

  // ANIMALS & HORNS & GAMING
  { id: 'sig_duck_quack', name: 'Angry Duck Quack', emoji: '🦆', category: 'Animals', archetype: 'quack', baseHz: 420, endHz: 310, durationSec: 0.45, modHz: 26, modDepth: 45, keywords: 'duck quack' },
  { id: 'sig_goose_honk', name: 'Untamed Goose Honk', emoji: '🪿', category: 'Animals', archetype: 'honk', baseHz: 395, endHz: 290, durationSec: 0.62, modHz: 28, modDepth: 34, crunch: 0.4, keywords: 'goose honk' },
  { id: 'sig_cat_meow', name: 'Sad Kitty Meow', emoji: '🐱', category: 'Animals', archetype: 'meow', baseHz: 620, endHz: 470, durationSec: 0.75, modHz: 7, modDepth: 20, keywords: 'cat kitty meow' },
  { id: 'sig_dog_bark', name: 'Dog Bork!', emoji: '🐶', category: 'Animals', archetype: 'bark', baseHz: 260, endHz: 115, durationSec: 0.36, noiseMix: 0.35, crunch: 0.3, keywords: 'dog bark woof bork' },
  { id: 'sig_goat_scream', name: 'Screaming Goat Meme', emoji: '🐐', category: 'Animals', archetype: 'goat', baseHz: 490, endHz: 450, durationSec: 1.25, modHz: 24, modDepth: 65, reverbMix: 0.35, crunch: 0.48, keywords: 'goat scream taylor meme' },
  { id: 'sig_cow_moo', name: 'Polish Cow Moo', emoji: '🐮', category: 'Animals', archetype: 'moo', baseHz: 155, endHz: 122, durationSec: 1.25, modHz: 9, modDepth: 12, subMix: 0.45, keywords: 'cow moo' },
  { id: 'sig_rooster', name: '5AM Rooster Scream', emoji: '🐓', category: 'Animals', archetype: 'rooster', baseHz: 680, endHz: 940, durationSec: 1.2, modHz: 12, modDepth: 45, reverbMix: 0.3, keywords: 'rooster crow wake up' },
  { id: 'sig_frog', name: 'Pepe Frog Ribbit', emoji: '🐸', category: 'Animals', archetype: 'frog', baseHz: 185, endHz: 320, durationSec: 0.55, modHz: 38, modDepth: 55, keywords: 'frog ribbit pepe' },
  { id: 'sig_crickets', name: 'Awkward Silence...', emoji: '🦗', category: 'Animals', archetype: 'crickets', baseHz: 4200, endHz: 4250, durationSec: 1.55, modHz: 32, modDepth: 120, reverbMix: 0.38, keywords: 'silence awkward cricket' },
  { id: 'sig_airhorn', name: 'Stadium Air Horn', emoji: '📢', category: 'Horns & Sirens', archetype: 'airhorn', baseHz: 466, endHz: 452, durationSec: 0.92, harmonicSpread: 1.012, reverbMix: 0.42, crunch: 0.25, keywords: 'horn hype mlg' },
  { id: 'sig_foghorn', name: 'Titanic Foghorn', emoji: '🚢', category: 'Horns & Sirens', archetype: 'foghorn', baseHz: 92, endHz: 84, durationSec: 1.7, subMix: 0.85, reverbMix: 0.6, harmonicSpread: 1.01, keywords: 'ship foghorn deep' },
  { id: 'sig_train_horn', name: 'Thomas Train Horn', emoji: '🚂', category: 'Horns & Sirens', archetype: 'train_horn', baseHz: 277, endHz: 272, durationSec: 1.5, harmonicSpread: 1.25, reverbMix: 0.45, crunch: 0.28, keywords: 'train horn thomas meme' },
  { id: 'sig_police_siren', name: 'WEE-WOO Police!!', emoji: '🚨', category: 'Horns & Sirens', archetype: 'siren', baseHz: 640, endHz: 960, durationSec: 1.4, modHz: 2.8, modDepth: 280, reverbMix: 0.35, keywords: 'police fbi siren' },
  { id: 'sig_laser_pew', name: 'Pew Pew Blaster', emoji: '🔫', category: 'Gaming & 8-Bit', archetype: 'laser', baseHz: 1450, endHz: 190, durationSec: 0.35, keywords: 'laser pew blaster' },
  { id: 'sig_coin_8bit', name: '8-Bit Mario Coin', emoji: '🪙', category: 'Gaming & 8-Bit', archetype: 'coin', baseHz: 988, endHz: 1319, durationSec: 0.42, keywords: 'mario coin retro' },
  { id: 'sig_powerup', name: '1-UP Mushroom', emoji: '🍄', category: 'Gaming & 8-Bit', archetype: 'powerup', baseHz: 523, endHz: 1568, durationSec: 0.78, keywords: 'power up level retro' },
  { id: 'sig_gameover', name: 'Skill Issue GameOver', emoji: '💀', category: 'Gaming & 8-Bit', archetype: 'gameover', baseHz: 440, endHz: 146, durationSec: 1.25, reverbMix: 0.35, keywords: 'game over fail dead skill issue' },
  { id: 'sig_explosion', name: 'Nuke Explosion Boom', emoji: '💣', category: 'Gaming & 8-Bit', archetype: 'explosion', baseHz: 160, endHz: 28, durationSec: 1.4, noiseMix: 0.85, subMix: 0.9, reverbMix: 0.65, crunch: 0.72, keywords: 'boom nuke bomb' },
  { id: 'sig_victory', name: 'Victory Trumpet!', emoji: '🏆', category: 'Gaming & 8-Bit', archetype: 'fanfare', baseHz: 523, endHz: 1046, durationSec: 1.1, reverbMix: 0.4, keywords: 'win victory trumpet' },
  { id: 'sig_glass', name: 'Stone Cold Shatter!', emoji: '🪟', category: 'Sci-Fi & Chaos', archetype: 'glass_shatter', baseHz: 3200, endHz: 1400, durationSec: 0.95, noiseMix: 0.82, reverbMix: 0.45, crunch: 0.65, keywords: 'break crash stone cold' },
  { id: 'sig_glitch', name: 'Brainrot Glitch Zap', emoji: '⚡', category: 'Sci-Fi & Chaos', archetype: 'glitch', baseHz: 920, endHz: 240, durationSec: 0.58, modHz: 46, modDepth: 340, crunch: 0.6, keywords: 'glitch error matrix' },
  { id: 'sig_ufo', name: 'X-Files Alien Beam', emoji: '🛸', category: 'Sci-Fi & Chaos', archetype: 'ufo', baseHz: 480, endHz: 760, durationSec: 1.35, modHz: 11, modDepth: 95, reverbMix: 0.55, keywords: 'alien ufo space' },
];

interface CategoryGeneratorPool {
  category: SoundboardCategory;
  archetypes: readonly SoundSynthArchetype[];
  prefixes: readonly string[];
  nouns: readonly string[];
  suffixes: readonly string[];
  emojis: readonly string[];
  hzRange: readonly [number, number];
  durRange: readonly [number, number];
}

const GENERATOR_POOLS: readonly CategoryGeneratorPool[] = [
  {
    category: 'Memes & Viral',
    archetypes: [
      'metal_pipe',
      'vine_boom',
      'boowomp',
      'bruh_thud',
      'huh_vocal',
      'fart_reverb',
      'taco_bell',
      'dun_dun',
      'dramatic_chipmunk',
      'fbi_knock',
      'honk',
      'vocal_boo',
      'bonk',
      'slap',
      'rizz_chord',
      'coffin_riff',
      'phonk_riff',
      'sigma_drop',
      'nani_zap',
      'crowd_ohhh',
      'seinfeld_slap',
    ],
    prefixes: ['Cursed', 'Ohio', 'Sigma', 'Brainrot', 'Skibidi', 'Gigachad', 'Suspicious', 'Goblin', 'Unfiltered', '3AM', 'Deep-Fried', 'Nuclear'],
    nouns: ['Metal Pipe', 'Vine Boom', 'Bruh', 'Boowomp', 'Fart Reverb', 'Taco Bong', 'HUH?!', 'Bonk', 'Slap', 'Rizz', 'Nani?!', 'Booo', 'Dun-Dun', 'Honk'],
    suffixes: ['Meme', 'XL', 'Deluxe', '64', 'Cathedral', 'Bass Boost', 'Slowed', 'Turbo', 'Chaos', 'Max'],
    emojis: ['🔧', '🗿', '💨', '🔔', '😐', '🙀', '🔨', '👋', '😏', '🔥', '⚖️', '💀'],
    hzRange: [85, 920],
    durRange: [0.45, 1.85],
  },
  {
    category: 'Cartoons & Boings',
    archetypes: ['cartoon_slip', 'goofy_yell', 'cartoon_run', 'boing', 'slide_up', 'slide_down', 'whip', 'rubber_chicken', 'bubble_pop', 'bonk'],
    prefixes: ['Looney', 'Goofy', 'Tom&Jerry', 'Bouncy', 'Spongebob', 'Rubber', 'Wacky', 'Zippy', 'Squishy', 'Banana'],
    nouns: ['Slip', 'Yell', 'Bongo Run', 'Doorstop', 'Whistle', 'Whip Crack', 'Chicken', 'Boing', 'Cork Pop', 'Bonk'],
    suffixes: ['Comedy', 'Chaos', 'Speed', 'Stretch', 'Bounce', 'Fail', 'Twang', 'Zoom'],
    emojis: ['🍌', '🤪', '🌀', '🐔', '🎈', '⚡', '🍾', '💨'],
    hzRange: [180, 1450],
    durRange: [0.28, 1.4],
  },
  {
    category: 'Horns & Sirens',
    archetypes: ['mlg_triple', 'airhorn', 'honk', 'foghorn', 'train_horn', 'siren', 'fbi_knock'],
    prefixes: ['MLG', 'Clown', 'Diesel', 'Titanic', 'FBI', 'Tactical', 'Stadium', 'Giga', 'Panic', 'Royal'],
    nouns: ['Airhorn', 'Honk', 'Foghorn', 'Siren', 'Train Horn', 'Klaxon', 'Vuvuzela', 'Brass Blast'],
    suffixes: ['Triple', 'Ear-Blast', 'Hall Reverb', 'Low', 'High', 'Turbo', 'Alert', 'Burst'],
    emojis: ['📢', '📯', '🚨', '🚂', '🚢', '📣', '🤡', '⚠️'],
    hzRange: [95, 860],
    durRange: [0.65, 1.65],
  },
  {
    category: 'Animals',
    archetypes: ['quack', 'meow', 'bark', 'moo', 'goat', 'rooster', 'frog', 'crickets', 'honk', 'rubber_chicken', 'huh_vocal'],
    prefixes: ['Screaming', 'Angry', 'Tiny', 'Sus', 'Drama', 'Swamp', '5AM', 'Cursed', 'Happy', 'Chonky'],
    nouns: ['Goat', 'Goose', 'Duck', 'Kitty', 'Doggo', 'Frog', 'Rooster', 'Cow', 'Cricket', 'Chicken'],
    suffixes: ['Scream', 'Quack', 'Meow', 'Bork', 'Ribbit', 'Howl', 'Solo', 'Echo'],
    emojis: ['🐐', '🪿', '🦆', '🐱', '🐶', '🐸', '🐓', '🐮', '🦗', '🐔'],
    hzRange: [140, 1100],
    durRange: [0.35, 1.35],
  },
  {
    category: 'Gaming & 8-Bit',
    archetypes: ['coin', 'powerup', 'gameover', 'laser', 'explosion', 'fanfare', 'glitch', 'nani_zap'],
    prefixes: ['Noob', 'Pro', 'Boss', 'Skill-Issue', 'Speedrun', 'Crit', 'Pixel', 'Loot', 'Respawn', 'Combo'],
    nouns: ['Coin', '1-UP', 'GameOver', 'Blaster', 'Nuke', 'Victory', 'Critical Hit', 'Lag Spike', 'Warp'],
    suffixes: ['8-Bit', 'Rage', 'XP', 'Clutch', 'Plus', 'Turbo', 'Clear', 'GG'],
    emojis: ['🪙', '🎮', '💀', '💣', '🏆', '🍄', '👾', '⚡'],
    hzRange: [160, 1520],
    durRange: [0.32, 1.35],
  },
  {
    category: 'Instruments & Drops',
    archetypes: ['phonk_riff', 'sigma_drop', 'coffin_riff', 'seinfeld_slap', 'rizz_chord', 'vine_boom', 'sad_trombone', 'rimshot', 'taco_bell'],
    prefixes: ['Phonk', 'GigaChad', '808', 'Memphis', 'Smooth', 'Bass-Boosted', 'Trap', 'Funky', 'Royal', 'Heavy'],
    nouns: ['Cowbell', '808 Drop', 'Slap Bass', 'Rizz Chord', 'Coffin Hook', 'Trombone', 'Rimshot', 'Bell Bong'],
    suffixes: ['Drift', 'Reverb', 'Clean', 'Deep', 'Punch', 'Sub', 'Drop', 'Remix'],
    emojis: ['🔊', '🥁', '🔔', '🎸', '🎹', '⚰️', '🔥', '😎'],
    hzRange: [75, 880],
    durRange: [0.45, 1.65],
  },
  {
    category: 'Sci-Fi & Chaos',
    archetypes: ['metal_pipe', 'glass_shatter', 'glitch', 'nani_zap', 'ufo', 'laser', 'explosion', 'siren'],
    prefixes: ['Ear-Rattle', 'Quantum', 'Cyber', 'Alien', 'Matrix', 'Chaos', 'Plasma', 'Void', 'Hyper', 'Glitch'],
    nouns: ['Pipe Clang', 'Glass Break', 'Glitch Zap', 'UFO Beam', 'Laser', 'Reactor', 'Warp'],
    suffixes: ['Overload', 'Mk2', 'Zero', 'Cathedral', 'Blast', 'Core', 'Wave', 'Surge'],
    emojis: ['🔧', '🪟', '⚡', '🛸', '🤖', '🌌', '💥', '🧬'],
    hzRange: [180, 1950],
    durRange: [0.45, 1.75],
  },
  {
    category: 'Reactions & Alerts',
    archetypes: ['discord_ping', 'win_error', 'crowd_ohhh', 'applause', 'cash_register', 'buzzer', 'bell', 'vocal_boo'],
    prefixes: ['Fake', 'Troll', 'Instant', 'Roast', 'VIP', 'Loud', 'Brain-Freeze', 'Chaos', 'Awkward', 'Grand'],
    nouns: ['Discord Ping', 'Win Error', 'OHHHH!!', 'Buzzer', 'Ka-Ching', 'Applause', 'Doorbell', 'Booo'],
    suffixes: ['Prank', 'Alert', 'Cue', 'Reaction', 'Burst', 'Echo', 'Sting', 'Meme'],
    emojis: ['💬', '💻', '🔥', '❌', '🤑', '👏', '🚪', '👎'],
    hzRange: [150, 1650],
    durRange: [0.3, 1.5],
  },
];

function createCatalog(): SoundboardPad[] {
  const pads: SoundboardPad[] = [
    ...CUSTOM_UPLOADED_PADS,
    ...CURATED_MP3_REMIXES,
  ];

  SIGNATURE_SEEDS.forEach((seed, idx) => {
    const palette = CATEGORY_COLORS[seed.category];
    pads.push({
      id: seed.id,
      name: seed.name,
      emoji: seed.emoji,
      category: seed.category,
      accentColor: palette[idx % palette.length],
      durationMs: Math.round(seed.durationSec * 1000),
      keywords: seed.keywords,
      recipe: {
        archetype: seed.archetype,
        baseHz: seed.baseHz,
        endHz: seed.endHz,
        durationSec: seed.durationSec,
        modHz: seed.modHz ?? 10,
        modDepth: seed.modDepth ?? 18,
        noiseMix: seed.noiseMix ?? 0.1,
        subMix: seed.subMix ?? 0.3,
        harmonicSpread: seed.harmonicSpread ?? 1.01,
        echoMs: seed.echoMs ?? 0,
        reverbMix: seed.reverbMix ?? 0.3,
        crunch: seed.crunch ?? 0.2,
        seed: idx + 1,
      },
    });
  });

  // Also add 120 hilarious dynamic MP3 Meme Remix variations interspersed among the 1,050 pads!
  const mp3Sources = [
    { url: URL_PIGEON, label: 'KFC Pigeon', emoji: '🍗', startMax: 5.5 },
    { url: URL_PHONK, label: 'Phonk Horn', emoji: '📯', startMax: 3.0 },
    { url: URL_SKRRRAHH, label: 'Skrrrahh', emoji: '🔥', startMax: 5.0 },
    { url: URL_WAKEUP, label: 'Wake Up', emoji: '⏰', startMax: 0.2 },
    { url: URL_OKAY, label: 'Okay!', emoji: '👌', startMax: 0.2 },
  ];
  const remixModes = [
    { tag: 'Squirrel', rate: 1.72, bass: false, rev: 0.15, stut: 1, revBuf: false, emoji: '🐿️' },
    { tag: 'Nightcore', rate: 1.38, bass: true, rev: 0.25, stut: 1, revBuf: false, emoji: '⚡' },
    { tag: 'Slowed+Rev', rate: 0.68, bass: true, rev: 0.72, stut: 1, revBuf: false, emoji: '🌌' },
    { tag: 'Demon Bass', rate: 0.54, bass: true, rev: 0.55, stut: 1, revBuf: false, emoji: '👹' },
    { tag: 'Spam x3', rate: 1.24, bass: true, rev: 0.22, stut: 3, revBuf: false, emoji: '🔁' },
    { tag: 'Panic x4', rate: 1.44, bass: true, rev: 0.18, stut: 4, revBuf: false, emoji: '🚨' },
    { tag: 'Reversed', rate: 1.05, bass: false, rev: 0.42, stut: 1, revBuf: true, emoji: '⏪' },
    { tag: 'Helium', rate: 1.92, bass: false, rev: 0.2, stut: 1, revBuf: false, emoji: '🎈' },
  ];

  const targetCount = 1050;
  let genIndex = 0;
  const usedNames = new Set(pads.map((p) => p.name.toLowerCase()));

  while (pads.length < targetCount) {
    // Every 6th generated pad is a real MP3 Meme Remix variation until ~140 remixes!
    if (genIndex % 6 === 2 && genIndex < 720) {
      const rIdx = Math.floor(genIndex / 6);
      const src = mp3Sources[rIdx % mp3Sources.length];
      const mode = remixModes[Math.floor(rIdx / mp3Sources.length) % remixModes.length];
      const sliceOffset = Number((((rIdx * 0.73) % Math.max(0.25, src.startMax))).toFixed(2));
      const clipLen = mode.stut > 1 ? 0.42 : src.startMax > 1 ? 2.4 : 1.1;
      const rateAdjust = Number((mode.rate + ((rIdx % 5) - 2) * 0.04).toFixed(2));

      let rName = `${src.label} (${mode.tag})`;
      if (usedNames.has(rName.toLowerCase())) {
        rName = `${src.label} (${mode.tag} #${rIdx + 1})`;
      }
      usedNames.add(rName.toLowerCase());

      const palette = CATEGORY_COLORS['MP3 Meme Remixes'];
      pads.push({
        id: `rmx_auto_${rIdx + 1}`,
        name: rName,
        emoji: mode.emoji || src.emoji,
        category: 'MP3 Meme Remixes',
        accentColor: palette[rIdx % palette.length],
        durationMs: Math.round((clipLen / Math.max(0.5, rateAdjust)) * 1000 * mode.stut),
        keywords: `mp3 remix meme ${src.label.toLowerCase()} ${mode.tag.toLowerCase()}`,
        mp3Remix: {
          sourceUrl: src.url,
          playbackRate: rateAdjust,
          startSec: src.startMax > 0.5 ? sliceOffset : 0,
          clipDurationSec: clipLen,
          stutterCount: mode.stut,
          stutterGapSec: 0.23,
          reverse: mode.revBuf,
          bassBoost: mode.bass,
          reverbMix: mode.rev,
        },
      });
      genIndex += 1;
      continue;
    }

    const pool = GENERATOR_POOLS[genIndex % GENERATOR_POOLS.length];
    const localIdx = Math.floor(genIndex / GENERATOR_POOLS.length);
    const prefix = pool.prefixes[localIdx % pool.prefixes.length];
    const noun =
      pool.nouns[
        Math.floor(localIdx / pool.prefixes.length) % pool.nouns.length
      ];
    const suffix =
      pool.suffixes[
        Math.floor(localIdx / (pool.prefixes.length * pool.nouns.length)) %
          pool.suffixes.length
      ];

    const serialCycle = Math.floor(
      localIdx /
        (pool.prefixes.length * pool.nouns.length * pool.suffixes.length)
    );
    let candidateName = `${prefix} ${noun} ${suffix}`;
    if (serialCycle > 0 || usedNames.has(candidateName.toLowerCase())) {
      candidateName = `${prefix} ${noun} ${suffix} #${localIdx + 1}`;
    }
    usedNames.add(candidateName.toLowerCase());

    const archetype =
      pool.archetypes[(genIndex * 3 + localIdx) % pool.archetypes.length];
    const emoji = pool.emojis[(genIndex + localIdx) % pool.emojis.length];
    const palette = CATEGORY_COLORS[pool.category];
    const accentColor = palette[(genIndex + localIdx) % palette.length];

    const hash = ((genIndex + 17) * 2654435761) >>> 0;
    const t1 = (hash & 0xffff) / 0xffff;
    const t2 = ((hash >>> 16) & 0xffff) / 0xffff;
    const t3 = (((hash * 7) >>> 8) & 0xff) / 255;

    const [minHz, maxHz] = pool.hzRange;
    const [minDur, maxDur] = pool.durRange;
    const baseHz = Math.round(minHz + t1 * (maxHz - minHz));
    const sweepFactor = 0.45 + t2 * 1.15;
    const endHz = Math.max(32, Math.round(baseHz * sweepFactor));
    const durationSec = Number((minDur + t3 * (maxDur - minDur)).toFixed(2));

    pads.push({
      id: `pad_${genIndex + 1}`,
      name: candidateName,
      emoji,
      category: pool.category,
      accentColor,
      durationMs: Math.round(durationSec * 1000),
      keywords: `${pool.category.toLowerCase()} ${archetype} ${prefix.toLowerCase()} ${noun.toLowerCase()}`,
      recipe: {
        archetype,
        baseHz,
        endHz,
        durationSec,
        modHz: 4 + Math.round(t2 * 34),
        modDepth: 8 + Math.round(t1 * 110),
        noiseMix:
          archetype === 'applause' ||
          archetype === 'explosion' ||
          archetype === 'glass_shatter' ||
          archetype === 'whip' ||
          archetype === 'fbi_knock'
            ? 0.65 + t3 * 0.3
            : Number((t3 * 0.38).toFixed(2)),
        subMix:
          archetype === 'vine_boom' ||
          archetype === 'sub_drop' ||
          archetype === 'sigma_drop' ||
          archetype === 'foghorn' ||
          archetype === 'bruh_thud'
            ? 0.8 + t2 * 0.2
            : Number((0.2 + t1 * 0.45).toFixed(2)),
        harmonicSpread: Number((1.006 + t2 * 0.08).toFixed(3)),
        echoMs: t3 > 0.72 ? Math.round(80 + t1 * 110) : 0,
        reverbMix: Number((0.22 + t2 * 0.48).toFixed(2)),
        crunch: Number((0.15 + t2 * 0.5).toFixed(2)),
        seed: genIndex + 100,
      },
    });
    genIndex += 1;
  }

  return pads;
}

export const SOUNDBOARD_CATALOG: readonly SoundboardPad[] = createCatalog();

export const SOUNDBOARD_MAP: ReadonlyMap<string, SoundboardPad> = new Map(
  SOUNDBOARD_CATALOG.map((p) => [p.id, p])
);

export function getSoundboardPadById(
  id: string | null | undefined
): SoundboardPad | null {
  if (!id) return null;
  return SOUNDBOARD_MAP.get(id) ?? null;
}

export function pickRandomSoundboardPad(): SoundboardPad {
  return SOUNDBOARD_CATALOG[
    Math.floor(Math.random() * SOUNDBOARD_CATALOG.length)
  ];
}
