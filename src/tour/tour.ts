/**
 * Guided demo tour: a list of steps, a tiny store, and a registry of on-screen targets.
 *
 * - Every player action in the night store asks `tourAllows(event)` first: while the tour runs, only
 *   the current step's action (and closing a sheet) goes through. Everything else is blocked.
 * - After an action, `tourNotify(event)` moves the tour on when it's the step's action.
 * - The overlay (TourOverlay) dims the screen, cuts a hole around the step's target and swallows
 *   every touch outside it. Targets register with `tourRef('like-button')` (same name as the testID).
 */
import { createStore } from 'zustand/vanilla';
import { useStore } from 'zustand';

/** Where the player is (the overlay only shows a step on its own scene) */
export type TourScene = 'night' | 'night-end' | 'shop' | 'week' | 'other';
/** Which layer the step's target lives in: the screen, or a sheet / modal on top of it */
export type TourLayer = 'root' | 'modal';

export interface TourStep {
  id: string;
  scene: TourScene;
  /** Highlighted element(s), by tour id (= testID). The first one that's on screen is used. */
  target?: string[];
  layer?: TourLayer;
  /** Short title + text in the bubble */
  title?: string;
  text: string;
  /** What moves the tour on ('tap' = tap anywhere) */
  wait: string;
  /** Other actions allowed during this step */
  allow?: string[];
  /** This event takes you one step back (e.g. closing the sheet the step was inside) */
  backOn?: string;
  /** The last card: shows the end buttons */
  final?: boolean;
}

/** Swipe steps never block the feed; they just say "swipe up" */
const swipe = (id: string, text: string, extra: Partial<TourStep> = {}): TourStep => ({ id, scene: 'night', text, wait: 'swipe', ...extra });

