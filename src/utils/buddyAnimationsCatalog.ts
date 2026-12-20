import {
  BuddyEyePose,
  BuddyHatKind,
  BuddyHeldItem,
  BuddyMotionPose,
} from '../components/PixelBuddySprite';

export type AnimationMotionKind =
  | 'still'
  | 'pace'
  | 'roam_fast'
  | 'zigzag'
  | 'orbit'
  | 'bounce_hop'
  | 'float_wave'
  | 'moonwalk'
  | 'dash'
  | 'spin_hop'
  | 'stealth_creep'
  | 'figure8'
  | 'vibrating'
  | 'spiral_zoom'
  | 'pogo_bounce'
  | 'skid_slide'
  | 'hover_bob'
  | 'patrol_box'
  | 'boomerang';

export type AnimationRotateKind =
  | 'none'
  | 'sway'
  | 'flip_spin'
  | 'wobble'
  | 'tilt_forward'
  | 'headbang'
  | 'barrel_roll'
  | 'squish_bounce'
  | 'pendulum';

export type CompanionPropKind =
  | 'none'
  | 'car'
  | 'skateboard'
  | 'surfboard'
  | 'umbrella'
  | 'balloon'
  | 'easel'
  | 'butterfly'
  | 'campfire'
  | 'boombox'
  | 'gift'
  | 'snowman'
  | 'chest'
  | 'tea_table'
  | 'food';

export interface BuddyAnimationSpec {
  id: string;
  name: string;
  category: string;
  pose: BuddyMotionPose;
  poseAlt?: BuddyMotionPose;
  eyePose: BuddyEyePose;
  hat: BuddyHatKind;
  heldItem: BuddyHeldItem;
  companionProp: CompanionPropKind;
  motion: AnimationMotionKind;
  rotate: AnimationRotateKind;
  speed: number;
  durationMs: number;
  particleColors: string[];
  particleRate: number;
  floatingSymbol?: string;
  line: string;
}

interface ThemeBlueprint {
  category: string;
  poses: Array<[BuddyMotionPose, BuddyMotionPose?]>;
  eyes: BuddyEyePose[];
  hats: BuddyHatKind[];
  items: BuddyHeldItem[];
  props: CompanionPropKind[];
  motions: AnimationMotionKind[];
  rotates: AnimationRotateKind[];
  colors: string[][];
  symbols: string[];
  adjectives: string[];
  verbs: string[];
  lines: string[];
  speedRange: [number, number];
}

const STYLE_MODIFIERS: string[] = [
  'Classic',
  'Turbo',
  'Hyper',
  'Deluxe',
  'Neon',
  'Cosmic',
  'Miracle',
  'Remix',
  'Ultra',
  'Pro',
  'Shadow',
  'Golden',
  'Pastel',
  'Pixel',
  'Spark',
  'Mega',
  'Chill',
  'Royal',
  'Arcade',
  'Dream',
];

