/**
 * Run store: the save (the whole run: weeks, upgrades, shop, open pack)
 * and which screen you're on. Every change goes through an action that reads the *latest* save
 * (never a stale prop), and the save is written to storage by a single subscription.
 */
import { create } from 'zustand';
import { newRun } from '../game/economy';
import { applyResult } from '../game/engine';
import {
  ensureShop,
  buyVoucher, changeBoss } from '../game/shop';
import { buyFriend, buyObject, newFriendSet, sellFriendAt, sellObjectAt } from '../game/friendShop';
import { applyOwned, applyPack, buyObjectPack, closeObjectPack } from '../game/objectPack';
import { canPlayAs, characterOf } from '../game/characters';
import { guidedSave, guidedShop } from '../game/guidedRun';
import { moveFriend } from '../game/friends';
import { moveObject } from '../game/objects';
import { Going, newRecord, RunRecord, Tonight, wrote } from '../game/record';
import { NightResult, SaveData } from '../game/types';
import { TRYING } from '../trying';
import { usePremium } from './premium';

export type Screen =
  /** `newRun`: straight on to starting one */
  | { name: 'menu'; newRun?: boolean }
  /** the shop */
  | { name: 'home' }
  /** right after a batch you beat: what it paid, then the shop */
  | { name: 'payout'; result: NightResult }
  /** after the shop: the round's three targets, Skip */
  | { name: 'round' }
  /** a batch of posts. `intro` false: straight on from there, without picking the phone up */
  | { name: 'night'; key: number; intro?: boolean }
  | { name: 'summary'; result: NightResult; first: boolean };

export interface RunState {
  save: SaveData | null;
  screen: Screen;
  /** During the guided run: your own save, untouched. `save` is the lesson's, which is never stored */
  kept: SaveData | null;
  /** The target you're on, after your last action (null: not on one) */
  tonight: Tonight | null;
  /** Everything you've done this run (record.ts); null: it started before runs were written down */
  record: RunRecord | null;

  /** Loaded from storage at startup (a finished run starts fresh; the shop is stocked unless you skipped). */
  hydrate(loaded: SaveData, going?: Going): void;
  /** The target's posts, after each action (NightScreen) */
  keepNight(t: Tonight): void;
  /** Writes an action down in the run's record. The guided run's aren't */
  did(act: string): void;
  /** Escape hatch for small edits: `apply(s => ({ ...s, feed }))` — always gets the latest save. */
  apply(fn: (s: SaveData) => SaveData): void;

  // navigation
  canContinue(): boolean;
  resume(): void;
  /** `newRun`: straight on to picking who you play as */
  toMenu(newRun?: boolean): void;
  toHome(): void;
  toRound(): void;
  /** The next batch of posts (`intro` false: straight on from the round's screen) */
  playNight(intro?: boolean): void;
  /** Start a new run (as the last character, on the last difficulty, when not given). One that needs Premium, without it: back to the menu */
  newRun(character?: string, difficulty?: number): void;
  abandon(): void;
  /** The guided run (state/guide.ts), and back to your own save */
  startGuided(): void;
  endGuided(newRun?: boolean): void;
  /** The night is over: bank it and go to what it paid, then the shop (or the summary when the run is over) */
  bankNight(result: NightResult): void;

  moveFriend(from: number, to: number): void;
  moveObject(from: number, to: number): void;

  // shop
  /** the shop's Friends stage (friendShop.ts) */
  buyFriend(offerId: string): void;
  sellFriend(index: number): void;
  newFriendSet(): void;
  /** the same stage's "Amazin' offer" row: objects */
  buyObject(offerId: string): void;
  sellObject(index: number): void;
  /** Object packs: buy one (it opens at once), use one of its objects on posts it drew, close it (Done / Skip) */
  buyObjectPack(offerId: string): void;
  applyPackObject(index: number, postIds: string[]): void;
  /** one of your own objects, on the open pack's posts */
  applyOwnedObject(index: number, postIds: string[]): void;
  closeObjectPack(): void;
  buyVoucher(id: string): void;
  changeBoss(): void;
}

