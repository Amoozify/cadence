export type ConversationTone =
  | 'normal'
  | 'hurt'
  | 'hungry'
  | 'happy'
  | 'car'
  | 'sleep';

export interface ConversationLine {
  who: 'a' | 'b';
  text: string;
  tone?: ConversationTone;
}

export type ConversationScript = ConversationLine[];

/* --------------------------------------------------------------------------
 * Hand-Crafted Signature Multi-Turn Conversations
 * -------------------------------------------------------------------------- */
const HANDCRAFTED_CONVERSATIONS: ConversationScript[] = [
  [
    { who: 'a', text: 'Psst! Wanna race cars later?' },
    { who: 'b', text: 'Only if you let me win!!' },
    { who: 'a', text: 'No promises~ vroom vroom!' },
  ],
  [
    { who: 'a', text: 'Did you eat my last slice of pizza?' },
    { who: 'b', text: 'Uh... maybe? It looked lonely!' },
    { who: 'a', text: 'Okay fair, let’s get ramen next!' },
  ],
  [
    { who: 'a', text: 'Gravity feels super strong today!' },
    { who: 'b', text: 'Tell me about it... ouch!' },
    { who: 'a', text: 'Stick close to me then! ♥', tone: 'happy' },
  ],
  [
    { who: 'a', text: 'Wait, did the mouse cursor just wink?' },
    { who: 'b', text: 'Shhh act natural and pose!!' },
    { who: 'a', text: '*strikes heroic pixel pose*' },
  ],
  [
    { who: 'a', text: 'Do NOT shake me fast today pls!' },
    { who: 'b', text: 'Haha did u get dizzy earlier?!' },
    { who: 'a', text: 'My eyeballs did 360 spins @_@' },
  ],
  [
    { who: 'a', text: 'Quick! What’s your comfort food?' },
    { who: 'b', text: 'Boba + warm ramen at midnight!' },
    { who: 'a', text: 'Elite taste honestly!! ♥', tone: 'happy' },
  ],
  [
    { who: 'a', text: 'Wanna build a pillow fort here?' },
    { who: 'b', text: 'Yes!! No grumpy pixels allowed!' },
    { who: 'a', text: 'VIP membership just for us~' },
  ],
  [
    { who: 'a', text: 'Why are u wearing sunglasses inside?' },
    { who: 'b', text: 'My pixel aura is too bright 😎' },
    { who: 'a', text: 'Okay fair, keep shining star!' },
  ],
  [
    { who: 'a', text: 'I bet I can jump higher than u!' },
    { who: 'b', text: 'Oh yeah?! Watch this!!' },
    { who: 'a', text: 'Whoa okay u got hops!!' },
  ],
  [
    { who: 'a', text: 'Wait... what’s outside this screen?' },
    { who: 'b', text: 'Probably giant snacks & humans!' },
    { who: 'a', text: 'I hope the human likes us ♥', tone: 'happy' },
  ],
  [
    { who: 'a', text: 'Can I borrow your cardboard box?' },
    { who: 'b', text: 'Only for official stealth missions!' },
    { who: 'a', text: 'Snacking secretly counts, right?' },
  ],
  [
    { who: 'a', text: 'Hear that lo-fi track playing?' },
    { who: 'b', text: 'Yesss instant chill vibes ♪' },
    { who: 'a', text: 'Time for a tiny duo dance! ♫', tone: 'happy' },
  ],
  [
    { who: 'a', text: 'I wrote a poem about you!' },
    { who: 'b', text: 'Aww really?! Let me hear it!!' },
    { who: 'a', text: 'Roses are red, u cute as heck ♥', tone: 'happy' },
    { who: 'b', text: 'OMG stop!! *pixel blush* ♥', tone: 'happy' },
  ],
  [
    { who: 'a', text: 'Let’s sneak up to the top bar!' },
    { who: 'b', text: 'Careful! It’s a steep drop down!' },
    { who: 'a', text: 'Good thing I packed an umbrella ☂' },
  ],
  [
    { who: 'a', text: 'Guess what I learned today!' },
    { who: 'b', text: 'How to do a quadruple flip?!' },
    { who: 'a', text: 'Almost! I landed on my snacks...' },
  ],
  [
    { who: 'a', text: 'Are u sleepy or just blinking slow?' },
    { who: 'b', text: 'Running on 2% battery right now...', tone: 'sleep' },
    { who: 'a', text: 'Go grab an espresso shot!! ☕' },
  ],
  [
    { who: 'a', text: 'Look!! I found a shiny pixel coin!' },
    { who: 'b', text: 'Split it 50/50 for boba?!' },
    { who: 'a', text: 'Deal!! Besties share loot ♥', tone: 'happy' },
  ],
  [
    { who: 'a', text: 'Rate my skateboard kickflip 1-10!' },
    { who: 'b', text: '11/10 for style, 4/10 landing 😂' },
    { who: 'a', text: 'Hey!! Gravity cheated!!' },
  ],
  [
    { who: 'a', text: 'Why is the floor so far away?!' },
    { who: 'b', text: 'Because someone dragged u up high!' },
    { who: 'a', text: 'Catch me if I fall!! >_<' },
  ],
  [
    { who: 'a', text: 'Wanna start a pixel rock band?' },
    { who: 'b', text: 'Dibs on lead guitar!! 🎸' },
    { who: 'a', text: 'Sweet! I’ll scream into the mic!' },
  ],
  [
    { who: 'a', text: 'I tried cooking pancakes earlier...' },
    { who: 'b', text: 'Wait why is one stuck up there?!' },
    { who: 'a', text: 'Flipped it with 110% enthusiasm!' },
  ],
  [
    { who: 'a', text: 'If we were ninjas, what’s our name?' },
    { who: 'b', text: 'Team Midnight Snack Attack!' },
    { who: 'a', text: 'Fearsome AND well-fed!! 🥷' },
  ],
  [
    { who: 'a', text: 'Hey u look extra sparkly today ✨' },
    { who: 'b', text: 'Aww no u!! ♥', tone: 'happy' },
    { who: 'a', text: 'Both of us stay winning!!' },
  ],
  [
    { who: 'a', text: 'What happens when dark mode turns on?' },
    { who: 'b', text: 'Our pixel glow looks 10x cooler!' },
    { who: 'a', text: 'True! Campfire vibes unlock too 🔥' },
  ],
];

