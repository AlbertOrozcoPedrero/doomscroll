import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useEffect } from 'react';
import { runBalance } from '../game/runBalance';
import { CLOUT_COLOR, ICON_COLOR, IconLabel, IconName, IconText } from '../components/Icons';
import { RichText } from '../components/Chips';
import { keyed } from '../components/keyWords';
import { FONT, OutlinedText } from '../components/AnimeText';
import { Chibi } from '../components/Character';
import { Backdrop, S, sticker, StickerButton } from '../components/Sticker';
import { Confetti, DropIn, Shaken, Slam, useVerdict } from '../components/Verdict';
import { FEED_BOTTOM, FEED_GAP, FEED_LEFT, FeedButton } from '../components/FeedButton';
import { DifficultyRules } from '../components/DifficultyPicker';
import { justOpened } from '../game/difficulty';
import { characterOf } from '../game/characters';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BOSS_MAP } from '../game/bosses';
import { NightResult, SaveData } from '../game/types';
import { likesLeftText } from '../game/engine';
import { colors, fmt, short } from '../theme';
import { HAND_NAMES, handRuns, multText } from '../game/hands';
import { HandChips } from '../components/HandChips';
import { sound } from '../sound';
import { tr } from '../i18n';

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
      {icon ? <IconLabel icon={icon} text={label} size={15} weight="600" color={colors.text} iconColor={ICON_COLOR[icon]} /> : label.includes('[') ? <RichText text={label} size={14} color={colors.textDim} /> : <IconText style={styles.rowLabel}>{label}</IconText>}
      <IconText style={[styles.rowValue, color ? { color } : null]}>{value}</IconText>
    </View>
  );
}

/** after the run's own sound */
const STAR_MS = 3000;

