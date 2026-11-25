/**
 * Content definitions. Captions and handles are built from keyword lists and
 * templates, so you can add variety by adding words, not code.
 */
import { BASE } from './balance';
import { pick, Rng, rngFor } from './rng';
import { Channel, PostKind, TagId, TypeId } from './types';

export interface TagDef {
  id: TagId;
  label: string;
  color: string;
}

/** (the 4 seal tags use Balatro's seal colours: #relatable red, #motivation gold, #cozy blue, #chaos purple) */
export const TAGS: TagDef[] = [
  { id: 'funny', label: '#funny', color: '#ffb020' },
  { id: 'cute', label: '#cute', color: '#ff7eb6' },
  { id: 'wholesome', label: '#wholesome', color: '#7ee081' },
  { id: 'aesthetic', label: '#aesthetic', color: '#c6a7ff' },
  { id: 'cozy', label: '#cozy', color: '#4f8cff' },
  { id: 'chaos', label: '#chaos', color: '#a86bff' },
  { id: 'spicy', label: '#spicy', color: '#ff7a3d' },
  { id: 'relatable', label: '#relatable', color: '#ff4d4d' },
  { id: 'satisfying', label: '#satisfying', color: '#5effd1' },
  { id: 'motivation', label: '#motivation', color: '#ffcc33' },
  { id: 'trending', label: '#trending', color: '#ff4dd2' },
  { id: 'nostalgia', label: '#nostalgia', color: '#d9b38c' },
  // exclusive: each only ever shows on its own category
  { id: 'floof', label: '#floof', color: '#ffc38a' },
  { id: 'yummy', label: '#yummy', color: '#ffcf4d' },
  { id: 'wanderlust', label: '#wanderlust', color: '#6fd3ff' },
  { id: 'sponsored', label: '#sponsored', color: '#9aa0b5' },
  { id: 'gains', label: '#gains', color: '#ff6b4a' },
];

/**
 * Tag ↔ category structure (so players can build around a theme):
 *  - every category has 1 exclusive tag (only on that category)
 *  - and 2 shared tags (each shared by 2–4 categories)
 *  - universal tags can show on any post
 */
export const UNIVERSAL_TAGS: TagId[] = ['trending', 'relatable', 'nostalgia'];
export const TAG_MAP = Object.fromEntries(TAGS.map((t) => [t.id, t])) as Record<TagId, TagDef>;

export interface TypeDef {
  id: TypeId;
  label: string;
  icon: string;
  emojis: string[];
  colors: [string, string][];
  view: [number, number];
  like: [number, number];
  sleep: number;
  kinds: [number, number, number];
  baseWeight: number;
  /** Exclusive tag: only ever on this category */
  ownTag: TagId;
  /** Two tags this category shares with a few others */
  sharedTags: [TagId, TagId];
  /** Can carry combos and go rare/viral */
  positive: boolean;
  /** Fixed, hand-written captions */
  captions: string[];
  /** Templates with {slot} placeholders filled from `words` */
  templates: string[];
  words: Record<string, string[]>;
  /** Handle generator parts */
  handleRoots: string[];
  channelCount: number;
}

const HANDLE_PREFIX = ['', '', '', 'the.', 'its', 'just', 'daily', 'not', 'real', 'big', 'tiny', 'mr.', 'ms.'];
const HANDLE_SUFFIX = ['', 'vibes', 'club', 'hub', '.jpg', '_irl', 'lab', 'daily', 'zone', 'tv', '.exe', 'world', '99', '24/7'];

type Tuned = 'view' | 'like' | 'sleep' | 'baseWeight';

