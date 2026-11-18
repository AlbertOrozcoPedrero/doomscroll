import { CategoryId, PostKind } from './types';

export interface CategoryDef {
  id: CategoryId;
  label: string;
  emojis: string[];
  captions: string[];
  users: string[];
  colors: [string, string][];
  /** [min, max] dopamine on view */
  view: [number, number];
  /** [min, max] dopamine on like */
  like: [number, number];
  /** Extra sleepiness per view (negative wakes you up) */
  sleep: number;
  /** Relative chance of text / photo / video */
  kinds: [number, number, number];
  baseWeight: number;
}

export const CATEGORIES: CategoryDef[] = [
  {
    id: 'cats',
    label: 'Cats',
    emojis: ['🐱', '😺', '🐈', '😹', '🐈‍⬛'],
    captions: [
      'he knocked it off the table and looked me in the eye',
      'my cat has a podcast now',
      'POV: you said “no” to a cat',
      'loaf mode activated',
      'he fits, therefore he sits',
      'caught him doing taxes again',
    ],
    users: ['@whiskerdaily', '@catboss', '@purrfectly', '@mr.mittens'],
    colors: [['#ffb86b', '#ff7a59'], ['#f6d365', '#fda085'], ['#ffd1a1', '#ff9a8b']],
    view: [2, 4],
    like: [6, 10],
    sleep: 1,
    kinds: [0, 3, 4],
    baseWeight: 1.2,
  },
  {
    id: 'memes',
    label: 'Memes',
    emojis: ['🤣', '💀', '🗿', '🤡', '😭'],
    captions: [
      'me explaining to my boss why I need 3 monitors',
      'nobody: absolutely nobody: me at 2am:',
      'this is fine 🔥',
      'when the wifi drops for 0.2 seconds',
      'tell me you’re tired without telling me',
      'my last brain cell during a meeting',
    ],
    users: ['@memelord', '@dankvault', '@lol.factory', '@shitpostsensei'],
    colors: [['#a18cd1', '#fbc2eb'], ['#8ec5fc', '#e0c3fc'], ['#c471f5', '#fa71cd']],
    view: [3, 6],
    like: [4, 8],
    sleep: 0.5,
    kinds: [3, 4, 2],
    baseWeight: 1.4,
  },
  {
    id: 'food',
    label: 'Food',
    emojis: ['🍜', '🍕', '🍣', '🥐', '🍔', '🧀'],
    captions: [
      'the cheese pull you didn’t know you needed',
      'midnight ramen hits different',
      'rating every croissant in the city: #47',
      'POV: grandma says “just a little more”',
      'made a 12-layer lasagna for no reason',
    ],
    users: ['@hungryhannah', '@forkyeah', '@snack.theory', '@chefbro'],
    colors: [['#f9d423', '#ff4e50'], ['#fce38a', '#f38181'], ['#ffecd2', '#fcb69f']],
    view: [1, 3],
    like: [5, 9],
    sleep: 1.5,
    kinds: [0, 3, 3],
    baseWeight: 1,
  },
  {
    id: 'travel',
    label: 'Travel',
    emojis: ['🏝️', '🏔️', '🌅', '✈️', '🗼'],
    captions: [
      'quit my job to live in a van, AMA',
      'hidden beach nobody knows about (2M views)',
      'sunrise from 4,000 m — worth it',
      'this hotel has a slide into the pool',
      'packing for 3 months in one backpack',
    ],
    users: ['@wanderlucy', '@nomad.nico', '@passportpls', '@offgrid.ana'],
    colors: [['#43e97b', '#38f9d7'], ['#4facfe', '#00f2fe'], ['#89f7fe', '#66a6ff']],
    view: [1, 3],
    like: [8, 14],
    sleep: 1,
    kinds: [0, 3, 3],
    baseWeight: 0.9,
  },
  {
    id: 'gym',
    label: 'Gym',
    emojis: ['💪', '🏋️', '🔥', '🥇'],
    captions: [
      '5am club. what’s your excuse?',
      'day 300 of never skipping leg day',
      'this one trick fixed my posture',
      'PR attempt — wait for it',
    ],
    users: ['@gainzgoblin', '@liftlife', '@coach.ruben', '@protein.queen'],
    colors: [['#ff0844', '#ffb199'], ['#f83600', '#f9d423']],
    view: [0, 2],
    like: [6, 12],
    sleep: -1,
    kinds: [1, 2, 4],
    baseWeight: 0.8,
  },
  {
    id: 'friends',
    label: 'Friends',
    emojis: ['🥳', '📸', '🎂', '🍻', '🫶'],
    captions: [
      'your bestie posted a throwback of you two',
      'group trip photo dump 📸',
      'happy birthday to my favourite human',
      'we got engaged!! 💍',
      'new puppy just dropped',
    ],
    users: ['@marta.g', '@pablo_rz', '@laia.v', '@jordi.m'],
    colors: [['#fa709a', '#fee140'], ['#ff9a9e', '#fecfef']],
    view: [2, 4],
    like: [10, 16],
    sleep: 0,
    kinds: [1, 4, 1],
    baseWeight: 0.7,
  },
  {
    id: 'drama',
    label: 'Drama',
    emojis: ['☕', '👀', '🍿', '😱'],
    captions: [
      'influencer apology video #3 (part 1 of 7)',
      'the comments section is a WAR ZONE',
      'storytime: my roommate stole my identity',
      'celebrity unfollowed celebrity. thread 🧵',
    ],
    users: ['@teaspiller', '@gossip.gpt', '@juicyupdates', '@thetealab'],
    colors: [['#30cfd0', '#330867'], ['#5f72bd', '#9b23ea']],
    view: [5, 9],
    like: [2, 5],
    sleep: -3,
    kinds: [3, 1, 3],
    baseWeight: 1,
  },
  {
    id: 'news',
    label: 'Doom news',
    emojis: ['📉', '🌪️', '🚨', '📰'],
    captions: [
      'BREAKING: everything is getting more expensive',
      'scientists warn about the thing you were worried about',
      '10 reasons your rent will double',
      'experts: “it’s worse than we thought”',
    ],
    users: ['@breaking.now', '@doomwire', '@headline.hub'],
    colors: [['#434343', '#000000'], ['#2c3e50', '#4ca1af']],
    view: [-6, -2],
    like: [0, 2],
    sleep: -4,
    kinds: [4, 2, 1],
    baseWeight: 0.9,
  },
  {
    id: 'ads',
    label: 'Ads',
    emojis: ['🛒', '💸', '📦', '🧴'],
    captions: [
      'Sponsored · This mattress will fix your life',
      'Sponsored · You won’t believe this one weird gadget',
      'Sponsored · Learn to code in 7 days!!',
      'Sponsored · 90% OFF (ends in 00:59)',
    ],
    users: ['Sponsored', 'Sponsored', 'Promoted'],
    colors: [['#d7d2cc', '#304352'], ['#bdc3c7', '#2c3e50']],
    view: [-3, -1],
    like: [0, 0],
    sleep: 2,
    kinds: [1, 2, 3],
    baseWeight: 1,
  },
  {
    id: 'crypto',
    label: 'Crypto bros',
    emojis: ['🚀', '🪙', '📈', '💎'],
    captions: [
      'this coin is going to 100x (not financial advice)',
      'I made 40k while you were sleeping',
      'diamond hands 💎🙌 hold the line',
      'my lambo arrives Tuesday',
    ],
    users: ['@moonboi', '@hodl.harry', '@alpha.leaks'],
    colors: [['#f7971e', '#ffd200'], ['#11998e', '#38ef7d']],
    view: [-2, 6],
    like: [-5, 15],
    sleep: -1,
    kinds: [2, 1, 3],
    baseWeight: 0.6,
  },
  {
    id: 'asmr',
    label: 'ASMR',
    emojis: ['🫧', '🌧️', '🕯️', '🎧'],
    captions: [
      'rain on a tent for 10 hours',
      'soft-spoken whispers to help you sleep',
      'kinetic sand cutting, so satisfying',
      'tapping on glass jars 🫙',
    ],
    users: ['@whisper.wave', '@calm.corner', '@sleepytingles'],
    colors: [['#a8edea', '#fed6e3'], ['#c1dfc4', '#deecdd']],
    view: [1, 2],
    like: [3, 6],
    sleep: 6,
    kinds: [0, 1, 4],
    baseWeight: 0.7,
  },
  {
    id: 'ex',
    label: 'Your ex',
    emojis: ['💔', '🥀', '🙃'],
    captions: [
      'your ex posted: “finally happy 🥰”',
      'your ex is on vacation… with someone',
      'your ex adopted the dog you wanted',
      'your ex just got promoted',
    ],
    users: ['@the.ex', '@not.thinking.of.u'],
    colors: [['#ee0979', '#ff6a00'], ['#3a1c71', '#d76d77']],
    view: [-8, -4],
    like: [-10, -6],
    sleep: -5,
    kinds: [1, 4, 1],
    baseWeight: 0.35,
  },
];

export const CATEGORY_MAP: Record<CategoryId, CategoryDef> = Object.fromEntries(
  CATEGORIES.map((c) => [c.id, c]),
) as Record<CategoryId, CategoryDef>;

export const KINDS: PostKind[] = ['text', 'photo', 'video'];

export const KIND_BATTERY: Record<PostKind, number> = { text: 1, photo: 2, video: 3.5 };
export const KIND_MINUTES: Record<PostKind, number> = { text: 2, photo: 2, video: 4 };

export const ASLEEP_QUIPS = [
  'You drifted off mid-scroll. Your phone landed on your face. Worth it.',
  'Out like a light. The algorithm will miss you.',
  'Sleep won. For now.',
  'You fell asleep with the phone still glowing. Classic.',
];

export const BATTERY_QUIPS = [
  'Your phone died before you did. Charger was 2 m away.',
  '1%… 0%. Darkness. Just you and your thoughts now. Terrifying.',
  'The screen went black. You stared at the ceiling until 4 AM.',
  'Battery: 0%. Regret: 100%.',
];
