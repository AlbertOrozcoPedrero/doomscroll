/**
 * A dark web pack opening, over its screen (ObjectPackScreen): the chat on offer fills the screen, its padlock opens with a
 * glitch, its objects come in as messages and drop into their places in the fan as the chat goes. Fast on purpose (Albert,
 * 2026-12-31: a slow one, every time, and nobody buys them): about a second, and a tap skips what's left of it.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { haptic } from '../haptics';
import { tr } from '../i18n';
import { FONT } from './AnimeText';
import type { BoxOpenProps } from './BoxOpen';
import { CARD_W } from './FriendShop';
import { NAME_H, ObjectFace } from './PackObject';
import { DARK, Deal, DEAL_H, dealWords, Hood, Lock, ScanLines } from './PackOffer';
import { Pressable } from './Pressable';

const GROW_MS = 190;
const GLITCH_MS = 170;
const POP_MS = 130;
/** each message comes this much after the one before */
const APART_MS = 45;
/** they're all there: this long to see them */
const HOLD_MS = 130;
const DROP_MS = 300;
const DROP_APART_MS = 28;

const PAD = 16;
const GAP = 7;
/** a message's edge round its object */
const ROOM = 6;
const BAR_H = 66;
const LOCK = 120;
/** the glitch's bars: how far down, how tall, how far off to a side, their colour */
const BARS = [[0.24, 5, 0, DARK.text], [0.36, 10, -22, DARK.pink], [0.45, 17, 28, DARK.blue], [0.54, 7, -34, DARK.text], [0.66, 22, 16, DARK.pink]] as const;

const go = (v: Animated.Value, toValue: number, duration: number, easing: (k: number) => number) => Animated.timing(v, { toValue, duration, easing, useNativeDriver: true });

