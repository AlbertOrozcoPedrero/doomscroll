/**
 * After the shop, before the posts: the round you're in. Its three targets, one under the other in the order you scroll
 * them, the boss last with what it does. The ones behind you are stamped DONE or SKIP; the next one is lit up, with Skip
 * and what it pays (the one after it says what its Skip will pay; a boss can't be skipped). Behind it all, that night's
 * girl (or boy, as in your feed). Skip gives its reward and stays here, on the next one; Start scrolling goes on to the posts.
 */
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FONT, INK } from '../components/AnimeText';
import { BossPic } from '../components/BossPic';
import { RichText } from '../components/Chips';
import { CloutCount } from '../components/CountUp';
import { FEED_ICON, FeedSheet } from '../components/DeckCards';
import { Brain, Clout } from '../components/Icons';
import { Pic } from '../components/Pic';
import { GIRL_ART, PICS } from '../components/postArt.generated';
import { S, sticker, StickerButton } from '../components/Sticker';
import { BOSS_COLOR } from '../components/Tip';
import { bossText } from '../game/bosses';
import { feedPic } from '../game/characters';
import { ctxFromSave, nightTarget } from '../game/engine';
import { giftGirl, giftSelfie } from '../game/giftShop';
import { shownPic } from '../game/postArt';
import { BOSS_MAP, bossFor, describeBuff, NIGHTS_PER_ROUND, roundOf, SkipReward, skipRewardFor } from '../game/run';
import { SaveData } from '../game/types';

const ANIMATE = process.env.NODE_ENV !== 'test';
/** the page scrolls in first, then last night's stamp comes down */
const STAMP_WAIT = 480;

/** That night's picture: one of its girl's (or her boy's, as your feed setting says) */
export function roundPic(save: Pick<SaveData, 'seed' | 'day' | 'feed'>): number | undefined {
  const girl = giftGirl(save).id;
  const i = giftSelfie(save, GIRL_ART[girl]?.length ?? 0);
  return i < 0 ? undefined : PICS[shownPic(feedPic(`${girl}-${i + 1}`, save.feed))];
}

/** What a skip pays, short: +4 👑, or what you get the next night */
function SkipPay({ reward }: { reward: SkipReward }) {
  if (reward.kind === 'clout')
    return (
      <View style={styles.pay}>
        <Text style={styles.payText}>+{reward.amount}</Text>
        <Clout size={14} />
      </View>
    );
  return <RichText text={reward.kind === 'category' ? `[type:${reward.type}] +1` : describeBuff(reward.buff)} size={12} color={S.gold} center />;
}