export function SummaryScreen({ result, save, isFirstNight, onContinue, onNewRun, onMenu }: Props) {
  const over = !result.passed;
  const won = save.runWon && result.passed;
  const insets = useSafeAreaInsets();
  const v = useVerdict(over ? 'lost' : won ? 'won' : null);
  // your first run won with who you play as, on this difficulty: a star
  const star = won && !!save.firstWin;
  const opened = won ? justOpened(save) : null;
  useEffect(() => {
    if (!star) return;
    const t = setTimeout(() => sound('star'), STAR_MS);
    return () => clearTimeout(t);
  }, [star]);
  const how = result.reason === 'asleep' ? tr('You fell asleep') : result.reason === 'target' ? tr('Target reached') : tr('Out of Likes');
  const ends = result.endBonus ?? [];
  const endSum = ends.reduce((a, e) => a + e.amount, 0);
  // what hands added on top of their posts' own 🧠
  const handSum = (result.hands ?? []).reduce((a, h) => a + h.extra, 0);

  // Game over: the verdict, who you play as in tears, and the two ways out.
  if (over) {
    return (
      <View style={[styles.root, styles.overWrap, { paddingTop: insets.top + 24, paddingBottom: insets.bottom + FEED_BOTTOM }]} testID="game-over">
        <Backdrop colors={OVER} />
        <Shaken v={v} style={styles.overCenter}>
          <Slam v={v}><OutlinedText style={styles.overTitle} stroke={4}>{tr('Game over')}</OutlinedText></Slam>
          <OutlinedText style={styles.overSub} testID="summary-total">{tr`Target ${result.day} · ${how}`}</OutlinedText>
          <DropIn v={v}><Chibi id={characterOf(save).id} mood="bust" height={280} style={{ marginTop: 28 }} /></DropIn>
        </Shaken>
        <View style={styles.overButtons}>
          <StickerButton label={tr('New run')} onPress={onNewRun} testID="new-run" />
          <View style={styles.foot}>
            <FeedButton save={save} />
            <StickerButton kind="dark" label={tr('Main menu')} onPress={onMenu} style={{ flex: 1 }} testID="summary-menu" />
          </View>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.root}>
    <Backdrop />
    <Shaken v={v} style={{ flex: 1 }}>
    <ScrollView style={{ flex: 1 }} contentContainerStyle={[styles.content, { paddingTop: insets.top + 24, paddingBottom: insets.bottom + 200 }]}>
      {won ? (
        <>
          <DropIn v={v}><Chibi id={characterOf(save).id} mood="jackpot" height={210} style={{ alignSelf: 'center', marginBottom: 8 }} /></DropIn>
          <Slam v={v}><OutlinedText style={styles.title}>{tr`You beat all ${runBalance(save).run.rounds} bosses!`}</OutlinedText></Slam>
        </>
      ) : (
        <>
          <IconText style={styles.sun}>☀️</IconText>
          <OutlinedText style={styles.title}>{tr('Target beaten')}</OutlinedText>
        </>
      )}
      <Text style={styles.subtitle}>
        {tr`Target ${result.day} · ${how}`}
        {result.boss ? tr` · boss: ${BOSS_MAP[result.boss].icon} ${BOSS_MAP[result.boss].name}` : ''}
      </Text>

      {opened && (
        <View style={styles.card} testID="summary-opened">
          <Text style={[styles.cardTitle, { color: S.gold }]}>{tr`Difficulty ${opened} is open for ${characterOf(save).name}`}</Text>
          <DifficultyRules n={opened} size={14} />
        </View>
      )}

      <View style={[styles.targetCard, { borderColor: over ? colors.danger : colors.success }]} testID="summary-target">
        <IconText style={styles.targetText}>
          {over ? tr`Target 🧠 ${short(result.target)} missed: the run is over` : tr`Target 🧠 ${short(result.target)} reached ✓`}
        </IconText>
      </View>

      <View style={styles.bigCard}>
        <IconText style={styles.bigLabel}>{tr('🧠 earned')}</IconText>
        <IconText style={[styles.bigValue, { color: result.total >= 0 ? colors.dopamine : colors.danger }]} testID="summary-total">
          {fmt(result.total)} 🧠
        </IconText>
      </View>

      {/* clout (the shop's money): what tonight paid, Balatro's cash-out */}
      {!over && save.lastPayout && (
        <View style={styles.card} testID="summary-clout">
          <IconText style={styles.cardTitle}>{tr('👑 Clout')}</IconText>
          <Row label={result.boss ? tr('Boss') : tr('Target')} value={`+${save.lastPayout.night}`} color={CLOUT_COLOR} />
          {save.lastPayout.likes > 0 && <Row label={likesLeftText(result, runBalance(save))} value={`+${save.lastPayout.likes}`} color={CLOUT_COLOR} />}
          {save.lastPayout.interest > 0 && <Row label={tr('Interest')} value={`+${save.lastPayout.interest}`} color={CLOUT_COLOR} />}
          {!!save.lastPayout.friends && <Row label={tr('Friends')} value={`+${save.lastPayout.friends}`} color={CLOUT_COLOR} />}
          <Row label={tr('You have')} value={`👑 ${save.clout}`} />
        </View>
      )}

      <View style={styles.card}>
        <Row label={tr('From scrolling & Likes')} value={fmt(result.earned - endSum - handSum)} />
        {handSum > 0 && <Row label={tr`Hits (${result.hands!.length})`} value={fmt(handSum)} color={colors.dopamine} />}
        {ends.map((e) => (
          <Row key={e.source} label={tr`${e.source} (at the end)`} value={fmt(e.amount)} color={colors.dopamine} />
        ))}
        <Row icon="eye" label={tr('Posts seen')} value={`${result.postsSeen}`} />
        <Row icon="heart" label={tr('Liked')} value={`${result.liked}`} />
      </View>

      {/* the hands scored tonight, in order */}
      {!!result.hands?.length && (
        <View style={styles.card} testID="summary-hands">
          <IconText style={styles.cardTitle}>{tr`Hits · 🧠 ${fmt(handSum)}`}</IconText>
          {result.hands.map((h, i) => (
            <View key={i} style={styles.handRow} testID={`summary-hand-${i}`}>
              <Text style={styles.handName}>{keyed(HAND_NAMES[h.id])}</Text>
              <HandChips runs={handRuns(h)} size={14} />
              <IconText style={styles.handMath}>{keyed(h.mult !== 1 ? tr`${short(h.points)} × ${multText(h.mult)} Rush = 🧠 ${short(h.total)}` : `🧠 ${short(h.total)}`)}</IconText>
            </View>
          ))}
        </View>
      )}

      {result.bestPost && (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>{tr('Best post')}</Text>
          <Text style={styles.best}>
            {result.bestPost.emoji} “{result.bestPost.caption}”
          </Text>
          <IconText style={[styles.best, { color: colors.dopamine, fontFamily: FONT.black }]}>{fmt(result.bestPost.amount)} 🧠</IconText>
        </View>
      )}

      {(over || won) && (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>{tr('This run')}</Text>
          <Row label={tr('Targets beaten')} value={`${won ? result.day : result.day - 1}`} />
          <Row label={tr('Best run ever')} value={tr`${save.meta.bestDay} targets`} />
          <Row label={tr('Best score ever')} value={`🧠 ${short(save.meta.bestNight)}`} />
        </View>
      )}

      {isFirstNight && !over && (
        <View style={[styles.card, { borderColor: colors.accent2, borderWidth: 1 }]}>
          <IconText style={styles.cardTitle}>{tr('🛍️ The shop is open')}</IconText>
          <RichText size={15} color={colors.text} text={tr('Every target you beat pays 👑 clout: spend it on upgrades and packs. Each target is higher.')} />
        </View>
      )}

    </ScrollView>
    </Shaken>
    {won && <Confetti />}
      {/* Buttons float in a bar at the bottom, always visible */}
      <View style={[styles.bar, { paddingBottom: insets.bottom + FEED_BOTTOM }]}>
        {won ? (
          <StickerButton label={tr('New run')} onPress={onNewRun} testID="new-run" />
        ) : (
          <StickerButton label={isFirstNight ? tr('Open the shop') : tr('Continue')} onPress={onContinue} testID="summary-continue" />
        )}
        <View style={styles.foot}>
          <FeedButton save={save} />
          <StickerButton kind="dark" label={tr('Main menu')} onPress={onMenu} style={{ flex: 1 }} testID="summary-menu" />
        </View>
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
  bar: { position: 'absolute', left: 0, right: 0, bottom: 0, gap: 16, paddingHorizontal: FEED_LEFT, paddingTop: 12, backgroundColor: S.night[2] },
  foot: { flexDirection: 'row', gap: FEED_GAP },
  overWrap: { paddingHorizontal: FEED_LEFT },
  overCenter: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 2 },
  overTitle: { color: '#ff5b6e', fontSize: 52, lineHeight: 66, textAlign: 'center' },
  overSub: { color: '#fff', fontSize: 17, lineHeight: 24, textAlign: 'center' },
  overButtons: { gap: 16 },
});
