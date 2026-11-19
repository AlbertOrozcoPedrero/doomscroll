import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Brain, IconText } from '../components/Icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { RichText } from '../components/Chips';
import { getBalance } from '../game/balance';
import { describeBuff } from '../game/items';
import { targetFor } from '../game/engine';
import { BOSS_MAP, bossFor, describeSkipReward, isBossNight, NIGHTS_PER_WEEK, skipRewardFor, WEEKDAYS, weekOf, weekStartDay } from '../game/run';
import { SaveData } from '../game/types';
import { colors } from '../theme';

interface Props {
  save: SaveData;
  onPlay: () => void;
  onSkip: () => void;
  onExit: () => void;
}

/** Your most-seen / most-liked categories this week (what the memory bosses will punish). */
function WeekMemory({ save, liked }: { save: SaveData; liked: boolean }) {
  const counts = (liked ? save.weekLiked : save.weekSeen) ?? {};
  const top = (Object.entries(counts) as [string, number][]).sort((a, z) => z[1] - a[1]).slice(0, 3);
  if (!top.length) return <Text style={styles.help}>Nothing {liked ? 'liked' : 'seen'} this week yet.</Text>;
  return (
    <View style={{ gap: 4, marginTop: 4 }} testID="week-memory">
      <Text style={styles.help}>Your week so far ({liked ? 'liked' : 'seen'}):</Text>
      {top.map(([type, n]) => (
        <RichText key={type} text={`[type:${type}] ×${n}`} size={13} />
      ))}
    </View>
  );
}

