/**
 * The guided run's steps (docs/guided-run.md): what each one says, where, and the one thing you can do in it. The rest of the
 * game asks `lets('like')` before doing what a step may not want, and always gets a yes outside the lesson. A step ends
 * by itself, when the game shows its action is done (`done`), so nothing has to report it. GuideLayer draws them.
 */
import { RefObject, useEffect } from 'react';
import type { View } from 'react-native';
import { create } from 'zustand';
import { BASE } from '../game/balance';
import { friendOf } from '../game/friends';
import { objectLabel, OBJECT_MAP } from '../game/objects';
import { BOSS_MAP } from '../game/bosses';
import { GUIDED_DAY, GUIDED_FRIEND, GUIDED_OBJECT } from '../game/guidedRun';
import type { NightState, Post } from '../game/types';
import type { NightOverlay } from './nightStore';
import { RunState, useRunStore } from './runStore';
import { tr } from '../i18n';

/** What a step can let you do in the feed (in the shop, only what's lit can be touched) */
export type GuideAct = 'like' | 'skip' | 'save' | 'back' | 'feed' | 'use' | 'on';

/** How the feed is, told by NightScreen (`still`: nothing is scoring, flying or scrolling) */
export interface NightSeen {
  day: number;
  night: NightState;
  overlay: NightOverlay;
  still: boolean;
}

export interface GuideStep {
  text: () => string;
  /** what's lit up: the first of these that's on screen (useGuideSpot). It waits for it */
  spots?: string[];
  /** once this one is on screen there's nothing to say any more: just the button to press */
  quiet?: string;
  /** what works in the feed: the whole of it can be touched, unless what's lit is all there is to touch (`only`) */
  act?: GuideAct;
  only?: boolean;
  /** said and that's it: a tap anywhere goes on */
  tap?: boolean;
  /** the post it's about: the step waits until it's on screen, not liked yet */
  post?: string;
  /** it's said at the top, with nothing darkened: the scene is what counts */
  bare?: boolean;
  /** it's said inside the feed's drawer */
  sheet?: boolean;
  done?: (run: RunState, seen: NightSeen | null) => boolean;
}

const B = GUIDED_DAY + 1;
const likes = (day: number, n: number) => (_: RunState, s: NightSeen | null) => s?.day === day && s.night.likedCount >= n;
const past = (index: number) => (_: RunState, s: NightSeen | null) => s?.day === GUIDED_DAY && s.night.index > index;
const at = (name: RunState['screen']['name']) => (r: RunState) => r.screen.name === name;
const bone = () => objectLabel(OBJECT_MAP[GUIDED_OBJECT]);

export const GUIDE: GuideStep[] = [
  // the first target
  { text: () => tr`This is your target: ${useGuide.getState().seen?.night.target} Dopamine. Let's beat it with one hit.`, spots: ['target'], post: 'pets', tap: true },
  { text: () => tr('Double-tap the post to [like:Like] it.'), act: 'like', post: 'pets', done: likes(GUIDED_DAY, 1) },
  { text: () => tr("You [foresee:Foresee] the next 3 posts: Pets, Food and your ex. Travel doesn't help you: swipe up to [skip:Skip] it."), spots: ['upcoming'], act: 'skip', post: 'travel', done: past(1) },
  { text: () => tr('More Pets! [like:Like] it.'), act: 'like', post: 'pets', done: likes(GUIDED_DAY, 2) },
  { text: () => tr('Your ex is next, and takes a [like:Like] out of your hit. Keep this post safe: tap the bookmark to [save:Save] it.'), spots: ['save'], act: 'save', only: true, post: 'food', done: (_, s) => !!s?.night.saved?.length },
  { text: () => tr("There goes a [like:Like]. You can't [like:Like] bad posts, but [skip:Skipping] them is free. Swipe up."), act: 'skip', post: 'ex', done: past(4) },
  { text: () => tr("What's left? Open your feed to see it."), spots: ['feed'], act: 'feed', only: true, post: 'pets', done: (_, s) => s?.overlay === 'feed' },
  { text: () => tr("These are the posts still to come. Plan your hits with them. Now close it."), sheet: true, done: (_, s) => s?.overlay === null },
  { text: () => tr('[like:Like] the next two Pets posts.'), act: 'like', post: 'pets', done: likes(GUIDED_DAY, 4) },
  { text: () => tr("3 Pets make a Triple. With 2 Food posts, it's a Triple-Double. [like:Like] it."), act: 'like', post: 'food', done: likes(GUIDED_DAY, 5) },
  { text: () => tr('Time for the one you [save:Saved]. Hold the bookmark and tap your post.'), spots: ['saved', 'save'], act: 'back', only: true, post: 'travel', done: (_, s) => !s?.night.saved?.length },
  { text: () => tr('The fifth [like:Like]. Go!'), act: 'like', post: 'food', done: likes(GUIDED_DAY, 6) },
  { text: () => { const h = hit(); return tr`${h.points} Dopamine × ${h.mult} Rush = ${h.total}. Target beaten! Swipe up.`; }, spots: ['go-on'], bare: true, act: 'on' },
  // the shop
  { text: () => tr("Beating a target pays clout. The [like:Likes] you didn't use pay too."), spots: ['collect'], only: true, done: at('home') },
  { text: () => tr`Next is a boss: ${BOSS_MAP.loweffort.name}. Hits below a Triple-Double score half. Let's get ready.`, spots: ['boss'], tap: true },
  { text: () => tr`Friends help you score. This one gives +${friendOf(GUIDED_FRIEND).add} Dopamine to each Pets post. Follow.`, spots: [`offer-${GUIDED_FRIEND}`], only: true, done: (r) => !!r.save?.friends.length },
  { text: () => tr`Objects have one use. This one turns ${BASE.objects.maxPosts.type} posts into Pets. Buy it.`, spots: [`offer-${GUIDED_OBJECT}`], only: true, done: (r) => !!r.save?.objects?.length },
  { text: () => tr('Packs let you pick. This one levels up a hit. Open it.'), spots: ['pack-hands'], only: true, done: (r) => !!r.save?.objectPack },
  { text: () => tr('Your Pets can make a Penta. Level it up.'), spots: ['pack-done', 'pack-use', 'pack-pick'], quiet: 'pack-done', only: true, done: (r) => !r.save?.objectPack },
  { text: () => tr('All set. On to the boss!'), spots: ['shop-on'], only: true, done: at('round') },
  { text: () => tr('Every third target has a boss. Start scrolling.'), spots: ['start'], only: true, done: at('night') },
  // the boss
  { text: () => tr('[like:Like] these two Pets posts.'), act: 'like', post: 'pets', done: likes(B, 2) },
  { text: () => tr`No more Pets coming? Tap your ${bone()} and use it on this post.`, spots: ['use', 'object'], act: 'use', only: true, post: 'travel', done: (r) => !r.save?.objects?.length },
  { text: () => tr('Now all three are Pets. [like:Like] them!'), act: 'like', post: 'pets', done: likes(B, 5) },
  { text: () => { const h = hit(); return tr`PENTA! Your friend and your level-up helped: ${h.points} × ${h.mult} = ${h.total}. Boss beaten!`; }, spots: ['go-on'], bare: true, tap: true },
];

