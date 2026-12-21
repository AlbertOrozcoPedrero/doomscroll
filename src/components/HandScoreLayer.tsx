/**
 * The scoring moment of a Seen hand, one hand at a time (they queue):
 *   1. the post dims; every post of the hand slides in from the right as a card, one after another, and
 *      settles into a row in the middle (a gap between cards, a bigger one between runs; a heart on liked ones)
 *   2. the hand's name pops in above them, big and outlined ("TRIPLE!"), bigger for rarer hands
 *   3. the line starts at the hand's own chips × Mult; then card by card, left to right, each card plays its steps
 *      (hands.ts cardSteps): its Seen flies into the chips, its like's heart burns into the Mult, then its rarity,
 *      its filter (their icons grow and burn) and its friends (their avatars bounce) push the chips or the Mult
 *   4. the total holds under the line so it can be read ("70 × 5" → 350 🧠); then the cards lift away and the
 *      total flies into the dopamine counter (it pulses)
 * ~3 s for a Double, ~4.5 s for a Poker. It runs 4× fast; a finger held anywhere on the screen slows it to 1× (useScoringSpeed). While it plays the feed
 * holds still (NightScreen: no swiping on, no looking away) until it has landed; new hands wait their turn.
 * `pace` slows it down or speeds it up (0.5 = half speed).
 */
import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, useWindowDimensions, View } from 'react-native';
import { CardStep, handRuns, HandScore, LayerPart, multText, potRank } from '../game/hands';
import type { HapticKind } from '../state/nightStore';
import { useFriendPulse } from '../state/friendPulse';
import { FRIEND_MAP, friendHandle } from '../game/friends';
import { FILTERS } from '../game/deck';
import type { FilterId } from '../game/types';
import { ArtOf } from './HandTracker';
import { ClickbaitIntro, clickbaitIntroMs } from './ClickbaitIntro';
import { GROW_MS } from './BurningIcon';
import { BurstLook } from './HandScoreLooks';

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

/**
 * The cash out's sounds (src/audio/sound.ts playScoreSound), one per moment and never two at once: `open` as it
 * starts, `name` for a big pot's name, `step` each time a number lands in the line (the `n`th of `of`: they rise
 * as the pot builds; `into`: the dopamine or the Rush), `total` when the total shows. Where the total lands, the
 * screen plays its own (onLand).
 */
export type ScoreSound = 'open' | 'name' | 'step' | 'total';
export type OnScoreSound = (cue: ScoreSound, n: number, of: number, into?: 'dopamine' | 'rush') => void;

/** the cards that drop in one after another (the rest, off to the right of the carousel, drop with the last) */
const DROP_STAGGERED = 6;

/** How long each stage takes (ms at speed 1), by rank: bigger cash outs take longer */
export function handTiming(h: Pick<HandScore, 'mult'>) {
  const r = potRank(h);
  return { band: 320, slide: 400, stagger: 150, name: 520 + r * 40, look: 650, flight: 480, wave: 260, gap: 160, mult: 260 + r * 40, total: 620, hold: 650 + r * 140, fly: 420, friend: 700, pop: 420, open: 360, grow: GROW_MS + 160, burn: 1000, lift: 380, scroll: 300 };
}
/** a step that plays on its card (a streak, a layer, a friend): the card lifts out to the middle for it */
/** a step that's played up in the spotlight (a layer, a friend): not its dopamine, not its streak (that's its stack's) */
const plays = (st: CardStep) => st.by.kind !== 'seen' && st.by.kind !== 'streak';
/** what a step pops off its card: "+10", "+2 Rush", "×2" */
export const stepText = (st: CardStep) => (st.op === 'x' ? `×${multText(st.value)} Rush` : st.to === 'mult' ? `+${multText(st.value)} Rush` : `+${st.value} dopamine`);

