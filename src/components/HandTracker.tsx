/**
 * The chain tracker (Seen hands): a slim strip under the friends / items bar, always there at night.
 * Left: one chip per post of the chain in its suit colour, grouped by run. Right: the hand it is now
 * ("Double") and, quieter, what it could become ("→ Triple · Two Doubles"); nothing while there's no hand.
 * A chip pops in when a post joins; chips that leave without scoring (a run of 1 that broke the chain)
 * fall away. Chips that leave because their hand scored are taken by the scoring moment (HandScoreLayer).
 */
import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';
import { Chain, chainRuns, HAND_NAMES, HAND_RANK, handCould, handNow, RunType } from '../game/hands';
import { HandChip } from './HandChips';

export const CHIP = 20;
export const CHIP_GAP = 2;
export const RUN_GAP = 8;
export const TRACKER_H = 28;

interface Placed {
  id: string;
  type: RunType;
  cross: boolean;
  x: number;
}

/** Where each chip of the chain sits (x from the strip's left) */
export function placeChain(chain: Chain): Placed[] {
  const out: Placed[] = [];
  let x = 0;
  chainRuns(chain).forEach((run, r) => {
    if (r > 0) x += RUN_GAP - CHIP_GAP;
    for (const p of run.posts) {
      out.push({ id: p.id, type: run.type, cross: p.type === 'any', x });
      x += CHIP + CHIP_GAP;
    }
  });
  return out;
}

function LiveChip({ c }: { c: Placed }) {
  const pop = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.spring(pop, { toValue: 1, friction: 4, tension: 160, useNativeDriver: true }).start();
  }, [pop]);
  const scale = pop.interpolate({ inputRange: [0, 1], outputRange: [0.2, 1] });
  return (
    <Animated.View style={[styles.slot, { left: c.x, opacity: pop, transform: [{ scale }] }]} testID={`hand-chip-${c.id}`}>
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
          opacity: t.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }),
          transform: [{ translateY: t.interpolate({ inputRange: [0, 1], outputRange: [0, 16] }) }, { rotate: t.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '25deg'] }) }],
        },
      ]}
      testID="hand-chip-falling"
    >
      <HandChip type={c.type} cross={c.cross} size={CHIP} />
    </Animated.View>
  );
}

export function HandTracker({ chain, scoredIds }: { chain: Chain; /** post ids that left the chain in a scored hand (they don't fall) */ scoredIds: Set<string> }) {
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
  const could = handCould(chain);
  const name = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    if (!now) return;
    name.setValue(0.6);
    Animated.spring(name, { toValue: 1, friction: 4, tension: 180, useNativeDriver: true }).start();
  }, [now, name]);
  return (
    <View style={styles.wrap} pointerEvents="none" testID="hand-tracker">
      <View style={styles.chips}>
        {!placed.length && !falling.length && [0, 1, 2, 3].map((k) => <View key={k} style={[styles.slot, styles.empty, { left: k * (CHIP + CHIP_GAP) }]} />)}
        {placed.map((c) => (
          <LiveChip key={c.id} c={c} />
        ))}
        {falling.map((c) => (
          <FallingChip key={c.key} c={c} onDone={() => setFalling((f) => f.filter((x) => x.key !== c.key))} />
        ))}
      </View>
      {now && (
        <View style={styles.label}>
          <Animated.Text style={[styles.now, { transform: [{ scale: name }] }, HAND_RANK[now] >= 3 && styles.nowBig]} testID="hand-now">
            {HAND_NAMES[now]}
          </Animated.Text>
          {!!could.length && (
            <Text style={styles.could} numberOfLines={1} testID="hand-could">
              → {could.map((h) => HAND_NAMES[h]).join(' · ')}
            </Text>
          )}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { height: TRACKER_H, flexDirection: 'row', alignItems: 'center', marginTop: 4, paddingHorizontal: 4, borderRadius: TRACKER_H / 2, backgroundColor: 'rgba(0,0,0,0.3)' },
  chips: { height: CHIP, width: 6 * (CHIP + CHIP_GAP) + RUN_GAP },
  slot: { position: 'absolute', top: 0 },
  empty: { width: CHIP, height: CHIP, borderRadius: 6, borderWidth: 1, borderStyle: 'dashed', borderColor: 'rgba(255,255,255,0.28)' },
  label: { flex: 1, flexDirection: 'row', alignItems: 'baseline', justifyContent: 'flex-end', gap: 6, paddingRight: 8 },
  now: { color: '#fff', fontWeight: '900', fontSize: 14, letterSpacing: 0.3, textShadowColor: 'rgba(0,0,0,0.5)', textShadowRadius: 3 },
  nowBig: { color: '#ffd23f' },
  could: { color: 'rgba(255,255,255,0.6)', fontWeight: '700', fontSize: 11.5, flexShrink: 1 },
});