/** Before each night: where you are in the run, tonight's target, Sunday's boss, Play or Skip. */
export function WeekScreen({ save, onPlay, onSkip, onExit }: Props) {
  const insets = useSafeAreaInsets();
  const b = getBalance(save.difficulty);
  const day = save.day;
  const week = weekOf(day);
  const weekStart = weekStartDay(week);
  const sundayBoss = bossFor(save, weekStart + NIGHTS_PER_WEEK - 1)!;
  const boss = BOSS_MAP[sundayBoss];
  const tonightIsBoss = isBossNight(day);
  const reward = describeSkipReward(skipRewardFor(save));

  return (
    // Fits one screen when it can (the Tonight card stretches); scrolls when there's more (buffs, long boss text)
    <ScrollView style={styles.root} contentContainerStyle={[styles.content, { flexGrow: 1, paddingTop: insets.top + 12, paddingBottom: insets.bottom + 12 }]}>

      <Text style={styles.weekLabel}>Week {week}</Text>
      {/* The week at a glance */}
      <View style={styles.days} testID="week-days">
        {WEEKDAYS.map((label, i) => {
          const d = weekStart + i;
          const rec = save.history[d - 1];
          const isToday = d === day;
          const isSun = isBossNight(d);
          return (
            <View key={label} style={[styles.day, isToday && styles.dayToday, isSun && styles.daySun]}>
              <Text style={[styles.dayLabel, isToday && { color: '#fff' }]}>{label}</Text>
              <IconText style={styles.dayIcon}>{rec === 'played' ? '✓' : rec === 'skipped' ? '⏭' : isSun ? boss.icon : isToday ? '●' : '·'}</IconText>
              <View style={styles.dayTargetRow}>
                <Brain size={11} />
                <Text style={styles.dayTarget}>{targetFor(b, d)}</Text>
              </View>
            </View>
          );
        })}
      </View>

      {/* Tonight */}
      <View style={[styles.card, styles.tonight, tonightIsBoss && styles.bossCard]} testID="tonight-card">
        <IconText style={styles.cardKicker}>{tonightIsBoss ? '⚠️ BOSS NIGHT' : 'DoomScroll Tonight'}</IconText>
        <IconText style={styles.target}>🧠 {targetFor(b, day)}</IconText>
        <Text style={styles.cardText}>Reach this before you fall asleep or your phone dies.</Text>
        {tonightIsBoss && (
          <View style={{ gap: 4 }}>
            <IconText style={styles.bossLine}>
              {boss.icon} {boss.name}
            </IconText>
            <RichText text={boss.description} size={13} />
          </View>
        )}
        {tonightIsBoss && (sundayBoss === 'fatigue' || sundayBoss === 'overexposed') && <WeekMemory save={save} liked={sundayBoss === 'overexposed'} />}
        {save.nextNightBuffs.length > 0 && (
          <View style={{ marginTop: 6, gap: 4 }}>
            {save.nextNightBuffs.map((bf, i) => (
              <View key={i} style={styles.buffRow}>
                <IconText style={styles.cardText}>✨</IconText>
                <RichText text={describeBuff(bf)} size={13} />
              </View>
            ))}
          </View>
        )}
        {/* fills the free space so the screen is used top to bottom */}
        <View style={{ flex: 1 }} />
        <Pressable style={styles.play} onPress={onPlay} testID="play-night">
          <IconText style={styles.playText}>🛏️ Go to bed</IconText>
        </Pressable>
      </View>

      {/* Skip */}
      {!tonightIsBoss && (
        <View style={styles.card} testID="skip-card">
          <Text style={styles.cardKicker}>Or skip tonight</Text>
          <View style={styles.rewardRow}>
            <IconText style={styles.rewardIcon}>{reward.icon}</IconText>
            <RichText text={reward.text} size={14} />
          </View>
          <Pressable style={styles.skip} onPress={onSkip} testID="skip-night">
            <IconText style={styles.skipText}>⏭ Skip</IconText>
          </Pressable>
        </View>
      )}

      {/* This week's boss */}
      {!tonightIsBoss && (
        <View style={[styles.card, styles.bossPreview]} testID="boss-card">
          <Text style={styles.cardKicker}>Sunday boss</Text>
          <IconText style={styles.bossName}>
            {boss.icon} {boss.name}
          </IconText>
          <RichText text={boss.description} size={13} />
          <Text style={styles.cardText}>Boss nights can’t be skipped.</Text>
          {(sundayBoss === 'fatigue' || sundayBoss === 'overexposed') && <WeekMemory save={save} liked={sundayBoss === 'overexposed'} />}
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  content: { paddingHorizontal: 18, gap: 10 },
  kicker: { color: colors.textDim, fontWeight: '800' },
  title: { color: colors.text, fontSize: 30, fontWeight: '900' },
  days: { flexDirection: 'row', gap: 5, marginTop: 6 },
  day: { flex: 1, alignItems: 'center', backgroundColor: colors.surface, borderRadius: 12, paddingVertical: 8, gap: 2 },
  dayToday: { backgroundColor: colors.accent2 },
  daySun: { borderWidth: 1.5, borderColor: '#e53935' },
  dayLabel: { color: colors.textDim, fontWeight: '800', fontSize: 11 },
  dayIcon: { color: colors.text, fontSize: 16, fontWeight: '900' },
  weekLabel: { color: colors.textDim, fontWeight: '800', fontSize: 13, letterSpacing: 0.5, marginBottom: -4 },
  dayTargetRow: { flexDirection: 'row', alignItems: 'center', gap: 1 },
  dayTarget: { color: colors.textDim, fontSize: 10, fontVariant: ['tabular-nums'] },
  help: { color: colors.textDim, fontSize: 11 },
  card: { backgroundColor: colors.surface, borderRadius: 18, padding: 14, gap: 5 },
  tonight: { flexGrow: 1 },
  bossCard: { borderWidth: 2, borderColor: '#e53935' },
  bossPreview: { borderWidth: 1, borderColor: 'rgba(229,57,53,0.5)' },
  cardKicker: { color: colors.textDim, fontWeight: '900', fontSize: 12, letterSpacing: 1, textTransform: 'uppercase' },
  target: { color: colors.dopamine, fontSize: 34, fontWeight: '900' },
  cardText: { color: colors.text, fontSize: 14 },
  bossLine: { color: '#ff8a80', fontWeight: '800', marginTop: 4 },
  bossName: { color: colors.text, fontSize: 20, fontWeight: '900' },
  buffRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  rewardRow: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.surface2, borderRadius: 12, padding: 10, marginTop: 4 },
  rewardIcon: { fontSize: 26 },
  play: { backgroundColor: colors.accent, borderRadius: 26, paddingVertical: 14, alignItems: 'center', marginTop: 10 },
  playText: { color: '#fff', fontWeight: '900', fontSize: 17 },
  skip: { backgroundColor: 'rgba(124,92,255,0.22)', borderRadius: 26, paddingVertical: 12, alignItems: 'center', marginTop: 6, borderWidth: 2, borderColor: colors.accent2 },
  skipText: { color: '#fff', fontWeight: '900', fontSize: 15 },
});