/** Who a step comes from (the callout over the card names it) */
export type Who = { kind: 'friend'; id: string; emoji: string; name: string } | { kind: 'layer'; part: LayerPart; name: string } | { kind: 'streak'; length: number };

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
    const seenLayers = new Set<string>();
    for (const st of steps) {
      if (st.by.kind === 'seen') ms += t.flight;
      else if (st.by.kind === 'friend') ms += t.friend;
      else if (st.by.kind === 'streak') ms += t.pop + 120 + t.flight;
      else {
        const key = st.by.part.layer;
        ms += seenLayers.has(key) ? t.pop + 120 + t.flight : t.grow + Math.max(t.burn, t.pop + 120 + t.flight);
        seenLayers.add(key);
      }
    }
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
function useHandMoment(hand: HandScore, rush: boolean, pace: number, onHaptic: (k: HapticKind) => void, onSound: OnScoreSound, onLand: () => void, onDone: () => void) {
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
  // a step popping off a card (a layer's or a friend's "+10" / "+2 Mult" / "×2"): its friend's face or its layer's mark
  // a step playing on the card up in the middle: what it does ("+4 dopamine"), who did it, its 0 → 1
  const [friendPop, setFriendPop] = useState<{ k: number; text: string; key: string; v: Animated.Value; who: Who } | null>(null);
  // a layer resolving: its icon big on its card (`grow`), then it burns (`burn`); `burnt`: the layers done, by card
  // (their icons are gone from the card's row)
  const [resolving, setResolving] = useState<{ k: number; part: LayerPart; phase: 'grow' | 'burn'; key: string } | null>(null);
  const [burnt, setBurnt] = useState<Record<number, LayerPart['layer'][]>>({});
  // a card's chips on their way into the line
  // (`kind`: where it goes, the dopamine 'seen' or the Rush 'n'; `pop`: it comes out of a step's pop in the card)
  const [flying, setFlying] = useState<{ k: number; kind: 'seen' | 'n'; text: string; v: Animated.Value; key: string; pop?: boolean } | null>(null);
  const bumpC = useRef(hand.postIds.map(() => new Animated.Value(1))).current;
  /** what a card's chip shows */
  const shown = (c: { value: number }) => c.value;
  // a like: its heart pulses
  const pulse = useRef(hand.postIds.map(() => new Animated.Value(0))).current;
  // "+X" rising off the line's number it just went into (the chips 'seen', the Mult 'n')
  const [rises, setRises] = useState<{ id: string; at: 'seen' | 'n'; text: string; v: Animated.Value }[]>([]);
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
      onSound('open', 0, 0);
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
      if (rank >= 3) onSound('name', 0, 0);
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
      // a "+X" rising off the line's number `at`
      const riseOff = (id: string, at: 'seen' | 'n', text: string) => {
        const v = new Animated.Value(0);
        setRises((r) => [...r, { id, at, text, v }]);
        Animated.timing(v, { toValue: 1, duration: t.flight / speed.current, easing: Easing.out(Easing.quad), useNativeDriver: false }).start(() => {
          if (alive) setRises((r) => r.filter((x) => x.id !== id));
        });
      };
      // a step lands on the line: the chips or the Mult goes up, a "+X" / "×X" rises off it; its tick (and buzz)
      let landed = 0;
      const toLand = hand.cards.reduce((a, steps) => a + steps.length, 0);
      const land = (st: CardStep, id: string) => {
        onHaptic('select');
        onSound('step', landed++, toLand, st.to === 'chips' ? 'dopamine' : 'rush');
        if (st.to === 'chips') {
          p += st.delta;
          setPoints(p);
          bump(bumpS);
          riseOff(id, 'seen', st.op === 'x' ? `×${multText(st.value)}` : `+${st.delta}`);
        } else {
          m = Math.round((m + st.delta) * 100) / 100;
          setStage('mult');
          setMultNow(m);
          bump(bumpN);
          riseOff(id, 'n', st.op === 'x' ? `×${multText(st.value)}` : `+${multText(st.delta)}`);
        }
        bump(bumpR);
      };
      // a step from the card itself (a layer, a streak): its "×2" / "+10" pops out in the card's middle, then flies
      // into the line's number (the dopamine or the Rush) the way a card's own dopamine does, and lands there
      const popAndFly = async (k: number, j: number, st: CardStep, who: Who) => {
        const v = new Animated.Value(0);
        const text = stepText(st);
        setFriendPop({ k, text, key: `${k}-${j}`, v, who });
        await go(v, t.pop, Easing.out(Easing.quad));
        await wait(120);
        if (!alive) return;
        setFriendPop(null);
        const f = new Animated.Value(0);
        setFlying({ k, kind: st.to === 'chips' ? 'seen' : 'n', text: text.slice(0, text.lastIndexOf(' ')), v: f, key: `${k}-${j}-f`, pop: true });
        await go(f, t.flight, Easing.inOut(Easing.cubic));
        if (!alive) return;
        setFlying(null);
        land(st, `c${k}-${j}`);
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
      // its streak: "Streak ×3" and its "+3 Rush" out of the stack, into the line
      const lead = hand.cards[k0]?.[0];
      if (lead?.by.kind === 'streak') {
        await popAndFly(k0, -1, lead, { kind: 'streak', length: lead.by.length });
        if (!alive) return;
      }
      // it unfolds into the row (its first card stays in the middle, the rest to its right, the next stacks move on)
      await all([Animated.timing(open[g], { toValue: 1, duration: t.open / speed.current, easing: Easing.out(Easing.cubic), useNativeDriver: false })]);
      if (!alive) return;
      // (the carousel already brought this card to the middle, as the last one went back down)
      let there = k0;
      for (let k = k0; k < kEnd; k++) {
        const steps = (hand.cards[k] ?? []).filter((st) => st.by.kind !== 'streak');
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
        const grown = new Set<string>();
        for (const [j, st] of steps.entries()) {
          if (!alive) return;
          const by = st.by;
          if (by.kind === 'seen') {
            // its chips fly from the card into the line
            sentNow += 1;
            setSent(sentNow);
            const v = new Animated.Value(0);
            setFlying({ k, kind: 'seen', text: `+${st.value}`, v, key: `${k}-${j}` });
            await go(v, t.flight, Easing.inOut(Easing.cubic));
            if (!alive) return;
            setFlying(null);
            setAdds({ k, text: `+${st.value}` });
            land(st, `c${k}-${j}`);
          } else if (by.kind === 'streak') {
            // its place in a streak: "+N Rush" pops out of the card, then flies into the Rush
            await popAndFly(k, j, st, { kind: 'streak', length: by.length });
            if (!alive) return;
          } else if (by.kind === 'layer') {
            // a layer: its icon grows big on the card and burns away (the first time), its "+N" rising
            const first = !grown.has(by.part.layer);
            grown.add(by.part.layer);
            if (first) {
              setResolving({ k, part: by.part, phase: 'grow', key: `${k}-${by.part.layer}` });
              await wait(t.grow);
              if (!alive) return;
              setResolving({ k, part: by.part, phase: 'burn', key: `${k}-${by.part.layer}` });
              setBurnt((b) => ({ ...b, [k]: [...(b[k] ?? []), by.part.layer] }));
            }
            // what it does pops out of its burning icon, then flies into the line (the burn goes on meanwhile)
            const started = Date.now();
            await popAndFly(k, j, st, { kind: 'layer', part: by.part, name: layerName(by.part) });
            if (!alive) return;
            if (first) await wait(Math.max(0, t.burn - (Date.now() - started) * speed.current));
            if (!alive) return;
            setResolving(null);
          } else {
            // a friend: its avatar bounces in the bar, its "+N" rises off the card
            if (!by.hit.gift) useFriendPulse.getState().fire(by.hit.id);
            const v = new Animated.Value(0);
            setFriendPop({ k, text: stepText(st), key: `${k}-${j}`, v, who: { kind: 'friend', id: by.hit.id, emoji: by.hit.emoji, name: by.hit.gift ? 'A gift' : FRIEND_MAP[by.hit.id] ? friendHandle(FRIEND_MAP[by.hit.id]) : `@${by.hit.id}` } });
            Animated.timing(v, { toValue: 1, duration: t.friend / speed.current, easing: Easing.out(Easing.quad), useNativeDriver: false }).start();
            bump(bumpC[k]);
            land(st, `c${k}-${j}`);
            await wait(t.friend);
            if (!alive) return;
            setFriendPop(null);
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
      onSound('total', 0, 0);
      if (!alive) return;
      // 5. the total, under the line, pulsing, held so it can be read
      setStage('total');
      await go(total, t.total, Easing.out(Easing.quad));
      await wait(t.hold);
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

  return { speed, dim, slide, hop, name, mult, total, fly, bumpN, bumpR, bumpS, chips, sent, pulse, rises, points, adds, multNow, pop, multiplied, stage, rank, shown, friendPop, bumpC, burnt, resolving, lift, focus, flying, scroll, open, groupOf, firstOf, groupSizes };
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
}

export type Lit = { top: number; bottom: number };

type MomentProps = { hand: HandScore; to: Point; lit?: Lit; screenW: number; rush: boolean; pace: number; artOf: ArtOf; onHaptic: (k: HapticKind) => void; onSound: OnScoreSound; onLand: () => void; onDone: () => void };

/** A cash out: Clickbait's shuffle and burn first (if it's one), then the moment */
function HandMoment(p: MomentProps) {
  const { height: screenH } = useWindowDimensions();
  const [intro, setIntro] = useState(!!p.hand.clickbait);
  if (intro) return <ClickbaitIntro hand={p.hand} lit={p.lit} screenW={p.screenW} screenH={screenH} pace={p.pace * (p.rush ? 1.6 : 1)} onDone={() => setIntro(false)} />;
  return <CashMoment {...p} />;
}

function CashMoment({ hand, to, lit, screenW, rush, pace, artOf, onHaptic, onSound, onLand, onDone }: MomentProps) {
  const { height: screenH } = useWindowDimensions();
  const m = useHandMoment(hand, rush, pace, onHaptic, onSound, onLand, onDone);
  return <BurstLook m={m} hand={hand} to={to} lit={lit} screenW={screenW} screenH={screenH} pace={pace} artOf={artOf} />;
}

/**
 * Plays the queued hands one after another. `to`: the dopamine counter (window coords). onLand(hand): its
 * total reached the counter. (`from`, the tracker's cards, is still passed: the moment now plays mid-screen.)
 */
export function HandScoreLayer({ queue, to, lit, screenW, pace = 1, artOf = () => undefined, onHaptic, onSound = () => {}, onLand, onNext }: { queue: HandScore[]; from?: Point; to: Point; lit?: Lit; screenW: number; pace?: number; artOf?: ArtOf; onHaptic: (k: HapticKind) => void; onSound?: OnScoreSound; onLand: (h: HandScore) => void; onNext: () => void }) {
  const head = queue[0];
  const key = useRef(0);
  const last = useRef<HandScore | null>(null);
  if (head && head !== last.current) {
    last.current = head;
    key.current++;
  }
  if (!head) return null;
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="box-none" testID="hand-score-layer">
      <HandMoment key={key.current} hand={head} to={to} lit={lit} screenW={screenW} rush={queue.length > 1} pace={pace} artOf={artOf} onHaptic={onHaptic} onSound={onSound} onLand={() => onLand(head)} onDone={onNext} />
    </View>
  );
}
