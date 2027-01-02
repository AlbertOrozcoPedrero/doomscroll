/**
 * A run written down: its seed and everything you did, in order. The game is seeded, so that's enough to play it again
 * exactly (replay.ts). Its words, with a space between:
 *
 *   N          the target's posts start
 *   l s v      like · scroll on · save the post (or take it out)
 *   ts tl      the post's time ran out (difficulty.ts): it was scrolled on, or liked with no skips left
 *   p:i  o:i   put back the saved post i · use your object i on the post
 *   a:i        ask your friend i for its favour
 *   g:0|1  gp:key  gx   a playable ad lost or won · a prize taken · done with the prizes
 *   E:total    the target ends, with this much dopamine (a replay checks it)
 *   mf:a,b  mo:a,b      move a friend · an object
 *   bf:id  bo:id  bp:id  bv:id   buy a friend, an object, a pack, a voucher · r   new offers · bb   change the boss
 *   sf:i   so:i         sell a friend, an object
 *   u:i;ids  w:i;ids    use the pack's thing i, or your own object i, on these posts · c   close the pack
 *   X          the run was left before its end
 */
import app from '../../app.json';
import { BASE } from './balance';
import { difficultyOf } from './difficulty';
import { FRIENDS } from './friends';
import { OBJECTS } from './objects';
import { randomId } from '../server';
import { hash } from './rng';
import { NightState, SaveData } from './types';

export interface RunRecord {
  /** random: the same run sent again replaces itself */
  id: string;
  /** the game it was played on (gameVersion) */
  v: string;
  seed: number;
  who?: string;
  test?: true;
  /** none: the first */
  difficulty?: number;
  /** runs finished and won before this one: how well they know the game */
  runs: number;
  wins: number;
  acts: string;
  /** targets played to their end */
  ends: number;
  /** won or lost */
  over?: true;
}

/** The target you're on, as it is after your last action: the game opens where you left it */
export interface Tonight {
  v: string;
  phase: 'intro' | 'playing' | 'beaten' | 'outro-asleep' | 'end';
  night: NightState;
}
/** What's stored with the save */
export interface Going { tonight: Tonight | null; record: RunRecord | null }

/** (they change with the language) */
const TEXTS = new Set(['name', 'text', 'label', 'desc', 'description', 'blurb']);
let version: string | undefined;
/** The game's version and a mark of its numbers (they change without a new version while we make it): a run only plays the same on its own */
export const gameVersion = () => (version ??= `${app.expo.version}-${hash(JSON.stringify([BASE, FRIENDS, OBJECTS], (k, x) => (TEXTS.has(k) ? undefined : x))).toString(36)}`);

export const newRecord = (s: SaveData): RunRecord => ({
  id: randomId(),
  v: gameVersion(),
  seed: s.seed,
  ...(s.character ? { who: s.character } : {}),
  ...(s.test ? { test: true } : {}),
  ...(difficultyOf(s) > 1 ? { difficulty: difficultyOf(s) } : {}),
  runs: s.meta.runs,
  wins: Object.values(s.meta.wins).reduce((a, n) => a + n, 0),
  acts: '',
  ends: 0,
});
export const wrote = <R extends RunRecord | null>(r: R, act: string): R => (r ? { ...r, acts: r.acts ? `${r.acts} ${act}` : act } : r);
