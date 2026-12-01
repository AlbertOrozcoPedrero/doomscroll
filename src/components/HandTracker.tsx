/**
 * The chain tracker (Seen hands), on the post on screen, left of its big icon (easy to spot):
 *   the hand it is now ("DOUBLE"), the chain's chips (one row per run, in suit colours), and under it
 *   the score it would pay right now (Points × Mult = 🧠). Nothing named while there's no hand yet.
 * A chip pops in when a post joins; chips that leave without scoring (a run of 1 that broke the chain)
 * fall away. Chips that leave because their hand scored are taken by the scoring moment (HandScoreLayer).
 */
import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';
import { Chain, chainRuns, HAND_NAMES, HAND_RANK, handNow, HandScore, RunType } from '../game/hands';
import { HandChip } from './HandChips';
import { Brain } from './Icons';
import { short } from '../theme';

export const CHIP = 18;
export const CHIP_GAP = 2;
/** between runs in the scoring moment's row */
export const RUN_GAP = 8;
const ROW_GAP = 4;

interface Placed {
  id: string;
  type: RunType;
  cross: boolean;
  x: number;
  y: number;
}

/** Where each chip of the chain sits: one row per run */
export function placeChain(chain: Chain): Placed[] {
  const out: Placed[] = [];
  chainRuns(chain).forEach((run, r) =>
    run.posts.forEach((p, k) => out.push({ id: p.id, type: run.type, cross: p.type === 'any', x: k * (CHIP + CHIP_GAP), y: r * (CHIP + ROW_GAP) })),
  );
  return out;
}

function LiveChip({ c }: { c: Placed }) {
  const pop = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.spring(pop, { toValue: 1, friction: 4, tension: 160, useNativeDriver: true }).start();
  }, [pop]);
  const scale = pop.interpolate({ inputRange: [0, 1], outputRange: [0.2, 1] });
  return (
    <Animated.View style={[styles.slot, { left: c.x, top: c.y, opacity: pop, transform: [{ scale }] }]} testID={`hand-chip-${c.id}`}>
      <HandChip type={c.type} cross={c.cross} size={CHIP} />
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
          top: c.y,
          opacity: t.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }),
          transform: [{ translateY: t.interpolate({ inputRange: [0, 1], outputRange: [0, 22] }) }, { rotate: t.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '25deg'] }) }],
        },
      ]}
      testID="hand-chip-falling"
    >
      <HandChip type={c.type} cross={c.cross} size={CHIP} />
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
  const placed = placeChain(chain);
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
  const rows = Math.max(1, chainRuns(chain).length, ...falling.map((f) => f.y / (CHIP + ROW_GAP) + 1));
  return (
    <View style={[styles.wrap, { width: width - 6 }]} pointerEvents="none" testID="hand-tracker">
      <View style={styles.nameBox}>
        {!now && <Text style={styles.placeholder}>HAND</Text>}
        {now && (
          <Animated.Text style={[styles.now, { transform: [{ scale: name }] }, HAND_RANK[now] >= 3 && styles.nowBig]} numberOfLines={1} testID="hand-now">
            {HAND_NAMES[now].toUpperCase()}
          </Animated.Text>
        )}
      </View>
      <View style={{ height: rows * (CHIP + ROW_GAP) - ROW_GAP, width: 4 * (CHIP + CHIP_GAP) }} ref={chipsRef} collapsable={false}>
        {!placed.length && !falling.length && [0, 1, 2, 3].map((k) => <View key={k} style={[styles.slot, styles.empty, { left: k * (CHIP + CHIP_GAP) }]} />)}
        {placed.map((c) => (
          <LiveChip key={c.id} c={c} />
        ))}
        {falling.map((c) => (
          <FallingChip key={c.key} c={c} onDone={() => setFalling((f) => f.filter((x) => x.key !== c.key))} />
        ))}
      </View>
      {/* what it would pay right now */}
      {preview && (
        <View style={styles.score} testID="hand-preview">
          <Text style={styles.math}>
            <Text style={styles.points}>{preview.points}</Text>
            <Text style={styles.times}> × </Text>
            <Text style={styles.mult}>{preview.mult}</Text>
          </Text>
          <View style={styles.totalRow}>
            <Text style={styles.times}>= </Text>
            <Brain size={14} />
            <Text style={styles.total} testID="hand-preview-total">
              {short(preview.total)}
            </Text>
          </View>
        </View>
      )}
    </View>
  );
}

const shadow = { textShadowColor: 'rgba(0,0,0,0.65)', textShadowRadius: 4, textShadowOffset: { width: 0, height: 1 } };
const styles = StyleSheet.create({
  wrap: { alignItems: 'flex-start', marginLeft: 4, padding: 6, gap: 4, borderRadius: 12, backgroundColor: 'rgba(10,8,20,0.55)' },
  nameBox: { height: 20, justifyContent: 'flex-end', alignSelf: 'stretch' },
  slot: { position: 'absolute', top: 0 },
  empty: { width: CHIP, height: CHIP, borderRadius: 6, borderWidth: 1.5, borderStyle: 'dashed', borderColor: 'rgba(255,255,255,0.45)' },
  now: { color: '#fff', fontWeight: '900', fontSize: 15, letterSpacing: 0.5, ...shadow },
  nowBig: { color: '#ffd23f' },
  placeholder: { color: 'rgba(255,255,255,0.35)', fontWeight: '900', fontSize: 12, letterSpacing: 1 },
  score: { marginTop: 2 },
  math: { fontWeight: '900', fontSize: 14, ...shadow },
  points: { color: '#9ccbff' },
  times: { color: 'rgba(255,255,255,0.85)', fontWeight: '900', fontSize: 13, ...shadow },
  mult: { color: '#ff8aa0' },
  totalRow: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  total: { color: '#ffd23f', fontWeight: '900', fontSize: 15, fontVariant: ['tabular-nums'], ...shadow },
});
