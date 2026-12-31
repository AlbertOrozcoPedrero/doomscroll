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

/** What a playable ad can open (switched off for now: balance playables.on). The songs played from the menu are in components/minigames/songs.ts. */
export const MINIGAMES: MinigameDef[] = [
  {
    id: 'skipBeat',
    name: tr('Never Skip a Beat'),
    icon: '🏋️',
    glyph: 'bolt',
    colors: ['#0c5a3b', '#5ee07a'],
    rules: () => tr('Tap anywhere, on the beat. Each scene shows you its rhythm first, then it’s your turn. The last part mixes them all, faster. Get an OK or better to win.'),
  },
];

export const MINIGAME_MAP: Record<string, MinigameDef> = Object.fromEntries(MINIGAMES.map((g) => [g.id, g]));

export const pickMinigame = (rng: Rng): MinigameDef => pick(rng, MINIGAMES);
