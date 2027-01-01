/**
 * The posts you saved for later, as they look in your feed's grid, in a drawer (the save button held opens it): three to a row,
 * with room for two rows, and it scrolls from there. Tap one: the drawer goes, and it's back in the feed, on screen now, with
 * the post you were looking at right after it.
 */
import { useRef } from 'react';
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Post } from '../game/types';
import { tr } from '../i18n';
import { FONT } from './AnimeText';
import { BottomSheet } from './BottomSheet';
import { GuideSpot } from './GuideSpot';
import { PostFace } from './PostFace';
import { Pressable } from './Pressable';

const COLS = 3;
const ROWS = 2;
const GAP = 12;
const TITLE = 38;
/** the drawer's own: its top bar and its edge, its sides, and the room under what's in it (BottomSheet) */
const TOP = 40;
const SIDES = 32;
const UNDER = 20;
const MAX_W = 150;

export function SavedPosts({ posts, width, onPick }: { posts: Post[]; /** a post's */ width: number; onPick: (id: string) => void }) {
  const size = { width, height: Math.round(width * 1.25) };
  return (
    <View style={styles.grid} testID="saved-posts">
      {posts.map((p, i) => (
        <Pressable key={p.id} onPress={() => onPick(p.id)} accessibilityLabel={tr('Put it back into the feed')} testID={`saved-${i}`}>
          <GuideSpot id={i ? null : 'saved'} style={[styles.post, size]}>
            <PostFace card={p} {...size} radius={12} iconSize={18} testID={`saved-${i}`} />
          </GuideSpot>
        </Pressable>
      ))}
    </View>
  );
}

/** `onPutBack`: once the drawer is gone */
export function SavedSheet({ visible, posts, onClose, onPutBack }: { visible: boolean; posts: Post[]; onClose: () => void; onPutBack: (id: string) => void }) {
  const { width: W } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const picked = useRef<string | null>(null);
  const width = Math.min(MAX_W, Math.floor((W - SIDES - (COLS - 1) * GAP) / COLS));
  const height = TOP + TITLE + ROWS * Math.round(width * 1.25) + (ROWS - 1) * GAP + UNDER + insets.bottom;
  return (
    <BottomSheet
      visible={visible}
      height={height}
      onClose={onClose}
      onClosed={() => {
        const id = picked.current;
        picked.current = null;
        if (id) onPutBack(id);
      }}
      header={<Text style={styles.title}>{tr('Saved posts')}</Text>}
      testID="saved-sheet"
    >
      <SavedPosts
        posts={posts}
        width={width}
        onPick={(id) => {
          picked.current = id;
          onClose();
        }}
      />
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  title: { color: '#fff', fontFamily: FONT.black, fontSize: 20, lineHeight: 26, height: TITLE },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: GAP },
  post: { borderRadius: 12, overflow: 'hidden', backgroundColor: '#222' },
});
