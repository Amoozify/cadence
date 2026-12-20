import type { AnimalSpecies } from './animalVoicesCatalog';
import type { ScreenBuddyItem, ScreenBuddyPalette } from './screenBuddies';

export type AnimalCategory =
  | 'House Pets'
  | 'Farm Friends'
  | 'Wild & Forest'
  | 'Sky & Mythic';

export interface PixelAnimalPalette {
  outline: string;
  body: string;
  bodyShade: string;
  bodyLight: string;
  belly: string;
  earInner: string;
  nose: string;
  eye: string;
  eyeGlow: string;
  accent: string;
  spot?: string;
  whisker?: string;
  extra?: string;
}

export interface PixelAnimalMeta {
  species: AnimalSpecies;
  category: AnimalCategory;
  soundLabel: string;
  palette: PixelAnimalPalette;
  hasTufts?: boolean;
  isLoafPro?: boolean;
  isCobra?: boolean;
  isStriped?: boolean;
  isSpotted?: boolean;
}

export interface PixelAnimalItem extends ScreenBuddyItem {
  kind: 'animal';
  animalCategory: AnimalCategory;
  animalMeta: PixelAnimalMeta;
}

function toDummyBuddyPalette(p: PixelAnimalPalette): ScreenBuddyPalette {
  return {
    outline: p.outline,
    skin: p.body,
    skinShade: p.bodyShade,
    hair: p.body,
    hairLight: p.bodyLight,
    hairDark: p.bodyShade,
    eye: p.eye,
    eyeGlow: p.eyeGlow,
    outfit: p.belly,
    outfitShade: p.bodyShade,
    accent: p.accent,
    trim: p.earInner,
    shoe: p.outline,
    extra: p.extra ?? p.spot,
  };
}

function makeAnimal(
  id: string,
  name: string,
  species: AnimalSpecies,
  animalCategory: AnimalCategory,
  price: number,
  description: string,
  accentColor: string,
  soundLabel: string,
  palette: PixelAnimalPalette,
  options?: {
    badgeTag?: string;
    hasTufts?: boolean;
    isLoafPro?: boolean;
    isCobra?: boolean;
    isStriped?: boolean;
    isSpotted?: boolean;
  }
): PixelAnimalItem {
  return {
    id,
    name,
    kind: 'animal',
    category: 'Critter Pal',
    animalCategory,
    price,
    description,
    accentColor,
    badgeTag: options?.badgeTag,
    variant: 'neko',
    palette: toDummyBuddyPalette(palette),
    animalMeta: {
      species,
      category: animalCategory,
      soundLabel,
      palette,
      hasTufts: options?.hasTufts,
      isLoafPro: options?.isLoafPro,
      isCobra: options?.isCobra,
      isStriped: options?.isStriped,
      isSpotted: options?.isSpotted,
    },
  };
}

export const ANIMAL_CATEGORIES: AnimalCategory[] = [
  'House Pets',
  'Farm Friends',
  'Wild & Forest',
  'Sky & Mythic',
];

