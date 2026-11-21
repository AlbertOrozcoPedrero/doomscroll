/**
 * Scenario builders: put the game in any situation, then drive it.
 *
 *   const save = makeSave({ friends: ['food-see'] });
 *   const store = makeNightStore(save, { saved: [postOf({ id: 's1', type: 'pets' })], battery: 3 });
 *   store.getState().open('saved');
 *   store.getState().showSaved('s1');
 */
import { newSave } from '../src/game/economy';
import { ctxFromSave, startNight } from '../src/game/engine';
import type { ActiveCombo, ComboMatch, NightState, Post, SaveData, TypeId } from '../src/game/types';
import { createNightStore, Fx, NightPhase, NightOverlay, NightStore } from '../src/state/nightStore';

/** A save that has already played its first night (so no tutorial-only rules). */
export const makeSave = (o: Partial<SaveData> = {}): SaveData => ({ ...newSave(1), firstNightDone: true, ...o });

let n = 0;
/** A hand-made post. Only `type` is required; everything else has sane defaults. */
export function postOf(o: Partial<Post> & { type: TypeId }): Post {
  const id = o.id ?? `fx${n++}`;
  const base: Post = {
    id,
    index: 0,
    channelId: `ch-${id}`,
    user: `@${id}`,
    avatar: '🙂',
    kind: 'photo',
    tags: [],
    caption: `post ${id}`,
    emoji: '✨',
    colors: ['#222', '#333'],
    rarity: 'common',
    viewReward: 5,
    likeReward: 5,
    baseView: 5,
    baseLike: 5,
    viewSteps: [],
    likeSteps: [],
    sleepDelta: 0,
    combo: null,
    boost: 1,
    fromFollowed: null,
    share: null,
    shared: false,
    seen: false,
    liked: false,
    reported: false,
    saved: false,
    ...o,
  };
  return { ...base, gen: o.gen ?? { viewReward: base.viewReward, likeReward: base.likeReward, viewSteps: [], likeSteps: [] } };
}

/** An active linked effect ("If the next post is [X] (×remaining)"). */
export const combo = (match: ComboMatch, remaining: number, o: Partial<ActiveCombo> = {}): ActiveCombo => ({
  match,
  mult: 2,
  window: remaining,
  remaining,
  sourceEmoji: '🔥',
  key: 'fx-combo',
  ...o,
});

export type NightOverrides = Partial<NightState> & {
  /** replaces the post on screen (already seen) */
  current?: Post;
  /** replaces the pre-generated next post */
  next?: Post;
};

/** A real startNight(), then overrides: every NightState field stays valid as the type grows. */
export function makeNight(save: SaveData, o: NightOverrides = {}): NightState {
  const { current, next, ...rest } = o;
  let night: NightState = { ...startNight(save), forgotToCharge: false, ...rest };
  const posts = night.posts.slice();
  if (current) posts[night.index] = { ...current, index: night.index, seen: true };
  if (next) posts[night.index + 1] = { ...next, index: night.index + 1, seen: false };
  night = { ...night, posts };
  return night;
}

export const ctxOf = (save: SaveData) => ctxFromSave(save);

/** A night store already playing (intro done), with every fx event recorded. */
export function makeNightStore(
  save: SaveData,
  o: NightOverrides = {},
  opts: { phase?: NightPhase; overlay?: NightOverlay; adReady?: boolean } = {},
): NightStore & { fx: Fx[] } {
  const fx: Fx[] = [];
  const store = createNightStore(
    save,
    { fx: (e) => fx.push(e), adReady: () => !!opts.adReady },
    { night: makeNight(save, o), phase: opts.phase ?? 'playing', overlay: opts.overlay ?? null },
  );
  return Object.assign(store, { fx });
}
