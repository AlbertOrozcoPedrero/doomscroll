/**
 * Run store: the save (the whole run: weeks, upgrades, shop, open pack)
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
  reroll,
  startPack,
  buyVoucher } from '../game/shop';
import { buyFriend, buyObject, newFriendSet, sellFriendAt, sellObjectAt, setShopStage } from '../game/friendShop';
import { likeGift, openGift, replyGift } from '../game/giftShop';
import { Difficulty } from '../game/balance';
import { LOCATION_EVENT_MAP } from '../game/locationEvents';
import { MINOR_BOSS_WEEKDAY } from '../game/run';

/** Practice events happen on Saturday of week 1 (weekdays count from 0 = Monday) */
const PRACTICE_DAY = MINOR_BOSS_WEEKDAY + 1;
/** The practice shop's clout: enough to buy everything */
export const PRACTICE_SHOP_CLOUT = 99999;
import { NightResult, SaveData, ShopStage } from '../game/types';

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
  /** Try the morning shop's stages (Friends, then the grid) with 99999 clout: a throwaway run, yours is kept aside */
  practiceShop(): void;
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
  /** the shop's Friends stage (friendShop.ts) */
  buyFriend(offerId: string): void;
  sellFriend(index: number): void;
  newFriendSet(): void;
  /** the same stage's "Amazin' offer" row: objects */
  buyObject(offerId: string): void;
  sellObject(index: number): void;
  /** stage 2: open a gift box (the first each morning is free) */
  openGift(boxId: string): void;
  /** stage 2: answer her "good morning" */
  giftReply(reply: number): void;
  /** stage 2: double-tap her selfie */
  giftLike(): void;
  setShopStage(stage: ShopStage): void;
  openPack(offerId: string): void;
  pickFromPack(key: string): void;
  closePack(): void;
  setDifficulty(d: Difficulty): void;
  buyVoucher(id: string): void;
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
    practiceShop: () => {
      const real = get().realSave ?? get().save;
      if (!real) return;
      // a morning after night 1 (the first shop), on your run's difficulty and place
      const practice: SaveData = ensureShop({ ...newRun(real), day: 2, firstNightDone: true, history: ['played'], clout: PRACTICE_SHOP_CLOUT });
      set({ realSave: real, save: practice, screen: { name: 'home' } });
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
    // (the practice shop's Night button leaves it: back to the menu, your run comes back)
    toWeek: () => (get().realSave && !get().save?.practiceEvent ? get().endPractice() : set({ screen: { name: 'week' } })),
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
    buyFriend: (id) => edit((s) => buyFriend(s, id)),
    sellFriend: (i) => edit((s) => sellFriendAt(s, i)),
    newFriendSet: () => edit((s) => newFriendSet(s)),
    buyObject: (id) => edit((s) => buyObject(s, id)),
    sellObject: (i) => edit((s) => sellObjectAt(s, i)),
    openGift: (boxId) => edit((s) => openGift(s, boxId)),
    giftReply: (reply) => edit((s) => replyGift(s, reply)),
    giftLike: () => edit(likeGift),
    setShopStage: (stage) => edit((s) => setShopStage(s, stage)),
    openPack: (id) => edit((s) => startPack(s, id)),
    pickFromPack: (key) => edit((s) => pickFromPack(s, key)),
    closePack: () => edit((s) => closePack(s)),
    setDifficulty: (d) => edit((s) => (s.difficulty === d ? s : { ...s, difficulty: d })),
    buyVoucher: (id) => edit((s) => buyVoucher(s, id)),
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
