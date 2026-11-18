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
  onPick: (friendId: string) => void;
  onClose: () => void;
}

/** "Share with…": every friend is listed; only the ones of the post's category (not shared with tonight) can be tapped. */
export function ShareSheet({ visible, post, friends, sharedTo, onPick, onClose }: Props) {
  return (
    <BottomSheet visible={visible} onClose={onClose} testID="share-sheet">
      <View style={{ gap: 10 }}>
        <View style={styles.header}>
          <Icon name="share" size={20} color="#fff" shadow={false} />
          <Text style={styles.title}>Share with</Text>
        </View>
        <View style={styles.box}>
          {friends.map((id) => {
            const f = FRIEND_MAP[id];
            const done = sharedTo.includes(id);
            const ok = !!post && f.type === post.type && !done;
            return (
              <Pressable key={id} disabled={!ok} onPress={() => onPick(id)} style={({ pressed }) => [styles.row, !ok && styles.off, pressed && styles.pressed]} testID={`share-to-${id}`}>
                <FriendAvatar id={id} size={36} showName={false} />
                <Text style={styles.name} numberOfLines={1}>
                  {f.title}
                </Text>
                {done ? <Icon name="check" size={18} color={colors.textDim} shadow={false} /> : <TypeChip type={f.type} small center />}
              </Pressable>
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
  pressed: { backgroundColor: 'rgba(255,255,255,0.06)' },
  name: { flex: 1, color: colors.text, fontWeight: '800', fontSize: 15 },
});