const RAW_TYPES: Omit<TypeDef, Tuned>[] = [
  {
    id: 'pets',
    label: 'Pets',
    icon: '🐾',
    emojis: ['🐱', '😺', '🐈', '🐶', '🐕', '🐹', '🐰', '🦜', '🐈‍⬛'],
    // suit colours, one hue each (pets orange · fitness green · food raspberry · travel blue)
    colors: [['#ffa24d', '#ff6a2b'], ['#ffb86b', '#f2701f'], ['#ff9a5a', '#e8590c']],
    kinds: [0, 3, 4],
    ownTag: 'floof',
    sharedTags: ['cute', 'funny'],
    positive: true,
    captions: ['he fits, therefore he sits', 'loaf mode activated', 'POV: you said “no” to a cat', 'caught him doing taxes again'],
    templates: [
      'my {pet} {did} at 3am',
      '{pet} vs {object}: round {n}',
      'POV: your {pet} hears the {sound}',
      'day {n} of my {pet} {did}',
      'rate my {pet}’s {thing} 1–10',
    ],
    words: {
      pet: ['cat', 'dog', 'hamster', 'bunny', 'parrot', 'corgi', 'kitten'],
      did: ['knocked over a glass', 'judged me silently', 'learned to open the fridge', 'screamed at nothing', 'stole a whole sandwich'],
      object: ['cucumber', 'vacuum', 'mirror', 'cardboard box', 'laser dot'],
      sound: ['treat bag', 'doorbell', 'can opener', 'word “walk”'],
      thing: ['side-eye', 'zoomies', 'sleeping position', 'tiny beans'],
    },
    handleRoots: ['whisker', 'purr', 'paws', 'meow', 'doggo', 'floof', 'beans'],
    channelCount: 6,
  },
  {
    id: 'food',
    label: 'Food',
    icon: '🍜',
    emojis: ['🍜', '🍕', '🍣', '🥐', '🍔', '🧀', '🌮', '🍩', '🥟'],
    colors: [['#ff6b8a', '#e0245e'], ['#ff7a95', '#d6336c'], ['#ff5c7a', '#c2185b']],
    kinds: [0, 3, 3],
    ownTag: 'yummy',
    sharedTags: ['aesthetic', 'cozy'],
    positive: true,
    captions: ['the cheese pull you didn’t know you needed', 'midnight ramen hits different'],
    templates: [
      'rating every {dish} in the city: #{n}',
      '{n}-layer {dish} for no reason',
      'POV: grandma’s {dish} at {place}',
      'the crunch on this {dish} 😮‍💨',
      'I tried the viral {dish} so you don’t have to',
    ],
    words: {
      dish: ['croissant', 'lasagna', 'ramen', 'taco', 'cheesecake', 'dumpling', 'smash burger', 'paella'],
      place: ['midnight', 'Sunday lunch', 'the beach', 'Christmas'],
    },
    handleRoots: ['hungry', 'fork', 'snack', 'chef', 'yum', 'nom', 'crumbs'],
    channelCount: 6,
  },
  {
    id: 'travel',
    label: 'Travel',
    icon: '✈️',
    emojis: ['🏝️', '🏔️', '🌅', '✈️', '🗼', '🏕️', '🗺️'],
    colors: [['#5aa9ff', '#2f6bff'], ['#6fb6ff', '#3a5cf0'], ['#4facfe', '#2b59d9']],
    kinds: [0, 3, 3],
    ownTag: 'wanderlust',
    sharedTags: ['aesthetic', 'wholesome'],
    positive: true,
    captions: ['quit my job to live in a van, AMA', 'packing for 3 months in one backpack'],
    templates: [
      'hidden {spot} nobody knows about ({n}M views)',
      'sunrise from {n},000 m — worth it',
      'this {stay} has a {feature}',
      '{n} days in {country} for under {n}00€',
    ],
    words: {
      spot: ['beach', 'waterfall', 'café', 'lake', 'viewpoint'],
      stay: ['hotel', 'treehouse', 'hostel', 'cabin'],
      feature: ['slide into the pool', 'glass floor', 'cat concierge', 'hot spring'],
      country: ['Japan', 'Portugal', 'Iceland', 'Mexico', 'Norway', 'Italy'],
    },
    handleRoots: ['wander', 'nomad', 'passport', 'offgrid', 'jetlag', 'roam', 'atlas'],
    channelCount: 6,
  },
  {
    id: 'ads',
    label: 'Ads',
    icon: '🛒',
    emojis: ['🛒', '💸', '📦', '🧴', '🛏️'],
    colors: [['#d7d2cc', '#304352'], ['#bdc3c7', '#2c3e50']],
    kinds: [1, 2, 3],
    ownTag: 'sponsored',
    sharedTags: ['aesthetic', 'motivation'],
    positive: false,
    captions: ['Learn to code in 7 days!!', '90% OFF (ends in 00:59)'],
    templates: ['This {product} will fix your life', 'You won’t believe this one weird {product}'],
    words: { product: ['mattress', 'gadget', 'serum', 'blue-light glasses', 'smart pillow', 'course'] },
    handleRoots: ['shopnow', 'deals', 'buymore', 'promo'],
    channelCount: 4,
  },
  {
    id: 'fitness',
    label: 'Fitness',
    icon: '💪',
    emojis: ['💪', '🏋️', '🏃', '🚴', '🥊', '🤸', '🧘'],
    colors: [['#5ee07a', '#1fa35a'], ['#7ee081', '#22b573'], ['#43e97b', '#139a5f']],
    kinds: [1, 3, 4],
    ownTag: 'gains',
    sharedTags: ['motivation', 'satisfying'],
    positive: true,
    captions: ['5am club. what’s your excuse?', 'PR attempt — wait for it', 'leg day? never heard of her', 'rest day but make it cardio'],
    templates: [
      'day {n} of {challenge} 💪',
      'my {lift} PR went up by {n} kg',
      'POV: you skipped {day} for {n} weeks',
      '{n}-minute {workout} you can do in bed',
      'gym bro rates my {thing} {n}/10',
      'gym crush saw me {fail}',
    ],
    words: {
      challenge: ['75 hard', 'running every morning', 'no sugar', 'cold showers', 'push-ups before bed'],
      lift: ['deadlift', 'squat', 'bench', 'pull-up'],
      day: ['leg day', 'cardio', 'stretching', 'the gym'],
      workout: ['ab burner', 'HIIT', 'yoga flow', 'mobility routine'],
      thing: ['form', 'pre-workout', 'meal prep', 'gym fit'],
      fail: ['drop the bar', 'fall off the treadmill', 'grunt too loud'],
    },
    handleRoots: ['gains', 'lift', 'swole', 'cardio', 'reps', 'protein', 'grind'],
    channelCount: 6,
  },
];
/** Rewards, sleep and frequency per category come from balance.ts → categories. */
export const TYPES: TypeDef[] = RAW_TYPES.map((t) => {
  const c = BASE.categories[t.id as keyof typeof BASE.categories];
  return { ...t, view: c.view, like: c.like, sleep: c.sleep, baseWeight: c.weight };
});