export const PIXEL_ANIMALS: PixelAnimalItem[] = [
  // ─── HOUSE PETS (8) ────────────────────────────────────────────────────────
  makeAnimal(
    'animal_nighty',
    'Nighty 😈',
    'cat',
    'House Pets',
    140,
    'Sleek jet-black loaf cat with bright yellow-green eyes, tufted pointed ears, and tiny pale whiskers. Only speaks pure mischievous meows!',
    '#A3E635',
    'meow~ / mrrp!',
    {
      outline: '#050609',
      body: '#151821',
      bodyShade: '#0C0E14',
      bodyLight: '#282E3F',
      belly: '#1E2230',
      earInner: '#4A3B42',
      nose: '#2C313E',
      eye: '#0B0D12',
      eyeGlow: '#B8DC6F',
      accent: '#A3E635',
      whisker: '#CFD7E6',
      extra: '#6EE7B7',
    },
    { badgeTag: 'Signature', hasTufts: true, isLoafPro: true }
  ),
  makeAnimal(
    'animal_ginger_cat',
    'Marmalade Cat',
    'cat',
    'House Pets',
    110,
    'Warm orange tabby cat with tiny stripes, sunny whiskers, and nonstop purring energy.',
    '#FB923C',
    'purrr~ / nyaa!',
    {
      outline: '#11131C',
      body: '#F97316',
      bodyShade: '#C2410C',
      bodyLight: '#FDBA74',
      belly: '#FFEDD5',
      earInner: '#F9A8D4',
      nose: '#FB7185',
      eye: '#11131C',
      eyeGlow: '#FACC15',
      accent: '#FB923C',
      spot: '#9A3412',
      whisker: '#FFF7ED',
    },
    { isStriped: true, isLoafPro: true }
  ),
  makeAnimal(
    'animal_snow_cat',
    'Cloud Ragdoll',
    'cat',
    'House Pets',
    120,
    'Fluffy cream-white house cat with sky-blue eyes, lilac ear tips, and gentle slow blinks.',
    '#38BDF8',
    'mew~ / prrt!',
    {
      outline: '#1E293B',
      body: '#F8FAFC',
      bodyShade: '#CBD5E1',
      bodyLight: '#FFFFFF',
      belly: '#F1F5F9',
      earInner: '#FBCFE8',
      nose: '#F472B6',
      eye: '#0F172A',
      eyeGlow: '#38BDF8',
      accent: '#7DD3FC',
      spot: '#94A3B8',
      whisker: '#E2E8F0',
    },
    { isLoafPro: true }
  ),
  makeAnimal(
    'animal_shiba',
    'Shiba Inu',
    'dog',
    'House Pets',
    125,
    'Golden-orange Shiba pup with a curly cinnamon tail, cream cheeks, and happy zoomies.',
    '#F59E0B',
    'bork! / woof!',
    {
      outline: '#11131C',
      body: '#F59E0B',
      bodyShade: '#B45309',
      bodyLight: '#FDE68A',
      belly: '#FEF3C7',
      earInner: '#FDE68A',
      nose: '#11131C',
      eye: '#11131C',
      eyeGlow: '#FEF08A',
      accent: '#FBBF24',
      extra: '#EF4444',
    },
    { badgeTag: 'Popular' }
  ),
  makeAnimal(
    'animal_pug',
    'Cocoa Pug',
    'dog',
    'House Pets',
    115,
    'Squishy fawn pug with a dark chocolate muzzle, floppy ears, and nonstop wiggly tail.',
    '#D97706',
    'arf! / snort!',
    {
      outline: '#11131C',
      body: '#D6B48E',
      bodyShade: '#9F7A52',
      bodyLight: '#EAD4B7',
      belly: '#F3E5D0',
      earInner: '#3E2723',
      nose: '#1C1917',
      eye: '#0C0A09',
      eyeGlow: '#FDE68A',
      accent: '#F59E0B',
      spot: '#3B2820',
    }
  ),
  makeAnimal(
    'animal_dalmatian',
    'Dotty Dalmatian',
    'dog',
    'House Pets',
    130,
    'Spotted black-and-white pup with a bright red collar and super bouncy ears.',
    '#EF4444',
    'woof woof!',
    {
      outline: '#11131C',
      body: '#F8FAFC',
      bodyShade: '#CBD5E1',
      bodyLight: '#FFFFFF',
      belly: '#FFFFFF',
      earInner: '#1E293B',
      nose: '#11131C',
      eye: '#11131C',
      eyeGlow: '#93C5FD',
      accent: '#EF4444',
      spot: '#111827',
    },
    { isSpotted: true }
  ),
  makeAnimal(
    'animal_bunny',
    'Mochi Bunny',
    'bunny',
    'House Pets',
    100,
    'Soft floppy-eared bunny that binkies across the workspace and twitches its pink nose.',
    '#F472B6',
    'squeak! / *binky*',
    {
      outline: '#1E1B2E',
      body: '#F8F0F6',
      bodyShade: '#DFC7D9',
      bodyLight: '#FFFFFF',
      belly: '#FFFFFF',
      earInner: '#F9A8D4',
      nose: '#EC4899',
      eye: '#1E1B2E',
      eyeGlow: '#F9A8D4',
      accent: '#F472B6',
    }
  ),
  makeAnimal(
    'animal_hamster',
    'Peanut Hamster',
    'hamster',
    'House Pets',
    90,
    'Round golden hamster with chubby seed-stuffed cheeks and tiny scurrying paws.',
    '#FBBF24',
    'eep! / squeak!',
    {
      outline: '#11131C',
      body: '#EAB308',
      bodyShade: '#A16207',
      bodyLight: '#FDE047',
      belly: '#FEF9C3',
      earInner: '#FBCFE8',
      nose: '#FB7185',
      eye: '#11131C',
      eyeGlow: '#FFFFFF',
      accent: '#FACC15',
      spot: '#FCA5A5',
    }
  ),

  // ─── FARM FRIENDS (7) ──────────────────────────────────────────────────────
  makeAnimal(
    'animal_cow',
    'Meadow Cow',
    'cow',
    'Farm Friends',
    130,
    'Classic spotted Holstein cow with tiny horns, a golden neck bell, and cozy moos.',
    '#48E58B',
    'moo~ / *bell ding*',
    {
      outline: '#11131C',
      body: '#F8FAFC',
      bodyShade: '#CBD5E1',
      bodyLight: '#FFFFFF',
      belly: '#F8FAFC',
      earInner: '#FBCFE8',
      nose: '#F9A8D4',
      eye: '#11131C',
      eyeGlow: '#86EFAC',
      accent: '#FACC15',
      spot: '#1F2937',
      extra: '#EAB308',
    },
    { badgeTag: 'Classic', isSpotted: true }
  ),
  makeAnimal(
    'animal_pink_cow',
    'Strawberry Cow',
    'cow',
    'Farm Friends',
    145,
    'Sweet pastel-pink cow spotted with berry patches and a tiny daisy-bell vibe.',
    '#FB7185',
    'muuu~ ♥',
    {
      outline: '#2D1620',
      body: '#FFE4E8',
      bodyShade: '#F9B4C2',
      bodyLight: '#FFF5F7',
      belly: '#FFF5F7',
      earInner: '#F472B6',
      nose: '#FB7185',
      eye: '#2D1620',
      eyeGlow: '#FDE047',
      accent: '#FB7185',
      spot: '#EC4899',
      extra: '#FDE047',
    },
    { badgeTag: 'Cute', isSpotted: true }
  ),
  makeAnimal(
    'animal_pig',
    'Rosie Pig',
    'pig',
    'Farm Friends',
    105,
    'Cheerful rosy piggy with a bouncy snout, curly tail, and happy mud-hop energy.',
    '#F472B6',
    'oink! / squee!',
    {
      outline: '#2B1622',
      body: '#F9A8D4',
      bodyShade: '#DB2777',
      bodyLight: '#FBCFE8',
      belly: '#FCE7F3',
      earInner: '#EC4899',
      nose: '#F472B6',
      eye: '#1F2937',
      eyeGlow: '#FFFFFF',
      accent: '#F472B6',
    }
  ),
  makeAnimal(
    'animal_sheep',
    'Cloud Sheep',
    'sheep',
    'Farm Friends',
    115,
    'Bouncy wool-puff sheep with dark little hooves, tiny ears, and sleepy bleats.',
    '#94A3B8',
    'baa~ / maa!',
    {
      outline: '#1E293B',
      body: '#F8FAFC',
      bodyShade: '#CBD5E1',
      bodyLight: '#FFFFFF',
      belly: '#E2E8F0',
      earInner: '#475569',
      nose: '#F472B6',
      eye: '#0F172A',
      eyeGlow: '#FDE047',
      accent: '#38BDF8',
      spot: '#334155',
    }
  ),
  makeAnimal(
    'animal_duck',
    'Honey Duck',
    'duck',
    'Farm Friends',
    95,
    'Waddling sunshine duck with bright orange webbed feet and cheeky quacks.',
    '#FACC15',
    'quack! / wak!',
    {
      outline: '#11131C',
      body: '#FDE047',
      bodyShade: '#CA8A04',
      bodyLight: '#FEF08A',
      belly: '#FEF9C3',
      earInner: '#F97316',
      nose: '#F97316',
      eye: '#11131C',
      eyeGlow: '#FFFFFF',
      accent: '#FB923C',
    }
  ),
  makeAnimal(
    'animal_chicken',
    'Cluck Hen',
    'chicken',
    'Farm Friends',
    90,
    'Tiny farm hen with a bouncy crimson comb, sunny beak, and proud little strut.',
    '#EF4444',
    'cluck! / bawk!',
    {
      outline: '#11131C',
      body: '#F8FAFC',
      bodyShade: '#CBD5E1',
      bodyLight: '#FFFFFF',
      belly: '#F1F5F9',
      earInner: '#EF4444',
      nose: '#F59E0B',
      eye: '#11131C',
      eyeGlow: '#FDE047',
      accent: '#EF4444',
    }
  ),
  makeAnimal(
    'animal_goat',
    'Pebble Goat',
    'goat',
    'Farm Friends',
    120,
    'Mischievous mini goat with curved horns, a tiny chin beard, and parkour hops.',
    '#A78BFA',
    'meh! / maa!',
    {
      outline: '#11131C',
      body: '#E2E8F0',
      bodyShade: '#94A3B8',
      bodyLight: '#F8FAFC',
      belly: '#CBD5E1',
      earInner: '#64748B',
      nose: '#F9A8D4',
      eye: '#0F172A',
      eyeGlow: '#FDE047',
      accent: '#94A3B8',
      spot: '#475569',
    }
  ),

  // ─── WILD & FOREST (7) ─────────────────────────────────────────────────────
  makeAnimal(
    'animal_snake_green',
    'Emerald Snake',
    'snake',
    'Wild & Forest',
    130,
    'Sleek green pixel serpent that slithers smoothly in S-curves and flicks its forked red tongue.',
    '#22C55E',
    'sss... / hiss~',
    {
      outline: '#09150E',
      body: '#22C55E',
      bodyShade: '#15803D',
      bodyLight: '#86EFAC',
      belly: '#DCFCE7',
      earInner: '#EF4444',
      nose: '#EF4444',
      eye: '#09150E',
      eyeGlow: '#FDE047',
      accent: '#4ADE80',
      spot: '#166534',
    },
    { badgeTag: 'Animated', isSpotted: true }
  ),
  makeAnimal(
    'animal_cobra',
    'Royal Cobra',
    'snake',
    'Wild & Forest',
    175,
    'Golden hooded cobra with glowing amber eyes, royal hood markings, and dramatic hiss poses.',
    '#F59E0B',
    'HISS! / ssss~',
    {
      outline: '#1A1105',
      body: '#EAB308',
      bodyShade: '#92400E',
      bodyLight: '#FEF08A',
      belly: '#FEF3C7',
      earInner: '#EF4444',
      nose: '#EF4444',
      eye: '#11131C',
      eyeGlow: '#F97316',
      accent: '#F59E0B',
      spot: '#78350F',
    },
    { badgeTag: 'Rare', isCobra: true }
  ),
  makeAnimal(
    'animal_fox',
    'Crimson Fox',
    'fox',
    'Wild & Forest',
    135,
    'Clever woodland fox with a white-tipped fluffy tail, dark paws, and playful yips.',
    '#EA580C',
    'yip! / gekk!',
    {
      outline: '#11131C',
      body: '#EA580C',
      bodyShade: '#9A3412',
      bodyLight: '#FB923C',
      belly: '#FFF7ED',
      earInner: '#1E293B',
      nose: '#11131C',
      eye: '#11131C',
      eyeGlow: '#FDE047',
      accent: '#FB923C',
      extra: '#FFFFFF',
    }
  ),
  makeAnimal(
    'animal_panda',
    'Bamboo Panda',
    'panda',
    'Wild & Forest',
    155,
    'Chubby black-and-white panda that tumbles lazily and snacks nonstop on bamboo.',
    '#10B981',
    'munch~ / squeak!',
    {
      outline: '#11131C',
      body: '#F8FAFC',
      bodyShade: '#CBD5E1',
      bodyLight: '#FFFFFF',
      belly: '#FFFFFF',
      earInner: '#111827',
      nose: '#111827',
      eye: '#111827',
      eyeGlow: '#FFFFFF',
      accent: '#10B981',
      spot: '#111827',
    },
    { badgeTag: 'Popular' }
  ),
  makeAnimal(
    'animal_bear',
    'Cinnamon Bear',
    'bear',
    'Wild & Forest',
    125,
    'Cozy honey-loving brown bear with round ears, warm muzzle, and big sleepy snores.',
    '#B45309',
    'mrrf! / huff!',
    {
      outline: '#140C07',
      body: '#92400E',
      bodyShade: '#5C2406',
      bodyLight: '#C2672A',
      belly: '#D6A87C',
      earInner: '#D6A87C',
      nose: '#1C1917',
      eye: '#11131C',
      eyeGlow: '#FDE68A',
      accent: '#D97706',
    }
  ),
  makeAnimal(
    'animal_frog',
    'Pond Frog',
    'frog',
    'Wild & Forest',
    105,
    'Bouncy emerald frog with big goofy eyes, rosy cheeks, and thunderous boings.',
    '#4ADE80',
    'ribbit! / croak~',
    {
      outline: '#0A1A10',
      body: '#4ADE80',
      bodyShade: '#16A34A',
      bodyLight: '#BBF7D0',
      belly: '#DCFCE7',
      earInner: '#F472B6',
      nose: '#15803D',
      eye: '#0A1A10',
      eyeGlow: '#FFFFFF',
      accent: '#22C55E',
      spot: '#FB7185',
    }
  ),
  makeAnimal(
    'animal_wolf',
    'Shadow Wolf',
    'wolf',
    'Wild & Forest',
    160,
    'Sleek silver-timber wolf with bright ice-blue eyes, sharp ears, and friendly howls.',
    '#60A5FA',
    'awoo~ / woof!',
    {
      outline: '#0B101B',
      body: '#64748B',
      bodyShade: '#334155',
      bodyLight: '#94A3B8',
      belly: '#E2E8F0',
      earInner: '#1E293B',
      nose: '#0F172A',
      eye: '#0F172A',
      eyeGlow: '#60A5FA',
      accent: '#38BDF8',
    }
  ),

  // ─── SKY & MYTHIC (6) ──────────────────────────────────────────────────────
  makeAnimal(
    'animal_dragon',
    'Ember Dragon',
    'dragon',
    'Sky & Mythic',
    210,
    'Tiny fiery pixel dragon with stubby wings, curved horns, and sparkly smoke puffs.',
    '#F43F5E',
    'rawr! / fwoosh~',
    {
      outline: '#1A0810',
      body: '#E11D48',
      bodyShade: '#881337',
      bodyLight: '#FB7185',
      belly: '#FDE68A',
      earInner: '#F59E0B',
      nose: '#FACC15',
      eye: '#11131C',
      eyeGlow: '#FDE047',
      accent: '#F97316',
      extra: '#FACC15',
    },
    { badgeTag: 'Mythic' }
  ),
  makeAnimal(
    'animal_penguin',
    'Tuxedo Penguin',
    'penguin',
    'Sky & Mythic',
    120,
    'Plump waddling penguin with a golden beak and belly-slide speed runs.',
    '#38BDF8',
    'noot noot!',
    {
      outline: '#0B101B',
      body: '#1E293B',
      bodyShade: '#0F172A',
      bodyLight: '#334155',
      belly: '#F8FAFC',
      earInner: '#F59E0B',
      nose: '#F59E0B',
      eye: '#0F172A',
      eyeGlow: '#FFFFFF',
      accent: '#38BDF8',
    }
  ),
  makeAnimal(
    'animal_owl',
    'Barn Owl',
    'owl',
    'Sky & Mythic',
    130,
    'Wide-eyed twilight owl with feathered ear tufts, silent glides, and curious hoots.',
    '#C084FC',
    'hoot! / hoo-hoo~',
    {
      outline: '#14111D',
      body: '#785A46',
      bodyShade: '#4A3629',
      bodyLight: '#A48269',
      belly: '#F5EDE4',
      earInner: '#573F31',
      nose: '#F59E0B',
      eye: '#11131C',
      eyeGlow: '#FDE047',
      accent: '#C084FC',
    }
  ),
  makeAnimal(
    'animal_axolotl',
    'Bubble Axolotl',
    'axolotl',
    'Sky & Mythic',
    165,
    'Smiling pink water buddy with frilly coral gills and gentle floating loops.',
    '#F472B6',
    'bloop~ / glub!',
    {
      outline: '#2D1120',
      body: '#FBCFE8',
      bodyShade: '#F472B6',
      bodyLight: '#FDF2F8',
      belly: '#FFFFFF',
      earInner: '#EC4899',
      nose: '#DB2777',
      eye: '#11131C',
      eyeGlow: '#FFFFFF',
      accent: '#FB7185',
      extra: '#F43F5E',
    },
    { badgeTag: 'Rare' }
  ),
  makeAnimal(
    'animal_turtle',
    'Tide Turtle',
    'turtle',
    'Sky & Mythic',
    115,
    'Chill emerald sea turtle with a patterned shell, slow blinks, and surprisingly fast zooms.',
    '#14B8A6',
    'mlem~ / *plod*',
    {
      outline: '#0A1916',
      body: '#2DD4BF',
      bodyShade: '#0F766E',
      bodyLight: '#99F6E4',
      belly: '#CCFBF1',
      earInner: '#115E59',
      nose: '#0F766E',
      eye: '#0A1916',
      eyeGlow: '#FFFFFF',
      accent: '#14B8A6',
      spot: '#0D9488',
      extra: '#15803D',
    }
  ),
  makeAnimal(
    'animal_bee',
    'Honey Bee',
    'bee',
    'Sky & Mythic',
    100,
    'Fuzzy hovering bumblebee with fluttering pixel wings and nonstop figure-8 zooms.',
    '#FACC15',
    'bzzz~ / buzz!',
    {
      outline: '#11131C',
      body: '#FACC15',
      bodyShade: '#CA8A04',
      bodyLight: '#FEF08A',
      belly: '#FEF9C3',
      earInner: '#E0F2FE',
      nose: '#11131C',
      eye: '#11131C',
      eyeGlow: '#FFFFFF',
      accent: '#FACC15',
      spot: '#1F2937',
    }
  ),
];

export const PIXEL_ANIMAL_MAP = new Map<string, PixelAnimalItem>(
  PIXEL_ANIMALS.map((a) => [a.id, a])
);

export function isPixelAnimalItem(
  item: ScreenBuddyItem | null | undefined
): item is PixelAnimalItem {
  return Boolean(item && item.kind === 'animal' && (item as PixelAnimalItem).animalMeta);
}

export function getPixelAnimalById(
  id: string | null | undefined
): PixelAnimalItem | null {
  if (!id) return null;
  return PIXEL_ANIMAL_MAP.get(id.trim()) ?? null;
}
