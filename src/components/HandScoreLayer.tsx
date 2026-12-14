/**
 * The scoring moment of a Seen hand, one hand at a time (they queue):
 *   1. the post dims; every post of the hand slides in from the right as a card, one after another, and
 *      settles into a row in the middle (a gap between cards, a bigger one between runs; a heart on liked ones)
 *   2. the hand's name pops in above them, big and outlined ("TRIPLE!"), bigger for rarer hands
 *   3. its 🧠 counts up from the hand's fixed 🧠, card by card: each card hops and shows what it adds; the
 *      number under the row counts with it
 *   4. with likes: each liked card hops and pops "+1"; the multiplier slams in
 *   5. "= total" joins the same line and holds so it can be read ("82 🧠 ×3 = 246 🧠"); then the
 *      cards lift away and the total flies into the dopamine counter (it pulses)
 * ~3 s for a Double, ~4.5 s for a Poker. Tap it to speed it up. It never blocks scrolling: only the row
 * takes a tap, the chain keeps building underneath, and new hands wait their turn.
 * `pace` slows it down or speeds it up (the animation lab: 0.5 = half speed).
 */
import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { HAND_NAMES, HAND_RANK, handRuns, HandScore } from '../game/hands';
import type { HapticKind } from '../state/nightStore';
import { short } from '../theme';
import { Brain } from './Icons';
import { OutlinedText } from './AnimeText';
import { suitColor } from './HandChips';
import { ArtOf, LikeBadge, Thumb } from './HandTracker';

/** the hand names' colour by rarity (also the summary's) */
export const HAND_COLOR: Record<HandScore['id'], string> = { double: '#ffffff', triple: '#7fd3ff', twoDoubles: '#9dff8a', full: '#ffb84d', poker: '#ffd23f' };
const CARD_MAX = 74;
const GAP = 10;
const RUN_GAP = 24;

export interface Point {
  x: number;
  y: number;
}

/** How long each stage takes (ms at speed 1), by rank: rarer hands take longer */
export function handTiming(h: Pick<HandScore, 'id' | 'postIds'>) {
  const r = HAND_RANK[h.id];
  return { slide: 420, stagger: 110, name: 380 + r * 40, perChip: 230 + r * 15, perLike: 380, mult: 260 + r * 40, total: 260, hold: 700 + r * 140, fly: 420 };
}
export const handDuration = (h: Pick<HandScore, 'id' | 'postIds' | 'liked' | 'likeBonus' | 'mult'>) => {
  const t = handTiming(h);
  const n = h.postIds.length;
  const pops = h.liked.filter((l, i) => l && h.likeBonus[i]).length;
  return t.slide + t.stagger * (n - 1) + t.name + t.perChip * (n + 1) + (h.mult > 1 ? t.perLike * (pops + 1) + t.mult : 0) + t.total + t.hold + t.fly;
};

