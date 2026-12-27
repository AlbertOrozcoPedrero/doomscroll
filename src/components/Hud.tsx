import { useEffect, useRef } from 'react';
import { Animated, StyleSheet, Text, View } from 'react-native';
import { Brain, Clout, IconText } from './Icons';
import { CloutCount } from './CountUp';
import { LoadoutBar } from './LoadoutBar';
import { useCloutPlace } from '../state/fx';
import { HandFacts, moveFriend } from '../game/friends';
import { moveObject } from '../game/objects';
import { useRunStore } from '../state/runStore';
import { OutlinedText } from './AnimeText';
import { NightState, SaveData } from '../game/types';
import { colors, short } from '../theme';

/** Height the HUD occupies below the safe-area top inset. */
export const HUD_HEIGHT = 72;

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

interface Props {
  /** your friends (friends.ts ids), in bar order */
  friends?: string[];
  /** how often each growing friend grew, tonight's growth in */
  grown?: Record<string, number>;
  /** your run, and how the night is going: what your friends and objects are worth right now */
  save?: SaveData;
  facts?: () => HandFacts;
  /** a friend was dragged to another slot (default: the run's save takes the new order) */
  onMoveFriend?: (from: number, to: number) => void;
  /** your objects (objects.ts ids), in the bar after your friends; tapping one offers to use it on the post on screen */
  objects?: string[];
  /** how many fit in the bar (missing: the usual) */
  friendSlots?: number;
  objectSlots?: number;
  /** why an object can't be used on the post on screen (null = it can) */
  objectWhy?: (id: string) => string | null;
  onUseObject?: (index: number) => void;
  /** what an object sells for (dragged onto Sell: the run's save sells it) */
  objectSellValue?: (id: string) => number;
  /** your clout (held since the shop); what the night has paid so far shows next to it */
  clout?: number;
  night: NightState;
  /** a boss has switched off this many friends, from the end of the bar */
  friendsOff?: number;
  topInset: number;
  /** the HUD's real height (status bar, your bar): posts start below it */
  onHeight?: (h: number) => void;
  /** clout tonight has paid, to show (what's still flying in isn't counted yet); default: all of it */
  gained?: number;
  /** 🧠 to show (hands still flying in aren't counted yet); default night.earned */
  earnedShown?: number;
  /** bumps when a hand's total lands in the counter (it pulses) */
  pulse?: number;
  /** the dopamine counter's view (the scoring moment's total flies into it) */
  earnedRef?: React.RefObject<React.ComponentRef<typeof View> | null>;
  /** the bar (friends and objects): Clickbait's shuffle leaves it lit, over its dim */
  loadoutRef?: React.RefObject<React.ComponentRef<typeof View> | null>;
}


/** Clout the night has paid so far (#motivation likes, filters): banked when it ends */
export const tonightClout = (n: NightState) => (n.sealBank ?? 0) + (n.filterClout ?? 0);

/** Moves a friend in the run's save (the night picks the new order up from the save: it fires left to right) */
const moveInRun = (from: number, to: number) => useRunStore.getState().apply((s) => moveFriend(s, from, to));
const moveObjectInRun = (from: number, to: number) => useRunStore.getState().apply((s) => moveObject(s, from, to));
const sellInRun = (i: number) => useRunStore.getState().sellObject(i);

export function Hud({ night, gained = tonightClout(night), friends, grown, save, facts, onMoveFriend = moveInRun, objects, friendSlots, objectSlots, friendsOff, objectWhy, onUseObject, objectSellValue, clout, topInset, onHeight, earnedShown, pulse = 0, earnedRef, loadoutRef }: Props) {
  const earned = earnedShown ?? night.earned;
  const met = earned >= night.target;
  const bump = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!pulse) return;
    bump.setValue(0);
    Animated.timing(bump, { toValue: 1, duration: 380, useNativeDriver: true }).start();
  }, [pulse, bump]);
  const cloutRef = useCloutPlace();
  const bumpScale = bump.interpolate({ inputRange: [0, 0.3, 1], outputRange: [1, 1.35, 1] });
  return (
    <View style={[styles.wrap, { paddingTop: hasEars(topInset) ? EARS_TOP : topInset + 4 }]} pointerEvents="box-none" onLayout={(e) => onHeight?.(e.nativeEvent.layout.height)}>
      {/* Phone-style status bar: dopamine on the left (pulled in from the rounded corners) */}
      <View style={[styles.statusRow, hasEars(topInset) && { paddingHorizontal: 14 }]} pointerEvents="none">
        {/* 🧠 dopamine / target */}
        <View style={styles.leftRow}>
          <Animated.View style={[styles.earnedRow, { transform: [{ scale: bumpScale }] }]} testID="hud-earned" ref={earnedRef} collapsable={false}>
            <Brain size={19} />
            <OutlinedText style={styles.earned} stroke={2}>{short(earned)}</OutlinedText>
          </Animated.View>
          <IconText style={[styles.target, met && styles.targetMet]} testID="hud-target">
            / {short(night.target)}
            {met ? ' ✓' : ''}
          </IconText>
        </View>
        {/* 👑 your clout, and what tonight has paid so far (#motivation likes, Sparkle / Gold Hour) */}
        {clout !== undefined && (
          <View style={styles.cloutRow} testID="hud-clout" ref={cloutRef} collapsable={false}>
            <Clout size={17} />
            <CloutCount value={clout} color={colors.gold} style={styles.clout} />
            {gained > 0 && (
              <Text style={styles.cloutGain} testID="hud-clout-tonight">
                +{gained}
              </Text>
            )}
          </View>
        )}
      </View>

      {hasEars(topInset) && <View style={{ height: Math.max(0, topInset - EARS_TOP - STATUS_H - 2) }} />}

      {/* your bar (where the title was): friends, then objects, in one line, as in the shop. Tap one: what it
          does (an object: Use on this post); drag one to move it, an object also onto Sell or Use */}
      <View style={styles.loadout} pointerEvents="box-none" ref={loadoutRef} collapsable={false}>
        <LoadoutBar where="night" friends={friends} grown={grown} save={save} facts={facts} objects={objects} friendSlots={friendSlots} objectSlots={objectSlots} friendsOff={friendsOff} onMoveFriend={onMoveFriend} onMoveObject={moveObjectInRun} objectWhy={objectWhy} onUseObject={onUseObject} onSellObject={sellInRun} objectSellValue={objectSellValue} />
      </View>

    </View>
  );
}

const styles = StyleSheet.create({
  loadout: { marginTop: 8, zIndex: 20 },
  wrap: { position: 'absolute', top: 0, left: 0, right: 0, paddingHorizontal: 18 },
  statusRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', height: 26 },
  leftRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  cloutRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  clout: { color: colors.gold, fontWeight: '900', fontSize: 16, fontVariant: ['tabular-nums'] },
  cloutGain: { color: colors.gold, fontWeight: '800', fontSize: 13, opacity: 0.85 },
  earnedRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  target: { color: 'rgba(255,255,255,0.75)', fontWeight: '800', fontSize: 14 },
  targetMet: { color: '#3ddc84' },
  earned: { color: colors.dopamine, fontSize: 18, fontVariant: ['tabular-nums'] },
  chips: { marginTop: 6, minHeight: 28, zIndex: 10, marginHorizontal: -6 },
});
