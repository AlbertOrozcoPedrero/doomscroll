/**
 * The scoring moment of a Seen hand, one hand at a time (they queue):
 *   1. the post dims; every post of the hand slides in from the right as a card, one after another, and
 *      settles into a row in the middle (a gap between cards, a bigger one between runs; a heart on liked ones)
 *   2. the hand's name pops in above them, big and outlined ("TRIPLE!"), bigger for rarer hands
 *   3. the line starts at the hand's own chips × Mult; then card by card, left to right, each card plays its steps
 *      (hands.ts cardSteps), as in Balatro: the card shakes and a tag pops over it as each step lands in the line (its
 *      dopamine "+6" blue, its streak's, its layers' "+2 Rush" / "×2 Rush" red; a layer's icon shakes too); a friend's
 *      avatar bounces in your bar instead, its tag under it
 *   4. the total holds under the line so it can be read ("70 × 5" → 350 🧠); the pot's girl pops up (her chibi)
 *      and says her line (`speech`: which girl and line, or none), in a bubble; once she's done the
 *      cards lift away and the total flies into the dopamine counter (it pulses)
 * ~3 s for a Double, ~4.5 s for a Poker. It runs 4× fast; a finger held anywhere on the screen slows it to 1× (useScoringSpeed). While it plays the feed
 * holds still (NightScreen: no swiping on, no looking away) until it has landed; new hands wait their turn.
 * `pace` slows it down or speeds it up (0.5 = half speed).
 */
import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, useWindowDimensions, View } from 'react-native';
import { CardStep, HAND_NAMES, handRuns, HandScore, LayerPart, multText, potRank } from '../game/hands';
import type { HapticKind } from '../state/nightStore';
import { useFriendPulse } from '../state/friendPulse';
import { FILTERS } from '../game/deck';
import type { FilterId } from '../game/types';
import { ArtOf } from './HandTracker';
import { ClickbaitIntro, clickbaitIntroMs } from './ClickbaitIntro';
import { GIRL_VOICES } from '../game/girlVoices';
import { VOICE_COOLDOWN_MS, VoiceCue } from '../game/voiceCues';
import type { ChibiMood } from './chibis';
import { BurstLook } from './HandScoreLooks';
import { StripMoment } from './HandScoreStrips';

/**
 * How a scoring hand looks (BurstLook, HandScoreLooks.tsx): a gacha pull: light rays spin behind, the cards
 * drop in as a fan, the name is a stamped sticker; numbers fly from the cards into "X 🧠 × N  R 🧠".
 */

/** the hand names' colour by rarity (also the summary's) */
/** a cash out's colour, by how loud it is (potRank) */
export const RANK_COLOR = ['#ffffff', '#7fd3ff', '#9dff8a', '#ffb84d', '#ffd23f'];
const CARD_MAX = 74;
const GAP = 10;
const RUN_GAP = 24;

export interface Point {
  x: number;
  y: number;
}

/**
 * The scoring moment runs fast (FAST × its pace); holding a finger anywhere on the screen slows it down to its own
 * pace (1×), to see what's happening, for as long as the finger is down. Each step picks up the speed as it starts.
 * NightScreen listens to every touch without taking it (the feed still scrolls): holdScoring(true / false).
 */
export const FAST = 4;
let held = false;
/** what the speed is multiplied by right now (FAST, or 1 while a finger is down) */
export const holdFactor = () => (held ? 1 : FAST);
/** a finger is down (true) or none is any more (false) anywhere on the night screen */
export const holdScoring = (down: boolean) => {
  held = down;
};
/** A moment's speed: its base (a rush × its pace), times FAST unless a finger is down */
export function useScoringSpeed(base: number): { readonly current: number } {
  return useRef({
    get current() {
      return base * holdFactor();
    },
  }).current;
}
/** the moment's own press area: the same as anywhere else */
export function useSlowHold() {
  return { onPressIn: () => holdScoring(true), onPressOut: () => holdScoring(false) };
}

/** the cards that drop in one after another (the rest, off to the right of the carousel, drop with the last) */
const DROP_STAGGERED = 6;

