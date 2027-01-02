import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';
import { CloutSpot, EARS_TOP, hasEars, STATUS_H, STATUS_PAD, statusTop } from './CloutSpot';
import { Brain } from './Icons';
import { LoadoutBar } from './LoadoutBar';
import { HandFacts } from '../game/friends';
import { useGuideSpot } from '../state/guide';
import { useRunStore } from '../state/runStore';
import { FONT, OutlinedText } from './AnimeText';
import { S } from './Sticker';
import { NightState, SaveData } from '../game/types';
import { bigTotal, colors } from '../theme';

/** Height the HUD occupies below the safe-area top inset. */
export const HUD_HEIGHT = 72;

/** the target's bar: next to your clout, or on a line of its own under the camera (phones with a notch or an island) */
const TARGET_H = 26;

/** Where post content can start (bottom of the HUD). */
export const hudBottom = (topInset: number) => (hasEars(topInset) ? Math.max(topInset, EARS_TOP + STATUS_H + 2) - 2 + TARGET_H + (HUD_HEIGHT - 4 - STATUS_H) : topInset + HUD_HEIGHT);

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
  /** the friends you can ask for something (LoadoutBar) */
  asksLeft?: (id: string) => number;
  askWhy?: (id: string) => string | null;
  onAsk?: (index: number) => unknown;
  /** what an object sells for (dragged onto Sell: the run's save sells it) */
  objectSellValue?: (id: string) => number;
  /** your clout (held since the shop); what the night has paid so far shows next to it */
  clout?: number;
  night: NightState;
  /** your bar enlarged, and how far it is on its way there (LoadoutBar) */
  big?: boolean;
  grow?: Animated.Value;
  /** a boss has switched off this many friends, from the end of the bar */
  friendsOff?: number;
  topInset: number;
  /** the HUD's real height (status bar, target, your bar): posts start below it */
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


/** Clout the night has paid so far that isn't in yours yet (filters): banked when it ends. #motivation's goes straight in */
export const tonightClout = (n: NightState) => n.filterClout ?? 0;

/** Moves a friend in the run's save (the night picks the new order up from the save: it fires left to right) */
const moveInRun = (from: number, to: number) => useRunStore.getState().moveFriend(from, to);
const moveObjectInRun = (from: number, to: number) => useRunStore.getState().moveObject(from, to);
const sellInRun = (i: number) => useRunStore.getState().sellObject(i);

/** how wide these characters are at this size, about: a digit, a separator or a space, the tick */
const wide = (t: string, size: number) => [...t].reduce((w, c) => w + (/\d/.test(c) ? 0.66 : c === '✓' ? 1.05 : 0.36), 0) * size;
/** What the target's numbers shrink by to fit in their bar, always in full: shortened ("1.5k / 1.5k") they'd look met when they aren't */
export function targetFit(earned: string, target: string, bar: number): number {
  const fixed = 17 + 4 + 5; // (the brain and the gaps)
  return bar ? Math.min(1, (bar - 20 - fixed) / (wide(earned, 17) + wide(target, 15))) : 1;
}