/** where each card sits in the row (centred), and its size */
function layout(hand: HandScore, screenW: number) {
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

function HandMoment({ hand, to, screenW, rush, pace, artOf, onHaptic, onLand, onDone }: { hand: HandScore; to: Point; screenW: number; rush: boolean; pace: number; artOf: ArtOf; onHaptic: (k: HapticKind) => void; onLand: () => void; onDone: () => void }) {
  const { height: screenH } = useWindowDimensions();
  const speed = useRef((rush ? 1.7 : 1) * pace);
  const n = hand.postIds.length;
  const dim = useRef(new Animated.Value(0)).current;
  const slide = useRef(hand.postIds.map(() => new Animated.Value(0))).current;
  const hop = useRef(hand.postIds.map(() => new Animated.Value(0))).current;
  const name = useRef(new Animated.Value(0)).current;
  const mult = useRef(new Animated.Value(0)).current;
  const total = useRef(new Animated.Value(0)).current;
  const fly = useRef(new Animated.Value(0)).current;
  const [points, setPoints] = useState<number | null>(null);
  const [adds, setAdds] = useState<{ k: number; text: string } | null>(null);
  const [multNow, setMultNow] = useState(1);
  const [pop, setPop] = useState<{ k: number; text: string } | null>(null);
  // only a real multiplier is shown (no ×1, no "84 = 84")
  const multiplied = hand.mult > 1;
  const [stage, setStage] = useState<'slide' | 'points' | 'mult' | 'total' | 'fly'>('slide');
  const rank = HAND_RANK[hand.id];

  useEffect(() => {
    let alive = true;
    const timers: ReturnType<typeof setTimeout>[] = [];
    const t = handTiming(hand);
    const wait = (ms: number) => new Promise<void>((r) => timers.push(setTimeout(r, ms / speed.current)));
    const go = (v: Animated.Value, ms: number, easing = Easing.out(Easing.cubic)) =>
      new Promise<void>((r) => Animated.timing(v, { toValue: 1, duration: ms / speed.current, easing, useNativeDriver: false }).start(() => r()));
    const beat = (v: Animated.Value, ms = 320) => {
      v.setValue(0);
      Animated.timing(v, { toValue: 1, duration: ms / speed.current, easing: Easing.out(Easing.quad), useNativeDriver: false }).start();
    };
    (async () => {
      // 1. dim, and the cards slide in from the right, one after another
      onHaptic('medium');
      Animated.timing(dim, { toValue: 1, duration: 220 / speed.current, useNativeDriver: false }).start();
      for (let k = 0; k < n; k++) {
        if (!alive) return;
        Animated.timing(slide[k], { toValue: 1, duration: t.slide / speed.current, easing: Easing.out(Easing.back(1.3)), useNativeDriver: false }).start();
        if (k < n - 1) await wait(t.stagger);
      }
      await wait(t.slide);
      if (!alive) return;
      // 2. the name
      onHaptic(rank >= 3 ? 'heavy' : 'medium');
      Animated.spring(name, { toValue: 1, friction: 4 + rank * 0.3, tension: 150, useNativeDriver: false }).start();
      await wait(t.name);
      if (!alive) return;
      // 3. the 🧠, card by card
      setStage('points');
      let p = hand.base;
      setPoints(p);
      await wait(t.perChip);
      for (let k = 0; k < n; k++) {
        if (!alive) return;
        p += hand.postPoints[k];
        setPoints(p);
        setAdds({ k, text: `+${hand.postPoints[k]}` });
        beat(hop[k], 300);
        onHaptic('select');
        await wait(t.perChip);
      }
      setAdds(null);
      if (!alive) return;
      // 4. likes: each liked card hops and pops its +1; the multiplier slams
      if (multiplied) {
        setStage('mult');
        await wait(t.perLike * 0.5);
        let m = 1;
        for (let k = 0; k < n; k++) {
          if (!alive) return;
          if (!hand.liked[k] || !hand.likeBonus[k]) continue;
          m += hand.likeBonus[k];
          setMultNow(m);
          setPop({ k, text: `+${hand.likeBonus[k]}` });
          beat(hop[k], 300);
          onHaptic('medium');
          await wait(t.perLike);
        }
        if (!alive) return;
        setPop(null);
        mult.setValue(0);
        onHaptic('heavy');
        await go(mult, t.mult, Easing.out(Easing.back(3)));
        await wait(t.perLike * 0.5);
      }
      if (!alive) return;
      // 5. the total, on the same line, pulsing, held so it can be read
      setStage('total');
      await go(total, t.total, Easing.out(Easing.back(2)));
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

  const { w, h, xs, runOf } = layout(hand, screenW);
  const runs = handRuns(hand);
  // the row a little above the middle; the name above it, the maths under it
  const rowTop = Math.round(screenH * 0.44 - h / 2);
  const nameTop = rowTop - 64;
  const mathTop = rowTop + h + 22;
  const label = `${HAND_NAMES[hand.id].toUpperCase()}!`;
  const nameSize = Math.min(34 + rank * 4, Math.floor((screenW * 0.9) / (label.length * 0.62)));
  const nameColor = rank >= 1 ? HAND_COLOR[hand.id] : '#ffffff';
  const runColor = (r: number) => (runs[r].type === 'any' ? '#b98cff' : suitColor(runs[r].type));
  const out = fly.interpolate({ inputRange: [0, 1], outputRange: [1, 0] });
  // (slams down from a little bigger, growing from its left edge so it never covers the 🧠 before it)
  const multScale = mult.interpolate({ inputRange: [0, 1], outputRange: [1.8, 1] });
  const totalScale = total.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1] });
  const flyFrom: Point = { x: screenW / 2, y: mathTop + 20 };

  return (
    <>
      {/* the post dims behind the cards */}
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.dim, { opacity: Animated.multiply(dim, out) }]} />
      <Pressable onPress={() => (speed.current = 4 * pace)} style={[styles.press, { top: nameTop - 10, height: mathTop + 90 - nameTop }]} testID="hand-score" />
      {/* the name */}
      <Animated.View pointerEvents="none" style={[styles.center, { top: nameTop, opacity: Animated.multiply(name, out), transform: [{ scale: name.interpolate({ inputRange: [0, 1], outputRange: [2.4, 1] }) }, { rotate: '-3deg' }] }]}>
        <OutlinedText style={[styles.name, { fontSize: nameSize, color: nameColor }]} stroke={4} testID={`hand-score-name-${hand.id}`}>
          {label}
        </OutlinedText>
      </Animated.View>
      {/* the cards: in from the right, one after another */}
      <View pointerEvents="none" style={StyleSheet.absoluteFill} testID="hand-score-chips">
        {hand.postIds.map((id, k) => {
          const s = slide[k];
          const x = s.interpolate({ inputRange: [0, 1], outputRange: [screenW + 30 + k * 24, xs[k]] });
          const lift = Animated.add(hop[k].interpolate({ inputRange: [0, 0.35, 1], outputRange: [0, -14, 0] }), fly.interpolate({ inputRange: [0, 1], outputRange: [0, -60] }));
          const tilt = s.interpolate({ inputRange: [0, 1], outputRange: ['14deg', '0deg'] });
          return (
            <Animated.View key={id} style={[styles.card, { left: x, top: rowTop, opacity: out, transform: [{ translateY: lift }, { rotate: tilt }] }]}>
              <Thumb type={hand.types[runOf[k]]} cross={hand.postTypes[k] === 'any'} art={artOf(id)} w={w} />
              <View style={[styles.runLine, { width: w, top: h + 6, backgroundColor: runColor(runOf[k]) }]} />
              {hand.liked[k] && <LikeBadge size={w} />}
              {/* what it adds, over the card */}
              {adds?.k === k && (
                <OutlinedText style={styles.adds} stroke={2.5} wrapStyle={[styles.over, { width: w }]}>
                  {adds.text}
                </OutlinedText>
              )}
              {pop?.k === k && (
                <OutlinedText style={styles.likePop} stroke={2.5} wrapStyle={[styles.over, { width: w }]} testID="hand-score-pop">
                  {pop.text}
                </OutlinedText>
              )}
            </Animated.View>
          );
        })}
      </View>
      {/* the maths, on one line under the row: "82 🧠 ×3 = 246 🧠" */}
      <View pointerEvents="none" style={[styles.center, styles.math, { top: mathTop, opacity: stage === 'fly' ? 0 : 1 }]}>
        {points !== null && (
          <View style={styles.row}>
            <OutlinedText style={styles.num} stroke={3} testID="hand-score-points">{short(points)}</OutlinedText>
            <Brain size={22} />
          </View>
        )}
        {multiplied && multNow > 1 && (stage === 'mult' || stage === 'total') && (
          <Animated.View style={{ transformOrigin: 'left center', transform: [{ scale: multScale }] }}>
            <OutlinedText style={styles.mult} stroke={3} testID="hand-score-mult">{`×${multNow}`}</OutlinedText>
          </Animated.View>
        )}
        {multiplied && stage === 'total' && (
          <Animated.View style={[styles.row, { opacity: total, transform: [{ scale: totalScale }] }]}>
            <OutlinedText style={styles.eq} stroke={3}>=</OutlinedText>
            <OutlinedText style={styles.totalNum} stroke={3} testID="hand-score-total">{short(hand.total)}</OutlinedText>
            <Brain size={24} />
          </Animated.View>
        )}
      </View>
      {/* the total, flying into the dopamine counter */}
      {stage === 'fly' && (
        <Animated.View
          pointerEvents="none"
          style={[
            styles.flyer,
            {
              left: fly.interpolate({ inputRange: [0, 1], outputRange: [flyFrom.x - 50, to.x] }),
              top: fly.interpolate({ inputRange: [0, 1], outputRange: [flyFrom.y, to.y - 12] }),
              transform: [{ scale: fly.interpolate({ inputRange: [0, 1], outputRange: [1.3, 0.6] }) }],
            },
          ]}
          testID="hand-score-flyer"
        >
          <OutlinedText style={styles.num} stroke={3}>{`+${short(hand.extra)}`}</OutlinedText>
          <Brain size={22} />
        </Animated.View>
      )}
    </>
  );
}