export const TOUR_STEPS: TourStep[] = [
  // ---- the night ----
  { id: 'welcome', scene: 'night', title: 'Saturday night', text: "You're in bed with your phone. Scroll until you fall asleep… but earn enough 🧠 first.", wait: 'tap' },
  { id: 'target', scene: 'night', target: ['hud-earned'], text: '🧠 earned tonight / tonight’s target. Miss the target and the run ends.', wait: 'tap' },
  { id: 'battery', scene: 'night', target: ['hud-battery'], text: 'Every swipe uses battery. At 0% the phone dies.', wait: 'tap' },
  { id: 'sleep', scene: 'night', target: ['hud-sleep'], text: 'Every post makes you sleepier. Full bar = you fall asleep.', wait: 'tap' },
  { id: 'boss', scene: 'night', target: ['active-banner'], title: 'Boss night', text: 'Saturdays and Sundays have a boss. Tap the banner to see what it does.', wait: 'open:active' },
  { id: 'boss-close', scene: 'night', target: ['active-banner'], text: 'Tonight everything you earn is a bit lower. Tap the banner again to close it.', wait: 'close' },
  { id: 'seen', scene: 'night', target: ['effects'], title: 'Seen', text: 'The 🧠 you get just by seeing a post. Swipe up for the next one.', wait: 'swipe' },
  { id: 'like', scene: 'night', target: ['like-button'], title: 'Like', text: 'Costs 1 ❤️ and gives the Like value. This one also starts a combo. (Double-tap works too.)', wait: 'like' },
  swipe('combo', 'Your combo is waiting: if the next post is Memes, it’s worth ×2. Swipe up!'),
  { id: 'why', scene: 'night', target: ['effects-why'], title: 'Combo!', text: 'Tap “tap to see why” to see why this post is worth so much.', wait: 'effects' },
  { id: 'why-read', scene: 'night', target: ['effects'], text: 'Every step: base, your upgrades, the combo, your apps in order, then the Saturday boss.', wait: 'tap' },
  swipe('to-share', 'Swipe up.'),
  { id: 'share', scene: 'night', target: ['share-button'], title: 'Share', text: 'Send a post to a friend of the same category (your mum takes any post, but only its 🧠) for a bonus.', wait: 'open:share' },
  { id: 'share-pick', scene: 'night', layer: 'modal', target: ['share-to-food-like'], text: 'The Foodie Fan likes Food. Share it with them.', wait: 'share', backOn: 'close' },
  swipe('to-report', 'Swipe up.'),
  { id: 'report', scene: 'night', target: ['report-button'], title: 'Report', text: 'Doom news hurts. Report it: you’ll see less of it tonight.', wait: 'report' },
  swipe('to-rare', 'Swipe up.'),
  { id: 'rare', scene: 'night', target: ['like-button'], title: 'Rare post', text: 'Rare posts are worth ×2 (Viral ×5), and your friend The Outdoorsy Superfan doubles Travel likes. Like it!', wait: 'like' },
  swipe('to-ad', 'Swipe up.'),
  { id: 'ad', scene: 'night', target: ['effects'], title: 'Ads', text: 'Ads always cost 🧠 and make you sleepier. You can’t like or report them.', wait: 'tap' },
  swipe('to-followed', 'Swipe up.'),
  { id: 'followed', scene: 'night', target: ['follow-button'], title: 'Following', text: 'You follow this account, so its posts keep coming back.', wait: 'tap' },
  swipe('to-follow', 'Swipe up.'),
  { id: 'follow', scene: 'night', target: ['follow-button'], text: 'Follow this one too.', wait: 'follow' },
  { id: 'save', scene: 'night', target: ['save-button'], title: 'Save for later', text: 'Save a post to show it any time, even on another night.', wait: 'save' },
  swipe('to-app', 'Swipe up.'),
  { id: 'install', scene: 'night', target: ['install-app'], title: 'Apps', text: 'A promoted app. Installing it plays a short ad. Apps work every night.', wait: 'install', allow: ['open:ad'] },
  swipe('to-items', 'Apps apply top to bottom: flat bonuses first, multipliers last. Swipe up.'),
  { id: 'items', scene: 'night', target: ['open-items'], title: 'Items', text: 'Items are one-use. Open your bag.', wait: 'open:items' },
  { id: 'item-use', scene: 'night', layer: 'modal', target: ['use-item-1'], text: 'Travel Spotlight: more Travel posts tonight. Use it.', wait: 'useItem', backOn: 'close' },
  { id: 'saved', scene: 'night', target: ['save-button'], title: 'Saved posts', text: 'Long-press the bookmark to open your saved posts.', wait: 'open:saved' },
  { id: 'saved-show', scene: 'night', layer: 'modal', target: ['saved-item-demo-saved-memes'], text: 'Show it now: it appears as a fresh post and pushes the feed down.', wait: 'showSaved', backOn: 'close' },
  swipe('to-viral', 'Swipe up: the post you were on comes back first.'),
  swipe('to-viral-2', 'And swipe up once more.'),
  { id: 'viral', scene: 'night', target: ['effects'], title: 'Viral!', text: 'Viral posts are worth ×5. Your Spotlight made Travel show up more.', wait: 'tap' },
  { id: 'like-viral', scene: 'night', target: ['like-button'], text: 'Like it!', wait: 'like' },
  { id: 'active', scene: 'night', target: ['active-banner'], text: 'Everything active tonight: the boss, your items, your report. Tap to look.', wait: 'open:active' },
  { id: 'active-close', scene: 'night', target: ['active-banner'], text: 'Close it.', wait: 'close' },
  { id: 'go-sleep', scene: 'night', target: ['go-to-sleep'], title: 'Go to sleep', text: 'You’ve hit the target. Going to sleep on purpose gives a bonus: the sleepier you are, the bigger it is (fall asleep and you get none).', wait: 'open:sleepAsk' },
  { id: 'go-sleep-ok', scene: 'night', layer: 'modal', target: ['confirm-ok'], text: 'Good night.', wait: 'sleep', backOn: 'close' },
  // ---- the morning (short) ----
  { id: 'wake', scene: 'night-end', target: ['wake-button'], text: 'You made it. Wake up to spend your 🧠.', wait: 'wake' },
  { id: 'offer', scene: 'shop', target: ['offer-demo-of-1'], title: 'The shop', text: 'Every morning: upgrades, friends, items and packs. Tap this Category upgrade.', wait: 'offer' },
  { id: 'buy', scene: 'shop', layer: 'modal', target: ['buy-demo-of-1'], text: 'Every Food post you like gives more 🧠, for the rest of the run. Buy it.', wait: 'buy', backOn: 'close' },
  { id: 'algorithm', scene: 'shop', target: ['tab-algorithm'], text: 'My algorithm: everything you’ve tuned so far.', wait: 'tab:algorithm' },
  { id: 'next-night', scene: 'shop', target: ['start-night'], text: 'Packs, friends and apps are here too. Now, on to Sunday.', wait: 'startNight' },
  { id: 'end', scene: 'week', final: true, title: 'That’s it!', text: 'Sunday has the real boss, and normal nights can be skipped for a reward. Ready for a real run?', wait: 'tap' },
];