const STAMP = { played: { text: 'DONE', color: '#ff3d7f' }, skipped: { text: 'SKIP', color: '#4fd1ff' } } as const;
/** `wait`: it comes down, after this long; null: it was there */
function Stamp({ how, wait, testID }: { how: keyof typeof STAMP; wait: number | null; testID: string }) {
  const v = useRef(new Animated.Value(ANIMATE && wait !== null ? 0 : 1)).current;
  useEffect(() => {
    if (!ANIMATE || wait === null) return;
    const a = Animated.sequence([Animated.delay(wait), Animated.timing(v, { toValue: 1, duration: 200, easing: Easing.in(Easing.cubic), useNativeDriver: true })]);
    a.start();
    return () => a.stop();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const { text, color } = STAMP[how];
  return (
    <Animated.View style={[styles.stamp, { borderColor: color, opacity: v.interpolate({ inputRange: [0, 0.3, 1], outputRange: [0, 1, 1] }), transform: [{ rotate: '-10deg' }, { scale: v.interpolate({ inputRange: [0, 1], outputRange: [3.4, 1] }) }] }]} testID={testID}>
      <Text style={[styles.stampText, { color }]}>{text}</Text>
    </Animated.View>
  );
}

function Target({ save, day, onSkip, stampWait }: { save: SaveData; day: number; onSkip: () => void; stampWait: number }) {
  const now = day === save.day;
  const rec = day < save.day ? (save.history[day - 1] ?? 'played') : undefined;
  const boss = bossFor(save, day);
  const banned = boss && now ? ctxFromSave(save).b.tonight?.banned : undefined;
  const reward = boss || rec ? null : skipRewardFor(save, day);
  return (
    <View style={[styles.target, { backgroundColor: boss ? BOSS_COLOR[BOSS_MAP[boss].tier] : S.dark }, now ? styles.now : styles.notNow]} testID={now ? 'round-now' : `round-day-${day}`}>
      <View style={[styles.line, !!rec && { opacity: 0.45 }]}>
        <Brain size={now ? 34 : 24} />
        <Text style={[styles.num, now && styles.numNow]} testID={`round-target-${day}`}>{nightTarget(save, day).toLocaleString('en-US')}</Text>
        <View style={{ flex: 1 }} />
        {boss && (
          <>
            <Text style={styles.bossName} numberOfLines={1}>{BOSS_MAP[boss].name}</Text>
            <View style={styles.bossPic}><BossPic id={boss} size={now ? 46 : 38} /></View>
          </>
        )}
        {reward && now && (
          <StickerButton kind="light" size="s" onPress={onSkip} accessibilityLabel="Skip" testID="skip-night">
            <Text style={styles.skipText}>Skip</Text>
            <View style={styles.payBox} testID="skip-pay"><SkipPay reward={reward} /></View>
          </StickerButton>
        )}
        {reward && !now && (
          <View style={styles.later} testID={`skip-later-${day}`}>
            <Text style={styles.laterText}>Skip</Text>
            <SkipPay reward={reward} />
          </View>
        )}
      </View>
      {boss && <RichText text={bossText(boss, banned)} size={13} color="#fff" />}
      {rec && <Stamp how={rec} wait={day === save.day - 1 ? stampWait : null} testID={`round-stamp-${day}`} />}
    </View>
  );
}

export function RoundScreen({ save, onPlay, onSkip }: { save: SaveData; onPlay: () => void; onSkip: () => void }) {
  const insets = useSafeAreaInsets();
  const { height: H } = useWindowDimensions();
  const [feedOpen, setFeedOpen] = useState(false);
  // (the stamp of a night you skip here comes down at once)
  const [came] = useState(save.day);
  const start = (roundOf(save.day) - 1) * NIGHTS_PER_ROUND + 1;
  const pic = roundPic(save);
  return (
    <View style={styles.root} testID="round-screen">
      {pic !== undefined && <Pic source={pic} style={styles.pic} testID="round-pic" />}
      <LinearGradient colors={['rgba(19,11,42,0)', 'rgba(19,11,42,0.8)', S.night[2]]} locations={[0, 0.45, 1]} style={[styles.fade, { height: H * 0.75 }]} pointerEvents="none" />
      <View style={[styles.clout, { top: insets.top + 12 }]}>
        <Clout size={18} />
        <CloutCount value={save.clout} color={S.gold} style={styles.cloutText} testID="round-clout" />
      </View>

      <View style={[styles.body, { paddingBottom: insets.bottom + 14 }]}>
        {/* what the next posts already have (from a skip) */}
        {save.nextNightBuffs.length > 0 && (
          <View style={styles.buffs} testID="round-buffs">
            {save.nextNightBuffs.map((bf, i) => (
              <View key={i} style={styles.buff}>
                <RichText text={describeBuff(bf)} size={13} color="#fff" />
              </View>
            ))}
          </View>
        )}
        {Array.from({ length: NIGHTS_PER_ROUND }, (_, i) => start + i).map((d) => (
          <Target key={d} save={save} day={d} onSkip={onSkip} stampWait={save.day === came ? STAMP_WAIT : 0} />
        ))}
        <View style={styles.foot}>
          <StickerButton kind="dark" icon={FEED_ICON} onPress={() => setFeedOpen(true)} accessibilityLabel="Your feed" testID="round-feed" />
          <StickerButton label="Start scrolling" onPress={onPlay} style={{ flex: 1 }} testID="play-night" />
        </View>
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
  clout: { ...sticker, position: 'absolute', right: 18, flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: S.box, borderRadius: 15, paddingHorizontal: 12, paddingVertical: 4 },
  cloutText: { color: S.gold, fontFamily: FONT.heavy, fontSize: 18, fontVariant: ['tabular-nums'] },
  body: { flex: 1, justifyContent: 'flex-end', gap: 13, paddingHorizontal: 18 },

  buffs: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  buff: { backgroundColor: 'rgba(19,11,42,0.8)', borderWidth: 1.5, borderColor: S.gold, borderRadius: 14, paddingHorizontal: 11, paddingVertical: 5 },

  target: { ...sticker, borderRadius: 17, paddingHorizontal: 14, justifyContent: 'center', gap: 2 },
  now: { minHeight: 68, paddingVertical: 8 },
  notNow: { minHeight: 48, marginHorizontal: 12, paddingVertical: 5, borderColor: 'rgba(255,255,255,0.55)' },
  line: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  num: { color: '#fff', fontFamily: FONT.black, fontSize: 20, lineHeight: 26, fontVariant: ['tabular-nums'] },
  numNow: { color: S.gold, fontSize: 32, lineHeight: 40 },
  bossName: { color: '#fff', fontFamily: FONT.black, fontSize: 16, lineHeight: 21, flexShrink: 1 },
  bossPic: { borderRadius: 26, borderWidth: 2.5, borderColor: '#fff' },

  skipText: { color: INK, fontFamily: FONT.black, fontSize: 15 },
  payBox: { backgroundColor: S.box, borderRadius: 9, paddingHorizontal: 7, paddingVertical: 2 },
  pay: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  payText: { color: S.gold, fontFamily: FONT.heavy, fontSize: 14 },
  later: { flexDirection: 'row', alignItems: 'center', gap: 6, opacity: 0.7 },
  laterText: { color: '#fff', fontFamily: FONT.heavy, fontSize: 13 },

  stamp: { position: 'absolute', right: 16, borderWidth: 2.5, borderRadius: 7, paddingHorizontal: 8, paddingVertical: 1, backgroundColor: 'rgba(19,11,42,0.88)' },
  stampText: { fontFamily: FONT.black, fontSize: 17, lineHeight: 23, letterSpacing: 1 },
  foot: { flexDirection: 'row', gap: 12, marginTop: 3 },
});
