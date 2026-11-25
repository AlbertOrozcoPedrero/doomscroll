import { UNLIMITED_SLOTS } from '../game/balance';
import { IconText } from './Icons';
import { StyleSheet, Text, View } from 'react-native';
import { FRIEND_MAP, friendText } from '../game/friends';
import { colors } from '../theme';
import { RichText } from './Chips';

import { FriendRow, RemoveFriendButton } from './Friends';

/**
 * Friends as a vertical list: picture on the left, effect on the right, ≡ to drag.
 */


function Header({ title, count, slots }: { title: string; count: number; slots: number }) {
  return (
    <IconText style={styles.title}>
      {title} <Text style={styles.count}>{slots >= UNLIMITED_SLOTS ? count : `${count}/${slots}`}</Text>
    </IconText>
  );
}

function Empty({ slots, text }: { slots: number; text: string }) {
  return (
    <View style={styles.emptyBox}>
      <Text style={styles.emptyText}>{text}</Text>
      {slots < UNLIMITED_SLOTS && <Text style={styles.emptySub}>{slots} free slots</Text>}
    </View>
  );
}

// ---------------- Friends ----------------
interface FriendsProps {
  friends: string[];
  slots: number;
  width?: number;
  unfriendValue?: (id: string) => number;
  onReorder?: (order: string[]) => void;
  /** Omit to hide (e.g. during the night) */
  onUnfriend?: (id: string) => void;
  onDragStateChange?: (dragging: boolean) => void;
  help?: string;
}

export function FriendsSection({ friends, slots, unfriendValue, onReorder, onUnfriend, onDragStateChange, help }: FriendsProps) {
  return (
    <View style={styles.section} testID="friends-section">
      <Header title="🫂 Friends" count={friends.length} slots={slots} />
      <View style={{ marginBottom: 2 }}>
        <RichText size={12} color={colors.textDim} text={help ?? 'Their effects are always on, left to right in the order of your friends bar (drag them there). Remove a friend to get some 👑 clout back.'} />
      </View>
      {friends.length === 0 ? (
        <Empty slots={slots} text="No friends yet" />
      ) : (
        // the order is set in the friends bar at night (left to right)
        <View style={{ gap: 8 }} testID="friends-list">
          {friends.map((id) => (
            <FriendRow
              key={id}
              id={id}
              style={styles.friendRow}
              testID={`friend-row-${id}`}
              action={onUnfriend && unfriendValue && !FRIEND_MAP[id]?.starter ? <RemoveFriendButton value={unfriendValue(id)} onRemove={() => onUnfriend(id)} testID={`unfriend-${id}`} /> : undefined}
            />
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: 8, marginTop: 8 },
  title: { color: colors.text, fontWeight: '900', fontSize: 18 },
  count: { color: colors.textDim, fontWeight: '700', fontSize: 15 },
  help: { color: colors.textDim, fontSize: 12, lineHeight: 17, marginBottom: 2 },
  row: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.surface, borderRadius: 16, paddingLeft: 10, paddingRight: 4 },
  friendRow: { flex: 1, paddingVertical: 8, paddingRight: 4 },
  rowDragging: { backgroundColor: colors.surface2, borderWidth: 1, borderColor: colors.accent2 },
  slot: { color: colors.textDim, fontWeight: '900', width: 12, textAlign: 'center' },
  name: { color: colors.text, fontWeight: '900', fontSize: 15 },
  rarity: { fontSize: 10, fontWeight: '900', letterSpacing: 1 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  level: { flexShrink: 0, color: '#0b0a12', backgroundColor: colors.dopamine, fontWeight: '900', fontSize: 11, paddingHorizontal: 6, paddingVertical: 1, borderRadius: 6, overflow: 'hidden' },
  sub: { color: colors.textDim, fontWeight: '600', fontSize: 12 },
  desc: { color: colors.text, fontSize: 13, marginTop: 1 },
  remove: { color: colors.danger, fontSize: 11, fontWeight: '800', marginTop: 3 },
  emptyBox: { backgroundColor: colors.surface, borderRadius: 16, padding: 16, alignItems: 'center', borderWidth: 1.5, borderStyle: 'dashed', borderColor: colors.border },
  emptyText: { color: colors.text, fontWeight: '700' },
  emptySub: { color: colors.textDim, fontSize: 12, marginTop: 2 },
});
