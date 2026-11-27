/**
 * Run store: the save (the whole run: weeks, friends, upgrades, saved posts, shop, open pack)
 * and which screen you're on. Every change goes through an action that reads the *latest* save
 * (never a stale prop), and the save is written to storage by a single subscription.
 */
import { create } from 'zustand';
import type { LocationId } from '../game/locations';
import { newRun } from '../game/economy';
import { applyResult } from '../game/engine';
import { skipNight } from '../game/run';
import {
  buyOffer,
  closePack,
  ensureShop,
  pickFromPack,
  useFromPack,
  sellItem,
  useItemInShop,
  buyAndUseOffer,
  useBagItemOnPack,
  reorderFriends,
  reroll,
  startPack,
  unfriend,
  buyVoucher } from '../game/shop';
import { Difficulty } from '../game/balance';
import { LOCATION_EVENT_MAP } from '../game/locationEvents';
import { MINOR_BOSS_WEEKDAY } from '../game/run';

/** Practice events happen on Saturday of week 1 (weekdays count from 0 = Monday) */
const PRACTICE_DAY = MINOR_BOSS_WEEKDAY + 1;
import { NightResult, SaveData } from '../game/types';
import { dismissNotice } from '../game/runInfo';

export type Screen =
  /** `events`: open the Events screen on this event (coming back from a practice night) */
  | { name: 'menu'; events?: string }
  /** `morning`: play the wake-up animation (grab the phone) before the shop */
  | { name: 'home'; morning?: boolean }
  | { name: 'week' }
  | { name: 'night'; key: number }
  | { name: 'summary'; result: NightResult; first: boolean };

export interface RunState {
  save: SaveData | null;
  screen: Screen;
  /** A practice night is running: `save` is the practice one (in memory only) and this is your real run */
  realSave: SaveData | null;
  /** Practice a location event: a throwaway night at its place where it happens on the first post (your run is kept aside) */
  practiceEvent(id: string): void;
  /** Leave a practice night: your real run comes back */
  endPractice(): void;

  /** Loaded from storage at startup (a finished run starts fresh; the shop is stocked unless you skipped). */
  hydrate(loaded: SaveData): void;
  /** Escape hatch for small edits: `apply(s => ({ ...s, difficulty }))` — always gets the latest save. */
  apply(fn: (s: SaveData) => SaveData): void;

  // navigation
  canContinue(): boolean;
  resume(): void;
  toMenu(): void;
  /** Leave a practice night back to the main menu's Events screen (on that event) */
  backToEvents(): void;
  toWeek(): void;
  toHome(): void;
  playNight(): void;
  /** Start a fresh run (optionally on another difficulty) */
  /** Start a new run (keeps the last difficulty / location when not given) */
  newRun(difficulty?: Difficulty, location?: LocationId): void;
  abandon(): void;
  skipNight(): void;
  /** "Wake up": bank the night and go to the shop (or the summary when the run is over) */
  bankNight(result: NightResult): void;

  // shop
  buyOffer(offerId: string): void;
  reroll(): void;
  openPack(offerId: string): void;
  pickFromPack(key: string, replaceIndex?: number): void;
  /** use a tarot card from the open pack on posts it shows */
  useFromPack(key: string, ids: string[]): void;
  closePack(): void;
  setDifficulty(d: Difficulty): void;
  buyVoucher(id: string): void;

  // phone
  reorderFriends(order: string[]): void;
  unfriend(id: string): void;
  /** sell the item at `index` of your bag (half its price) */
  sellItem(index: number): void;
  /** use the item at `index` of your bag in the shop (friends / upgrades / packs items); what you got */
  useItemInShop(index: number): string[];
  /** buy an item offer and use it right away; what you got */
  buyAndUseOffer(offerId: string): string[];
  /** use a feed item from your bag on posts the open pack shows */
  useBagItemOnPack(index: number, ids: string[]): void;
  /** A friend notice was shown (toast + item flight) */
  dismissNotice(id: string): void;
}

