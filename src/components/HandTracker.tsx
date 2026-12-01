/**
 * The chain tracker (Seen hands), on the post on screen, left of its big icon (easy to spot), no box:
 *   the hand it is now ("DOUBLE"), the chain's chips on one line in the order they were seen (a small gap
 *   between runs; a small heart on liked ones), and under it what it would pay right now (🧠, × the likes'
 *   multiplier when there are likes). Nothing named while there's no hand yet.
 * A chip pops in when a post joins; chips that leave without scoring (a run of 1 that broke the chain)
 * fall away. Chips that leave because their hand scored are taken by the scoring moment (HandScoreLayer).
 */
import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';
import { Chain, chainRuns, HAND_NAMES, HAND_RANK, handNow, HandScore, RunType } from '../game/hands';
import { HandChip } from './HandChips';
import { Brain, Icon, ICON_COLOR } from './Icons';
import { short } from '../theme';

export const CHIP = 18;
export const CHIP_GAP = 2;
/** between runs */
export const RUN_GAP = 5;

interface Placed {
  id: string;
  type: RunType;
  cross: boolean;
  liked: boolean;
  x: number;
  size: number;
}

/** Where each chip of the chain sits: one line, in the order seen, a small gap between runs; smaller chips if they don't fit */
export function placeChain(chain: Chain, width: number): Placed[] {
  const runs = chainRuns(chain);
  const n = runs.reduce((a, r) => a + r.posts.length, 0);
  const gaps = Math.max(0, n - runs.length) * CHIP_GAP + Math.max(0, runs.length - 1) * RUN_GAP;
  const size = n ? Math.max(11, Math.min(CHIP, Math.floor((width - gaps) / n))) : CHIP;
  const out: Placed[] = [];
  let x = 0;
  runs.forEach((run, r) => {
    if (r > 0) x += RUN_GAP - CHIP_GAP;
    for (const p of run.posts) {
      out.push({ id: p.id, type: run.type, cross: p.type === 'any', liked: !!p.liked, x, size });
      x += size + CHIP_GAP;
    }
  });
  return out;
}

/** A liked post's small heart, on its chip's corner */
export function LikeBadge({ size, gold }: { size: number; gold?: boolean }) {
  const s = Math.max(9, Math.round(size * 0.6));
  return (
    <View style={[styles.heart, { width: s, height: s, top: -s * 0.4, right: -s * 0.4 }]} testID={gold ? undefined : 'hand-like-badge'}>
      <Icon name="heart" size={s} fill={gold ? '#ffd23f' : ICON_COLOR.heart} color="#fff" strokeWidth={2.2} shadow={false} />
    </View>
  );
}

function LiveChip({ c }: { c: Placed }) {
  const pop = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.spring(pop, { toValue: 1, friction: 4, tension: 160, useNativeDriver: true }).start();
  }, [pop]);
  const scale = pop.interpolate({ inputRange: [0, 1], outputRange: [0.2, 1] });
  return (
    <Animated.View style={[styles.slot, { left: c.x, opacity: pop, transform: [{ scale }] }]} testID={`hand-chip-${c.id}`}>
      <HandChip type={c.type} cross={c.cross} size={c.size} />
      {c.liked && <LikeBadge size={c.size} />}
    </Animated.View>
  );
}

function FallingChip({ c, onDone }: { c: Placed; onDone: () => void }) {
  const t = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(t, { toValue: 1, duration: 420, easing: Easing.in(Easing.quad), useNativeDriver: true }).start(onDone);
  }, [t, onDone]);
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.slot,
        {
          left: c.x,
          opacity: t.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }),
          transform: [{ translateY: t.interpolate({ inputRange: [0, 1], outputRange: [0, 22] }) }, { rotate: t.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '25deg'] }) }],
        },
      ]}
      testID="hand-chip-falling"
    >
      <HandChip type={c.type} cross={c.cross} size={c.size} />
      {c.liked && <LikeBadge size={c.size} />}
    </Animated.View>
  );
}

