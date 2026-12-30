/**
 * After the shop, before the posts: the round you're in. Its three targets, one under the other in the order you scroll
 * them, the boss last with what it does. The ones behind you are stamped DONE; the next one is lit up. Behind it all, a
 * random picture. Start scrolling goes on to the posts.
 */
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FONT } from '../components/AnimeText';
import { BossPic } from '../components/BossPic';
import { RichText } from '../components/Chips';
import { CloutSpot, STATUS_PAD, StatusRow, statusTop } from '../components/CloutSpot';
import { FEED_ICON, FeedSheet } from '../components/DeckCards';
import { Brain } from '../components/Icons';
import { Pic } from '../components/Pic';
import { randomPic } from '../components/randomPic';
import { lets } from '../state/guide';
import { GuideSpot } from '../components/GuideSpot';
import { RunMenuButton } from '../components/RunMenu';
import { S, sticker, StickerButton } from '../components/Sticker';
import { BOSS_COLOR } from '../components/Tip';
import { bossText } from '../game/bosses';
import { ctxFromSave, nightTarget } from '../game/engine';
import { BOSS_MAP, bossFor, isBossNight, NIGHTS_PER_ROUND, roundOf } from '../game/run';
import { sound } from '../sound';
import { SaveData } from '../game/types';
import { byLang, tr } from '../i18n';

const ANIMATE = process.env.NODE_ENV !== 'test';
/** the page scrolls in first, then last night's stamp comes down */
const STAMP_WAIT = 480;