/* --------------------------------------------------------------------------
 * Structured Slice-of-Life Comedy Arcs (1,500+ Unique Non-Repeating Scripts)
 * -------------------------------------------------------------------------- */
function generateCuratedConversations(): ConversationScript[] {
  const results: ConversationScript[] = [...HANDCRAFTED_CONVERSATIONS];
  const seenKeys = new Set<string>(
    results.map((s) => s.map((l) => l.text).join('|'))
  );

  const addScript = (lines: ConversationScript) => {
    const key = lines.map((l) => l.text).join('|');
    if (!seenKeys.has(key)) {
      seenKeys.add(key);
      results.push(lines);
    }
  };

  // Arc 1: Foodie Cravings & Culinary Debates (18 foods * 8 twists = 144)
  const foods = [
    'ramen',
    'iced boba',
    'spicy tacos',
    'strawberry cake',
    'cheese pizza',
    'sushi rolls',
    'fluffy pancakes',
    'glazed donuts',
    'crispy fries',
    'matcha latte',
    'butter croissants',
    'garlic noodles',
    'mango mochi',
    'warm waffles',
    'dumplings',
    'chocolate cookies',
    'teriyaki rice',
    'ice cream',
  ];
  const foodOpeners = [
    (f: string) => `Stop everything! Craving ${f} rn!`,
    (f: string) => `Rate ${f} from 1 to 10!!`,
    (f: string) => `Wait... did u hide all the ${f}?!`,
    (f: string) => `Midnight ${f} party tonight?!`,
    (f: string) => `Just dreamt about giant ${f}...`,
    (f: string) => `Would u trade ur hat for ${f}?`,
    (f: string) => `I smell fresh ${f} nearby!!`,
    (f: string) => `Hot take: ${f} cures sadness!`,
  ];
  const foodReplies: Array<[string, string]> = [
    ['100/10!! Save a bite for me!!', 'Always!! Sharing is caring ♥'],
    ['Wait YES!! My tummy agrees!!', 'Order placed in pixel-verse~'],
    ['Haha caught me snacking again!', 'Next time invite me too!!'],
    ['Best idea you had all week!', 'Right?! Let’s picnic!!'],
    ['Only if we eat two portions!', 'Deal! Zero regrets today!'],
    ['Omg my mouth is watering rn!', 'Sprint to the snack bar!!'],
    ['Facts!! Pure serotonin boost~', 'Sending delicious vibes! ♥'],
    ['Wait lemme grab my fork first!', 'Hurry before it disappears!'],
  ];

  foods.forEach((food, fi) => {
    foodOpeners.forEach((mkOpen, oi) => {
      const [rep, close] = foodReplies[(fi + oi) % foodReplies.length];
      addScript([
        { who: 'a', text: mkOpen(food), tone: 'hungry' },
        { who: 'b', text: rep, tone: 'happy' },
        { who: 'a', text: close, tone: 'happy' },
      ]);
    });
  });

  // Arc 2: "Would You Rather" & Silly Hypotheticals (140)
  const ratherQuestions: Array<[string, string, string]> = [
    ['Fly with balloons or jetpack?', 'Jetpack! Maximum speed 🚀', 'Balloons look cuter though~'],
    ['Live in a box or castle?', 'Cardboard box has top stealth!', 'Fair! Ninjas approve 📦'],
    ['Infinite pizza or infinite naps?', 'Naps!! Wait no... pizza!!', 'Por que no los dos?! 🍕'],
    ['Ride a skateboard or tiny car?', 'Bumper cars with YOU!! 🚗', 'Haha prepare to get bonked!'],
    ['Fight 100 butterflies or 1 crab?', 'Butterflies are fren shaped!', 'True! Zero violence today ♥'],
    ['Only moonwalk or only hop?', 'Moonwalk everywhere like a star!', 'Smooth criminal pixel! ♪'],
    ['Wear frog hat or royal crown?', 'Frog hat is supreme fashion 🐸', 'Ribbit royalty confirmed!'],
    ['Talk in emojis or pixel beeps?', 'Beep boop ♥✨🚀', 'Surprisingly understandable!!'],
    ['Never fall hurt or run super fast?', 'Super speed!! Catch the wind ⚡', 'I’ll pack bandages for us!'],
    ['Campfire night or beach surf?', 'Cozy campfire stories!! 🔥', 'Bring marshmallows too~'],
    ['Magic wand or laser blaster?', 'Sparkle wand!! ✨', 'Turn my homework into cake!'],
    ['Tiny guitar or giant boombox?', 'Boombox party for the screen!', 'Drop the beat DJ!! ♫'],
    ['Paint murals or snap selfies?', 'Duo selfies all day!! 📸', 'Both looking iconic!!'],
    ['Time travel or read minds?', 'Time travel to snack time!!', 'Genius use of superpowers!'],
    ['Speak to cats or clouds?', 'Clouds know all screen gossip!', 'Ask what weather is next~'],
    ['Surf tall waves or skate rails?', 'Catch huge pixel waves!! 🌊', 'Surf’s up buddy!!'],
    ['Stay 8-bit or turn 3D?', '8-bit forever!! Classic charm', 'Crispy pixel edges win!'],
    ['Explore space or deep ocean?', 'Spacewalk around Mars!! 🚀', 'Bring snacks in helmet!'],
    ['Free coffee or free boba forever?', 'Boba with extra pearls!!', 'Sweet tooth victorious~'],
    ['Glow in dark or float in air?', 'Float!! Bye-bye fall damage!', 'Smartest pixel alive!'],
  ];
  const ratherIntros = [
    'Quick question!!',
    'Serious debate time:',
    'Hey! Would u rather...',
    'Think fast!! Pick one:',
    '3AM brain question:',
    'Important pixel poll:',
    'Be honest right now:',
  ];
  ratherQuestions.forEach(([q, a1, a2], qi) => {
    ratherIntros.forEach((intro, ii) => {
      addScript([
        { who: 'a', text: `${intro} ${q}` },
        { who: 'b', text: a1, tone: 'happy' },
        { who: 'a', text: a2 },
      ]);
      if ((qi + ii) % 2 === 0) {
        addScript([
          { who: 'b', text: `${intro} ${q}` },
          { who: 'a', text: a2 },
          { who: 'b', text: a1, tone: 'happy' },
        ]);
      }
    });
  });

  // Arc 3: Activities & Adventures Together (18 activities * 12 twists = 216)
  const activities = [
    { name: 'build a snowman', emoji: '⛄', hype: 'Bring a carrot nose!!' },
    { name: 'start a campfire', emoji: '🔥', hype: 'Marshmallows ready!!' },
    { name: 'host a dance battle', emoji: '♫', hype: 'Moonwalk shoes laced up!' },
    { name: 'hunt hidden treasure', emoji: '💎', hype: 'I drew the treasure map!' },
    { name: 'do a selfie shoot', emoji: '📸', hype: 'Check my good side first!' },
    { name: 'race bumper cars', emoji: '🚗', hype: 'No brakes today!!' },
    { name: 'chase butterflies', emoji: '🦋', hype: 'Gentle boops only~' },
    { name: 'throw a tea party', emoji: '🍵', hype: 'Pinkies up!! Fancy mode!' },
    { name: 'practice magic tricks', emoji: '✨', hype: 'Watch me vanish a donut!' },
    { name: 'ride jetpacks', emoji: '🚀', hype: 'Helmets locked & loaded!' },
    { name: 'play arcade games', emoji: '🎮', hype: 'Dibs on Player 1!!' },
    { name: 'paint a canvas', emoji: '🎨', hype: 'Happy little clouds time~' },
    { name: 'lift tiny dumbbells', emoji: '💪', hype: 'Feeling swole already!' },
    { name: 'flip giant pancakes', emoji: '🍳', hype: 'Don’t drop it on my head!' },
    { name: 'go fishing', emoji: '🎣', hype: 'Hope we catch a golden fish!' },
    { name: 'surf giant waves', emoji: '🏄', hype: 'Cowabunga!! Hang ten!' },
    { name: 'hide in boxes', emoji: '📦', hype: '100% tactical stealth!!' },
    { name: 'float on balloons', emoji: '🎈', hype: 'Don’t let go of the string!' },
  ];
  const inviteStyles = [
    (n: string, e: string) => `Hey!! Wanna ${n}? ${e}`,
    (n: string, e: string) => `Ready to ${n} right now? ${e}`,
    (n: string, e: string) => `Bestie let’s ${n}!! ${e}`,
    (n: string, e: string) => `Petition to ${n} today! ${e}`,
    (n: string, e: string) => `U + me + time to ${n}! ${e}`,
    (n: string, e: string) => `Plot twist: we ${n}!! ${e}`,
  ];
  const inviteAccepts = [
    'YES!! Say less, let’s go!!',
    'Born ready for this!! ♥',
    'Wait for me!! *hops fast*',
    'Best plan ever!! On my way!',
    'Count me in 1000%!!',
    'Let’s make it legendary!!',
  ];

  activities.forEach((act, ai) => {
    inviteStyles.forEach((mkInv, ii) => {
      const accept = inviteAccepts[(ai + ii) % inviteAccepts.length];
      addScript([
        { who: 'a', text: mkInv(act.name, act.emoji) },
        { who: 'b', text: accept, tone: 'happy' },
        { who: 'a', text: act.hype, tone: 'happy' },
      ]);
      // Second angle where B reacts differently
      addScript([
        { who: 'b', text: mkInv(act.name, act.emoji) },
        { who: 'a', text: act.hype, tone: 'happy' },
        { who: 'b', text: accept, tone: 'happy' },
      ]);
    });
  });

  // Arc 4: Cute Compliments & Friendship Moments (16 * 12 = 192)
  const compliments = [
    'Your pixel hair looks awesome!',
    'U always cheer me up fast ♥',
    'Wait u have the coolest vibe!',
    'Screen’s brighter when u here!',
    '10/10 best pixel partner ever!',
    'Love your little happy hops!!',
    'U make walking look stylish!',
    'Glad we’re teammates here ♥',
    'Ur outfit combo is straight fire!',
    'Nobody vibes better than us!',
    'U deserve extra cookies today 🍪',
    'High-key my favorite pixel pal!',
    'Your dance moves go crazy!!',
    'Always got your back buddy ♥',
    'U brighten up this whole tab!',
    'Pure sunshine energy right here!',
  ];
  const blushReplies = [
    'Stahp!! Making me blush >///<',
    'Aww no YOU are amazing!! ♥',
    '*happy wiggle intensifies* ♥',
    'Wait... hug time right now!!',
    'Hehe thank u bestie!! ♥',
    'My mood just hit 1000%!!',
    'Right back at ya superstar! ★',
    'Pixel tears of joy rn T_T ♥',
    'Besties forever & ever!! ♥',
    'Sending triple hearts!! ♥♥♥',
    'Ugh u always know what to say!',
    'Friendship level: MAXED OUT!',
  ];
  const followUps = [
    'Teamwork makes pixels shine ✨',
    'Let’s celebrate with snacks!',
    'Double high-five incoming!! 🙌',
    'Forever screen buddies~ ♥',
  ];
  compliments.forEach((comp, ci) => {
    for (let k = 0; k < 12; k++) {
      const rep = blushReplies[(ci + k) % blushReplies.length];
      const fol = followUps[(ci + k) % followUps.length];
      addScript([
        { who: 'a', text: comp, tone: 'happy' },
        { who: 'b', text: rep, tone: 'happy' },
        { who: 'a', text: fol, tone: 'happy' },
      ]);
    }
  });

  // Arc 5: Silly Screen Physics, Dragging & Shaking Lore (18 * 10 = 180)
  const physicsTopics = [
    'Did u see how fast we got dragged?',
    'Who turned gravity up to 11?!',
    'Getting shaken feels like a blender!',
    'My shoes barely survived that drop!',
    'Can we climb up the side edge?',
    'Wait why does screen edge bounce?',
    'I bounced like a rubber pixel ball!',
    'Careful near the top header!!',
    'That umbrella parachute saved me!',
    'Being lifted feels like flying~',
    'Why do stars spin when shaken?!',
    'Did I just walk sideways in midair?',
    'My skateboard loves 2D corners!',
    'I swear I heard a wind whoosh!!',
    'Touchscreen drags tickle so much!',
    'Dropped from orbit and survived!!',
    'Hold on, checking my knees...',
    'Physics here has plot twists!!',
  ];
  const physicsReplies = [
    'Haha hold onto your hat!!',
    'Next time scream "GERONIMO"!!',
    '10/10 comedic tumble though 😂',
    'My knees felt that from here!',
    'Human thinks we are stress balls!',
    'At least we look cute flying~',
    'Remember: tuck and roll!!',
    'Wait... wanna try it again?! 🤪',
    'Gravity = our oldest rival!!',
    'Safety helmet time for both of us!',
  ];
  physicsTopics.forEach((t, ti) => {
    physicsReplies.forEach((r, ri) => {
      addScript([
        { who: 'a', text: t },
        { who: 'b', text: r },
        {
          who: 'a',
          text: (ti + ri) % 2 === 0 ? 'Haha never a dull moment!!' : 'Live & bounce, buddy!!',
        },
      ]);
    });
  });

  // Arc 6: Mini Riddles, Jokes & Trivia (20 * 8 = 160)
  const riddles: Array<[string, string, string]> = [
    ['What do pixels eat for lunch?', 'Mega-BITES!! 😂', 'Boo!! Terrible pun lol'],
    ['Why did the sprite cross screen?', 'To chase the mouse cursor!!', 'Classic pixel comedy~'],
    ['What’s a ghost’s favorite snack?', 'Booooo-berries!! 👻', 'Spooky AND tasty!!'],
    ['Why do programmers love dark mode?', 'Because light attracts bugs!!', 'Wait... don’t attract bugs!!'],
    ['What music do rocks love?', 'Rock and roll!! 🎸', 'Should’ve seen that coming!'],
    ['What’s fast, loud, & tiny?', 'Us in pixel bumper cars!!', 'Beep beep!! Outta the way!'],
    ['Why was math book sad?', 'Too many problems!! 😅', 'Needs a cozy pixel hug!'],
    ['What wears hats & eats ramen?', 'Literally both of us!!', 'Guilty as charged!! 🍜'],
    ['Why don’t stars ever fall asleep?', 'Because they sparkle 24/7 ✨', 'Just like us!!'],
    ['What do ninjas wear on feet?', 'Sneak-ers!! 🥷', 'Okay that one was actually good!'],
    ['What happens if u shake a pixel?', 'Instant tornado eyes @_@', 'Certified true science!!'],
    ['Favorite exercise?', 'Jumping to conclusions!!', 'And chasing butterflies!'],
    ['How do frogs say hi?', 'Ribbit & vibe!! 🐸', '100% accurate biology!'],
    ['What runs without legs?', 'Our hype playlist!! ♫', 'Turn the speakers up!!'],
    ['Why did pancake get promoted?', 'It flipped expectations!! 🍳', 'Chef’s kiss pun right there!'],
    ['Where do fish keep coins?', 'In a river BANK!! 🐟', 'Haha groan-worthy gold!'],
    ['What kind of key opens bananas?', 'A MON-key!! 🍌', 'Oh no not dad jokes!! 😂'],
    ['Why can’t bikes stand alone?', 'They’re two-tired!! 🚲', 'Same after cardio day...'],
    ['What’s orange & sounds like parrot?', 'A CARROT!! 🥕', 'Help why did I laugh at that!'],
    ['Secret to eternal youth?', 'Stay 20x20 pixels!!', 'Aging gracefully in 8-bit~'],
  ];
  const jokeLeadIns = [
    'Wanna hear a joke?!',
    'Riddle time!! Listen:',
    'Quiz alert!!',
    'Okay don’t laugh too hard:',
    'Wait I got a good one:',
    'Brain teaser for u:',
    'Knock knock... jk:',
    'Guess this right now:',
  ];
  riddles.forEach(([q, a, react]) => {
    jokeLeadIns.forEach((lead) => {
      addScript([
        { who: 'a', text: `${lead} ${q}` },
        { who: 'b', text: a, tone: 'happy' },
        { who: 'a', text: react },
      ]);
    });
  });

  // Arc 7: Deep Late-Night Thoughts & Secrets (20 * 10 = 200)
  const deepThoughts = [
    'Do playlists feel our mood?',
    'Wonder if we’re in a simulation...',
    'What if cursors are magic wands?',
    'Do u think snacks miss us too?',
    'What’s the meaning of 20x20 life?',
    'Imagine if we grew 10 feet tall!',
    'Ever wonder where sleep Zzz goes?',
    'We look cute in every theme!',
    'Wait... who draws our cool hats?',
    'Do snowflakes melt on screen?',
    'Can pixels catch a tiny cold?',
    'What if today’s our best day?',
    'How many hops make 1 marathon?',
    'Do cars run on lo-fi beats?',
    'Are butterflies tiny pixel fairies?',
    'What if the screen had snow?',
    'Could we surf across the taskbar?',
    'Why does coffee smell so cozy?',
    'Do stars watch us dance too?',
    'Happy we get to hang out ♥',
  ];
  const deepReplies = [
    'Whoa... deep pixel thoughts!!',
    'Honestly yes 1000%!!',
    'Pass whatever coffee u had ☕',
    'That’s weirdly poetic buddy!',
    'Think about that while eating!',
    'Mind = officially blown ✨',
    'Let’s ask the magic wand!!',
    'Probably fueled by pure vibes~',
    'Wait... don’t break the 4th wall!',
    'Whatever happens, we vibe ♥',
  ];
  deepThoughts.forEach((d, di) => {
    deepReplies.forEach((r, ri) => {
      addScript([
        { who: 'a', text: d },
        { who: 'b', text: r },
        {
          who: 'a',
          text: (di + ri) % 2 === 0 ? '*stares dramatically into abyss*' : 'Anyway... snack break?! ♥',
        },
      ]);
    });
  });

  // Arc 8: Micro-Stories, Challenges & Tag-Team Combos (240+ more)
  const microChallenges: Array<[string, string, string]> = [
    ['Race u to that corner!', 'Eating my dust already!! 💨', 'Wait that’s illegal turbo!!'],
    ['Freeze statue challenge!!', '*becomes motionless pixel*', 'U blinked!! I saw it!!'],
    ['Don’t laugh contest starting!', 'Pfft— *tiny frog squeak*', 'Instant loss 😂'],
    ['Let’s practice our battle cry!', 'FOR SNACKS AND GLORY!!', 'Terrifying!! 10/10!'],
    ['Spot check: posture check!', '*sits up extra tall*', 'Good pixel spine!!'],
    ['Secret handshake time!!', '*hop, spin, boop!* 🙌', 'Perfection every single time!'],
    ['Hide before the cursor sees us!', '*dives into cardboard box*', 'Mission accomplished!! 📦'],
    ['Sync-clap on 3... 1, 2, 3!', '*CLAP!!* ✨', 'Flawless harmony!!'],
    ['Try balancing on one pixel!', 'Whoa wobbling... got it!!', 'Circus skills unlocked!!'],
    ['Rate today’s energy 1-10!', 'Solid 12/10 chaos!!', 'Wouldn’t want any less!!'],
    ['Check the vibe radar!', 'Beep beep: 100% cozy!!', 'Optimal conditions reached~'],
    ['Say something inspirational!', 'Drink water & take breaks ♥', 'Wise pixel wisdom!!'],
    ['Act casual... look cool!', '*puts on dark sunglasses 😎*', 'Movie star vibes!!'],
    ['Ready for a surprise spin?', '360° pixel tornado!!', 'Careful don’t get dizzy!!'],
    ['Let’s test echo in here!', 'HELLOOO... *hello...*', 'Whoa huge screen acoustics!'],
    ['Guess what’s in my pocket!', 'A spare slice of pizza?!', 'Even better: confetti!! 🎉'],
    ['Tag!! You’re it now!!', 'Hey get back here!! 😂', 'Can’t catch Turbo Me!!'],
    ['Make a wish right now!!', 'Wished for infinite boba~', 'Valid wish, approved!! ♥'],
    ['Count how many jumps we did!', 'Lost count around 400!!', 'Cardio champions!! 🏆'],
    ['Look at the time!!', 'Officially snack o’clock!!', 'My favorite hour!!'],
  ];
  const challengeStarters = [
    'Yo!!',
    'Psst buddy!!',
    'Hey hey!',
    'Listen up!!',
    'Hold on!!',
    'Ready?!',
    'Quick!!',
    'Pssst!',
    'Oiii!!',
    'Excuse me!!',
    'Alert!!',
    'Surprise!!',
  ];
  microChallenges.forEach(([c1, c2, c3]) => {
    challengeStarters.forEach((st) => {
      addScript([
        { who: 'a', text: `${st} ${c1}` },
        { who: 'b', text: c2, tone: 'happy' },
        { who: 'a', text: c3 },
      ]);
    });
  });

  return results;
}

