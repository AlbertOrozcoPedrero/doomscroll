import { useEffect, useState } from 'react';
import { BottomSheet } from '../components/BottomSheet';
import { DeckView } from '../components/DeckCards';
import { deckRarities } from '../game/deck';
import { locationOf, runBalance } from '../game/locations';
import { LOCATION_ICON } from '../components/scenes/LocationScene';
import { setTourScene } from '../tour/tour';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Brain, Icon, IconText } from '../components/Icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { RichText } from '../components/Chips';
import { getBalance } from '../game/balance';
import { describeBuff } from '../game/items';
import { nightTarget } from '../game/engine';
import { BOSS_MAP, BOSS_TIER_COLOR, bossFor, bossTier, describeSkipReward, NIGHTS_PER_WEEK, skipRewardFor, WEEKDAYS, weekOf, weekStartDay } from '../game/run';
import { BossId, SaveData } from '../game/types';
import { colors, short } from '../theme';
import { FriendNoticeLayer } from '../components/FriendNotice';
import { ItemFlyLayer } from '../components/ItemFly';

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

/** One weekend boss: Saturday (minor, orange) or Sunday (red). */
function BossBlock({ save, id, label, tonight }: { save: SaveData; id: BossId; label: string; tonight: boolean }) {
  const boss = BOSS_MAP[id];
  const color = BOSS_TIER_COLOR[boss.tier];
  return (
    <View style={[styles.bossBlock, { borderColor: color }, tonight && { backgroundColor: `${color}22` }]} testID={`boss-${boss.tier}`}>
      <Text style={[styles.bossKicker, { color }]}>{tonight ? `Tonight · ${label}` : label}</Text>
      <IconText style={styles.bossName}>
        {boss.icon} {boss.name}
      </IconText>
      <RichText text={boss.description} size={13} />
      {(id === 'fatigue' || id === 'overexposed') && <WeekMemory save={save} liked={id === 'overexposed'} />}
    </View>
  );
}

