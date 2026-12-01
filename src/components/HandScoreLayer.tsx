/**
 * The scoring moment of a Seen hand, one hand at a time (they queue):
 *   1. the hand's chips leave the tracker and lift (liked ones with their heart); its name lands big with a
 *      bounce (bigger and louder for rarer hands)
 *   2. its 🧠 counts up from the hand's fixed 🧠, chip by chip (each chip jiggles as its Seen + Like add;
 *      a light haptic tick)
 *   3. with likes: each liked chip's heart turns gold and pops its bonus into the multiplier (+3 /
 *      +2 / +1, by its place: bigger pops for bigger bonuses, a haptic each), the multiplier slams; = total
 *   4. what the hand adds (its posts already paid their own 🧠) flies into the dopamine counter (it pulses)
 * ~1.3 s for a Double, ~2.4 s for a Poker. Tap it to speed it up. It never blocks scrolling: only its
 * own panel takes a tap, the chain keeps building underneath, and new hands wait their turn.
 */
import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, Text, View } from 'react-native';
import { HAND_NAMES, HAND_RANK, handRuns, HandScore } from '../game/hands';
import type { HapticKind } from '../state/nightStore';
import { colors, short } from '../theme';
import { HandChip } from './HandChips';
import { Brain } from './Icons';
import { CHIP, CHIP_GAP, LikeBadge, RUN_GAP } from './HandTracker';

export const HAND_COLOR: Record<HandScore['id'], string> = { double: '#ffffff', triple: '#7fd3ff', twoDoubles: '#9dff8a', full: '#ffb84d', poker: '#ffd23f' };
const BIG = 1.45;
const PANEL_W = 250;

export interface Point {
  x: number;
  y: number;
}

/** How long each stage takes (ms at speed 1), by rank: rarer hands take longer */
export function handTiming(h: Pick<HandScore, 'id' | 'postIds'>) {
  const r = HAND_RANK[h.id];
  return { lift: 240 + r * 40, perChip: 95 + r * 15, perLike: 260, mult: 170 + r * 40, hold: 190 + r * 70, fly: 320 };
}
export const handDuration = (h: Pick<HandScore, 'id' | 'postIds' | 'liked' | 'likeBonus' | 'mult'>) => {
  const t = handTiming(h);
  const pops = h.liked.filter((l, i) => l && h.likeBonus[i]).length;
  return t.lift + t.perChip * (h.postIds.length + 1) + (h.mult > 1 ? t.perLike * (pops + 1) + t.mult : 0) + 140 + t.hold + t.fly;
};