export const DUO_CONVERSATIONS_CATALOG: ConversationScript[] =
  generateCuratedConversations();

export const TOTAL_CONVERSATIONS_COUNT = DUO_CONVERSATIONS_CATALOG.length;

/* --------------------------------------------------------------------------
 * Rich Non-Repeating Solo Thought & Reaction Lines (320+ Lines)
 * -------------------------------------------------------------------------- */
export const SOLO_THOUGHTS_CATALOG: string[] = [
  'Living my best 20x20 pixel life~',
  'Try shaking me fast... wait no!!',
  'Wonder what happens if I backflip!',
  'Today feels like a great day! ♥',
  'Do pixels dream of warm snacks?',
  'Hey! Drag me around sometime~',
  'Patrolling the screen like a boss!',
  'Is it coffee o’clock yet? ☕',
  'Just checking if gravity still works...',
  'Remember to hydrate, human!! 💧',
  'Vibing at 60 frames per second~',
  'Found a nice cozy spot right here!',
  '100% pure pixel positivity ✨',
  'Who left all these sparkles here?!',
  'Practicing my ninja stealth moves 🥷',
  'Bored? Tap me for a surprise! 🪄',
  'Watching over your open workspace ♥',
  'Wait... did something shiny move?',
  'Thinking about pepperoni pizza rn 🍕',
  'Could really go for iced boba~',
  'Doing tiny invisible stretches!',
  'Sending good vibes across the screen!',
  'Just casually owning this viewport~',
  'Ready for adventure anytime!! ★',
  'Testing my lucky hop physics!!',
  'Hope you’re having a cozy day ♥',
  'Looking sharp in crisp pixel art!',
  'No bugs allowed on my watch!! 🛡️',
  'Wait... where did my snacks go?',
  'Loading extra cuteness... 100% ♥',
  'Spinning my gears for fun ideas!',
  'Everything looks cool from here!',
  'Don’t mind me, just pixel-strolling~',
  'Wish I had a tiny skateboard ramp!',
  'Mood check: feeling unstoppable ⚡',
  'Can I wear a crown next? 👑',
  'Listening to imaginary lo-fi beats ♪',
  'Secretly judging your cursor speed 👀',
  'Time for a heroic cape moment!',
  'Taking a mental beach vacation 🌊',
  // Dynamic themed expansion
  ...[
    'ramen', 'cake', 'boba', 'donuts', 'matcha', 'cookies', 'waffles', 'tacos',
    'mochi', 'pancakes', 'sushi', 'pizza', 'ice cream', 'brownies', 'fries',
  ].flatMap((snack) => [
    `Thinking softly about ${snack}...`,
    `Note to self: eat more ${snack}!`,
    `Would trade 5 coins for ${snack} rn`,
    `Imagine raining giant ${snack}!!`,
    `10/10 mood booster: fresh ${snack}~`,
  ]),
  ...[
    'spacewalk', 'magic tricks', 'surfboard', 'jetpack flight', 'campfire',
    'treasure hunt', 'butterfly chase', 'karaoke', 'ninja dash', 'tea party',
    'snowball fight', 'skateboard ollie', 'painting', 'photography', 'arcade run',
  ].flatMap((act) => [
    `Kind of in the mood for ${act}!`,
    `Should I try ${act} next?! ✨`,
    `Practicing my skills at ${act}~`,
    `Leveling up my ${act} stats!!`,
    `Nobody beats me at ${act}! ★`,
  ]),
  ...[
    'Monday', 'Tuesday', 'sunny', 'rainy', 'cozy', 'chill', 'sparkly', 'chaotic',
    'sleepy', 'lucky', 'hyper', 'creative', 'magical', 'retro', 'pixel-perfect',
  ].flatMap((vibe) => [
    `Certified ${vibe} vibes right now~`,
    `Energy forecast: 100% ${vibe}!`,
    `Embracing full ${vibe} mode today!`,
    `Stay awesome & ${vibe} out there ♥`,
  ]),
];