const THEME_BLUEPRINTS: ThemeBlueprint[] = [
  {
    category: 'Pop Idol & Dance',
    poses: [
      ['danceA', 'danceB'],
      ['music', 'hop'],
      ['cheer', 'danceA'],
      ['wave', 'danceB'],
      ['hop', 'cheer'],
      ['danceB', 'music'],
    ],
    eyes: ['happy', 'sparkle', 'cool', 'love', 'blink'],
    hats: ['bow', 'party_hat', 'cat_beanie', 'crown', 'flower', 'halo'],
    items: ['mic', 'guitar', 'sparkler', 'drum', 'rose', 'megaphone'],
    props: ['boombox', 'none', 'boombox', 'balloon', 'gift'],
    motions: ['pace', 'bounce_hop', 'moonwalk', 'spin_hop', 'still', 'pogo_bounce', 'skid_slide'],
    rotates: ['sway', 'wobble', 'flip_spin', 'none', 'headbang', 'squish_bounce', 'pendulum'],
    colors: [
      ['#F472B6', '#38BDF8', '#FDE047'],
      ['#C084FC', '#FB7185', '#FFFFFF'],
      ['#FDE047', '#34D399', '#F472B6'],
    ],
    symbols: ['♪', '♫', '★', '✨', '🎤', '💫'],
    adjectives: ['Neon', 'Disco', 'Idol', 'Starlight', 'Groovy', 'Popstar', 'Encore', 'Remix', 'Funky', 'Glitter', 'Velvet', 'Hyper', 'Stage', 'Spotlight', 'Synth', 'Diamond', 'Platinum', 'Electric'],
    verbs: ['Moonwalk', 'Freestyle', 'Stage Spin', 'Beat Drop', 'Chorus Hop', 'Encore Groove', 'Mic Check', 'Spotlight Pose', 'Pop Shuffle', 'Dance Break'],
    lines: [
      'Encore!! Hit the spotlight! ♫',
      'Watch my signature idol spin ♪',
      'Turn the bass ALL the way up!',
      'Concert mode: 100% locked in!',
      'Dancing like nobody’s watching~',
      'Microphone check 1-2-3!! ♪',
      'Wait till u see this choreography!',
      'World tour right on your screen!',
    ],
    speedRange: [65, 145],
  },
  {
    category: 'Magic & Wizardry',
    poses: [
      ['magic', 'hop'],
      ['meditate', 'magic'],
      ['wave', 'magic'],
      ['read', 'magic'],
      ['butterfly', 'magic'],
    ],
    eyes: ['sparkle', 'concentrate', 'wide', 'happy', 'love'],
    hats: ['none', 'halo', 'crown', 'flower', 'antenna', 'top_hat'],
    items: ['gem_staff', 'broom', 'lantern', 'book', 'diamond', 'sparkler'],
    props: ['none', 'butterfly', 'gift', 'chest', 'balloon'],
    motions: ['float_wave', 'orbit', 'still', 'figure8', 'hover_bob', 'spiral_zoom'],
    rotates: ['sway', 'none', 'wobble', 'pendulum', 'barrel_roll'],
    colors: [
      ['#C084FC', '#38BDF8', '#FDE047'],
      ['#A855F7', '#F472B6', '#BAE6FD'],
      ['#818CF8', '#FDE047', '#FFFFFF'],
    ],
    symbols: ['✨', '✦', '🔮', '★', '🪄', '🌙'],
    adjectives: ['Arcane', 'Astral', 'Mystic', 'Moonlit', 'Starry', 'Crystal', 'Enchanted', 'Potion', 'Rune', 'Prism', 'Lunar', 'Cosmic', 'Spellbound', 'Celestial', 'Wand', 'Twilight'],
    verbs: ['Levitation', 'Sparkle Spell', 'Charm Cast', 'Wand Twirl', 'Portal Hop', 'Mana Surge', 'Star Summon', 'Illusion Spin', 'Rune Orbit', 'Hex Float'],
    lines: [
      'Abracadabra!! Pixel sparkles! ✨',
      'Casting a good luck spell on u~',
      'Levitation practice going great!',
      'Oops turned my snack into stars!',
      'Ancient pixel magic awakened! ✦',
      'Potion brewed with extra glitter!',
      'Opening a tiny sparkle portal~ 🔮',
      'Wizard council approved this dance!',
    ],
    speedRange: [45, 110],
  },
  {
    category: 'Space & Sci-Fi',
    poses: [
      ['jetpack', 'astro'],
      ['astro', 'hop'],
      ['wave', 'astro'],
      ['meditate', 'astro'],
      ['hero', 'jetpack'],
    ],
    eyes: ['cool', 'sparkle', 'wide', 'concentrate', 'happy'],
    hats: ['astro_helmet', 'antenna', 'cap', 'none', 'halo'],
    items: ['laser', 'diamond', 'flag', 'sparkler', 'none'],
    props: ['none', 'balloon', 'chest'],
    motions: ['roam_fast', 'float_wave', 'figure8', 'orbit', 'dash', 'spiral_zoom', 'boomerang'],
    rotates: ['tilt_forward', 'flip_spin', 'sway', 'barrel_roll', 'pendulum'],
    colors: [
      ['#38BDF8', '#FDE047', '#F97316'],
      ['#48E58B', '#38BDF8', '#FFFFFF'],
      ['#A855F7', '#38BDF8', '#FDE047'],
    ],
    symbols: ['🚀', '🛸', '★', '⚡', '🪐', '☄️'],
    adjectives: ['Galactic', 'Hyper', 'Orbital', 'Turbo', 'Zero-G', 'Nebula', 'Quantum', 'Comet', 'Starship', 'Nova', 'Meteor', 'Plasma', 'Warp', 'Lunar', 'Solar', 'Cyber'],
    verbs: ['Warp Dash', 'Spacewalk', 'Thruster Boost', 'Moon Bounce', 'Laser Patrol', 'Orbit Loop', 'Comet Drift', 'Zero-G Flip', 'Docking Spin', 'Star Hop'],
    lines: [
      'Houston, pixel buddy has liftoff 🚀',
      'Floating in zero gravity~ wheee!',
      'Scanning screen for alien snacks!',
      'Hyperdrive thrusters engaged!!',
      'One small hop for pixelkind~',
      'Orbiting Saturn at max speed 🪐',
      'Beep boop! Alien transmission received!',
      'Refueling stardust thrusters~ ⚡',
    ],
    speedRange: [105, 250],
  },
  {
    category: 'Ninja & Stealth',
    poses: [
      ['ninja', 'walkA'],
      ['box', 'hop'],
      ['ninja', 'hop'],
      ['hero', 'ninja'],
      ['ninja', 'walkB'],
    ],
    eyes: ['concentrate', 'cool', 'wide', 'left', 'right'],
    hats: ['headband', 'none', 'cat_beanie', 'horns'],
    items: ['katana', 'none', 'lantern', 'flag', 'sword'],
    props: ['none', 'butterfly', 'chest'],
    motions: ['dash', 'stealth_creep', 'zigzag', 'roam_fast', 'skid_slide', 'boomerang', 'patrol_box'],
    rotates: ['tilt_forward', 'flip_spin', 'none', 'barrel_roll'],
    colors: [
      ['#94A3B8', '#CBD5E1', '#F43F5E'],
      ['#38BDF8', '#E2E8F0', '#1E293B'],
      ['#F43F5E', '#11131C', '#FDE047'],
    ],
    symbols: ['💨', '🥷', '⚡', '✦', '🌙', '🗡️'],
    adjectives: ['Shadow', 'Silent', 'Swift', 'Phantom', 'Midnight', 'Crimson', 'Mist', 'Stealth', 'Flash', 'Wind', 'Shinobi', 'Vortex', 'Eclipse', 'Hidden', 'Smoke', 'Night'],
    verbs: ['Shadow Dash', 'Box Sneak', 'Roof Leap', 'Smoke Vanish', 'Katana Kata', 'Wall Run', 'Clone Hop', 'Wind Step', 'Silent Glide', 'Ambush Spin'],
    lines: [
      'Now u see me... now u dont! 🥷',
      'Silent pixel footsteps~ shhh!',
      'Nobody suspects a cardboard box!',
      'Training at warp ninja speed!!',
      'Ninja vanish! *poof* 💨',
      'Stealth mission 99% complete!',
      'Zero sound, maximum pixel speed!',
      'Secret shinobi technique unlocked!',
    ],
    speedRange: [55, 225],
  },
  {
    category: 'Cozy Cafe & Chill',
    poses: [
      ['coffee', 'sit'],
      ['read', 'sit'],
      ['phone', 'sit'],
      ['sleep', 'sit'],
      ['stand', 'coffee'],
    ],
    eyes: ['happy', 'blink', 'sleep', 'center', 'love'],
    hats: ['beret', 'cat_beanie', 'sleep_cap', 'flower', 'none', 'sprout'],
    items: ['tea', 'book', 'donut', 'none', 'rose'],
    props: ['tea_table', 'campfire', 'none', 'food'],
    motions: ['still', 'pace', 'hover_bob'],
    rotates: ['sway', 'none', 'pendulum'],
    colors: [
      ['#FDE68A', '#CBD5E1', '#F59E0B'],
      ['#E2E8F0', '#FDA4AF', '#818CF8'],
      ['#FDE68A', '#86EFAC', '#FFFFFF'],
    ],
    symbols: ['☕', '📖', '💭', '♥', '🫖', '🥐'],
    adjectives: ['Cozy', 'Warm', 'Rainy-Day', 'Vanilla', 'Matcha', 'Lo-Fi', 'Velvet', 'Quiet', 'Lazy', 'Sunday', 'Honey', 'Toast', 'Cinnamon', 'Caramel', 'Mellow', 'Snug'],
    verbs: ['Latte Sip', 'Book Nook', 'Tea Time', 'Window Gaze', 'Cloud Watch', 'Nap Stretch', 'Cafe Vibe', 'Warm Hug', 'Page Rest', 'Cozy Sway'],
    lines: [
      'Cozy lo-fi coffee break~ ☕',
      'Reading my favorite pixel novel!',
      'Slow peaceful vibes only today~',
      'Wait, this tea tastes amazing!',
      'Recharging cozy pixel energy...',
      'Extra foam on my pixel latte pls!',
      'Rain outside + warm cup inside ♥',
      'Just vibing at the corner booth~',
    ],
    speedRange: [0, 48],
  },
  {
    category: 'Foodie & Chef',
    poses: [
      ['cook', 'hop'],
      ['eat', 'sit'],
      ['cheer', 'eat'],
      ['cook', 'cheer'],
    ],
    eyes: ['sparkle', 'happy', 'love', 'concentrate', 'wide'],
    hats: ['chef_hat', 'none', 'crown', 'sprout', 'beret'],
    items: ['donut', 'icecream', 'lollipop', 'watermelon', 'none', 'tea'],
    props: ['food', 'tea_table', 'campfire', 'gift'],
    motions: ['still', 'bounce_hop', 'pace', 'pogo_bounce'],
    rotates: ['wobble', 'sway', 'none', 'squish_bounce'],
    colors: [
      ['#F59E0B', '#FDE047', '#FB7185'],
      ['#FFFFFF', '#FDE047', '#34D399'],
      ['#FB7185', '#FDE68A', '#38BDF8'],
    ],
    symbols: ['🍳', '🍩', '🍕', '♥', '🧁', '🍜'],
    adjectives: ['Golden', 'Sweet', 'Masterchef', 'Caramel', 'Crispy', 'Midnight', 'Spicy', 'Gourmet', 'Yummy', 'Fluffy', 'Sugar', 'Boba', 'Sizzling', 'Glazed', 'Toasty', 'Berry'],
    verbs: ['Pancake Flip', 'Snack Raid', 'Treat Dance', 'Sugar Rush', 'Feast Time', 'Wok Toss', 'Taste Test', 'Frosting Swirl', 'Lunch Hop', 'Chef Bow'],
    lines: [
      'Pancake masterchef coming thru! 🍳',
      'Did someone say extra dessert?!',
      'Best snack on the whole screen~',
      'Zero calories in pixel food!! 🍩',
      'Cooking up 5-star pixels right now!',
      'Secret ingredient: 100% extra cheese!',
      'Order up!! Fresh hot pixel pizza 🍕',
      'Can I have seconds? And thirds?',
    ],
    speedRange: [0, 90],
  },
  {
    category: 'Beach & Summer',
    poses: [
      ['surf', 'hop'],
      ['umbrella', 'walkA'],
      ['danceA', 'danceB'],
      ['sit', 'wave'],
      ['surf', 'cheer'],
    ],
    eyes: ['cool', 'happy', 'sparkle', 'love', 'blink'],
    hats: ['cap', 'flower', 'cowboy', 'none', 'sprout'],
    items: ['watermelon', 'icecream', 'lollipop', 'none', 'rose'],
    props: ['surfboard', 'umbrella', 'balloon', 'none'],
    motions: ['float_wave', 'roam_fast', 'zigzag', 'pace', 'skid_slide', 'boomerang'],
    rotates: ['sway', 'tilt_forward', 'wobble', 'pendulum'],
    colors: [
      ['#38BDF8', '#BAE6FD', '#FDE047'],
      ['#2DD4BF', '#FFFFFF', '#F472B6'],
      ['#FDE047', '#FB923C', '#38BDF8'],
    ],
    symbols: ['🌊', '🏄', '🍉', '☀️', '🌴', '🐚'],
    adjectives: ['Sunny', 'Tidal', 'Tropical', 'Coral', 'Breezy', 'Splashy', 'Lagoon', 'Coconut', 'Surfer', 'Ocean', 'Island', 'Golden', 'Wave', 'Sunset', 'Coastal', 'Pineapple'],
    verbs: ['Wave Ride', 'Splash Hop', 'Beach Stroll', 'Sun Bask', 'Tide Cruise', 'Surf Carve', 'Sand Dance', 'Sea Breeze', 'Board Spin', 'Shell Hunt'],
    lines: [
      'Catching giant screen waves!! 🌊',
      'Summer vibes all year round ☀️',
      'Pass the pixel watermelon pls! 🍉',
      'Surf’s up!! Hang ten~ 🏄',
      'Cruising along the tide line~',
      'Tropical island vacation mode ON!',
      'Sunscreen + cool sunglasses check 😎',
      'Best beach day ever!! 🌴',
    ],
    speedRange: [55, 175],
  },
  {
    category: 'Winter & Snow',
    poses: [
      ['hop', 'cheer'],
      ['walkA', 'walkB'],
      ['umbrella', 'stand'],
      ['shy', 'hop'],
      ['coffee', 'sit'],
    ],
    eyes: ['happy', 'sparkle', 'wide', 'blink', 'love'],
    hats: ['santa', 'cat_beanie', 'sleep_cap', 'none', 'bow'],
    items: ['tea', 'lantern', 'sparkler', 'none', 'gift' as unknown as BuddyHeldItem].filter((x): x is BuddyHeldItem => x !== ('gift' as unknown as BuddyHeldItem)),
    props: ['snowman', 'campfire', 'gift', 'tea_table'],
    motions: ['pace', 'bounce_hop', 'figure8', 'still', 'skid_slide', 'hover_bob'],
    rotates: ['wobble', 'sway', 'none', 'pendulum'],
    colors: [
      ['#FFFFFF', '#BAE6FD', '#38BDF8'],
      ['#E0E7FF', '#FFFFFF', '#93C5FD'],
      ['#BAE6FD', '#F43F5E', '#FFFFFF'],
    ],
    symbols: ['❄️', '⛄', '✨', '🧣', '☃️', '🔔'],
    adjectives: ['Frosty', 'Snowy', 'Arctic', 'Winter', 'Flurry', 'Peppermint', 'Cozy', 'Crystal', 'Glacier', 'Cocoa', 'Chilly', 'Sparkling', 'Icicle', 'Blizzard', 'Pine', 'Fireside'],
    verbs: ['Snow Dance', 'Ice Glide', 'Snowman Build', 'Flurry Hop', 'Cocoa Warmup', 'Sled Slide', 'Frost Spin', 'Snowball Toss', 'Ice Skate', 'Fireside Chill'],
    lines: [
      'Look at my tiny pixel snowman ⛄',
      'Catching snowflakes on my nose ❄️',
      'So chilly... need warm cocoa!',
      'Winter wonderland on screen!! ✨',
      'Sliding across the icy floor~',
      'Snowball fight anyone?! ☃️',
      'Coziest scarf season ever 🧣',
      'Sparkling frost everywhere!!',
    ],
    speedRange: [30, 125],
  },
  {
    category: 'Nature & Garden',
    poses: [
      ['butterfly', 'hop'],
      ['walkA', 'walkB'],
      ['meditate', 'stand'],
      ['cheer', 'wave'],
      ['shy', 'butterfly'],
    ],
    eyes: ['sparkle', 'happy', 'love', 'center', 'blink'],
    hats: ['sprout', 'flower', 'frog_hood', 'none', 'beret'],
    items: ['watering_can', 'rose', 'fishing_rod', 'none', 'lantern'],
    props: ['butterfly', 'none', 'tea_table'],
    motions: ['pace', 'figure8', 'float_wave', 'orbit', 'hover_bob', 'patrol_box'],
    rotates: ['sway', 'none', 'wobble', 'pendulum'],
    colors: [
      ['#4ADE80', '#FDE047', '#F472B6'],
      ['#22C55E', '#38BDF8', '#FDA4AF'],
      ['#86EFAC', '#FDE047', '#FFFFFF'],
    ],
    symbols: ['🌸', '🦋', '🍀', '🌱', '🌼', '🌿'],
    adjectives: ['Sakura', 'Clover', 'Spring', 'Dewdrop', 'Meadow', 'Mossy', 'Blossom', 'Breezy', 'Sunny', 'Forest', 'Petal', 'Garden', 'Dandelion', 'Emerald', 'Willow', 'Bloom'],
    verbs: ['Petal Chase', 'Sprout Grow', 'Garden Walk', 'Butterfly Tag', 'Rain Water', 'Pollen Drift', 'Clover Hunt', 'Sun Stretch', 'Leaf Hop', 'Bloom Sway'],
    lines: [
      'Wait up little butterfly!! 🦋',
      'Watering my invisible pixel plants 🌱',
      'Smells like fresh spring flowers 🌸',
      'Found a lucky 4-leaf clover! 🍀',
      'Nature walk around your desktop~',
      'Look at my tiny leaf sprout growing!',
      'Fresh morning garden breeze 🌿',
      'Making friends with butterflies~',
    ],
    speedRange: [40, 110],
  },
  {
    category: 'Sports & Fitness',
    poses: [
      ['workout', 'hop'],
      ['march', 'walkA'],
      ['skateboard', 'hop'],
      ['cheer', 'workout'],
      ['hero', 'workout'],
    ],
    eyes: ['concentrate', 'cool', 'happy', 'wide'],
    hats: ['headband', 'cap', 'none', 'cat_beanie'],
    items: ['trophy', 'flag', 'megaphone', 'none', 'water' as unknown as BuddyHeldItem].filter((x): x is BuddyHeldItem => x !== ('water' as unknown as BuddyHeldItem)),
    props: ['skateboard', 'none', 'boombox'],
    motions: ['still', 'pace', 'roam_fast', 'bounce_hop', 'dash', 'pogo_bounce', 'patrol_box'],
    rotates: ['wobble', 'tilt_forward', 'none', 'squish_bounce', 'headbang'],
    colors: [
      ['#38BDF8', '#FACC15', '#48E58B'],
      ['#FB923C', '#FFFFFF', '#EF4444'],
      ['#22C55E', '#38BDF8', '#FDE047'],
    ],
    symbols: ['💪', '🏆', '⚡', '🔥', '🏅', '⚽'],
    adjectives: ['Turbo', 'Champion', 'Olympic', 'Cardio', 'Mega', 'Power', 'Gold-Medal', 'All-Star', 'Sprint', 'X-Treme', 'Pro', 'Kinetic', 'MVP', 'Iron', 'Apex', 'Athletic'],
    verbs: ['Rep Pump', 'Victory Lap', 'Kickflip', 'Sprint Drill', 'Trophy Flex', 'Jump Rope', 'Power Squat', 'Hurdle Leap', 'Warmup Bounce', 'Finish Dash'],
    lines: [
      '1... 2... 3... pixel gains!! 💪',
      'Training for the screen Olympics 🏆',
      'Watch this clean skateboard ollie!',
      'Zero days off!! Cardio time ⚡',
      'First place champion right here!',
      'New personal record!! Let’s gooo 🔥',
      'Hydration check + 50 jumping jacks!',
      'Coach said keep bouncing!!',
    ],
    speedRange: [0, 185],
  },
  {
    category: 'Royal & Knightly',
    poses: [
      ['hero', 'march'],
      ['cheer', 'hero'],
      ['march', 'walkA'],
      ['wave', 'stand'],
      ['hero', 'hop'],
    ],
    eyes: ['sparkle', 'concentrate', 'happy', 'cool', 'wide'],
    hats: ['crown', 'viking', 'grad_cap', 'none', 'halo'],
    items: ['sword', 'shield', 'flag', 'trophy', 'diamond'],
    props: ['chest', 'none', 'gift'],
    motions: ['pace', 'dash', 'still', 'orbit', 'patrol_box'],
    rotates: ['none', 'tilt_forward', 'sway', 'pendulum'],
    colors: [
      ['#FACC15', '#FDE047', '#38BDF8'],
      ['#FFFFFF', '#F59E0B', '#EF4444'],
      ['#FACC15', '#C084FC', '#FFFFFF'],
    ],
    symbols: ['👑', '⚔️', '🛡️', '💎', '🏰', '⚜️'],
    adjectives: ['Royal', 'Golden', 'Noble', 'Valiant', 'Diamond', 'Paladin', 'Imperial', 'Grand', 'Legend', 'Brave', 'Crown', 'Sacred', 'Sovereign', 'Knightly', 'Regal', 'Heroic'],
    verbs: ['Royal March', 'Hero Pose', 'Quest Dash', 'Crown Salute', 'Chest Guard', 'Castle Patrol', 'Shield Bash', 'Knight Bow', 'Honor Charge', 'Banquet Cheer'],
    lines: [
      'Your royal pixel knight reports! 👑',
      'Defending your browser tabs!! ⚔️',
      'Guarding the golden treasure chest!',
      'For honor, glory, and snacks!!',
      'Bow before the pixel monarch~',
      'Quest status: shiny victory!! 💎',
      'Patrolling the castle walls~ 🛡️',
      'Knighted by order of cuteness!',
    ],
    speedRange: [0, 140],
  },
  {
    category: 'Pirate & Treasure',
    poses: [
      ['hero', 'walkA'],
      ['cheer', 'hop'],
      ['surf', 'wave'],
      ['march', 'hero'],
    ],
    eyes: ['cool', 'wide', 'happy', 'concentrate', 'left'],
    hats: ['pirate', 'headband', 'none', 'cowboy'],
    items: ['sword', 'diamond', 'flag', 'lantern', 'trophy'],
    props: ['chest', 'surfboard', 'none'],
    motions: ['pace', 'zigzag', 'roam_fast', 'bounce_hop', 'skid_slide', 'boomerang'],
    rotates: ['wobble', 'sway', 'tilt_forward', 'barrel_roll'],
    colors: [
      ['#FACC15', '#F59E0B', '#38BDF8'],
      ['#F43F5E', '#FDE047', '#FFFFFF'],
      ['#38BDF8', '#FACC15', '#1E293B'],
    ],
    symbols: ['🏴‍☠️', '💎', '🪙', '⚓', '🗺️', '🦜'],
    adjectives: ['Captain', 'Salty', 'Seven-Seas', 'Gold', 'Buccaneer', 'Treasure', 'Storm', 'Corsair', 'Ruby', 'Voyage', 'Compass', 'Cursed', 'Kraken', 'Sunken', 'Anchor', 'Brigand'],
    verbs: ['Loot Hunt', 'Deck Swab', 'Ahoy Cheer', 'Chest Open', 'Sea Shanty', 'Plank Walk', 'Map Scan', 'Coin Flip', 'Wave Dash', 'Harbor Spin'],
    lines: [
      'Ahoy matey!! Where is the loot? 🏴‍☠️',
      'X marks the spot right here!! 💎',
      'Found shiny pixel treasure!! 🪙',
      'Sailing the high screen seas~',
      'Captain pixel reporting for duty!',
      'Hoist the sails!! Full speed ahead ⚓',
      'Found a map to extra cookies!! 🗺️',
      'Shiver me pixels!! So sparkly!',
    ],
    speedRange: [55, 155],
  },
  {
    category: 'Art & Photography',
    poses: [
      ['paint', 'stand'],
      ['camera', 'hop'],
      ['wave', 'camera'],
      ['paint', 'cheer'],
    ],
    eyes: ['happy', 'sparkle', 'concentrate', 'love'],
    hats: ['beret', 'flower', 'none', 'cap', 'bow'],
    items: ['book', 'rose', 'none', 'sparkler'],
    props: ['easel', 'butterfly', 'none'],
    motions: ['still', 'pace', 'hover_bob'],
    rotates: ['sway', 'none', 'pendulum'],
    colors: [
      ['#F472B6', '#38BDF8', '#FDE047', '#4ADE80'],
      ['#FFFFFF', '#FDE047', '#C084FC'],
      ['#FB7185', '#34D399', '#FDE047'],
    ],
    symbols: ['🎨', '📸', '✨', '🖌️', '🖼️', '🌈'],
    adjectives: ['Pastel', 'Gallery', 'Studio', 'Candid', 'Portrait', 'Canvas', 'Retro-Cam', 'Masterpiece', 'Colorful', 'Vibrant', 'Sketch', 'Neon', 'Watercolor', 'Focus', 'Polaroid', 'Muse'],
    verbs: ['Brush Stroke', 'Flash Snap', 'Color Splash', 'Easel Pose', 'Filter Check', 'Frame Crop', 'Doodle Hop', 'Palette Mix', 'Shutter Click', 'Exhibition Bow'],
    lines: [
      'Painting happy little pixels~ 🎨',
      'Hold still!! Say cheese!! 📸',
      'Whoa this angle is pure art!!',
      'Adding 100% more sparkle here~',
      'Look at my brand new masterpiece!',
      '*click!* Best candid shot today!',
      'Mixing rainbow palette vibes 🌈',
      'Museum-grade pixel beauty right here!',
    ],
    speedRange: [0, 58],
  },
  {
    category: 'Retro Gaming & Tech',
    poses: [
      ['game', 'sit'],
      ['phone', 'stand'],
      ['cheer', 'hop'],
      ['game', 'hop'],
    ],
    eyes: ['concentrate', 'sparkle', 'wide', 'cool', 'blink'],
    hats: ['cap', 'antenna', 'cat_beanie', 'none', 'headband'],
    items: ['laser', 'none', 'sparkler', 'trophy', 'megaphone'],
    props: ['boombox', 'none', 'chest'],
    motions: ['still', 'vibrating', 'bounce_hop', 'pogo_bounce', 'zigzag'],
    rotates: ['wobble', 'none', 'sway', 'headbang', 'squish_bounce'],
    colors: [
      ['#48E58B', '#38BDF8', '#A855F7'],
      ['#FDE047', '#F43F5E', '#38BDF8'],
      ['#22D3EE', '#A855F7', '#F472B6'],
    ],
    symbols: ['🎮', '👾', '⚡', '🏆', '🕹️', '💾'],
    adjectives: ['8-Bit', 'Arcade', 'Boss-Fight', 'Speedrun', 'Combo', 'Glitch', 'Cyber', 'Overclock', 'Retro', 'Pixel', 'Frame-1', '1-Up', 'Cheat-Code', 'High-Score', 'Turbo', 'Chip'],
    verbs: ['Boss Rush', 'Combo Mash', 'High Score', 'Loot Roll', '1-Up Hop', 'Frame Dodge', 'Respawn Spin', 'Button Tap', 'Power Boost', 'Glitch Dash'],
    lines: [
      'HOLD ON!! Final boss at 1 HP!! 🎮',
      'Just smashed my all-time record!!',
      '8-bit arcade power activated 👾',
      'Checking notifications... wait ping!',
      'Speedrunning across your screen!!',
      'Up Up Down Down Left Right!! 🕹️',
      '999 combo chain unlocked!! ⚡',
      'Save point reached! Keep going!! 💾',
    ],
    speedRange: [0, 110],
  },
  {
    category: 'Party & Celebration',
    poses: [
      ['cheer', 'hop'],
      ['danceA', 'danceB'],
      ['wave', 'cheer'],
      ['music', 'danceA'],
    ],
    eyes: ['love', 'sparkle', 'happy', 'cool', 'wide'],
    hats: ['party_hat', 'crown', 'bow', 'bunny_ears', 'halo'],
    items: ['sparkler', 'megaphone', 'drum', 'lollipop', 'rose', 'mic'],
    props: ['gift', 'balloon', 'boombox', 'none'],
    motions: ['bounce_hop', 'spin_hop', 'pace', 'float_wave', 'pogo_bounce', 'spiral_zoom'],
    rotates: ['flip_spin', 'wobble', 'sway', 'barrel_roll', 'headbang', 'squish_bounce'],
    colors: [
      ['#F43F5E', '#FDE047', '#38BDF8', '#48E58B'],
      ['#C084FC', '#FB7185', '#FACC15'],
      ['#FDE047', '#F472B6', '#FFFFFF'],
    ],
    symbols: ['🎉', '🎈', '🎁', '🥳', '🎊', '🥂'],
    adjectives: ['Confetti', 'Fiesta', 'Birthday', 'Sparkler', 'Carnival', 'Hype', 'Jubilee', 'Festival', 'Surprise', 'Balloon', 'VIP', 'Mega', 'Sparkling', 'Gala', 'Disco', 'Parade'],
    verbs: ['Confetti Pop', 'Balloon Float', 'Drumroll', 'Party Flip', 'Gift Cheer', 'Streamer Toss', 'Firework Jump', 'Cake Dance', 'Hype Spin', 'Fanfare Hop'],
    lines: [
      'PARTY TIME!! Throw confetti!! 🎉',
      'Floating away with my balloon 🎈',
      'Every day is celebration day!! 🥳',
      'Drumroll please!! *ba dum tss* 🥁',
      'Got a surprise sparkle for u!! 🎁',
      'VIP guest list: YOU + ME!! 🎊',
      'Turn up the party playlist!!',
      '10/10 best party on the internet!',
    ],
    speedRange: [45, 145],
  },
  {
    category: 'Vehicles & Speed',
    poses: [
      ['car', undefined],
      ['skateboard', 'hop'],
      ['jetpack', undefined],
      ['surf', 'skateboard'],
    ],
    eyes: ['cool', 'happy', 'wide', 'sparkle', 'concentrate'],
    hats: ['cap', 'headband', 'none', 'horns', 'cowboy'],
    items: ['flag', 'none', 'megaphone'],
    props: ['car', 'skateboard', 'none'],
    motions: ['roam_fast', 'dash', 'figure8', 'zigzag', 'skid_slide', 'boomerang', 'spiral_zoom'],
    rotates: ['tilt_forward', 'none', 'wobble', 'barrel_roll'],
    colors: [
      ['#CBD5E1', '#FDE047', '#38BDF8'],
      ['#F97316', '#FACC15', '#FFFFFF'],
      ['#F43F5E', '#38BDF8', '#FDE047'],
    ],
    symbols: ['🚗', '🛹', '💨', '⚡', '🏁', '🏎️'],
    adjectives: ['Turbo', 'Nitro', 'Drift', 'Highway', 'Grand-Prix', 'Drift-King', 'Supersonic', 'Street', 'Midnight', 'Rocket', 'Rally', 'Neon', 'Apex', 'Redline', 'Overdrive', 'Jet'],
    verbs: ['Drift Turn', 'Turbo Cruise', 'Kickflip', 'Nitro Boost', 'Lap Dash', 'Power Slide', 'Speed Run', 'Burnout Hop', 'Pit Stop', 'Track Zoom'],
    lines: [
      'VROOM VROOM!! Top gear!! 🚗💨',
      'Watch this smooth 2D drift~',
      'Catching serious air on board! 🛹',
      'Zero traffic on this screen!',
      'Speed limit? Never heard of it!',
      'Checkered flag incoming!! 🏁',
      'Nitro button pressed!! HOLD ON ⚡',
      'Cleanest kickflip in the server!',
    ],
    speedRange: [135, 265],
  },
  {
    category: 'Silliness & Comedy',
    poses: [
      ['dizzy', 'hop'],
      ['shy', 'wave'],
      ['box', 'stand'],
      ['danceB', 'fall'],
      ['hop', 'box'],
    ],
    eyes: ['dizzy', 'wide', 'love', 'concentrate', 'left'],
    hats: ['frog_hood', 'bunny_ears', 'horns', 'antenna', 'sleep_cap', 'cowboy'],
    items: ['lollipop', 'watermelon', 'megaphone', 'none', 'drum'],
    props: ['none', 'balloon', 'food'],
    motions: ['moonwalk', 'vibrating', 'spin_hop', 'stealth_creep', 'zigzag', 'pogo_bounce', 'skid_slide', 'boomerang'],
    rotates: ['wobble', 'flip_spin', 'sway', 'squish_bounce', 'barrel_roll', 'headbang'],
    colors: [
      ['#FDE047', '#F472B6', '#4ADE80'],
      ['#38BDF8', '#FB7185', '#FACC15'],
      ['#4ADE80', '#C084FC', '#FDE047'],
    ],
    symbols: ['😜', '🐸', '📦', '🤪', '🍌', '💥'],
    adjectives: ['Goofy', 'Chaos', 'Wobbly', 'Bouncy', 'Gremlin', 'Derpy', 'Silly', 'Tornado', 'Banana', 'Chaotic', 'Noodle', 'Boing', 'Bonkers', 'Squishy', 'Goober', 'Zoomie'],
    verbs: ['Wiggle', 'Boing Flip', 'Frog Hop', 'Goof Dance', 'Tornado Spin', 'Noodle Sway', 'Zoomie Dash', 'Jelly Bounce', 'Gremlin Trot', 'Box Sneak'],
    lines: [
      'Ribbit ribbit!! I am frog now 🐸',
      'No thoughts, head empty, just vibing',
      'Chaotic silly mode activated!! 🤪',
      'Watch me wiggle across the app~',
      'Doing a tiny dramatic spin!!',
      '3 AM zoomies kicked in early!!',
      'Wait... where did my legs go?!',
      'Honk!! Certified silly goose 😜',
    ],
    speedRange: [30, 165],
  },
  {
    category: 'Sweet & Affectionate',
    poses: [
      ['shy', 'hop'],
      ['wave', 'cheer'],
      ['danceA', 'hop'],
      ['butterfly', 'shy'],
    ],
    eyes: ['love', 'happy', 'sparkle', 'blink', 'center'],
    hats: ['halo', 'flower', 'bow', 'bunny_ears', 'sprout'],
    items: ['rose', 'lollipop', 'donut', 'none', 'tea'],
    props: ['gift', 'tea_table', 'butterfly', 'balloon'],
    motions: ['still', 'pace', 'bounce_hop', 'float_wave', 'hover_bob'],
    rotates: ['sway', 'none', 'wobble', 'pendulum', 'squish_bounce'],
    colors: [
      ['#F43F5E', '#FDA4AF', '#FFF1F2'],
      ['#F472B6', '#FDE047', '#FFFFFF'],
      ['#FB7185', '#FDE68A', '#F472B6'],
    ],
    symbols: ['♥', '💖', '🌹', '✨', '💌', '🎀'],
    adjectives: ['Angel', 'Sweetheart', 'Cupid', 'Blush', 'Honey', 'Sugar', 'Dreamy', 'Lovable', 'Angel-Wing', 'Velvet', 'Peach', 'Heartfelt', 'Cuddle', 'Cherry', 'Soft', 'Darling'],
    verbs: ['Heart Send', 'Shy Wave', 'Love Hop', 'Rose Gift', 'Smile Beam', 'Blush Twirl', 'Sweet Sway', 'Hug Dash', 'Ribbon Spin', 'Wink Float'],
    lines: [
      'Sending u 1000 pixel hearts!! ♥',
      'U are my favorite human ever~ 💖',
      'Picked this pixel rose for u! 🌹',
      'Hehe hi!! *shy happy wiggle*',
      'You’re doing great today btw ♥',
      'Special delivery: virtual hug!! 💌',
      'You make the whole screen brighter ✨',
      'Saving my best smile just for u~',
    ],
    speedRange: [0, 82],
  },
  {
    category: 'Hero & Superpower',
    poses: [
      ['hero', 'hop'],
      ['jetpack', 'hero'],
      ['cheer', 'hero'],
      ['march', 'hero'],
    ],
    eyes: ['cool', 'sparkle', 'concentrate', 'wide'],
    hats: ['headband', 'crown', 'horns', 'none', 'halo'],
    items: ['shield', 'laser', 'flag', 'trophy', 'sword'],
    props: ['none', 'boombox'],
    motions: ['dash', 'roam_fast', 'bounce_hop', 'figure8', 'spiral_zoom', 'boomerang'],
    rotates: ['tilt_forward', 'flip_spin', 'none', 'barrel_roll'],
    colors: [
      ['#EF4444', '#FDE047', '#38BDF8'],
      ['#FACC15', '#38BDF8', '#FFFFFF'],
      ['#38BDF8', '#F43F5E', '#FDE047'],
    ],
    symbols: ['🦸', '⚡', '💥', '★', '🛡️', '🔥'],
    adjectives: ['Super', 'Mighty', 'Lightning', 'Justice', 'Mega-Beam', 'Captain', 'Apex', 'Thunder', 'Ultra', 'Phoenix', 'Guardian', 'Sonic', 'Titanium', 'Nova', 'Valor', 'Hyper'],
    verbs: ['Hero Landing', 'Cape Swoop', 'Beam Charge', 'Rescue Dash', 'Sky Patrol', 'Shockwave Hop', 'Power Slam', 'Sonic Loop', 'Shield Charge', 'Victory Pose'],
    lines: [
      'Fear not!! Pixel hero is here!! 🦸',
      'Charging ultimate pixel beam!! ⚡',
      'Patrolling your screen for bugs!',
      'Superhero cape flapping in wind~',
      'Justice never sleeps!! (except naps)',
      'Super landing!! 10/10 form!! 💥',
      'Power level over 100,000!! 🔥',
      'Here to protect good vibes only!',
    ],
    speedRange: [95, 235],
  },
  {
    category: 'Zen & Mindfulness',
    poses: [
      ['meditate', undefined],
      ['butterfly', 'meditate'],
      ['sleep', 'sit'],
      ['stand', 'meditate'],
    ],
    eyes: ['sleep', 'blink', 'happy', 'center'],
    hats: ['halo', 'sprout', 'flower', 'none'],
    items: ['tea', 'lantern', 'none', 'rose'],
    props: ['butterfly', 'campfire', 'none', 'tea_table'],
    motions: ['float_wave', 'still', 'orbit', 'hover_bob'],
    rotates: ['sway', 'none', 'pendulum'],
    colors: [
      ['#A5F3FC', '#BAE6FD', '#C084FC'],
      ['#86EFAC', '#FDE68A', '#FFFFFF'],
      ['#DDD6FE', '#A5F3FC', '#FFFFFF'],
    ],
    symbols: ['🪷', '✨', '☁️', '☯️', '🕊️', '🌙'],
    adjectives: ['Zen', 'Lotus', 'Cloud-Nine', 'Tranquil', 'Aurora', 'Serene', 'Breathe', 'Harmony', 'Inner-Peace', 'Astral', 'Gentle', 'Calm', 'Still', 'Breeze', 'Mindful', 'Celestial'],
    verbs: ['Levitate', 'Deep Breath', 'Lotus Float', 'Aura Glow', 'Cloud Drift', 'Calm Hover', 'Moon Rest', 'Zen Sway', 'Peace Orbit', 'Light Pause'],
    lines: [
      'Inhale pixels... exhale stress~ 🪷',
      'Achieved 100% inner peace ✨',
      'Floating gently on calm thoughts~',
      'Good energy flowing everywhere!',
      'Ommm... everything feels balanced~',
      'Quiet mind, happy tiny feet ☁️',
      'Take a slow sip of water, friend~',
      'Peaceful aura surrounding the screen ✨',
    ],
    speedRange: [0, 44],
  },
  {
    category: 'Festive & Fantasy',
    poses: [
      ['magic', 'cheer'],
      ['danceA', 'danceB'],
      ['wave', 'hop'],
      ['hero', 'magic'],
    ],
    eyes: ['sparkle', 'happy', 'love', 'wide'],
    hats: ['santa', 'viking', 'grad_cap', 'bunny_ears', 'crown', 'halo'],
    items: ['lantern', 'sparkler', 'gem_staff', 'diamond', 'rose'],
    props: ['gift', 'snowman', 'campfire', 'chest', 'balloon'],
    motions: ['bounce_hop', 'pace', 'figure8', 'spin_hop', 'spiral_zoom'],
    rotates: ['flip_spin', 'wobble', 'sway', 'pendulum'],
    colors: [
      ['#FDE047', '#F43F5E', '#48E58B'],
      ['#38BDF8', '#C084FC', '#FDE047'],
      ['#FACC15', '#FB7185', '#FFFFFF'],
    ],
    symbols: ['🎊', '🌟', '🔥', '🔮', '🏮', '✨'],
    adjectives: ['Enchanted', 'Jolly', 'Firefly', 'Lantern', 'Mythic', 'Aurora', 'Festival', 'Dreamland', 'Sparkling', 'Celestial', 'Wonder', 'Fairytale', 'Starlight', 'Fable', 'Solstice', 'Wishing'],
    verbs: ['Lantern Float', 'Wish Dance', 'Star Shower', 'Jolly Flip', 'Dream Parade', 'Firefly Waltz', 'Charm Twirl', 'Moonlight Hop', 'Wonder Spin', 'Sparkle March'],
    lines: [
      'Make a wish upon a pixel star!! 🌟',
      'Lantern festival vibes tonight~ 🏮',
      'Sending magic sparkles your way!',
      'Fairytale adventure begins now~ ✨',
      'Every step leaves stardust!!',
      'Fireflies dancing all around us!',
      'Secret legend of the pixel kingdom~',
      'Wishing u the luckiest day ever!!',
    ],
    speedRange: [45, 135],
  },
  {
    category: 'Acrobat & Circus',
    poses: [
      ['hop', 'danceA'],
      ['cheer', 'danceB'],
      ['fall', 'hop'],
      ['skateboard', 'cheer'],
    ],
    eyes: ['wide', 'sparkle', 'happy', 'cool'],
    hats: ['top_hat', 'party_hat', 'bow', 'horns', 'bunny_ears'],
    items: ['flag', 'sparkler', 'drum', 'lollipop', 'megaphone'],
    props: ['balloon', 'skateboard', 'none'],
    motions: ['spin_hop', 'bounce_hop', 'zigzag', 'figure8', 'pogo_bounce', 'boomerang'],
    rotates: ['flip_spin', 'wobble', 'tilt_forward', 'barrel_roll', 'squish_bounce'],
    colors: [
      ['#F43F5E', '#FDE047', '#38BDF8', '#FFFFFF'],
      ['#FB923C', '#C084FC', '#48E58B'],
      ['#FDE047', '#F43F5E', '#FFFFFF'],
    ],
    symbols: ['🎪', '🤸', '⭐', '🎈', '🎭', '✨'],
    adjectives: ['Acrobat', 'Trapeze', 'Ringmaster', 'Bouncy', 'Somersault', 'Flip-Master', 'Juggler', 'Dizzy-Flip', 'Gravity-Defying', 'Spotlight', 'Grand', 'Showtime', 'Big-Top', 'Cannonball', 'Vault', 'Pogo'],
    verbs: ['Triple Flip', 'High Jump', 'Cartwheel', 'Tightrope', 'Encore Hop', 'Ring Leap', 'Pogo Vault', 'Aerial Spin', 'Stage Dive', 'Balance Bow'],
    lines: [
      'Ta-da!! Stuck the landing!! 🎪',
      'Watch a quadruple pixel flip!! 🤸',
      'Step right up for the best show!',
      'Zero net needed!! (maybe a soft pad)',
      'Bounce level: MAXIMUM!! ⭐',
      'Ladies & gentlepixels, behold!!',
      'Look ma!! No hands flip!! 🎈',
      '10.0 from every judge!!',
    ],
    speedRange: [65, 180],
  },
  {
    category: 'Academic & Bookworm',
    poses: [
      ['read', 'sit'],
      ['coffee', 'read'],
      ['wave', 'stand'],
      ['meditate', 'read'],
    ],
    eyes: ['concentrate', 'sparkle', 'happy', 'blink', 'wide'],
    hats: ['grad_cap', 'beret', 'none', 'cat_beanie'],
    items: ['book', 'tea', 'lantern', 'none'],
    props: ['tea_table', 'none', 'easel'],
    motions: ['still', 'pace', 'patrol_box'],
    rotates: ['none', 'sway', 'pendulum'],
    colors: [
      ['#FACC15', '#38BDF8', '#FFFFFF'],
      ['#818CF8', '#FDE68A', '#CBD5E1'],
      ['#34D399', '#FDE047', '#FFFFFF'],
    ],
    symbols: ['📚', '🎓', '💡', '✏️', '🔬', '📝'],
    adjectives: ['Scholar', 'Genius', 'Library', 'Honor-Roll', 'Eureka', 'Professor', 'Trivia', 'Brainiac', 'Quiz', 'Study-Break', 'Midnight', 'Wise', 'Dean-List', 'Lore', 'Thesis', 'Bright'],
    verbs: ['Page Flip', 'Eureka Hop', 'Study Vibe', 'Quiz Cheer', 'Note Jot', 'Book Balance', 'Library Walk', 'Brainstorm', 'Aha Spin', 'Honor Bow'],
    lines: [
      'Wait... I just had a genius idea 💡',
      'Studying quantum pixel physics 📚',
      'Graduated top of pixel academy! 🎓',
      'Did u know? Pixels never get tired!',
      'Reading lore from chapter 99~',
      'Taking super neat highlight notes ✏️',
      'Fun fact: ur doing amazing today!',
      'Thesis title: Why Snacks Are Essential',
    ],
    speedRange: [0, 50],
  },
  {
    category: 'Weather & Seasons',
    poses: [
      ['umbrella', 'walkA'],
      ['butterfly', 'stand'],
      ['hop', 'umbrella'],
      ['walkB', 'umbrella'],
    ],
    eyes: ['happy', 'wide', 'sparkle', 'love'],
    hats: ['frog_hood', 'sprout', 'none', 'flower'],
    items: ['watering_can', 'lantern', 'none', 'rose'],
    props: ['umbrella', 'snowman', 'butterfly', 'none'],
    motions: ['pace', 'float_wave', 'bounce_hop', 'hover_bob'],
    rotates: ['sway', 'wobble', 'none', 'pendulum'],
    colors: [
      ['#38BDF8', '#BAE6FD', '#FFFFFF'],
      ['#F59E0B', '#EF4444', '#FDE047'],
      ['#86EFAC', '#38BDF8', '#FDE047'],
    ],
    symbols: ['☂️', '🌈', '🍂', '🌩️', '🌦️', '💨'],
    adjectives: ['Rainbow', 'Drizzle', 'Autumn', 'Monsoon', 'Thunder', 'Breeze', 'Sunshower', 'Misty', 'Golden-Leaf', 'Cloudburst', 'Puddle', 'Spring-Rain', 'Dewy', 'Forecast', 'Crisp', 'Gust'],
    verbs: ['Puddle Splash', 'Wind Glide', 'Rain Dance', 'Storm Watch', 'Rainbow Hop', 'Leaf Chase', 'Umbrella Twirl', 'Cloud Float', 'Breeze Step', 'Drizzle Vibe'],
    lines: [
      'Splashing in pixel puddles~ ☂️',
      'Look!! A rainbow after the rain 🌈',
      'Windy today! Hold onto my umbrella!',
      'Autumn leaves falling everywhere 🍂',
      'Rainy days are the coziest!!',
      '100% chance of cute sparkles today!',
      'Jumping straight into the puddle~',
      'Smells like fresh rain on grass 🌦️',
    ],
    speedRange: [40, 125],
  },
  // --- 6 NEW CURATED THEMES (Total 30 themes!) ---
  {
    category: 'Cyberpunk & Neon Rave',
    poses: [
      ['danceA', 'game'],
      ['jetpack', 'danceB'],
      ['music', 'hero'],
      ['ninja', 'danceA'],
    ],
    eyes: ['cool', 'sparkle', 'concentrate', 'wide'],
    hats: ['antenna', 'headband', 'cap', 'horns', 'none'],
    items: ['laser', 'mic', 'katana', 'sparkler'],
    props: ['boombox', 'car', 'none'],
    motions: ['zigzag', 'dash', 'vibrating', 'skid_slide', 'roam_fast', 'spiral_zoom'],
    rotates: ['headbang', 'tilt_forward', 'flip_spin', 'wobble'],
    colors: [
      ['#22D3EE', '#F472B6', '#A855F7'],
      ['#48E58B', '#22D3EE', '#FDE047'],
      ['#F43F5E', '#38BDF8', '#FFFFFF'],
    ],
    symbols: ['⚡', '🕶️', '💠', '🔊', '🤖', '🟣'],
    adjectives: ['Cyber', 'Synthwave', 'Neon', 'Holo', 'Matrix', 'Laser', 'Volt', 'Protocol', 'Chrome', 'Binary', 'Rave', 'Circuit', 'Glitch-Core', 'Digital', 'Photon', 'Hyper'],
    verbs: ['Laser Rave', 'Glitch Step', 'Cyber Drift', 'Neon Pulse', 'Volt Hop', 'Beat Sync', 'Holo Spin', 'Bass Drop', 'Chrome Dash', 'Circuit Bounce'],
    lines: [
      'Entering cyber-pixel overdrive! ⚡',
      'Neon bassline synced to heartbeat!',
      'Downloading extra dance moves... 100%',
      'Glitch? No, that was stylish!! 🕶️',
      'Cyberpunk rave on your desktop 🔊',
      'Overclocked cuteness sensors active!',
      'Laser beams and pixel dreams 💠',
      'System alert: maximum groove detected!',
    ],
    speedRange: [85, 220],
  },
  {
    category: 'Cozy Spa & Onsen',
    poses: [
      ['meditate', 'sleep'],
      ['coffee', 'sit'],
      ['sleep', 'stand'],
      ['shy', 'meditate'],
    ],
    eyes: ['sleep', 'happy', 'blink', 'love'],
    hats: ['flower', 'sprout', 'halo', 'sleep_cap', 'none'],
    items: ['tea', 'rose', 'none', 'lantern'],
    props: ['tea_table', 'campfire', 'none'],
    motions: ['still', 'hover_bob', 'float_wave'],
    rotates: ['sway', 'none', 'squish_bounce'],
    colors: [
      ['#BAE6FD', '#FFFFFF', '#FDE68A'],
      ['#FDA4AF', '#E2E8F0', '#86EFAC'],
    ],
    symbols: ['♨️', '🫧', '🍵', '🌸', '✨', '🤍'],
    adjectives: ['Onsen', 'Steam', 'Blossom', 'Soothing', 'Warm-Towel', 'Bubble', 'Bamboo', 'Silk', 'Velvet', 'Quiet-Spring', 'Matcha', 'Herbal', 'Fluffy', 'Spa', 'Restful', 'Serene'],
    verbs: ['Steam Soak', 'Bubble Float', 'Tea Pause', 'Warm Nap', 'Towel Tuck', 'Relax Sway', 'Deep Rest', 'Petal Soak', 'Slow Breathe', 'Zen Melt'],
    lines: [
      'Ahhhh~ warm pixel spring vibes ♨️',
      'Bubbles and green tea forever 🍵',
      'Do not disturb... spa hour active!',
      'Melting into maximum coziness 🫧',
      'Stress level officially 0% right now~',
      'Smells like jasmine & warm rain 🌸',
      'Recharging full HP via chillness!',
      'Soaking away all Monday energy~',
    ],
    speedRange: [0, 36],
  },
  {
    category: 'Bakery & Boba Cafe',
    poses: [
      ['cook', 'cheer'],
      ['eat', 'hop'],
      ['coffee', 'eat'],
      ['wave', 'cook'],
    ],
    eyes: ['love', 'sparkle', 'happy', 'wide'],
    hats: ['chef_hat', 'bow', 'beret', 'cat_beanie', 'flower'],
    items: ['donut', 'icecream', 'lollipop', 'tea', 'watermelon'],
    props: ['food', 'tea_table', 'gift'],
    motions: ['still', 'bounce_hop', 'pace', 'pogo_bounce'],
    rotates: ['squish_bounce', 'wobble', 'sway'],
    colors: [
      ['#F9A8D4', '#FDE68A', '#FFFFFF'],
      ['#FDBA74', '#FEF08A', '#FDA4AF'],
    ],
    symbols: ['🧋', '🥐', '🍓', '🧁', '🍩', '🍮'],
    adjectives: ['Boba', 'Strawberry', 'Croissant', 'Matcha', 'Mochi', 'Brioche', 'Taro', 'Sprinkle', 'Honeycomb', 'Creamy', 'Macaron', 'Custard', 'Sweet-Shop', 'Whipped', 'Frosted', 'Toasty'],
    verbs: ['Boba Shake', 'Pastry Whisk', 'Icing Twirl', 'Mochi Squish', 'Sprinkle Toss', 'Sweet Hop', 'Tray Serve', 'Oven Peek', 'Sugar Bounce', 'Cream Swirl'],
    lines: [
      'Fresh brown sugar boba ready!! 🧋',
      'Croissant batch #1000 out of oven 🥐',
      'Extra whipped cream? ALWAYS!! 🧁',
      'Squishy like warm strawberry mochi~',
      'Opening the cutest pixel bakery!',
      'Try this frosted pixel donut 🍩',
      'Sweetness meter completely broken!!',
      'Who ordered the jumbo boba tea?!',
    ],
    speedRange: [0, 95],
  },
  {
    category: 'Spooky & Midnight Magic',
    poses: [
      ['magic', 'ninja'],
      ['box', 'shy'],
      ['fall', 'hop'],
      ['danceA', 'magic'],
    ],
    eyes: ['wide', 'sparkle', 'dizzy', 'cool'],
    hats: ['horns', 'top_hat', 'halo', 'none', 'cat_beanie'],
    items: ['lantern', 'broom', 'gem_staff', 'none', 'diamond'],
    props: ['campfire', 'chest', 'none', 'balloon'],
    motions: ['float_wave', 'stealth_creep', 'orbit', 'figure8', 'hover_bob', 'boomerang'],
    rotates: ['sway', 'wobble', 'pendulum', 'barrel_roll'],
    colors: [
      ['#A855F7', '#F97316', '#4ADE80'],
      ['#C084FC', '#1E293B', '#FDE047'],
    ],
    symbols: ['🎃', '👻', '🦇', '🕯️', '🔮', '🕷️'],
    adjectives: ['Spooky', 'Phantom', 'Midnight', 'Pumpkin', 'Moonbeam', 'Cobweb', 'Haunted', 'Potion', 'Lantern', 'Eerie', 'Broomstick', 'Shadow', 'Trick-Treat', 'Cauldron', 'Bat-Wing', 'Velvet'],
    verbs: ['Boo Float', 'Broom Glide', 'Lantern Sway', 'Spook Hop', 'Cauldron Stir', 'Ghost Peek', 'Midnight Twirl', 'Candy Hunt', 'Spell Drift', 'Shadow Dance'],
    lines: [
      'Booo!! Did I scare u a tiny bit? 👻',
      'Trick or pixel treats please!! 🎃',
      'Broomstick flying license renewed!',
      'Midnight lantern patrol starting~ 🕯️',
      'Not actually scary, just super cute!',
      'Brewing glowing neon fizz potions!',
      'Friendly neighborhood pixel ghost~',
      '100% spooky, 200% adorable!! 🦇',
    ],
    speedRange: [35, 130],
  },
  {
    category: 'Cosmic DJ & Synthwave',
    poses: [
      ['music', 'danceA'],
      ['danceB', 'music'],
      ['cheer', 'music'],
      ['surf', 'danceA'],
    ],
    eyes: ['cool', 'sparkle', 'happy', 'love'],
    hats: ['cap', 'cat_beanie', 'crown', 'antenna', 'none'],
    items: ['mic', 'guitar', 'drum', 'sparkler'],
    props: ['boombox', 'none', 'surfboard'],
    motions: ['moonwalk', 'bounce_hop', 'pace', 'skid_slide', 'spin_hop', 'pogo_bounce'],
    rotates: ['headbang', 'sway', 'flip_spin', 'squish_bounce'],
    colors: [
      ['#F472B6', '#38BDF8', '#FACC15'],
      ['#818CF8', '#22D3EE', '#F43F5E'],
    ],
    symbols: ['🎧', '🎛️', '🎶', '🪩', '✨', '🔊'],
    adjectives: ['DJ', 'Synth', 'Bassline', 'Vinyl', 'Turntable', 'Disco-Ball', 'Stereo', 'Acoustic', 'Remix', 'Lo-Fi', 'Tempo', 'Subwoofer', 'Beatmaker', 'Pulse', 'Echo', 'Laser-Mix'],
    verbs: ['Deck Scratch', 'Beat Drop', 'Tempo Bounce', 'Headbang Vibe', 'Vinyl Spin', 'Chorus Groove', 'Bass Jump', 'Synth Glide', 'Encore Mix', 'Stage Slide'],
    lines: [
      'DJ Pixel spinning live tracks!! 🎧',
      'Wait for the bass drop... BOOM!! 🔊',
      'Scratching golden pixel vinyls~ 🎛️',
      'Disco ball activated on screen!! 🪩',
      'This beat has zero skips!! 🎶',
      'Headbanging in 60 frames per sec!',
      'Request your favorite track anytime!',
      'Club Pixel never closes!! ✨',
    ],
    speedRange: [45, 145],
  },
  {
    category: 'Forest Explorer & Camper',
    poses: [
      ['walkA', 'walkB'],
      ['butterfly', 'cheer'],
      ['coffee', 'sit'],
      ['umbrella', 'walkA'],
    ],
    eyes: ['sparkle', 'happy', 'wide', 'concentrate'],
    hats: ['cowboy', 'frog_hood', 'sprout', 'cap', 'none'],
    items: ['fishing_rod', 'lantern', 'watering_can', 'flag', 'book'],
    props: ['campfire', 'butterfly', 'none', 'tea_table'],
    motions: ['pace', 'patrol_box', 'figure8', 'bounce_hop', 'stealth_creep'],
    rotates: ['sway', 'none', 'wobble', 'pendulum'],
    colors: [
      ['#4ADE80', '#F59E0B', '#FDE047'],
      ['#22C55E', '#BAE6FD', '#FB923C'],
    ],
    symbols: ['🏕️', '🌲', '🔥', '🧭', '🍄', '🎣'],
    adjectives: ['Pinecone', 'Trailblazer', 'Campfire', 'Wildwood', 'Compass', 'Acorn', 'Starlight', 'Timber', 'Riverbank', 'Ranger', 'Mushroom', 'Lantern', 'Summit', 'Scout', 'Canyon', 'Moss-Trail'],
    verbs: ['Trail Hike', 'Campfire Roast', 'Fish Cast', 'Compass Check', 'Log Hop', 'Tent Pitch', 'Owl Listen', 'River Cross', 'Scout March', 'Smore Toast'],
    lines: [
      'Toasting pixel marshmallows!! 🔥',
      'Gone fishin’ in the taskbar~ 🎣',
      'Trail map says adventure is ahead! 🧭',
      'Found shiny forest mushrooms 🍄',
      'Best camping spot in the browser 🏕️',
      'Hear those cozy forest crickets? 🌲',
      'Ranger pixel checking the woods!',
      'Nothing beats campfire stories~ ✨',
    ],
    speedRange: [35, 120],
  },
];

