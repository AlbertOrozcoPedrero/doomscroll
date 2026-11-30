import { useEffect, useRef } from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import { HandTracker } from './HandTracker';
import { getBalance } from '../game/balance';
import { FriendsItemsBar } from './FriendsItemsBar';
import { Brain, Clout, Icon, IconName, IconText } from './Icons';
import { ActiveBanner } from './ActiveEffects';
import { NightState } from '../game/types';
import { colors, short } from '../theme';

export type { NightTab } from '../state/nightStore';
import type { NightTab } from '../state/nightStore';

/** Height the HUD occupies below the safe-area top inset. */
export const HUD_HEIGHT = 100;

/**
 * The device status bar is hidden at night, so on notch / Dynamic Island iPhones the
 * 🧠 row sits up in the "ears" beside the cutout (like the real status bar),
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

interface Props {
  /** your clout (held since the shop); what the night has paid so far shows next to it */
  clout?: number;
  night: NightState;
  topInset: number;
  tab: NightTab;
  friendsCount: number;
  /** opens / closes the active-effects dropdown */
  onActive: () => void;
  activeOpen?: boolean;
  /** the HUD's real height (status bar, sleep bar, tabs and the banner row): posts start below it */
  onHeight?: (h: number) => void;
  onTab: (tab: NightTab) => void;
  /** your friends, shown as story avatars under the tabs (drag to reorder) */
  friends?: string[];
  friendSlots?: number;
  onReorderFriends?: (order: string[]) => void;
  /** Use the item at this bag index (from the items bar) */
  onUseItem?: (index: number) => void;
  /** the friends / items bar's view (the screen measures it to put its drop zones right above it) */
  barRef?: React.RefObject<React.ComponentRef<typeof View> | null>;
  /** A feed item's pick is open: everything but the friends / items bar is blocked (and items can only be sold) */
  pickOpen?: boolean;
  /** bento layout: the 'what's active' banner lives in the post's bento instead */
  hideBanner?: boolean;
  /** 🧠 to show (hands still flying in aren't counted yet); default night.earned */
  earnedShown?: number;
  /** bumps when a hand's total lands in the counter (it pulses) */
  pulse?: number;
  /** post ids that left the chain in a scored hand (the tracker doesn't let them fall) */
  scoredIds?: Set<string>;
  /** the chain tracker's view (the screen measures it: the scoring moment starts there) */
  trackerRef?: React.RefObject<React.ComponentRef<typeof View> | null>;
  /** the dopamine counter's view (the scoring moment's total flies into it) */
  earnedRef?: React.RefObject<React.ComponentRef<typeof View> | null>;
}

const NO_IDS = new Set<string>();

/** Clout the night has paid so far (#motivation likes, filters): banked when it ends */
export const tonightClout = (n: NightState) => (n.sealBank ?? 0) + (n.filterClout ?? 0);

export function Hud({ night, clout, topInset, tab, onTab, friendsCount, onActive, activeOpen = false, onHeight, friends, friendSlots = 5, onReorderFriends, onUseItem, barRef, pickOpen = false, hideBanner = false, earnedShown, pulse = 0, scoredIds = NO_IDS, trackerRef, earnedRef }: Props) {
  const earned = earnedShown ?? night.earned;
  const met = earned >= night.target;
  const bump = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!pulse) return;
    bump.setValue(0);
    Animated.timing(bump, { toValue: 1, duration: 380, useNativeDriver: true }).start();
  }, [pulse, bump]);
  const bumpScale = bump.interpolate({ inputRange: [0, 0.3, 1], outputRange: [1, 1.35, 1] });
  return (
    <View style={[styles.wrap, { paddingTop: hasEars(topInset) ? EARS_TOP : topInset + 4 }]} pointerEvents="box-none" onLayout={(e) => onHeight?.(e.nativeEvent.layout.height)}>
      {/* Phone-style status bar: dopamine on the left (pulled in from the rounded corners) */}
      <View style={[styles.statusRow, hasEars(topInset) && { paddingHorizontal: 14 }]} pointerEvents="none">
        {/* 🧠 dopamine / target */}
        <View style={styles.leftRow}>
          <Animated.View style={[styles.earnedRow, { transform: [{ scale: bumpScale }] }]} testID="hud-earned" ref={earnedRef} collapsable={false}>
            <Brain size={19} />
            <Text style={styles.earned}>{short(earned)}</Text>
          </Animated.View>
          <IconText style={[styles.target, met && styles.targetMet]} testID="hud-target">
            / {short(night.target)}
            {met ? ' ✓' : ''}
          </IconText>
        </View>
        {/* 👑 your clout, and what tonight has paid so far (#motivation likes, Sparkle / Gold Hour) */}
        {clout !== undefined && (
          <View style={styles.cloutRow} testID="hud-clout">
            <Clout size={17} />
            <Text style={styles.clout}>{short(clout)}</Text>
            {tonightClout(night) > 0 && (
              <Text style={styles.cloutGain} testID="hud-clout-tonight">
                +{tonightClout(night)}
              </Text>
            )}
          </View>
        )}
      </View>

      {hasEars(topInset) && <View style={{ height: Math.max(0, topInset - EARS_TOP - STATUS_H - 2) }} />}

      {/* Sleepiness: 4 stages (awake · tired · sleepy · asleep) */}
      <View style={[styles.sleepRow, pickOpen && styles.blocked]} pointerEvents={pickOpen ? 'none' : 'box-none'} testID="hud-sleep">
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
      </View>

      {/* your friends as story avatars (tap: their card; drag: reorder) */}
      {/* (no friends yet: the bar still holds their places, as dashed rings) */}
      {/* friends, or items: a switch slides between them (FriendsItemsBar) */}
      {!!friends && (
        <View ref={barRef} collapsable={false}>
        <FriendsItemsBar
          friends={friends}
          slots={friendSlots}
          onReorder={(o) => onReorderFriends?.(o)}
          items={night.items}
          itemSlots={getBalance().items.slots}
          onUseItem={(i) => onUseItem?.(i)}
          canUse={!pickOpen}
        />
        </View>
      )}

      {/* Seen hands: the chain as it builds (a slim strip under the bar; never over the post) */}
      <View ref={trackerRef} collapsable={false} style={pickOpen && styles.blocked}>
        <HandTracker chain={night.chain ?? {}} scoredIds={scoredIds} />
      </View>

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
  wrap: { position: 'absolute', top: 0, left: 0, right: 0, paddingHorizontal: 18 },
  statusRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', height: 26 },
  leftRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  cloutRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  clout: { color: colors.gold, fontWeight: '900', fontSize: 16, fontVariant: ['tabular-nums'] },
  cloutGain: { color: colors.gold, fontWeight: '800', fontSize: 13, opacity: 0.85 },
  earnedRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  target: { color: 'rgba(255,255,255,0.75)', fontWeight: '800', fontSize: 14 },
  targetMet: { color: '#3ddc84' },
  earned: { color: colors.dopamine, fontWeight: '900', fontSize: 16, fontVariant: ['tabular-nums'] },
  sleepRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 6 },
  sleepIconBox: { width: 20, alignItems: 'center' },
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
});
