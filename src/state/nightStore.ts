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
  canPlay,
  describePlayable,
  eventRoll,
  finishMinigame,
  resolveLocationEvent,
  Ctx,
  ctxFromSave,
  endOutcome,
  projectedTotal,
  finishNight,
  closeNightPot,
  likeCurrent,
  mustStay,
  nextPost,
  paySeals,
  friendsNow,
  putBack,
  toggleSave as saveToggled,
  revive,
  startNight,
  tick,
  applyObject,
  applyObjectWhy,
} from '../game/engine';
import { addObject, OBJECT_MAP, objectForSkip, useUp } from '../game/objects';
import { badPays } from '../game/friends';
import { runUse, runUseWhy, useResult } from '../game/objectUse';
import { LOCATION_EVENT_MAP } from '../game/locationEvents';
import { PACK_NAMES } from '../game/packNames';
import { applyChoice, giftPack, OpenPack, PRIZE_PACK, prizeChoices } from '../game/shop';
import { NightEnd, NightResult, NightState, SaveData } from '../game/types';

/** beaten: the target is reached, the shop is the next post (a practice night ends in bed, like a lost one) */
export type NightPhase = 'intro' | 'playing' | 'prompt' | 'beaten' | 'outro-asleep' | 'end';
/** Only one thing can be open over the feed at a time. */
export type NightOverlay = null | 'options' | 'feed' | 'exitAsk' | 'ad' | 'look' | 'game' | 'prize';

export type HapticKind = 'select' | 'light' | 'medium' | 'heavy' | 'success' | 'warning' | 'error';
/** float: "+N 🧠" (with an icon label), or `text` instead of the number ("+3 👑") */
export type Fx =
  | { type: 'float'; amount: number; label?: string; text?: string }
  /** an object joined your bar, at this place */
  | { type: 'object'; id: string; i: number }
  /** clout the post on screen paid as you saw it (Sparkle's luck) */
  | { type: 'clout'; amount: number }
  /** hands levelled up */
  /** a friend pays clout for the bad post that has just come */
  | { type: 'friendPay'; id: string; amount: number }
  | { type: 'levels'; before: SaveData; after: SaveData }
  | { type: 'haptic'; kind: HapticKind };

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
 * pack (events, prizes). Free packs queue up in `night.pendingPacks` and open one after another.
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
  /** Looking around (overlay 'look'): the side the phone was moved to */
  lookDir: 'left' | 'right';
  /** A won playable ad's offers or a free pack (overlay 'prize') */
  prize: Prize | null;
  /** Tonight's location event, while it runs */
  event: ActiveEvent | null;
  eventToast: EventToast | null;
  /** Swiping is locked until `until` (ms): you landed on a game post while scrolling fast */
  swipeLock: { until: number; ms: number } | null;
  /** Tonight's location event once it's over (the scene shows the aftermath: the TV goes dark, a spreadsheet on the screen…) */
  lastEvent: EventResult | null;

  /** swiping and idle drowsiness are frozen */
  isPaused(): boolean;

  /** the run's save changed mid-night (a playable ad's prize) */
  setSave(save: SaveData): void;
  introDone(): void;
  /** The first post is in front of you */
  begin(): void;
  tick(seconds: number): void;
  /** scroll to the next post; false if there was nowhere to go */
  swipe(): boolean;
  like(): void;
  /** Save the post on screen for later, or take it out of your saves */
  toggleSave(): void;
  /** Put the saved post at `index` back into the feed: it's on screen now */
  putBack(index: number): void;
  /** Use the object at `index` of your bar on the post on screen (it's used up); false if it couldn't be used */
  applyObject(index: number): boolean;
  open(o: Exclude<NightOverlay, null>): void;
  close(): void;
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