// 30 themes * 4,000 curated procedural combinations each = 120,000 distinct animations!
export const TOTAL_ANIMATIONS_COUNT = 120_000;
const PER_THEME_COUNT = TOTAL_ANIMATIONS_COUNT / THEME_BLUEPRINTS.length; // 4000

const HALF_BITS = 9;
const HALF_MASK = (1 << HALF_BITS) - 1; // 511 (18-bit domain = 262,144 >= 120,000)

function feistel18(val: number, seed: number): number {
  let left = (val >>> HALF_BITS) & HALF_MASK;
  let right = val & HALF_MASK;
  for (let round = 0; round < 4; round++) {
    const rk = ((seed >>> ((round * 7) % 17)) ^ (round * 0x9e37 + 0x51)) & HALF_MASK;
    let f = (right ^ rk) >>> 0;
    f = Math.imul(f ^ (f >>> 4), 0x45d9f3b) >>> 0;
    f = (f ^ (f >>> 7)) >>> 0;
    const nextRight = left ^ (f & HALF_MASK);
    left = right;
    right = nextRight;
  }
  return ((left << HALF_BITS) | right) >>> 0;
}

function permuteIndex(index: number, total: number, seed: number): number {
  let v = index;
  do {
    v = feistel18(v, seed);
  } while (v >= total);
  return v;
}

