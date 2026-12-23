/**
 * What's coming: the next posts as small category icons, one under another low on the post, where they come from: the
 * next one on top, each with its rarity's frame and its filter's and hashtag's marks. Playable ads show a gamepad. How many: foreseeCount (balance.start.foresee and the Reveal upgrade).
 */
import { memo } from 'react';
import { StyleSheet, View } from 'react-native';
import { TYPE_MAP } from '../game/content';
import { Post } from '../game/types';
import { isWild } from '../game/deck';
import { Icon, TypeIcon } from './Icons';
import { MiniLayers } from './PostLook';

function Cell({ p, size }: { p: Post; size: number }) {
  const layered = !p.playable && !p.bad;
  // (smaller and up a little when it has marks under it)
  const marked = layered && !!(p.filter || p.seal);
  const inner = size * (marked ? 0.5 : 0.62);
  const r = size * 0.28;
  // (a Black & White post is white, as in your hand)
  const bw = isWild(p.filter);
  return (
    <View style={{ width: size, height: size }} testID="upcoming-cell">
      <View style={[styles.cell, { width: size, height: size, borderRadius: r, backgroundColor: p.playable ? '#3b2a6b' : p.bad ? p.colors[1] : bw ? '#f2f2f2' : TYPE_MAP[p.type].colors[0][1] }, marked && { paddingBottom: 6 }]}>
        {p.playable ? <Icon name="gamepad" size={inner} color="#fff" strokeWidth={2.2} shadow={false} /> : <TypeIcon type={p.type} bad={p.bad} size={inner} strokeWidth={2.2} color={bw ? '#1a1030' : undefined} />}
      </View>
      {layered && <MiniLayers card={p} width={size} height={size} radius={r} mark={13} over={6} />}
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
  // (room for the marks over a cell's bottom edge)
  column: { gap: 8 },
  cell: { alignItems: 'center', justifyContent: 'center' },
});
