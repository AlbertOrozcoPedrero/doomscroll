import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { IconText } from './Icons';
import { FRIEND_MAP, friendText } from '../game/friends';
import { colors } from '../theme';
import { RichText } from './Chips';

const RARITY_RING = { common: 'rgba(255,255,255,0.35)', uncommon: '#5ec8ff', rare: '#ffcc33' } as const;

export function FriendAvatar({ id, size, showName = true }: { id: string; size: number; showName?: boolean }) {
  const f = FRIEND_MAP[id];
  if (!f) return null;
  return (
    <View style={{ alignItems: 'center', width: size + 16 }}>
      {/* Instagram-style story ring */}
      <View style={[styles.ring, { width: size + 6, height: size + 6, borderRadius: (size + 6) / 2, borderColor: RARITY_RING[f.rarity] }]}>
        <View style={[styles.avatar, { width: size, height: size, borderRadius: size / 2, backgroundColor: f.color }]}>
          <Text style={{ fontSize: size * 0.55 }}>{f.avatar}</Text>
        </View>
      </View>
      {showName && (
        <Text style={styles.name} numberOfLines={1}>
          {f.title.replace(/^The /, '')}
        </Text>
      )}
    </View>
  );
}

/** Five circles: your friends plus empty slots. */
export function FriendsRow({ friends, slots, width, selected, onPress }: { friends: string[]; slots: number; width: number; selected?: string | null; onPress?: (id: string) => void }) {
  const cell = width / slots;
  const size = Math.min(54, cell - 20);
  return (
    <View style={[styles.row, { width }]} testID="friends-row">
      {Array.from({ length: slots }).map((_, i) => {
        const id = friends[i];
        return (
          <View key={i} style={{ width: cell, alignItems: 'center' }}>
            {id ? (
              <Pressable onPress={() => onPress?.(id)} style={selected === id && { transform: [{ scale: 1.08 }] }} testID={`friend-${id}`}>
                <FriendAvatar id={id} size={size} />
              </Pressable>
            ) : (
              <View style={[styles.empty, { width: size + 6, height: size + 6, borderRadius: (size + 6) / 2 }]} />
            )}
          </View>
        );
      })}
    </View>
  );
}

export function FriendDetails({ id, unfriendValue, onUnfriend }: { id: string; unfriendValue?: number; onUnfriend?: () => void }) {
  const f = FRIEND_MAP[id];
  if (!f) return null;
  return (
    <View style={styles.card} testID="friend-details">
      <FriendAvatar id={id} size={44} showName={false} />
      <View style={{ flex: 1 }}>
        <Text style={styles.title}>
          {f.title}
        </Text>
        <RichText text={friendText(f)} />
      </View>
      {onUnfriend && unfriendValue !== undefined && (
        <Pressable onPress={onUnfriend} style={styles.btn} testID="unfriend">
          <Text style={styles.btnText}>Unfriend</Text>
          <IconText style={styles.btnValue}>+{unfriendValue} 🧠</IconText>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  ring: { borderWidth: 2.5, alignItems: 'center', justifyContent: 'center' },
  avatar: { alignItems: 'center', justifyContent: 'center' },
  name: { color: '#fff', fontSize: 11, fontWeight: '700', marginTop: 4 },
  row: { flexDirection: 'row', backgroundColor: 'rgba(255,255,255,0.06)', borderRadius: 22, paddingVertical: 10 },
  empty: { borderWidth: 1.5, borderStyle: 'dashed', borderColor: 'rgba(255,255,255,0.18)' },
  card: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.surface, borderRadius: 16, padding: 12 },
  title: { color: colors.text, fontWeight: '900', fontSize: 16 },
  sub: { color: colors.textDim, fontWeight: '600', fontSize: 13 },
  desc: { color: colors.text, marginTop: 2 },
  btn: { backgroundColor: colors.surface2, borderRadius: 12, paddingHorizontal: 10, paddingVertical: 6, alignItems: 'center' },
  btnText: { color: colors.danger, fontWeight: '800', fontSize: 12 },
  btnValue: { color: colors.dopamine, fontWeight: '800', fontSize: 12 },
  panel: { backgroundColor: 'rgba(11,11,18,0.98)' },
  panelCount: { color: colors.textDim, textAlign: 'center', marginTop: 10 },
  emptyText: { color: colors.textDim, textAlign: 'center', marginTop: 40, lineHeight: 22 },
});
