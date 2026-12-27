/**
 * What the batch you just beat paid, and what your friends did after it, as phone notifications over the top of the shop:
 * they drop in one after another and go away by themselves, or with a tap.
 */
import { ReactNode, useEffect, useRef, useState } from 'react';
import { Animated, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FRIEND_MAP, friendHandle } from '../game/friends';
import { HAND_NAMES } from '../game/hands';
import { OBJECT_MAP, objectLabel } from '../game/objects';
import { NightResult, SaveData } from '../game/types';
import { FONT, INK } from './AnimeText';
import { IconText } from './Icons';
import { ItemPic } from './ItemPic';

const ANIMATE = process.env.NODE_ENV !== 'test';
/** how long after each other they come in, and how long they stay once they're all there */
const EACH = 260;
const STAY = 3200;

interface Note { key: string; title: string; text: string; icon?: ReactNode }

export function notesOf(save: SaveData, r: Pick<NightResult, 'boss'>): Note[] {
  const pay = save.lastPayout;
  if (!pay) return [];
  const parts = [
    `${r.boss ? 'Boss' : 'Target'} +${pay.night}`, pay.likes > 0 && `Hands left +${pay.likes}`, pay.interest > 0 && `Interest +${pay.interest}`,
    pay.seals > 0 && `#motivation +${pay.seals}`, !!pay.filters && `Filters +${pay.filters}`, !!pay.friends && `Friends +${pay.friends}`,
  ].filter(Boolean);
  const f = pay.found;
  return [
    { key: 'pay', title: `+${pay.total} 👑`, text: parts.join(' · ') },
    ...(f ? [{ key: 'found', title: friendHandle(FRIEND_MAP[f.friend]), text: f.clout ? `Dug up, but you had no room: +${f.clout} 👑` : 'Dug up a Rare friend: now in your bar', icon: <ItemPic id={f.friend} size={38} /> }] : []),
    ...(pay.news ?? []).map((n, i) => ({
      key: `news-${i}`,
      title: friendHandle(FRIEND_MAP[n.friend]),
      text: n.left ? 'Unfollowed you' : n.post ? `Put a copy of a ${n.post} post in your feed` : n.object ? `Brought you ${objectLabel(OBJECT_MAP[n.object])}` : `${HAND_NAMES[n.level!]} gained a level`,
      icon: <ItemPic id={n.friend} size={38} />,
    })),
  ];
}

export function ShopNotes({ save, result }: { save: SaveData; result: NightResult }) {
  const insets = useSafeAreaInsets();
  // (as the batch left it: what you do in the shop doesn't change them)
  const [notes] = useState(() => notesOf(save, result));
  const [gone, setGone] = useState(false);
  const vs = useRef(notes.map(() => new Animated.Value(ANIMATE ? 0 : 1))).current;
  const leave = useRef(() => {});
  leave.current = () => {
    if (!ANIMATE) return setGone(true);
    Animated.parallel(vs.map((v) => Animated.timing(v, { toValue: 0, duration: 220, useNativeDriver: true }))).start(() => setGone(true));
  };
  useEffect(() => {
    if (!ANIMATE) return;
    const a = Animated.stagger(EACH, vs.map((v) => Animated.spring(v, { toValue: 1, friction: 8, tension: 90, useNativeDriver: true })));
    a.start();
    const t = setTimeout(() => leave.current(), vs.length * EACH + STAY);
    return () => {
      a.stop();
      clearTimeout(t);
    };
  }, [vs]);
  if (gone || !notes.length) return null;
  return (
    <View style={[styles.wrap, { top: insets.top + 8 }]} pointerEvents="box-none" testID="shop-notes">
      {notes.map((n, i) => (
        <Animated.View key={n.key} style={{ opacity: vs[i].interpolate({ inputRange: [0, 0.4], outputRange: [0, 1], extrapolate: 'clamp' }), transform: [{ translateY: vs[i].interpolate({ inputRange: [0, 1], outputRange: [-90, 0] }) }] }}>
          <Pressable style={styles.note} onPress={() => leave.current()} testID={`note-${n.key}`}>
            {n.icon}
            <View style={{ flex: 1 }}>
              <IconText style={styles.title}>{n.title}</IconText>
              <IconText style={styles.text}>{n.text}</IconText>
            </View>
          </Pressable>
        </Animated.View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 14, right: 14, gap: 10, zIndex: 40 },
  note: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: '#fff', borderRadius: 17, paddingHorizontal: 14, paddingVertical: 8, boxShadow: `0px 0px 0px 2.5px ${INK}, 0px 4px 0px 1px ${INK}` },
  title: { color: INK, fontFamily: FONT.black, fontSize: 18, lineHeight: 25 },
  text: { color: '#5b5270', fontFamily: FONT.heavy, fontSize: 13, lineHeight: 18 },
});
