/**
 * Minigames for playable ads. Pure data: the components live in src/components/minigames.
 * A playable ad picks one of these at random (by the night's seed), so adding a game here
 * (plus its component) is all it takes to put it in the rotation.
 */
import type { Balance } from './balance';
import { pick, Rng } from './rng';
import { tr } from '../i18n';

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

/** The fake ad games (docs/fake-ad-games.md): one per category, with our characters. Their screen is MinigamesScreen.tsx (off the main menu since 2026-12-30). */
export const MINIGAMES: MinigameDef[] = [
  {
    id: 'skipBeat',
    name: tr('Never Skip a Beat'),
    icon: '🏋️',
    glyph: 'bolt',
    colors: ['#0c5a3b', '#5ee07a'],
    rules: () => tr('Tap anywhere, on the beat. Each scene shows you its rhythm first, then it’s your turn. The last part mixes them all, faster. Get an OK or better to win.'),
  },
  {
    id: 'bath',
    name: tr('Bath Time'),
    icon: '🛁',
    glyph: 'paw',
    colors: ['#2487a8', '#9fe3f2'],
    rules: (b) => tr`Scrub the mud off ${b.playables.bath.dogs} dogs in ${b.playables.bath.seconds} s. When a dog trembles, let go: it’s about to shake. Get soaked ${b.playables.bath.maxSoaked} times and you lose.`,
  },
  {
    id: 'orderUp',
    name: tr('Order Up!'),
    icon: '☕',
    glyph: 'cup',
    colors: ['#8a1a4a', '#ff8fb0'],
    rules: (b) =>
      tr`Tap a dish on the counter to pick it up, tap a table to take it there. You can carry two. Serve ${b.playables.orderUp.goal} customers in ${b.playables.orderUp.seconds} s to win. If ${b.playables.orderUp.maxAngry} leave without their food, you lose.`,
  },
  {
    id: 'boarding',
    name: tr('Final Boarding'),
    icon: '✈️',
    glyph: 'plane',
    colors: ['#2451b3', '#8cc4ff'],
    rules: () => tr('Slide left and right: your followers follow you to the plane. Pick the better gate of each pair and keep them away from what’s in the way. Fill every seat to win.'),
  },
];

export const MINIGAME_MAP: Record<string, MinigameDef> = Object.fromEntries(MINIGAMES.map((g) => [g.id, g]));

export const pickMinigame = (rng: Rng): MinigameDef => pick(rng, MINIGAMES);