/** How long each stage takes (ms at speed 1), by rank: bigger cash outs take longer */
export function handTiming(h: Pick<HandScore, 'mult'>) {
  const r = potRank(h);
  return { band: 320, slide: 400, stagger: 150, name: 520 + r * 40, look: 650, wave: 260, gap: 160, mult: 260 + r * 40, total: 620, hold: 650 + r * 140, fly: 420, tag: 620, shake: 320, open: 360, lift: 380, scroll: 300 };
}
/** a step that plays on its card (a streak, a layer, a friend): the card lifts out to the middle for it */
/** a step that's played up in the spotlight (a layer, a friend): not its dopamine, not its streak (that's its stack's) */
const plays = (st: CardStep) => st.by.kind !== 'seen' && st.by.kind !== 'hand';
/** a step's tag (as in Balatro): the dopamine "+10" (blue), the Rush "+2 Rush" / "×2 Rush" (red) */
export const tagText = (st: CardStep) => {
  const n = st.to === 'mult' ? multText(st.value) : String(st.value);
  return `${st.op === 'x' ? '×' : '+'}${n}${st.to === 'mult' ? ' Rush' : ''}`;
};

/**
 * A step's tag, shown as it lands in the line: over the card scoring (its dopamine, a streak, a layer, a gift), or
 * under the friend's avatar in your bar (`friend`: its id; the avatar bounces). `kind`: the hand's kind (over its first card).
 */
export type Tag = { k: number; text: string; to: 'chips' | 'mult'; key: string; v: Animated.Value; friend?: string; kind?: string };

const RARITY_NAME: Record<string, string> = { rare: 'Hyped', trending: 'Trending', viral: 'Viral' };
/** A layer's name: Viral, Gold Hour, #duet */
export const layerName = (p: LayerPart) => (p.layer === 'rarity' ? RARITY_NAME[p.id] ?? p.id : p.layer === 'filter' ? FILTERS[p.id as FilterId]?.name ?? p.id : `#${p.id}`);
/** a hand's Seen chips waiting on its cards: each card's own (its first Seen step), in order */
export function handChips(h: Pick<HandScore, 'cards'>) {
  const out: { k: number; kind: 'seen'; value: number }[] = [];
  h.cards.forEach((steps, k) => {
    const first = steps.find((st) => st.by.kind === 'seen');
    if (first) out.push({ k, kind: 'seen', value: first.value });
  });
  return out;
}
export const handDuration = (h: Pick<HandScore, 'mult' | 'postIds' | 'cards' | 'clickbait' | 'runSizes'>) => {
  const t = handTiming(h);
  const n = h.postIds.length;
  const groups = h.runSizes ?? [n];
  // (the row slides from card to card; each stack unfolds into the row once)
  let ms = clickbaitIntroMs(h) + t.band + t.slide + t.stagger * Math.min(n - 1, DROP_STAGGERED - 1) + t.scroll * Math.max(0, n - 1) + groups.length * t.open + t.name + t.look + t.gap + t.total + t.hold + t.fly;
  for (const steps of h.cards ?? []) {
    if (steps.some(plays)) ms += t.lift * 2;
    // (each step: its tag)
    ms += steps.length * t.tag;
  }
  return ms;
};

/** where each card sits in the row (centred), and its size */
export function layout(hand: HandScore, screenW: number) {
  const runs = handRuns(hand);
  const n = hand.postIds.length;
  const gaps = (n - runs.length) * GAP + (runs.length - 1) * RUN_GAP;
  const w = Math.min(CARD_MAX, Math.floor((screenW - 32 - gaps) / n));
  const rowW = n * w + gaps;
  const xs: number[] = [];
  let x = (screenW - rowW) / 2;
  runs.forEach((run, r) => {
    if (r > 0) x += RUN_GAP - GAP;
    run.posts.forEach(() => {
      xs.push(x);
      x += w + GAP;
    });
  });
  return { w, h: Math.round(w * 1.4), xs, runOf: runs.flatMap((run, r) => run.posts.map(() => r)) };
}

/** The scoring timeline, the same for every look: the values each look animates, and what's shown now */
/** The girl saying her line before the total flies: her chibi (`mood`), her line in English, her pop-in (0 → 1) */
export type Speaker = { girl: string; mood: ChibiMood; en: string; v: Animated.Value };

/** how long her line shows: enough to read it */
const readMs = (en: string) => Math.min(4500, 1400 + en.length * 45);
let lastLineAt = -Infinity;

