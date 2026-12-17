import { useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { BottomSheet } from '../components/BottomSheet';
import { DeckView } from '../components/DeckCards';
import { RichText } from '../components/Chips';
import { C, GradientButton } from '../components/FriendShop';
import { Brain, Clout, Icon, IconText } from '../components/Icons';
import { GIRL_ART } from '../components/postArt.generated';
import { LOCATION_ICON } from '../components/scenes/LocationScene';
import { nightTarget } from '../game/engine';
import { giftGirl, giftSelfie } from '../game/giftShop';
import { locationOf } from '../game/locations';
import { BOSS_MAP, BOSS_TIER_COLOR, bossFor, bossTier, describeBuff, describeSkipReward, NIGHTS_PER_WEEK, skipRewardFor, WEEKDAYS, weekOf, weekStartDay } from '../game/run';
import { BossId, SaveData } from '../game/types';
import { short } from '../theme';

interface Props {
  save: SaveData;
  onPlay: () => void;
  onSkip: () => void;
  onExit: () => void;
}

const DAY_NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const RING = ['#ffb36b', '#ff3d7f', '#a855f7'] as const;
const PLAYED = '#3ddc84';
/** lighter boss colours, for text on the dark background */
const BOSS_TEXT = { minor: '#ffb066', major: '#ff7b7b' } as const;

/** Your most-seen / most-liked categories this week (what the memory bosses will punish). */
function WeekMemory({ save, liked }: { save: SaveData; liked: boolean }) {
  const counts = (liked ? save.weekLiked : save.weekSeen) ?? {};
  const top = (Object.entries(counts) as [string, number][]).sort((a, z) => z[1] - a[1]).slice(0, 3);
  if (!top.length) return <Text style={styles.dim}>Nothing {liked ? 'liked' : 'seen'} this week yet.</Text>;
  return (
    <View style={styles.memory} testID="week-memory">
      <Text style={styles.dim}>{liked ? 'Liked' : 'Seen'} so far:</Text>
      {top.map(([type, n]) => (
        <RichText key={type} text={`[type:${type}] ×${n}`} size={12} />
      ))}
    </View>
  );
}

/** One weekend boss as a row: its tier colour on the ring, what it does under its name. */
function BossRow({ save, id, label, tonight }: { save: SaveData; id: BossId; label: string; tonight: boolean }) {
  const boss = BOSS_MAP[id];
  const color = BOSS_TIER_COLOR[boss.tier];
  return (
    <View style={[styles.boss, tonight && { borderWidth: 1.5, borderColor: color }]} testID={`boss-${boss.tier}`}>
      <View style={[styles.bossRing, { borderColor: color }]}>
        <IconText style={styles.bossIcon}>{boss.icon}</IconText>
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={styles.bossName}>{boss.name}</Text>
        <Text style={[styles.bossLabel, { color: BOSS_TEXT[boss.tier] }]}>{tonight ? `Tonight · ${label}` : label}</Text>
        <RichText text={boss.description} size={12} color={C.dim} />
        {boss.memory && <WeekMemory save={save} liked={boss.memory === 'liked'} />}
      </View>
    </View>
  );
}

/** The week as seven story bars: each day's target under its bar, a white arrow over tonight. */
function WeekBars({ save }: { save: SaveData }) {
  const weekStart = weekStartDay(weekOf(save.day));
  return (
    <View style={styles.bars} testID="week-days">
      {WEEKDAYS.map((label, i) => {
        const d = weekStart + i;
        const rec = save.history[d - 1];
        const isToday = d === save.day;
        const tier = bossTier(d);
        const bar = tier ? BOSS_TIER_COLOR[tier] : rec === 'played' ? '#fff' : rec === 'skipped' ? 'rgba(255,255,255,0.55)' : 'rgba(255,255,255,0.25)';
        const numColor = isToday ? '#fff' : rec === 'played' ? PLAYED : rec === 'skipped' ? C.dim : tier ? BOSS_TEXT[tier] : '#e6e0f5';
        return (
          <View key={label} style={styles.barCol} testID={`day-${d}`}>
            {isToday && (
              <Svg width={14} height={9} viewBox="0 0 14 9" style={styles.arrow} testID="week-today">
                <Path d="M0 0h14L7 9z" fill="#fff" />
              </Svg>
            )}
            {isToday && !tier ? (
              <LinearGradient colors={['#ff3d7f', '#a855f7']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.bar} />
            ) : (
              <View style={[styles.bar, { backgroundColor: bar }]} />
            )}
            <Text style={[styles.barDay, isToday && { fontWeight: '800', color: '#fff' }, tier && !isToday && { color: BOSS_TEXT[tier] }]}>{label}</Text>
            <Text style={[styles.barNum, { color: numColor }, isToday && { fontWeight: '800' }, rec === 'skipped' && styles.struck]}>
              {short(nightTarget(save, d))}
              {rec === 'played' ? ' ✓' : ''}
            </Text>
          </View>
        );
      })}
    </View>
  );
}

/**
 * Before each night, as a story: the selfie she sent in this morning's Gift chat fills the screen (the day
 * already moved on, so it's the same girl and picture; on a night with no chat, the one she would have sent),
 * the week as story bars, tonight's 🧠 target, the weekend bosses, then Skip / Your feed / the location's start button.
 */
export function WeekScreen({ save, onPlay, onSkip }: Props) {
  const insets = useSafeAreaInsets();
  const day = save.day;
  const week = weekOf(day);
  const weekStart = weekStartDay(week);
  const satDay = weekStart + NIGHTS_PER_WEEK - 2;
  const sunDay = weekStart + NIGHTS_PER_WEEK - 1;
  const saturdayBoss = bossFor(save, satDay)!;
  const sundayBoss = bossFor(save, sunDay)!;
  const tonightTier = bossTier(day);
  const reward = describeSkipReward(skipRewardFor(save));
  const target = nightTarget(save, day);
  const loc = locationOf(save);
  const pics = GIRL_ART[giftGirl(save).id] ?? [];
  const selfie = pics[giftSelfie(save, pics.length)];
  const [deckOpen, setDeckOpen] = useState(false);

  return (
    <View style={styles.root}>
      {selfie !== undefined && <Image source={selfie} style={styles.selfie} resizeMode="cover" testID="week-selfie" />}
      <LinearGradient
        colors={['rgba(15,11,25,0.8)', 'rgba(15,11,25,0)', 'rgba(15,11,25,0)', 'rgba(15,11,25,0.92)', C.bg]}
        locations={[0, 0.22, 0.36, 0.6, 0.8]}
        style={StyleSheet.absoluteFill}
        pointerEvents="none"
      />

      <View style={[styles.top, { paddingTop: insets.top + 12 }]} testID="week-header">
        <WeekBars save={save} />
        <View style={styles.head}>
          <LinearGradient colors={RING} start={{ x: 0, y: 1 }} end={{ x: 1, y: 0 }} style={styles.ring}>
            <View style={styles.ringFace}>
              <Icon name={LOCATION_ICON[loc.id]} size={16} color="#fff" shadow={false} />
            </View>
          </LinearGradient>
          <View style={{ flex: 1 }}>
            <Text style={styles.title}>
              Week {week} · {DAY_NAMES[day - weekStart]}
            </Text>
            <Text style={styles.sub}>{loc.name}</Text>
          </View>
          <View style={styles.clout} testID="week-dopamine">
            <Clout size={16} />
            <Text style={styles.cloutText}>{short(save.clout)}</Text>
          </View>
        </View>
      </View>

      <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        {/* tonight */}
        <View style={styles.tonight} testID="tonight-card">
          <Text style={styles.kicker}>{tonightTier === 'major' ? 'Boss night' : tonightTier === 'minor' ? 'Saturday boss' : 'Tonight’s target'}</Text>
          <View style={styles.targetRow}>
            <Brain size={40} />
            <Text style={styles.target} testID="tonight-target">
              {target.toLocaleString('en-US')}
            </Text>
          </View>
          <Text style={styles.help}>Reach it before you fall asleep or your phone dies.</Text>
          {save.nextNightBuffs.map((bf, i) => (
            <View key={i} style={styles.bonus}>
              <IconText style={styles.bonusIcon}>✨</IconText>
              <RichText text={describeBuff(bf)} size={13} />
            </View>
          ))}
        </View>

        {/* this weekend */}
        <View style={{ gap: 8 }} testID="boss-card">
          <BossRow save={save} id={saturdayBoss} label="Saturday" tonight={day === satDay} />
          <BossRow save={save} id={sundayBoss} label="Sunday boss" tonight={day === sunDay} />
        </View>

        {/* skip (not on boss nights) and your feed */}
        <View style={styles.actions}>
          {!tonightTier ? (
            <Pressable style={styles.action} onPress={onSkip} testID="skip-night">
              <Text style={styles.actionText}>Skip</Text>
              <View testID="skip-card">
                <RichText text={`${reward.icon} ${reward.text}`} size={11} color={C.gold} center />
              </View>
            </Pressable>
          ) : (
            <View style={[styles.action, { opacity: 0.6 }]}>
              <Text style={styles.actionText}>No skipping</Text>
              <Text style={styles.actionSub}>Boss nights can’t be skipped</Text>
            </View>
          )}
          {!!save.deck?.length && (
            <Pressable style={styles.action} onPress={() => setDeckOpen(true)} testID="week-deck">
              <Text style={styles.actionText}>Your feed</Text>
              <Text style={styles.actionSub}>{save.deck.length} posts</Text>
            </Pressable>
          )}
        </View>
      </ScrollView>

      {/* the location's start button, pinned to the bottom */}
      <View style={[styles.footer, { paddingBottom: insets.bottom + 12 }]}>
        <GradientButton onPress={onPlay} style={styles.play} testID="play-night" label={loc.goLabel}>
          <Icon name={LOCATION_ICON[loc.id]} size={22} color="#fff" shadow={false} />
          <Text style={styles.playText}>{loc.goLabel}</Text>
        </GradientButton>
      </View>

      <BottomSheet visible={deckOpen} onClose={() => setDeckOpen(false)} testID="week-deck-sheet">
        <Text style={styles.deckTitle}>Your feed</Text>
        <DeckView deck={save.deck ?? []} save={save} testID="week-deck-view" />
      </BottomSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg },
  selfie: { position: 'absolute', top: 0, left: 0, width: '100%', height: '100%' },
  top: { paddingHorizontal: 12, gap: 12 },

  bars: { flexDirection: 'row', gap: 4, paddingTop: 12 },
  barCol: { flex: 1, alignItems: 'center', gap: 4 },
  arrow: { position: 'absolute', top: -13 },
  bar: { alignSelf: 'stretch', height: 3, borderRadius: 2 },
  barDay: { color: '#e6e0f5', fontWeight: '600', fontSize: 11 },
  barNum: { fontWeight: '700', fontSize: 12, fontVariant: ['tabular-nums'] },
  struck: { textDecorationLine: 'line-through' },

  head: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  ring: { width: 36, height: 36, borderRadius: 18, padding: 2 },
  ringFace: { flex: 1, borderRadius: 16, borderWidth: 2, borderColor: C.bg, backgroundColor: C.card, alignItems: 'center', justifyContent: 'center' },
  title: { color: '#fff', fontWeight: '700', fontSize: 15 },
  sub: { color: '#e6e0f5', fontSize: 12 },
  clout: { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: 'rgba(15,11,25,0.6)', borderRadius: 18, paddingHorizontal: 11, paddingVertical: 6 },
  cloutText: { color: C.gold, fontWeight: '700', fontSize: 16, fontVariant: ['tabular-nums'] },

  scroll: { flexGrow: 1, justifyContent: 'flex-end', paddingHorizontal: 12, paddingTop: 24, gap: 14 },
  tonight: { alignItems: 'center', gap: 2, paddingHorizontal: 8 },
  kicker: { color: '#e6e0f5', fontWeight: '700', fontSize: 13 },
  targetRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  target: { color: C.gold, fontWeight: '800', fontSize: 60, letterSpacing: -2, fontVariant: ['tabular-nums'] },
  help: { color: '#cfc6ef', fontSize: 13, textAlign: 'center' },
  bonus: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 8, backgroundColor: 'rgba(255,210,63,0.14)', borderWidth: 1, borderColor: 'rgba(255,210,63,0.4)', borderRadius: 16, paddingHorizontal: 12, paddingVertical: 6 },
  bonusIcon: { fontSize: 13 },

  boss: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: 'rgba(28,24,40,0.92)', borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10 },
  bossRing: { width: 34, height: 34, borderRadius: 17, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  bossIcon: { fontSize: 16 },
  bossName: { color: '#fff', fontWeight: '700', fontSize: 14 },
  bossLabel: { fontWeight: '700', fontSize: 12 },
  memory: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6, marginTop: 2 },
  dim: { color: C.dim, fontSize: 12 },

  actions: { flexDirection: 'row', gap: 8 },
  action: { flex: 1, minHeight: 48, borderRadius: 12, backgroundColor: C.card, alignItems: 'center', justifyContent: 'center', paddingVertical: 6, paddingHorizontal: 8, gap: 1 },
  actionText: { color: '#fff', fontWeight: '700', fontSize: 14 },
  actionSub: { color: C.dim, fontSize: 11 },

  footer: { paddingHorizontal: 12, paddingTop: 8 },
  play: { height: 54, borderRadius: 14, overflow: 'hidden' },
  playText: { color: '#fff', fontWeight: '800', fontSize: 17, marginLeft: 6 },
  deckTitle: { color: '#fff', fontWeight: '900', fontSize: 20, marginBottom: 10 },
});
