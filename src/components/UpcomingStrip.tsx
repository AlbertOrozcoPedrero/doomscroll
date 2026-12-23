/**
 * What's coming: the next posts as small category icons, one under another low on the post, where they come from: the
 * next one on top. Playable ads show a gamepad. How many: foreseeCount (balance.start.foresee and the Reveal upgrade).
 */
import { memo } from 'react';
import { StyleSheet, View } from 'react-native';
import { TYPE_MAP } from '../game/content';
import { Post } from '../game/types';
import { Icon, TypeIcon } from './Icons';

const RARE: Record<string, string> = { rare: '#ffcc33', viral: '#ff4dd2' };

function Cell({ p, size }: { p: Post; size: number }) {
  const inner = size * 0.62;
  return (
    <View style={{ width: size, height: size }} testID="upcoming-cell">
      <View style={[styles.cell, { width: size, height: size, borderRadius: size * 0.28, backgroundColor: p.playable ? '#3b2a6b' : p.bad ? p.colors[1] : TYPE_MAP[p.type].colors[0][1] }, RARE[p.rarity] && { borderWidth: 2, borderColor: RARE[p.rarity] }]}>
        {p.playable ? <Icon name="gamepad" size={inner} color="#fff" strokeWidth={2.2} shadow={false} /> : <TypeIcon type={p.type} bad={p.bad} size={inner} strokeWidth={2.2} />}
      </View>
    </View>
  );
}

/** how tall a column gets before a second one starts (on its left) */
const PER_COLUMN = 9;

export const UpcomingStrip = memo(function UpcomingStrip({ posts, size = 28 }: { posts: Post[]; size?: number }) {
  const columns = Array.from({ length: Math.ceil(posts.length / PER_COLUMN) }, (_, c) => posts.slice(c * PER_COLUMN, (c + 1) * PER_COLUMN));
  return (
    <View style={styles.columns} testID="upcoming">
      {columns.map((col, c) => (
        <View key={c} style={styles.column}>
          {col.map((p, i) => (
            <Cell key={`${p.id}-${i}`} p={p} size={size} />
          ))}
        </View>
      ))}
    </View>
  );
});

const styles = StyleSheet.create({
  columns: { flexDirection: 'row-reverse', alignItems: 'flex-start', gap: 6, opacity: 0.92 },
  column: { gap: 6 },
  cell: { alignItems: 'center', justifyContent: 'center' },
});
