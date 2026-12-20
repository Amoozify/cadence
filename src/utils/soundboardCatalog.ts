export type SoundboardCategory =
  | 'Uploaded MP3s'
  | 'Memes & Viral'
  | 'Horns & Sirens'
  | 'Animals'
  | 'Cartoons & Boings'
  | 'Gaming & 8-Bit'
  | 'Instruments & Drops'
  | 'Sci-Fi & Chaos'
  | 'Reactions & Alerts';

export type SoundSynthArchetype =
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
  recipe?: SoundPadRecipe;
  keywords?: string;
}

export const SOUNDBOARD_CATEGORIES: readonly SoundboardCategory[] = [
  'Uploaded MP3s',
  'Memes & Viral',
  'Horns & Sirens',
  'Animals',
  'Cartoons & Boings',
  'Gaming & 8-Bit',
  'Instruments & Drops',
  'Sci-Fi & Chaos',
  'Reactions & Alerts',
] as const;

const CATEGORY_COLORS: Record<SoundboardCategory, readonly string[]> = {
  'Uploaded MP3s': ['#F43F5E', '#8B5CF6', '#EC4899', '#F59E0B', '#10B981'],
  'Memes & Viral': ['#F43F5E', '#FB923C', '#FACC15', '#A855F7', '#EC4899'],
  'Horns & Sirens': ['#EF4444', '#F97316', '#EAB308', '#3B82F6', '#06B6D4'],
  Animals: ['#10B981', '#22C55E', '#84CC16', '#F59E0B', '#FB7185'],
  'Cartoons & Boings': ['#EC4899', '#A855F7', '#38BDF8', '#FACC15', '#4ADE80'],
  'Gaming & 8-Bit': ['#6366F1', '#3B82F6', '#06B6D4', '#22C55E', '#F43F5E'],
  'Instruments & Drops': ['#8B5CF6', '#D946EF', '#F59E0B', '#14B8A6', '#6366F1'],
  'Sci-Fi & Chaos': ['#06B6D4', '#0EA5E9', '#8B5CF6', '#EC4899', '#10B981'],
  'Reactions & Alerts': ['#F59E0B', '#10B981', '#3B82F6', '#F43F5E', '#6366F1'],
};

