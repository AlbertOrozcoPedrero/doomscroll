/**
 * Run store: the save (the whole run: weeks, friends, apps, upgrades, saved posts, shop, open pack)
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
  installApp,
  pickFromPack,
  reorderApps,
  reorderFriends,
  reroll,
  startPack,
  unfriend,
  uninstallApp, buyVoucher } from '../game/shop';
import { Difficulty } from '../game/balance';
import { makeDemoSave } from '../game/demo';
import { LOCATION_EVENT_MAP } from '../game/locationEvents';
import { MINOR_BOSS_WEEKDAY } from '../game/run';

/** Practice events happen on Saturday of week 1 (weekdays count from 0 = Monday) */
const PRACTICE_DAY = MINOR_BOSS_WEEKDAY + 1;
import { startTour, stopTour, TourEnd } from '../tour/tour';
import { NightResult, SaveData } from '../game/types';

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
  /** The guided demo is running: `save` is the demo's (in memory only) and this is the real one */
  realSave: SaveData | null;
  inDemo(): boolean;
  /** How to Play → guided demo (starts the tour) */
  startDemo(): void;
  /** Practice a location event: a throwaway night at its place where it happens on the first post (your run is kept aside, like the demo) */
  practiceEvent(id: string): void;
  /** Tour's final card / skip / leaving the demo */
  endDemo(choice: TourEnd): void;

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
  closePack(): void;
  setDifficulty(d: Difficulty): void;
  /** where account upgrades come from: offers + Account pack, or 2 weekly vouchers (today's shop is re-rolled) */
  setUpgradeMode(m: 'packs' | 'vouchers'): void;
  buyVoucher(id: string): void;

  // phone
  installApp(appId: string, replaceIndex?: number): void;
  uninstallApp(appId: string): void;
  reorderApps(order: string[]): void;
  reorderFriends(order: string[]): void;
  unfriend(id: string): void;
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
    inDemo: () => get().realSave !== null,
    startDemo: () => {
      const real = get().realSave ?? get().save;
      if (!real) return;
      set({ realSave: real, save: makeDemoSave(), screen: { name: 'night', key: Date.now() } });
      startTour(0);
    },
    practiceEvent: (id) => {
      const real = get().realSave ?? get().save;
      const ev = LOCATION_EVENT_MAP[id];
      if (!real || !ev) return;
      // a Saturday (events only happen on boss nights), week 1
      const practice: SaveData = { ...newRun({ ...real, location: ev.location }), day: PRACTICE_DAY, practiceEvent: id };
      set({ realSave: real, save: practice, screen: { name: 'night', key: Date.now() } });
    },
    endDemo: (choice) => {
      // 'keep': the tour is over but you keep playing the demo save
      if (choice === 'keep') return stopTour();
      stopTour();
      const real = get().realSave;
      if (!real) return;
      set({ save: real, realSave: null, screen: { name: 'menu' } });
      if (choice === 'newRun') get().newRun();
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
      // leaving the demo puts your real run back
      if (get().realSave) return get().endDemo('menu');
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
    closePack: () => edit((s) => closePack(s)),
    setDifficulty: (d) => edit((s) => (s.difficulty === d ? s : { ...s, difficulty: d })),
    setUpgradeMode: (m) => edit((s) => ((s.upgradeMode ?? 'packs') === m ? s : ensureShop({ ...s, upgradeMode: m, vouchers: undefined, shop: null }))),
    buyVoucher: (id) => edit((s) => buyVoucher(s, id)),

    installApp: (id, i) => edit((s) => installApp(s, id, i)),
    uninstallApp: (id) => edit((s) => uninstallApp(s, id)),
    reorderApps: (o) => edit((s) => reorderApps(s, o)),
    reorderFriends: (o) => edit((s) => reorderFriends(s, o)),
    unfriend: (id) => edit((s) => unfriend(s, id)),
  };
});

/** Write every change of the save to storage. Returns the unsubscribe function. */
export function persistRun(write: (s: SaveData) => void): () => void {
  return useRunStore.subscribe((state, prev) => {
    // the demo save is never written
    if (state.realSave) return;
    if (state.save && state.save !== prev.save) write(state.save);
  });
}
