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
  | 'vibrating';

export type AnimationRotateKind =
  | 'none'
  | 'sway'
  | 'flip_spin'
  | 'wobble'
  | 'tilt_forward';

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

const THEME_BLUEPRINTS: ThemeBlueprint[] = [
  {
    category: 'Pop Idol & Dance',
    poses: [
      ['danceA', 'danceB'],
      ['music', 'hop'],
      ['cheer', 'danceA'],
      ['wave', 'danceB'],
      ['hop', 'cheer'],
    ],
    eyes: ['happy', 'sparkle', 'cool', 'love'],
    hats: ['bow', 'party_hat', 'cat_beanie', 'crown', 'flower'],
    items: ['mic', 'guitar', 'sparkler', 'drum'],
    props: ['boombox', 'none', 'boombox', 'none'],
    motions: ['pace', 'bounce_hop', 'moonwalk', 'spin_hop', 'still'],
    rotates: ['sway', 'wobble', 'flip_spin', 'none'],
    colors: [
      ['#F472B6', '#38BDF8', '#FDE047'],
      ['#C084FC', '#FB7185', '#FFFFFF'],
    ],
    symbols: ['♪', '♫', '★', '✨'],
    adjectives: ['Neon', 'Disco', 'Idol', 'Starlight', 'Groovy', 'Popstar', 'Encore', 'Remix', 'Funky', 'Glitter', 'Velvet', 'Hyper'],
    verbs: ['Moonwalk', 'Freestyle', 'Stage Spin', 'Beat Drop', 'Chorus Hop'],
    lines: [
      'Encore!! Hit the spotlight! ♫',
      'Watch my signature idol spin ♪',
      'Turn the bass ALL the way up!',
      'Concert mode: 100% locked in!',
      'Dancing like nobody’s watching~',
    ],
    speedRange: [65, 130],
  },
  {
    category: 'Magic & Wizardry',
    poses: [
      ['magic', 'hop'],
      ['meditate', 'magic'],
      ['wave', 'magic'],
      ['read', 'magic'],
    ],
    eyes: ['sparkle', 'concentrate', 'wide', 'happy'],
    hats: ['none', 'halo', 'crown', 'flower', 'antenna'],
    items: ['gem_staff', 'broom', 'lantern', 'book', 'diamond'],
    props: ['none', 'butterfly', 'gift', 'chest'],
    motions: ['float_wave', 'orbit', 'still', 'figure8'],
    rotates: ['sway', 'none', 'wobble'],
    colors: [
      ['#C084FC', '#38BDF8', '#FDE047'],
      ['#A855F7', '#F472B6', '#BAE6FD'],
    ],
    symbols: ['✨', '✦', '🔮', '★'],
    adjectives: ['Arcane', 'Astral', 'Mystic', 'Moonlit', 'Starry', 'Crystal', 'Enchanted', 'Potion', 'Rune', 'Prism', 'Lunar', 'Cosmic'],
    verbs: ['Levitation', 'Sparkle Spell', 'Charm Cast', 'Wand Twirl', 'Portal Hop'],
    lines: [
      'Abracadabra!! Pixel sparkles! ✨',
      'Casting a good luck spell on u~',
      'Levitation practice going great!',
      'Oops turned my snack into stars!',
      'Ancient pixel magic awakened! ✦',
    ],
    speedRange: [45, 95],
  },
  {
    category: 'Space & Sci-Fi',
    poses: [
      ['jetpack', 'astro'],
      ['astro', 'hop'],
      ['wave', 'astro'],
      ['meditate', 'astro'],
    ],
    eyes: ['cool', 'sparkle', 'wide', 'concentrate'],
    hats: ['astro_helmet', 'antenna', 'cap', 'none'],
    items: ['laser', 'diamond', 'flag', 'sparkler'],
    props: ['none', 'balloon'],
    motions: ['roam_fast', 'float_wave', 'figure8', 'orbit', 'dash'],
    rotates: ['tilt_forward', 'flip_spin', 'sway'],
    colors: [
      ['#38BDF8', '#FDE047', '#F97316'],
      ['#48E58B', '#38BDF8', '#FFFFFF'],
    ],
    symbols: ['🚀', '🛸', '★', '⚡'],
    adjectives: ['Galactic', 'Hyper', 'Orbital', 'Turbo', 'Zero-G', 'Nebula', 'Quantum', 'Comet', 'Starship', 'Nova', 'Meteor', 'Plasma'],
    verbs: ['Warp Dash', 'Spacewalk', 'Thruster Boost', 'Moon Bounce', 'Laser Patrol'],
    lines: [
      'Houston, pixel buddy has liftoff 🚀',
      'Floating in zero gravity~ wheee!',
      'Scanning screen for alien snacks!',
      'Hyperdrive thrusters engaged!!',
      'One small hop for pixelkind~',
    ],
    speedRange: [110, 245],
  },
  {
    category: 'Ninja & Stealth',
    poses: [
      ['ninja', 'walkA'],
      ['box', 'hop'],
      ['ninja', 'hop'],
      ['hero', 'ninja'],
    ],
    eyes: ['concentrate', 'cool', 'wide', 'left'],
    hats: ['headband', 'none', 'cat_beanie'],
    items: ['katana', 'none', 'lantern', 'flag'],
    props: ['none', 'butterfly'],
    motions: ['dash', 'stealth_creep', 'zigzag', 'roam_fast'],
    rotates: ['tilt_forward', 'flip_spin', 'none'],
    colors: [
      ['#94A3B8', '#CBD5E1', '#F43F5E'],
      ['#38BDF8', '#E2E8F0', '#1E293B'],
    ],
    symbols: ['💨', '🥷', '⚡', '✦'],
    adjectives: ['Shadow', 'Silent', 'Swift', 'Phantom', 'Midnight', 'Crimson', 'Mist', 'Stealth', 'Flash', 'Wind', 'Shinobi', 'Vortex'],
    verbs: ['Shadow Dash', 'Box Sneak', 'Roof Leap', 'Smoke Vanish', 'Katana Kata'],
    lines: [
      'Now u see me... now u dont! 🥷',
      'Silent pixel footsteps~ shhh!',
      'Nobody suspects a cardboard box!',
      'Training at warp ninja speed!!',
      'Ninja vanish! *poof* 💨',
    ],
    speedRange: [55, 220],
  },
  {
    category: 'Cozy Cafe & Chill',
    poses: [
      ['coffee', 'sit'],
      ['read', 'sit'],
      ['phone', 'sit'],
      ['sleep', 'sit'],
    ],
    eyes: ['happy', 'blink', 'sleep', 'center'],
    hats: ['beret', 'cat_beanie', 'sleep_cap', 'flower', 'none'],
    items: ['tea', 'book', 'donut', 'none'],
    props: ['tea_table', 'campfire', 'none'],
    motions: ['still', 'pace'],
    rotates: ['sway', 'none'],
    colors: [
      ['#FDE68A', '#CBD5E1', '#F59E0B'],
      ['#E2E8F0', '#FDA4AF', '#818CF8'],
    ],
    symbols: ['☕', '📖', '💭', '♥'],
    adjectives: ['Cozy', 'Warm', 'Rainy-Day', 'Vanilla', 'Matcha', 'Lo-Fi', 'Velvet', 'Quiet', 'Lazy', 'Sunday', 'Honey', 'Toast'],
    verbs: ['Latte Sip', 'Book Nook', 'Tea Time', 'Window Gaze', 'Cloud Watch'],
    lines: [
      'Cozy lo-fi coffee break~ ☕',
      'Reading my favorite pixel novel!',
      'Slow peaceful vibes only today~',
      'Wait, this tea tastes amazing!',
      'Recharging cozy pixel energy...',
    ],
    speedRange: [0, 42],
  },
  {
    category: 'Foodie & Chef',
    poses: [
      ['cook', 'hop'],
      ['eat', 'sit'],
      ['cheer', 'eat'],
    ],
    eyes: ['sparkle', 'happy', 'love', 'concentrate'],
    hats: ['chef_hat', 'none', 'crown', 'sprout'],
    items: ['donut', 'icecream', 'lollipop', 'watermelon', 'none'],
    props: ['food', 'tea_table', 'campfire'],
    motions: ['still', 'bounce_hop', 'pace'],
    rotates: ['wobble', 'sway', 'none'],
    colors: [
      ['#F59E0B', '#FDE047', '#FB7185'],
      ['#FFFFFF', '#FDE047', '#34D399'],
    ],
    symbols: ['🍳', '🍩', '🍕', '♥'],
    adjectives: ['Golden', 'Sweet', 'Masterchef', 'Caramel', 'Crispy', 'Midnight', 'Spicy', 'Gourmet', 'Yummy', 'Fluffy', 'Sugar', 'Boba'],
    verbs: ['Pancake Flip', 'Snack Raid', 'Treat Dance', 'Sugar Rush', 'Feast Time'],
    lines: [
      'Pancake masterchef coming thru! 🍳',
      'Did someone say extra dessert?!',
      'Best snack on the whole screen~',
      'Zero calories in pixel food!! 🍩',
      'Cooking up 5-star pixels right now!',
    ],
    speedRange: [0, 80],
  },
  {
    category: 'Beach & Summer',
    poses: [
      ['surf', 'hop'],
      ['umbrella', 'walkA'],
      ['danceA', 'danceB'],
      ['sit', 'wave'],
    ],
    eyes: ['cool', 'happy', 'sparkle', 'love'],
    hats: ['cap', 'flower', 'cowboy', 'none'],
    items: ['watermelon', 'icecream', 'lollipop', 'none'],
    props: ['surfboard', 'umbrella', 'balloon'],
    motions: ['float_wave', 'roam_fast', 'zigzag', 'pace'],
    rotates: ['sway', 'tilt_forward', 'wobble'],
    colors: [
      ['#38BDF8', '#BAE6FD', '#FDE047'],
      ['#2DD4BF', '#FFFFFF', '#F472B6'],
    ],
    symbols: ['🌊', '🏄', '🍉', '☀️'],
    adjectives: ['Sunny', 'Tidal', 'Tropical', 'Coral', 'Breezy', 'Splashy', 'Lagoon', 'Coconut', 'Surfer', 'Ocean', 'Island', 'Golden'],
    verbs: ['Wave Ride', 'Splash Hop', 'Beach Stroll', 'Sun Bask', 'Tide Cruise'],
    lines: [
      'Catching giant screen waves!! 🌊',
      'Summer vibes all year round ☀️',
      'Pass the pixel watermelon pls! 🍉',
      'Surf’s up!! Hang ten~ 🏄',
      'Cruising along the tide line~',
    ],
    speedRange: [55, 165],
  },
  {
    category: 'Winter & Snow',
    poses: [
      ['hop', 'cheer'],
      ['walkA', 'walkB'],
      ['umbrella', 'stand'],
      ['shy', 'hop'],
    ],
    eyes: ['happy', 'sparkle', 'wide', 'blink'],
    hats: ['santa', 'cat_beanie', 'sleep_cap', 'none'],
    items: ['tea', 'lantern', 'sparkler', 'none'],
    props: ['snowman', 'campfire', 'gift'],
    motions: ['pace', 'bounce_hop', 'figure8', 'still'],
    rotates: ['wobble', 'sway', 'none'],
    colors: [
      ['#FFFFFF', '#BAE6FD', '#38BDF8'],
      ['#E0E7FF', '#FFFFFF', '#93C5FD'],
    ],
    symbols: ['❄️', '⛄', '✨', '🧣'],
    adjectives: ['Frosty', 'Snowy', 'Arctic', 'Winter', 'Flurry', 'Peppermint', 'Cozy', 'Crystal', 'Glacier', 'Cocoa', 'Chilly', 'Sparkling'],
    verbs: ['Snow Dance', 'Ice Glide', 'Snowman Build', 'Flurry Hop', 'Cocoa Warmup'],
    lines: [
      'Look at my tiny pixel snowman ⛄',
      'Catching snowflakes on my nose ❄️',
      'So chilly... need warm cocoa!',
      'Winter wonderland on screen!! ✨',
      'Sliding across the icy floor~',
    ],
    speedRange: [30, 115],
  },
  {
    category: 'Nature & Garden',
    poses: [
      ['butterfly', 'hop'],
      ['walkA', 'walkB'],
      ['meditate', 'stand'],
      ['cheer', 'wave'],
    ],
    eyes: ['sparkle', 'happy', 'love', 'center'],
    hats: ['sprout', 'flower', 'frog_hood', 'none'],
    items: ['watering_can', 'rose', 'fishing_rod', 'none'],
    props: ['butterfly', 'none'],
    motions: ['pace', 'figure8', 'float_wave', 'orbit'],
    rotates: ['sway', 'none', 'wobble'],
    colors: [
      ['#4ADE80', '#FDE047', '#F472B6'],
      ['#22C55E', '#38BDF8', '#FDA4AF'],
    ],
    symbols: ['🌸', '🦋', '🍀', '🌱'],
    adjectives: ['Sakura', 'Clover', 'Spring', 'Dewdrop', 'Meadow', 'Mossy', 'Blossom', 'Breezy', 'Sunny', 'Forest', 'Petal', 'Garden'],
    verbs: ['Petal Chase', 'Sprout Grow', 'Garden Walk', 'Butterfly Tag', 'Rain Water'],
    lines: [
      'Wait up little butterfly!! 🦋',
      'Watering my invisible pixel plants 🌱',
      'Smells like fresh spring flowers 🌸',
      'Found a lucky 4-leaf clover! 🍀',
      'Nature walk around your desktop~',
    ],
    speedRange: [40, 100],
  },
  {
    category: 'Sports & Fitness',
    poses: [
      ['workout', 'hop'],
      ['march', 'walkA'],
      ['skateboard', 'hop'],
      ['cheer', 'workout'],
    ],
    eyes: ['concentrate', 'cool', 'happy'],
    hats: ['headband', 'cap', 'none'],
    items: ['trophy', 'flag', 'megaphone', 'none'],
    props: ['skateboard', 'none'],
    motions: ['still', 'pace', 'roam_fast', 'bounce_hop', 'dash'],
    rotates: ['wobble', 'tilt_forward', 'none'],
    colors: [
      ['#38BDF8', '#FACC15', '#48E58B'],
      ['#FB923C', '#FFFFFF', '#EF4444'],
    ],
    symbols: ['💪', '🏆', '⚡', '🔥'],
    adjectives: ['Turbo', 'Champion', 'Olympic', 'Cardio', 'Mega', 'Power', 'Gold-Medal', 'All-Star', 'Sprint', 'X-Treme', 'Pro', 'Kinetic'],
    verbs: ['Rep Pump', 'Victory Lap', 'Kickflip', 'Sprint Drill', 'Trophy Flex'],
    lines: [
      '1... 2... 3... pixel gains!! 💪',
      'Training for the screen Olympics 🏆',
      'Watch this clean skateboard ollie!',
      'Zero days off!! Cardio time ⚡',
      'First place champion right here!',
    ],
    speedRange: [0, 175],
  },
  {
    category: 'Royal & Knightly',
    poses: [
      ['hero', 'march'],
      ['cheer', 'hero'],
      ['march', 'walkA'],
      ['wave', 'stand'],
    ],
    eyes: ['sparkle', 'concentrate', 'happy', 'cool'],
    hats: ['crown', 'viking', 'grad_cap', 'none'],
    items: ['sword', 'shield', 'flag', 'trophy', 'diamond'],
    props: ['chest', 'none'],
    motions: ['pace', 'dash', 'still', 'orbit'],
    rotates: ['none', 'tilt_forward', 'sway'],
    colors: [
      ['#FACC15', '#FDE047', '#38BDF8'],
      ['#FFFFFF', '#F59E0B', '#EF4444'],
    ],
    symbols: ['👑', '⚔️', '🛡️', '💎'],
    adjectives: ['Royal', 'Golden', 'Noble', 'Valiant', 'Diamond', 'Paladin', 'Imperial', 'Grand', 'Legend', 'Brave', 'Crown', 'Sacred'],
    verbs: ['Royal March', 'Hero Pose', 'Quest Dash', 'Crown Salute', 'Chest Guard'],
    lines: [
      'Your royal pixel knight reports! 👑',
      'Defending your browser tabs!! ⚔️',
      'Guarding the golden treasure chest!',
      'For honor, glory, and snacks!!',
      'Bow before the pixel monarch~',
    ],
    speedRange: [0, 130],
  },
  {
    category: 'Pirate & Treasure',
    poses: [
      ['hero', 'walkA'],
      ['cheer', 'hop'],
      ['surf', 'wave'],
    ],
    eyes: ['cool', 'wide', 'happy', 'concentrate'],
    hats: ['pirate', 'headband', 'none'],
    items: ['sword', 'diamond', 'flag', 'lantern'],
    props: ['chest', 'surfboard', 'none'],
    motions: ['pace', 'zigzag', 'roam_fast', 'bounce_hop'],
    rotates: ['wobble', 'sway', 'tilt_forward'],
    colors: [
      ['#FACC15', '#F59E0B', '#38BDF8'],
      ['#F43F5E', '#FDE047', '#FFFFFF'],
    ],
    symbols: ['🏴‍☠️', '💎', '🪙', '⚓'],
    adjectives: ['Captain', 'Salty', 'Seven-Seas', 'Gold', 'Buccaneer', 'Treasure', 'Storm', 'Corsair', 'Ruby', 'Voyage', 'Compass', 'Cursed'],
    verbs: ['Loot Hunt', 'Deck Swab', 'Ahoy Cheer', 'Chest Open', 'Sea Shanty'],
    lines: [
      'Ahoy matey!! Where is the loot? 🏴‍☠️',
      'X marks the spot right here!! 💎',
      'Found shiny pixel treasure!! 🪙',
      'Sailing the high screen seas~',
      'Captain pixel reporting for duty!',
    ],
    speedRange: [55, 145],
  },
  {
    category: 'Art & Photography',
    poses: [
      ['paint', 'stand'],
      ['camera', 'hop'],
      ['wave', 'camera'],
    ],
    eyes: ['happy', 'sparkle', 'concentrate'],
    hats: ['beret', 'flower', 'none', 'cap'],
    items: ['book', 'rose', 'none'],
    props: ['easel', 'butterfly', 'none'],
    motions: ['still', 'pace'],
    rotates: ['sway', 'none'],
    colors: [
      ['#F472B6', '#38BDF8', '#FDE047', '#4ADE80'],
      ['#FFFFFF', '#FDE047', '#C084FC'],
    ],
    symbols: ['🎨', '📸', '✨', '🖌️'],
    adjectives: ['Pastel', 'Gallery', 'Studio', 'Candid', 'Portrait', 'Canvas', 'Retro-Cam', 'Masterpiece', 'Colorful', 'Vibrant', 'Sketch', 'Neon'],
    verbs: ['Brush Stroke', 'Flash Snap', 'Color Splash', 'Easel Pose', 'Filter Check'],
    lines: [
      'Painting happy little pixels~ 🎨',
      'Hold still!! Say cheese!! 📸',
      'Whoa this angle is pure art!!',
      'Adding 100% more sparkle here~',
      'Look at my brand new masterpiece!',
    ],
    speedRange: [0, 50],
  },
  {
    category: 'Retro Gaming & Tech',
    poses: [
      ['game', 'sit'],
      ['phone', 'stand'],
      ['cheer', 'hop'],
    ],
    eyes: ['concentrate', 'sparkle', 'wide', 'cool'],
    hats: ['cap', 'antenna', 'cat_beanie', 'none'],
    items: ['laser', 'none', 'sparkler'],
    props: ['boombox', 'none'],
    motions: ['still', 'vibrating', 'bounce_hop'],
    rotates: ['wobble', 'none', 'sway'],
    colors: [
      ['#48E58B', '#38BDF8', '#A855F7'],
      ['#FDE047', '#F43F5E', '#38BDF8'],
    ],
    symbols: ['🎮', '👾', '⚡', '🏆'],
    adjectives: ['8-Bit', 'Arcade', 'Boss-Fight', 'Speedrun', 'Combo', 'Glitch', 'Cyber', 'Overclock', 'Retro', 'Pixel', 'Frame-1', '1-Up'],
    verbs: ['Boss Rush', 'Combo Mash', 'High Score', 'Loot Roll', '1-Up Hop'],
    lines: [
      'HOLD ON!! Final boss at 1 HP!! 🎮',
      'Just smashed my all-time record!!',
      '8-bit arcade power activated 👾',
      'Checking notifications... wait ping!',
      'Speedrunning across your screen!!',
    ],
    speedRange: [0, 95],
  },
  {
    category: 'Party & Celebration',
    poses: [
      ['cheer', 'hop'],
      ['danceA', 'danceB'],
      ['wave', 'cheer'],
    ],
    eyes: ['love', 'sparkle', 'happy', 'cool'],
    hats: ['party_hat', 'crown', 'bow', 'bunny_ears'],
    items: ['sparkler', 'megaphone', 'drum', 'lollipop', 'rose'],
    props: ['gift', 'balloon', 'boombox'],
    motions: ['bounce_hop', 'spin_hop', 'pace', 'float_wave'],
    rotates: ['flip_spin', 'wobble', 'sway'],
    colors: [
      ['#F43F5E', '#FDE047', '#38BDF8', '#48E58B'],
      ['#C084FC', '#FB7185', '#FACC15'],
    ],
    symbols: ['🎉', '🎈', '🎁', '🥳'],
    adjectives: ['Confetti', 'Fiesta', 'Birthday', 'Sparkler', 'Carnival', 'Hype', 'Jubilee', 'Festival', 'Surprise', 'Balloon', 'VIP', 'Mega'],
    verbs: ['Confetti Pop', 'Balloon Float', 'Drumroll', 'Party Flip', 'Gift Cheer'],
    lines: [
      'PARTY TIME!! Throw confetti!! 🎉',
      'Floating away with my balloon 🎈',
      'Every day is celebration day!! 🥳',
      'Drumroll please!! *ba dum tss* 🥁',
      'Got a surprise sparkle for u!! 🎁',
    ],
    speedRange: [45, 130],
  },
  {
    category: 'Vehicles & Speed',
    poses: [
      ['car', undefined],
      ['skateboard', 'hop'],
      ['jetpack', undefined],
    ],
    eyes: ['cool', 'happy', 'wide', 'sparkle'],
    hats: ['cap', 'headband', 'none', 'horns'],
    items: ['flag', 'none'],
    props: ['car', 'skateboard', 'none'],
    motions: ['roam_fast', 'dash', 'figure8', 'zigzag'],
    rotates: ['tilt_forward', 'none', 'wobble'],
    colors: [
      ['#CBD5E1', '#FDE047', '#38BDF8'],
      ['#F97316', '#FACC15', '#FFFFFF'],
    ],
    symbols: ['🚗', '🛹', '💨', '⚡'],
    adjectives: ['Turbo', 'Nitro', 'Drift', 'Highway', 'Grand-Prix', 'Drift-King', 'Supersonic', 'Street', 'Midnight', 'Rocket', 'Rally', 'Neon'],
    verbs: ['Drift Turn', 'Turbo Cruise', 'Kickflip', 'Nitro Boost', 'Lap Dash'],
    lines: [
      'VROOM VROOM!! Top gear!! 🚗💨',
      'Watch this smooth 2D drift~',
      'Catching serious air on board! 🛹',
      'Zero traffic on this screen!',
      'Speed limit? Never heard of it!',
    ],
    speedRange: [140, 255],
  },
  {
    category: 'Silliness & Comedy',
    poses: [
      ['dizzy', 'hop'],
      ['shy', 'wave'],
      ['box', 'stand'],
      ['danceB', 'fall'],
    ],
    eyes: ['dizzy', 'wide', 'love', 'concentrate'],
    hats: ['frog_hood', 'bunny_ears', 'horns', 'antenna', 'sleep_cap'],
    items: ['lollipop', 'watermelon', 'megaphone', 'none'],
    props: ['none', 'balloon'],
    motions: ['moonwalk', 'vibrating', 'spin_hop', 'stealth_creep', 'zigzag'],
    rotates: ['wobble', 'flip_spin', 'sway'],
    colors: [
      ['#FDE047', '#F472B6', '#4ADE80'],
      ['#38BDF8', '#FB7185', '#FACC15'],
    ],
    symbols: ['😜', '🐸', '📦', '🤪'],
    adjectives: ['Goofy', 'Chaos', 'Wobbly', 'Bouncy', 'Gremlin', 'Derpy', 'Silly', 'Tornado', 'Banana', 'Chaotic', 'Noodle', 'Boing'],
    verbs: ['Wiggle', 'Boing Flip', 'Frog Hop', 'Goof Dance', 'Tornado Spin'],
    lines: [
      'Ribbit ribbit!! I am frog now 🐸',
      'No thoughts, head empty, just vibing',
      'Chaotic silly mode activated!! 🤪',
      'Watch me wiggle across the app~',
      'Doing a tiny dramatic spin!!',
    ],
    speedRange: [30, 150],
  },
  {
    category: 'Sweet & Affectionate',
    poses: [
      ['shy', 'hop'],
      ['wave', 'cheer'],
      ['danceA', 'hop'],
    ],
    eyes: ['love', 'happy', 'sparkle', 'blink'],
    hats: ['halo', 'flower', 'bow', 'bunny_ears', 'sprout'],
    items: ['rose', 'lollipop', 'donut', 'none'],
    props: ['gift', 'tea_table', 'butterfly'],
    motions: ['still', 'pace', 'bounce_hop', 'float_wave'],
    rotates: ['sway', 'none', 'wobble'],
    colors: [
      ['#F43F5E', '#FDA4AF', '#FFF1F2'],
      ['#F472B6', '#FDE047', '#FFFFFF'],
    ],
    symbols: ['♥', '💖', '🌹', '✨'],
    adjectives: ['Angel', 'Sweetheart', 'Cupid', 'Blush', 'Honey', 'Sugar', 'Dreamy', 'Lovable', 'Angel-Wing', 'Velvet', 'Peach', 'Heartfelt'],
    verbs: ['Heart Send', 'Shy Wave', 'Love Hop', 'Rose Gift', 'Smile Beam'],
    lines: [
      'Sending u 1000 pixel hearts!! ♥',
      'U are my favorite human ever~ 💖',
      'Picked this pixel rose for u! 🌹',
      'Hehe hi!! *shy happy wiggle*',
      'You’re doing great today btw ♥',
    ],
    speedRange: [0, 75],
  },
  {
    category: 'Hero & Superpower',
    poses: [
      ['hero', 'hop'],
      ['jetpack', 'hero'],
      ['cheer', 'hero'],
    ],
    eyes: ['cool', 'sparkle', 'concentrate'],
    hats: ['headband', 'crown', 'horns', 'none'],
    items: ['shield', 'laser', 'flag', 'trophy'],
    props: ['none'],
    motions: ['dash', 'roam_fast', 'bounce_hop', 'figure8'],
    rotates: ['tilt_forward', 'flip_spin', 'none'],
    colors: [
      ['#EF4444', '#FDE047', '#38BDF8'],
      ['#FACC15', '#38BDF8', '#FFFFFF'],
    ],
    symbols: ['🦸', '⚡', '💥', '★'],
    adjectives: ['Super', 'Mighty', 'Lightning', 'Justice', 'Mega-Beam', 'Captain', 'Apex', 'Thunder', 'Ultra', 'Phoenix', 'Guardian', 'Sonic'],
    verbs: ['Hero Landing', 'Cape Swoop', 'Beam Charge', 'Rescue Dash', 'Sky Patrol'],
    lines: [
      'Fear not!! Pixel hero is here!! 🦸',
      'Charging ultimate pixel beam!! ⚡',
      'Patrolling your screen for bugs!',
      'Superhero cape flapping in wind~',
      'Justice never sleeps!! (except naps)',
    ],
    speedRange: [95, 225],
  },
  {
    category: 'Zen & Mindfulness',
    poses: [
      ['meditate', undefined],
      ['butterfly', 'meditate'],
      ['sleep', 'sit'],
    ],
    eyes: ['sleep', 'blink', 'happy', 'center'],
    hats: ['halo', 'sprout', 'flower', 'none'],
    items: ['tea', 'lantern', 'none'],
    props: ['butterfly', 'campfire', 'none'],
    motions: ['float_wave', 'still', 'orbit'],
    rotates: ['sway', 'none'],
    colors: [
      ['#A5F3FC', '#BAE6FD', '#C084FC'],
      ['#86EFAC', '#FDE68A', '#FFFFFF'],
    ],
    symbols: ['🪷', '✨', '☁️', '☯️'],
    adjectives: ['Zen', 'Lotus', 'Cloud-Nine', 'Tranquil', 'Aurora', 'Serene', 'Breathe', 'Harmony', 'Inner-Peace', 'Astral', 'Gentle', 'Calm'],
    verbs: ['Levitate', 'Deep Breath', 'Lotus Float', 'Aura Glow', 'Cloud Drift'],
    lines: [
      'Inhale pixels... exhale stress~ 🪷',
      'Achieved 100% inner peace ✨',
      'Floating gently on calm thoughts~',
      'Good energy flowing everywhere!',
      'Ommm... everything feels balanced~',
    ],
    speedRange: [0, 40],
  },
  {
    category: 'Festive & Fantasy',
    poses: [
      ['magic', 'cheer'],
      ['danceA', 'danceB'],
      ['wave', 'hop'],
    ],
    eyes: ['sparkle', 'happy', 'love', 'wide'],
    hats: ['santa', 'viking', 'grad_cap', 'bunny_ears', 'crown'],
    items: ['lantern', 'sparkler', 'gem_staff', 'diamond'],
    props: ['gift', 'snowman', 'campfire', 'chest'],
    motions: ['bounce_hop', 'pace', 'figure8', 'spin_hop'],
    rotates: ['flip_spin', 'wobble', 'sway'],
    colors: [
      ['#FDE047', '#F43F5E', '#48E58B'],
      ['#38BDF8', '#C084FC', '#FDE047'],
    ],
    symbols: ['🎊', '🌟', '🔥', '🔮'],
    adjectives: ['Enchanted', 'Jolly', 'Firefly', 'Lantern', 'Mythic', 'Aurora', 'Festival', 'Dreamland', 'Sparkling', 'Celestial', 'Wonder', 'Fairytale'],
    verbs: ['Lantern Float', 'Wish Dance', 'Star Shower', 'Jolly Flip', 'Dream Parade'],
    lines: [
      'Make a wish upon a pixel star!! 🌟',
      'Lantern festival vibes tonight~ 🏮',
      'Sending magic sparkles your way!',
      'Fairytale adventure begins now~ ✨',
      'Every step leaves stardust!!',
    ],
    speedRange: [45, 125],
  },
  {
    category: 'Acrobat & Circus',
    poses: [
      ['hop', 'danceA'],
      ['cheer', 'danceB'],
      ['fall', 'hop'],
    ],
    eyes: ['wide', 'sparkle', 'happy', 'cool'],
    hats: ['top_hat', 'party_hat', 'bow', 'horns'],
    items: ['flag', 'sparkler', 'drum', 'lollipop'],
    props: ['balloon', 'skateboard', 'none'],
    motions: ['spin_hop', 'bounce_hop', 'zigzag', 'figure8'],
    rotates: ['flip_spin', 'wobble', 'tilt_forward'],
    colors: [
      ['#F43F5E', '#FDE047', '#38BDF8', '#FFFFFF'],
      ['#FB923C', '#C084FC', '#48E58B'],
    ],
    symbols: ['🎪', '🤸', '⭐', '🎈'],
    adjectives: ['Acrobat', 'Trapeze', 'Ringmaster', 'Bouncy', 'Somersault', 'Flip-Master', 'Juggler', 'Dizzy-Flip', 'Gravity-Defying', 'Spotlight', 'Grand', 'Showtime'],
    verbs: ['Triple Flip', 'High Jump', 'Cartwheel', 'Tightrope', 'Encore Hop'],
    lines: [
      'Ta-da!! Stuck the landing!! 🎪',
      'Watch a quadruple pixel flip!! 🤸',
      'Step right up for the best show!',
      'Zero net needed!! (maybe a soft pad)',
      'Bounce level: MAXIMUM!! ⭐',
    ],
    speedRange: [65, 170],
  },
  {
    category: 'Academic & Bookworm',
    poses: [
      ['read', 'sit'],
      ['coffee', 'read'],
      ['wave', 'stand'],
    ],
    eyes: ['concentrate', 'sparkle', 'happy', 'blink'],
    hats: ['grad_cap', 'beret', 'none'],
    items: ['book', 'tea', 'lantern'],
    props: ['tea_table', 'none'],
    motions: ['still', 'pace'],
    rotates: ['none', 'sway'],
    colors: [
      ['#FACC15', '#38BDF8', '#FFFFFF'],
      ['#818CF8', '#FDE68A', '#CBD5E1'],
    ],
    symbols: ['📚', '🎓', '💡', '✏️'],
    adjectives: ['Scholar', 'Genius', 'Library', 'Honor-Roll', 'Eureka', 'Professor', 'Trivia', 'Brainiac', 'Quiz', 'Study-Break', 'Midnight', 'Wise'],
    verbs: ['Page Flip', 'Eureka Hop', 'Study Vibe', 'Quiz Cheer', 'Note Jot'],
    lines: [
      'Wait... I just had a genius idea 💡',
      'Studying quantum pixel physics 📚',
      'Graduated top of pixel academy! 🎓',
      'Did u know? Pixels never get tired!',
      'Reading lore from chapter 99~',
    ],
    speedRange: [0, 45],
  },
  {
    category: 'Weather & Seasons',
    poses: [
      ['umbrella', 'walkA'],
      ['butterfly', 'stand'],
      ['hop', 'umbrella'],
    ],
    eyes: ['happy', 'wide', 'sparkle'],
    hats: ['frog_hood', 'sprout', 'none'],
    items: ['watering_can', 'lantern', 'none'],
    props: ['umbrella', 'snowman', 'butterfly'],
    motions: ['pace', 'float_wave', 'bounce_hop'],
    rotates: ['sway', 'wobble', 'none'],
    colors: [
      ['#38BDF8', '#BAE6FD', '#FFFFFF'],
      ['#F59E0B', '#EF4444', '#FDE047'],
    ],
    symbols: ['☂️', '🌈', '🍂', '🌩️'],
    adjectives: ['Rainbow', 'Drizzle', 'Autumn', 'Monsoon', 'Thunder', 'Breeze', 'Sunshower', 'Misty', 'Golden-Leaf', 'Cloudburst', 'Puddle', 'Spring-Rain'],
    verbs: ['Puddle Splash', 'Wind Glide', 'Rain Dance', 'Storm Watch', 'Rainbow Hop'],
    lines: [
      'Splashing in pixel puddles~ ☂️',
      'Look!! A rainbow after the rain 🌈',
      'Windy today! Hold onto my umbrella!',
      'Autumn leaves falling everywhere 🍂',
      'Rainy days are the coziest!!',
    ],
    speedRange: [40, 120],
  },
];

