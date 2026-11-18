import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { IconText } from '../components/Icons';
import { MenuButton } from '../components/MenuButton';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { RichText } from '../components/Chips';
import { getBalance } from '../game/balance';
import { describeBuff } from '../game/items';
import { targetFor } from '../game/engine';
import { BOSS_MAP, bossFor, describeSkipReward, isBossNight, skipRewardFor, totalNights, weekdayOf, WEEKDAY_NAMES, WEEKDAYS, weekOf } from '../game/run';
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
  const weeks = b.run.weeks;
  const weekStart = (week - 1) * 7 + 1;
  const sundayBoss = bossFor(save, weekStart + 6)!;
  const boss = BOSS_MAP[sundayBoss];
  const tonightIsBoss = isBossNight(day);
  const reward = describeSkipReward(skipRewardFor(save));

  return (
    <ScrollView style={styles.root} contentContainerStyle={[styles.content, { paddingTop: insets.top + 16, paddingBottom: insets.bottom + 24 }]}>
      <MenuButton onPress={onExit} />
      <Text style={styles.kicker}>
        Week {week} of {weeks} · Night {day} of {totalNights(save)}
      </Text>
      <Text style={styles.title}>{WEEKDAY_NAMES[weekdayOf(day)]} night</Text>

      {/* The week at a glance */}
      <View style={styles.days} testID="week-days">
        {WEEKDAYS.map((label, i) => {
          const d = weekStart + i;
          const rec = save.history[d - 1];
          const isToday = d === day;
          const isSun = i === 6;
          return (
            <View key={label} style={[styles.day, isToday && styles.dayToday, isSun && styles.daySun]}>
              <Text style={[styles.dayLabel, isToday && { color: '#fff' }]}>{label}</Text>
              <IconText style={styles.dayIcon}>{rec === 'played' ? '✓' : rec === 'skipped' ? '⏭' : isSun ? boss.icon : isToday ? '●' : '·'}</IconText>
              <Text style={styles.dayTarget}>{targetFor(b, d)}</Text>
            </View>
          );
        })}
      </View>
      <IconText style={styles.help}>Numbers are each night’s 🧠 target.</IconText>

      {/* Tonight */}
      <View style={[styles.card, tonightIsBoss && styles.bossCard]} testID="tonight-card">
        <IconText style={styles.cardKicker}>{tonightIsBoss ? '⚠️ BOSS NIGHT' : 'Tonight'}</IconText>
        <IconText style={styles.target}>🧠 {targetFor(b, day)}</IconText>
        <Text style={styles.cardText}>Reach this before you fall asleep or your phone dies.</Text>
        {tonightIsBoss && (
          <IconText style={styles.bossLine}>
            {boss.icon} {boss.name}: {boss.description}
          </IconText>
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
        <Pressable style={styles.play} onPress={onPlay} testID="play-night">
          <IconText style={styles.playText}>🛏️ Go to bed</IconText>
        </Pressable>
      </View>

      {/* Skip */}
      {!tonightIsBoss && (
        <View style={styles.card} testID="skip-card">
          <Text style={styles.cardKicker}>Or skip tonight</Text>
          <Text style={styles.cardText}>No night and no shop tomorrow morning, but you get:</Text>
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
          <Text style={styles.cardText}>{boss.description}. Boss nights can’t be skipped.</Text>
          {(sundayBoss === 'fatigue' || sundayBoss === 'overexposed') && <WeekMemory save={save} liked={sundayBoss === 'overexposed'} />}
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  content: { paddingHorizontal: 18, gap: 12 },
  kicker: { color: colors.textDim, fontWeight: '800' },
  title: { color: colors.text, fontSize: 30, fontWeight: '900' },
  days: { flexDirection: 'row', gap: 5, marginTop: 6 },
  day: { flex: 1, alignItems: 'center', backgroundColor: colors.surface, borderRadius: 12, paddingVertical: 8, gap: 2 },
  dayToday: { backgroundColor: colors.accent2 },
  daySun: { borderWidth: 1.5, borderColor: '#e53935' },
  dayLabel: { color: colors.textDim, fontWeight: '800', fontSize: 11 },
  dayIcon: { color: colors.text, fontSize: 16, fontWeight: '900' },
  dayTarget: { color: colors.textDim, fontSize: 10, fontVariant: ['tabular-nums'] },
  help: { color: colors.textDim, fontSize: 11 },
  card: { backgroundColor: colors.surface, borderRadius: 18, padding: 16, gap: 6 },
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
  skip: { backgroundColor: colors.surface2, borderRadius: 26, paddingVertical: 12, alignItems: 'center', marginTop: 6, borderWidth: 1, borderColor: colors.border },
  skipText: { color: colors.text, fontWeight: '900', fontSize: 15 },
});
