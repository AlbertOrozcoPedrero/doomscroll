import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { runBalance } from '../game/locations';
import { CLOUT_COLOR, ICON_COLOR, IconLabel, IconName, IconText } from '../components/Icons';
import { RichText } from '../components/Chips';
import { FONT, OutlinedText } from '../components/AnimeText';
import { Chibi } from '../components/Character';
import { Backdrop, S, sticker, StickerButton } from '../components/Sticker';
import { Confetti, DropIn, Shaken, Slam, useVerdict } from '../components/Verdict';
import { characterOf } from '../game/characters';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BOSS_MAP } from '../game/bosses';
import { NightResult, SaveData } from '../game/types';
import { colors, fmt } from '../theme';
import { combosOn } from '../game/balance';
import { HAND_NAMES, handRuns, multText } from '../game/hands';
import { HandChips } from '../components/HandChips';

const OVER = ['#5b6475', '#262b3a', '#14121f'] as const;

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
  const v = useVerdict();
  const how = result.reason === 'asleep' ? 'you fell asleep' : result.reason === 'target' ? 'target reached' : 'out of hands';
  const ends = result.endBonus ?? [];
  const endSum = ends.reduce((a, e) => a + e.amount, 0);
  // what hands added on top of their posts' own 🧠
  const handSum = (result.hands ?? []).reduce((a, h) => a + h.extra, 0);

  // Game over: the verdict, who you play as in tears, and the two ways out.
  if (over) {
    return (
      <View style={[styles.root, styles.overWrap, { paddingTop: insets.top + 24, paddingBottom: insets.bottom + 24 }]} testID="game-over">
        <Backdrop colors={OVER} />
        <Shaken v={v} style={styles.overCenter}>
          <Slam v={v}><OutlinedText style={styles.overTitle} stroke={4}>Game over</OutlinedText></Slam>
          <OutlinedText style={styles.overSub} testID="summary-total">{`Night ${result.day} · ${how}`}</OutlinedText>
          <DropIn v={v}><Chibi id={characterOf(save).id} mood="bust" height={280} style={{ marginTop: 28 }} /></DropIn>
        </Shaken>
        <View style={styles.overButtons}>
          <StickerButton label="New run" onPress={onNewRun} testID="new-run" />
          <StickerButton kind="dark" label="Main menu" onPress={onMenu} testID="summary-menu" />
        </View>
      </View>
    );
  }

  return (
    <View style={styles.root}>
    <Backdrop />
    <Shaken v={v} style={{ flex: 1 }}>
    <ScrollView style={{ flex: 1 }} contentContainerStyle={[styles.content, { paddingTop: insets.top + 24, paddingBottom: insets.bottom + 140 }]}>
      {won ? (
        <>
          <DropIn v={v}><Chibi id={characterOf(save).id} mood="jackpot" height={210} style={{ alignSelf: 'center', marginBottom: 8 }} /></DropIn>
          <Slam v={v}><OutlinedText style={styles.title}>{`You beat all ${runBalance(save).run.rounds} bosses!`}</OutlinedText></Slam>
        </>
      ) : (
        <>
          <IconText style={styles.sun}>☀️</IconText>
          <OutlinedText style={styles.title}>Good morning</OutlinedText>
        </>
      )}
      <Text style={styles.subtitle}>
        Night {result.day} · {how}
        {result.boss ? ` · boss: ${BOSS_MAP[result.boss].icon} ${BOSS_MAP[result.boss].name}` : ''}
      </Text>

      <View style={[styles.targetCard, { borderColor: over ? colors.danger : colors.success }]} testID="summary-target">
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

      {/* clout (the shop's money): what tonight paid, Balatro's cash-out */}
      {!over && save.lastPayout && (
        <View style={styles.card} testID="summary-clout">
          <IconText style={styles.cardTitle}>👑 Clout</IconText>
          <Row label={result.boss ? 'Boss night pay' : 'Night pay'} value={`+${save.lastPayout.night}`} color={CLOUT_COLOR} />
          {save.lastPayout.likes > 0 && <Row label={`Hands left (${result.handsLeft ?? 0})`} value={`+${save.lastPayout.likes}`} color={CLOUT_COLOR} />}
          {save.lastPayout.interest > 0 && <Row label="Interest" value={`+${save.lastPayout.interest}`} color={CLOUT_COLOR} />}
          {save.lastPayout.seals > 0 && <Row label="#motivation" value={`+${save.lastPayout.seals}`} color={CLOUT_COLOR} />}
          {!!save.lastPayout.friends && <Row label="Friends" value={`+${save.lastPayout.friends}`} color={CLOUT_COLOR} />}
          <Row label="You have" value={`👑 ${save.clout}`} />
        </View>
      )}

      <View style={styles.card}>
        <Row label="From scrolling & likes" value={fmt(result.earned - endSum - handSum)} />
        {handSum > 0 && <Row label={`Hands (${result.hands!.length})`} value={fmt(handSum)} color={colors.dopamine} />}
        {ends.map((e) => (
          <Row key={e.source} label={`${e.source} (night end)`} value={fmt(e.amount)} color={colors.dopamine} />
        ))}
        <Row icon="eye" label="Posts seen" value={`${result.postsSeen}`} />
        {combosOn(runBalance(save)) && <Row label="⚡ Combos hit" value={`${result.comboHits}`} color={result.comboHits ? colors.dopamine : undefined} />}
        <Row icon="heart" label="Liked" value={`${result.liked}`} />
      </View>

      {/* the hands scored tonight, in order */}
      {!!result.hands?.length && (
        <View style={styles.card} testID="summary-hands">
          <IconText style={styles.cardTitle}>{`Hands tonight · 🧠 ${fmt(handSum)}`}</IconText>
          {result.hands.map((h, i) => (
            <View key={i} style={styles.handRow} testID={`summary-hand-${i}`}>
              <Text style={styles.handName}>{HAND_NAMES[h.id]}</Text>
              <HandChips runs={handRuns(h)} size={14} />
              <IconText style={styles.handMath}>{h.mult !== 1 ? `${h.points} × ${multText(h.mult)} Rush = 🧠 ${h.total}` : `🧠 ${h.total}`}</IconText>
            </View>
          ))}
        </View>
      )}

      {result.bestPost && (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Best hit of the night</Text>
          <Text style={styles.best}>
            {result.bestPost.emoji} “{result.bestPost.caption}”
          </Text>
          <IconText style={[styles.best, { color: colors.dopamine, fontFamily: FONT.black }]}>{fmt(result.bestPost.amount)} 🧠</IconText>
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
          <RichText size={15} color={colors.text} text="Every night you pass pays 👑 clout: spend it on upgrades and packs. Each night’s target gets higher." />
        </View>
      )}

    </ScrollView>
    </Shaken>
    {won && <Confetti />}
      {/* Buttons float in a bar at the bottom, always visible */}
      <View style={[styles.bar, { paddingBottom: insets.bottom + 12 }]}>
        {won ? (
          <StickerButton label="New run" onPress={onNewRun} style={{ flex: 1 }} testID="new-run" />
        ) : (
          <StickerButton label={isFirstNight ? 'Open the shop' : 'Continue'} onPress={onContinue} style={{ flex: 1 }} testID="summary-continue" />
        )}
        <StickerButton kind="dark" label="Main menu" onPress={onMenu} style={{ flex: 1 }} testID="summary-menu" />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  handRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 4 },
  handName: { color: colors.text, fontFamily: FONT.black, fontSize: 14, width: 92 },
  handMath: { color: colors.dopamine, fontFamily: FONT.heavy, fontSize: 13, marginLeft: 'auto' },
  root: { flex: 1, backgroundColor: S.night[2] },
  content: { paddingHorizontal: 20 },
  sun: { fontSize: 64, textAlign: 'center' },
  title: { color: colors.text, fontSize: 32, lineHeight: 42, textAlign: 'center' },
  subtitle: { color: colors.textDim, textAlign: 'center', marginTop: 4, marginBottom: 20 },
  targetCard: { borderWidth: 2, borderRadius: 16, padding: 12, marginBottom: 14, alignItems: 'center' },
  targetText: { color: colors.text, fontFamily: FONT.black, textAlign: 'center' },
  bigCard: { ...sticker, backgroundColor: S.box, borderRadius: 20, padding: 20, alignItems: 'center', marginBottom: 18 },
  bigLabel: { color: colors.textDim, fontFamily: FONT.heavy },
  bigValue: { fontSize: 44, fontFamily: FONT.black, marginTop: 4 },
  card: { ...sticker, backgroundColor: S.box, borderRadius: 18, padding: 16, marginBottom: 18, gap: 8 },
  cardTitle: { color: colors.text, fontFamily: FONT.black, fontSize: 16, marginBottom: 4 },
  row: { flexDirection: 'row', justifyContent: 'space-between' },
  rowLabel: { color: colors.textDim, flexShrink: 1 },
  rowValue: { color: colors.text, fontFamily: FONT.heavy, fontVariant: ['tabular-nums'] },
  best: { color: colors.text, fontSize: 15, lineHeight: 21 },
  bar: { position: 'absolute', left: 0, right: 0, bottom: 0, flexDirection: 'row', gap: 10, paddingHorizontal: 20, paddingTop: 12, backgroundColor: S.night[2] },
  overWrap: { paddingHorizontal: 20 },
  overCenter: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 2 },
  overTitle: { color: '#ff5b6e', fontSize: 52, lineHeight: 66, textAlign: 'center' },
  overSub: { color: '#fff', fontSize: 17, lineHeight: 24, textAlign: 'center' },
  overButtons: { gap: 16 },
});