const DONE = '#ff3d7f';
/** `wait`: it comes down, after this long; null: it was there */
function Stamp({ wait, testID }: { wait: number | null; testID: string }) {
  const v = useRef(new Animated.Value(ANIMATE && wait !== null ? 0 : 1)).current;
  useEffect(() => {
    if (!ANIMATE || wait === null) return;
    const a = Animated.sequence([Animated.delay(wait), Animated.timing(v, { toValue: 1, duration: 200, easing: Easing.in(Easing.cubic), useNativeDriver: true })]);
    a.start();
    return () => a.stop();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Animated.View style={[styles.stamp, { opacity: v.interpolate({ inputRange: [0, 0.3, 1], outputRange: [0, 1, 1] }), transform: [{ rotate: '-10deg' }, { scale: v.interpolate({ inputRange: [0, 1], outputRange: [3.4, 1] }) }] }]} testID={testID}>
      <Text style={styles.stampText}>{tr('DONE')}</Text>
    </Animated.View>
  );
}

/** One of a round's targets, as this run has them (How to play too) */
export function RoundTarget({ save, day }: { save: SaveData; day: number }) {
  const now = day === save.day;
  const done = day < save.day;
  const boss = bossFor(save, day);
  const banned = boss && now ? ctxFromSave(save).b.tonight?.banned : undefined;
  return (
    <View style={[styles.target, { backgroundColor: boss ? BOSS_COLOR[BOSS_MAP[boss].tier] : S.dark }, now ? styles.now : styles.notNow]} testID={now ? 'round-now' : `round-day-${day}`}>
      <View style={[styles.line, done && { opacity: 0.45 }]}>
        <Brain size={now ? 34 : 24} />
        <Text style={[styles.num, now && styles.numNow]} testID={`round-target-${day}`}>{nightTarget(save, day).toLocaleString(byLang('en-US', 'es-ES'))}</Text>
        <View style={{ flex: 1 }} />
        {boss && (
          <>
            <Text style={styles.bossName} numberOfLines={1}>{BOSS_MAP[boss].name}</Text>
            <View style={styles.bossPic}><BossPic id={boss} size={now ? 46 : 38} /></View>
          </>
        )}
      </View>
      {boss && <RichText text={bossText(boss, banned)} size={13} color="#fff" />}
      {done && <Stamp wait={day === save.day - 1 ? STAMP_WAIT : null} testID={`round-stamp-${day}`} />}
    </View>
  );
}

export function RoundScreen({ save, onPlay }: { save: SaveData; onPlay: () => void }) {
  const insets = useSafeAreaInsets();
  const { height: H } = useWindowDimensions();
  const [feedOpen, setFeedOpen] = useState(false);
  const boss = isBossNight(save.day);
  useEffect(() => {
    if (boss) sound('boss');
  }, [boss]);
  const start = (roundOf(save.day) - 1) * NIGHTS_PER_ROUND + 1;
  return (
    <View style={styles.root} testID="round-screen">
      <Pic source={randomPic(save, 'round')} style={styles.pic} testID="round-pic" />
      <LinearGradient colors={['rgba(19,11,42,0.75)', 'rgba(19,11,42,0)']} style={styles.topShade} pointerEvents="none" />
      <LinearGradient colors={['rgba(19,11,42,0)', 'rgba(19,11,42,0.8)', S.night[2]]} locations={[0, 0.45, 1]} style={[styles.fade, { height: H * 0.75 }]} pointerEvents="none" />
      <View style={[styles.top, { top: statusTop(insets.top) }]}>
        <StatusRow topInset={insets.top}>
          <RunMenuButton save={save} />
          <CloutSpot value={save.clout} />
        </StatusRow>
      </View>

      {/* (it reaches the top: the menu button under it still takes its touches) */}
      <View pointerEvents="box-none" style={[styles.body, { paddingBottom: insets.bottom + 14 }]}>
        <GuideSpot id="start" style={styles.round}>
        {Array.from({ length: NIGHTS_PER_ROUND }, (_, i) => start + i).map((d) => (
          <RoundTarget key={d} save={save} day={d} />
        ))}
        <View style={styles.foot}>
          <StickerButton kind="dark" icon={FEED_ICON} onPress={() => lets('other') && setFeedOpen(true)} accessibilityLabel={tr('Your feed')} testID="round-feed" />
          <StickerButton label={tr('Start scrolling')} onPress={onPlay} style={{ flex: 1 }} testID="play-night" />
        </View>
        </GuideSpot>
      </View>
      <FeedSheet visible={feedOpen} onClose={() => setFeedOpen(false)} deck={save.deck ?? []} save={save} testID="round-deck" />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: S.night[2] },
  // (a little up: the targets are over its lower half)
  pic: { position: 'absolute', top: '-10%', left: 0, width: '100%', height: '100%' },
  fade: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  topShade: { position: 'absolute', top: 0, left: 0, right: 0, height: 110 },
  top: { position: 'absolute', left: STATUS_PAD, right: STATUS_PAD },
  body: { flex: 1, justifyContent: 'flex-end', paddingHorizontal: 18 },
  round: { gap: 13 },

  target: { ...sticker, borderRadius: 17, paddingHorizontal: 14, justifyContent: 'center', gap: 2 },
  now: { minHeight: 68, paddingVertical: 8 },
  notNow: { minHeight: 48, marginHorizontal: 12, paddingVertical: 5, borderColor: 'rgba(255,255,255,0.55)' },
  line: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  num: { color: '#fff', fontFamily: FONT.black, fontSize: 20, lineHeight: 26, fontVariant: ['tabular-nums'] },
  numNow: { color: S.gold, fontSize: 32, lineHeight: 40 },
  bossName: { color: '#fff', fontFamily: FONT.black, fontSize: 16, lineHeight: 21, flexShrink: 1 },
  bossPic: { borderRadius: 26, borderWidth: 2.5, borderColor: '#fff' },

  stamp: { position: 'absolute', right: 16, borderWidth: 2.5, borderColor: DONE, borderRadius: 7, paddingHorizontal: 8, paddingVertical: 1, backgroundColor: 'rgba(19,11,42,0.88)' },
  stampText: { color: DONE, fontFamily: FONT.black, fontSize: 17, lineHeight: 23, letterSpacing: 1 },
  foot: { flexDirection: 'row', gap: 12, marginTop: 3 },
});
