/**
 * Minigames for playable ads. Pure data: the components live in src/components/minigames.
 * A playable ad picks one of these at random (by the night's seed), so adding a game here
 * (plus its component) is all it takes to put it in the rotation.
 */
import type { Balance } from './balance';
import { pick, Rng } from './rng';

/** The bad posts: bombs in every minigame (ads, the only bad category) */
export const BOMB_TYPES = ['ads'] as const;

export interface MinigameDef {
  id: string;
  name: string;
  /** emoji shown on the ad */
  icon: string;
  /** line icon drawn in the UI (the emoji is kept for old data) */
  glyph: import('../components/iconPaths').IconName;
  colors: [string, string];
  /** How to win, in one line (chips allowed) */
  rules: (b: Balance) => string;
}

export const MINIGAMES: MinigameDef[] = [
  {
    id: 'likeRush',
    name: 'Like Rush',
    icon: '💘',
    glyph: 'heart',
    colors: ['#2b0f3a', '#ff3b5c'],
    rules: (b) =>
      `Tap the posts that fly up to like them. Like ${b.playables.likeRush.good} to win. Touching [type:ads], or letting a post get away, is a strike: ${b.playables.likeRush.maxStrikes} and you lose.`,
  },
  {
    id: 'feedNinja',
    name: 'Feed Ninja',
    icon: '🥷',
    glyph: 'blade',
    colors: ['#0b1a2e', '#1f9d57'],
    rules: (b) =>
      `Posts get thrown up: swipe through them before they fall. Slice ${b.playables.feedNinja.good} to win. Slicing a bomb ([type:ads]) or dropping a post is a strike: ${b.playables.feedNinja.maxStrikes} and you lose.`,
  },
  {
    id: 'frogHop',
    name: 'Doom Crossing',
    icon: '🚦',
    glyph: 'trafficLight',
    colors: ['#141a2c', '#2f6a4a'],
    rules: (b) =>
      `You're a like: cross to the top. Swipe to hop (tap = forward). Step on all ${b.playables.frogHop.goods} posts to like them first, the top is locked until you do. Cars are [type:ads]: get hit and you lose. Fences and rivers only let you through at the gaps.`,
  },
  {
    id: 'swipeRight',
    name: 'Swipe Right',
    icon: '💌',
    glyph: 'cards',
    colors: ['#2a0a24', '#ff4f7b'],
    rules: (b) =>
      `A dating app, but every profile is a post (still more honest than the real ones). Swipe right on the good ones, left on [type:ads], before the timer runs out. ${b.playables.swipeRight.goal} right calls to win. A wrong swipe or a timeout is a strike: ${b.playables.swipeRight.maxStrikes} and you lose.`,
  },
  {
    id: 'whackPost',
    name: 'Whack-a-Post',
    icon: '🔨',
    glyph: 'hammer',
    colors: ['#1a1030', '#7a4dff'],
    rules: (b) =>
      `Posts pop out of the holes: whack the good ones to like them, leave [type:ads] alone. Like ${b.playables.whackPost.good} to win. Whacking a bomb or letting a good post hide again is a strike: ${b.playables.whackPost.maxStrikes} and you lose.`,
  },
  {
    id: 'feedSort',
    name: 'Feed Sort',
    icon: '🧪',
    glyph: 'menu',
    colors: ['#0d1b3a', '#2a8fd6'],
    rules: (b) =>
      `Your feeds are a mess. Each feed is for one category (its icon on top), the dashed ones are spares. Tap a feed, then another, to move its top posts there: only onto an empty feed or onto the same category, and only as many as fit. Get every category into its own feed in ${b.playables.feedSort.seconds} s to win.`,
  },
  {
    id: 'postCrush',
    name: 'Post Crush',
    icon: '🍬',
    glyph: 'grid',
    colors: ['#3a0d3a', '#ff7a3d'],
    rules: (b) =>
      `Swipe a post into its neighbour to swap them. Line up 3 or more of the same category to like them (they pop and new posts fall in). [type:ads] can't be moved: make a line right next to one and it blows up, clearing everything around it, and all of it counts. Like ${b.playables.postCrush.goal} posts in ${b.playables.postCrush.seconds} s to win.`,
  },
  {
    id: 'postJam',
    name: 'Post Jam',
    icon: '🚪',
    glyph: 'door',
    colors: ['#1a1030', '#3d9a6a'],
    rules: (b) =>
      `A good post is stuck behind [type:ads]. Drag the posts along their length to clear the way, then drag the good post out through the hole on the right. You have ${b.playables.postJam.seconds} s.`,
  },
];

/**
 * The fake ad games (docs/fake-ad-games.md): one per category, with our characters. Not in the playable ads'
 * rotation: where they show up isn't decided yet. You play them from the main menu (Minigames).
 */
export const FAKE_AD_GAMES: MinigameDef[] = [
  {
    id: 'skipBeat',
    name: 'Never Skip a Beat',
    icon: '🏋️',
    glyph: 'bolt',
    colors: ['#0c5a3b', '#5ee07a'],
    rules: () => 'Tap anywhere, on the beat. Each scene shows you its rhythm first, then it’s your turn. The last part mixes them all, faster. Get an OK or better to win.',
  },
];

export const MINIGAME_MAP: Record<string, MinigameDef> = Object.fromEntries([...MINIGAMES, ...FAKE_AD_GAMES].map((g) => [g.id, g]));

export const pickMinigame = (rng: Rng): MinigameDef => pick(rng, MINIGAMES);