interface TourState {
  active: boolean;
  index: number;
  scene: TourScene;
}

export const tourStore = createStore<TourState>()(() => ({ active: false, index: 0, scene: 'other' }));
export const useTour = <T>(sel: (s: TourState) => T) => useStore(tourStore, sel);

export const currentStep = (s: TourState = tourStore.getState()): TourStep | null => (s.active ? TOUR_STEPS[s.index] ?? null : null);

export function startTour(at = 0) {
  tourStore.setState({ active: true, index: at, scene: tourStore.getState().scene });
}
export function stopTour() {
  tourStore.setState({ active: false, index: 0 });
}
export function setTourScene(scene: TourScene) {
  if (tourStore.getState().scene !== scene) tourStore.setState({ scene });
}
export function nextStep() {
  const s = tourStore.getState();
  if (!s.active) return;
  if (s.index >= TOUR_STEPS.length - 1) return; // the final card stays until a button is pressed
  tourStore.setState({ index: s.index + 1 });
}

/** May this action happen now? (always yes when no tour is running) */
export function tourAllows(event: string): boolean {
  const s = tourStore.getState();
  const step = currentStep(s);
  if (!step || step.scene !== s.scene) return true;
  if (event === 'close') return true;
  return step.wait === event || !!step.allow?.includes(event) || step.backOn === event;
}

/** An action happened: move on (or back) when it's the one the step waits for. */
export function tourNotify(event: string) {
  const s = tourStore.getState();
  const step = currentStep(s);
  if (!step) return;
  if (step.wait === event) nextStep();
  else if (step.backOn === event && s.index > 0) tourStore.setState({ index: s.index - 1 });
}

// ---- ending the tour (the app decides what each choice does) ----
export type TourEnd = 'newRun' | 'keep' | 'menu';
let finishHandler: ((c: TourEnd) => void) | null = null;
export const onTourFinish = (fn: ((c: TourEnd) => void) | null) => (finishHandler = fn);
/** Final card buttons / Skip tour */
export function finishTour(choice: TourEnd) {
  stopTour();
  finishHandler?.(choice);
}

// ---- target registry ----
type Measurable = { measureInWindow?: (cb: (x: number, y: number, w: number, h: number) => void) => void };
const targets = new Map<string, Measurable>();
const refs = new Map<string, (r: Measurable | null) => void>();

/** `ref={tourRef('like-button')}`: lets the tour find and highlight this element. */
export function tourRef(id: string) {
  let r = refs.get(id);
  if (!r) {
    r = (el: Measurable | null) => {
      if (el) targets.set(id, el);
      else targets.delete(id);
    };
    refs.set(id, r);
  }
  return r as (el: unknown) => void;
}

export interface Rect { x: number; y: number; w: number; h: number }

/** Where the first visible target of the list is on screen (null = none mounted / not measurable). */
export function measureTarget(ids: string[]): Promise<Rect | null> {
  return new Promise((resolve) => {
    const tryAt = (i: number) => {
      if (i >= ids.length) return resolve(null);
      const el = targets.get(ids[i]);
      if (!el?.measureInWindow) return tryAt(i + 1);
      el.measureInWindow((x, y, w, h) => (w > 0 && h > 0 ? resolve({ x, y, w, h }) : tryAt(i + 1)));
    };
    tryAt(0);
  });
}
