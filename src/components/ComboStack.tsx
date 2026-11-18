import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { ActiveCombo } from '../game/types';
import { colors } from '../theme';
import { ComboText } from './Chips';
import { Icon } from './Icons';

const MAX_LAYERS = 3;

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
 * Active linked effects as a card stack: the newest on top, up to 3 layers behind it,
 * and a count badge. Tap to expand into a (scrollable) list; tap again to collapse.
 * `maxWidth` keeps it clear of the action column on the right.
 */
export function ComboStack({ combos, maxWidth }: { combos: ActiveCombo[]; maxWidth?: number }) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (combos.length === 0) setOpen(false);
  }, [combos.length]);
  if (combos.length === 0) return null;

  const ordered = [...combos].reverse(); // newest first
  const layers = Math.min(MAX_LAYERS, ordered.length) - 1;

  return (
    <View style={[styles.wrap, maxWidth ? { maxWidth } : null]}>
      <Pressable onPress={() => setOpen(!open)} hitSlop={6} testID="combo-stack" style={{ paddingRight: layers * 5, paddingBottom: layers * 5 }}>
        {/* layers behind (same size as the top card, shifted) */}
        {Array.from({ length: layers }).map((_, i) => {
          const k = layers - i; // deepest first
          return <View key={k} style={[styles.card, styles.layer, { top: k * 5, left: k * 5, right: (layers - k) * 5, bottom: (layers - k) * 5, opacity: 1 - k * 0.25 }]} />;
        })}
        <View style={styles.card}>
          <ComboLine c={ordered[0]} />
          {ordered.length > 1 && (
            <View style={styles.badgeCol}>
              <View style={styles.badge}>
                <Text style={styles.badgeText}>{ordered.length}</Text>
              </View>
              <Text style={styles.caret}>{open ? '▴' : '▾'}</Text>
            </View>
          )}
        </View>
      </Pressable>

      {open && ordered.length > 1 && (
        <View style={styles.list} testID="combo-list">
          <Text style={styles.listTitle}>Active linked effects · {ordered.length}</Text>
          <ScrollView style={{ maxHeight: 230 }} contentContainerStyle={{ gap: 8 }} nestedScrollEnabled>
            {ordered.map((c) => (
              <ComboLine key={c.key} c={c} />
            ))}
          </ScrollView>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignSelf: 'flex-start', marginTop: 8 },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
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
