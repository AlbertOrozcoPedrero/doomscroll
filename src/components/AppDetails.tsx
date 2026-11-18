import { Pressable, StyleSheet, Text, View } from 'react-native';
import { APP_MAP } from '../game/apps';
import { colors } from '../theme';
import { AppIcon } from './AppsDock';

const RARITY_LABEL = { common: 'Common', uncommon: 'Uncommon', rare: 'Rare' } as const;
const RARITY_COLOR = { common: colors.textDim, uncommon: '#5ec8ff', rare: '#ffcc33' } as const;

export function AppDetails({ id, position, sellValue, onUninstall }: { id: string; position: number; sellValue?: number; onUninstall?: () => void }) {
  const a = APP_MAP[id];
  if (!a) return null;
  return (
    <View style={styles.card} testID="app-details">
      <AppIcon id={id} size={48} showName={false} />
      <View style={{ flex: 1 }}>
        <Text style={styles.title}>
          {a.name} <Text style={[styles.rarity, { color: RARITY_COLOR[a.rarity] }]}>{RARITY_LABEL[a.rarity]}</Text>
        </Text>
        <Text style={styles.desc}>{a.description}</Text>
        <Text style={styles.pos}>Slot {position + 1} · applies {position === 0 ? 'first' : `after slot ${position}`}</Text>
      </View>
      {onUninstall && sellValue !== undefined && (
        <Pressable onPress={onUninstall} style={styles.sell} testID="uninstall-app">
          <Text style={styles.sellText}>Uninstall</Text>
          <Text style={styles.sellValue}>+{sellValue} 🧠</Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.surface, borderRadius: 16, padding: 12 },
  title: { color: colors.text, fontWeight: '900', fontSize: 16 },
  rarity: { fontSize: 12, fontWeight: '800' },
  desc: { color: colors.text, marginTop: 2 },
  pos: { color: colors.textDim, fontSize: 12, marginTop: 2 },
  sell: { backgroundColor: colors.surface2, borderRadius: 12, paddingHorizontal: 10, paddingVertical: 6, alignItems: 'center' },
  sellText: { color: colors.danger, fontWeight: '800', fontSize: 12 },
  sellValue: { color: colors.dopamine, fontWeight: '800', fontSize: 12 },
});
