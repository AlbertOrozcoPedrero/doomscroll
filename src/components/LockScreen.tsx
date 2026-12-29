/**
 * The morning after a night you passed: your phone's lock screen, with the target you reached and what the night paid in clout (the
 * night, the likes left, the interest) coming in one by one as its notifications, and who you play as cheering. Unlock: on to the shop.
 */
import { ReactNode, useEffect, useRef } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { characterOf } from '../game/characters';
import { likesLeftText } from '../game/engine';
import { runBalance } from '../game/locations';
import { FRIEND_MAP, friendHandle, friendOf } from '../game/friends';
import { HAND_NAMES } from '../game/hands';
import { OBJECT_MAP, objectLabel } from '../game/objects';
import { NightResult, SaveData } from '../game/types';
import { fmt, short } from '../theme';
import { FONT, INK, OutlinedText } from './AnimeText';
import { Chibi } from './Character';
import { IconText } from './Icons';
import { ItemPic } from './ItemPic';
import { Backdrop, S, StickerButton } from './Sticker';

const DAWN = ['#ffb36b', '#ff7d9c', '#7c4fd0'] as const;

/** When the first notification comes in once the phone is up, and how long after it each next one (ms) */
const FIRST = 600;
const EACH = 950;

/** A notification: when its turn comes (`at`) it pops in under the ones already there. Its place is kept, so nothing else moves. */
function Note({ at, up, title, text, hot, icon, testID }: { at: number; up: boolean; title: string; text: string; hot?: boolean; icon?: ReactNode; testID?: string }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!up) return;
    const a = Animated.sequence([Animated.delay(FIRST + at * EACH), Animated.spring(v, { toValue: 1, friction: 7, tension: 80, useNativeDriver: true })]);
    a.start();
    const t = setTimeout(() => void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {}), FIRST + at * EACH);
    return () => {
      a.stop();
      clearTimeout(t);
    };
  }, [v, at, up]);
  const drop = { opacity: v.interpolate({ inputRange: [0, 0.35], outputRange: [0, 1], extrapolate: 'clamp' }), transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [-34, 0] }) }, { scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.85, 1] }) }] };
  return (
    <Animated.View style={[styles.note, hot && { backgroundColor: S.gold }, drop]} testID={testID}>
      {icon}
      <View style={{ flex: 1 }}>
        <IconText style={[styles.noteTitle, hot && { fontSize: 32, lineHeight: 42 }]}>{title}</IconText>
        <IconText style={[styles.noteText, hot && { color: INK }]}>{text}</IconText>
      </View>
    </Animated.View>
  );
}

/** `up`: the phone is up in front of you (it's still being picked up: the notifications wait) */
export function LockScreen({ save, result, up, onUnlock }: { save: SaveData; result: NightResult; up: boolean; onUnlock: () => void }) {
  const insets = useSafeAreaInsets();
  const pay = save.lastPayout;
  // what else paid goes with the night's own pay, so the three always add up to what you got
  const extras = pay ? [!!pay.filters && `Filters +${pay.filters}`, !!pay.friends && `Friends +${pay.friends}`].filter(Boolean) : [];
  const found = pay?.found;
  // in the order they come in, top to bottom
  const notes = [
    { hot: true, title: `${fmt(result.total)} 🧠`, text: `Target ${short(result.target)} reached`, testID: 'lock-total' },
    pay && { title: `+${pay.total - pay.likes - pay.interest} 👑`, text: [result.boss ? 'Boss night' : 'Night', ...extras].join(' · '), testID: 'lock-night' },
    pay && { title: `+${pay.likes} 👑`, text: likesLeftText(result, runBalance(save)), testID: 'lock-left' },
    pay && { title: `+${pay.interest} 👑`, text: 'Interest', testID: 'lock-interest' },
    found && { title: friendHandle(FRIEND_MAP[found.friend]), text: found.clout ? `Dug up, but you had no room: +${found.clout} 👑` : 'Dug up a Rare friend: now in your bar', icon: <ItemPic id={found.friend} size={38} />, testID: 'lock-found' },
    ...(pay?.news ?? []).map((n, i) => ({
      title: friendHandle(friendOf(n.friend)),
      text: n.left ? 'Unfollowed you' : n.post ? `Put a copy of a ${n.post} post in your feed` : n.object ? `Brought you ${objectLabel(OBJECT_MAP[n.object])}` : `${HAND_NAMES[n.level!]} gained a level`,
      icon: <ItemPic id={n.friend} size={38} />, testID: `lock-news-${i}`,
    })),
  ].filter((x) => !!x);
  return (
    <View style={StyleSheet.absoluteFill} testID="lock-screen">
      <Backdrop colors={DAWN} />
      <View style={[styles.clock, { paddingTop: insets.top + 28 }]}>
        <OutlinedText style={styles.time} stroke={4}>7:42</OutlinedText>
        <OutlinedText style={styles.hello}>Good morning</OutlinedText>
      </View>
      <View style={styles.notes}>
        {notes.map((x, i) => <Note key={x.testID} at={i} up={up} {...x} />)}
      </View>
      <View style={{ flex: 1 }} />
      <Chibi id={characterOf(save).id} mood="win" height={170} style={styles.chibi} />
      <View style={{ paddingHorizontal: 20, paddingBottom: insets.bottom + 24 }}>
        <StickerButton label="Unlock" onPress={onUnlock} testID="unlock" />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  clock: { alignItems: 'center' },
  time: { color: '#fff', fontSize: 76, lineHeight: 92 },
  hello: { color: '#fff', fontSize: 21, lineHeight: 28 },
  notes: { paddingHorizontal: 20, paddingTop: 24, gap: 12 },
  note: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: '#fff', borderRadius: 17, paddingHorizontal: 14, paddingVertical: 8, boxShadow: `0px 0px 0px 2.5px ${INK}, 0px 4px 0px 1px ${INK}` },
  noteTitle: { color: INK, fontFamily: FONT.black, fontSize: 18, lineHeight: 25 },
  noteText: { color: '#5b5270', fontFamily: FONT.heavy, fontSize: 13, lineHeight: 18 },
  chibi: { alignSelf: 'flex-end', marginRight: 12, marginBottom: 6 },
});
