import type { ConversationScript, ConversationTone } from './buddyConversationsCatalog';

export type AnimalSpecies =
  | 'cat'
  | 'dog'
  | 'cow'
  | 'snake'
  | 'bunny'
  | 'hamster'
  | 'pig'
  | 'sheep'
  | 'duck'
  | 'chicken'
  | 'goat'
  | 'fox'
  | 'panda'
  | 'bear'
  | 'frog'
  | 'wolf'
  | 'dragon'
  | 'penguin'
  | 'owl'
  | 'axolotl'
  | 'turtle'
  | 'bee';

export interface AnimalVoicePack {
  idle: string[];
  happy: string[];
  hurt: string[];
  dizzy: string[];
  hungry: string[];
  comfort: string[];
  sleep: string[];
  play: string[];
  car: string[];
  lonely: string[];
}

const pick = <T,>(arr: readonly T[]): T =>
  arr[Math.floor(Math.random() * arr.length)];

const NIGHTY_VOICE: AnimalVoicePack = {
  idle: ['meow~', 'mrrp!', 'mew?', 'purrr...', 'mraow~', '*slow blink*', '*tail flick*', '*loaf*', 'prrt?', 'mew mew~', 'mow!'],
  happy: ['purr purr ♥', 'mrrp! ♪', 'nyaa~ ♥', 'mew! ✨', 'prrrt~', '*headbonk*', '*knead knead*', 'meow meow! ♥'],
  hurt: ['MRAOW!!', 'hiss!!', 'mrow...', 'mrr! >_<', 'pffft!'],
  dizzy: ['mrrrow??', 'mew... @_@', '*wobble meow*', 'brrrp??'],
  hungry: ['MEOW!!', 'MEW MEW!!', 'mraow! mraow!', 'prrt! *stare*', 'meow~?'],
  comfort: ['purrrr...', '*nuzzle*', 'mrrp ♥', 'mew~ ♥'],
  sleep: ['purrr... zzz', '*curled loaf* zzz', 'mrr... zzz', 'snrrr... purr...'],
  play: ['ek ek ek!', 'mrrp!!', '*pounce*', 'nyaa!!', 'hiss! *bap bap*', 'mraow!'],
  car: ['mraow! vroom!', 'MEOW!!', 'purrr~ *zoom*', 'mrrp!'],
  lonely: ['meow...?', 'mrrp...?', 'mew~?', 'mraow...?'],
};

