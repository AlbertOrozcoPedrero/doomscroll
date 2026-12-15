/**
 * Seen hands: one small chip per post, in its category's suit colour with its icon, grouped by run
 * (a small gap between runs). Used by the night's chain tracker and the summary's list of hands.
 */
import { StyleSheet, View } from 'react-native';
import { TYPE_MAP } from '../game/content';
import type { TypeId } from '../game/types';
import { TypeIcon } from './Icons';

/** suit colours (Pets orange · Fitness green · Food raspberry · Travel blue) */
export const suitColor = (t: TypeId) => TYPE_MAP[t].colors[0][0];

/** One chip: the suit colour and icon */
export function HandChip({ type, size = 18 }: { type: TypeId; size?: number }) {
  const r = Math.round(size * 0.28);
  return (
    <View style={[styles.chip, styles.center, { width: size, height: size, borderRadius: r, backgroundColor: suitColor(type) }]}>
      <TypeIcon type={type} size={Math.round(size * 0.68)} color="#fff" strokeWidth={2.4} />
    </View>
  );
}

/** A hand's runs as chips (each run a group, a gap between) */
export function HandChips({ runs, size = 16, testID }: { runs: { type: TypeId; posts: { type: TypeId }[] }[]; size?: number; testID?: string }) {
  return (
    <View style={styles.row} testID={testID}>
      {runs.map((run, i) => (
        <View key={i} style={[styles.run, i > 0 && { marginLeft: size * 0.45 }]}>
          {run.posts.map((p, k) => (
            <HandChip key={k} type={p.type} size={size} />
          ))}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  run: { flexDirection: 'row', gap: 2 },
  chip: { borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.85)', shadowColor: '#000', shadowOpacity: 0.35, shadowRadius: 2, shadowOffset: { width: 0, height: 1 } },
  center: { alignItems: 'center', justifyContent: 'center' },
});