export function createNightStore(save: SaveData, deps: NightDeps = {}, init?: Partial<Pick<NightStoreState, 'night' | 'phase' | 'overlay'>>): NightStore {
  const fx = deps.fx ?? (() => {});
  const adReady = deps.adReady ?? (() => false);

  return createStore<NightStoreState>()((set, get) => {
    const editSave = deps.editSave ?? ((fn: (s: SaveData) => SaveData) => get().setSave(fn(get().save)));
    /** Apply a new night state + everything that follows from it (end of night, free packs). */
    const commit = (night: NightState) => {
      const s = get();
      const patch: Partial<NightStoreState> = { night };
      if (night.ended && s.phase === 'playing') {
        const out = endOutcome(s.ctx, night, adReady('stay_awake'))!;
        patch.overlay = null;
        if (out.kind === 'prompt') {
          patch.phase = 'prompt';
          patch.prompt = out.reason;
        } else {
          // the night is over: a hand that isn't full is lost
          patch.night = closeNightPot(s.ctx, night);
          patch.phase = projectedTotal(s.ctx, night) >= night.target && !s.save.practiceEvent ? 'beaten' : 'outro-asleep';
          fx({ type: 'haptic', kind: night.earned >= night.target ? 'success' : 'error' });
        }
      }
      set(patch);
      // what hands and bad posts pay: into your clout right away
      if (paySeals(get().save, night) !== get().save) editSave((sv) => paySeals(sv, night));
      if (night.pendingPacks?.length) get().openNextPack();
    };
    /** Run an engine action on the current night; returns [before, after] or null if nothing changed. */
    const act = (fn: (n: NightState, ctx: Ctx) => NightState): [NightState, NightState] | null => {
      const { night, ctx } = get();
      if (night.ended) return null;
      const next = fn(night, ctx);
      if (next === night) return null;
      const payers = badPays(friendsNow(get().ctx, night));
      commit(next);
      // (what the hands paid flies out of their own moment)
      const byHands = (next.hands ?? []).slice(night.hands?.length ?? 0).reduce((t, h) => t + (h.clout ?? 0), 0);
      if ((next.sealBank ?? 0) - (night.sealBank ?? 0) > byHands) for (const p of payers) fx({ type: 'friendPay', id: p.id, amount: p.clout });
      const luck = (next.filterClout ?? 0) - (night.filterClout ?? 0);
      if (luck > 0) fx({ type: 'clout', amount: luck });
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
      const giftText = gift?.pack ? `📦 a free ${PACK_NAMES[gift.pack] ?? 'pack'}` : '';
      const effect = !t ? '' : won ? [...t.reward.map((e) => describePlayable(eventRoll(e, s.night.target))), giftText].filter(Boolean).join(' + ') : describePlayable(eventRoll(t.penalty, s.night.target));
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
      lookDir: 'right',
      prize: null,
      event: null,
      eventToast: null,
      swipeLock: null,
      lastEvent: null,

      isPaused: () => {
        const s = get();
        return s.phase !== 'playing' || s.overlay !== null || !!s.night.ended;
      },

      setSave: (next) => {
        set({ save: next, ctx: ctxFromSave(next) });
      },

      introDone: () => {
        if (get().phase !== 'intro') return;
        set({ phase: 'playing' });
        get().begin();
      },

      begin: () => {
        const first = get().night.posts[get().night.index];
        // (Seen floats to the counter only when it pays right away: a negative one)
        if (first && (first.viewReward < 0)) fx({ type: 'float', amount: first.viewReward });
        // (a bad post right at the start pays too)
        const { night, save, ctx } = get();
        if (paySeals(save, night) !== save) {
          editSave((sv) => paySeals(sv, night));
          for (const p of badPays(friendsNow(ctx, night))) fx({ type: 'friendPay', id: p.id, amount: p.clout });
        }
        get().maybeStartEvent();
      },

      tick: (seconds) => {
        if (get().isPaused()) return;
        act((n, ctx) => tick(ctx, n, seconds));
        // (belt and braces: an event whose post has come starts at the latest on the next second)
        get().maybeStartEvent();
      },

      swipe: () => {
        if (get().isPaused()) return false;
        const t = now();
        const lock = get().swipeLock;
        // landed on a game while scrolling fast: it holds for a moment (the swipe bounces back)
        if (lock && t < lock.until) {
          fx({ type: 'haptic', kind: 'warning' });
          return false;
        }
        const before = get().night;
        // no scrolls left: like it or save it
        if (mustStay(before)) {
          fx({ type: 'haptic', kind: 'warning' });
          return false;
        }
        const wasSeen = !!before.posts[before.index + 1]?.seen;
        const r = act((n, ctx) => nextPost(ctx, n));
        if (!r || r[1].index === before.index) return false;
        // scrolled past a #duet: a random object
        const got = objectForSkip(get().save, r[1].posts[before.index], r[1].seed, get().ctx.b);
        if (got) {
          const i = (get().save.objects ?? []).length;
          // (first: its place is hidden before it's there, or it would flash before it flies in)
          fx({ type: 'object', id: got, i });
          editSave((sv) => addObject(sv, got, get().ctx.b));
        }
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
        get().maybeStartEvent();
        const seen = r[1].posts[r[1].index];
        if (seen && !wasSeen) {
          const hit = !!seen.hitCombos?.length;
          if (seen.viewReward < 0) fx({ type: 'float', amount: seen.viewReward, label: hit ? '⚡' : undefined });
          fx({ type: 'haptic', kind: hit || seen.rarity === 'viral' ? 'success' : seen.viewReward < 0 ? 'warning' : 'select' });
        }
        return true;
      },

      like: () => {
        const r = act((n, ctx) => likeCurrent(n, ctx));
        if (!r) return;
        // (a scored hand flies in with its own moment: only what else the like gave floats)
        const cashed = (r[1].hands ?? []).slice(r[0].hands?.length ?? 0).reduce((t, h) => t + h.extra, 0);
        const rest = r[1].earned - r[0].earned - cashed;
        if (rest) fx({ type: 'float', amount: rest, label: 'heart' });
        fx({ type: 'haptic', kind: 'medium' });
      },
      toggleSave: () => {
        if (get().isPaused()) return;
        if (act((n, ctx) => saveToggled(ctx, n))) fx({ type: 'haptic', kind: 'medium' });
      },
      putBack: (index) => {
        if (get().isPaused()) return;
        if (!act((n, ctx) => putBack(ctx, n, index))) return;
        fx({ type: 'haptic', kind: 'medium' });
        get().maybeStartEvent();
      },
      applyObject: (index) => {
        const s = get();
        if (s.phase !== 'playing' || s.overlay) return false;
        const id = (s.save.objects ?? [])[index];
        if (!id || applyObjectWhy(s.ctx, s.night, id)) return false;
        const g = OBJECT_MAP[id].gives;
        if (g.kind === 'level' || g.kind === 'run') {
          // it works on your run, not on the post
          if (runUseWhy(s.save, g, true)) return false;
          const without = useUp(s.save, index);
          const after = runUse(without, g, 'night', s.night.index, id);
          const got = g.kind === 'level' ? null : useResult(without, after);
          editSave((sv) => runUse(useUp(sv, index), g, 'night', s.night.index, id));
          if (g.kind === 'level') fx({ type: 'levels', before: without, after });
          if (got) fx({ type: 'float', amount: 0, text: got });
          fx({ type: 'haptic', kind: 'success' });
          return true;
        }
        const r = act((n, ctx) => applyObject(ctx, n, id));
        if (!r) return false;
        editSave((sv) => useUp(sv, index));
        // what the post's Seen changed by (it only floats when a Seen pays right away: a negative one)
        if (r[1].earned !== r[0].earned) fx({ type: 'float', amount: r[1].earned - r[0].earned });
        fx({ type: 'haptic', kind: 'success' });
        // (deleted: the next post is on screen now)
        if (r[1].index !== r[0].index) get().maybeStartEvent();
        return true;
      },
      open: (o) => {
        const s = get();
        if (s.phase !== 'playing' || s.night.ended) return;
        set({ overlay: o });
      },
      close: () => {
        set({ overlay: null });
        afterOverlay();
      },
      look: (dir) => {
        const s = get();
        if (s.phase !== 'playing' || s.night.ended || s.overlay) return;
        set({ overlay: 'look', lookDir: dir });
      },

      maybeStartEvent: () => {
        const s = get();
        const ev = s.night.locEvent;
        // never while something else is on screen (a pack opening, a playable ad, a sheet): it waits until it's closed
        if (s.event || s.phase !== 'playing' || s.night.ended || s.overlay !== null || !ev || ev.result || s.night.index < ev.at) return;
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
        if (s.phase !== 'playing' || s.overlay || s.event || !canPlay(s.night)) return;
        set({ overlay: 'game' });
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
        editSave((sv) => applyChoice(sv, choice));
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
        set({ phase: 'outro-asleep', prompt: null, night: closeNightPot(s.ctx, s.night) });
      },
      outroDone: () => {
        if (get().phase === 'outro-asleep') set({ phase: 'end' });
      },
      finish: () => finishNight(get().ctx, get().night),
    };
  });
}