/** Display order for lists and filters: the suits, then ads. (TYPES keeps its own order: the seeded feed rolls over it.) */
export const TYPES_DISPLAY: TypeDef[] = [...TYPES.filter((t) => t.positive), ...TYPES.filter((t) => !t.positive)];

export const TYPE_MAP = Object.fromEntries(TYPES.map((t) => [t.id, t])) as Record<TypeId, TypeDef>;
export const TYPE_IDS = TYPES.map((t) => t.id);
export const TAG_IDS = TAGS.map((t) => t.id);
export const KINDS: PostKind[] = ['text', 'photo', 'video'];

export type TagScope = { kind: 'own'; type: TypeId } | { kind: 'shared'; types: TypeId[] } | { kind: 'universal' };
/** Which categories a tag can show up on. */
export function tagScope(tag: TagId): TagScope {
  if (UNIVERSAL_TAGS.includes(tag)) return { kind: 'universal' };
  const own = TYPES.find((t) => t.ownTag === tag);
  if (own) return { kind: 'own', type: own.id };
  return { kind: 'shared', types: TYPES.filter((t) => t.sharedTags.includes(tag)).map((t) => t.id) };
}
/** Every tag a post of this category can carry. */
export const tagsForType = (type: TypeId): TagId[] => [TYPE_MAP[type].ownTag, ...TYPE_MAP[type].sharedTags, ...UNIVERSAL_TAGS];

/** Fills `{slot}` placeholders. `{n}` is a small random number. */
export function fillTemplate(rng: Rng, template: string, words: Record<string, string[]>): string {
  return template.replace(/\{(\w+)\}/g, (_, key: string) => {
    if (key === 'n') return String(Math.floor(rng() * 9) + 2);
    const list = words[key];
    return list ? pick(rng, list) : key;
  });
}

export function makeCaption(rng: Rng, t: TypeDef): string {
  if (t.captions.length && rng() < 0.3) return pick(rng, t.captions);
  return fillTemplate(rng, pick(rng, t.templates), t.words);
}

function makeHandle(rng: Rng, t: TypeDef, taken: Set<string>): string {
  for (let i = 0; i < 20; i++) {
    const root = pick(rng, t.handleRoots);
    const pre = pick(rng, HANDLE_PREFIX);
    const suf = pick(rng, HANDLE_SUFFIX);
    const handle = `@${pre}${root}${suf}`.replace(/\.\./g, '.');
    if (!taken.has(handle)) {
      taken.add(handle);
      return handle;
    }
  }
  return `@${pick(rng, t.handleRoots)}${taken.size}`;
}

/** Same roster for every player, since it's built from a fixed world seed. */
export const WORLD_SEED = 'doomscroll-world-v1';

function buildChannels(): Channel[] {
  const rng = rngFor(WORLD_SEED, 'channels');
  const taken = new Set<string>();
  const out: Channel[] = [];
  for (const t of TYPES) {
    for (let i = 0; i < t.channelCount; i++) {
      const sig = new Set<TagId>();
      const fav = [t.ownTag, ...t.sharedTags];
      sig.add(pick(rng, fav));
      if (rng() < 0.5) sig.add(pick(rng, fav));
      out.push({
        id: `${t.id}-${i}`,
        handle: makeHandle(rng, t, taken),
        type: t.id,
        avatar: pick(rng, t.emojis),
        signatureTags: [...sig],
      });
    }
  }
  return out;
}

export const CHANNELS = buildChannels();
export const CHANNEL_MAP = Object.fromEntries(CHANNELS.map((c) => [c.id, c])) as Record<string, Channel>;
export const channelsOfType = (type: TypeId) => CHANNELS.filter((c) => c.type === type);

// End-of-night lines live with each location now (locations.ts: quips).