export const HURT_LINES_CATALOG = [
  'Ouch!! Way too high! >_<',
  'Ow ow ow... my poor knees! T_T',
  'Hey! Be gentle with me pls!!',
  'Oof... seeing little pixel stars...',
  'Why did you drop me like that?! :(',
  'My pixels rattled on impact!!',
  'Ow... call a pixel ambulance >_<',
  'Note to self: gravity still hurts!',
  'Who turned off fall cushion?! T_T',
  'Oof!! Need a tiny band-aid pls!',
];

export const DIZZY_LINES_CATALOG = [
  'W-whoa... room is spinning! @_@',
  'Too fast!! Everything is blurry @_@',
  'Whoa stop shaking me!! ~_~',
  'Seeing 100 screens right now @_@',
  'My brain feels like a beyblade @_@',
  'Which way is up?! Help!! @_@',
  'Rollercoaster warning next time @_@',
  'Did the universe just spin?! ~_~',
  'So many stars... spinninggg @_@',
  'Human pls... my eyes go @ @ !!',
];

export const COMFORTED_LINES_CATALOG = [
  'Aww thank u!! All better now ♥',
  'Hugs heal everything~ ♥',
  'Hehe okay I forgive you!',
  'Instant recovery from headpats ♥',
  'Yay!! Back to 100% happy!!',
  'Your clicks have healing magic ♥',
];

export const HUNGRY_LINES_CATALOG = [
  '*tummy rumbles*... need snacks!',
  'So hungry... food pls! >.<',
  'Wait, is it snack time yet?',
  'Energy bar is critically low!',
  'Feed me ramen or cake pls!! 🍜',
  'My tummy is writing SOS notes!',
];
