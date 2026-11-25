/**
 * Night store: one per night. Holds the engine state (NightState), the night's phase and which
 * overlay is open, and exposes every player action. Screens only render from it and call actions,
 * so all rules live here or in the pure engine, and tests can seed any situation and drive it
 * without rendering anything.
 *
 * Side effects (haptics, floating "+N 🧠") go through the injected `fx` sink; ads are asked through
 * `adReady`, so tests can mock both.
 */
import { createStore, StoreApi } from 'zustand/vanilla';
import {
  canFollow,
  canPlay,
  describePlayable,
  eventRoll,
  finishMinigame,
  resolveLocationEvent,
  Ctx,
  ctxFromSave,
  endOutcome,
  finishNight,
  followCurrent,
  goToSleep,
  likeCurrent,
  nextPost,
  reportCurrent,
  revive,
  shareCurrent,
  shareTargets,
  startNight,
  tick,
  toggleSave,
  unfollowCurrent,
  useItem,
  useDeckItem,
  deckItemChoices,
} from '../game/engine';
import { applyActions } from '../game/events';
import { itemDeckChange, itemGrant, itemInfo } from '../game/items';
import { changes, deckPicks } from '../game/deck';
import { rngFor } from '../game/rng';
import { LOCATION_EVENT_MAP } from '../game/locationEvents';
import { PACK_NAMES } from '../game/packNames';
import { applyChoice, applyGrant, giftPack, itemSellValue, OpenPack, PRIZE_PACK, prizeChoices, unfriend, unfriendValue } from '../game/shop';
import { NightEnd, NightResult, NightState, SaveData } from '../game/types';
import { tourAllows as allows, tourNotify as notify } from '../tour/tour';

export type NightTab = 'foryou' | 'friends' | 'following' | 'apps';
export type NightPhase = 'intro' | 'playing' | 'prompt' | 'outro-asleep' | 'outro-battery' | 'end';
/** Only one thing can be open over the feed at a time. */
export type NightOverlay = null | 'items' | 'options' | 'active' | 'share' | 'sleepAsk' | 'exitAsk' | 'replaceApp' | 'ad' | 'look' | 'game' | 'prize' | 'deckPick';

/** A deck item being used (overlay 'deckPick'): its bag index, the posts it shows and the ones you picked */
export interface DeckPick {
  index: number;
  key: string;
  choices: string[];
  picked: string[];
}
export type HapticKind = 'select' | 'light' | 'medium' | 'heavy' | 'success' | 'warning' | 'error';
/** float: "+N 🧠" (with an icon label), or `text` instead of the number (a gift: "🔋 Power Bank") */
export type Fx = { type: 'float'; amount: number; label?: string; text?: string } | { type: 'haptic'; kind: HapticKind };

export interface NightDeps {
  fx?: (e: Fx) => void;
  /** Is a rewarded ad ready for this placement? (stay awake offer) */
  adReady?: (placement: 'stay_awake') => boolean;
  /** Change the run's save mid-night (a playable ad's prize). Default: only this store's copy. */
  editSave?: (fn: (s: SaveData) => SaveData) => void;
  /** Clock (tests pass their own) */
  now?: () => number;
}

/** The location event in progress (from its cue until it's won or the timer runs out) */
export interface ActiveEvent {
  id: string;
  /** Date.now() when it started / when time is up */
  startedAt: number;
  endsAt: number;
  taps: number;
  need: number;
}
/** A location event that just ended: which, how, and when (Date.now()) */
export interface EventResult {
  id: string;
  won: boolean;
  at: number;
}
/** How the event went (shown for a moment) */
export interface EventToast {
  won: boolean;
  text: string;
  /** chip text of what it gave / took */
  effect: string;
}

/**
 * Something to pick from, shown with the pack-opening flow: a won playable ad's free offers, or a free
 * pack (shares, likes, events). Free packs queue up in `night.pendingPacks` and open one after another.
 */