export function DealOpen({ count, from, objects, cardW, to, ready, onOut, onLand, onDone }: BoxOpenProps) {
  const { width: W, height: H } = useWindowDimensions();
  const top = useSafeAreaInsets().top;
  const [grow, glitch, leave] = useMemo(() => [0, 0, 0].map((v) => new Animated.Value(v)), []);
  const pops = useMemo(() => objects.map(() => new Animated.Value(0)), []); // eslint-disable-line react-hooks/exhaustive-deps
  const drops = useMemo(() => objects.map(() => new Animated.Value(0)), []); // eslint-disable-line react-hooks/exhaustive-deps
  const [open, setOpen] = useState(false);
  const [there, setThere] = useState<number[]>([]);
  const state = useRef({ alive: true, out: false, landed: new Set<number>() }).current;
  const cb = useRef({ onOut, onLand, onDone });
  cb.current = { onOut, onLand, onDone };
  const out = () => {
    if (state.out) return;
    state.out = true;
    cb.current.onOut();
  };
  const land = (i: number) => {
    if (state.landed.has(i)) return;
    state.landed.add(i);
    setThere([...state.landed]);
    cb.current.onLand(i);
  };
  useEffect(() => {
    state.alive = true;
    const run = (a: Animated.CompositeAnimation) => new Promise<void>((next) => a.start(({ finished }) => finished && state.alive && next()));
    void (async () => {
      await run(go(grow, 1, GROW_MS, Easing.out(Easing.cubic)));
      await ready;
      if (!state.alive) return;
      setOpen(true);
      haptic('lift', null);
      await run(go(glitch, 1, GLITCH_MS, Easing.linear));
      await run(Animated.stagger(APART_MS, pops.map((v) => go(v, 1, POP_MS, Easing.out(Easing.back(1.8))))));
      await run(Animated.delay(HOLD_MS));
      out();
      go(leave, 1, DROP_MS * 0.8, Easing.in(Easing.quad)).start();
      await Promise.all(drops.map((v, i) => run(Animated.sequence([Animated.delay(i * DROP_APART_MS), go(v, 1, DROP_MS, Easing.linear)])).then(() => {
        haptic('select', 'card');
        land(i);
      })));
      cb.current.onDone();
    })();
    return () => {
      state.alive = false;
      [grow, glitch, leave, ...pops, ...drops].forEach((v) => v.stopAnimation());
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  /** a tap: it's all in its place at once */
  const skip = () => {
    if (!state.alive) return;
    state.alive = false;
    out();
    objects.forEach((_, i) => land(i));
    cb.current.onDone();
  };

  // the objects, three in a row, as pictures in a chat
  const across = Math.min(cardW, (W - PAD * 2 - GAP * 2) / 3 - ROOM * 2);
  const cell = { w: across + ROOM * 2, h: (across / cardW) * (cardW + NAME_H) + ROOM * 2 };
  const first = top + BAR_H + 18 + 46;
  const spot = (i: number) => ({ x: PAD + (i % 3) * (cell.w + GAP), y: first + Math.floor(i / 3) * (cell.h + GAP) });
  const cardH = cardW + NAME_H;

  const between = (a: number, b: number) => grow.interpolate({ inputRange: [0, 1], outputRange: [a, b] });
  const place = [{ translateX: between(from.x - W / 2, 0) }, { translateY: between(from.y - H / 2, 0) }];
  const jumps = (by: number) => glitch.interpolate({ inputRange: [0, 0.2, 0.21, 0.5, 0.51, 0.8, 0.81, 1], outputRange: [by, by, -by * 0.7, -by * 0.7, by * 0.4, by * 0.4, 0, 0] });
  const seen = glitch.interpolate({ inputRange: [0, 0.01, 0.8, 0.81], outputRange: [0, 1, 1, 0], extrapolate: 'clamp' });
  const lock = { position: 'absolute' as const, left: W / 2 - LOCK / 2, top: H * 0.4 - LOCK * 0.575 };
  return (
    <Pressable haptic={null} sound={null} onPress={skip} style={[StyleSheet.absoluteFill, { zIndex: 20 }]} accessibilityLabel={tr('Skip')} testID="deal-open">
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: DARK.bg, overflow: 'hidden', opacity: Animated.multiply(grow.interpolate({ inputRange: [0, 0.35], outputRange: [0, 1], extrapolate: 'clamp' }), Animated.subtract(1, leave)), transform: [...place, { scaleX: between(CARD_W / W, 1) }, { scaleY: between(DEAL_H / H, 1) }] }]}>
        <ScanLines />
        <View style={[styles.bar, { height: top + BAR_H, paddingTop: top }]}>
          <Hood size={46} />
          <Text style={styles.name}>{tr('Unknown')}</Text>
          <Lock size={24} open={open} />
        </View>
        <View style={styles.says}><Text style={styles.text}>{dealWords(count)}</Text></View>
        {objects.map((_, i) => (
          <Animated.View key={i} style={[styles.message, { left: spot(i).x, top: spot(i).y, width: cell.w, height: cell.h, opacity: pops[i].interpolate({ inputRange: [0, 0.3], outputRange: [0, 1], extrapolate: 'clamp' }), transform: [{ scale: pops[i].interpolate({ inputRange: [0, 1], outputRange: [0.6, 1] }) }] }]} />
        ))}
        {/* its padlock, big, until it's open */}
        <Animated.View style={[StyleSheet.absoluteFill, { opacity: glitch.interpolate({ inputRange: [0, 0.8, 1], outputRange: [1, 1, 0] }) }]}>
          {([[DARK.pink, -7], [DARK.blue, 7]] as const).map(([color, by]) => <Animated.View key={color} style={[lock, { opacity: seen, transform: [{ translateX: jumps(by) }] }]}><Lock size={LOCK} open={open} color={color} /></Animated.View>)}
          <View style={lock}><Lock size={LOCK} open={open} /></View>
          {BARS.map(([y, h, x, color]) => <Animated.View key={y} style={{ position: 'absolute', left: 0, width: W, top: y * H, height: h, backgroundColor: color, opacity: Animated.multiply(seen, 0.55), transform: [{ translateX: jumps(x) }] }} />)}
        </Animated.View>
      </Animated.View>
      {/* the offer itself, as it starts to grow */}
      <Animated.View pointerEvents="none" style={{ position: 'absolute', left: W / 2 - CARD_W / 2, top: H / 2 - DEAL_H / 2, opacity: grow.interpolate({ inputRange: [0, 0.4], outputRange: [1, 0], extrapolate: 'clamp' }), transform: [...place, { scale: between(1, 2) }] }}>
        <Deal count={count} />
      </Animated.View>
      {objects.map((id, i) => {
        if (there.includes(i)) return null;
        const s = { x: spot(i).x + cell.w / 2, y: spot(i).y + cell.h / 2 };
        const at = Array.from({ length: 11 }, (_, k) => k / 10);
        const along = (a: number, b: number, ease: (k: number) => number) => drops[i].interpolate({ inputRange: at, outputRange: at.map((k) => a + (b - a) * ease(k)) });
        return (
          <Animated.View
            key={i}
            pointerEvents="none"
            testID="deal-object"
            style={{
              position: 'absolute', left: -cardW / 2, top: -cardH / 2, width: cardW, height: cardH,
              opacity: pops[i].interpolate({ inputRange: [0, 0.3], outputRange: [0, 1], extrapolate: 'clamp' }),
              transform: [
                { translateX: along(s.x, to[i].x, Easing.inOut(Easing.quad)) },
                { translateY: along(s.y, to[i].y, Easing.inOut(Easing.back(1.1))) },
                { rotate: drops[i].interpolate({ inputRange: [0, 1], outputRange: ['0deg', `${to[i].turn}deg`] }) },
                { scale: Animated.multiply(pops[i].interpolate({ inputRange: [0, 1], outputRange: [0.6, 1] }), along(across / cardW, 1, Easing.linear)) },
              ],
            }}
          >
            <ObjectFace id={id} width={cardW} />
          </Animated.View>
        );
      })}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 18, backgroundColor: DARK.bar, borderBottomWidth: 2, borderBottomColor: DARK.line },
  name: { flex: 1, color: '#fff', fontFamily: FONT.black, fontSize: 19, lineHeight: 25 },
  says: { alignSelf: 'flex-start', marginTop: 18, marginLeft: PAD, borderWidth: 1.5, borderColor: DARK.text, borderRadius: 15, borderBottomLeftRadius: 4, backgroundColor: DARK.bar, paddingHorizontal: 13, paddingVertical: 6 },
  text: { color: DARK.text, fontFamily: FONT.black, fontSize: 16, lineHeight: 21 },
  message: { position: 'absolute', borderWidth: 1.5, borderColor: DARK.text, borderRadius: 19, borderBottomLeftRadius: 5, backgroundColor: DARK.bar },
});
