/**
 * What's coming: the next posts as small category icons (3 rows of 6), right under the post's big icon.
 * A post you saved last night wears a bookmark badge; app promos show the app, playable ads a gamepad.
 * Always visible for now (later it'll be something items / friends unlock).
 */
import { memo } from 'react';
import { StyleSheet, View } from 'react-native';
import { TYPE_MAP } from '../game/content';
import { Post } from '../game/types';
import { AppGlyph, Icon, ICON_COLOR, TypeIcon } from './Icons';

const RARE: Record<string, string> = { rare: '#ffcc33', viral: '#ff4dd2' };

function Cell({ p, size }: { p: Post; size: number }) {
  const inner = size * 0.62;
  return (
    <View style={{ width: size, height: size }} testID="upcoming-cell">
      {p.appAd ? (
        <AppGlyph id={p.appAd} size={size} radius={size * 0.28} />
      ) : (
        <View style={[styles.cell, { width: size, height: size, borderRadius: size * 0.28, backgroundColor: p.playable ? '#3b2a6b' : TYPE_MAP[p.type].colors[0][1] }, RARE[p.rarity] && { borderWidth: 2, borderColor: RARE[p.rarity] }]}>
          {p.playable ? <Icon name="gamepad" size={inner} color="#fff" strokeWidth={2.2} shadow={false} /> : <TypeIcon type={p.type} size={inner} strokeWidth={2.2} />}
        </View>
      )}
      {p.comeback && (
        <View style={styles.saved} testID="upcoming-saved">
          <Icon name="bookmark" size={9} color="#1a1300" fill={ICON_COLOR.bookmark} strokeWidth={2.4} shadow={false} />
        </View>
      )}
    </View>
  );
}

export const UpcomingStrip = memo(function UpcomingStrip({ posts, width, perRow = 6 }: { posts: Post[]; width: number; perRow?: number }) {
  const gap = 6;
  const size = Math.min(30, Math.floor((width - gap * (perRow - 1)) / perRow));
  return (
    <View style={[styles.grid, { width: size * perRow + gap * (perRow - 1), gap }]} testID="upcoming">
      {posts.map((p, i) => (
        <Cell key={`${p.id}-${i}`} p={p} size={size} />
      ))}
    </View>
  );
});

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', alignSelf: 'center', opacity: 0.92 },
  cell: { alignItems: 'center', justifyContent: 'center' },
  saved: { position: 'absolute', right: -4, top: -4, width: 15, height: 15, borderRadius: 8, backgroundColor: ICON_COLOR.bookmark, alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderColor: '#fff' },
});