const CUSTOM_UPLOADED_PADS: SoundboardPad[] = [
  {
    id: 'mp3_pigeon_kfc',
    name: 'Pigeon Shot KFC',
    emoji: '🐦',
    category: 'Uploaded MP3s',
    accentColor: '#F43F5E',
    durationMs: 11500,
    mp3Url: '/assets/aistudio/myinstants__6__b29a9b46.mp3',
    keywords: 'pigeon kfc remix meme viral song',
  },
  {
    id: 'mp3_phonk_horn',
    name: 'Phonk Bass Horn',
    emoji: '📯',
    category: 'Uploaded MP3s',
    accentColor: '#8B5CF6',
    durationMs: 11000,
    mp3Url: '/assets/aistudio/myinstants__4__24c16cea.mp3',
    keywords: 'phonk bass drop horn meme fart hype',
  },
  {
    id: 'mp3_skrrrahh',
    name: 'Skrrrahh Pop Pop',
    emoji: '🔥',
    category: 'Uploaded MP3s',
    accentColor: '#F59E0B',
    durationMs: 13500,
    mp3Url: '/assets/aistudio/myinstants__5__613b2483.mp3',
    keywords: 'big shaq ting goes skrrrahh boom pop',
  },
  {
    id: 'mp3_wake_up',
    name: 'Wake Up!',
    emoji: '⏰',
    category: 'Uploaded MP3s',
    accentColor: '#EC4899',
    durationMs: 1200,
    mp3Url: '/assets/aistudio/myinstants__3__bea82352.mp3',
    keywords: 'wake up alert voice meme',
  },
  {
    id: 'mp3_okay_okay',
    name: 'Okay! Okay!',
    emoji: '👌',
    category: 'Uploaded MP3s',
    accentColor: '#10B981',
    durationMs: 1200,
    mp3Url: '/assets/aistudio/myinstants_56eef55b.mp3',
    keywords: 'okay voice meme reaction',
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
  crunch?: number;
  keywords?: string;
}

const SIGNATURE_SEEDS: SignatureSeed[] = [
  { id: 'sig_honk_booo', name: 'Honk Booo!', emoji: '📯', category: 'Memes & Viral', archetype: 'honk', baseHz: 325, endHz: 215, durationSec: 0.95, modHz: 18, modDepth: 22, subMix: 0.45, crunch: 0.35, keywords: 'honk boo clown horn funny' },
  { id: 'sig_booo_crowd', name: 'Booo Crowd', emoji: '👎', category: 'Memes & Viral', archetype: 'vocal_boo', baseHz: 195, endHz: 135, durationSec: 1.35, modHz: 7, modDepth: 14, noiseMix: 0.28, subMix: 0.35, keywords: 'boo booo crowd fail' },
  { id: 'sig_airhorn', name: 'Air Horn Classic', emoji: '📢', category: 'Horns & Sirens', archetype: 'airhorn', baseHz: 466, endHz: 452, durationSec: 0.88, harmonicSpread: 1.012, crunch: 0.25, keywords: 'horn hype mlg' },
  { id: 'sig_mlg_triple', name: 'MLG Triple Horn', emoji: '📣', category: 'Memes & Viral', archetype: 'mlg_triple', baseHz: 470, endHz: 456, durationSec: 1.45, harmonicSpread: 1.015, crunch: 0.3, keywords: 'mlg triple airhorn hype' },
  { id: 'sig_vine_boom', name: 'Vine Boom', emoji: '💥', category: 'Memes & Viral', archetype: 'vine_boom', baseHz: 130, endHz: 34, durationSec: 1.15, subMix: 0.9, noiseMix: 0.22, echoMs: 140, keywords: 'vine thud boom bass' },
  { id: 'sig_sad_trombone', name: 'Sad Trombone', emoji: '🎺', category: 'Memes & Viral', archetype: 'sad_trombone', baseHz: 311, endHz: 196, durationSec: 1.8, modHz: 6, modDepth: 18, keywords: 'wah fail trombone' },
  { id: 'sig_rimshot', name: 'Ba-Dum-Tss!', emoji: '🥁', category: 'Memes & Viral', archetype: 'rimshot', baseHz: 180, endHz: 95, durationSec: 0.95, noiseMix: 0.7, keywords: 'joke drum rimshot comedy' },
  { id: 'sig_record_scratch', name: 'Record Scratch', emoji: '💿', category: 'Memes & Viral', archetype: 'record_scratch', baseHz: 640, endHz: 120, durationSec: 0.65, modHz: 34, modDepth: 220, noiseMix: 0.35, keywords: 'dj scratch freeze' },
  { id: 'sig_bonk', name: 'Cheems Bonk!', emoji: '🔨', category: 'Memes & Viral', archetype: 'bonk', baseHz: 410, endHz: 115, durationSec: 0.38, subMix: 0.5, crunch: 0.4, keywords: 'bonk doge hammer' },
  { id: 'sig_taco_bong', name: 'Deep Bell Bong', emoji: '🔔', category: 'Memes & Viral', archetype: 'gong', baseHz: 245, endHz: 240, durationSec: 1.9, harmonicSpread: 1.49, echoMs: 160, keywords: 'taco bell bong' },
  { id: 'sig_bruh_drop', name: 'Bruh Sub Drop', emoji: '🗿', category: 'Memes & Viral', archetype: 'sub_drop', baseHz: 110, endHz: 28, durationSec: 1.4, subMix: 0.95, crunch: 0.5, keywords: 'bruh bass moai' },
  { id: 'sig_fart_reverb', name: 'Fart With Reverb', emoji: '💨', category: 'Memes & Viral', archetype: 'fart_reverb', baseHz: 96, endHz: 52, durationSec: 1.35, modHz: 28, modDepth: 24, noiseMix: 0.4, echoMs: 190, crunch: 0.6, keywords: 'fart meme reverb' },
  { id: 'sig_crickets', name: 'Awkward Crickets', emoji: '🦗', category: 'Animals', archetype: 'crickets', baseHz: 4200, endHz: 4250, durationSec: 1.5, modHz: 32, modDepth: 120, keywords: 'silence awkward cricket' },
  { id: 'sig_applause', name: 'Applause Burst', emoji: '👏', category: 'Reactions & Alerts', archetype: 'applause', baseHz: 1200, endHz: 900, durationSec: 1.6, noiseMix: 0.95, keywords: 'clap bravo cheer' },
  { id: 'sig_cash_register', name: 'Ka-Ching! $$$', emoji: '💰', category: 'Reactions & Alerts', archetype: 'cash_register', baseHz: 1650, endHz: 2640, durationSec: 0.85, echoMs: 90, keywords: 'money coin vcoin' },
  { id: 'sig_boing', name: 'Cartoon Boing', emoji: '🌀', category: 'Cartoons & Boings', archetype: 'boing', baseHz: 195, endHz: 460, durationSec: 0.85, modHz: 14, modDepth: 55, keywords: 'spring jump bounce' },
  { id: 'sig_slide_up', name: 'Slide Whistle Up', emoji: '🎈', category: 'Cartoons & Boings', archetype: 'slide_up', baseHz: 380, endHz: 1550, durationSec: 0.72, modHz: 9, modDepth: 25, keywords: 'whistle up rise' },
  { id: 'sig_slide_down', name: 'Slide Whistle Fall', emoji: '🍌', category: 'Cartoons & Boings', archetype: 'slide_down', baseHz: 1480, endHz: 210, durationSec: 0.85, modHz: 8, modDepth: 22, keywords: 'slip fall cartoon' },
  { id: 'sig_whip_crack', name: 'Whip Crack!', emoji: '⚡', category: 'Cartoons & Boings', archetype: 'whip', baseHz: 540, endHz: 2200, durationSec: 0.42, noiseMix: 0.75, crunch: 0.45, keywords: 'whip snap slap' },
  { id: 'sig_rubber_chicken', name: 'Rubber Chicken', emoji: '🐔', category: 'Cartoons & Boings', archetype: 'rubber_chicken', baseHz: 520, endHz: 360, durationSec: 1.1, modHz: 22, modDepth: 75, crunch: 0.3, keywords: 'chicken scream squeeze' },
  { id: 'sig_duck_quack', name: 'Duck Quack', emoji: '🦆', category: 'Animals', archetype: 'quack', baseHz: 420, endHz: 310, durationSec: 0.45, modHz: 26, modDepth: 45, keywords: 'duck quack' },
  { id: 'sig_goose_honk', name: 'Angry Goose Honk', emoji: '🪿', category: 'Animals', archetype: 'honk', baseHz: 395, endHz: 290, durationSec: 0.62, modHz: 28, modDepth: 34, crunch: 0.4, keywords: 'goose honk' },
  { id: 'sig_cat_meow', name: 'Cute Cat Meow', emoji: '🐱', category: 'Animals', archetype: 'meow', baseHz: 620, endHz: 470, durationSec: 0.75, modHz: 7, modDepth: 20, keywords: 'cat kitty meow' },
  { id: 'sig_dog_bark', name: 'Dog Woof!', emoji: '🐶', category: 'Animals', archetype: 'bark', baseHz: 260, endHz: 115, durationSec: 0.36, noiseMix: 0.35, crunch: 0.3, keywords: 'dog bark woof' },
  { id: 'sig_goat_scream', name: 'Screaming Goat', emoji: '🐐', category: 'Animals', archetype: 'goat', baseHz: 490, endHz: 450, durationSec: 1.15, modHz: 24, modDepth: 65, crunch: 0.45, keywords: 'goat scream meme' },
  { id: 'sig_cow_moo', name: 'Farm Cow Moo', emoji: '🐮', category: 'Animals', archetype: 'moo', baseHz: 155, endHz: 122, durationSec: 1.25, modHz: 9, modDepth: 12, subMix: 0.45, keywords: 'cow moo' },
  { id: 'sig_rooster', name: 'Morning Rooster', emoji: '🐓', category: 'Animals', archetype: 'rooster', baseHz: 680, endHz: 940, durationSec: 1.2, modHz: 12, modDepth: 45, keywords: 'rooster crow wake up' },
  { id: 'sig_frog', name: 'Frog Ribbit', emoji: '🐸', category: 'Animals', archetype: 'frog', baseHz: 185, endHz: 320, durationSec: 0.55, modHz: 38, modDepth: 55, keywords: 'frog ribbit pepe' },
  { id: 'sig_foghorn', name: 'Ship Foghorn', emoji: '🚢', category: 'Horns & Sirens', archetype: 'foghorn', baseHz: 92, endHz: 84, durationSec: 1.65, subMix: 0.8, harmonicSpread: 1.01, keywords: 'ship foghorn deep' },
  { id: 'sig_train_horn', name: 'Freight Train Horn', emoji: '🚂', category: 'Horns & Sirens', archetype: 'train_horn', baseHz: 277, endHz: 272, durationSec: 1.5, harmonicSpread: 1.25, crunch: 0.25, keywords: 'train horn chord' },
  { id: 'sig_police_siren', name: 'Police Weee-Wooo', emoji: '🚨', category: 'Horns & Sirens', archetype: 'siren', baseHz: 640, endHz: 960, durationSec: 1.4, modHz: 2.8, modDepth: 280, keywords: 'police fbi siren' },
  { id: 'sig_laser_pew', name: 'Laser Pew Pew', emoji: '🔫', category: 'Gaming & 8-Bit', archetype: 'laser', baseHz: 1450, endHz: 190, durationSec: 0.35, keywords: 'laser pew blaster' },
  { id: 'sig_coin_8bit', name: '8-Bit Coin Grab', emoji: '🪙', category: 'Gaming & 8-Bit', archetype: 'coin', baseHz: 988, endHz: 1319, durationSec: 0.42, keywords: 'mario coin retro' },
  { id: 'sig_powerup', name: 'Arcade Power Up', emoji: '🍄', category: 'Gaming & 8-Bit', archetype: 'powerup', baseHz: 523, endHz: 1568, durationSec: 0.78, keywords: 'power up level retro' },
  { id: 'sig_gameover', name: 'Game Over Wah', emoji: '💀', category: 'Gaming & 8-Bit', archetype: 'gameover', baseHz: 440, endHz: 146, durationSec: 1.25, keywords: 'game over fail dead' },
  { id: 'sig_explosion', name: 'Mega Explosion', emoji: '💣', category: 'Gaming & 8-Bit', archetype: 'explosion', baseHz: 160, endHz: 28, durationSec: 1.35, noiseMix: 0.85, subMix: 0.9, crunch: 0.7, keywords: 'boom nuke bomb' },
  { id: 'sig_cowbell', name: 'Phonk Cowbell Hit', emoji: '🔔', category: 'Instruments & Drops', archetype: 'cowbell', baseHz: 540, endHz: 540, durationSec: 0.34, harmonicSpread: 1.48, crunch: 0.4, keywords: 'phonk cowbell drift' },
  { id: 'sig_808_drop', name: '808 Heavy Drop', emoji: '🔊', category: 'Instruments & Drops', archetype: 'sub_drop', baseHz: 135, endHz: 38, durationSec: 1.15, subMix: 0.95, crunch: 0.45, keywords: '808 bass trap' },
  { id: 'sig_victory', name: 'Victory Fanfare', emoji: '🏆', category: 'Gaming & 8-Bit', archetype: 'fanfare', baseHz: 523, endHz: 1046, durationSec: 1.1, keywords: 'win victory trumpet' },
  { id: 'sig_fail_buzzer', name: 'Wrong Answer Buzzer', emoji: '❌', category: 'Reactions & Alerts', archetype: 'buzzer', baseHz: 142, endHz: 128, durationSec: 0.72, crunch: 0.7, keywords: 'wrong buzzer error' },
  { id: 'sig_doorbell', name: 'Doorbell Ding-Dong', emoji: '🚪', category: 'Reactions & Alerts', archetype: 'bell', baseHz: 880, endHz: 659, durationSec: 0.95, echoMs: 110, keywords: 'doorbell ding dong' },
  { id: 'sig_glass', name: 'Glass Shatter', emoji: '🪟', category: 'Sci-Fi & Chaos', archetype: 'glass_shatter', baseHz: 3200, endHz: 1400, durationSec: 0.82, noiseMix: 0.8, crunch: 0.65, keywords: 'break crash stone cold' },
  { id: 'sig_glitch', name: 'Cyber Glitch Zap', emoji: '⚡', category: 'Sci-Fi & Chaos', archetype: 'glitch', baseHz: 920, endHz: 240, durationSec: 0.58, modHz: 46, modDepth: 340, crunch: 0.6, keywords: 'glitch error matrix' },
  { id: 'sig_ufo', name: 'UFO Abduction', emoji: '🛸', category: 'Sci-Fi & Chaos', archetype: 'ufo', baseHz: 480, endHz: 760, durationSec: 1.35, modHz: 11, modDepth: 95, echoMs: 130, keywords: 'alien ufo space' },
  { id: 'sig_slap', name: 'Crisp Slap!', emoji: '👋', category: 'Memes & Viral', archetype: 'slap', baseHz: 460, endHz: 110, durationSec: 0.28, noiseMix: 0.8, crunch: 0.55, keywords: 'slap smack hit' },
  { id: 'sig_bubble', name: 'Bubble Pop', emoji: '🫧', category: 'Cartoons & Boings', archetype: 'bubble_pop', baseHz: 310, endHz: 920, durationSec: 0.22, keywords: 'pop cork bubble' },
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
      'honk',
      'vine_boom',
      'vocal_boo',
      'fart_reverb',
      'bonk',
      'slap',
      'record_scratch',
      'sad_trombone',
      'rimshot',
      'sub_drop',
      'mlg_triple',
    ],
    prefixes: ['Mega', 'Turbo', 'Cursed', 'Sus', 'Epic', 'Ultra', 'Deep', 'Crispy', 'Chaotic', 'Goblin', 'Brainrot', 'Hyper'],
    nouns: ['Honk', 'Boom', 'Bruh', 'Booo', 'Bonk', 'Yeet', 'Oof', 'Slap', 'Scratch', 'Scream', 'Drop', 'Rimshot', 'Reverb', 'Meme'],
    suffixes: ['V1', 'Remix', 'Max', 'Deluxe', '64', 'Pro', 'XL', 'Blast', 'Echo', 'Overdrive'],
    emojis: ['😂', '🗿', '💥', '📯', '💨', '🔨', '💀', '🔥', '🤡', '🤯'],
    hzRange: [85, 580],
    durRange: [0.35, 1.5],
  },
  {
    category: 'Horns & Sirens',
    archetypes: ['airhorn', 'mlg_triple', 'honk', 'foghorn', 'train_horn', 'siren'],
    prefixes: ['Stadium', 'Harbor', 'Diesel', 'Clown', 'Tactical', 'Neon', 'Midnight', 'Express', 'Royal', 'Heavy'],
    nouns: ['Airhorn', 'Foghorn', 'Klaxon', 'Siren', 'Honker', 'Buzzer', 'Train Horn', 'Brass Blast', 'Vuvuzela', 'Alert Horn'],
    suffixes: ['Low', 'High', 'Triple', 'Echo', 'Burst', 'Long', 'Dual', 'Turbo'],
    emojis: ['📢', '📯', '🚨', '🚂', '🚢', '📣', '🎺', '⚠️'],
    hzRange: [95, 860],
    durRange: [0.55, 1.6],
  },
  {
    category: 'Animals',
    archetypes: ['quack', 'meow', 'bark', 'moo', 'goat', 'rooster', 'frog', 'crickets', 'honk', 'rubber_chicken'],
    prefixes: ['Tiny', 'Giant', 'Sleepy', 'Angry', 'Hyper', 'Pixel', 'Wild', 'Happy', 'Drama', 'Swamp'],
    nouns: ['Duck', 'Goose', 'Kitty', 'Puppy', 'Goat', 'Rooster', 'Frog', 'Cow', 'Cricket', 'Chicken', 'Owl', 'Chirp'],
    suffixes: ['Call', 'Squeak', 'Howl', 'Cry', 'Quack', 'Chatter', 'Solo', 'Echo'],
    emojis: ['🦆', '🪿', '🐱', '🐶', '🐐', '🐓', '🐸', '🐮', '🦗', '🐔'],
    hzRange: [140, 1100],
    durRange: [0.32, 1.3],
  },
  {
    category: 'Cartoons & Boings',
    archetypes: ['boing', 'slide_up', 'slide_down', 'whip', 'bubble_pop', 'rubber_chicken', 'bonk'],
    prefixes: ['Bouncy', 'Wacky', 'Silly', 'Rubber', 'Zippy', 'Looney', 'Springy', 'Squishy', 'Twangy', 'Goofy'],
    nouns: ['Spring', 'Boing', 'Whistle', 'Whip', 'Bubble', 'Pop', 'Slip', 'Sproing', 'Plunger', 'Zing'],
    suffixes: ['Fast', 'Tall', 'Snap', 'Spin', 'Wobble', 'Hop', 'Twist', 'Zoom'],
    emojis: ['🌀', '🎈', '🍌', '🫧', '⚡', '🎪', '🪀', '🤪'],
    hzRange: [180, 1450],
    durRange: [0.22, 1.05],
  },
  {
    category: 'Gaming & 8-Bit',
    archetypes: ['coin', 'powerup', 'gameover', 'laser', 'explosion', 'fanfare', 'glitch'],
    prefixes: ['Retro', 'Arcade', 'Boss', 'Pixel', 'Super', 'Combo', 'Mana', 'Loot', 'Crit', 'Quest'],
    nouns: ['Coin', 'Powerup', 'Blaster', 'Hit', 'Level Up', 'Shield', 'Warp', 'Bomb', 'Victory', 'Chest'],
    suffixes: ['8-Bit', '16-Bit', 'XP', 'Crit', 'Plus', 'Turbo', 'Stage', 'Clear'],
    emojis: ['🪙', '🎮', '🔫', '💣', '🏆', '🍄', '👾', '⭐'],
    hzRange: [160, 1520],
    durRange: [0.28, 1.25],
  },
  {
    category: 'Instruments & Drops',
    archetypes: ['cowbell', 'sub_drop', 'gong', 'rimshot', 'bell', 'sad_trombone', 'fanfare'],
    prefixes: ['Phonk', '808', 'Sub', 'Golden', 'Synth', 'Heavy', 'Jazz', 'Trap', 'Steel', 'Cosmic'],
    nouns: ['Cowbell', 'Bass Drop', 'Gong', 'Drum', 'Chord', 'Bell', 'Stab', 'Brass', 'Snare', 'Kick'],
    suffixes: ['Clean', 'Distorted', 'Deep', 'Bright', 'Punch', 'Sub', 'Hit', 'Roll'],
    emojis: ['🥁', '🔔', '🔊', '🎸', '🎺', '🎹', '🎶', '🔥'],
    hzRange: [65, 920],
    durRange: [0.3, 1.5],
  },
  {
    category: 'Sci-Fi & Chaos',
    archetypes: ['ufo', 'glitch', 'laser', 'glass_shatter', 'explosion', 'siren'],
    prefixes: ['Quantum', 'Cyber', 'Plasma', 'Warp', 'Hyper', 'Alien', 'Ion', 'Matrix', 'Orbit', 'Void'],
    nouns: ['Beam', 'Glitch', 'Portal', 'Raygun', 'Shatter', 'Pulse', 'Shield', 'Reactor', 'Scanner', 'Drone'],
    suffixes: ['Mk1', 'Mk2', 'Zero', 'Surge', 'Overload', 'Phase', 'Wave', 'Core'],
    emojis: ['🛸', '⚡', '🌌', '🤖', '🪟', '🔮', '☄️', '🧬'],
    hzRange: [180, 1850],
    durRange: [0.35, 1.4],
  },
  {
    category: 'Reactions & Alerts',
    archetypes: ['applause', 'cash_register', 'bell', 'buzzer', 'bubble_pop', 'rimshot', 'vocal_boo'],
    prefixes: ['Instant', 'Stage', 'Lobby', 'VIP', 'Bright', 'Sharp', 'Smooth', 'Grand', 'Quick', 'Radio'],
    nouns: ['Ding', 'Buzzer', 'Cheer', 'Doorbell', 'Ping', 'Alert', 'Chime', 'Stamp', 'Clap', 'Signal'],
    suffixes: ['Cue', 'Pop', 'Ring', 'Note', 'Tone', 'Echo', 'Flash', 'Ping'],
    emojis: ['🔔', '👏', '💰', '❌', '🚪', '✨', '📣', '👍'],
    hzRange: [150, 1650],
    durRange: [0.24, 1.35],
  },
];