/** The hand's girl says her line (`speech`: which, or none): her chibi pops up, and it's over once there was time to read it */
export async function girlSpeaks(hand: HandScore, speech: ((h: HandScore) => VoiceCue | null) | undefined, setSpeaker: (s: Speaker | null) => void, after: (ms: number) => Promise<void>, alive: () => boolean) {
  const cue = speech?.(hand);
  const line = cue ? GIRL_VOICES[cue.girl as keyof typeof GIRL_VOICES]?.lines[cue.slot] : undefined;
  if (!cue || !line) return;
  const now = Date.now();
  if (!cue.always && now - lastLineAt < VOICE_COOLDOWN_MS) return;
  lastLineAt = now;
  // (whatever goes wrong with her, the cash out still ends)
  try {
    const v = new Animated.Value(0);
    setSpeaker({ girl: cue.girl, mood: cue.slot === 'jackpot' ? 'jackpot' : 'win', en: line.en, v });
    Animated.spring(v, { toValue: 1, friction: 5, tension: 140, useNativeDriver: false }).start();
    await after(readMs(line.en));
    if (!alive()) return;
    // (a beat after she's done, then she goes)
    await after(250);
    await Promise.race([new Promise<void>((r) => Animated.timing(v, { toValue: 0, duration: 200, easing: Easing.in(Easing.quad), useNativeDriver: false }).start(() => r())), after(400)]);
  } catch {
    // (on to the total)
  }
  if (alive()) setSpeaker(null);
}

