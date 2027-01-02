/**
 * Night store: one per night. Holds the engine state (NightState), the night's phase and which
 * overlay is open, and exposes every player action. Screens only render from it and call actions,
 * so all rules live here or in the pure engine, and tests can seed any situation and drive it
 * without rendering anything.
 *
 * Side effects (haptics, floating "+N 🧠") go through the injected `fx` sink, so tests can mock them.
 */
import type { HapticKind } from '../haptics';
import type { SoundName } from '../sound';
import { createStore, StoreApi } from 'zustand/vanilla';
import {
  finishMinigame,
  canPlay,
  Ctx,
  ctxFromSave,
  projectedTotal,
  finishNight,
  closeNightPot,
  likeCurrent,
  mustStay,
  nextPost,
  paySeals,
  carryOn,
  friendsNow,
  putBack,
  toggleSave as saveToggled,
  startNight,
  applyObject,
  applyObjectWhy,
  settle,
} from '../game/engine';
import { askFriend } from '../game/favours';
import { addObject, OBJECT_MAP, objectForSkip, objectsForBack, tradedObject, useUp } from '../game/objects';
import { badPays, likePays } from '../game/friends';
import { runUse, runUseWhy, useResult } from '../game/objectUse';
import { applyChoice, OpenPack, PRIZE_PACK, prizeChoices } from '../game/shop';
import { NightResult, NightState, SaveData } from '../game/types';
import { tr } from '../i18n';

/** beaten: the target is reached, the shop is the next post */
export type NightPhase = 'intro' | 'playing' | 'beaten' | 'outro-asleep' | 'end';
/** Only one thing can be open over the feed at a time. */
export type NightOverlay = null | 'options' | 'feed' | 'saved' | 'exitAsk' | 'ad' | 'look' | 'game' | 'prize';

export type { HapticKind };
/** float: "+N 🧠" (with an icon label), or `text` instead of the number ("+3 👑") */
export type Fx =
  | { type: 'float'; amount: number; label?: string; text?: string }
  /** an object joined your bar, at this place */
  | { type: 'object'; id: string; i: number; /** the friend that gives it */ friend?: string }
  /** a friend did what you asked it */
  | { type: 'asked'; id: string }
  /** clout the post on screen paid as you saw it (Sparkle's luck) */
  | { type: 'clout'; amount: number }
  /** hands levelled up */
  /** a friend pays clout for the bad post that has just come */
  | { type: 'friendPay'; id: string; amount: number }
  | { type: 'levels'; before: SaveData; after: SaveData }
  | { type: 'haptic'; kind: HapticKind; sound?: SoundName };

export interface NightDeps {
  fx?: (e: Fx) => void;
  /** Change the run's save mid-night (a playable ad's prize). Default: only this store's copy. */
  editSave?: (fn: (s: SaveData) => SaveData) => void;
  /** Something you did, for the run's record (game/record.ts) */
  did?: (act: string) => void;
}

export interface NightStoreState {
  save: SaveData;
  ctx: Ctx;
  night: NightState;
  phase: NightPhase;
  overlay: NightOverlay;
  /** Looking around (overlay 'look'): the side the phone was moved to */
  lookDir: 'left' | 'right';
  /** A won playable ad's free offers (overlay 'prize') */
  prize: OpenPack | null;

  /** swiping and idle drowsiness are frozen */
  isPaused(): boolean;

  /** the run's save changed mid-night (a playable ad's prize) */
  setSave(save: SaveData): void;
  introDone(): void;
  /** The first post is in front of you */
  begin(): void;
  /** scroll to the next post; false if there was nowhere to go. `timeUp`: the post's time did it, not you (difficulty.ts) */
  swipe(timeUp?: boolean): boolean;
  like(timeUp?: boolean): void;
  /** Save the post on screen for later, or take it out of your saves */
  toggleSave(): void;
  /** Put the saved post at `index` back into the feed: it's on screen now */
  putBack(index: number): void;
  /** Use the object at `index` of your bar on the post on screen (it's used up); false if it couldn't be used */
  applyObject(index: number): boolean;
  /** Ask the friend at `index` of your bar for its favour (favours.ts); false if it couldn't do it */
  ask(index: number): boolean;
  open(o: Exclude<NightOverlay, null>): void;
  close(): void;
  /** Swipe left / right: lower the phone and look around the place (pauses the night like any overlay) */
  look(dir: 'left' | 'right'): void;
  /** Playable ad on screen: open its minigame */
  play(): void;
  /** The minigame ended: Play's reward (and Lose's penalty); a win opens the prize */
  endGame(won: boolean): void;
  /** Take one of the prize's free offers */
  pickPrize(key: string): void;
  /** Done with the prize (unpicked offers are lost) */
  closePrize(): void;
  outroDone(): void;
  /** bank the night (the "Wake up" button) */
  finish(): NightResult;
}

export type NightStore = StoreApi<NightStoreState>;

