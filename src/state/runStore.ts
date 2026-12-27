/**
 * Run store: the save (the whole run: weeks, upgrades, shop, open pack)
 * and which screen you're on. Every change goes through an action that reads the *latest* save
 * (never a stale prop), and the save is written to storage by a single subscription.
 */
import { create } from 'zustand';
import { newRun } from '../game/economy';
import { applyResult } from '../game/engine';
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
import { applyOwned, applyPack, buyObjectPack, closeObjectPack } from '../game/objectPack';
import { LOCATION_EVENT_MAP } from '../game/locationEvents';
import { NIGHTS_PER_ROUND, skipNight } from '../game/run';

/** Practice events happen on the first boss's night */
const PRACTICE_DAY = NIGHTS_PER_ROUND;
import { NightResult, SaveData, ShopStage } from '../game/types';

export type Screen =
  /** `events`: open the Events screen on this event (coming back from a practice night) */
  | { name: 'menu'; events?: string }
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
  toHome(): void;
  toRound(): void;
  /** The next batch of posts (`intro` false: straight on from the round's screen) */
  playNight(intro?: boolean): void;
  /** Start a new run (as the last character when not given) */
  newRun(character?: string): void;
  abandon(): void;
  /** Skip tonight for its reward: no posts, no shop */
  skipNight(): void;
  /** The night is over: bank it and go to what it paid, then the shop (or the summary when the run is over) */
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
  /** Object packs: buy one (it opens at once), use one of its objects on posts it drew, close it (Done / Skip) */
  buyObjectPack(offerId: string): void;
  applyPackObject(index: number, postIds: string[]): void;
  /** one of your own objects, on the open pack's posts */
  applyOwnedObject(index: number, postIds: string[]): void;
  closeObjectPack(): void;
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
      // a boss night (events only happen on those), the first
      const practice: SaveData = { ...newRun(real), location: ev.location, day: PRACTICE_DAY, practiceEvent: id };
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
      // After a skip there's no shop: back to the round.
      else if (s.history[s.history.length - 1] === 'skipped') set({ screen: { name: 'round' } });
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
    toHome: () => set({ screen: { name: 'home' } }),
    toRound: () => set({ screen: { name: 'round' } }),
    playNight: (intro = true) => set({ screen: { name: 'night', key: Date.now(), intro } }),
    newRun: (character) => {
      const s = get().save;
      if (!s) return;
      set({ save: ensureShop(newRun(character ? { ...s, character } : s)), screen: { name: 'night', key: Date.now() } });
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
      // On to what it paid. Game over / won have their summary.
      set({ save: ended ? next : ensureShop(next), screen: ended ? { name: 'summary', result, first } : { name: 'payout', result } });
    },

    buyOffer: (id) => edit((s) => buyOffer(s, id)),
    reroll: () => edit((s) => reroll(s)),
    buyFriend: (id) => edit((s) => buyFriend(s, id)),
    sellFriend: (i) => edit((s) => sellFriendAt(s, i)),
    newFriendSet: () => edit((s) => newFriendSet(s)),
    buyObject: (id) => edit((s) => buyObject(s, id)),
    sellObject: (i) => edit((s) => sellObjectAt(s, i)),
    buyObjectPack: (id) => edit((s) => buyObjectPack(s, id)),
    applyPackObject: (i, ids) => edit((s) => applyPack(s, i, ids)),
    applyOwnedObject: (i, ids) => edit((s) => applyOwned(s, i, ids)),
    closeObjectPack: () => edit((s) => closeObjectPack(s)),
    openGift: (boxId) => edit((s) => openGift(s, boxId)),
    giftReply: (reply) => edit((s) => replyGift(s, reply)),
    giftLike: () => edit(likeGift),
    setShopStage: (stage) => edit((s) => setShopStage(s, stage)),
    openPack: (id) => edit((s) => startPack(s, id)),
    pickFromPack: (key) => edit((s) => pickFromPack(s, key)),
    closePack: () => edit((s) => closePack(s)),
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
