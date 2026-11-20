/**
 * Minigames for playable ads. Pure data: the components live in src/components/minigames.
 * A playable ad picks one of these at random (by the night's seed), so adding a game here
 * (plus its component) is all it takes to put it in the rotation.
 */
import type { Balance } from './balance';
import { pick, Rng } from './rng';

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
      `Like ${b.playables.likeRush.target} posts in ${b.playables.likeRush.seconds}s. Don't touch [type:ex], [type:ads] or [type:news]: ${b.playables.likeRush.maxBombs} and you lose.`,
  },
];

export const MINIGAME_MAP: Record<string, MinigameDef> = Object.fromEntries(MINIGAMES.map((g) => [g.id, g]));

export const pickMinigame = (rng: Rng): MinigameDef => pick(rng, MINIGAMES);