export const useRunStore = create<RunState>()((set, get) => {
  const edit = (fn: (s: SaveData) => SaveData) => {
    const s = get().save;
    if (!s) return;
    const next = fn(s);
    if (next !== s) set({ save: next });
  };
  return {
    save: null,
    screen: { name: 'menu' },
    realSave: null,
    practiceEvent: (id) => {
      const real = get().realSave ?? get().save;
      const ev = LOCATION_EVENT_MAP[id];
      if (!real || !ev) return;
      // a Saturday (events only happen on boss nights), week 1
      const practice: SaveData = { ...newRun({ ...real, location: ev.location }), day: PRACTICE_DAY, practiceEvent: id };
      set({ realSave: real, save: practice, screen: { name: 'night', key: Date.now() } });
    },
    endPractice: () => {
      const real = get().realSave;
      if (!real) return;
      set({ save: real, realSave: null, screen: { name: 'menu' } });
    },

    hydrate: (loaded) => {
      const s = loaded.runOver || loaded.runWon ? newRun(loaded) : loaded;
      const skippedLast = s.history[s.history.length - 1] === 'skipped';
      set({ save: skippedLast ? s : ensureShop(s), screen: { name: 'menu' } });
    },
    apply: edit,

    canContinue: () => {
      const s = get().save;
      return !!s && s.day > 1 && !s.runOver && !s.runWon;
    },
    resume: () => {
      const s = get().save;
      if (!s) return;
      // The very first night (and every new run) starts straight away: no shop before you've played.
      if (!s.firstNightDone || s.day === 1) set({ screen: { name: 'night', key: Date.now() } });
      // After a skip there's no shop: back to the week overview.
      else if (s.history[s.history.length - 1] === 'skipped') set({ screen: { name: 'week' } });
      else set({ screen: { name: 'home' } });
    },
    toMenu: () => {
      // leaving a practice night puts your real run back
      if (get().realSave) return get().endPractice();
      set({ screen: { name: 'menu' } });
    },
    backToEvents: () => {
      const id = get().save?.practiceEvent;
      get().toMenu();
      set({ screen: { name: 'menu', events: id ?? '' } });
    },
    toWeek: () => set({ screen: { name: 'week' } }),
    toHome: () => set({ screen: { name: 'home' } }),
    playNight: () => set({ screen: { name: 'night', key: Date.now() } }),
    newRun: (difficulty, location) => {
      const s = get().save;
      if (!s) return;
      set({ save: ensureShop(newRun({ ...s, ...(difficulty ? { difficulty } : {}), ...(location ? { location } : {}) })), screen: { name: 'night', key: Date.now() } });
    },
    abandon: () => edit((s) => newRun(s)),
    skipNight: () => edit((s) => skipNight(s)),
    bankNight: (result) => {
      const cur = get().save;
      if (!cur) return;
      const first = cur.day === 1;
      // Bank the night immediately so quitting afterwards loses nothing.
      const next = applyResult(cur, result);
      const ended = next.runOver || next.runWon;
      // The "Good morning" summary is skipped: straight to the shop. Game over / won still show it.
      set({ save: ended ? next : ensureShop(next), screen: ended ? { name: 'summary', result, first } : { name: 'home', morning: true } });
    },

    buyOffer: (id) => edit((s) => buyOffer(s, id)),
    reroll: () => edit((s) => reroll(s)),
    openPack: (id) => edit((s) => startPack(s, id)),
    pickFromPack: (key, i) => edit((s) => pickFromPack(s, key, i)),
    useFromPack: (key, ids) => edit((s) => useFromPack(s, key, ids)),
    closePack: () => edit((s) => closePack(s)),
    setDifficulty: (d) => edit((s) => (s.difficulty === d ? s : { ...s, difficulty: d })),
    buyVoucher: (id) => edit((s) => buyVoucher(s, id)),

    reorderFriends: (o) => edit((s) => reorderFriends(s, o)),
    unfriend: (id) => edit((s) => unfriend(s, id)),
    sellItem: (i) => edit((s) => sellItem(s, i)),
    useItemInShop: (i) => {
      let got: string[] = [];
      edit((s) => {
        const r = useItemInShop(s, i);
        got = r.got;
        return r.save;
      });
      return got;
    },
    buyAndUseOffer: (id) => {
      let got: string[] = [];
      edit((s) => {
        const r = buyAndUseOffer(s, id);
        got = r.got;
        return r.save;
      });
      return got;
    },
    useBagItemOnPack: (i, ids) => edit((s) => useBagItemOnPack(s, i, ids)),
    dismissNotice: (id) => edit((s) => dismissNotice(s, id)),
  };
});

/** Write every change of the save to storage. Returns the unsubscribe function. */
export function persistRun(write: (s: SaveData) => void): () => void {
  return useRunStore.subscribe((state, prev) => {
    // a practice save is never written
    if (state.realSave) return;
    if (state.save && state.save !== prev.save) write(state.save);
  });
}