/** Before each night: where you are in the run, your 🧠 and tonight's target, the weekend bosses, Skip, then the location's start button ("Go to bed", "Catch the night bus"…). */
export function WeekScreen({ save, onPlay, onSkip, onExit }: Props) {
  const insets = useSafeAreaInsets();
  useEffect(() => {
    setTourScene('week');
    return () => setTourScene('other');
  }, []);
  const b = runBalance(save);
  const day = save.day;
  const week = weekOf(day);
  const weekStart = weekStartDay(week);
  const satDay = weekStart + NIGHTS_PER_WEEK - 2;
  const sunDay = weekStart + NIGHTS_PER_WEEK - 1;
  const saturdayBoss = bossFor(save, satDay)!;
  const sundayBoss = bossFor(save, sunDay)!;
  const tonightTier = bossTier(day);
  const tonightBoss = bossFor(save, day);
  const reward = describeSkipReward(skipRewardFor(save));
  const target = nightTarget(save, day);
  const [deckOpen, setDeckOpen] = useState(false);
  const rar = deckRarities(save.deck ?? []);

  return (
    <View style={styles.root}>
      {/* fixed header: the week, your banked 🧠 and tonight's target never scroll away */}
      <View style={[styles.header, { paddingTop: insets.top + 12 }]} testID="week-header">
      <Text style={styles.weekLabel}>Week {week}</Text>
      {/* The week at a glance: played = green, tonight = purple, Saturday orange / Sunday red */}
      <View style={styles.days} testID="week-days">
        {WEEKDAYS.map((label, i) => {
          const d = weekStart + i;
          const rec = save.history[d - 1];
          const isToday = d === day;
          const tier = bossTier(d);
          const boss = bossFor(save, d);
          return (
            <View
              key={label}
              style={[styles.day, tier && { borderWidth: 1.5, borderColor: BOSS_TIER_COLOR[tier] }, rec === 'played' && styles.dayPlayed, rec === 'skipped' && styles.daySkipped, isToday && styles.dayToday]}
              testID={`day-${d}`}
            >
              <Text style={[styles.dayLabel, (isToday || rec) && { color: '#fff' }]}>{label}</Text>
              <IconText style={styles.dayIcon}>{rec === 'played' ? '✓' : rec === 'skipped' ? '⏭' : boss ? BOSS_MAP[boss].icon : isToday ? '●' : '·'}</IconText>
              <View style={styles.dayTargetRow}>
                <Brain size={11} />
                <Text style={styles.dayTarget}>{short(nightTarget(save, d))}</Text>
              </View>
            </View>
          );
        })}
      </View>

      {/* Your dopamine and tonight's target */}
      <View style={styles.statsRow}>
        <View style={styles.stat} testID="week-dopamine">
          <Text style={styles.statLabel}>Banked · shop only</Text>
          <IconText style={styles.statValue}>🧠 {short(save.dopamine)}</IconText>
        </View>
        <View style={[styles.stat, tonightTier && { borderWidth: 2, borderColor: BOSS_TIER_COLOR[tonightTier] }]} testID="tonight-card">
          <IconText style={styles.statLabel}>{tonightTier === 'major' ? '⚠️ Boss night' : tonightTier === 'minor' ? '⚠️ Saturday boss' : 'Tonight’s target'}</IconText>
          <IconText style={[styles.statValue, { color: colors.dopamine }]} testID="tonight-target">🧠 {short(target)}</IconText>
        </View>
      </View>
      </View>
    <ScrollView style={{ flex: 1 }} contentContainerStyle={[styles.content, { paddingTop: 10, paddingBottom: 16 }]}>
      <Text style={styles.help}>Reach tonight’s target before you fall asleep or your phone dies.</Text>

      {save.nextNightBuffs.length > 0 && (
        <View style={[styles.card, { gap: 4 }]}>
          <Text style={styles.cardKicker}>Tonight’s bonus</Text>
          {save.nextNightBuffs.map((bf, i) => (
            <View key={i} style={styles.buffRow}>
              <IconText style={styles.cardText}>✨</IconText>
              <RichText text={describeBuff(bf)} size={13} />
            </View>
          ))}
        </View>
      )}

      {/* Skip */}
      {!tonightTier && (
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


      {/* Your deck, "Your feed" in the UI (between nights too): tap to see it */}
      {!!save.deck?.length && (
        <Pressable style={[styles.card, styles.deckCard]} onPress={() => setDeckOpen(true)} testID="week-deck">
          <Icon name="cards" size={22} color={colors.text} shadow={false} />
          <View style={{ flex: 1 }}>
            <Text style={styles.cardKicker}>Your feed</Text>
            <Text style={styles.cardText}>{save.deck.length} posts · {rar.rare} rare · {rar.viral} viral</Text>
          </View>
          <Text style={styles.deckSee}>See</Text>
        </Pressable>
      )}

      {/* This weekend's bosses (tonight's is highlighted) */}
      <View style={[styles.card, { gap: 8 }]} testID="boss-card">
        <Text style={styles.cardKicker}>This weekend</Text>
        <BossBlock save={save} id={saturdayBoss} label="Saturday" tonight={tonightBoss === saturdayBoss && day === satDay} />
        <BossBlock save={save} id={sundayBoss} label="Sunday boss" tonight={day === sunDay} />
        <Text style={styles.help}>Boss nights can’t be skipped.</Text>
      </View>

    </ScrollView>
      {/* the last action, pinned to the bottom so it's never pushed off screen */}
      <View style={[styles.footer, { paddingBottom: insets.bottom + 12 }]}>
        <Pressable style={styles.play} onPress={onPlay} testID="play-night">
          <View style={styles.playRow}>
            <Icon name={LOCATION_ICON[locationOf(save).id]} size={22} color="#fff" shadow={false} />
            <Text style={styles.playText}>{locationOf(save).goLabel}</Text>
          </View>
        </Pressable>
      </View>
      <BottomSheet visible={deckOpen} onClose={() => setDeckOpen(false)} testID="week-deck-sheet">
        <Text style={styles.deckTitle}>Your feed</Text>
        <DeckView deck={save.deck ?? []} testID="week-deck-view" />
      </BottomSheet>
      <FriendNoticeLayer />
      <ItemFlyLayer />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  content: { paddingHorizontal: 18, gap: 10 },
  header: { paddingHorizontal: 18, paddingBottom: 10, gap: 10, backgroundColor: colors.bg, borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.08)' },
  kicker: { color: colors.textDim, fontWeight: '800' },
  title: { color: colors.text, fontSize: 30, fontWeight: '900' },
  days: { flexDirection: 'row', gap: 5, marginTop: 6 },
  day: { flex: 1, alignItems: 'center', backgroundColor: colors.surface, borderRadius: 12, paddingVertical: 8, gap: 2 },
  dayToday: { backgroundColor: colors.accent2 },
  dayPlayed: { backgroundColor: 'rgba(61,220,132,0.28)' },
  daySkipped: { backgroundColor: 'rgba(61,220,132,0.14)' },
  statsRow: { flexDirection: 'row', gap: 8 },
  stat: { flex: 1, backgroundColor: colors.surface, borderRadius: 16, padding: 12, gap: 2 },
  statLabel: { color: colors.textDim, fontWeight: '900', fontSize: 11, letterSpacing: 0.8, textTransform: 'uppercase' },
  statValue: { color: colors.text, fontSize: 26, fontWeight: '900' },
  bossBlock: { borderWidth: 1.5, borderRadius: 12, padding: 10, gap: 3 },
  bossKicker: { fontWeight: '900', fontSize: 11, letterSpacing: 0.8, textTransform: 'uppercase' },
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
  footer: { paddingHorizontal: 18, paddingTop: 10, backgroundColor: colors.bg, borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.08)' },
  play: { backgroundColor: colors.accent, borderRadius: 26, paddingVertical: 14, alignItems: 'center' },
  playText: { color: '#fff', fontWeight: '900', fontSize: 17 },
  playRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  skip: { backgroundColor: 'rgba(124,92,255,0.22)', borderRadius: 26, paddingVertical: 12, alignItems: 'center', marginTop: 6, borderWidth: 2, borderColor: colors.accent2 },
  skipText: { color: '#fff', fontWeight: '900', fontSize: 15 },
  deckCard: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  deckSee: { color: colors.accent, fontWeight: '900', fontSize: 14 },
  deckTitle: { color: colors.text, fontWeight: '900', fontSize: 20, marginBottom: 10 },
});