export function getBuddyAnimationByIndex(index: number): BuddyAnimationSpec {
  const safeIndex =
    ((Math.floor(index) % TOTAL_ANIMATIONS_COUNT) + TOTAL_ANIMATIONS_COUNT) %
    TOTAL_ANIMATIONS_COUNT;

  const themeIdx = safeIndex % THEME_BLUEPRINTS.length;
  const localIdx = Math.floor(safeIndex / THEME_BLUEPRINTS.length); // 0..3999
  const theme = THEME_BLUEPRINTS[themeIdx];

  // Golden-ratio avalanche mix so every localIdx picks a completely fresh choreography
  const mix1 = Math.imul(localIdx + 1, 2654435761) >>> 0;
  const mix2 = Math.imul(safeIndex + 17, 2246822519) >>> 0;

  const posePair = theme.poses[(localIdx + (mix1 & 7)) % theme.poses.length];
  const eyePose = theme.eyes[(localIdx * 3 + ((mix1 >>> 3) & 7)) % theme.eyes.length];
  const hat = theme.hats[(localIdx * 5 + ((mix1 >>> 6) & 7)) % theme.hats.length];
  const heldItem = theme.items[(localIdx * 7 + ((mix1 >>> 9) & 7)) % theme.items.length];
  const companionProp =
    theme.props[(localIdx * 11 + ((mix1 >>> 12) & 7)) % theme.props.length];
  const motion =
    theme.motions[(localIdx * 13 + ((mix1 >>> 15) & 7)) % theme.motions.length];
  const rotate =
    theme.rotates[(localIdx * 17 + ((mix1 >>> 18) & 7)) % theme.rotates.length];

  const particleColors = theme.colors[(localIdx + (mix2 & 3)) % theme.colors.length];
  const floatingSymbol =
    theme.symbols[(localIdx * 3 + ((mix2 >>> 4) & 7)) % theme.symbols.length];

  const adj = theme.adjectives[localIdx % theme.adjectives.length];
  const verb =
    theme.verbs[
      Math.floor(localIdx / theme.adjectives.length) % theme.verbs.length
    ];
  const mod =
    STYLE_MODIFIERS[
      Math.floor(localIdx / (theme.adjectives.length * theme.verbs.length)) %
        STYLE_MODIFIERS.length
    ];
  const tier = Math.floor(
    localIdx /
      (theme.adjectives.length * theme.verbs.length * STYLE_MODIFIERS.length)
  );
  const name =
    localIdx < theme.adjectives.length * theme.verbs.length
      ? `${adj} ${verb}`
      : tier > 0
      ? `${mod} ${adj} ${verb} #${tier + 1}`
      : `${mod} ${adj} ${verb}`;

  const line = theme.lines[(localIdx * 5 + ((mix2 >>> 8) & 15)) % theme.lines.length];

  const [minSpd, maxSpd] = theme.speedRange;
  const spdStep = (localIdx % 11) / 10;
  const speed =
    motion === 'still'
      ? 0
      : Math.round(minSpd + spdStep * Math.max(0, maxSpd - minSpd));

  const durationMs = 2800 + (localIdx % 9) * 350;
  const particleRate =
    motion === 'roam_fast' ||
    motion === 'spiral_zoom' ||
    motion === 'dash' ||
    rotate === 'flip_spin' ||
    rotate === 'barrel_roll'
      ? 0.28
      : 0.14;

  return {
    id: `anim_${String(safeIndex + 1).padStart(6, '0')}`,
    name,
    category: theme.category,
    pose: posePair[0],
    poseAlt: posePair[1],
    eyePose,
    hat,
    heldItem,
    companionProp,
    motion,
    rotate,
    speed,
    durationMs,
    particleColors,
    particleRate,
    floatingSymbol,
    line,
  };
}

