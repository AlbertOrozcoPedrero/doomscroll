/**
 * The posts you saved for later, as they look in your feed's grid (in the popover the save button opens
 * when held). Tap one: it goes back into the feed, on screen now, and the post you were looking at comes right after it.
 */
import { StyleSheet, View } from 'react-native';
import { Pressable } from './Pressable';
import { Post } from '../game/types';
import { GuideSpot } from './GuideSpot';
import { PostFace } from './PostFace';
import { tr } from '../i18n';

const W = 84;
const H = 105;
const GAP = 16;
/** how wide its popover is, with `n` posts (their room, and the box's own edge) */
export const savedWidth = (n: number) => n * W + (n - 1) * GAP + 12 + 32;

export function SavedPosts({ posts, onPutBack }: { posts: Post[]; onPutBack: (index: number) => void }) {
  return (
    <View style={styles.row} testID="saved-posts">
      {posts.map((p, i) => (
        <Pressable key={p.id} onPress={() => onPutBack(i)} hitSlop={{ top: 6, bottom: 6, left: 3, right: 3 }} accessibilityLabel={tr('Put it back into the feed')} testID={`saved-${i}`}>
          <GuideSpot id={i ? null : 'saved'} style={styles.post}>
            <PostFace card={p} width={W} height={H} radius={12} iconSize={16} testID={`saved-${i}`} />
          </GuideSpot>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'flex-end', gap: GAP, padding: 6 },
  post: { width: W, height: H, borderRadius: 12, overflow: 'hidden', backgroundColor: '#222' },
});
