import { Pressable, StyleSheet, Text, View } from 'react-native';
import { BottomSheet } from './BottomSheet';
import { FriendAvatar } from './Friends';
import { TypeChip } from './Chips';
import { Icon } from './Icons';
import { FRIEND_MAP } from '../game/friends';
import { Post } from '../game/types';
import { colors } from '../theme';

interface Props {
  visible: boolean;
  post: Post | null;
  friends: string[];
  sharedTo: string[];
  storyLeft: number;
  onPick: (friendId: string) => void;
  onClose: () => void;
}

/** "Share with…": every friend is listed; only the ones of the post's category (not shared with tonight) can be tapped. */
export function ShareSheet({ visible, post, friends, sharedTo, storyLeft, onPick, onClose }: Props) {
  return (
    <BottomSheet visible={visible} onClose={onClose} testID="share-sheet">
      <View style={{ gap: 10 }}>
        <View style={styles.header}>
          <Icon name="share" size={20} color="#fff" shadow={false} />
          <Text style={styles.title}>Share with</Text>
        </View>
        <View style={styles.box}>
          {/* Your story: works on any post, no friend needed */}
          <View style={[styles.row, storyLeft <= 0 && styles.off]}>
            <View style={styles.storyAvatar}>
              <Icon name="share" size={18} color="#fff" shadow={false} />
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={styles.name}>Your story</Text>
              <Text style={styles.sub}>Any post · {storyLeft} left</Text>
            </View>
            <Pressable disabled={storyLeft <= 0 || !post} onPress={() => onPick('story')} style={({ pressed }) => [styles.btn, pressed && styles.pressed]} testID="share-to-story" hitSlop={6}>
              <Icon name="share" size={16} color="#fff" shadow={false} />
              <Text style={styles.btnText}>Share</Text>
            </Pressable>
          </View>
          {friends.map((id) => {
            const f = FRIEND_MAP[id];
            const done = sharedTo.includes(id);
            const ok = !!post && f.type === post.type && !done;
            return (
              <View key={id} style={[styles.row, !ok && styles.off]}>
                <FriendAvatar id={id} size={36} showName={false} />
                <View style={{ flex: 1, gap: 4 }}>
                  <Text style={styles.name} numberOfLines={1}>
                    {f.title}
                  </Text>
                  <TypeChip type={f.type} small />
                </View>
                {done ? (
                  <Icon name="check" size={20} color={colors.textDim} shadow={false} />
                ) : (
                  <Pressable disabled={!ok} onPress={() => onPick(id)} style={({ pressed }) => [styles.btn, pressed && styles.pressed]} testID={`share-to-${id}`} hitSlop={6}>
                    <Icon name="share" size={16} color="#fff" shadow={false} />
                    <Text style={styles.btnText}>Share</Text>
                  </Pressable>
                )}
              </View>
            );
          })}
        </View>
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 4 },
  title: { color: colors.text, fontWeight: '900', fontSize: 17 },
  box: { backgroundColor: colors.surface, borderRadius: 16, paddingVertical: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 10, paddingVertical: 8 },
  off: { opacity: 0.35 },
  pressed: { opacity: 0.7 },
  name: { color: colors.text, fontWeight: '800', fontSize: 15 },
  sub: { color: colors.textDim, fontSize: 12, fontWeight: '700' },
  storyAvatar: { width: 42, height: 42, marginHorizontal: 5, borderRadius: 21, backgroundColor: '#3b82f6', alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: 'rgba(255,255,255,0.6)' },
  btn: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#3b82f6', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8 },
  btnText: { color: '#fff', fontWeight: '900', fontSize: 14 },
});
