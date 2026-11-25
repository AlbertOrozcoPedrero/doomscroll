import { Pressable, StyleSheet, Text, View } from 'react-native';
import { APPS_ENABLED } from '../game/apps';
import { getBalance } from '../game/balance';
import { FriendsItemsBar } from './FriendsItemsBar';
import { Brain, Icon, ICON_COLOR, IconLabel, IconName, IconText } from './Icons';
import { ComboStack } from './ComboStack';
import { ActiveBanner } from './ActiveEffects';
import { BOSS_MAP } from '../game/bosses';
import { NightState } from '../game/types';
import { colors, short } from '../theme';

export type { NightTab } from '../state/nightStore';
import type { NightTab } from '../state/nightStore';
import { tourRef } from '../tour/tour';

/** Height the HUD occupies below the safe-area top inset. */
export const HUD_HEIGHT = 100;

/**
 * The device status bar is hidden at night, so on notch / Dynamic Island iPhones the
 * 🧠 + battery row sits up in the "ears" beside the cutout (like the real status bar),
 * and only the rest of the HUD goes below the safe area.
 */
const EARS_TOP = 14;
const STATUS_H = 26;
const hasEars = (topInset: number) => topInset >= 44;
/** Where post content can start (bottom of the HUD). */
export const hudBottom = (topInset: number) => (hasEars(topInset) ? Math.max(topInset, EARS_TOP + STATUS_H + 2) - 2 + (HUD_HEIGHT - 4 - STATUS_H) : topInset + HUD_HEIGHT);

/** Sleep stages, one per quarter of the bar. */
const SLEEP_FACES: IconName[] = ['faceAwake', 'faceTired', 'faceSleepy', 'faceAsleep'];
export const sleepFace = (pct: number) => SLEEP_FACES[Math.min(3, Math.floor(pct / 25))];

/** The game's battery: bigger than the real iOS one, coloured, with the % inside. */
function Battery({ pct }: { pct: number }) {
  const p = Math.max(0, Math.min(100, pct));
  const fill = p <= 20 ? '#ff4d4d' : p <= 50 ? '#ffc93c' : '#3ddc84';
  return (
    <View style={styles.batteryRow} ref={tourRef("hud-battery")} testID="hud-battery">
      <View style={styles.batteryBody}>
        <View style={[styles.batteryFill, { width: `${p * 0.92}%`, backgroundColor: fill }]} />
        <Text style={styles.batteryPct}>{Math.round(p)}%</Text>
      </View>
      <View style={styles.batteryCap} />
    </View>
  );
}

interface Props {
  night: NightState;
  topInset: number;
  onOpenItems: () => void;
  tab: NightTab;
  friendsCount: number;
  followingCount: number;
  onSleep: () => void;
  /** 🧠 you'd get for going to sleep right now */
  sleepBonus?: number;
  /** tonight's target is met: going to sleep is allowed */
  canSleep?: boolean;
  /** opens / closes the active-effects dropdown */
  onActive: () => void;
  activeOpen?: boolean;
  /** the HUD's real height (status bar, sleep bar, tabs and the banner row): posts start below it */
  onHeight?: (h: number) => void;
  appsCount: number;
  onTab: (tab: NightTab) => void;
  /** your friends, shown as story avatars under the tabs (drag to reorder) */
  friends?: string[];
  friendSlots?: number;
  onReorderFriends?: (order: string[]) => void;
  /** Use the item at this bag index (from the items bar) */
  onUseItem?: (index: number) => void;
  /** Sell from the bar (dragged onto SELL), and what they sell for */
  onSellItem?: (index: number) => void;
  onSellFriend?: (id: string) => void;
  itemValue?: (key: string) => number;
  friendValue?: (id: string) => number;
  /** A feed item's pick is open: everything but the friends / items bar is blocked (and items can only be sold) */
  pickOpen?: boolean;
  /** bento layout: the 'what's active' banner lives in the post's bento instead */
  hideBanner?: boolean;
}

