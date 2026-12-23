/**
 * The posts you saved for later, as pictures (in the popover the save button opens when held). Tap one: it goes back into
 * the feed, on screen now, and the post you were looking at comes right after it.
 */
import { Pressable, StyleSheet, View } from 'react-native';
import { Post } from '../game/types';
import { Thumb } from './HandTracker';
import { postArt } from './PostCard';
import { TypeIcon } from './Icons';
import { suitColor } from './HandChips';

const W = 72;

export function SavedPosts({ posts, onPutBack }: { posts: Post[]; onPutBack: (index: number) => void }) {
  return (
    <View style={styles.row} testID="saved-posts">
      {posts.map((p, i) => (
        <Pressable key={p.id} onPress={() => onPutBack(i)} hitSlop={{ top: 6, bottom: 6, left: 3, right: 3 }} accessibilityLabel="Put it back into the feed" testID={`saved-${i}`}>
          <Thumb type={p.type} art={postArt(p)} w={W} />
          <View style={[styles.type, { backgroundColor: suitColor(p.type) }]}>
            <TypeIcon type={p.type} size={17} color="#fff" strokeWidth={2.6} />
          </View>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'flex-end', gap: 16, padding: 6 },
  type: { position: 'absolute', right: -5, bottom: -5, width: 27, height: 27, borderRadius: 9, alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderColor: '#fff' },
});
