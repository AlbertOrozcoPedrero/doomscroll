import { ScrollView, StyleSheet, View } from 'react-native';
import { ActiveCombo } from '../game/types';
import { colors } from '../theme';
import { ComboText } from './Chips';
import { Icon } from './Icons';

/** One active linked effect, worded exactly like in the effects box (window = posts left). */
function ComboLine({ c }: { c: ActiveCombo }) {
  return (
    <View style={styles.line}>
      <View style={styles.icon}>
        <Icon name="link" size={15} />
      </View>
      <View style={{ flex: 1 }}>
        <ComboText combo={{ ...c, window: c.remaining }} size={13} />
      </View>
    </View>
  );
}

/**
 * All active linked effects, newest first, in one card under the effects box.
 * Scrolls if there are many, so it never runs into the channel row below.
 * `maxWidth` keeps it clear of the action column on the right.
 */
export function ComboStack({ combos, maxWidth }: { combos: ActiveCombo[]; maxWidth?: number }) {
  if (combos.length === 0) return null;
  const ordered = [...combos].reverse(); // newest first
  return (
    <View style={[styles.wrap, maxWidth ? { maxWidth } : null]} testID="combo-stack">
      <View style={styles.card}>
        <ScrollView style={{ maxHeight: 240 }} contentContainerStyle={{ gap: 6 }} nestedScrollEnabled showsVerticalScrollIndicator={false}>
          {ordered.map((c) => (
            <ComboLine key={c.key} c={c} />
          ))}
        </ScrollView>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignSelf: 'flex-start', marginTop: 8 },
  card: {
    backgroundColor: 'rgba(14,12,24,0.78)',
    borderColor: 'rgba(255,210,63,0.55)',
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  layer: { position: 'absolute', backgroundColor: 'rgba(40,34,24,0.9)' },
  line: { flexDirection: 'row', alignItems: 'flex-start', gap: 6, flexShrink: 1 },
  icon: { height: 20, justifyContent: 'center' },
  badgeCol: { alignItems: 'center', gap: 1 },
  badge: { minWidth: 20, height: 20, borderRadius: 10, backgroundColor: colors.dopamine, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
  badgeText: { color: '#1a1a1a', fontWeight: '900', fontSize: 11 },
  caret: { color: colors.dopamine, fontSize: 11, fontWeight: '900' },
  list: {
    marginTop: 6,
    backgroundColor: 'rgba(11,11,18,0.94)',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(255,210,63,0.4)',
    padding: 10,
    gap: 8,
  },
  listTitle: { color: colors.textDim, fontSize: 11, fontWeight: '800', letterSpacing: 0.5 },
});
