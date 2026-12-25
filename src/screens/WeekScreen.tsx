import { FONT } from '../components/AnimeText';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Pic, preloadNextNight } from '../components/Pic';
import { ImageSourcePropType, PanResponder, Pressable, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { FEED_ICON, FeedSheet } from '../components/DeckCards';
import { RichText } from '../components/Chips';
import { S, sticker } from '../components/Sticker';
import { C, GradientButton } from '../components/FriendShop';
import { Brain, Clout, Icon, IconText } from '../components/Icons';
import { Anchor, measureOrNull, Popover, ViewRef } from '../components/Popover';
import { GIRL_ART } from '../components/postArt.generated';
import { LOCATION_ICON } from '../components/scenes/LocationScene';
import { nightTarget } from '../game/engine';
import { giftGirl, giftSelfie } from '../game/giftShop';
import { locationOf } from '../game/locations';
import { BOSS_MAP, BOSS_TIER_COLOR, bossFor, bossTier, describeBuff, NIGHTS_PER_WEEK, SkipReward, skipRewardFor, WEEKDAYS, weekOf, weekStartDay } from '../game/run';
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
const TOP_FADE = ['rgba(15,11,25,0.95)', 'rgba(15,11,25,0.82)', 'rgba(15,11,25,0.45)', 'rgba(15,11,25,0)'] as const;
const BOTTOM_FADE = ['rgba(15,11,25,0)', 'rgba(15,11,25,0.85)', C.bg] as const;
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

/** One weekend boss on one line: its icon in a ring of its tier colour and its name. Tap it: what it does (a tooltip). */
function BossChip({ id, tonight, onTip }: { id: BossId; tonight: boolean; onTip: (id: BossId, a: Anchor) => void }) {
  const boss = BOSS_MAP[id];
  const color = BOSS_TIER_COLOR[boss.tier];
  const ref = useRef<ViewRef>(null);
  return (
    <Pressable
      ref={ref}
      style={[styles.cell, styles.boss, tonight && { borderColor: color }]}
      onPress={() => measureOrNull(ref, (a) => onTip(id, a ?? { x: 12, y: 500, w: 180, h: 44 }))}
      testID={`boss-${boss.tier}`}
      accessibilityLabel={`${boss.name}: what it does`}
    >
      <View style={[styles.bossRing, { borderColor: color }]}>
        <IconText style={styles.bossIcon}>{boss.icon}</IconText>
      </View>
      <Text style={styles.bossName} numberOfLines={1}>
        {boss.name}
      </Text>
    </Pressable>
  );
}

/** What a weekend boss does, in its tooltip (the memory bosses also show your week so far) */
function BossTip({ save, id, label, tonight }: { save: SaveData; id: BossId; label: string; tonight: boolean }) {
  const boss = BOSS_MAP[id];
  return (
    <View style={styles.tip}>
      <Text style={styles.tipTitle}>{boss.name}</Text>
      <Text style={[styles.bossLabel, { color: BOSS_TEXT[boss.tier] }]}>{tonight ? `Tonight · ${label}` : label} · can’t be skipped</Text>
      <RichText text={boss.description} size={13} />
      {boss.memory && <WeekMemory save={save} liked={boss.memory === 'liked'} />}
    </View>
  );
}

/** What Skip pays, short: +12 👑 (or the category it upgrades, or a bonus for next night) */
function SkipPay({ reward }: { reward: SkipReward }) {
  if (reward.kind === 'clout')
    return (
      <View style={styles.pay}>
        <Text style={styles.payText}>+{reward.amount}</Text>
        <Clout size={13} />
      </View>
    );
  return <RichText text={reward.kind === 'category' ? `[type:${reward.type}] +1` : '✨ Bonus'} size={11} color={C.gold} center />;
}

/** The selfie she sent the morning before night `d` (the one she would have, with no chat); none for a day still to come */
function selfieFor(save: SaveData, d: number): ImageSourcePropType | undefined {
  if (d > save.day) return undefined;
  const pics = GIRL_ART[giftGirl({ day: d }).id] ?? [];
  return pics[giftSelfie({ seed: save.seed, day: d }, pics.length)];
}

/** The week as seven story bars: each day's target under its bar, today in a rounded box, a white arrow over the day you're looking at. Tap one to see that day. */
function WeekBars({ save, viewed, onPick }: { save: SaveData; viewed: number; onPick: (d: number) => void }) {
  const weekStart = weekStartDay(weekOf(save.day));
  return (
    <View style={styles.bars} testID="week-days">
      {WEEKDAYS.map((label, i) => {
        const d = weekStart + i;
        const rec = save.history[d - 1];
        const isToday = d === save.day;
        const tier = bossTier(d);
        const bar = tier ? BOSS_TIER_COLOR[tier] : rec === 'played' ? '#fff' : rec === 'skipped' ? 'rgba(255,255,255,0.55)' : 'rgba(255,255,255,0.25)';
        const seen = d === viewed;
        const numColor = isToday || seen ? '#fff' : rec === 'played' ? PLAYED : rec === 'skipped' ? C.dim : tier ? BOSS_TEXT[tier] : '#e6e0f5';
        return (
          <Pressable key={label} style={styles.barCol} onPress={() => onPick(d)} testID={`day-${d}`} accessibilityLabel={`See ${DAY_NAMES[i]}`}>
            {seen && (
              <Svg width={14} height={9} viewBox="0 0 14 9" style={styles.arrow} testID={`week-arrow-${d}`}>
                <Path d="M0 0h14L7 9z" fill="#fff" />
              </Svg>
            )}
            {isToday && !tier ? (
              <LinearGradient colors={['#ff3d7f', '#a855f7']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.bar} />
            ) : (
              <View style={[styles.bar, { backgroundColor: bar }]} />
            )}
            <View style={[styles.dayBox, isToday && styles.todayBox]} testID={isToday ? `week-today-${d}` : undefined}>
              <Text style={[styles.barDay, tier && { color: BOSS_TEXT[tier] }, (isToday || seen) && { fontFamily: FONT.black, color: '#fff' }]}>{label}</Text>
              <Text style={[styles.barNum, { color: numColor }, (isToday || seen) && { fontFamily: FONT.black }, rec === 'skipped' && styles.struck]}>
                {short(nightTarget(save, d))}
                {rec === 'played' ? ' ✓' : ''}
              </Text>
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

/**
 * Before each night, as a story: the selfie she sent in this morning's Gift chat fills the screen (the day
 * already moved on, so it's the same girl and picture; on a night with no chat, the one she would have sent),
 * the week as story bars, tonight's 🧠 target, the weekend bosses, then Skip / Your feed / the location's start button.
 * Tap a day's bar, or swipe left and right, to see that day: its selfie (none yet for a day to come) and its target.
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
  const reward = skipRewardFor(save);
  // a weekend boss you tapped: what it does, in a tooltip pointing at it
  const [bossTip, setBossTip] = useState<{ id: BossId; anchor: Anchor } | null>(null);
  const target = nightTarget(save, day);
  const loc = locationOf(save);
  const [deckOpen, setDeckOpen] = useState(false);

  // the day on screen: tonight, or the one you tapped or swiped to
  const [viewed, setViewed] = useState(day);
  useEffect(() => setViewed(day), [day]);
  // tonight's pictures are decided by now: load them while you look at the week
  useEffect(() => {
    preloadNextNight(save);
  }, [save.seed, save.day]); // eslint-disable-line react-hooks/exhaustive-deps
  const step = useRef((by: number) => {});
  step.current = (by) => setViewed((v) => Math.min(sunDay, Math.max(weekStart, v + by)));
  const swipe = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponderCapture: (_, g) => Math.abs(g.dx) > 20 && Math.abs(g.dx) > 2 * Math.abs(g.dy),
        onPanResponderRelease: (_, g) => {
          if (Math.abs(g.dx) > 40) step.current(g.dx < 0 ? 1 : -1);
        },
        onPanResponderTerminationRequest: () => true,
      }),
    [],
  );
  const isTonight = viewed === day;
  const viewedRec = save.history[viewed - 1];
  const viewedName = DAY_NAMES[viewed - weekStart];
  const selfie = selfieFor(save, viewed);
  const shown = nightTarget(save, viewed);

  return (
    <View style={styles.root} {...swipe.panHandlers}>
      {selfie !== undefined && <Pic source={selfie} style={styles.selfie} testID="week-selfie" />}
      {/* a dark band behind the days and the header, fading into the picture */}
      <LinearGradient colors={TOP_FADE} locations={[0, 0.5, 0.78, 1]} style={[styles.top, { paddingTop: insets.top + 12 }]} testID="week-header">
        <WeekBars save={save} viewed={viewed} onPick={setViewed} />
        <View style={styles.head}>
          <LinearGradient colors={RING} start={{ x: 0, y: 1 }} end={{ x: 1, y: 0 }} style={styles.ring}>
            <View style={styles.ringFace}>
              <Icon name={LOCATION_ICON[loc.id]} size={16} color="#fff" shadow={false} />
            </View>
          </LinearGradient>
          <View style={{ flex: 1 }}>
            <Text style={styles.title}>
              Week {week} · {viewedName}
            </Text>
            <Text style={styles.sub}>{loc.name}</Text>
          </View>
          <View style={styles.clout} testID="week-dopamine">
            <Clout size={16} />
            <Text style={styles.cloutText}>{short(save.clout)}</Text>
          </View>
        </View>
        {/* tonight's effects (her gift…), top left under the header */}
        {isTonight && save.nextNightBuffs.length > 0 && (
          <View style={styles.buffs} testID="week-buffs">
            {save.nextNightBuffs.map((bf, i) => (
              <View key={i} style={styles.bonus}>
                <IconText style={styles.bonusIcon}>✨</IconText>
                <RichText text={describeBuff(bf)} size={12} />
              </View>
            ))}
          </View>
        )}
      </LinearGradient>

      {/* no scrolling: everything sits at the bottom, over the picture */}
      <View style={styles.body}>
        {/* the picture fades out behind tonight's target, into the dark under the bosses and buttons */}
        <LinearGradient colors={BOTTOM_FADE} locations={[0, 0.3, 0.55]} style={styles.bottom}>
        {/* tonight */}
        <View style={styles.tonight} testID="tonight-card">
          <View style={styles.targetRow}>
            <Brain size={40} />
            <Text
              style={[styles.target, !isTonight && { color: viewedRec === 'played' ? PLAYED : viewedRec === 'skipped' ? C.dim : '#e6e0f5' }, viewedRec === 'skipped' && styles.struck]}
              testID={isTonight ? 'tonight-target' : 'week-target'}
            >
              {(isTonight ? target : shown).toLocaleString('en-US')}
            </Text>
          </View>
        </View>

        {/* Skip and Your feed, then the weekend bosses: one grid, every button the same size (Skip can't be undone,
            so it isn't the one right above the start button) */}
        <View style={styles.grid}>
        {/* skip (not on boss nights) and your feed */}
        <View style={styles.actions}>
          {!tonightTier ? (
            <Pressable style={[styles.cell, styles.action]} onPress={onSkip} testID="skip-night">
              <Text style={styles.actionText}>Skip</Text>
              <View testID="skip-card">
                <SkipPay reward={reward} />
              </View>
            </Pressable>
          ) : (
            <View style={[styles.cell, styles.action, { opacity: 0.6 }]}>
              <Text style={styles.actionText}>No skipping</Text>
              <Text style={styles.actionSub}>Boss nights can’t be skipped</Text>
            </View>
          )}
          {!!save.deck?.length && (
            <Pressable style={[styles.cell, styles.action, styles.feedBtn]} onPress={() => setDeckOpen(true)} testID="week-deck">
              <Icon name={FEED_ICON} size={22} color="#fff" shadow={false} />
              <View style={{ alignItems: 'flex-start' }}>
                <Text style={styles.actionText}>Your feed</Text>
                <Text style={styles.actionSub}>{save.deck.length} posts</Text>
              </View>
            </Pressable>
          )}
        </View>
        <View style={styles.bosses} testID="boss-card">
          <BossChip id={saturdayBoss} tonight={day === satDay} onTip={(id, anchor) => setBossTip((t) => (t?.id === id ? null : { id, anchor }))} />
          <BossChip id={sundayBoss} tonight={day === sunDay} onTip={(id, anchor) => setBossTip((t) => (t?.id === id ? null : { id, anchor }))} />
        </View>
        </View>
        </LinearGradient>
      </View>

      {/* the location's start button, pinned to the bottom */}
      <View style={[styles.footer, { paddingBottom: insets.bottom + 12 }]}>
        <GradientButton onPress={onPlay} style={styles.play} testID="play-night" label={loc.goLabel}>
          <Icon name={LOCATION_ICON[loc.id]} size={22} color="#fff" shadow={false} />
          <Text style={styles.playText}>{loc.goLabel}</Text>
        </GradientButton>
      </View>

      <Popover anchor={bossTip?.anchor ?? null} onClose={() => setBossTip(null)} prefer="above" testID="boss-tip">
        {bossTip && (
          <BossTip
            save={save}
            id={bossTip.id}
            label={bossTip.id === saturdayBoss ? 'Saturday' : 'Sunday boss'}
            tonight={bossTip.id === saturdayBoss ? day === satDay : day === sunDay}
          />
        )}
      </Popover>
      <FeedSheet visible={deckOpen} onClose={() => setDeckOpen(false)} deck={save.deck ?? []} save={save} testID="week-deck" />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg },
  selfie: { position: 'absolute', top: 0, left: 0, width: '100%', height: '100%' },
  top: { position: 'absolute', top: 0, left: 0, right: 0, zIndex: 1, paddingHorizontal: 12, paddingBottom: 72, gap: 12 },

  bars: { flexDirection: 'row', gap: 4, paddingTop: 12 },
  barCol: { flex: 1, alignItems: 'center', gap: 4 },
  arrow: { position: 'absolute', top: -13 },
  bar: { alignSelf: 'stretch', height: 3, borderRadius: 2 },
  dayBox: { alignSelf: 'stretch', alignItems: 'center', gap: 2, paddingVertical: 3, borderRadius: 8, borderWidth: 1.5, borderColor: 'transparent' },
  todayBox: { borderColor: 'rgba(255,255,255,0.85)', backgroundColor: 'rgba(255,255,255,0.08)' },
  barDay: { color: '#e6e0f5', fontFamily: FONT.heavy, fontSize: 11 },
  barNum: { fontFamily: FONT.heavy, fontSize: 12, fontVariant: ['tabular-nums'] },
  struck: { textDecorationLine: 'line-through' },

  head: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  ring: { width: 36, height: 36, borderRadius: 18, padding: 2 },
  ringFace: { flex: 1, borderRadius: 16, borderWidth: 2, borderColor: C.bg, backgroundColor: C.card, alignItems: 'center', justifyContent: 'center' },
  title: { color: '#fff', fontFamily: FONT.heavy, fontSize: 15 },
  sub: { color: '#e6e0f5', fontSize: 12 },
  clout: { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: 'rgba(15,11,25,0.6)', borderRadius: 18, paddingHorizontal: 11, paddingVertical: 6 },
  cloutText: { color: C.gold, fontFamily: FONT.heavy, fontSize: 16, fontVariant: ['tabular-nums'] },

  body: { flex: 1, justifyContent: 'flex-end' },
  bottom: { paddingHorizontal: 12, paddingTop: 140, paddingBottom: 14, gap: 14 },
  tonight: { alignItems: 'center', gap: 2, paddingHorizontal: 8 },
  targetRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  target: { color: C.gold, fontFamily: FONT.black, fontSize: 60, letterSpacing: -2, fontVariant: ['tabular-nums'] },
  buffs: { alignItems: 'flex-start', gap: 6 },
  bonus: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: 'rgba(255,210,63,0.14)', borderWidth: 1, borderColor: 'rgba(255,210,63,0.4)', borderRadius: 16, paddingHorizontal: 12, paddingVertical: 6 },
  bonusIcon: { fontSize: 13 },

  grid: { gap: 14, paddingHorizontal: 4, paddingBottom: 4 },
  bosses: { flexDirection: 'row', gap: 14 },
  // the bosses, Skip and Your feed: four buttons of one size, two by two
  cell: { flex: 1, height: 56, minHeight: 56, maxHeight: 56, overflow: 'hidden', ...sticker, borderRadius: 16, backgroundColor: S.dark, paddingHorizontal: 8 },
  boss: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  bossRing: { width: 30, height: 30, borderRadius: 15, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  bossIcon: { fontSize: 14 },
  bossName: { flex: 1, color: '#fff', fontFamily: FONT.heavy, fontSize: 13 },
  bossLabel: { fontFamily: FONT.heavy, fontSize: 12 },
  tip: { gap: 4, paddingVertical: 2 },
  tipTitle: { color: '#fff', fontFamily: FONT.heavy, fontSize: 15 },
  pay: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  payText: { color: C.gold, fontFamily: FONT.heavy, fontSize: 12 },
  memory: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6, marginTop: 2 },
  dim: { color: C.dim, fontSize: 12 },

  actions: { flexDirection: 'row', gap: 14 },
  action: { alignItems: 'center', justifyContent: 'center', gap: 1 },
  actionText: { color: '#fff', fontFamily: FONT.heavy, fontSize: 14 },
  actionSub: { color: C.dim, fontSize: 11 },

  footer: { paddingHorizontal: 12, paddingTop: 8, backgroundColor: C.bg },
  play: { marginHorizontal: 4, marginBottom: 6 },
  playText: { color: '#fff', fontFamily: FONT.black, fontSize: 17, marginLeft: 6 },
  feedBtn: { flexDirection: 'row', gap: 8 },
});
