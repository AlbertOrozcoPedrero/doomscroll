/**
 * The friends bar on the night screen, under the sleep bar: up to 6 friends in a row, each a round
 * avatar with a white border (like the cards). For now no friends exist (they were cleared for the new
 * ones), so it shows its 6 empty slots: what's there is to judge the size.
 */
import { StyleSheet, View } from 'react-native';

export const MAX_FRIENDS = 6;
/** an avatar's diameter */
export const FRIEND_SIZE = 44;

export function FriendsBar() {
  return (
    <View style={styles.row} pointerEvents="box-none" testID="friends-bar">
      {Array.from({ length: MAX_FRIENDS }, (_, i) => (
        <View key={i} style={styles.slot} testID={`friend-slot-${i}`} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'center', gap: 10, marginTop: 8 },
  slot: { width: FRIEND_SIZE, height: FRIEND_SIZE, borderRadius: FRIEND_SIZE / 2, borderWidth: 2.5, borderColor: 'rgba(255,255,255,0.55)', borderStyle: 'dashed', backgroundColor: 'rgba(14,10,28,0.35)' },
});