export function Hud({ night, gained = tonightClout(night), friends, grown, save, facts, onMoveFriend = moveInRun, objects, friendSlots, objectSlots, friendsOff, big, grow, objectWhy, onUseObject, asksLeft, askWhy, onAsk, objectSellValue, clout, topInset, onHeight, earnedShown, pulse = 0, earnedRef, loadoutRef }: Props) {
  const earned = earnedShown ?? night.earned;
  const met = earned >= night.target;
  const targetRef = useRef<React.ComponentRef<typeof View>>(null);
  useGuideSpot('target', targetRef);
  const bump = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!pulse) return;
    bump.setValue(0);
    Animated.timing(bump, { toValue: 1, duration: 380, useNativeDriver: true }).start();
  }, [pulse, bump]);
  const bumpScale = bump.interpolate({ inputRange: [0, 0.3, 1], outputRange: [1, 1.35, 1] });
  const ears = hasEars(topInset);
  const [barW, setBarW] = useState(0);
  const has = bigTotal(earned);
  const wants = `/ ${bigTotal(night.target)}${met ? ' ✓' : ''}`;
  const fit = targetFit(has, wants, barW);
  // how full the bar is: it slides to the new score when a hit lands
  const part = Math.min(1, Math.max(0, earned / night.target));
  const full = useRef(new Animated.Value(part)).current;
  useEffect(() => {
    const slide = Animated.timing(full, { toValue: part, duration: 500, easing: Easing.out(Easing.cubic), useNativeDriver: true });
    slide.start();
    return () => slide.stop();
  }, [part, full]);
  // 🧠 dopamine / target, in full, on a bar that fills up
  const target = (
    <View style={[styles.bar, met && styles.barMet]} ref={targetRef} collapsable={false} onLayout={(e) => setBarW(e.nativeEvent.layout.width)}>
      {barW > 0 && <Animated.View style={[styles.fill, met && styles.fillMet, { transform: [{ translateX: full.interpolate({ inputRange: [0, 1], outputRange: [-barW, 0] }) }] }]} testID="hud-fill" />}
      <Animated.View style={[styles.earnedRow, { transform: [{ scale: bumpScale }] }]} testID="hud-earned" ref={earnedRef} collapsable={false}>
        <Brain size={17} />
        <OutlinedText style={[styles.earned, { fontSize: 17 * fit }]} stroke={2}>{has}</OutlinedText>
      </Animated.View>
      <Text style={[styles.target, { fontSize: 15 * fit }]} testID="hud-target" numberOfLines={1}>
        {wants}
      </Text>
    </View>
  );
  return (
    <View style={[styles.wrap, { paddingTop: statusTop(topInset) }]} pointerEvents="box-none" onLayout={(e) => onHeight?.(e.nativeEvent.layout.height)}>
      {/* level with the camera (it sits in the middle): your clout, on the right. Phones with no notch have room for the target next to it */}
      <View style={[styles.statusRow, ears && { paddingHorizontal: 14 }]} pointerEvents="none">
        {ears ? <View /> : target}
        {/* 👑 your clout, and what tonight has paid so far (Sparkle, your friends) */}
        {clout !== undefined && (
          <CloutSpot value={clout} gained={gained} testID="hud-clout" />
        )}
      </View>

      {ears && (
        <>
          <View style={{ height: Math.max(0, topInset - EARS_TOP - STATUS_H - 2) }} />
          <View style={styles.targetLine} pointerEvents="none">{target}</View>
        </>
      )}

      {/* your bar (where the title was): friends, then objects, in one line, as in the shop. Tap one: what it
          does (an object: Use on this post); drag one to move it, an object also onto Sell or Use */}
      <View style={styles.loadout} pointerEvents="box-none" ref={loadoutRef} collapsable={false}>
        <LoadoutBar where="night" big={big} grow={grow} friends={friends} grown={grown} save={save} facts={facts} objects={objects} friendSlots={friendSlots} objectSlots={objectSlots} friendsOff={friendsOff} onMoveFriend={onMoveFriend} onMoveObject={moveObjectInRun} objectWhy={objectWhy} onUseObject={onUseObject} asksLeft={asksLeft} askWhy={askWhy} onAsk={onAsk} onSellObject={sellInRun} objectSellValue={objectSellValue} />
      </View>

    </View>
  );
}

const styles = StyleSheet.create({
  loadout: { marginTop: 8, zIndex: 20 },
  wrap: { position: 'absolute', top: 0, left: 0, right: 0, paddingHorizontal: STATUS_PAD },
  statusRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', height: STATUS_H, gap: 10 },
  targetLine: { flexDirection: 'row' },
  bar: { flex: 1, height: TARGET_H, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, borderRadius: TARGET_H / 2, borderWidth: 2, borderColor: '#fff', backgroundColor: S.box, overflow: 'hidden' },
  barMet: { borderColor: '#3ddc84' },
  fill: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: '#d6336c' },
  fillMet: { backgroundColor: '#1f9d57' },
  earnedRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  target: { color: '#fff', fontFamily: FONT.heavy, fontSize: 15, includeFontPadding: false, fontVariant: ['tabular-nums'] },
  earned: { color: colors.dopamine, fontSize: 17, fontVariant: ['tabular-nums'] },
});