export function HandTracker({
  chain,
  preview,
  scoredIds,
  width,
  chipsRef,
}: {
  chain: Chain;
  /** the waiting hand as it would score now (engine.waitingHand) */
  preview: HandScore | null;
  /** post ids that left the chain in a scored hand (they don't fall) */
  scoredIds: Set<string>;
  width: number;
  /** the chips' box (the scoring moment starts there) */
  chipsRef?: React.RefObject<React.ComponentRef<typeof View> | null>;
}) {
  const inner = width - 10;
  const placed = placeChain(chain, inner);
  const prev = useRef<Placed[]>([]);
  const [falling, setFalling] = useState<(Placed & { key: string })[]>([]);
  const seq = useRef(0);
  useEffect(() => {
    const now = new Set(placed.map((p) => p.id));
    const gone = prev.current.filter((p) => !now.has(p.id) && !scoredIds.has(p.id));
    if (gone.length) setFalling((f) => [...f, ...gone.map((g) => ({ ...g, key: `${g.id}-${++seq.current}` }))]);
    prev.current = placed;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chain]);
  const now = handNow(chain);
  const name = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    if (!now) return;
    name.setValue(0.6);
    Animated.spring(name, { toValue: 1, friction: 4, tension: 180, useNativeDriver: true }).start();
  }, [now, name]);
  return (
    <View style={[styles.wrap, { width }]} pointerEvents="none" testID="hand-tracker">
      <View style={styles.nameBox}>
        {!now && <Text style={styles.placeholder}>HAND</Text>}
        {now && (
          <Animated.Text style={[styles.now, { transform: [{ scale: name }] }, HAND_RANK[now] >= 3 && styles.nowBig]} numberOfLines={1} testID="hand-now">
            {HAND_NAMES[now].toUpperCase()}
          </Animated.Text>
        )}
      </View>
      <View style={{ height: CHIP + 2, width: inner }} ref={chipsRef} collapsable={false}>
        {!placed.length && !falling.length && [0, 1, 2, 3].map((k) => <View key={k} style={[styles.slot, styles.empty, { left: k * (CHIP + CHIP_GAP) }]} />)}
        {placed.map((c) => (
          <LiveChip key={c.id} c={c} />
        ))}
        {falling.map((c) => (
          <FallingChip key={c.key} c={c} onDone={() => setFalling((f) => f.filter((x) => x.key !== c.key))} />
        ))}
      </View>
      {/* what it would pay right now */}
      {/* (it may run a little over the big icon: it is background art) */}
      {preview && <Preview hand={preview} width={inner + 28} />}
    </View>
  );
}

/** What the hand would pay now, on one line: "🧠 18", or "24 × 3 = 🧠 72" (smaller type if it wouldn't fit) */
function Preview({ hand, width }: { hand: HandScore; width: number }) {
  const multiplied = hand.mult > 1;
  const total = short(hand.total);
  const chars = multiplied ? `${hand.points} × ${hand.mult} = ${total}`.length : total.length;
  // (a digit is about 0.62 of the font size wide; the 🧠 about 1.1)
  const size = Math.max(9, Math.min(14, Math.floor(width / (0.62 * chars + 1.3))));
  return (
    <View style={styles.previewRow} testID="hand-preview">
      {multiplied && (
        <>
          <Text style={[styles.points, styles.num, { fontSize: size }]}>{hand.points}</Text>
          <Text style={[styles.times, { fontSize: size - 1 }]}> × </Text>
          <Text style={[styles.mult, styles.num, { fontSize: size }]} testID="hand-preview-mult">
            {hand.mult}
          </Text>
          <Text style={[styles.times, { fontSize: size - 1 }]}> = </Text>
        </>
      )}
      <Brain size={size} />
      <Text style={[styles.total, { fontSize: size + 1 }]} testID="hand-preview-total">
        {total}
      </Text>
    </View>
  );
}

const shadow = { textShadowColor: 'rgba(0,0,0,0.65)', textShadowRadius: 4, textShadowOffset: { width: 0, height: 1 } };
const styles = StyleSheet.create({
  wrap: { alignItems: 'flex-start', paddingLeft: 10, gap: 4 },
  nameBox: { height: 16, justifyContent: 'flex-end', alignSelf: 'stretch' },
  slot: { position: 'absolute', top: 2 },
  heart: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
  empty: { width: CHIP, height: CHIP, borderRadius: 6, borderWidth: 1.5, borderStyle: 'dashed', borderColor: 'rgba(255,255,255,0.45)' },
  // just context: greyish and smaller than the numbers under it
  now: { color: 'rgba(225,225,235,0.72)', fontWeight: '800', fontSize: 11.5, letterSpacing: 0.6, ...shadow },
  nowBig: { color: 'rgba(255,225,140,0.8)' },
  placeholder: { color: 'rgba(255,255,255,0.35)', fontWeight: '900', fontSize: 12, letterSpacing: 1 },
  previewRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'nowrap', marginTop: 2 },
  num: { fontWeight: '900', ...shadow },
  points: { color: '#ffffff' },
  times: { color: 'rgba(255,255,255,0.85)', fontWeight: '900', fontSize: 13, ...shadow },
  mult: { color: '#ff8aa0' },
  total: { color: '#ffd23f', fontWeight: '900', marginLeft: 2, fontVariant: ['tabular-nums'], ...shadow },
});