export interface Prize extends OpenPack {
  /** free packs still waiting after this one */
  queued: number;
}

export interface NightStoreState {
  save: SaveData;
  ctx: Ctx;
  night: NightState;
  phase: NightPhase;
  /** why the night ended, while the "stay awake" offer is up */
  prompt: NightEnd | null;
  overlay: NightOverlay;
  tab: NightTab;
  /** app waiting to replace one in a full dock */
  replaceApp: string | null;
  /** Looking around (overlay 'look'): the side the phone was moved to */
  lookDir: 'left' | 'right';
  /** A won playable ad's offers or a free pack (overlay 'prize') */
  prize: Prize | null;
  /** A deck item being used (overlay 'deckPick') */
  deckPick: DeckPick | null;
  /** Tonight's location event, while it runs */
  event: ActiveEvent | null;
  eventToast: EventToast | null;
  /** Swiping is locked until `until` (ms): you landed on a game post while scrolling fast */
  swipeLock: { until: number; ms: number } | null;
  /** Tonight's location event once it's over (the scene shows the aftermath: the TV goes dark, a spreadsheet on the screen…) */
  lastEvent: EventResult | null;

  /** swiping and idle drowsiness are frozen */
  isPaused(): boolean;

  /** the run's save changed mid-night (install / uninstall / unfriend / reorder) */
  setSave(save: SaveData): void;
  introDone(): void;
  tick(seconds: number): void;
  /** scroll to the next post; false if there was nowhere to go */
  swipe(): boolean;
  like(): void;
  report(): void;
  follow(): void;
  unfollow(): void;
  toggleSave(): void;
  shareTo(friendId: string): void;
  useItem(index: number): void;
  /** Use an item straight from the items bar (next to friends): same as useItem, without the items sheet */
  useItemFromBar(index: number): void;
  /** Sell an item from the bar (dragged onto Sell): half its price in clout. Also while a feed item's pick is open */
  sellItem(index: number): void;
  /** Sell (unfriend) a friend from the bar (dragged onto Sell): their unfriend value in clout. Also while a pick is open */
  sellFriend(id: string): void;
  /** Deck item pick: tap a post to pick / unpick it (up to balance.deck.picks; only posts it would change) */
  toggleDeckPick(cardId: string): void;
  /** Use the deck item on the picked posts (the item is used up); closing the pick instead keeps the item */
  confirmDeckPick(): void;
  confirmSleep(): void;
  open(o: Exclude<NightOverlay, null>): void;
  close(): void;
  setTab(t: NightTab): void;
  askReplace(appId: string): void;
  /** Swipe left / right: lower the phone and look around the place (pauses the night like any overlay) */
  look(dir: 'left' | 'right'): void;
  /** Start tonight's location event if its post has come (called after the intro and each swipe) */
  maybeStartEvent(): void;
  /** Practice: start this event now, on the post on screen, whatever tonight's schedule says */
  forceEvent(id: string): void;
  /** Touch the event's spot in the room (only while looking around) */
  eventTap(): void;
  /** A 'rub' spot: the finger was lifted before the end, the strokes start again from 0 */
  eventLift(): void;
  /** Called often by the screen: ends the event when its time is up */
  eventCheck(): void;
  clearEventToast(): void;
  /** Playable ad on screen: open its minigame */
  play(): void;
  /** The minigame ended: Play's reward (and Lose's penalty); a win opens the prize */
  endGame(won: boolean): void;
  /** Take one of the prize's free offers */
  pickPrize(key: string): void;
  /** Done with the prize (unpicked offers are lost); the next free pack, if any, opens */
  closePrize(): void;
  /** Open the next free pack waiting in `night.pendingPacks` (only when nothing else is on screen) */
  openNextPack(): void;
  /** result of the "stay awake" rewarded ad */
  stayAwake(watched: boolean): void;
  giveUp(): void;
  outroDone(): void;
  /** bank the night (the "Wake up" button) */
  finish(): NightResult;
}

export type NightStore = StoreApi<NightStoreState>;