const SPECIES_VOICES: Record<AnimalSpecies, AnimalVoicePack> = {
  cat: {
    idle: ['meow~', 'mrrp!', 'purrr...', 'mew?', 'nyaa~', 'prrt!', '*loaf*', '*tail swish*', 'mew mew~'],
    happy: ['purr purr ♥', 'nyaa~ ♥', 'mrrp! ♪', '*knead knead*', '*headbonk*'],
    hurt: ['MRAOW!!', 'hiss!', 'mew... >_<', 'mrow!'],
    dizzy: ['mrrrow??', 'mew @_@', 'brrrp...'],
    hungry: ['MEOW!', 'mew mew!!', 'mraow~!', 'prrt!'],
    comfort: ['purrr... ♥', 'mrrp~', '*nuzzle*'],
    sleep: ['purrr... zzz', '*loaf* zzz', 'mew... zzz'],
    play: ['ek ek ek!', 'mrrp!', '*pounce*', 'nyaa!'],
    car: ['meow! meow!', 'mrrp! *zoom*', 'MRAOW!'],
    lonely: ['meow...?', 'mew...?', 'mrrp?'],
  },
  dog: {
    idle: ['woof!', 'bork!', 'arf~', '*wag wag*', 'boof?', '*pant pant*', 'yip!'],
    happy: ['woof woof! ♥', 'arf arf! ♪', 'bork! ✨', '*zoomies*', '*tail helicopter*'],
    hurt: ['yelp!', 'whine...', 'arf! >_<', 'owoo...'],
    dizzy: ['bork?? @_@', 'woof...?', '*head tilt*'],
    hungry: ['ARF ARF!', 'woof! woof!', '*puppy eyes*', 'bork!'],
    comfort: ['awoo~ ♥', '*lick*', 'woof~ ♥'],
    sleep: ['snort... zzz', 'boof... zzz', '*twitchy paw* zzz'],
    play: ['BORK BORK!', 'yip yip!', '*play bow*', 'grrr~ *play*'],
    car: ['WOOF! *ears flap*', 'arf arf!', 'awoo!'],
    lonely: ['awoo...?', 'whine...?', 'woof...?'],
  },
  cow: {
    idle: ['moo~', 'muuu!', 'mroo?', '*chew chew*', '*bell ding*', 'moo...'],
    happy: ['MOOO~ ♥', 'muuu! ♪', '*happy stomp*', '*ear wiggle*'],
    hurt: ['MROOO!', 'moo! >_<', 'huff...'],
    dizzy: ['moo?? @_@', 'mruuu...'],
    hungry: ['MOOO!!', 'muuu~!', '*crunch crunch*', 'moo?'],
    comfort: ['moo~ ♥', '*gentle nudge*', 'muuu...'],
    sleep: ['moo... zzz', '*chew*... zzz', 'snore... zzz'],
    play: ['MOO! *hop*', 'mroo!', '*bell jingle*'],
    car: ['MOOO! beep!', 'muuu! *zoom*'],
    lonely: ['mooo...?', 'mroo...?'],
  },
  snake: {
    idle: ['sss...', 'hiss~', 'ssss!', '*flick flick*', 'ss-sss?', '*slither*'],
    happy: ['sss~ ♥', 'hiss hiss ♪', '*happy coil*', '*blep*'],
    hurt: ['HISS!!', 'SSS!!', '*curls tight*'],
    dizzy: ['sss...?? @_@', '*dizzy coil*'],
    hungry: ['SSSS!', 'hiss~?', '*tongue flick*'],
    comfort: ['sss... ♥', '*warm coil*'],
    sleep: ['sss... zzz', '*coiled nap* zzz'],
    play: ['HISS! *boop*', 'ss-ss-sss!', '*zigzag*'],
    car: ['SSSS! *zoom*', 'hiss!'],
    lonely: ['sss...?', 'hiss...?'],
  },
  bunny: {
    idle: ['*nose twitch*', 'squeak~', 'thump!', '*flop*', 'meep?', '*hop*'],
    happy: ['*binky!* ♥', 'squeak squeak!', '*ear flop* ♪'],
    hurt: ['thump!!', 'squeak! >_<', 'eep!'],
    dizzy: ['meep?? @_@', '*ear spin*'],
    hungry: ['*crunch*', 'squeak!', 'thump thump!'],
    comfort: ['*purr click*', '*nose boop* ♥'],
    sleep: ['*loaf* zzz', '*twitch nose* zzz'],
    play: ['*binky!*', 'boing! boing!', 'thump!'],
    car: ['squeak! *zoom*', '*ears flat*'],
    lonely: ['squeak...?', '*sad flop*'],
  },
  hamster: {
    idle: ['squeak!', 'eep~', '*cheek puff*', '*nibble*', 'peep!'],
    happy: ['squeak! ♥', 'eep eep! ♪', '*tiny spin*'],
    hurt: ['EEP!!', 'squeak! >_<'],
    dizzy: ['peep?? @_@', '*round roll*'],
    hungry: ['*stuff cheeks*', 'squeak!!', 'nibble nibble!'],
    comfort: ['*tiny groom*', 'eep~ ♥'],
    sleep: ['*ball* zzz', 'peep... zzz'],
    play: ['*wheel zoom*', 'squeak squeak!', 'eep!'],
    car: ['EEP! *zoom*', '*cheeks bounce*'],
    lonely: ['peep...?', 'squeak...?'],
  },
  pig: {
    idle: ['oink!', 'snort~', 'oink oink?', '*wiggly snout*', 'gronk~'],
    happy: ['OINK! ♥', 'squee!! ♪', '*tail curl*'],
    hurt: ['SQUEE!!', 'oink! >_<'],
    dizzy: ['snort?? @_@', 'oink...?'],
    hungry: ['OINK OINK!', 'snort! *chomp*'],
    comfort: ['oink~ ♥', '*snout boop*'],
    sleep: ['snort... zzz', 'oink... zzz'],
    play: ['OINK! *mud hop*', 'squee!', '*zoom*'],
    car: ['OINK! *zoom*', 'squee!!'],
    lonely: ['oink...?', 'snort...?'],
  },
  sheep: {
    idle: ['baa~', 'bleat!', 'maa~?', '*fluff puff*', '*munch*'],
    happy: ['baa baa! ♥', 'maa! ♪', '*fluffy bounce*'],
    hurt: ['BAA!!', 'bleat! >_<'],
    dizzy: ['baa?? @_@', '*fluff tumble*'],
    hungry: ['BAA!!', 'maa~!', '*crunch*'],
    comfort: ['baa~ ♥', '*cloud hug*'],
    sleep: ['baa... zzz', '*wool nap* zzz'],
    play: ['BAA! *pronk*', '*boing*', 'maa!'],
    car: ['BAA! *wind fluff*', 'bleat!'],
    lonely: ['baaa...?', 'maa...?'],
  },
  duck: {
    idle: ['quack!', 'quack quack~', '*waddle*', 'wak!', '*tail wiggle*'],
    happy: ['QUACK! ♥', 'wak wak! ♪', '*flap flap*'],
    hurt: ['QUACK!!', 'wak! >_<'],
    dizzy: ['quack?? @_@', '*wobble waddle*'],
    hungry: ['QUACK QUACK!', 'wak!!', '*peck peck*'],
    comfort: ['quack~ ♥', '*soft chirp*'],
    sleep: ['quack... zzz', '*tuck beak* zzz'],
    play: ['*splash!*', 'QUACK!', 'wak wak!'],
    car: ['QUACK! *honk*', '*zoom waddle*'],
    lonely: ['quack...?', 'wak...?'],
  },
  chicken: {
    idle: ['cluck!', 'bawk bawk~', '*peck*', 'buk!', '*head bob*'],
    happy: ['BAWK! ♥', 'cluck cluck! ♪', '*wing flap*'],
    hurt: ['BAWK!!', 'cluck! >_<'],
    dizzy: ['bawk?? @_@', '*feather poof*'],
    hungry: ['*peck peck*', 'CLUCK!!', 'buk buk!'],
    comfort: ['*soft coo*', 'cluck~ ♥'],
    sleep: ['cluck... zzz', '*puff* zzz'],
    play: ['BAWK! *flutter*', 'cluck!', '*zoom*'],
    car: ['BAWK!!', 'cluck! *zoom*'],
    lonely: ['cluck...?', 'buk...?'],
  },
  goat: {
    idle: ['meh!', 'maa~', 'bleat!', '*head tilt*', '*chew*'],
    happy: ['MEH! ♥', 'maa! ♪', '*hop kick*'],
    hurt: ['MEH!!', 'bleat! >_<'],
    dizzy: ['maa?? @_@', '*spin*'],
    hungry: ['MEH MEH!', '*munch everything*'],
    comfort: ['meh~ ♥', '*gentle bonk*'],
    sleep: ['meh... zzz', 'maa... zzz'],
    play: ['*parkour hop*', 'MEH!', 'maa!'],
    car: ['MEH! *zoom*', 'bleat!'],
    lonely: ['meeeh...?', 'maa...?'],
  },
  fox: {
    idle: ['yip!', 'gekk!', 'ring-ding~', '*tail swoosh*', 'fwoof?'],
    happy: ['yip yip! ♥', 'he-he-he! ♪', '*pounce bounce*'],
    hurt: ['YIP!!', 'gekk! >_<'],
    dizzy: ['yip?? @_@', '*tail tangle*'],
    hungry: ['yip! yip!', 'gekk~!', '*sniff sniff*'],
    comfort: ['*fluff curl*', 'yip~ ♥'],
    sleep: ['*tail blanket* zzz', 'yip... zzz'],
    play: ['*dive pounce*', 'gekk gekk!', 'yip!'],
    car: ['YIP! *zoom*', 'ring-ding!'],
    lonely: ['awoo...?', 'yip...?'],
  },
  panda: {
    idle: ['munch~', 'squeak!', 'huff~', '*tumble*', '*chonk*'],
    happy: ['squeak! ♥', '*happy roll* ♪', 'munch munch!'],
    hurt: ['BLEAT!!', 'oof... >_<'],
    dizzy: ['*somersault* @_@', 'huff??'],
    hungry: ['*CRUNCH bamboo*', 'squeak!!', 'munch!!'],
    comfort: ['huff~ ♥', '*round hug*'],
    sleep: ['*sploot* zzz', 'snore... zzz'],
    play: ['*tumble roll*', 'squeak!', '*bonk*'],
    car: ['*roll zoom*', 'squeak!'],
    lonely: ['squeak...?', 'huff...?'],
  },
  bear: {
    idle: ['grr~', 'huff!', 'woof-grr?', '*sniff*', 'mrrf~'],
    happy: ['mrrf! ♥', 'huff huff! ♪', '*big stomp*'],
    hurt: ['ROAR!', 'grr... >_<'],
    dizzy: ['mrrf?? @_@', '*wobble*'],
    hungry: ['GRRR~', '*sniff honey*', 'huff!'],
    comfort: ['*warm hug*', 'mrrf~ ♥'],
    sleep: ['snore... zzz', 'grr... zzz'],
    play: ['*paw swipe*', 'huff!', 'grr~'],
    car: ['MRRF! *zoom*', 'huff!'],
    lonely: ['mrrf...?', 'huff...?'],
  },
  frog: {
    idle: ['ribbit!', 'croak~', 'bloop!', '*puff throat*', 'reb!'],
    happy: ['RIBBIT! ♥', 'croak ♪', '*boing boing*'],
    hurt: ['REEE!!', 'bloop! >_<'],
    dizzy: ['ribbit?? @_@', '*wide blink*'],
    hungry: ['*zorp!*', 'ribbit!!', 'croak!'],
    comfort: ['ribbit~ ♥', '*tiny sit*'],
    sleep: ['croak... zzz', '*loaf frog* zzz'],
    play: ['*BOING!*', 'ribbit!', 'reb reb!'],
    car: ['RIBBIT! *zoom*', 'croak!'],
    lonely: ['ribbit...?', 'croak...?'],
  },
  wolf: {
    idle: ['awoo~', 'woof!', 'huff~', '*ear perk*', 'grrr?'],
    happy: ['awoo! ♥', '*tail wag* ♪', 'woof!'],
    hurt: ['yip!', 'grr... >_<'],
    dizzy: ['awoo?? @_@', '*shake*'],
    hungry: ['AWOO!', 'grrr~', '*sniff*'],
    comfort: ['*gentle howl*', 'huff~ ♥'],
    sleep: ['awoo... zzz', '*curl* zzz'],
    play: ['AWOO!', '*pounce*', 'woof!'],
    car: ['AWOO!! *wind*', 'woof!'],
    lonely: ['awoooo...?', 'whine...?'],
  },
  dragon: {
    idle: ['rawr!', 'fwoosh~', '*smoke puff*', 'chirp!', 'grr~'],
    happy: ['RAWR! ♥', '*sparkle puff* ♪', 'chirp chirp!'],
    hurt: ['SCRAW!', '*puff* >_<'],
    dizzy: ['rawr?? @_@', '*smoke ring*'],
    hungry: ['*crunch!*', 'RAWR!', 'fwoosh!'],
    comfort: ['*warm glow*', 'chirp~ ♥'],
    sleep: ['*tiny puff* zzz', 'snore... zzz'],
    play: ['FWOOSH!', 'rawr!', '*wing hop*'],
    car: ['RAWR! *zoom*', '*turbo puff*'],
    lonely: ['chirp...?', 'rawr...?'],
  },
  penguin: {
    idle: ['noot noot!', 'squawk!', '*waddle*', 'peep!', '*flap*'],
    happy: ['NOOT NOOT! ♥', '*happy slide* ♪', 'peep!'],
    hurt: ['SQUAWK!!', 'noot! >_<'],
    dizzy: ['noot?? @_@', '*slide spin*'],
    hungry: ['NOOT!!', 'squawk!', '*flap flap*'],
    comfort: ['*huddle*', 'noot~ ♥'],
    sleep: ['noot... zzz', '*tuck* zzz'],
    play: ['*belly slide*', 'NOOT NOOT!', 'squawk!'],
    car: ['*turbo slide*', 'NOOT!'],
    lonely: ['noot...?', 'peep...?'],
  },
  owl: {
    idle: ['hoot!', 'hoo-hoo~', '*head tilt*', '*blink*', 'twit!'],
    happy: ['hoo-hoo! ♥', '*puff fluff* ♪', 'hoot!'],
    hurt: ['SCREE!', 'hoot! >_<'],
    dizzy: ['hoot?? @_@', '*180 head*'],
    hungry: ['HOOT!', '*click beak*'],
    comfort: ['*soft hoot*', 'hoo~ ♥'],
    sleep: ['hoo... zzz', '*fluff ball* zzz'],
    play: ['*hop flap*', 'hoot hoot!', 'twit!'],
    car: ['HOOT! *glide*', 'hoo-hoo!'],
    lonely: ['hoo...?', 'hoot...?'],
  },
  axolotl: {
    idle: ['bloop~', 'boop!', '*gill wiggle*', 'mlp!', 'glub~'],
    happy: ['bloop! ♥', '*tiny smile* ♪', 'glub glub!'],
    hurt: ['bloop! >_<', 'glub...'],
    dizzy: ['glub?? @_@', '*float spin*'],
    hungry: ['bloop!!', '*gulp!*', 'mlp?'],
    comfort: ['*gill puff*', 'bloop~ ♥'],
    sleep: ['bloop... zzz', '*float* zzz'],
    play: ['*swim loop*', 'glub!', 'bloop!'],
    car: ['BLOOP! *zoom*', 'glub!'],
    lonely: ['bloop...?', 'glub...?'],
  },
  turtle: {
    idle: ['*plod*', 'mlem~', '*blink*', '*shell bob*', 'huff~'],
    happy: ['mlem! ♥', '*happy plod* ♪', '*tiny wiggle*'],
    hurt: ['*tuck!*', 'huff >_<'],
    dizzy: ['*shell spin* @_@', 'mlem??'],
    hungry: ['*munch leaf*', 'mlem!', '*stretch*'],
    comfort: ['*slow blink*', 'mlem~ ♥'],
    sleep: ['*in shell* zzz', 'huff... zzz'],
    play: ['*turbo plod*', 'mlem!', '*hop?*'],
    car: ['*FAST SHELL!*', 'mlem!!'],
    lonely: ['*slow blink*?', 'mlem...?'],
  },
  bee: {
    idle: ['bzzz~', 'buzz!', '*wiggle*', 'bzz-bzz?', '*hover*'],
    happy: ['BZZZ! ♥', '*waggle dance* ♪', 'buzz!'],
    hurt: ['BZZ!!', 'bzz... >_<'],
    dizzy: ['bzzz?? @_@', '*loop-de-loop*'],
    hungry: ['*sip nectar*', 'bzzz!'],
    comfort: ['bzz~ ♥', '*soft hum*'],
    sleep: ['bzz... zzz', '*flower nap* zzz'],
    play: ['*figure 8!*', 'bzzz bzzz!', 'buzz!'],
    car: ['BZZZZ! *turbo*', '*zoom*'],
    lonely: ['bzzz...?', 'buzz...?'],
  },
};