// Lightweight preview sample (keeps bundle memory tiny while 120,000+ animations run via O(1) deck)
export const BUDDY_ANIMATIONS_SAMPLE: BuddyAnimationSpec[] = Array.from(
  { length: Math.min(300, PER_THEME_COUNT * THEME_BLUEPRINTS.length) },
  (_, idx) => getBuddyAnimationByIndex(idx)
);

/**
 * O(1) Memory & O(1) Storage Non-Repeating Permutation Deck using a 4-round
 * cycle-walking Feistel bijection. Supports 120,000+ unique non-repeating
 * items across page refreshes with ~60 bytes of localStorage.
 */
export class IndexedNoRepeatDeck<T> {
  private total: number;
  private getItem: (index: number) => T;
  private seed = 1;
  private cursor = 0;
  private storageKey?: string;

  constructor(
    total: number,
    getItem: (index: number) => T,
    storageKey?: string
  ) {
    this.total = Math.max(1, total);
    this.getItem = getItem;
    this.storageKey = storageKey;
    if (!this.loadFromStorage()) {
      this.reshuffle();
    }
  }

  private loadFromStorage(): boolean {
    if (!this.storageKey || typeof window === 'undefined') return false;
    try {
      const raw = window.localStorage.getItem(this.storageKey);
      if (!raw) return false;
      const parsed = JSON.parse(raw) as {
        total?: number;
        seed?: number;
        cursor?: number;
      };
      if (
        parsed &&
        parsed.total === this.total &&
        typeof parsed.seed === 'number' &&
        Number.isFinite(parsed.seed) &&
        typeof parsed.cursor === 'number' &&
        parsed.cursor >= 0 &&
        parsed.cursor < this.total
      ) {
        this.seed = parsed.seed >>> 0;
        this.cursor = parsed.cursor;
        return true;
      }
    } catch {
      // Ignore storage errors
    }
    return false;
  }