function createCatalog(): SoundboardPad[] {
  const pads: SoundboardPad[] = [...CUSTOM_UPLOADED_PADS];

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
        noiseMix: seed.noiseMix ?? 0.08,
        subMix: seed.subMix ?? 0.25,
        harmonicSpread: seed.harmonicSpread ?? 1.008,
        echoMs: seed.echoMs ?? 0,
        crunch: seed.crunch ?? 0.15,
        seed: idx + 1,
      },
    });
  });

  // Expand cleanly past 1,000 pads (target 1,050 total pads)
  const targetCount = 1050;
  let genIndex = 0;
  const usedNames = new Set(pads.map((p) => p.name.toLowerCase()));

  while (pads.length < targetCount) {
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

    // Deterministic quasi-random spectral parameters so every pad sounds distinct
    const hash = ((genIndex + 17) * 2654435761) >>> 0;
    const t1 = ((hash & 0xffff) / 0xffff);
    const t2 = (((hash >>> 16) & 0xffff) / 0xffff);
    const t3 = (((hash * 7) >>> 8) & 0xff) / 255;

    const [minHz, maxHz] = pool.hzRange;
    const [minDur, maxDur] = pool.durRange;
    const baseHz = Math.round(minHz + t1 * (maxHz - minHz));
    const sweepFactor = 0.45 + t2 * 1.15;
    const endHz = Math.max(28, Math.round(baseHz * sweepFactor));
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
        modHz: 4 + Math.round(t2 * 38),
        modDepth: 8 + Math.round(t1 * 120),
        noiseMix:
          archetype === 'applause' ||
          archetype === 'explosion' ||
          archetype === 'glass_shatter' ||
          archetype === 'whip'
            ? 0.65 + t3 * 0.3
            : Number((t3 * 0.38).toFixed(2)),
        subMix:
          archetype === 'vine_boom' ||
          archetype === 'sub_drop' ||
          archetype === 'foghorn'
            ? 0.78 + t2 * 0.2
            : Number((0.15 + t1 * 0.45).toFixed(2)),
        harmonicSpread: Number((1.004 + t2 * 0.08).toFixed(3)),
        echoMs: t3 > 0.68 ? Math.round(70 + t1 * 110) : 0,
        crunch: Number((0.1 + t2 * 0.55).toFixed(2)),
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