/**
 * Plays the queued hands one after another. `to`: the dopamine counter (window coords). onLand(hand): its
 * total reached the counter. (`from`, the tracker's cards, is still passed: the moment now plays mid-screen.)
 */
export function HandScoreLayer({ queue, to, screenW, pace = 1, artOf = () => undefined, onHaptic, onLand, onNext }: { queue: HandScore[]; from?: Point; to: Point; screenW: number; pace?: number; artOf?: ArtOf; onHaptic: (k: HapticKind) => void; onLand: (h: HandScore) => void; onNext: () => void }) {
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
      <HandMoment key={key.current} hand={head} to={to} screenW={screenW} rush={queue.length > 1} pace={pace} artOf={artOf} onHaptic={onHaptic} onLand={() => onLand(head)} onDone={onNext} />
    </View>
  );
}

const styles = StyleSheet.create({
  dim: { backgroundColor: 'rgba(8,6,16,0.55)' },
  press: { position: 'absolute', left: 0, right: 0 },
  center: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  name: { letterSpacing: 0.5 },
  card: { position: 'absolute', top: 0, left: 0 },
  runLine: { position: 'absolute', left: 0, height: 4, borderRadius: 2 },
  over: { position: 'absolute', top: -30, left: 0, alignItems: 'center' },
  adds: { color: '#ffd23f', fontSize: 20 },
  likePop: { color: '#ff8aa0', fontSize: 20 },
  math: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  num: { color: '#ffd23f', fontSize: 28, fontVariant: ['tabular-nums'] },
  mult: { color: '#ff6f8e', fontSize: 28 },
  eq: { color: '#fff', fontSize: 26 },
  totalNum: { color: '#ffd23f', fontSize: 32, fontVariant: ['tabular-nums'] },
  flyer: { position: 'absolute', flexDirection: 'row', alignItems: 'center', gap: 4 },
});
