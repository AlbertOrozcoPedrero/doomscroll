import { useEffect, useState } from 'react';
import { IconText } from './Icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { ActiveCombo } from '../game/types';
import { colors } from '../theme';
import { MatchChip } from './Chips';

const MAX_LAYERS = 3;

function ComboPill({ c }: { c: ActiveCombo }) {
  return (
    <View style={styles.pillInner}>
      <IconText style={styles.text}>🔗</IconText>
      <MatchChip match={c.match} small />
      <IconText style={styles.text}>
        {c.add ? `+${c.add} 🧠` : `×${c.mult}`} · {c.remaining === 1 ? 'next post' : `${c.remaining} posts left`}
      </IconText>
    </View>
  );
}

/**
 * Active combos as a card stack: the newest on top, up to 3 layers visible behind it,
 * and a count badge. Tap to expand into a list; tap again (or swipe on) to collapse.
 */
export function ComboStack({ combos }: { combos: ActiveCombo[] }) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (combos.length === 0) setOpen(false);
  }, [combos.length]);
  if (combos.length === 0) return null;

  const ordered = [...combos].reverse(); // newest first
  const layers = Math.min(MAX_LAYERS, ordered.length) - 1;

  return (
    <View style={styles.wrap}>
      <Pressable onPress={() => setOpen(!open)} hitSlop={6} testID="combo-stack" style={{ paddingRight: layers * 6, paddingBottom: layers * 6 }}>
        {/* layers behind */}
        {Array.from({ length: layers }).map((_, i) => {
          const k = layers - i; // deepest first
          return <View key={k} style={[styles.pill, styles.layer, { top: k * 6, left: k * 6, right: (layers - k) * 6, opacity: 1 - k * 0.25 }]} />;
        })}
        <View style={styles.pill}>
          <ComboPill c={ordered[0]} />
          {ordered.length > 1 && (
            <View style={styles.badge}>
              <Text style={styles.badgeText}>{ordered.length}</Text>
            </View>
          )}
          {ordered.length > 1 && <Text style={styles.caret}>{open ? '▴' : '▾'}</Text>}
        </View>
      </Pressable>

      {open && ordered.length > 1 && (
        <View style={styles.list} testID="combo-list">
          <Text style={styles.listTitle}>Active combos · {ordered.length}</Text>
          {ordered.map((c) => (
            <View key={c.key} style={styles.listRow}>
              <ComboPill c={c} />
            </View>
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignSelf: 'flex-start' },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 26,
    backgroundColor: 'rgba(20,18,32,0.92)',
    borderColor: colors.dopamine,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 7,
  },
  layer: { position: 'absolute', backgroundColor: 'rgba(60,52,30,0.95)', borderColor: 'rgba(255,210,63,0.7)' },
  pillInner: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  text: { color: colors.dopamine, fontSize: 11, fontWeight: '800' },
  badge: { minWidth: 18, height: 18, borderRadius: 9, backgroundColor: colors.dopamine, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
  badgeText: { color: '#1a1a1a', fontWeight: '900', fontSize: 11 },
  caret: { color: colors.dopamine, fontSize: 11, fontWeight: '900' },
  list: {
    position: 'absolute',
    top: 34,
    left: 0,
    minWidth: 250,
    backgroundColor: 'rgba(11,11,18,0.96)',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(255,210,63,0.4)',
    padding: 10,
    gap: 8,
    zIndex: 20,
  },
  listTitle: { color: colors.textDim, fontSize: 11, fontWeight: '800', letterSpacing: 0.5 },
  listRow: { paddingVertical: 2 },
});
