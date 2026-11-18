import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { ICON_COLOR, IconLabel, IconName, IconText } from '../components/Icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CHANNEL_MAP, TYPES } from '../game/content';
import { BOSS_MAP } from '../game/bosses';
import { NightResult, SaveData } from '../game/types';
import { colors, fmt } from '../theme';

interface Props {
  result: NightResult;
  save: SaveData;
  isFirstNight: boolean;
  onContinue: () => void;
  onNewRun: () => void;
  onMenu: () => void;
}

function Row({ label, value, color, icon }: { label: string; value: string; color?: string; icon?: IconName }) {
  return (
    <View style={styles.row}>
      {icon ? <IconLabel icon={icon} text={label} size={15} weight="600" color={colors.text} iconColor={ICON_COLOR[icon]} /> : <IconText style={styles.rowLabel}>{label}</IconText>}
      <IconText style={[styles.rowValue, color ? { color } : null]}>{value}</IconText>
    </View>
  );
}

export function SummaryScreen({ result, save, isFirstNight, onContinue, onNewRun, onMenu }: Props) {
  const over = !result.passed;
  const won = save.runWon && result.passed;
  const insets = useSafeAreaInsets();
  const suppressed = TYPES.filter((t) => t.id !== 'ads' && result.reportWeights[t.id] < 0.95);
  const newFollows = result.followedChannels.slice(-result.followed).filter((id) => CHANNEL_MAP[id]);

  return (
    <ScrollView style={styles.root} contentContainerStyle={[styles.content, { paddingTop: insets.top + 24, paddingBottom: insets.bottom + 24 }]}>
      <IconText style={styles.sun}>{won ? '🏆' : over ? '💀' : '☀️'}</IconText>
      <Text style={styles.title}>{won ? 'You survived 3 weeks!' : over ? 'Game over' : 'Good morning'}</Text>
      <Text style={styles.subtitle}>
        Night {result.day} · {result.reason === 'asleep' ? 'you fell asleep' : 'your phone died'}
        {result.boss ? ` · boss: ${BOSS_MAP[result.boss].icon} ${BOSS_MAP[result.boss].name}` : ''}
      </Text>

      <View style={[styles.targetCard, { borderColor: over ? colors.danger : colors.battery }]} testID="summary-target">
        <IconText style={styles.targetText}>
          {over ? `Target 🧠 ${result.target} missed: the run is over` : `Target 🧠 ${result.target} reached ✓`}
        </IconText>
      </View>

      <View style={styles.bigCard}>
        <IconText style={styles.bigLabel}>🧠 earned tonight</IconText>
        <IconText style={[styles.bigValue, { color: result.total >= 0 ? colors.dopamine : colors.danger }]} testID="summary-total">
          {fmt(result.total)} 🧠
        </IconText>
      </View>

      <View style={styles.card}>
        <Row label="From scrolling & likes" value={fmt(result.earned)} />
        {result.bonus > 0 && <Row label="😴 Sweet dreams bonus" value={fmt(result.bonus)} color={colors.sleep} />}
        {result.reason === 'battery' && <Row label="🪫 Phone died: no sleep bonus" value="0" color={colors.textDim} />}
        <Row icon="eye" label="Posts seen" value={`${result.postsSeen}`} />
        <Row label="⚡ Combos hit" value={`${result.comboHits}`} color={result.comboHits ? colors.dopamine : undefined} />
        <Row icon="heart" label="Liked" value={`${result.liked}`} />
        <Row icon="flag" label="Reported" value={`${result.reported}`} />
        <Row label="➕ Followed" value={`${result.followed}`} />
        <Row icon="bookmark" label="Saved" value={`${result.saved}`} />
        <Row label="🔋 Battery left" value={`${result.batteryLeft}%`} />
      </View>

      {result.bestPost && (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Best hit of the night</Text>
          <Text style={styles.best}>
            {result.bestPost.emoji} “{result.bestPost.caption}”
          </Text>
          <IconText style={[styles.best, { color: colors.dopamine, fontWeight: '800' }]}>{fmt(result.bestPost.amount)} 🧠</IconText>
        </View>
      )}

      {(suppressed.length > 0 || newFollows.length > 0) && (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Your algorithm</Text>
          {newFollows.map((id) => (
            <Row key={id} label={`➕ ${CHANNEL_MAP[id].handle}`} value="more often" color={colors.battery} />
          ))}
          {suppressed.map((t) => (
            <Row key={t.id} icon="flag" label={t.label} value={`${Math.round(result.reportWeights[t.id] * 100)}% → recovering`} />
          ))}
        </View>
      )}

      {(over || won) && (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>This run</Text>
          <Row label="Nights survived" value={`${won ? result.day : result.day - 1}`} />
          <Row label="Best run ever" value={`${save.meta.bestDay} nights`} />
          <Row label="Best night ever" value={`🧠 ${save.meta.bestNight}`} />
        </View>
      )}

      {isFirstNight && !over && (
        <View style={[styles.card, { borderColor: colors.accent2, borderWidth: 1 }]}>
          <IconText style={styles.cardTitle}>🛍️ The shop is open</IconText>
          <IconText style={styles.best}>Spend 🧠 on upgrades, feed tuning and Friend Request packs. Each night’s target gets higher. Apps come from promoted posts in your feed.</IconText>
        </View>
      )}

      {over || won ? (
        <Pressable style={styles.btn} onPress={onNewRun} testID="new-run">
          <IconText style={styles.btnText}>🔁 New run</IconText>
        </Pressable>
      ) : (
        <Pressable style={styles.btn} onPress={onContinue} testID="summary-continue">
          <Text style={styles.btnText}>{isFirstNight ? 'Open the shop' : 'Continue'}</Text>
        </Pressable>
      )}
      <Pressable onPress={onMenu} testID="summary-menu" hitSlop={8}>
        <Text style={{ color: colors.textDim, textAlign: 'center', paddingVertical: 14, textDecorationLine: 'underline' }}>Main menu</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  content: { paddingHorizontal: 20 },
  sun: { fontSize: 64, textAlign: 'center' },
  title: { color: colors.text, fontSize: 32, fontWeight: '900', textAlign: 'center' },
  subtitle: { color: colors.textDim, textAlign: 'center', marginTop: 4, marginBottom: 20 },
  targetCard: { borderWidth: 2, borderRadius: 16, padding: 12, marginBottom: 14, alignItems: 'center' },
  targetText: { color: colors.text, fontWeight: '800', textAlign: 'center' },
  bigCard: { backgroundColor: colors.surface, borderRadius: 20, padding: 20, alignItems: 'center', marginBottom: 14 },
  bigLabel: { color: colors.textDim, fontWeight: '600' },
  bigValue: { fontSize: 44, fontWeight: '900', marginTop: 4 },
  card: { backgroundColor: colors.surface, borderRadius: 16, padding: 16, marginBottom: 14, gap: 8 },
  cardTitle: { color: colors.text, fontWeight: '800', fontSize: 16, marginBottom: 4 },
  row: { flexDirection: 'row', justifyContent: 'space-between' },
  rowLabel: { color: colors.textDim, flexShrink: 1 },
  rowValue: { color: colors.text, fontWeight: '700', fontVariant: ['tabular-nums'] },
  best: { color: colors.text, fontSize: 15, lineHeight: 21 },
  btn: { backgroundColor: colors.accent, borderRadius: 28, paddingVertical: 16, alignItems: 'center', marginTop: 8 },
  btnText: { color: '#fff', fontWeight: '900', fontSize: 18 },
});
