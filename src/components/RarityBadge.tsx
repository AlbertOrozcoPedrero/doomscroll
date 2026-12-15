import { StyleSheet, Text, View } from 'react-native';
import { colors, RARITY, RarityName } from '../theme';

/** Round letter badge for a rarity (C / U / R / L). The norm: top-left corner of anything that has a rarity. */
export function RarityBadge({ rarity, size = 18 }: { rarity: RarityName; size?: number }) {
  const r = RARITY[rarity] ?? RARITY.common;
  return (
    <View style={[styles.badge, { width: size, height: size, borderRadius: size / 2, backgroundColor: r.color }]} accessibilityLabel={r.label} testID={`rarity-${rarity}`}>
      <Text style={[styles.badgeText, { fontSize: size * 0.58 }]}>{r.letter}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: { alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: colors.bg },
  badgeText: { color: '#0b0a12', fontWeight: '900', includeFontPadding: false },
});
