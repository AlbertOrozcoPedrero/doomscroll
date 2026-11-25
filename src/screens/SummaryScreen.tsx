import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { runBalance } from '../game/locations';
import { CLOUT_COLOR, ICON_COLOR, IconLabel, IconName, IconText } from '../components/Icons';
import { RichText } from '../components/Chips';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CHANNEL_MAP, TYPES } from '../game/content';
import { BOSS_MAP } from '../game/bosses';
import { getBalance } from '../game/balance';
import { NightResult, SaveData } from '../game/types';
import { FRIEND_MAP } from '../game/friends';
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
  const features = getBalance().features;
  const over = !result.passed;
  const won = save.runWon && result.passed;
  const insets = useSafeAreaInsets();
  const suppressed = TYPES.filter((t) => t.id !== 'ads' && result.reportWeights[t.id] < 0.95);
  const newFollows = result.followedChannels.slice(-result.followed);
  const how = result.reason === 'asleep' ? 'you fell asleep' : 'your phone died';
  const ends = result.endBonus ?? [];
  const endSum = ends.reduce((a, e) => a + e.amount, 0);
  const who = (id: string) => (FRIEND_MAP[id] ? `${FRIEND_MAP[id].avatar} ${FRIEND_MAP[id].title}` : id);

  // Game over: just the verdict and the two ways out, centred on one screen.
  if (over) {
    return (
      <View style={[styles.root, styles.overWrap, { paddingTop: insets.top + 24, paddingBottom: insets.bottom + 24 }]} testID="game-over">
        <View style={styles.overCenter}>
          <IconText style={styles.overIcon}>💀</IconText>
          <Text style={styles.overTitle}>Game over</Text>
          <Text style={styles.overSub} testID="summary-total">
            Night {result.day} · {how}
          </Text>
        </View>
        <View style={styles.overButtons}>
          <Pressable style={styles.btn} onPress={onNewRun} testID="new-run">
            <Text style={styles.btnText}>New run</Text>
          </Pressable>
          <Pressable style={[styles.btn, styles.btnGhost]} onPress={onMenu} testID="summary-menu">
            <Text style={[styles.btnText, { color: colors.text }]}>Main menu</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.root}>
    <ScrollView style={styles.root} contentContainerStyle={[styles.content, { paddingTop: insets.top + 24, paddingBottom: insets.bottom + 140 }]}>
      <IconText style={styles.sun}>{won ? '🏆' : over ? '💀' : '☀️'}</IconText>
      <Text style={styles.title}>{won ? `You survived ${runBalance(save).run.weeks} weeks!` : over ? 'Game over' : 'Good morning'}</Text>
      <Text style={styles.subtitle}>
        Night {result.day} · {result.reason === 'asleep' ? 'you fell asleep' : 'your phone died'}
        {result.boss ? ` · boss: ${BOSS_MAP[result.boss].icon} ${BOSS_MAP[result.boss].name}` : ''}
      </Text>

      <View style={[styles.targetCard, { borderColor: over ? colors.danger : colors.battery }]} testID="summary-target">
        <IconText style={styles.targetText}>
          {over ? `Target 🧠 ${result.target} missed: the run is over` : result.survivedBy ? `Target 🧠 ${result.target} missed, but ${who(result.survivedBy)} covered for you` : `Target 🧠 ${result.target} reached ✓`}
        </IconText>
      </View>

      <View style={styles.bigCard}>
        <IconText style={styles.bigLabel}>🧠 earned tonight</IconText>
        <IconText style={[styles.bigValue, { color: result.total >= 0 ? colors.dopamine : colors.danger }]} testID="summary-total">
          {fmt(result.total)} 🧠
        </IconText>
      </View>

      {/* clout (the shop's money): what tonight paid, Balatro's cash-out */}
      {!over && save.lastPayout && (
        <View style={styles.card} testID="summary-clout">
          <IconText style={styles.cardTitle}>👑 Clout</IconText>
          <Row label={result.boss ? 'Boss night pay' : 'Night pay'} value={`+${save.lastPayout.night}`} color={CLOUT_COLOR} />
          {save.lastPayout.likes > 0 && <Row label={`Likes left (${result.likesLeft ?? 0})`} value={`+${save.lastPayout.likes}`} color={CLOUT_COLOR} />}
          {save.lastPayout.interest > 0 && <Row label="Interest" value={`+${save.lastPayout.interest}`} color={CLOUT_COLOR} />}
          {save.lastPayout.seals > 0 && <Row label="#motivation likes" value={`+${save.lastPayout.seals}`} color={CLOUT_COLOR} />}
          <Row label="You have" value={`👑 ${save.clout}`} />
        </View>
      )}

      <View style={styles.card}>
        <Row label="From scrolling & likes" value={fmt(result.earned - endSum)} />
        {ends.map((e) => (
          <Row key={e.source} label={`${e.source} (night end)`} value={fmt(e.amount)} color={colors.dopamine} />
        ))}
        {(result.left ?? []).map((id) => (
          <Row key={`left-${id}`} label={`${who(id)} left you`} value="gone" color={colors.textDim} />
        ))}
        {result.survivedBy && <Row label={`${who(result.survivedBy)} left you`} value="gone" color={colors.textDim} />}
        {result.bonus > 0 && <Row label="😴 Sweet dreams bonus" value={fmt(result.bonus)} color={colors.sleep} />}
        {result.reason === 'battery' && <Row label="🪫 Phone died: no sleep bonus" value="0" color={colors.textDim} />}
        <Row icon="eye" label="Posts seen" value={`${result.postsSeen}`} />
        <Row label="⚡ Combos hit" value={`${result.comboHits}`} color={result.comboHits ? colors.dopamine : undefined} />
        <Row icon="heart" label="Liked" value={`${result.liked}`} />
        {/* only the features that are on (balance → features) */}
        {features.report && <Row icon="flag" label="Reported" value={`${result.reported}`} />}
        {features.follow && <Row label="➕ Followed" value={`${result.followed}`} />}
        {features.save && <Row icon="bookmark" label="Saved" value={`${result.saved}`} />}
        {features.battery && <Row label="🔋 Battery left" value={`${result.batteryLeft}%`} />}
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
          {newFollows.map((a) => (
            <Row key={a.id} label={`➕ ${a.user}`} value="following" color={colors.battery} />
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
          <RichText size={15} color={colors.text} text="Every night you pass pays 👑 clout: spend it on friends, items and packs. Each night’s target gets higher." />
        </View>
      )}

    </ScrollView>
      {/* Buttons float in a bar at the bottom, always visible */}
      <View style={[styles.bar, { paddingBottom: insets.bottom + 12 }]}>
        {won ? (
          <Pressable style={[styles.btn, { flex: 1 }]} onPress={onNewRun} testID="new-run">
            <Text style={styles.btnText}>New run</Text>
          </Pressable>
        ) : (
          <Pressable style={[styles.btn, { flex: 1 }]} onPress={onContinue} testID="summary-continue">
            <Text style={styles.btnText}>{isFirstNight ? 'Open the shop' : 'Continue'}</Text>
          </Pressable>
        )}
        <Pressable style={[styles.btn, styles.btnGhost, { flex: 1 }]} onPress={onMenu} testID="summary-menu">
          <Text style={[styles.btnText, { color: colors.text }]}>Main menu</Text>
        </Pressable>
      </View>
    </View>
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
  btn: { backgroundColor: colors.accent, borderRadius: 28, paddingVertical: 16, alignItems: 'center' },
  btnGhost: { backgroundColor: colors.surface2, borderWidth: 1, borderColor: colors.border },
  bar: { position: 'absolute', left: 0, right: 0, bottom: 0, flexDirection: 'row', gap: 10, paddingHorizontal: 20, paddingTop: 12, backgroundColor: 'rgba(11,10,18,0.94)', borderTopWidth: 1, borderTopColor: colors.border },
  overWrap: { paddingHorizontal: 28, justifyContent: 'center' },
  overCenter: { alignItems: 'center', gap: 6 },
  overIcon: { fontSize: 88, textAlign: 'center' },
  overTitle: { color: colors.text, fontSize: 40, fontWeight: '900', textAlign: 'center', marginTop: 8 },
  overSub: { color: colors.textDim, fontSize: 16, textAlign: 'center' },
  overButtons: { gap: 12, marginTop: 48 },
  btnText: { color: '#fff', fontWeight: '900', fontSize: 18 },
});