const tabCount = (s: Pick<NightStoreState, 'tab' | 'save' | 'night'>) =>
  s.tab === 'friends' ? s.save.friends.length : s.tab === 'apps' ? s.save.apps.length : s.tab === 'following' ? s.night.followed.length : 1;

export function createNightStore(save: SaveData, deps: NightDeps = {}, init?: Partial<Pick<NightStoreState, 'night' | 'phase' | 'overlay' | 'tab'>>): NightStore {
  const fx = deps.fx ?? (() => {});
  const adReady = deps.adReady ?? (() => false);

  return createStore<NightStoreState>()((set, get) => {
    const editSave = deps.editSave ?? ((fn: (s: SaveData) => SaveData) => get().setSave(fn(get().save)));
    /** Apply a new night state + everything that follows from it (end of night, emptied tab). */
    const commit = (night: NightState) => {
      const s = get();
      const patch: Partial<NightStoreState> = { night };
      if (night.ended && s.phase === 'playing') {
        const out = endOutcome(s.ctx, night, adReady('stay_awake'))!;
        patch.overlay = null;
        patch.tab = 'foryou';
        if (out.kind === 'prompt') {
          patch.phase = 'prompt';
          patch.prompt = out.reason;
        } else {
          patch.phase = out.reason === 'battery' ? 'outro-battery' : 'outro-asleep';
          fx({ type: 'haptic', kind: 'error' });
        }
      }
      set(patch);
      const t = get();
      if (tabCount(t) === 0) set({ tab: 'foryou' });
      if (night.pendingPacks?.length) get().openNextPack();
    };
    /** Run an engine action on the current night; returns [before, after] or null if nothing changed. */
    const act = (fn: (n: NightState, ctx: Ctx) => NightState): [NightState, NightState] | null => {
      const { night, ctx } = get();
      if (night.ended) return null;
      const next = fn(night, ctx);
      if (next === night) return null;
      commit(next);
      // gifts: a float for each item that landed in the bag
      if (next.items.length > night.items.length) {
        const added = next.items.slice();
        for (const k of night.items) added.splice(added.indexOf(k), 1);
        for (const k of added) fx({ type: 'float', amount: 0, text: `${itemInfo(k).icon} ${itemInfo(k).name}` });
      }
      return [night, next];
    };

    /** Something closed: open the next free pack, else start a location event that was waiting */
    const afterOverlay = () => {
      get().openNextPack();
      get().maybeStartEvent();
    };

    /** The event is over: reward or penalty, and a toast saying how it went */
    const endEvent = (won: boolean) => {
      const s = get();
      if (!s.event) return;
      const def = LOCATION_EVENT_MAP[s.event.id];
      const t = s.ctx.b.locationEvents.events[s.event.id];
      set({ event: null, lastEvent: { id: s.event.id, won, at: Date.now() } });
      const r = act((n, ctx) => resolveLocationEvent(ctx, n, won));
      const gift = r?.[1].locEvent?.gift;
      const giftText = gift?.item ? `${itemInfo(gift.item).icon} ${itemInfo(gift.item).name}` : gift?.pack ? `📦 a free ${PACK_NAMES[gift.pack] ?? 'pack'}` : '';
      const effect = !t ? '' : won ? [...t.reward.map((e) => describePlayable(eventRoll(e, s.night.target, s.ctx.b))), giftText].filter(Boolean).join(' + ') : describePlayable(eventRoll(t.penalty, s.night.target, s.ctx.b));
      set({ eventToast: { won, text: won ? def?.wonText ?? 'Done!' : def?.lostText ?? 'Too late!', effect } });
      get().openNextPack();
      if (r && r[1].earned !== r[0].earned) fx({ type: 'float', amount: r[1].earned - r[0].earned });
      fx({ type: 'haptic', kind: won ? 'success' : 'error' });
    };

    const now = deps.now ?? (() => Date.now());
    /** When the post on screen arrived (to tell a fast swipe) */
    let arrivedAt = 0;
    return {
      save,
      ctx: ctxFromSave(save),
      night: init?.night ?? startNight(save),
      phase: init?.phase ?? 'intro',
      prompt: null,
      overlay: init?.overlay ?? null,
      tab: init?.tab ?? 'foryou',
      replaceApp: null,
      lookDir: 'right',
      prize: null,
      deckPick: null,
      event: null,
      eventToast: null,
      swipeLock: null,
      lastEvent: null,

      isPaused: () => {
        const s = get();
        return s.phase !== 'playing' || s.overlay !== null || s.tab !== 'foryou' || !!s.night.ended;
      },

      setSave: (next) => {
        set({ save: next, ctx: ctxFromSave(next) });
        if (tabCount(get()) === 0) set({ tab: 'foryou' });
      },

      introDone: () => {
        if (get().phase !== 'intro') return;
        set({ phase: 'playing' });
        const first = get().night.posts[get().night.index];
        if (first) fx({ type: 'float', amount: first.viewReward });
        get().maybeStartEvent();
      },

      tick: (seconds) => {
        if (get().isPaused()) return;
        act((n, ctx) => tick(ctx, n, seconds));
        // (belt and braces: an event whose post has come starts at the latest on the next second)
        get().maybeStartEvent();
      },

      swipe: () => {
        if (get().isPaused() || !allows('swipe')) return false;
        const t = now();
        const lock = get().swipeLock;
        // landed on a game while scrolling fast: it holds for a moment (the swipe bounces back)
        if (lock && t < lock.until) {
          fx({ type: 'haptic', kind: 'warning' });
          return false;
        }
        const before = get().night;
        const wasSeen = !!before.posts[before.index + 1]?.seen;
        const r = act((n, ctx) => nextPost(ctx, n));
        if (!r || r[1].index === before.index) return false;
        const pb = get().ctx.b.playables;
        const fast = arrivedAt > 0 && t - arrivedAt < pb.fastSwipeMs;
        arrivedAt = t;
        if (pb.swipeLock && fast && canPlay(r[1])) {
          const until = t + pb.swipeLockMs;
          set({ swipeLock: { until, ms: pb.swipeLockMs } });
          setTimeout(() => {
            if (get().swipeLock?.until === until) set({ swipeLock: null });
          }, pb.swipeLockMs);
        } else if (lock) set({ swipeLock: null });
        notify('swipe');
        get().maybeStartEvent();
        const seen = r[1].posts[r[1].index];
        if (seen && !wasSeen) {
          const hit = !!seen.hitCombos?.length;
          fx({ type: 'float', amount: seen.viewReward, label: hit ? '⚡' : undefined });
          fx({ type: 'haptic', kind: hit || seen.rarity === 'viral' ? 'success' : seen.viewReward < 0 ? 'warning' : 'select' });
        }
        return true;
      },

      like: () => {
        if (!allows('like')) return;
        const r = act((n, ctx) => likeCurrent(n, ctx));
        if (!r) return;
        notify('like');
        fx({ type: 'float', amount: r[1].earned - r[0].earned, label: 'heart' });
        fx({ type: 'haptic', kind: 'medium' });
      },
      report: () => {
        if (!allows('report')) return;
        if (act((n, ctx) => reportCurrent(ctx, n))) {
          fx({ type: 'haptic', kind: 'heavy' });
          notify('report');
        }
      },
      follow: () => {
        if (!allows('follow')) return;
        if (act((n, ctx) => (canFollow(n) ? followCurrent(ctx, n) : n))) {
          fx({ type: 'haptic', kind: 'light' });
          notify('follow');
        }
      },
      unfollow: () => {
        if (!allows('unfollow')) return;
        if (act((n, ctx) => unfollowCurrent(ctx, n))) fx({ type: 'haptic', kind: 'light' });
      },
      toggleSave: () => {
        if (!allows('save')) return;
        if (act((n, ctx) => toggleSave(n, ctx))) {
          fx({ type: 'haptic', kind: 'light' });
          notify('save');
        }
      },
      shareTo: (friendId) => {
        if (get().overlay !== 'share') return; // the sheet is closing (or was never open): ignore stray taps
        set({ overlay: null });
        if (!allows('share')) return;
        const r = act((n, ctx) => (shareTargets(ctx, n).includes(friendId) ? shareCurrent(ctx, n, friendId) : n));
        if (!r) return;
        notify('share');
        fx({ type: 'float', amount: r[1].earned - r[0].earned, label: 'share' });
        fx({ type: 'haptic', kind: 'success' });
      },
      sellItem: (index) => {
        const s = get();
        const key = s.night.items[index];
        // while playing: nothing open, or a feed item's pick (you may need the room)
        if (!key || s.phase !== 'playing' || s.night.ended || (s.overlay !== null && s.overlay !== 'deckPick')) return;
        // the item you're picking for can't be sold from under the pick
        if (s.overlay === 'deckPick' && s.deckPick?.index === index) return;
        const value = itemSellValue(s.save, key);
        const items = s.night.items.filter((_, i) => i !== index);
        // the pick points at a bag index: it moves down if the sold item was before it
        const dp = s.deckPick && s.deckPick.index > index ? { ...s.deckPick, index: s.deckPick.index - 1 } : s.deckPick;
        set({ night: { ...s.night, items }, deckPick: dp });
        editSave((sv) => ({ ...sv, clout: sv.clout + value }));
        fx({ type: 'float', amount: 0, text: `+${value} 👑` });
        fx({ type: 'haptic', kind: 'success' });
      },
      sellFriend: (id) => {
        const s = get();
        if (!s.save.friends.includes(id) || s.phase !== 'playing' || s.night.ended || (s.overlay !== null && s.overlay !== 'deckPick')) return;
        const value = unfriendValue(s.save, id);
        editSave((sv) => unfriend(sv, id));
        fx({ type: 'float', amount: 0, text: `+${value} 👑` });
        fx({ type: 'haptic', kind: 'success' });
      },
      useItemFromBar: (index) => {
        const s = get();
        // only while playing, nothing else open
        if (s.phase !== 'playing' || s.night.ended || s.overlay !== null || !allows('useItem')) return;
        set({ overlay: 'items' });
        get().useItem(index);
        if (get().overlay === 'items') set({ overlay: null });
      },
      useItem: (index) => {
        if (get().overlay !== 'items' || !allows('useItem')) return;
        const key = get().night.items[index];
        // deck items (Glow Up, Go Viral, Rebrand): show the posts to pick from first; the item is only used on confirm
        if (key && itemDeckChange(key)) {
          const { ctx, night } = get();
          const choices = deckItemChoices(ctx, night, index);
          if (!choices.length) return;
          set({ overlay: 'deckPick', deckPick: { index, key, choices, picked: [] } });
          notify('open:deckPick');
          return;
        }
        set({ overlay: null });
        // friend / upgrade grants change your save (like a pick from a pack): random friends or upgrade levels
        const grant = key ? itemGrant(key, get().ctx.b) : null;
        let got: string[] = [];
        if (grant) {
          const { night, save } = get();
          const r = applyGrant(save, grant, rngFor(save.seed, 'grant', night.day, night.seenCount, index, night.eventSeq ?? 0));
          got = r.got;
          editSave(() => r.save);
        }
        if (act((n, ctx) => useItem(ctx, n, index, got))) {
          // who you got / what levelled up (a proper animation comes later)
          for (const g of got) fx({ type: 'float', amount: 0, text: g });
          fx({ type: 'haptic', kind: 'success' });
          notify('useItem');
        }
      },
      toggleDeckPick: (cardId) => {
        const s = get();
        const dp = s.deckPick;
        if (s.overlay !== 'deckPick' || !dp || !dp.choices.includes(cardId)) return;
        if (dp.picked.includes(cardId)) return set({ deckPick: { ...dp, picked: dp.picked.filter((id) => id !== cardId) } });
        const ch = itemDeckChange(dp.key);
        const card = s.night.deck?.find((c) => c.id === cardId);
        if (!ch || !card || !changes(card, ch) || dp.picked.length >= deckPicks(ch, s.ctx.b)) return;
        set({ deckPick: { ...dp, picked: [...dp.picked, cardId] } });
        fx({ type: 'haptic', kind: 'light' });
      },
      confirmDeckPick: () => {
        const s = get();
        const dp = s.deckPick;
        if (s.overlay !== 'deckPick' || !dp || !dp.picked.length || !allows('useItem')) return;
        set({ overlay: null, deckPick: null });
        if (act((n, ctx) => useDeckItem(ctx, n, dp.index, dp.picked))) {
          fx({ type: 'haptic', kind: 'success' });
          notify('useItem');
        }
        afterOverlay();
      },
      confirmSleep: () => {
        if (!get().ctx.b.features.goSleep || get().overlay !== 'sleepAsk' || !allows('sleep') || get().night.earned < get().night.target) return;
        set({ overlay: null });
        if (act((n) => goToSleep(n))) notify('sleep');
      },

      open: (o) => {
        const s = get();
        if (s.phase !== 'playing' || s.night.ended || !allows(`open:${o}`)) return;
        // going to sleep on purpose only once tonight's target is met
        if (o === 'sleepAsk' && (!s.ctx.b.features.goSleep || s.night.earned < s.night.target)) return;
        set({ overlay: o });
        notify(`open:${o}`);
      },
      close: () => {
        const was = get().overlay;
        // closing a deck pick keeps the item
        set({ overlay: null, replaceApp: null, deckPick: null });
        if (was) notify('close');
        afterOverlay();
      },
      setTab: (t) => {
        const s = get();
        if (t !== 'foryou' && tabCount({ ...s, tab: t }) === 0) return;
        // Following only with the Follow feature on
        if (t === 'following' && !s.ctx.b.features.follow) return;
        if (!allows(`tab:${t}`)) return;
        set({ tab: t });
        notify(`tab:${t}`);
        if (t === 'foryou') afterOverlay();
      },
      askReplace: (appId) => set({ overlay: 'replaceApp', replaceApp: appId }),
      look: (dir) => {
        const s = get();
        if (s.phase !== 'playing' || s.night.ended || s.overlay || !allows('open:look')) return;
        set({ overlay: 'look', lookDir: dir });
        notify('open:look');
      },

      maybeStartEvent: () => {
        const s = get();
        const ev = s.night.locEvent;
        // never while something else is on screen (a pack opening, a playable ad, a sheet, another tab): it waits until it's closed
        if (s.event || s.phase !== 'playing' || s.night.ended || s.overlay !== null || s.tab !== 'foryou' || !ev || ev.result || s.night.index < ev.at) return;
        const t = s.ctx.b.locationEvents.events[ev.id];
        if (!t) return;
        const now = Date.now();
        set({ event: { id: ev.id, startedAt: now, endsAt: now + t.seconds * 1000, taps: 0, need: t.taps } });
        fx({ type: 'haptic', kind: 'warning' });
      },
      forceEvent: (id) => {
        const s = get();
        if (s.event || s.phase !== 'playing' || s.night.ended || s.night.locEvent?.result) return;
        if (!s.ctx.b.locationEvents.events[id]) return;
        if (s.night.locEvent?.id !== id || s.night.locEvent.at > s.night.index) set({ night: { ...s.night, locEvent: { id, at: s.night.index } } });
        get().maybeStartEvent();
      },
      eventTap: () => {
        const s = get();
        if (!s.event || s.overlay !== 'look') return;
        const taps = s.event.taps + 1;
        fx({ type: 'haptic', kind: 'light' });
        if (taps >= s.event.need) endEvent(true);
        else set({ event: { ...s.event, taps } });
      },
      eventLift: () => {
        const s = get();
        if (!s.event || s.overlay !== 'look' || s.event.taps === 0) return;
        set({ event: { ...s.event, taps: 0 } });
        fx({ type: 'haptic', kind: 'warning' });
      },
      eventCheck: () => {
        const s = get();
        if (!s.event) return;
        if (s.night.ended) return set({ event: null });
        if (Date.now() >= s.event.endsAt) endEvent(false);
      },
      clearEventToast: () => set({ eventToast: null }),

      play: () => {
        const s = get();
        // not while a location event's timer runs
        if (s.phase !== 'playing' || s.overlay || s.event || !canPlay(s.night) || !allows('play')) return;
        set({ overlay: 'game' });
        notify('play');
      },
      endGame: (won) => {
        const s = get();
        if (s.overlay !== 'game') return;
        set({ overlay: null });
        const post = s.night.posts[s.night.index];
        const r = act((n, ctx) => finishMinigame(ctx, n, won));
        if (!r) return;
        const gained = r[1].earned - r[0].earned;
        if (gained) fx({ type: 'float', amount: gained });
        fx({ type: 'haptic', kind: won ? 'success' : 'error' });
        if (won && !r[1].ended) {
          const choices = prizeChoices(get().save, post.id);
          if (choices.length) set({ overlay: 'prize', prize: { id: `prize-${post.id}`, pack: PRIZE_PACK, choices, picksLeft: Math.min(get().ctx.b.playables.winPicks, choices.length), taken: [], queued: 0 } });
        }
        if (get().overlay === null) afterOverlay();
      },
      pickPrize: (key) => {
        const s = get();
        const pz = s.prize;
        if (s.overlay !== 'prize' || !pz || pz.picksLeft <= 0 || pz.taken.includes(key)) return;
        const choice = pz.choices.find((c) => c.key === key);
        if (!choice) return;
        // items go to tonight's bag (the save's items are tonight's when the night is banked)
        if (choice.kind === 'items') act((n, ctx) => applyActions(ctx, n, [{ kind: 'item', key }], `🎒 ${itemInfo(key).name}`, { log: false }));
        else editSave((sv) => applyChoice(sv, choice));
        fx({ type: 'haptic', kind: 'success' });
        const left = pz.picksLeft - 1;
        if (left <= 0) {
          set({ overlay: null, prize: null });
          afterOverlay();
        } else set({ prize: { ...pz, picksLeft: left, taken: [...pz.taken, key] } });
      },
      closePrize: () => {
        if (get().overlay !== 'prize') return;
        set({ overlay: null, prize: null });
        afterOverlay();
      },
      openNextPack: () => {
        const s = get();
        const queue = s.night.pendingPacks ?? [];
        // not during a location event either (its timer is running): it opens once the event is over
        if (!queue.length || s.overlay !== null || s.event || s.phase !== 'playing' || s.night.ended) return;
        const [first, ...rest] = queue;
        set({ night: { ...s.night, pendingPacks: rest } });
        const open = giftPack(s.save, first.packId, first.id);
        if (!open) return get().openNextPack();
        fx({ type: 'haptic', kind: 'success' });
        set({ overlay: 'prize', prize: { ...open, queued: rest.length } });
      },

      stayAwake: (watched) => {
        const s = get();
        if (s.phase !== 'prompt' || !s.prompt) return;
        if (watched) {
          set({ phase: 'playing', prompt: null, night: revive(s.ctx, s.night) });
        } else get().giveUp();
      },
      giveUp: () => {
        const s = get();
        if (s.phase !== 'prompt' || !s.prompt) return;
        fx({ type: 'haptic', kind: 'error' });
        set({ phase: s.prompt === 'battery' ? 'outro-battery' : 'outro-asleep', prompt: null });
      },
      outroDone: () => {
        if (get().phase === 'outro-asleep' || get().phase === 'outro-battery') set({ phase: 'end' });
      },
      finish: () => finishNight(get().ctx, get().night),
    };
  });
}
