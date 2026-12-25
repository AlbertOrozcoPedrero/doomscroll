/**
 * The morning after a night you passed: your phone's lock screen, with what the night paid as its notifications, and who
 * you play as cheering. Unlock: on to the shop.
 */
import { ReactNode, useEffect, useRef } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { characterOf } from '../game/characters';
import { FRIEND_MAP, friendHandle } from '../game/friends';
import { giftGirl, giftUnread } from '../game/giftShop';
import { HAND_NAMES } from '../game/hands';
import { NightResult, SaveData } from '../game/types';
import { fmt, short } from '../theme';
import { FONT, INK, OutlinedText } from './AnimeText';
import { Chibi } from './Character';
import { Face } from './GirlFace';
import { IconText } from './Icons';
import { ItemPic } from './ItemPic';
import { Backdrop, S, StickerButton } from './Sticker';

const DAWN = ['#ffb36b', '#ff7d9c', '#7c4fd0'] as const;

/** When the first notification comes in, and how long after it each next one (ms) */
const FIRST = 350;
const EACH = 480;

/** A notification: it drops in from above when its turn comes (`at`), with a little bounce. Its place is kept, so the others don't move. */
function Note({ at, title, text, hot, icon, testID }: { at: number; title: string; text: string; hot?: boolean; icon?: ReactNode; testID?: string }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const a = Animated.sequence([Animated.delay(FIRST + at * EACH), Animated.spring(v, { toValue: 1, friction: 6, tension: 90, useNativeDriver: true })]);
    a.start();
    const t = setTimeout(() => void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {}), FIRST + at * EACH);
    return () => {
      a.stop();
      clearTimeout(t);
    };
  }, [v, at]);
  const drop = { opacity: v.interpolate({ inputRange: [0, 0.35], outputRange: [0, 1], extrapolate: 'clamp' }), transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [-46, 0] }) }, { scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.8, 1] }) }] };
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

export function LockScreen({ save, result, onUnlock }: { save: SaveData; result: NightResult; onUnlock: () => void }) {
  const insets = useSafeAreaInsets();
  const pay = save.lastPayout;
  const lines = pay
    ? [
        `${result.boss ? 'Boss night' : 'Night'} +${pay.night}`,
        pay.likes > 0 && `Hands left +${pay.likes}`,
        pay.interest > 0 && `Interest +${pay.interest}`,
        pay.seals > 0 && `#motivation +${pay.seals}`,
        !!pay.filters && `Filters +${pay.filters}`,
        !!pay.friends && `Friends +${pay.friends}`,
      ].filter(Boolean)
    : [];
  const hands = result.hands ?? [];
  const best = hands.reduce<(typeof hands)[number] | null>((a, h) => (!a || h.total > a.total ? h : a), null);
  const girl = giftGirl(save);
  const found = pay?.found;
  const notes = [
    { hot: true, title: `${fmt(result.total)} 🧠`, text: `Target ${short(result.target)} reached`, testID: 'lock-total' },
    pay && { title: `👑 +${pay.total} clout`, text: lines.join(' · '), testID: 'lock-clout' },
    best && { title: `${hands.length} ${hands.length === 1 ? 'hand' : 'hands'}`, text: `Best: ${HAND_NAMES[best.id]}, ${short(best.total)} 🧠`, testID: 'lock-hands' },
    found && { title: friendHandle(FRIEND_MAP[found.friend]), text: found.clout ? `Dug up, but you had no room: +${found.clout} 👑` : 'Dug up a Rare friend: now in your bar', icon: <ItemPic id={found.friend} size={38} />, testID: 'lock-found' },
    giftUnread(save) > 0 && { title: girl.handle, text: 'New message', icon: <Face who={girl.id} size={38} />, testID: 'lock-message' },
  ].filter((x) => !!x);
  return (
    <View style={StyleSheet.absoluteFill} testID="lock-screen">
      <Backdrop colors={DAWN} />
      <View style={[styles.clock, { paddingTop: insets.top + 28 }]}>
        <OutlinedText style={styles.time} stroke={4}>7:42</OutlinedText>
        <OutlinedText style={styles.hello}>Good morning</OutlinedText>
      </View>
      <View style={styles.notes}>
        {notes.map((x, i) => (
          <Note key={x.testID} at={i} {...x} />
        ))}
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