function useHandMoment(hand: HandScore, rush: boolean, pace: number, onHaptic: (k: HapticKind) => void, speech: ((h: HandScore) => VoiceCue | null) | undefined, onLand: () => void, onDone: () => void) {
  const speed = useScoringSpeed((rush ? 1.7 : 1) * pace);
  const n = hand.postIds.length;
  const dim = useRef(new Animated.Value(0)).current;
  const slide = useRef(hand.postIds.map(() => new Animated.Value(0))).current;
  const hop = useRef(hand.postIds.map(() => new Animated.Value(0))).current;
  // a card with layers or friends to resolve: it lifts out of the hand to the middle, bigger, resolves, goes back
  const lift = useRef(hand.postIds.map(() => new Animated.Value(0))).current;
  // the pot starts as stacks, one per streak (group); `open`: a stack unfolded into the row (0 → 1, it stays so);
  // `scroll`: the row's card in the middle (a stack not yet unfolded: its first card)
  const groupSizes = hand.runSizes?.length ? hand.runSizes : [n];
  const groupOf = groupSizes.flatMap((size, g) => Array.from({ length: size }, () => g));
  const firstOf = groupSizes.map((_, g) => groupOf.indexOf(g));
  const open = useRef(groupSizes.map(() => new Animated.Value(0))).current;
  const scroll = useRef(new Animated.Value(0)).current;
  const [focus, setFocus] = useState<number | null>(null);
  const name = useRef(new Animated.Value(0)).current;
  const mult = useRef(new Animated.Value(0)).current;
  const total = useRef(new Animated.Value(0)).current;
  const fly = useRef(new Animated.Value(0)).current;
  // the bumps of the line's numbers as they change: the chips (S), the Mult (N), the result (R)
  const bumpN = useRef(new Animated.Value(1)).current;
  const bumpR = useRef(new Animated.Value(1)).current;
  const bumpS = useRef(new Animated.Value(1)).current;
  // each card's Seen chips, waiting on it until they fly into the line; `sent`: how many have left their card
  const chips = handChips(hand);
  const [sent, setSent] = useState(0);
  // the step landing now: its tag (over its card, or under its friend in the bar)
  const [tag, setTag] = useState<Tag | null>(null);
  const [speaker, setSpeaker] = useState<Speaker | null>(null);
  // a card scoring: it shakes (0 → 1); a layer scoring: its icon on the card shakes
  const shake = useRef(hand.postIds.map(() => new Animated.Value(1))).current;
  const [layerShake, setLayerShake] = useState<{ k: number; layer: LayerPart['layer']; v: Animated.Value; key: string } | null>(null);
  const bumpC = useRef(hand.postIds.map(() => new Animated.Value(1))).current;
  /** what a card's chip shows */
  const shown = (c: { value: number }) => c.value;
  // a like: its heart pulses
  const pulse = useRef(hand.postIds.map(() => new Animated.Value(0))).current;
  const [points, setPoints] = useState<number | null>(null);
  const [adds, setAdds] = useState<{ k: number; text: string } | null>(null);
  const [multNow, setMultNow] = useState(hand.baseMult);
  const [pop, setPop] = useState<{ k: number; text: string } | null>(null);
  const multiplied = hand.mult !== 1;
  const [stage, setStage] = useState<'slide' | 'points' | 'mult' | 'total' | 'fly'>('slide');
  const rank = potRank(hand);

  useEffect(() => {
    let alive = true;
    const timers: ReturnType<typeof setTimeout>[] = [];
    const t = handTiming(hand);
    const wait = (ms: number) => new Promise<void>((r) => timers.push(setTimeout(r, ms / speed.current)));
    const go = (v: Animated.Value, ms: number, easing = Easing.out(Easing.cubic)) =>
      new Promise<void>((r) => Animated.timing(v, { toValue: 1, duration: ms / speed.current, easing, useNativeDriver: false }).start(() => r()));
    (async () => {
      // 1. the dim and the band first, then the cards drop in one after another
      onHaptic('medium');
      await go(dim, t.band);
      if (!alive) return;
      for (let k = 0; k < n; k++) {
        if (!alive) return;
        Animated.timing(slide[k], { toValue: 1, duration: t.slide / speed.current, easing: Easing.out(Easing.back(1.3)), useNativeDriver: false }).start();
        if (k < n - 1 && k < DROP_STAGGERED - 1) await wait(t.stagger);
      }
      await wait(t.slide);
      if (!alive) return;
      // 2. the name
      onHaptic(rank >= 3 ? 'heavy' : 'medium');
      Animated.spring(name, { toValue: 1, friction: 4 + rank * 0.3, tension: 150, useNativeDriver: false }).start();
      await wait(t.name);
      if (!alive) return;
      // 3. the line: the hand's own chips × Mult
      setStage('points');
      mult.setValue(1);
      let p = hand.chips;
      let m = hand.baseMult;
      setPoints(p);
      setMultNow(m);
      // a moment to take it all in (the cards, their numbers, the line) before anything moves
      await wait(t.look);
      const bump = (v: Animated.Value) => {
        v.setValue(1.35);
        Animated.spring(v, { toValue: 1, friction: 4, tension: 220, useNativeDriver: false }).start();
      };
      // a step lands on the line: the chips or the Mult goes up (its number bumps), with a buzz
      const land = (st: CardStep) => {
        onHaptic('select');
        if (st.to === 'chips') {
          p += st.delta;
          setPoints(p);
          bump(bumpS);
        } else {
          m = Math.round((m + st.delta) * 100) / 100;
          setStage('mult');
          setMultNow(m);
          bump(bumpN);
        }
        bump(bumpR);
      };
      const shakeCard = (k: number) => {
        shake[k].setValue(0);
        Animated.timing(shake[k], { toValue: 1, duration: t.shake / speed.current, easing: Easing.linear, useNativeDriver: false }).start();
      };
      // a step scores: its tag shows (and lands in the line at once), held a moment, then it's gone
      const tagged = async (k: number, j: number, st: CardStep, extra: { friend?: string; kind?: string } = {}) => {
        const v = new Animated.Value(0);
        setTag({ k, text: tagText(st), to: st.to, key: `${k}-${j}`, v, ...extra });
        Animated.timing(v, { toValue: 1, duration: t.tag / speed.current, easing: Easing.linear, useNativeDriver: false }).start();
        land(st);
        await wait(t.tag);
        if (alive) setTag(null);
      };
      // 4. stack by stack: it comes to the middle, its streak's Rush first (out of the stack), then it unfolds into the
      // row for good and its cards play one by one, left to right, each its steps in order
      let sentNow = 0;
      const all = (as: Animated.CompositeAnimation[]) => new Promise<void>((r) => (as.length ? Animated.parallel(as).start(() => r()) : r()));
      const toScroll = (k: number, ms: number) => Animated.timing(scroll, { toValue: k, duration: ms / speed.current, easing: Easing.inOut(Easing.cubic), useNativeDriver: false });
      const resolvesAt = (k: number) => (hand.cards[k] ?? []).some(plays);
      for (let g = 0; g < groupSizes.length; g++) {
      const k0 = firstOf[g];
      const kEnd = k0 + groupSizes[g];
      if (!alive) return;
      if (g > 0) await all([toScroll(k0, t.scroll)]);
      if (!alive) return;
      // the hand's kind (on its first card): "Triple" and its "+2 Rush", into the line
      const lead = hand.cards[k0]?.[0];
      if (lead?.by.kind === 'hand') {
        shakeCard(k0);
        await tagged(k0, -1, lead, { kind: HAND_NAMES[lead.by.id] });
        if (!alive) return;
      }
      // it unfolds into the row (its first card stays in the middle, the rest to its right, the next stacks move on)
      await all([Animated.timing(open[g], { toValue: 1, duration: t.open / speed.current, easing: Easing.out(Easing.cubic), useNativeDriver: false })]);
      if (!alive) return;
      // (the carousel already brought this card to the middle, as the last one went back down)
      let there = k0;
      for (let k = k0; k < kEnd; k++) {
        const steps = (hand.cards[k] ?? []).filter((st) => st.by.kind !== 'hand');
        if (!alive) return;
        // the carousel slides this card to the middle; something to resolve on it (a layer, a friend, a streak): it
        // rises out of the row to the spotlight as it comes (one move), everything plays there, then it goes back
        const resolves = resolvesAt(k);
        if (resolves) {
          setFocus(k);
          onHaptic('light');
        }
        await all([...(there < k ? [toScroll(k, resolves ? Math.max(t.scroll, t.lift) : t.scroll)] : []), ...(resolves ? [Animated.timing(lift[k], { toValue: 1, duration: t.lift / speed.current, easing: Easing.inOut(Easing.cubic), useNativeDriver: false })] : [])]);
        there = k;
        if (!alive) return;
        for (const [j, st] of steps.entries()) {
          if (!alive) return;
          const by = st.by;
          if (by.kind === 'friend' && !by.hit.gift) {
            // a friend: its avatar bounces in your bar, its tag under it
            useFriendPulse.getState().fire(by.hit.id);
            await tagged(k, j, st, { friend: by.hit.id });
          } else {
            // the card's own dopamine, its place in a streak, a layer (its icon shakes too), a gift: the card
            // shakes, the tag over it
            if (by.kind === 'seen') {
              sentNow += 1;
              setSent(sentNow);
            }
            if (by.kind === 'layer') {
              const v = new Animated.Value(0);
              setLayerShake({ k, layer: by.part.layer, v, key: `${k}-${j}` });
              Animated.timing(v, { toValue: 1, duration: t.shake / speed.current, easing: Easing.linear, useNativeDriver: false }).start();
            }
            shakeCard(k);
            await tagged(k, j, st);
            if (!alive) return;
            setLayerShake(null);
          }
        }
        // back down into the row, with nothing left on it; the row slides on meanwhile (unless the next card goes up too)
        if (resolves) {
          const on = k + 1 < kEnd && !resolvesAt(k + 1);
          await all([Animated.timing(lift[k], { toValue: 0, duration: t.lift / speed.current, easing: Easing.inOut(Easing.cubic), useNativeDriver: false }), ...(on ? [toScroll(k + 1, t.lift)] : [])]);
          if (on) there = k + 1;
          if (!alive) return;
          setFocus(null);
        }
      }
      }
      await wait(t.gap);
      setAdds(null);
      setPop(null);
      if (!alive) return;
      bump(bumpR);
      onHaptic('heavy');
      if (!alive) return;
      // 5. the total, under the line, pulsing, held so it can be read
      setStage('total');
      await go(total, t.total, Easing.out(Easing.quad));
      await wait(t.hold);
      if (!alive) return;
      // 5b. the pot's girl pops up (her chibi) and says her line, in a bubble; the total waits for her
      await girlSpeaks(hand, speech, setSpeaker, (ms) => new Promise<void>((r) => timers.push(setTimeout(r, ms))), () => alive);
      if (!alive) return;
      // 6. the cards lift away, the total flies into the dopamine counter
      setStage('fly');
      await go(fly, t.fly, Easing.in(Easing.cubic));
      if (!alive) return;
      onHaptic('success');
      onLand();
      onDone();
    })();
    return () => {
      alive = false;
      timers.forEach(clearTimeout);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return { speed, dim, slide, hop, name, mult, total, fly, bumpN, bumpR, bumpS, chips, sent, pulse, points, adds, multNow, pop, multiplied, stage, rank, shown, tag, shake, layerShake, bumpC, lift, focus, scroll, open, groupOf, firstOf, groupSizes, speaker };
}
export type Moment = ReturnType<typeof useHandMoment>;

/** what every look gets */
export interface LookProps {
  m: Moment;
  hand: HandScore;
  to: Point;
  screenW: number;
  screenH: number;
  pace: number;
  artOf: ArtOf;
  /** a strip (y, in the layer) left out of the dim and the rays: your bar, already there, lit through */
  lit?: Lit;
  /** where this layer is on the screen (window coords): a friend's tag goes under its avatar in the bar */
  origin?: Point;
}

export type Lit = { top: number; bottom: number };

/** `burst`: the cards in a row, the one scoring in the middle. `strips`: two manga strips, friends over posts (what the game plays: nights and the menu's random hand) */
export type ScoreLook = 'burst' | 'strips';

export type MomentProps = { look?: ScoreLook; /** your bar's friends, in order (`strips` draws them) */ friends?: string[]; hand: HandScore; to: Point; lit?: Lit; origin?: Point; speech?: (h: HandScore) => VoiceCue | null; screenW: number; rush: boolean; pace: number; artOf: ArtOf; onHaptic: (k: HapticKind) => void; onLand: () => void; onDone: () => void };

/** A cash out: Clickbait's shuffle and burn first (if it's one), then the moment */
function HandMoment(p: MomentProps) {
  const { height: screenH } = useWindowDimensions();
  const [intro, setIntro] = useState(!!p.hand.clickbait);
  if (intro) return <ClickbaitIntro hand={p.hand} lit={p.lit} screenW={p.screenW} screenH={screenH} pace={p.pace * (p.rush ? 1.6 : 1)} onDone={() => setIntro(false)} />;
  if (p.look === 'strips') return <StripMoment {...p} screenH={screenH} />;
  return <CashMoment {...p} />;
}

function CashMoment({ hand, to, lit, origin, speech, screenW, rush, pace, artOf, onHaptic, onLand, onDone }: MomentProps) {
  const { height: screenH } = useWindowDimensions();
  const m = useHandMoment(hand, rush, pace, onHaptic, speech, onLand, onDone);
  return <BurstLook m={m} hand={hand} to={to} lit={lit} origin={origin} screenW={screenW} screenH={screenH} pace={pace} artOf={artOf} />;
}

/**
 * Plays the queued hands one after another. `to`: the dopamine counter (window coords). onLand(hand): its
 * total reached the counter. (`from`, the tracker's cards, is still passed: the moment now plays mid-screen.)
 */
export function HandScoreLayer({ look, friends, queue, to, lit, speech, screenW, pace = 1, artOf = () => undefined, onHaptic, onLand, onNext }: { look?: ScoreLook; friends?: string[]; queue: HandScore[]; from?: Point; to: Point; lit?: Lit; speech?: (h: HandScore) => VoiceCue | null; screenW: number; pace?: number; artOf?: ArtOf; onHaptic: (k: HapticKind) => void; onLand: (h: HandScore) => void; onNext: () => void }) {
  const head = queue[0];
  const key = useRef(0);
  const last = useRef<HandScore | null>(null);
  if (head && head !== last.current) {
    last.current = head;
    key.current++;
  }
  // where it is on the screen (window coords: the friends' avatars are measured so)
  const rootRef = useRef<React.ComponentRef<typeof View>>(null);
  const [origin, setOrigin] = useState<Point | undefined>(undefined);
  if (!head) return null;
  return (
    <View ref={rootRef} style={StyleSheet.absoluteFill} pointerEvents="box-none" testID="hand-score-layer" onLayout={() => rootRef.current?.measureInWindow?.((x: number, y: number) => setOrigin((o) => (o && o.x === x && o.y === y ? o : { x, y })))}>
      <HandMoment key={key.current} look={look} friends={friends} hand={head} to={to} lit={lit} origin={origin} speech={speech} screenW={screenW} rush={queue.length > 1} pace={pace} artOf={artOf} onHaptic={onHaptic} onLand={() => onLand(head)} onDone={onNext} />
    </View>
  );
}