/** the hit that has just scored */
const hit = () => {
  const hands = useGuide.getState().seen?.night.hands ?? [];
  return hands[hands.length - 1] ?? { points: 0, mult: 0, total: 0 };
};

interface GuideState {
  /** the step you're on (GUIDE.length: the end page); null: no lesson */
  step: number | null;
  seen: NightSeen | null;
}
export const useGuide = create<GuideState>()(() => ({ step: null, seen: null }));

/** The post the step is about is on screen, and nothing is moving */
export function postReady(step: GuideStep, seen: NightSeen | null): boolean {
  if (!step.post) return true;
  if (!seen?.still || seen.overlay) return false;
  const p: Post | undefined = seen.night.posts[seen.night.index];
  return !!p && !p.liked && !p.saved && (p.bad ?? p.type) === step.post;
}

/** Can the player do this now? Always, outside the guided run; in it, only what its step asks for */
export function lets(act: GuideAct | 'other'): boolean {
  const { step, seen } = useGuide.getState();
  if (step === null) return true;
  const now = GUIDE[step];
  return !!now && now.act === act && postReady(now, seen);
}
export const guiding = () => useGuide.getState().step !== null;

const next = () => useGuide.setState((s) => (s.step === null ? s : { step: s.step + 1 }));
/** What the game doesn't show by itself: a tap on a step that only talks, and the swipe on to what the target paid */
export function guideDid(what: 'tap' | 'on') {
  const { step } = useGuide.getState();
  const now = step === null ? undefined : GUIDE[step];
  if (now && (what === 'tap' ? now.tap : now.act === 'on')) next();
}

const check = () => {
  const { step, seen } = useGuide.getState();
  if (step !== null && GUIDE[step]?.done?.(useRunStore.getState(), seen)) next();
};
/** NightScreen: how the feed is now */
export function guideSee(seen: NightSeen) {
  if (!guiding()) return;
  useGuide.setState({ seen });
  check();
}

let stop = () => {};
/** The guided run: the player's own run is kept aside until it ends */
export function startGuide() {
  stop();
  useRunStore.getState().startGuided();
  useGuide.setState({ step: 0, seen: null });
  stop = useRunStore.subscribe(check);
}
/** It ends (or Skip): your own run is back, and the main menu (`newRun`: on its way to a new one) */
export function endGuide(newRun = false) {
  stop();
  useGuide.setState({ step: null, seen: null });
  useRunStore.getState().endGuided(newRun);
}

// ---- where things are ----
type Spot = RefObject<React.ComponentRef<typeof View> | null>;
export const guideSpots = new Map<string, Spot>();
/** What a step can light up (`id` null: not this one) */
export function useGuideSpot(id: string | null, ref: Spot) {
  useEffect(() => {
    if (!id) return;
    guideSpots.set(id, ref);
    return () => {
      if (guideSpots.get(id) === ref) guideSpots.delete(id);
    };
  }, [id, ref]);
}
