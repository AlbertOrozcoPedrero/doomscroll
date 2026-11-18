import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CATEGORIES } from '../game/content';
import { clockLabel } from '../game/engine';
import { NightResult } from '../game/types';
import { colors, fmt } from '../theme';

interface Props {
  result: NightResult;
  onContinue: () => void;
}

function Row({ label, value, color }: { label: string; value: string; color?: string }) {
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={[styles.rowValue, color ? { color } : null]}>{value}</Text>
    </View>
  );
}

export function SummaryScreen({ result, onContinue }: Props) {
  const insets = useSafeAreaInsets();
  const hours = Math.floor(result.endMinutes / 60);
  const mins = result.endMinutes % 60;
  const suppressed = CATEGORIES.filter((c) => result.weights[c.id] < 0.95);

  return (
    <ScrollView
      style={styles.root}
      contentContainerStyle={[styles.content, { paddingTop: insets.top + 24, paddingBottom: insets.bottom + 24 }]}
    >
      <Text style={styles.sun}>☀️</Text>
      <Text style={styles.title}>Good morning</Text>
      <Text style={styles.subtitle}>
        Night {result.day} · {result.reason === 'asleep' ? 'fell asleep' : 'phone died'} at {clockLabel(result.endMinutes)}
      </Text>

      <View style={styles.bigCard}>
        <Text style={styles.bigLabel}>Dopamine earned</Text>
        <Text style={[styles.bigValue, { color: result.total >= 0 ? colors.dopamine : colors.danger }]} testID="summary-total">
          {fmt(result.total)} 🧠
        </Text>
      </View>

      <View style={styles.card}>
        <Row label="From scrolling & likes" value={fmt(result.earned)} />
        {result.bonus > 0 && <Row label="😴 Sweet dreams bonus (+15%)" value={fmt(result.bonus)} color={colors.sleep} />}
        {result.reason === 'battery' && <Row label="🪫 Phone died: no sleep bonus" value="0" color={colors.textDim} />}
        <Row label="Posts seen" value={`${result.postsSeen}`} />
        <Row label="Liked / reported" value={`${result.liked} / ${result.reported}`} />
        <Row label="Screen time" value={`${hours}h ${mins}m`} />
        <Row label="Battery left" value={`${result.batteryLeft}%`} />
      </View>

      {result.bestPost && (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Best hit of the night</Text>
          <Text style={styles.best}>
            {result.bestPost.emoji} “{result.bestPost.caption}”
          </Text>
          <Text style={[styles.best, { color: colors.dopamine, fontWeight: '800' }]}>{fmt(result.bestPost.amount)} 🧠</Text>
        </View>
      )}

      {suppressed.length > 0 && (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Your algorithm</Text>
          {suppressed.map((c) => (
            <Row key={c.id} label={`🚩 ${c.label}`} value={`${Math.round(result.weights[c.id] * 100)}% → recovering`} />
          ))}
        </View>
      )}

      <Pressable style={styles.btn} onPress={onContinue} testID="summary-continue">
        <Text style={styles.btnText}>Continue</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  content: { paddingHorizontal: 20, alignItems: 'stretch' },
  sun: { fontSize: 64, textAlign: 'center' },
  title: { color: colors.text, fontSize: 32, fontWeight: '900', textAlign: 'center' },
  subtitle: { color: colors.textDim, textAlign: 'center', marginTop: 4, marginBottom: 20 },
  bigCard: { backgroundColor: colors.surface, borderRadius: 20, padding: 20, alignItems: 'center', marginBottom: 14 },
  bigLabel: { color: colors.textDim, fontWeight: '600' },
  bigValue: { fontSize: 44, fontWeight: '900', marginTop: 4 },
  card: { backgroundColor: colors.surface, borderRadius: 16, padding: 16, marginBottom: 14, gap: 8 },
  cardTitle: { color: colors.text, fontWeight: '800', fontSize: 16, marginBottom: 4 },
  row: { flexDirection: 'row', justifyContent: 'space-between' },
  rowLabel: { color: colors.textDim, flexShrink: 1 },
  rowValue: { color: colors.text, fontWeight: '700', fontVariant: ['tabular-nums'] },
  best: { color: colors.text, fontSize: 15 },
  btn: { backgroundColor: colors.accent, borderRadius: 28, paddingVertical: 16, alignItems: 'center', marginTop: 8 },
  btnText: { color: '#fff', fontWeight: '900', fontSize: 18 },
});
