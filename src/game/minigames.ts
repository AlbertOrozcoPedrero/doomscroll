/**
 * Minigames for playable ads. Pure data: the components live in src/components/minigames.
 * A playable ad picks one of these at random (by the night's seed), so adding a game here
 * (plus its component) is all it takes to put it in the rotation.
 */
import type { Balance } from './balance';
import { pick, Rng } from './rng';

/** The bad posts: bombs in every minigame */
export const BOMB_TYPES = ['ex', 'ads', 'news'] as const;

export interface MinigameDef {
  id: string;
  name: string;
  /** emoji shown on the ad */
  icon: string;
  colors: [string, string];
  /** How to win, in one line (chips allowed) */
  rules: (b: Balance) => string;
}

export const MINIGAMES: MinigameDef[] = [
  {
    id: 'likeRush',
    name: 'Like Rush',
    icon: '💘',
    colors: ['#2b0f3a', '#ff3b5c'],
    rules: (b) =>
      `Tap every post that flies up to like it: let one get away and you lose. Like all ${b.playables.likeRush.good} to win. Don't touch [type:ex], [type:ads] or [type:news]: ${b.playables.likeRush.maxBombs} and you lose.`,
  },
  {
    id: 'feedNinja',
    name: 'Feed Ninja',
    icon: '🥷',
    colors: ['#0b1a2e', '#1f9d57'],
    rules: (b) =>
      `Posts get thrown up: swipe through every one before it falls (drop one and you lose). Slice all ${b.playables.feedNinja.good} to win. [type:ex], [type:ads] and [type:news] are bombs: ${b.playables.feedNinja.maxBombs} and you lose.`,
  },
  {
    id: 'frogHop',
    name: 'Doom Crossing',
    icon: '🚦',
    colors: ['#141a2c', '#2f6a4a'],
    rules: (b) =>
      `You're a like: cross to the top. Swipe to hop (tap = forward). Step on all ${b.playables.frogHop.goods} posts to like them first, the top is locked until you do. Cars are [type:ex], [type:ads] and [type:news]: get hit and you lose. Fences and rivers only let you through at the gaps.`,
  },
];

export const MINIGAME_MAP: Record<string, MinigameDef> = Object.fromEntries(MINIGAMES.map((g) => [g.id, g]));

export const pickMinigame = (rng: Rng): MinigameDef => pick(rng, MINIGAMES);