export function createNightStore(save: SaveData, deps: NightDeps = {}, init?: Partial<Pick<NightStoreState, 'night' | 'phase' | 'overlay'>>): NightStore {
  const fx = deps.fx ?? (() => {});
  const did = deps.did ?? (() => {});

  return createStore<NightStoreState>()((set, get) => {
    const editSave = deps.editSave ?? ((fn: (s: SaveData) => SaveData) => get().setSave(fn(get().save)));
    /** Apply a new night state + everything that follows from it (end of night, clout). */
    const commit = (next: NightState) => {
      const s = get();
      // (the boss may be blocked, or back)
      const { ctx, night } = settle(s.save, s.ctx, next);
      const patch: Partial<NightStoreState> = { night, ctx };
      if (night.ended && s.phase === 'playing') {
        patch.overlay = null;
        // the night is over: a hand that hasn't scored is lost
        patch.night = closeNightPot(s.ctx, night);
        patch.phase = projectedTotal(s.ctx, night) >= night.target ? 'beaten' : 'outro-asleep';
        fx({ type: 'haptic', kind: night.earned >= night.target ? 'success' : 'error' });
      }
      set(patch);
      // what hands and bad posts pay: into your clout right away
      if (paySeals(get().save, night) !== get().save) editSave((sv) => paySeals(sv, night));
    };
    /** Run an engine action on the current night; returns [before, after] or null if nothing changed. */
    const act = (word: string, fn: (n: NightState, ctx: Ctx) => NightState): [NightState, NightState] | null => {
      const { night, ctx } = get();
      if (night.ended) return null;
      const next = fn(night, ctx);
      if (next === night) return null;
      did(word);
      // (a like pays by how often its post has been liked, a bad post as it's seen)
      const now = friendsNow(get().ctx, night);
      const post = night.posts[night.index];
      const payers = next.likedCount > night.likedCount ? likePays(now, next.deck?.concat(next.added ?? []).find((c) => c.id === post.card)?.likes) : badPays(now);
      commit(next);
      // (what the hands paid flies out of their own moment)
      const byHands = (next.hands ?? []).slice(night.hands?.length ?? 0).reduce((t, h) => t + (h.clout ?? 0), 0);
      if ((next.sealBank ?? 0) - (night.sealBank ?? 0) > byHands) for (const p of payers) fx({ type: 'friendPay', id: p.id, amount: p.clout });
      const luck = (next.filterClout ?? 0) - (night.filterClout ?? 0);
      if (luck > 0) fx({ type: 'clout', amount: luck });
      return [night, next];
    };

    return {
      save,
      ctx: ctxFromSave(save),
      night: init?.night ?? startNight(save),
      phase: init?.phase ?? 'intro',
      overlay: init?.overlay ?? null,
      lookDir: 'right',
      prize: null,

      isPaused: () => {
        const s = get();
        return s.phase !== 'playing' || s.overlay !== null || !!s.night.ended;
      },

      setSave: (next) => {
        const ctx = ctxFromSave(next, get().night.calm);
        set({ save: next, ctx, night: carryOn(get().ctx, ctx, get().night) });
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
      },

      swipe: (timeUp) => {
        if (get().isPaused()) return false;
        const before = get().night;
        // no scrolls left: like it or save it
        if (mustStay(before)) {
          fx({ type: 'haptic', kind: 'warning', sound: 'cant' });
          return false;
        }
        const wasSeen = !!before.posts[before.index + 1]?.seen;
        const r = act(timeUp ? 'ts' : 's', (n, ctx) => nextPost(ctx, n));
        if (!r || r[1].index === before.index) return false;
        // scrolled past a #duet: a random object
        const got = objectForSkip(get().save, r[1].posts[before.index], r[1].seed, get().ctx.b);
        if (got) {
          const i = (get().save.objects ?? []).length;
          // (first: its place is hidden before it's there, or it would flash before it flies in)
          fx({ type: 'object', id: got, i });
          editSave((sv) => addObject(sv, got, get().ctx.b));
        }
        const seen = r[1].posts[r[1].index];
        if (seen && !wasSeen) {
          if (seen.viewReward < 0) fx({ type: 'float', amount: seen.viewReward });
          fx({ type: 'haptic', kind: seen.rarity === 'viral' ? 'success' : seen.viewReward < 0 ? 'warning' : 'select', ...(seen.bad ? { sound: 'bad' as const } : {}) });
        }
        return true;
      },

      like: (timeUp) => {
        const r = act(timeUp ? 'tl' : 'l', (n, ctx) => likeCurrent(n, ctx));
        if (!r) return;
        // the first post brought back from your saves: a friend may give you an object
        for (const { id, friend } of objectsForBack(get().save, friendsNow(get().ctx, r[0]), r[0], r[1], get().ctx.b)) {
          fx({ type: 'object', id, i: (get().save.objects ?? []).length, friend });
          editSave((sv) => addObject(sv, id, get().ctx.b));
        }
        // (a scored hand flies in with its own moment: only what else the like gave floats)
        const cashed = (r[1].hands ?? []).slice(r[0].hands?.length ?? 0).reduce((t, h) => t + h.extra, 0);
        const rest = r[1].earned - r[0].earned - cashed;
        if (rest) fx({ type: 'float', amount: rest, label: 'heart' });
        fx({ type: 'haptic', kind: 'medium', sound: 'like' });
      },
      toggleSave: () => {
        if (get().isPaused()) return;
        if (act('v', (n, ctx) => saveToggled(ctx, n))) fx({ type: 'haptic', kind: 'medium', sound: 'save' });
      },
      putBack: (index) => {
        if (get().isPaused()) return;
        if (!act(`p:${index}`, (n, ctx) => putBack(ctx, n, index))) return;
        fx({ type: 'haptic', kind: 'medium', sound: 'save' });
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
          did(`o:${index}`);
          const without = useUp(s.save, index);
          const after = runUse(without, g, 'night', s.night.index, id);
          const got = g.kind === 'level' ? null : useResult(without, after);
          editSave((sv) => runUse(useUp(sv, index), g, 'night', s.night.index, id));
          if (g.kind === 'level') fx({ type: 'levels', before: without, after });
          if (got) fx({ type: 'float', amount: 0, text: got });
          fx({ type: 'haptic', kind: 'success' });
          return true;
        }
        const r = act(`o:${index}`, (n, ctx) => applyObject(ctx, n, id));
        if (!r) return false;
        editSave((sv) => useUp(sv, index));
        // what the post's Seen changed by (it only floats when a Seen pays right away: a negative one)
        if (r[1].earned !== r[0].earned) fx({ type: 'float', amount: r[1].earned - r[0].earned });
        fx({ type: 'haptic', kind: 'success' });
        return true;
      },
      ask: (index) => {
        const id = get().save.friends[index];
        const r = !id || get().isPaused() ? null : act(`a:${index}`, (n, ctx) => askFriend(ctx, n, id));
        if (!r) return false;
        fx({ type: 'asked', id });
        // (how lucky you were: what it will do to your next hit)
        const x = r[1].promised?.[id]?.x;
        if (x && !r[0].promised?.[id]) fx({ type: 'float', amount: 0, text: tr`×${x} Rush on your next hit` });
        const got = tradedObject(get().save, r[0], r[1], get().ctx.b);
        if (got) {
          fx({ type: 'object', id: got.id, i: got.objects.length - 1, friend: id });
          editSave((sv) => ({ ...sv, objects: got.objects }));
        }
        fx({ type: 'haptic', kind: 'success' });
        return true;
      },
      open: (o) => {
        const s = get();
        if (s.phase !== 'playing' || s.night.ended) return;
        set({ overlay: o });
      },
      close: () => set({ overlay: null }),
      look: (dir) => {
        const s = get();
        if (s.phase !== 'playing' || s.night.ended || s.overlay) return;
        set({ overlay: 'look', lookDir: dir });
      },

      play: () => {
        const s = get();
        if (s.phase !== 'playing' || s.overlay || !canPlay(s.night)) return;
        set({ overlay: 'game' });
      },
      endGame: (won) => {
        const s = get();
        if (s.overlay !== 'game') return;
        set({ overlay: null });
        const post = s.night.posts[s.night.index];
        const r = act(`g:${+won}`, (n, ctx) => finishMinigame(ctx, n, won));
        if (!r) return;
        const gained = r[1].earned - r[0].earned;
        if (gained) fx({ type: 'float', amount: gained });
        fx({ type: 'haptic', kind: won ? 'success' : 'error' });
        if (won && !r[1].ended) {
          const choices = prizeChoices(get().save, post.id);
          if (choices.length) set({ overlay: 'prize', prize: { id: `prize-${post.id}`, pack: PRIZE_PACK, choices, picksLeft: Math.min(get().ctx.b.playables.winPicks, choices.length), taken: [] } });
        }
      },
      pickPrize: (key) => {
        const s = get();
        const pz = s.prize;
        if (s.overlay !== 'prize' || !pz || pz.picksLeft <= 0 || pz.taken.includes(key)) return;
        const choice = pz.choices.find((c) => c.key === key);
        if (!choice) return;
        did(`gp:${key}`);
        editSave((sv) => applyChoice(sv, choice));
        fx({ type: 'haptic', kind: 'success' });
        const left = pz.picksLeft - 1;
        if (left <= 0) set({ overlay: null, prize: null });
        else set({ prize: { ...pz, picksLeft: left, taken: [...pz.taken, key] } });
      },
      closePrize: () => {
        if (get().overlay !== 'prize') return;
        did('gx');
        set({ overlay: null, prize: null });
      },
      outroDone: () => {
        if (get().phase === 'outro-asleep') set({ phase: 'end' });
      },
      finish: () => finishNight(get().ctx, get().night),
    };
  });
}