export function getAnimalVoicePack(id: string, species: AnimalSpecies): AnimalVoicePack {
  if (id === 'animal_nighty') return NIGHTY_VOICE;
  return SPECIES_VOICES[species] ?? SPECIES_VOICES.cat;
}

export function getAnimalSound(
  id: string,
  species: AnimalSpecies,
  mood: keyof AnimalVoicePack = 'idle'
): string {
  const pack = getAnimalVoicePack(id, species);
  return pick(pack[mood] ?? pack.idle);
}

/**
 * Generates authentic multi-turn conversations when a HUMAN Screen Buddy meets a PIXEL ANIMAL!
 * The human speaks affectionate/funny lines; the animal ONLY replies in its real animal sounds.
 */
export function buildHumanAnimalConversation(
  humanName: string,
  animalId: string,
  animalName: string,
  species: AnimalSpecies,
  humanIsA: boolean
): ConversationScript {
  const h: 'a' | 'b' = humanIsA ? 'a' : 'b';
  const a: 'a' | 'b' = humanIsA ? 'b' : 'a';
  const pack = getAnimalVoicePack(animalId, species);
  const s1 = pick(pack.idle);
  const s2 = pick(pack.happy);
  const s3 = pick(pack.play);

  const isNighty = animalId === 'animal_nighty';
  const scripts: ConversationScript[] = isNighty
    ? [
        [
          { who: h, text: `Pspsps! Hey ${animalName}, come here~` },
          { who: a, text: pick(['mrrp!', 'meow~', 'mew?']), tone: 'normal' },
          { who: h, text: 'WAIT don’t knock the cursor off the desk!!' },
          { who: a, text: pick(['mraow! *bap*', 'hiss! *bap bap*', 'nyaa~']), tone: 'happy' },
        ],
        [
          { who: h, text: `${animalName} why are u loafing right there?` },
          { who: a, text: '*loaf*', tone: 'sleep' },
          { who: h, text: '10/10 burnt toast loaf tbh ♥', tone: 'happy' },
          { who: a, text: 'purr purr ♥', tone: 'happy' },
        ],
        [
          { who: h, text: `Look at those glowing green eyes ${animalName}!` },
          { who: a, text: '*slow blink*', tone: 'happy' },
          { who: h, text: 'OMG you love me!!', tone: 'happy' },
          { who: a, text: pick(['mrrp! ♥', 'meow meow! ♥']), tone: 'happy' },
        ],
        [
          { who: h, text: `Are you planning world domination, ${animalName}?` },
          { who: a, text: 'ek ek ek!', tone: 'car' },
          { who: h, text: 'Haha okay little void gremlin~' },
          { who: a, text: 'purrr...', tone: 'happy' },
        ],
      ]
    : [
        [
          { who: h, text: `Aww hey ${animalName}!! Want a snack?` },
          { who: a, text: pick(pack.hungry), tone: 'hungry' },
          { who: h, text: 'Here u go, cutie!! ♥', tone: 'happy' },
          { who: a, text: s2, tone: 'happy' },
        ],
        [
          { who: h, text: `Who's the cutest pixel critter on screen?` },
          { who: a, text: s1, tone: 'normal' },
          { who: h, text: `YES YOU ARE ${animalName}!!`, tone: 'happy' },
          { who: a, text: s3, tone: 'happy' },
        ],
        [
          { who: h, text: `Wanna go on a screen adventure with ${humanName}?` },
          { who: a, text: s3, tone: 'happy' },
          { who: h, text: 'I’ll take that as a YES!! ♪', tone: 'happy' },
          { who: a, text: s2, tone: 'happy' },
        ],
        [
          { who: h, text: `Boop! Got your nose, ${animalName}!` },
          { who: a, text: pick(pack.play), tone: 'normal' },
          { who: h, text: 'Haha okay truce, truce! ♥', tone: 'happy' },
          { who: a, text: pick(pack.comfort), tone: 'happy' },
        ],
      ];

  if (species === 'cat' && !isNighty) {
    scripts.push([
      { who: h, text: `Pspspsps ${animalName}~!` },
      { who: a, text: pick(['mrrp!', 'meow~', 'nyaa~']) },
      { who: h, text: 'Good kitty! *gentle pets*', tone: 'happy' },
      { who: a, text: 'purr purr ♥', tone: 'happy' },
    ]);
  } else if (species === 'dog') {
    scripts.push([
      { who: h, text: `Sit, ${animalName}! Good pup!!` },
      { who: a, text: 'woof!', tone: 'happy' },
      { who: h, text: 'BEST DOGGO EVER!! ♥', tone: 'happy' },
      { who: a, text: 'arf arf! *wag wag*', tone: 'happy' },
    ]);
  } else if (species === 'cow') {
    scripts.push([
      { who: h, text: `Moo back at u, ${animalName}!` },
      { who: a, text: 'MOOO~ ♥', tone: 'happy' },
      { who: h, text: 'Haha polite little cow~' },
      { who: a, text: '*bell ding*', tone: 'normal' },
    ]);
  } else if (species === 'snake') {
    scripts.push([
      { who: h, text: `Whoa ${animalName}, cool scales!` },
      { who: a, text: 'sss~ *flick flick*', tone: 'normal' },
      { who: h, text: 'No biting pls, only vibes!' },
      { who: a, text: '*happy coil* sss~', tone: 'happy' },
    ]);
  }

  const chosen = pick(scripts);
  const t: ConversationTone = 'normal';
  return chosen.map((line) => ({ ...line, tone: line.tone ?? t }));
}

/**
 * Generates hilarious sound-only exchanges when two PIXEL ANIMALS meet!
 */
export function buildAnimalAnimalConversation(
  aId: string,
  aSpecies: AnimalSpecies,
  bId: string,
  bSpecies: AnimalSpecies
): ConversationScript {
  const packA = getAnimalVoicePack(aId, aSpecies);
  const packB = getAnimalVoicePack(bId, bSpecies);
  return [
    { who: 'a', text: pick(packA.idle), tone: 'normal' },
    { who: 'b', text: pick(packB.idle), tone: 'normal' },
    { who: 'a', text: pick(packA.play), tone: 'happy' },
    { who: 'b', text: pick(packB.happy), tone: 'happy' },
  ];
}
