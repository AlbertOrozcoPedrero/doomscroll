import { Pressable, StyleSheet, Text, View } from 'react-native';
import { BottomSheet } from './BottomSheet';
import { FriendRow } from './Friends';
import { TypeChip } from './Chips';
import { Icon } from './Icons';
import { FRIEND_MAP } from '../game/friends';
import { Post } from '../game/types';
import { colors } from '../theme';
import { tourRef } from '../tour/tour';

interface Props {
  visible: boolean;
  post: Post | null;
  friends: string[];
  sharedTo: string[];
  /** Friends this post can be shared with right now (engine shareTargets) */
  targets: string[];
  onPick: (friendId: string) => void;
  onClose: () => void;
}

/** "Share with…": every friend is listed; only the ones of the post's category (your mum: any post) not shared with tonight can be tapped. */
export function ShareSheet({ visible, post, friends, sharedTo, targets, onPick, onClose }: Props) {
  return (
    <BottomSheet visible={visible} onClose={onClose} testID="share-sheet">
      <View style={{ gap: 10 }}>
        <View style={styles.header}>
          <Icon name="share" size={20} color="#fff" shadow={false} />
          <Text style={styles.title}>Share with</Text>
        </View>
        <View style={{ gap: 8 }}>
          {friends.map((id) => {
            const f = FRIEND_MAP[id];
            const done = sharedTo.includes(id);
            const ok = !!post && targets.includes(id);
            return (
              <FriendRow
                key={id}
                id={id}
                dim={!ok && !done}
                // the friend's category decides who can take this post
                extra={f.anyCategory ? <Text style={styles.any}>Any post</Text> : <TypeChip type={f.type} small />}
                action={
                  done ? (
                    <Icon name="check" size={20} color={colors.textDim} shadow={false} />
                  ) : (
                    <Pressable disabled={!ok} onPress={() => onPick(id)} style={({ pressed }) => [styles.btn, pressed && styles.pressed]} ref={tourRef(`share-to-${id}`)} testID={`share-to-${id}`} hitSlop={6}>
                      <Icon name="share" size={16} color="#fff" shadow={false} />
                      <Text style={styles.btnText}>Share</Text>
                    </Pressable>
                  )
                }
              />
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
  any: { alignSelf: 'flex-start', color: '#fff', fontWeight: '800', fontSize: 11, borderWidth: 1, borderColor: 'rgba(255,255,255,0.6)', borderRadius: 6, paddingHorizontal: 6, paddingVertical: 1, overflow: 'hidden' },
});
