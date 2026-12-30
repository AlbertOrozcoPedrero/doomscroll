/**
 * A scoring hand as two manga strips (HandScoreLayer plays it): your
 * friends on top, the hand's posts at the bottom, the score between them.
 *   1. the friends' avatars grow out of your bar into tall panels: the ones this hand sets off big and in colour, the
 *      rest small and black and white; the posts come up from below
 *   2. the hand's name stamps over the score and settles on its corner, its Rush in
 *   3. post by post (the ones that aren't part of the hand stay small and dark: they don't score): its panel opens wide (the others squeeze) and its numbers go up into the score; a friend that
 *      fires opens wide too, its number drops down into it
 *   4. the two halves crash into the total (Skip jumps here); it flies to the counter, the posts drop away and the
 *      friends go back into the bar
 * All along the hand's girl peeks out from behind the posts: idle, then cheering as soon as the count is half the night's
 * target, then more at all of it. A post that pays clout (#motivation), or a friend that does (for a Full), sends it to your clout as it scores (`onPay`).
 * Times are at speed 1 (a finger held down); it plays FAST × faster (useScoringSpeed), and the numbers quicken as the
 * combo builds. A finger held: a flat speed 1, no quickening; let go: on at the speed the combo has earned by then.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';
import { Pressable } from './Pressable';
import { scoreSound, sound } from '../sound';
import { CardStep, evenOut, HAND_NAMES, HandScore, multText, potRank } from '../game/hands';
import { BASE } from '../game/balance';
import { friendOf, friendBase } from '../game/friends';
import { SCORE_BLUE as BLUE, SCORE_RED as RED, bigTotal, short } from '../theme';
import { useFriendPulse } from '../state/friendPulse';
import { FONT, OutlinedText } from './AnimeText';
import { FRIEND_ART } from './friendArt.generated';
import { suitColor } from './HandChips';
import { Brain, TypeIcon } from './Icons';
import { Pic } from './Pic';
import { FilterLayer, FRAME, LayerIcons, RarityIcon } from './PostLook';
import { LinearGradient } from 'expo-linear-gradient';
import { holdFactor, MomentProps, Point, RANK_COLOR, withSticker, useScoringSpeed, useSlowHold } from './HandScoreLayer';
import type { HitGirl } from '../game/hitGirl';
import { SpeakerSticker } from './HandScoreSpeaker';
import { tr } from '../i18n';

const T = { enter: 1100, stagger: 200, stamp: 900, settle: 850, look: 500, open: 800, pop: 760, read: 340, fly: 680, landed: 260, gap: 1000, crash: 850, total: 1300, hold: 2000, leave: 1500 };
/** a big combo speeds up: it starts at its own pace, each number landed adds this much, up to a top speed */
const QUICKEN = 0.12;
const TOP_SPEED = 3.5;
const EDGE = 9;
const GAP = 5;

type Box = { x: number; w: number; h: number; y: number; r: number; dark: number };
type Panel = { [K in keyof Box]: Animated.Value };
const KEYS = ['x', 'w', 'h', 'y', 'r', 'dark'] as const;
const panelAt = (b: Box) => Object.fromEntries(KEYS.map((k) => [k, new Animated.Value(b[k])])) as Panel;

/** a strip's widths: `wide` (or none) open at `openW`, the others share what's left; the `off` ones stay at `offW` */
export function stripWidths(total: number, n: number, wide: number | null, openW: number, off: boolean[] = [], offW = 0): number[] {
  const nOff = off.filter(Boolean).length;
  const nOn = n - nOff;
  const free = total - GAP * (n - 1) - nOff * offW;
  const even = nOn ? free / nOn : 0;
  const open = nOn > 1 ? Math.max(openW, even) : free;
  return Array.from({ length: n }, (_, i) => (off[i] ? offW : wide === null ? even : wide === i ? open : (free - open) / (nOn - 1)));
}

/** an off friend's width: at least, and at most when there's room */
const OFF_MIN = 28;
const OFF_MAX = 64;
/**
 * The friends' widths: every place of your bar keeps its space (`slots`: an empty one as much as one that fires), so a
 * few friends don't stretch over the whole strip; the ones that are off widen into the empty places' space (still
 * narrower than the ones that fire), and one opening takes from it first. A box is never wider than its picture (`square`)
 */