export function Hud({ night, topInset, onOpenItems, tab, onTab, friendsCount, followingCount, appsCount, onSleep, onActive, activeOpen = false, onHeight, sleepBonus = 0, canSleep = true, friends, friendSlots = 5, onReorderFriends, onUseItem, onSellItem, onSellFriend, itemValue, friendValue, pickOpen = false, hideBanner = false }: Props) {
  const met = night.earned >= night.target;
  const batteryPct = (night.battery / night.batteryMax) * 100;
  return (
    <View style={[styles.wrap, { paddingTop: hasEars(topInset) ? EARS_TOP : topInset + 4 }]} pointerEvents="box-none" onLayout={(e) => onHeight?.(e.nativeEvent.layout.height)}>
      {/* Phone-style status bar: dopamine left, battery right (pulled in from the rounded corners) */}
      <View style={[styles.statusRow, hasEars(topInset) && { paddingHorizontal: 14 }]} pointerEvents="none">
        {/* 🧠 dopamine / target */}
        <View style={styles.leftRow}>
          <View style={styles.earnedRow} ref={tourRef("hud-earned")} testID="hud-earned">
            <Brain size={19} />
            <Text style={styles.earned}>{short(night.earned)}</Text>
          </View>
          <IconText style={[styles.target, met && styles.targetMet]} testID="hud-target">
            / {short(night.target)}
            {met ? ' ✓' : ''}
          </IconText>
        </View>
        {getBalance().features.battery && <Battery pct={batteryPct} />}
      </View>

      {hasEars(topInset) && <View style={{ height: Math.max(0, topInset - EARS_TOP - STATUS_H - 2) }} />}

      {/* Sleepiness: 4 stages (awake · tired · sleepy · asleep) */}
      <View style={[styles.sleepRow, pickOpen && styles.blocked]} pointerEvents={pickOpen ? 'none' : 'box-none'} ref={tourRef("hud-sleep")} testID="hud-sleep">
        <View style={styles.sleepIconBox}>
          <Icon name="zzz" size={18} color="#fff" />
        </View>
        {/* the face rides the end of the fill, so it shows how sleepy you are right where the bar is */}
        <View style={styles.sleepTrackWrap}>
          <View style={styles.sleepTrack}>
            <View style={[styles.sleepFill, { width: `${night.sleepiness}%` }]} />
            {[25, 50, 75].map((q) => (
              <View key={q} style={[styles.sleepTick, { left: `${q}%` }, night.sleepiness >= q && styles.sleepTickPassed]} />
            ))}
          </View>
          <View pointerEvents="none" style={[styles.sleepFace, { left: `${Math.min(100, Math.max(0, night.sleepiness))}%` }]} testID="hud-sleep-face">
            <Icon name={sleepFace(night.sleepiness)} size={18} color="#fff" />
          </View>
        </View>
        {/* Go to sleep (asks first), only with the goSleep feature on (balance → features) */}
        {/* only once tonight's target is met (before that, sleeping would just end the run) */}
        {getBalance().features.goSleep && (
          <Pressable onPress={onSleep} disabled={!canSleep} hitSlop={8} style={[styles.sleepBtn, !canSleep && styles.sleepBtnOff]} ref={tourRef("go-to-sleep")} testID="go-to-sleep">
            <IconText style={styles.sleepBtnText}>{`Sleep: +${sleepBonus} 🧠`}</IconText>
          </Pressable>
        )}
      </View>

      {/* Instagram-style tabs */}
      <View style={[styles.tabs, pickOpen && styles.blocked]} pointerEvents={pickOpen ? 'none' : 'box-none'}>
        <Pressable onPress={() => onTab('foryou')} hitSlop={8} testID="tab-foryou">
          <Text style={[styles.tab, tab === 'foryou' && styles.tabActive]}>DoomScroll</Text>
        </Pressable>
        <Pressable onPress={() => onTab('friends')} disabled={friendsCount === 0} hitSlop={8} testID="tab-friends">
          <View style={[styles.friendsTab, friendsCount === 0 && styles.tabOff]}>
            <Text style={[styles.tab, tab === 'friends' && styles.tabActive]}>Friends</Text>
            <View style={styles.countBadge}>
              <Text style={styles.countText}>{friendsCount}</Text>
            </View>
          </View>
        </Pressable>
        {/* Following: only with the Follow feature on (balance → features) */}
        {getBalance().features.follow && (
          <Pressable onPress={() => onTab('following')} disabled={followingCount === 0} hitSlop={8} testID="tab-following">
            <View style={[styles.friendsTab, followingCount === 0 && styles.tabOff]}>
              <Text style={[styles.tab, tab === 'following' && styles.tabActive]}>Following</Text>
              <View style={styles.countBadge}>
                <Text style={styles.countText}>{followingCount}</Text>
              </View>
            </View>
          </Pressable>
        )}
        {/* (apps are off for now) */}
        {APPS_ENABLED && (
        <Pressable onPress={() => onTab('apps')} disabled={appsCount === 0} hitSlop={8} testID="tab-apps">
            <View style={[styles.friendsTab, appsCount === 0 && styles.tabOff]}>
              <Text style={[styles.tab, tab === 'apps' && styles.tabActive]}>Apps</Text>
              <View style={styles.countBadge}>
                <Text style={styles.countText}>{appsCount}</Text>
              </View>
            </View>
          </Pressable>
        )}
      </View>

      {/* your friends as story avatars (tap: their card; drag: reorder) */}
      {/* (no friends yet: the bar still holds their places, as dashed rings) */}
      {/* friends, or items: a switch slides between them (FriendsItemsBar) */}
      {!!friends && (
        <FriendsItemsBar
          friends={friends}
          slots={friendSlots}
          onReorder={(o) => onReorderFriends?.(o)}
          items={night.items}
          itemSlots={getBalance().items.slots}
          onUseItem={(i) => onUseItem?.(i)}
          onSellItem={(i) => onSellItem?.(i)}
          onSellFriend={(id) => onSellFriend?.(id)}
          itemValue={(k) => itemValue?.(k) ?? 0}
          friendValue={(id) => friendValue?.(id) ?? 0}
          canUse={!pickOpen}
        />
      )}

      {/* What's active this week / tonight: a full-width banner right above the effects box (tap = dropdown) */}
      {!hideBanner && (
        <View style={[styles.chips, pickOpen && styles.blocked]} pointerEvents={pickOpen ? 'none' : 'box-none'}>
          <ActiveBanner night={night} open={activeOpen} onToggle={onActive} />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  // blocked while a feed item's pick is open (only the friends / items bar works)
  blocked: { opacity: 0.35 },
  exit: { position: 'absolute', right: 0, top: 0, bottom: 0, justifyContent: 'center', paddingHorizontal: 4 },
  exitText: { color: 'rgba(255,255,255,0.7)', fontWeight: '900', fontSize: 16 },
  wrap: { position: 'absolute', top: 0, left: 0, right: 0, paddingHorizontal: 18 },
  statusRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', height: 26 },
  leftRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  earnedRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  target: { color: 'rgba(255,255,255,0.75)', fontWeight: '800', fontSize: 14 },
  targetMet: { color: '#3ddc84' },
  earned: { color: colors.dopamine, fontWeight: '900', fontSize: 16, fontVariant: ['tabular-nums'] },
  batteryRow: { flexDirection: 'row', alignItems: 'center' },
  batteryBody: { width: 54, height: 24, borderRadius: 7, borderWidth: 2, borderColor: 'rgba(255,255,255,0.9)', padding: 2, backgroundColor: 'rgba(0,0,0,0.35)', justifyContent: 'center' },
  batteryFill: { position: 'absolute', left: 2, top: 2, bottom: 2, borderRadius: 4 },
  batteryPct: { color: '#fff', fontWeight: '900', fontSize: 12, textAlign: 'center', fontVariant: ['tabular-nums'], textShadowColor: 'rgba(0,0,0,0.85)', textShadowRadius: 3, textShadowOffset: { width: 0, height: 1 } },
  batteryCap: { width: 3, height: 9, borderTopRightRadius: 2, borderBottomRightRadius: 2, backgroundColor: 'rgba(255,255,255,0.9)', marginLeft: 1 },
  sleepRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 6 },
  sleepIconBox: { width: 20, alignItems: 'center' },
  sleepBtn: { marginLeft: 6, paddingHorizontal: 10, height: 26, borderRadius: 13, backgroundColor: '#7c5cff', borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.85)', alignItems: 'center', justifyContent: 'center', shadowColor: '#000', shadowOpacity: 0.35, shadowRadius: 4, shadowOffset: { width: 0, height: 2 } },
  sleepBtnText: { color: '#fff', fontWeight: '900', fontSize: 12 },
  sleepBtnOff: { opacity: 0.4 },
  sleepIcon: { fontSize: 15, width: 20, textAlign: 'center' },
  sleepTrackWrap: { flex: 1, height: 22, justifyContent: 'center', marginHorizontal: 9 },
  sleepFace: { position: 'absolute', top: 0, width: 22, height: 22, marginLeft: -11, borderRadius: 11, backgroundColor: '#2b3561', alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderColor: colors.sleep },
  sleepTrack: { height: 7, borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.15)', overflow: 'hidden' },
  sleepTick: { position: 'absolute', top: 0, bottom: 0, width: 2, marginLeft: -1, backgroundColor: 'rgba(0,0,0,0.45)' },
  sleepTickPassed: { backgroundColor: 'rgba(255,255,255,0.55)' },
  sleepFill: { height: '100%', backgroundColor: colors.sleep },
  tabs: { flexDirection: 'row', justifyContent: 'center', gap: 12, marginTop: 6 },
  tab: { color: 'rgba(255,255,255,0.6)', fontSize: 14.5, fontWeight: '800', textShadowColor: 'rgba(0,0,0,0.5)', textShadowRadius: 3 },
  friendsTab: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  countBadge: { minWidth: 18, height: 18, borderRadius: 9, backgroundColor: 'rgba(255,255,255,0.25)', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
  countText: { color: '#fff', fontWeight: '900', fontSize: 11 },
  tabOff: { opacity: 0.4 },
  tabActive: { color: '#fff', textDecorationLine: 'underline' },
  chips: { marginTop: 6, minHeight: 28, zIndex: 10, marginHorizontal: -6 },
  activeChip: { backgroundColor: 'rgba(124,92,255,0.85)', borderRadius: 12, paddingHorizontal: 8, height: 26, justifyContent: 'center' },
  bossChip: { backgroundColor: 'rgba(229,57,53,0.85)', borderRadius: 12, paddingHorizontal: 8, height: 26, justifyContent: 'center' },
});
