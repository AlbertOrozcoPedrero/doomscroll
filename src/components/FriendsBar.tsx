/**
 * The friends bar on the night screen, under the sleep bar: your friends in a row (bar order = scoring order),
 * each a round avatar with a white border (like the cards), then the empty slots, dashed.
 * Avatars are emoji stand-ins for now (friends.ts `placeholderArt`): each friend gets an anime profile picture later.
 */
import { StyleSheet, Text, View } from 'react-native';
import { BASE } from '../game/balance';
import { FRIEND_MAP, friendHandle } from '../game/friends';

export const MAX_FRIENDS = BASE.friends.slots;
/** an avatar's diameter */
export const FRIEND_SIZE = 44;

export function FriendsBar({ friends = [], slots = MAX_FRIENDS }: { friends?: string[]; slots?: number }) {
  const known = friends.filter((id) => FRIEND_MAP[id]).slice(0, slots);
  return (
    <View style={styles.row} pointerEvents="box-none" testID="friends-bar">
      {known.map((id) => (
        <View key={id} style={[styles.slot, styles.filled]} testID={`friend-${id}`} accessibilityLabel={friendHandle(FRIEND_MAP[id])}>
          <Text style={styles.emoji}>{FRIEND_MAP[id].emoji}</Text>
        </View>
      ))}
      {Array.from({ length: Math.max(0, slots - known.length) }, (_, i) => (
        <View key={`empty-${i}`} style={styles.slot} testID={`friend-slot-${known.length + i}`} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'center', gap: 10, marginTop: 8 },
  slot: { width: FRIEND_SIZE, height: FRIEND_SIZE, borderRadius: FRIEND_SIZE / 2, borderWidth: 2.5, borderColor: 'rgba(255,255,255,0.55)', borderStyle: 'dashed', backgroundColor: 'rgba(14,10,28,0.35)', alignItems: 'center', justifyContent: 'center' },
  filled: { borderStyle: 'solid', borderColor: '#ffffff', backgroundColor: 'rgba(40,28,80,0.9)' },
  emoji: { fontSize: 22 },
});