function buildAnimationsCatalog(): BuddyAnimationSpec[] {
  const out: BuddyAnimationSpec[] = [];
  let counter = 1;

  for (const theme of THEME_BLUEPRINTS) {
    // 24 themes * 60 distinct curated combinations = 1,440 animations!
    for (let i = 0; i < 60; i++) {
      const posePair = theme.poses[i % theme.poses.length];
      const eyePose = theme.eyes[(i * 3 + 1) % theme.eyes.length];
      const hat = theme.hats[(i * 5 + 2) % theme.hats.length];
      const heldItem = theme.items[(i * 7 + 1) % theme.items.length];
      const companionProp = theme.props[(i * 2 + 1) % theme.props.length];
      const motion = theme.motions[(i * 3 + 2) % theme.motions.length];
      const rotate = theme.rotates[(i * 4 + 1) % theme.rotates.length];
      const particleColors = theme.colors[i % theme.colors.length];
      const floatingSymbol = theme.symbols[i % theme.symbols.length];
      const adj = theme.adjectives[i % theme.adjectives.length];
      const verb = theme.verbs[Math.floor(i / theme.adjectives.length) % theme.verbs.length];
      const line = theme.lines[i % theme.lines.length];

      const [minSpd, maxSpd] = theme.speedRange;
      const speed =
        motion === 'still'
          ? 0
          : Math.round(minSpd + ((i % 6) / 5) * Math.max(0, maxSpd - minSpd));

      out.push({
        id: `anim_${String(counter).padStart(4, '0')}`,
        name: `${adj} ${verb}`,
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
        durationMs: 3600 + (i % 5) * 450,
        particleColors,
        particleRate: motion === 'roam_fast' || rotate === 'flip_spin' ? 0.28 : 0.14,
        floatingSymbol,
        line,
      });
      counter += 1;
    }
  }

  return out;
}

export const BUDDY_ANIMATIONS_CATALOG: BuddyAnimationSpec[] = buildAnimationsCatalog();
export const TOTAL_ANIMATIONS_COUNT = BUDDY_ANIMATIONS_CATALOG.length;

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