export function friendWidths(total: number, off: boolean[], wide: number | null, openW: number, square: number, slots: number): number[] {
  const n = off.length;
  const nOff = off.filter(Boolean).length;
  const nOn = n - nOff;
  const empty = Math.max(0, slots - n);
  const room = total - GAP * (n + empty - 1);
  const narrow = nOff ? Math.max(OFF_MIN, (room - (nOn + empty) * square) / nOff) : 0;
  const even = nOn + empty ? Math.min(square, (room - nOff * narrow) / (nOn + empty)) : 0;
  const offW = nOff ? Math.min(square, Math.max(narrow, Math.min(narrow + (empty * even) / nOff, OFF_MAX, nOn ? even * 0.85 : OFF_MAX))) : 0;
  const open = Math.min(square, Math.max(openW, even));
  const rest = nOn > 1 ? Math.min(even, (total - GAP * (n - 1) - nOff * offW - open) / (nOn - 1)) : 0;
  return off.map((o, i) => (o ? offW : wide === null ? even : wide === i ? open : rest));
}

/** the friends of the bar that fire in this hand */
export const firingFriends = (h: Pick<HandScore, 'cards' | 'pays'>) => new Set(h.cards.flat().flatMap((st) => [...(st.by.kind === 'friend' ? [st.by.hit.id] : []), ...(st.again && 'friend' in st.again ? [st.again.friend] : [])]).concat((h.pays ?? []).flatMap((p) => p.friend ?? [])));

type Num = { key: number; text: string; to: CardStep['to']; from: Point; rise: number; dest: Point; v: Animated.Value };

type Props = MomentProps & { screenH: number };

/** (a beat first: where the friends' avatars are in the bar is measured now) */
export function StripMoment(p: Props) {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    useFriendPulse.getState().remeasure();
    const t = setTimeout(() => setReady(true), 80);
    return () => clearTimeout(t);
  }, []);
  return ready ? <Strips {...p} /> : null;
}