  private saveToStorage(): void {
    if (!this.storageKey || typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(
        this.storageKey,
        JSON.stringify({
          total: this.total,
          seed: this.seed,
          cursor: this.cursor,
        })
      );
    } catch {
      // Ignore quota / privacy mode errors
    }
  }

  private reshuffle(): void {
    this.seed = Math.floor(Math.random() * 0x7fffffff) + 1;
    this.cursor = 0;
    this.saveToStorage();
  }

  next(): T {
    if (this.cursor >= this.total) {
      this.reshuffle();
    }
    const permutedIdx = permuteIndex(this.cursor, this.total, this.seed);
    this.cursor += 1;
    this.saveToStorage();
    return this.getItem(permutedIdx);
  }
}

export class NoRepeatDeck<T> {
  private pool: T[];
  private order: number[] = [];
  private cursor = 0;
  private storageKey?: string;

  constructor(items: T[], storageKey?: string) {
    this.pool = items;
    this.storageKey = storageKey;
    if (!this.loadFromStorage()) {
      this.reshuffle();
    }
  }

  private loadFromStorage(): boolean {
    if (!this.storageKey || typeof window === 'undefined') return false;
    try {
      const raw = window.localStorage.getItem(this.storageKey);
      if (!raw) return false;
      const parsed = JSON.parse(raw) as {
        len?: number;
        cursor?: number;
        order?: number[];
      };
      if (
        parsed &&
        parsed.len === this.pool.length &&
        Array.isArray(parsed.order) &&
        parsed.order.length === this.pool.length &&
        typeof parsed.cursor === 'number' &&
        parsed.cursor >= 0 &&
        parsed.cursor < this.pool.length
      ) {
        this.order = parsed.order;
        this.cursor = parsed.cursor;
        return true;
      }
    } catch {
      // Ignore storage errors
    }
    return false;
  }

  private saveToStorage(): void {
    if (!this.storageKey || typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(
        this.storageKey,
        JSON.stringify({
          len: this.pool.length,
          cursor: this.cursor,
          order: this.order,
        })
      );
    } catch {
      // Ignore quota / privacy mode errors
    }
  }

  private reshuffle(): void {
    this.order = Array.from({ length: this.pool.length }, (_, i) => i);
    for (let i = this.order.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = this.order[i];
      this.order[i] = this.order[j];
      this.order[j] = tmp;
    }
    this.cursor = 0;
    this.saveToStorage();
  }

  next(): T {
    if (this.pool.length === 0) {
      throw new Error('Deck is empty');
    }
    if (this.cursor >= this.order.length) {
      this.reshuffle();
    }
    const item = this.pool[this.order[this.cursor]];
    this.cursor += 1;
    this.saveToStorage();
    return item;
  }
}