function HandMoment({ hand, from, to, screenW, rush, onHaptic, onLand, onDone }: { hand: HandScore; from: Point; to: Point; screenW: number; rush: boolean; onHaptic: (k: HapticKind) => void; onLand: () => void; onDone: () => void }) {
  const speed = useRef(rush ? 1.7 : 1);
  const lift = useRef(new Animated.Value(0)).current;
  const name = useRef(new Animated.Value(0)).current;
  const mult = useRef(new Animated.Value(0)).current;
  const total = useRef(new Animated.Value(0)).current;
  const fly = useRef(new Animated.Value(0)).current;
  const jig = useRef(hand.postIds.map(() => new Animated.Value(0))).current;
  const gold = useRef(hand.postIds.map(() => new Animated.Value(0))).current;
  const [points, setPoints] = useState<number | null>(null);
  const [multNow, setMultNow] = useState(1);
  const [pop, setPop] = useState<{ k: number; text: string } | null>(null);
  // only a real multiplier is shown (a like on the 4th post or later adds +0: no ×1, no "84 = 84")
  const multiplied = hand.mult > 1;
  const [stage, setStage] = useState<'lift' | 'points' | 'mult' | 'total' | 'fly'>('lift');
  const runs = handRuns(hand);
  const rank = HAND_RANK[hand.id];

  useEffect(() => {
    let alive = true;
    const timers: ReturnType<typeof setTimeout>[] = [];
    const t = handTiming(hand);
    const wait = (ms: number) => new Promise<void>((r) => timers.push(setTimeout(r, ms / speed.current)));
    const go = (v: Animated.Value, ms: number, easing = Easing.out(Easing.cubic)) =>
      new Promise<void>((r) => Animated.timing(v, { toValue: 1, duration: ms / speed.current, easing, useNativeDriver: false }).start(() => r()));
    const spring = (v: Animated.Value) => Animated.spring(v, { toValue: 1, friction: 4 + rank * 0.3, tension: 170, useNativeDriver: false }).start();
    (async () => {
      // 1. lift + the name lands
      onHaptic(rank >= 3 ? 'heavy' : 'medium');
      spring(name);
      await go(lift, t.lift);
      if (!alive) return;
      // 2. the Points, chip by chip
      setStage('points');
      let p = hand.base;
      setPoints(p);
      await wait(t.perChip);
      for (let k = 0; k < hand.postIds.length; k++) {
        if (!alive) return;
        p += hand.postPoints[k];
        setPoints(p);
        onHaptic('select');
        jig[k].setValue(0);
        Animated.timing(jig[k], { toValue: 1, duration: 220 / speed.current, useNativeDriver: false }).start();
        await wait(t.perChip);
      }
      if (!alive) return;
      // 3. likes: each liked chip's heart turns gold and pops its bonus into the multiplier; the multiplier slams
      if (multiplied) {
        setStage('mult');
        mult.setValue(1);
        await wait(t.perLike);
        let m = 1;
        for (let k = 0; k < hand.postIds.length; k++) {
          if (!alive) return;
          if (!hand.liked[k] || !hand.likeBonus[k]) continue;
          m += hand.likeBonus[k];
          setMultNow(m);
          setPop({ k, text: `+${hand.likeBonus[k]}` });
          onHaptic(hand.likeBonus[k] >= 3 ? 'heavy' : hand.likeBonus[k] > 0 ? 'medium' : 'light');
          Animated.timing(gold[k], { toValue: 1, duration: 200 / speed.current, useNativeDriver: false }).start();
          await wait(t.perLike);
        }
        if (!alive) return;
        setPop(null);
        mult.setValue(0);
        onHaptic('heavy');
        await go(mult, t.mult, Easing.out(Easing.back(3)));
      }
      setStage('total');
      await go(total, 140);
      await wait(t.hold);
      if (!alive) return;
      // 4. the total flies into the dopamine counter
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

  // the chips: from the tracker strip into the panel, pulled together and bigger
  const nChips = hand.postIds.length;
  const rowW = (gap: number) => nChips * CHIP + (nChips - runs.length) * CHIP_GAP + (runs.length - 1) * gap;
  // over the post's big icon, just above where the tracker's chips are
  const panelTop = Math.max(40, from.y - 56);
  const panelLeft = (screenW - PANEL_W) / 2;
  const chipTop = lift.interpolate({ inputRange: [0, 1], outputRange: [from.y, panelTop + 14] });
  const chipLeft = lift.interpolate({ inputRange: [0, 1], outputRange: [from.x, screenW / 2 - rowW(CHIP_GAP) / 2] });
  const chipScale = lift.interpolate({ inputRange: [0, 1], outputRange: [1, BIG] });
  const runGap = lift.interpolate({ inputRange: [0, 1], outputRange: [RUN_GAP, CHIP_GAP] });
  const fade = fly.interpolate({ inputRange: [0, 0.4, 1], outputRange: [1, 0.6, 0] });
  const nameScale = name.interpolate({ inputRange: [0, 1], outputRange: [2.4, 1] });
  const multScale = mult.interpolate({ inputRange: [0, 1], outputRange: [3, 1] });
  const color = HAND_COLOR[hand.id];
  const totalAt: Point = { x: screenW / 2, y: panelTop + 104 };
  let k = -1;

  return (
    <>
      <Animated.View style={[styles.panel, { top: panelTop, left: panelLeft, opacity: Animated.multiply(lift.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, 1, 1] }), fade) }, rank >= 3 && { borderColor: color }]}>
        <Pressable onPress={() => (speed.current = 4)} style={styles.press} testID="hand-score">
          <View style={{ height: CHIP * BIG + 10 }} />
          <Animated.Text style={[styles.name, { color, fontSize: 26 + rank * 4, opacity: name, transform: [{ scale: nameScale }] }]} testID={`hand-score-name-${hand.id}`}>
            {HAND_NAMES[hand.id].toUpperCase()}
          </Animated.Text>
          <View style={styles.math}>
            <View style={styles.pointsRow}>
              <Brain size={18} />
              <Text style={styles.points} testID="hand-score-points">
                {points ?? ''}
              </Text>
            </View>
            {multiplied && multNow > 1 && (stage === 'mult' || stage === 'total' || stage === 'fly') && (
              <Animated.Text style={[styles.mult, { transform: [{ scale: multScale }] }]} testID="hand-score-mult">
                ×{multNow}
              </Animated.Text>
            )}
            {/* (no multiplier: its 🧠 is already the total) */}
            {multiplied && (
            <Animated.View style={[styles.totalRow, { opacity: Animated.multiply(total, fly.interpolate({ inputRange: [0, 0.01, 1], outputRange: [1, 0, 0] })) }]}>
              <Text style={styles.eq}>=</Text>
              <Text style={styles.total} testID="hand-score-total">
                {short(hand.total)}
              </Text>
            </Animated.View>
            )}
          </View>
        </Pressable>
      </Animated.View>
      {/* the chips, lifted out of the tracker */}
      <Animated.View pointerEvents="none" style={[styles.chipRow, { top: chipTop, left: chipLeft, opacity: fade, transform: [{ scale: chipScale }] }]} testID="hand-score-chips">
        {runs.map((run, r) => (
          <Animated.View key={r} style={[styles.run, r > 0 && { marginLeft: runGap }]}>
            {run.posts.map((p) => {
              k++;
              const j = jig[k];
              const s = j.interpolate({ inputRange: [0, 0.3, 1], outputRange: [1, 1.35, 1] });
              const rot = j.interpolate({ inputRange: [0, 0.25, 0.5, 0.75, 1], outputRange: ['0deg', '-12deg', '10deg', '-5deg', '0deg'] });
              const kk = k;
              return (
                <Animated.View key={k} style={{ transform: [{ scale: s }, { rotate: rot }] }}>
                  <HandChip type={run.type} cross={p.type === 'any'} size={CHIP} />
                  {hand.liked[kk] && (
                    <>
                      <LikeBadge size={CHIP} />
                      {/* turns gold as its bonus pops into the multiplier */}
                      <Animated.View style={[styles.goldHeart, { opacity: gold[kk] }]} testID={`hand-score-gold-${kk}`}>
                        <LikeBadge size={CHIP} gold />
                      </Animated.View>
                    </>
                  )}
                  {pop?.k === kk && (
                    <Text style={[styles.pop, { fontSize: 11 + hand.likeBonus[kk] * 3 }]} testID="hand-score-pop">
                      {pop.text}
                    </Text>
                  )}
                </Animated.View>
              );
            })}
          </Animated.View>
        ))}
      </Animated.View>
      {/* the total, flying into the dopamine counter */}
      {stage === 'fly' && (
        <Animated.View
          pointerEvents="none"
          style={[
            styles.flyer,
            {
              left: fly.interpolate({ inputRange: [0, 1], outputRange: [totalAt.x - 40, to.x] }),
              top: fly.interpolate({ inputRange: [0, 1], outputRange: [totalAt.y - 14, to.y - 10] }),
              transform: [{ scale: fly.interpolate({ inputRange: [0, 1], outputRange: [1.2, 0.6] }) }],
            },
          ]}
          testID="hand-score-flyer"
        >
          <Text style={styles.total}>+{short(hand.extra)}</Text>
          <Brain size={18} />
        </Animated.View>
      )}
    </>
  );
}

/**
 * Plays the queued hands one after another. `from`: the tracker's chips (window coords), `to`: the
 * dopamine counter. onLand(hand): its total reached the counter; onIdle: the queue is empty.
 */
export function HandScoreLayer({ queue, from, to, screenW, onHaptic, onLand, onNext }: { queue: HandScore[]; from: Point; to: Point; screenW: number; onHaptic: (k: HapticKind) => void; onLand: (h: HandScore) => void; onNext: () => void }) {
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
      <HandMoment key={key.current} hand={head} from={from} to={to} screenW={screenW} rush={queue.length > 1} onHaptic={onHaptic} onLand={() => onLand(head)} onDone={onNext} />
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { position: 'absolute', width: PANEL_W, borderRadius: 20, backgroundColor: 'rgba(14,12,26,0.9)', borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.22)' },
  press: { alignItems: 'center', paddingVertical: 10, paddingHorizontal: 12 },
  name: { fontWeight: '900', letterSpacing: 1.5, textShadowColor: 'rgba(0,0,0,0.6)', textShadowRadius: 6 },
  math: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 6, height: 30 },
  pointsRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  goldHeart: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  pop: { position: 'absolute', top: -22, alignSelf: 'center', color: '#ffd23f', fontWeight: '900', textShadowColor: 'rgba(0,0,0,0.7)', textShadowRadius: 4 },
  points: { color: colors.dopamine, fontWeight: '900', fontSize: 22, fontVariant: ['tabular-nums'], minWidth: 30, textAlign: 'right' },
  mult: { color: '#ff4f6d', fontWeight: '900', fontSize: 24 },
  totalRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  eq: { color: 'rgba(255,255,255,0.7)', fontWeight: '900', fontSize: 20 },
  total: { color: colors.dopamine, fontWeight: '900', fontSize: 22, fontVariant: ['tabular-nums'] },
  chipRow: { position: 'absolute', flexDirection: 'row', alignItems: 'center' },
  run: { flexDirection: 'row', gap: CHIP_GAP },
  flyer: { position: 'absolute', flexDirection: 'row', alignItems: 'center', gap: 4 },
});