export const useRunStore = create<RunState>()((set, get) => {
  // `act`: what you did, for the run's record (only if it changed something)
  const edit = (fn: (s: SaveData) => SaveData, act?: string) => {
    const { save: s, kept, record } = get();
    if (!s) return;
    const next = fn(s);
    if (next !== s) set({ save: next, ...(act && !kept ? { record: wrote(record, act) } : {}) });
  };
  return {
    save: null,
    screen: { name: 'menu' },
    kept: null,
    tonight: null,
    record: null,

    hydrate: (kept, going) => {
      // (Test mode is only for us: a player's save can't have it on)
      const loaded = kept.test && !TRYING ? { ...kept, test: undefined } : kept;
      const over = loaded.runOver || loaded.runWon;
      set({ save: ensureShop(over ? newRun(loaded) : loaded), screen: { name: 'menu' }, tonight: (!over && going?.tonight) || null, record: (!over && going?.record) || null });
    },
    keepNight: (tonight) => {
      if (!get().kept) set({ tonight });
    },
    did: (act) => {
      const { kept, record } = get();
      if (!kept && record) set({ record: wrote(record, act) });
    },
    apply: edit,

    canContinue: () => {
      const { save: s, tonight } = get();
      return !!s && (s.day > 1 || !!tonight) && !s.runOver && !s.runWon;
    },
    resume: () => {
      const s = get().save;
      if (!s) return;
      // on a target: where you left it
      if (get().tonight) return set({ screen: { name: 'night', key: Date.now(), intro: false } });
      // The very first night (and every new run) starts straight away: no shop before you've played.
      if (!s.firstNightDone || s.day === 1) set({ screen: { name: 'night', key: Date.now() } });
      else set({ screen: { name: 'home' } });
    },
    toMenu: (newRun) => set({ screen: { name: 'menu', ...(newRun ? { newRun } : {}) } }),
    toHome: () => set({ screen: { name: 'home' } }),
    toRound: () => set({ screen: { name: 'round' } }),
    playNight: (intro = true) => set({ screen: { name: 'night', key: Date.now(), intro } }),
    newRun: (character, difficulty) => {
      const s = get().save;
      if (!s) return;
      if (!canPlayAs(character ?? characterOf(s).id, usePremium.getState().owned)) return set({ screen: { name: 'menu' } });
      const save = ensureShop(newRun({ ...s, ...(character ? { character } : {}), ...(difficulty ? { difficulty } : {}) }));
      set({ save, tonight: null, record: newRecord(save), screen: { name: 'night', key: Date.now() } });
    },
    abandon: () => {
      const s = get().save;
      if (s) set({ save: newRun(s), tonight: null, record: null });
    },
    startGuided: () => {
      const own = get().kept ?? get().save;
      if (own) set({ kept: own, save: { ...guidedSave(), feed: own.feed }, screen: { name: 'night', key: Date.now(), intro: false } });
    },
    endGuided: (newRun) => {
      const { kept } = get();
      if (kept) set({ save: kept, kept: null, screen: { name: 'menu', ...(newRun ? { newRun } : {}) } });
    },
    bankNight: (result) => {
      const cur = get().save;
      if (!cur) return;
      const first = cur.day === 1;
      // Bank the night immediately so quitting afterwards loses nothing.
      const next = applyResult(cur, result);
      const ended = next.runOver || next.runWon;
      // On to what it paid. Game over / won have their summary.
      const { kept, record } = get();
      const wroteIt = record && { ...wrote(record, `E:${result.total}`), ends: record.ends + 1, ...(ended ? { over: true as const } : {}) };
      set({ ...(kept ? {} : { tonight: null, record: wroteIt }), save: ended ? next : get().kept ? guidedShop(next) : ensureShop(next), screen: ended ? { name: 'summary', result, first } : { name: 'payout', result } });
    },

    moveFriend: (from, to) => edit((s) => moveFriend(s, from, to), `mf:${from},${to}`),
    moveObject: (from, to) => edit((s) => moveObject(s, from, to), `mo:${from},${to}`),

    buyFriend: (id) => edit((s) => buyFriend(s, id), `bf:${id}`),
    // (the lesson needs what's in it: nothing is sold or changed there)
    sellFriend: (i) => get().kept || edit((s) => sellFriendAt(s, i), `sf:${i}`),
    newFriendSet: () => get().kept || edit((s) => newFriendSet(s), 'r'),
    buyObject: (id) => edit((s) => buyObject(s, id), `bo:${id}`),
    sellObject: (i) => get().kept || edit((s) => sellObjectAt(s, i), `so:${i}`),
    buyObjectPack: (id) => edit((s) => buyObjectPack(s, id), `bp:${id}`),
    applyPackObject: (i, ids) => edit((s) => applyPack(s, i, ids), `u:${i};${ids}`),
    applyOwnedObject: (i, ids) => edit((s) => applyOwned(s, i, ids), `w:${i};${ids}`),
    closeObjectPack: () => edit((s) => closeObjectPack(s), 'c'),
    buyVoucher: (id) => edit((s) => buyVoucher(s, id), `bv:${id}`),
    changeBoss: () => edit((s) => changeBoss(s), 'bb'),
  };
});

/** Write every change of the save to storage (your own: never the guided run's). Returns the unsubscribe function. */
export function persistRun(write: (s: SaveData, going: Going) => void): () => void {
  return useRunStore.subscribe((state, prev) => {
    const { save, tonight, record } = state;
    if (save && !state.kept && !prev.kept && (save !== prev.save || tonight !== prev.tonight || record !== prev.record)) write(save, { tonight, record });
  });
}
