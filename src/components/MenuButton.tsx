import { Pressable, StyleSheet, Text } from 'react-native';
import { IconText } from './Icons';
import { colors } from '../theme';

/** Small "back to the main menu" pill (the run is kept; Continue from the menu). */
export function MenuButton({ onPress, label = '☰ Menu' }: { onPress: () => void; label?: string }) {
  return (
    <Pressable onPress={onPress} style={styles.btn} hitSlop={8} testID="exit-run" accessibilityLabel="Exit to main menu">
      <IconText style={styles.text}>{label}</IconText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  btn: { backgroundColor: 'rgba(255,255,255,0.1)', borderRadius: 12, paddingHorizontal: 10, paddingVertical: 4, alignSelf: 'flex-start' },
  text: { color: colors.text, fontWeight: '800', fontSize: 12 },
});