function Strips({ hand, friends = [], buzz = {}, to, origin, girlFor, screenW: W, screenH: H, under = 0, rush, pace, artOf, skip, onTotal, onHaptic, onPay, onLand, onDone }: Props) {
  const speed = useScoringSpeed((rush ? 1.7 : 1) * pace);
  const hold = useSlowHold();
  const at = useFriendPulse((s) => s.at);
  const rank = potRank(hand);
  const n = hand.postIds.length;
  const ids = useRef(friends.filter(friendOf)).current;
  const lit = useMemo(() => firingFriends(hand), [hand]);
  const typeOf = useMemo(() => hand.runSizes.flatMap((size, g) => Array.from({ length: size }, () => hand.types[g])), [hand]);

  // ── where everything is (made once: a hand plays in one place)
  const L = useRef((() => {
    const k = Math.max(0.72, Math.min(1.15, H / 780));
    const inner = W - EDGE * 2;
    const spot = (i: number) => {
      const r = at[ids[i]];
      return r ? { x: r.x - (origin?.x ?? 0), y: r.y - (origin?.y ?? 0), s: r.w } : { x: 16 + i * 44, y: 60, s: 37 };
    };
    const top = ids.length ? Math.min(...ids.map((_, i) => spot(i).y)) : 60;
    const friendH = Math.round(158 * k);
    const cardH = Math.round(246 * k);
    const cardTop = H - Math.max(under, Math.round(44 * k)) - cardH;
    const scoreH = Math.round(86 * k);
    // (its middle; the hand's name sits on its top edge, its girl stands under it)
    const scoreY = Math.min((top + friendH + cardTop) / 2, top + friendH + Math.round(46 * k) + scoreH / 2);
    const half = Math.min(166, inner / 2 - 14);
    return { k, inner, spot, top, friendH, cardH, cardTop, scoreH, scoreY, half, girlRoom: Math.max(60, Math.min(120, cardTop - scoreY - scoreH / 2 - 4)), openCard: Math.min(inner * 0.46, cardH * 0.7), openFriend: inner * 0.32 };
  })()).current;
  const off = ids.map((id) => !lit.has(id));
  const xs = (ws: number[]) => ws.map((_, i) => EDGE + ws.slice(0, i).reduce((a, w) => a + w + GAP, 0));
  const inBar = (): Box[] => ids.map((_, i) => { const p = L.spot(i); return { x: p.x, y: p.y, w: p.s, h: p.s, r: p.s / 2, dark: 0 }; });
  const friendStrip = (wide: number | null): Box[] => {
    const ws = friendWidths(L.inner, off, wide, L.openFriend, L.friendH, Math.max(BASE.friends.slots, ids.length));
    const x = xs(ws);
    // (nobody fires: the small ones sit in the middle)
    const pad = lit.size ? 0 : (L.inner - ws.reduce((a, w) => a + w + GAP, -GAP)) / 2;
    return ws.map((w, i) => ({ x: x[i] + pad, y: L.top, w, h: off[i] ? L.friendH * 0.6 : L.friendH + (wide === i ? 28 * L.k : 0), r: off[i] ? 9 : 12, dark: off[i] ? 0.4 : wide === null || wide === i ? 0 : 0.3 }));
  };
  // (a post that isn't part of the hand; with no hand at all, they all stay as they are, dark)
  const unscored = hand.scored.map((x) => !x);
  const someOut = unscored.some(Boolean) && !unscored.every(Boolean);
  const cardStrip = (wide: number | null, y = L.cardTop): Box[] => {
    const ws = someOut ? stripWidths(L.inner, n, wide, L.openCard, unscored, L.inner * 0.11) : stripWidths(L.inner, n, wide, L.openCard);
    const x = xs(ws);
    return ws.map((w, i) => ({ x: x[i], y, w, h: L.cardH, r: 12, dark: unscored[i] ? 0.62 : wide === null || wide === i ? 0 : 0.42 }));
  };
  const blueAt = { x: W / 2 - L.half / 2 + 1, y: L.scoreY };
  const redAt = { x: W / 2 + L.half / 2 - 1, y: L.scoreY };

  // ── what moves
  const friendP = useRef(inBar().map(panelAt)).current;
  const cardP = useRef(cardStrip(null, H + 20).map(panelAt)).current;
  const one = (x = 0) => new Animated.Value(x);
  const v = useRef({ dim: one(), grey: one(), stamp: one(), settle: one(), crash: one(), total: one(), leave: one(), bumpC: one(1), bumpM: one(1), cards: hand.postIds.map(() => one(1)), layer: one(1), friends: ids.map(() => one(1)) }).current;
  const [chips, setChips] = useState(hand.chips);
  const [mult, setMult] = useState(hand.baseMult);
  const [num, setNum] = useState<Num | null>(null);
  /** "Again!": on what makes a post score once more, as it does */
  const [said, setSaid] = useState<{ key: number; at: Point; v: Animated.Value } | null>(null);
  const [shaking, setShaking] = useState<{ k: number; layer: 'rarity' | 'filter' | 'seal' } | null>(null);
  const [firing, setFiring] = useState<number | null>(null);
  const [done, setDone] = useState(false);
  const [speaker, setSpeaker] = useState<HitGirl | null>(null);
  const cue = useRef({ mood: '' }).current;

  useEffect(() => {
    let alive = true;
    const timers: ReturnType<typeof setTimeout>[] = [];
    // The scene's own clock: every frame it moves on by the speed right now, so a finger down (or up) is felt at once,
    // by what's already moving too. `quick`: what the combo has earned so far (it keeps counting under a finger)
    let quick = 1;
    const rate = () => speed.current * (holdFactor() === 1 ? 1 : quick);
    type Tween = { x?: Animated.Value; from: number; to: number; ms: number; delay: number; easing: (t: number) => number; t: number; end: () => void };
    let tweens: Tween[] = [];
    let last = Date.now();
    let frame = 0;
    const tick = () => {
      if (!alive) return;
      const now = Date.now();
      // (a long gap, the app in the background: it carries on from where it was)
      const dt = skip?.current ? Infinity : Math.min(100, now - last) * rate();
      last = now;
      const running = tweens;
      tweens = [];
      for (const w of running) {
        w.t += dt;
        const p = Math.max(0, Math.min(1, (w.t - w.delay) / w.ms));
        w.x?.setValue(w.from + (w.to - w.from) * w.easing(p));
        if (p < 1) tweens.push(w);
        else w.end();
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    const run = (w: Omit<Tween, 't' | 'end' | 'from'>) =>
      new Promise<void>((end) => {
        // (skipped: it's where it was going)
        if (skip?.current) {
          const was = w.x && tweens.find((o) => o.x === w.x);
          tweens = tweens.filter((o) => o !== was);
          was?.end();
          w.x?.setValue(w.to);
          return end();
        }
        // (one at a time on a value: a new one takes over from where it is)
        const same = w.x && tweens.find((o) => o.x === w.x);
        if (same) {
          tweens = tweens.filter((o) => o !== same);
          same.end();
        }
        const from = w.x ? (w.x as unknown as { __getValue(): number }).__getValue() : 0;
        tweens.push({ ...w, from, t: 0, end });
      });
    const wait = (ms: number) => run({ to: 1, ms, delay: 0, easing: Easing.linear });
    const out = Easing.out(Easing.cubic);
    const anim = (x: Animated.Value, to: number, ms: number, easing: (t: number) => number = out, delay = 0) => ({ x, to, ms, easing, delay });
    const play = (as: ReturnType<typeof anim>[]) => Promise.all(as.map(run));
    const move = (ps: Panel[], bs: Box[], ms: number, easing = out, stagger = 0) => ps.flatMap((p, i) => KEYS.map((k) => anim(p[k], bs[i][k], ms, easing, i * stagger)));
    const wobble = (x: Animated.Value, ms = 900) => {
      x.setValue(0);
      void play([anim(x, 1, ms, Easing.linear)]);
    };
    const bump = (x: Animated.Value) => {
      x.setValue(1.35);
      Animated.spring(x, { toValue: 1, friction: 4, tension: 220, useNativeDriver: false }).start();
    };
    // who's there, by what the count has got to
    const react = (total: number) => {
      const sp = withSticker(girlFor?.(hand, total));
      if (!sp || sp.mood === cue.mood) return;
      cue.mood = sp.mood;
      setSpeaker(sp);
    };
    let c = hand.chips;
    let m = hand.baseMult;
    let landed = 0;
    const land = (st: CardStep, boss = false) => {
      if (!skip?.current) {
        onHaptic('select');
        if (boss) sound('bossRush');
        else scoreSound(st.to === 'chips' ? 'dopamine' : st.op === 'x' ? 'times' : 'rush', landed);
      }
      quick = Math.min(TOP_SPEED, 1 + landed++ * QUICKEN);
      if (st.to === 'chips') {
        c += st.delta;
        setChips(c);
        bump(v.bumpC);
      } else {
        m = Math.round((m + st.delta) * 100) / 100;
        setMult(m);
        bump(v.bumpM);
      }
      react(hand.even !== undefined ? evenOut(c, m) ** 2 : c * m);
    };
    let wide: number | null = null;
    const openFriend = async (i: number | null) => {
      if (wide === i) return;
      wide = i;
      setFiring(i);
      await play(move(friendP, friendStrip(i), T.open));
    };
    // a number: pops out of its panel (`rise`: up from a post, down from a friend), then flies into its half
    let key = 0;
    const send = async (st: CardStep, from: Point, rise: number, boss = false) => {
      if (skip?.current) return land(st, boss);
      const x = new Animated.Value(0);
      setNum({ key: ++key, text: `${st.op === 'x' ? '×' : '+'}${st.to === 'mult' ? multText(st.value) : short(st.value)}`, to: st.to, from, rise, dest: st.to === 'chips' ? blueAt : redAt, v: x });
      await play([anim(x, 1, T.pop)]);
      await wait(T.read);
      if (!alive) return;
      await play([anim(x, 2, T.fly, Easing.in(Easing.quad))]);
      if (!alive) return;
      setNum(null);
      land(st, boss);
      await wait(T.landed);
    };
    let says = 0;
    const sayAgain = async (at: Point) => {
      if (skip?.current) return;
      const mine = ++says;
      const x = new Animated.Value(0);
      setSaid({ key: mine, at, v: x });
      await play([anim(x, 1, T.pop)]);
      await wait(T.read + T.fly);
      await play([anim(x, 2, T.landed)]);
      if (alive) setSaid((was) => (was?.key === mine ? null : was));
    };
    (async () => {
      // 1. the friends out of the bar, the posts up from below
      onHaptic('medium');
      // (its shine comes just before the name)
      const opening = setTimeout(() => !skip?.current && sound('open'), Math.max(0, (T.enter + T.stagger * (n - 1)) / rate() - 550));
      timers.push(opening);
      react(0);
      await play([anim(v.dim, 1, T.enter * 0.6), anim(v.grey, 1, T.enter), ...move(friendP, friendStrip(null), T.enter), ...move(cardP, cardStrip(null), T.enter, Easing.out(Easing.back(1.1)), T.stagger)]);
      if (!alive) return;
      // 2. the name, and its Rush
      onHaptic(rank >= 3 ? 'heavy' : 'medium');
      if (!skip?.current) sound('stamp');
      await play([anim(v.stamp, 1, T.stamp, Easing.out(Easing.back(1.6)))]);
      await wait(T.look);
      if (!alive) return;
      await play([anim(v.settle, 1, T.settle)]);
      if (!alive) return;
      for (const st of hand.cards.flat()) if (st.by.kind === 'hand') land(st);
      await wait(T.look);
      // 3. post by post
      for (let k = 0; k < n; k++) {
        const own = (hand.cards[k] ?? []).filter((st) => st.by.kind !== 'hand');
        const pays = (hand.pays ?? []).filter((p) => p.card === k);
        if (!own.length && !pays.length) continue; // (not part of the hand, or a dead card: nothing to play)
        if (!alive) return;
        if (!skip?.current) onHaptic('light');
        await Promise.all([openFriend(null), play(move(cardP, cardStrip(unscored[k] ? null : k), T.open))]);
        const boxes = cardStrip(unscored[k] ? null : k);
        for (const st of own) {
          if (!alive) return;
          const by = st.by;
          // it scores once more: what makes it says so, and the post's own numbers come out of the post again
          if (st.again) {
            const g = 'friend' in st.again ? ids.indexOf(st.again.friend) : -1;
            if (g >= 0) {
              await openFriend(g);
              if (!alive) return;
              wobble(v.friends[g]);
              if (!skip?.current) useFriendPulse.getState().fire(ids[g]);
              const b = friendStrip(g)[g];
              void sayAgain({ x: b.x + b.w / 2, y: b.y + b.h - 26 * L.k });
            } else void sayAgain({ x: boxes[k].x + boxes[k].w / 2, y: L.cardTop + L.cardH * 0.45 });
          }
          const f = by.kind === 'friend' ? ids.indexOf(by.hit.id) : -1;
          if (f >= 0) {
            await openFriend(f);
            if (!alive) return;
            wobble(v.friends[f]);
            if (!skip?.current) useFriendPulse.getState().fire(ids[f]);
            const b = friendStrip(f)[f];
            await send(st, { x: b.x + b.w / 2, y: b.y + b.h - 30 * L.k }, 28 * L.k);
          } else {
            if (by.kind === 'layer') {
              setShaking({ k, layer: by.part.layer });
              wobble(v.layer);
            }
            wobble(v.cards[k]);
            await send(st, { x: boxes[k].x + boxes[k].w / 2, y: L.cardTop + 8 }, -36 * L.k);
            if (alive) setShaking(null);
          }
        }
        // the clout it pays: off to yours
        for (const p of pays) {
          if (!alive) return;
          if (!skip?.current) sound('clout');
          const f = p.friend ? ids.indexOf(p.friend) : -1;
          if (f >= 0) {
            await openFriend(f);
            if (!alive) return;
            wobble(v.friends[f]);
            if (!skip?.current) useFriendPulse.getState().fire(ids[f]);
            const b = friendStrip(f)[f];
            onPay?.(p.clout, { x: b.x + b.w / 2, y: b.y + b.h - 30 * L.k });
          } else {
            wobble(v.cards[k]);
            onPay?.(p.clout, { x: boxes[k].x + boxes[k].w / 2, y: L.cardTop - 28 * L.k });
          }
          await wait(T.pop + T.read);
        }
      }
      if (!alive) return;
      // what tonight's boss does to it: it falls on the Rush from above
      if (hand.boss) {
        await Promise.all([openFriend(null), play(move(cardP, cardStrip(null), T.open))]);
        if (!alive) return;
        onHaptic('heavy');
        await send(hand.boss, { x: W / 2, y: L.scoreY - L.scoreH }, -20 * L.k, true);
        if (!alive) return;
      }
      // 4. the halves crash into the total (at its own pace again)
      quick = 1;
      await Promise.all([openFriend(null), play(move(cardP, cardStrip(null), T.open))]);
      await wait(T.gap * 0.4);
      if (!alive) return;
      // (evened out first: both halves become their average)
      if (hand.even !== undefined) {
        onHaptic('light');
        setChips(hand.even);
        setMult(hand.even);
        bump(v.bumpC);
        bump(v.bumpM);
        await wait(T.look);
        if (!alive) return;
      }
      await play([anim(v.crash, 1, T.crash, Easing.in(Easing.cubic))]);
      if (!alive) return;
      // (skipped up to here: from now on it plays)
      if (skip) skip.current = false;
      react(hand.total);
      onHaptic('heavy');
      clearTimeout(opening);
      sound('total');
      setDone(true);
      onTotal?.();
      await play([anim(v.total, 1, T.total, Easing.out(Easing.quad))]);
      await wait(T.hold);
      if (!alive) return;
      // 5. everything goes: the total to the counter, the posts down, the friends into the bar
      await play([anim(v.leave, 1, T.leave, Easing.in(Easing.cubic)), anim(v.grey, 0, T.leave), ...move(cardP, cardStrip(null, H + 20), T.leave * 0.75, Easing.in(Easing.quad), T.stagger * 0.4), ...move(friendP, inBar(), T.leave)]);
      if (!alive) return;
      onHaptic('success');
      sound('landed');
      onLand();
      onDone();
    })();
    return () => {
      alive = false;
      cancelAnimationFrame(frame);
      timers.forEach(clearTimeout);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const juice = (x: Animated.Value) => [
    { rotate: x.interpolate({ inputRange: [0, 0.3, 0.6, 1], outputRange: ['0deg', '-2.5deg', '2deg', '0deg'] }) },
    { scale: x.interpolate({ inputRange: [0, 0.3, 1], outputRange: [1, 1.04, 1] }) },
  ];
  const box = (p: Panel) => ({ left: p.x, top: p.y, width: p.w, height: p.h, borderRadius: p.r });
  const gone = v.leave.interpolate({ inputRange: [0, 1], outputRange: [1, 0] });
  // the name: big over the score, then small on its top left corner
  const name = `${HAND_NAMES[hand.id].toUpperCase()}${hand.id === 'none' ? '' : '!'}`;
  const nameSize = Math.min(46, Math.floor((W * 0.6) / (name.length * 0.66)));
  const small = 0.72;
  const settleX = -L.half + (name.length * 0.66 * nameSize * small) / 2;
  // the total: smaller when it's long, so it and its brain fit even at the top of their bounce (1.25)
  const total = bigTotal(hand.total);
  const totalEms = [...total].reduce((n, c) => n + (/\d/.test(c) ? 0.72 : /[.,]/.test(c) ? 0.35 : 0.95), 0);
  const totalSize = Math.min(Math.round(64 * L.k), Math.floor((W * 0.8 - 8) / (totalEms + 0.82)));
  const half = (kind: 'chips' | 'mult') => {
    const blue = kind === 'chips';
    const text = blue ? short(chips) : multText(mult);
    const slide = v.crash.interpolate({ inputRange: [0, 1], outputRange: [0, (blue ? 1 : -1) * (L.half / 2)] });
    return (
      <Animated.View style={[s.half, { left: blue ? W / 2 - L.half + 1 : W / 2 - 1, top: L.scoreY - L.scoreH / 2, width: L.half, height: L.scoreH, opacity: Animated.multiply(v.dim, v.crash.interpolate({ inputRange: [0, 0.7, 1], outputRange: [1, 1, 0] })), transform: [{ translateX: slide }] }]}>
        <View style={[StyleSheet.absoluteFill, s.plate, { backgroundColor: blue ? BLUE : RED }]} />
        <Animated.View style={{ transform: [{ scale: blue ? v.bumpC : v.bumpM }] }}>
          <OutlinedText style={[s.score, { fontSize: Math.round((text.length <= 3 ? 50 : text.length === 4 ? 42 : 34) * L.k) }]} stroke={3} testID={blue ? 'hand-score-chips-now' : 'hand-score-mult'}>{text}</OutlinedText>
        </Animated.View>
      </Animated.View>
    );
  };
  return (
    <Pressable {...hold} style={StyleSheet.absoluteFill} testID="hand-score">
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(13,10,22,0.8)', opacity: Animated.multiply(v.dim, gone) }]} />
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        {ids.map((id, i) => {
          const art = FRIEND_ART[friendBase(id)];
          return (
            <Animated.View key={id} style={[s.place, box(friendP[i]), { zIndex: firing === i ? 3 : 1, transform: juice(v.friends[i]) }]} testID={`hand-score-friend-${id}-${off[i] ? 'off' : 'on'}`}>
              <Animated.View style={[s.panel, { borderRadius: friendP[i].r }, firing === i && s.firing]}>
                {art ? (
                  <View style={s.wideMid}>
                    <Pic source={art.on} style={s.square} />
                  </View>
                ) : (
                  <View style={[StyleSheet.absoluteFill, s.mid, { backgroundColor: off[i] ? '#55525e' : '#5b3fa8' }]}>
                    <Text style={{ fontSize: off[i] ? 16 : 30 }}>{friendOf(id).emoji}</Text>
                  </View>
                )}
                {art && off[i] && (
                  <Animated.View style={[s.wideMid, { opacity: v.grey }]}>
                    <Pic source={art.off} style={s.square} />
                  </Animated.View>
                )}
                <Animated.View style={[StyleSheet.absoluteFill, s.shade, { opacity: friendP[i].dark }]} />
                {buzz[id] && <RarityIcon rarity={buzz[id]} size={24} style={s.buzz} testID={`hand-score-buzz-${id}`} />}
              </Animated.View>
            </Animated.View>
          );
        })}
        {/* (behind the posts) */}
        {speaker && (
          <Animated.View style={[StyleSheet.absoluteFill, { opacity: gone }]}>
            <SpeakerSticker sp={speaker} floor={H - L.cardTop} room={L.girlRoom} />
          </Animated.View>
        )}
        {hand.postIds.map((id, k) => {
          const art = artOf(id);
          const layers = hand.postLayers?.[k];
          // its rarity's frame, in the white border's place
          const frame = layers?.rarity && layers.rarity !== 'common' ? FRAME[layers.rarity].colors : undefined;
          const picW = Math.max(L.openCard, L.cardH * 0.67);
          return (
            <Animated.View key={id} style={[s.place, box(cardP[k]), { transform: juice(v.cards[k]) }]} testID={`hand-score-card-${k}`}>
              <Animated.View style={[s.panel, { borderRadius: cardP[k].r, backgroundColor: suitColor(typeOf[k]) }, frame && s.framed]}>
                {frame && <LinearGradient colors={frame as [string, string, ...string[]]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} testID={`hand-score-frame-${layers!.rarity}`} />}
                <View style={[frame ? s.inFrame : StyleSheet.absoluteFill, { backgroundColor: suitColor(typeOf[k]) }]}>
                {art ? (
                  <View style={s.wideMid}>
                    {/* (its own box: the filter blends with the picture only) */}
                    <View style={{ width: picW, height: '100%', overflow: 'hidden' }}>
                      <Pic source={art} style={{ width: '100%', height: '100%' }} />
                      <FilterLayer filter={layers?.filter} art={art} width={picW} height={L.cardH} badge={false} />
                    </View>
                  </View>
                ) : (
                  <View style={[StyleSheet.absoluteFill, s.mid]}>
                    <TypeIcon type={typeOf[k]} size={30} color="#fff" strokeWidth={2.4} />
                  </View>
                )}
                </View>
                <Animated.View style={[StyleSheet.absoluteFill, s.shade, { opacity: cardP[k].dark }]} />
                <LayerIcons
                  card={{ type: typeOf[k], rarity: layers?.rarity ?? 'common', filter: layers?.filter, seal: layers?.seal }}
                  size={24}
                  top
                  column
                  testID={`hand-score-icons-${k}`}
                  shake={shaking?.k === k ? { layer: shaking.layer, v: v.layer } : undefined}
                />
              </Animated.View>
            </Animated.View>
          );
        })}
        {half('chips')}
        {half('mult')}
        <Animated.View style={[s.across, { top: L.scoreY - 30, height: 60, opacity: Animated.multiply(v.dim, v.crash.interpolate({ inputRange: [0, 0.5], outputRange: [1, 0], extrapolate: 'clamp' })) }]}>
          <OutlinedText style={s.times} stroke={3}>×</OutlinedText>
        </Animated.View>
        {done && (
          <>
            <Animated.View style={[s.ring, { left: W / 2 - 60, top: L.scoreY - 60, opacity: v.total.interpolate({ inputRange: [0, 0.1, 1], outputRange: [0, 1, 0] }), transform: [{ scale: v.total.interpolate({ inputRange: [0, 1], outputRange: [0.4, 3] }) }] }]} />
            <Animated.View
              style={[
                s.across,
                {
                  top: L.scoreY - 50,
                  height: 100,
                  transform: [
                    { translateX: v.leave.interpolate({ inputRange: [0, 1], outputRange: [0, to.x - W / 2] }) },
                    { translateY: v.leave.interpolate({ inputRange: [0, 1], outputRange: [0, to.y - L.scoreY] }) },
                    { scale: Animated.multiply(v.total.interpolate({ inputRange: [0, 0.4, 1], outputRange: [0.4, 1.25, 1] }), v.leave.interpolate({ inputRange: [0, 1], outputRange: [1, 0.3] })) },
                  ],
                },
              ]}
            >
              <OutlinedText style={[s.total, { fontSize: totalSize }]} stroke={4} testID="hand-score-total">{total}</OutlinedText>
              <Brain size={Math.round(totalSize * 0.81)} />
            </Animated.View>
          </>
        )}
        <Animated.View
          style={[
            s.across,
            {
              top: L.scoreY - 40,
              height: 80,
              opacity: Animated.multiply(v.stamp.interpolate({ inputRange: [0, 0.4], outputRange: [0, 1], extrapolate: 'clamp' }), gone),
              transform: [
                { translateX: v.settle.interpolate({ inputRange: [0, 1], outputRange: [0, settleX] }) },
                { translateY: v.settle.interpolate({ inputRange: [0, 1], outputRange: [0, -L.scoreH / 2 - 4] }) },
                { rotate: '-5deg' },
                { scale: Animated.multiply(v.stamp.interpolate({ inputRange: [0, 1], outputRange: [2.6, 1.5] }), v.settle.interpolate({ inputRange: [0, 1], outputRange: [1, small / 1.5] })) },
              ],
            },
          ]}
        >
          <OutlinedText style={{ fontFamily: FONT.black, fontSize: nameSize, color: RANK_COLOR[rank] }} stroke={3} numberOfLines={1} testID={`hand-score-name-${hand.id}`}>{name}</OutlinedText>
        </Animated.View>
        {said && (
          <Animated.View
            key={`again-${said.key}`}
            style={[s.numAt, { left: Math.max(4, Math.min(W - 144, said.at.x - 70)), top: said.at.y - 24, opacity: said.v.interpolate({ inputRange: [0, 0.3, 1, 2], outputRange: [0, 1, 1, 0] }), transform: [{ rotate: '-6deg' }, { scale: said.v.interpolate({ inputRange: [0, 0.6, 1, 2], outputRange: [0.3, 1.3, 1, 1] }) }] }]}
            testID="hand-score-again"
          >
            <OutlinedText style={[s.again, { fontSize: Math.round(32 * L.k) }]} stroke={3} numberOfLines={1}>{tr('Again!')}</OutlinedText>
          </Animated.View>
        )}
        {num && (
          <Animated.View
            key={num.key}
            style={[
              s.numAt,
              {
                left: num.from.x - 70,
                top: num.from.y - 24,
                opacity: num.v.interpolate({ inputRange: [0, 0.4, 2], outputRange: [0, 1, 1] }),
                transform: [
                  { translateX: num.v.interpolate({ inputRange: [0, 1, 2], outputRange: [0, 0, num.dest.x - num.from.x] }) },
                  { translateY: num.v.interpolate({ inputRange: [0, 0.6, 1, 2], outputRange: [0, num.rise, num.rise, num.dest.y - num.from.y] }) },
                  { scale: num.v.interpolate({ inputRange: [0, 0.6, 1, 2], outputRange: [0.3, 1.25, 1, 0.6] }) },
                ],
              },
            ]}
            testID="hand-score-num"
          >
            <View style={[s.num, { backgroundColor: num.to === 'chips' ? BLUE : RED }]}>
              <Text style={s.numText} numberOfLines={1}>{num.text}</Text>
            </View>
          </Animated.View>
        )}
      </View>
    </Pressable>
  );
}

const s = StyleSheet.create({
  mid: { alignItems: 'center', justifyContent: 'center' },
  buzz: { position: 'absolute', right: 4, bottom: 4 },
  across: { position: 'absolute', left: 0, right: 0, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  place: { position: 'absolute' },
  panel: { flex: 1, overflow: 'hidden', borderWidth: 3, borderColor: '#fff', backgroundColor: '#222', boxShadow: '0px 4px 8px 1px rgba(0,0,0,0.5)' },
  framed: { borderWidth: 0 },
  inFrame: { position: 'absolute', top: 5, left: 5, right: 5, bottom: 5, borderRadius: 8, overflow: 'hidden' },
  firing: { borderColor: '#ffd23f' },
  // the picture keeps its size and its middle as the panel opens and squeezes
  wideMid: { position: 'absolute', top: 0, bottom: 0, left: -300, right: -300, alignItems: 'center' },
  square: { height: '100%', aspectRatio: 1 },
  shade: { backgroundColor: '#0d0a16' },
  half: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
  plate: { borderRadius: 14, borderWidth: 3, borderColor: '#fff', transform: [{ skewX: '-10deg' }] },
  score: { color: '#fff', fontFamily: FONT.black, fontVariant: ['tabular-nums'] },
  times: { color: '#fff', fontFamily: FONT.black, fontSize: 40 },
  total: { color: '#ffd23f', fontFamily: FONT.black, fontVariant: ['tabular-nums'] },
  ring: { position: 'absolute', width: 120, height: 120, borderRadius: 60, borderWidth: 8, borderColor: '#ffd23f' },
  numAt: { position: 'absolute', zIndex: 10, width: 140, height: 48, alignItems: 'center', justifyContent: 'center' },
  again: { color: '#ffd23f', fontFamily: FONT.black },
  num: { paddingHorizontal: 14, paddingVertical: 2, borderRadius: 12, borderWidth: 3, borderColor: '#fff' },
  numText: { color: '#fff', fontFamily: FONT.black, fontSize: 28, lineHeight: 36 },
});
