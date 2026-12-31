/**
 * An Algorithm pack opening, over its screen (ObjectPackScreen): your algorithm's settings on offer fill the screen, a slider
 * for each kind of hit. One after another they pull back, light up and shoot to the end with a pop, then drop into the hits'
 * rows, which flash, as the pack's objects come up into the fan. As fast as the dark web's (DealOpen): about a second, and a tap skips what's left of it.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { HAND_NAMES } from '../game/hands';
import type { SaveData } from '../game/types';
import { haptic } from '../haptics';
import { tr } from '../i18n';
import { HIT_WORD } from '../theme';
import { FONT, INK } from './AnimeText';
import type { BoxOpenProps } from './BoxOpen';
import { CARD_W } from './FriendShop';
import { HAND_LIST, HandLevel, LEVEL_ROW } from './HandLevels';
import { NAME_H, ObjectFace } from './PackObject';
import { TUNE, TUNE_H, TuneIcon, Tuner } from './PackOffer';
import { Pressable } from './Pressable';

const GROW_MS = 190;
const SLIDE_MS = 260;
/** each slider goes this much after the one before */
const APART_MS = 32;
const SHRINK_MS = 250;
const SHRINK_APART_MS = 18;
/** a knob's pop at the end, and a row's flash as it lands */
const POP_MS = 180;
const RISE_MS = 300;
const RISE_APART_MS = 35;

const PAD = 16;
const BAR_H = 66;
const ROW_H = 40;
const KNOB = 26;
/** how far along each slider starts */
const START = [0.44, 0.3, 0.5, 0.24, 0.66, 0.38];

/** a slider's way: back a little first, then all the way (0 → 1) */
const BACK = 0.28;
const AT = Array.from({ length: 21 }, (_, k) => k / 20);
const way = (start: number) => AT.map((t) => (t < BACK ? start - 0.13 * Math.sin(((t / BACK) * Math.PI) / 2) : start - 0.13 + (1.13 - start) * (1 - (1 - (t - BACK) / (1 - BACK)) ** 3)));

const go = (v: Animated.Value, toValue: number, duration: number, easing: (k: number) => number) => Animated.timing(v, { toValue, duration, easing, useNativeDriver: true });

export function TuneOpen({ save, count, from, objects, cardW, to, area, ready, onOut, onLand, onDone }: BoxOpenProps & { save: SaveData }) {
  const { width: W, height: H } = useWindowDimensions();
  const top = useSafeAreaInsets().top;
  const [grow, leave] = useMemo(() => [0, 0].map((v) => new Animated.Value(v)), []);
  const slides = useMemo(() => HAND_LIST.map(() => new Animated.Value(0)), []);
  const pops = useMemo(() => HAND_LIST.map(() => new Animated.Value(0)), []);
  const drops = useMemo(() => HAND_LIST.map(() => new Animated.Value(0)), []);
  const flashes = useMemo(() => HAND_LIST.map(() => new Animated.Value(0)), []);
  const rises = useMemo(() => objects.map(() => new Animated.Value(0)), []); // eslint-disable-line react-hooks/exhaustive-deps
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
      haptic('lift', null);
      await Promise.all(slides.map((v, i) => run(Animated.sequence([Animated.delay(i * APART_MS), go(v, 1, SLIDE_MS, Easing.linear)])).then(() => {
        haptic('over', null);
        go(pops[i], 1, POP_MS, Easing.out(Easing.quad)).start();
      })));
      out();
      await Promise.all([
        run(go(leave, 1, SHRINK_MS, Easing.inOut(Easing.quad))),
        ...drops.map((v, i) => run(Animated.sequence([Animated.delay(i * SHRINK_APART_MS), go(v, 1, SHRINK_MS, Easing.inOut(Easing.cubic))])).then(() => run(go(flashes[i], 1, POP_MS, Easing.out(Easing.quad))))),
        ...rises.map((v, i) => run(Animated.sequence([Animated.delay(i * RISE_APART_MS), go(v, 1, RISE_MS, Easing.out(Easing.back(1.2)))])).then(() => {
          haptic('select', 'card');
          land(i);
        })),
      ]);
      cb.current.onDone();
    })();
    return () => {
      state.alive = false;
      [grow, leave, ...slides, ...pops, ...drops, ...flashes, ...rises].forEach((v) => v.stopAnimation());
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

  const w = W - PAD * 2;
  const first = top + BAR_H + 20;
  const apart = Math.min(112, (H - first - 24) / HAND_LIST.length);
  const cardH = cardW + NAME_H;
  const between = (a: number, b: number) => grow.interpolate({ inputRange: [0, 1], outputRange: [a, b] });
  const place = [{ translateX: between(from.x - W / 2, 0) }, { translateY: between(from.y - H / 2, 0) }];
  const full = [...place, { scaleX: between(CARD_W / W, 1) }, { scaleY: between(TUNE_H / H, 1) }];
  const seen = grow.interpolate({ inputRange: [0, 0.35], outputRange: [0, 1], extrapolate: 'clamp' });
  const fades = (v: Animated.Value, end: number) => v.interpolate({ inputRange: [0, end], outputRange: [1, 0], extrapolate: 'clamp' });
  return (
    <Pressable haptic={null} sound={null} onPress={skip} style={[StyleSheet.absoluteFill, { zIndex: 20 }]} accessibilityLabel={tr('Skip')} testID="tune-open">
      <Animated.View style={[StyleSheet.absoluteFill, { opacity: seen, transform: full }]}>
        <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: TUNE.bg, opacity: fades(leave, 1) }]}>
          <View style={[styles.bar, { height: top + BAR_H, paddingTop: top }]}>
            <TuneIcon size={32} />
            <Text style={styles.title}>{tr('Algorithm')}</Text>
          </View>
        </Animated.View>
        {/* each hit: its name and its slider, which end as its row (HandLevel) */}
        {HAND_LIST.map((id, i) => {
          const y = first + i * apart;
          const rowY = i * LEVEL_ROW;
          // (a short phone's list doesn't show them all: those just go)
          const shows = !!area && rowY + ROW_H <= area.h + 1;
          const x = (k: number) => (w - KNOB) * k;
          const along = slides[i].interpolate({ inputRange: AT, outputRange: way(START[i]).map(x) });
          const lit = slides[i].interpolate({ inputRange: [0, BACK, 0.6], outputRange: [0, 0, 1], extrapolate: 'clamp' });
          const drop = drops[i];
          return (
            <Animated.View key={id} testID={`tune-${id}`} style={{ position: 'absolute', left: PAD, top: y, width: w, height: ROW_H, opacity: shows ? 1 : fades(drop, 0.6), transform: [{ translateY: drop.interpolate({ inputRange: [0, 1], outputRange: [0, shows ? area.y + rowY - y : 0] }) }] }}>
              <Animated.View style={{ opacity: drop }}><HandLevel save={save} id={id} /></Animated.View>
              <Animated.View style={[StyleSheet.absoluteFill, styles.flash, { opacity: flashes[i].interpolate({ inputRange: [0, 0.01, 1], outputRange: [0, 0.6, 0] }) }]} />
              <Text style={styles.name}>{HAND_NAMES[id]}</Text>
              <Animated.View style={[styles.slider, { width: w, opacity: fades(drop, 0.6), transform: [{ translateY: drop.interpolate({ inputRange: [0, 1], outputRange: [0, -KNOB] }) }, { scaleY: fades(drop, 1) }] }]}>
                <View style={styles.track}>
                  <Animated.View style={[styles.fill, { width: w, backgroundColor: TUNE.off, transform: [{ translateX: Animated.add(along, KNOB / 2 - w) }] }]} />
                  <Animated.View style={[styles.fill, { width: w, backgroundColor: TUNE.on, opacity: lit, transform: [{ translateX: Animated.add(along, KNOB / 2 - w) }] }]} />
                </View>
                {/* the pop: a ring out of the knob */}
                <Animated.View style={[styles.ring, { left: x(1), opacity: pops[i].interpolate({ inputRange: [0, 0.01, 1], outputRange: [0, 1, 0] }), transform: [{ scale: pops[i].interpolate({ inputRange: [0, 1], outputRange: [0.9, 2.1] }) }] }]} />
                <Animated.View style={[styles.knob, { transform: [{ translateX: along }, { scale: pops[i].interpolate({ inputRange: [0, 0.3, 1], outputRange: [1, 1.35, 1] }) }] }]}>
                  <Animated.View style={[StyleSheet.absoluteFill, { borderRadius: KNOB, backgroundColor: '#fff', opacity: lit }]} />
                </Animated.View>
              </Animated.View>
            </Animated.View>
          );
        })}
      </Animated.View>
      {/* the offer itself, as it starts to grow */}
      <Animated.View pointerEvents="none" style={{ position: 'absolute', left: W / 2 - CARD_W / 2, top: H / 2 - TUNE_H / 2, opacity: grow.interpolate({ inputRange: [0, 0.4], outputRange: [1, 0], extrapolate: 'clamp' }), transform: [...place, { scale: between(1, 2) }] }}>
        <Tuner count={count} />
      </Animated.View>
      {objects.map((id, i) => there.includes(i) ? null : (
        <Animated.View
          key={i}
          pointerEvents="none"
          testID="tune-object"
          style={{
            position: 'absolute', left: to[i].x - cardW / 2, top: to[i].y - cardH / 2, width: cardW, height: cardH,
            transform: [{ translateY: rises[i].interpolate({ inputRange: [0, 1], outputRange: [H - to[i].y + cardH, 0] }) }, { rotate: `${to[i].turn}deg` }],
          }}
        >
          <ObjectFace id={id} width={cardW} />
        </Animated.View>
      ))}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 18, backgroundColor: TUNE.bar },
  title: { flex: 1, color: '#fff', fontFamily: FONT.black, fontSize: 19, lineHeight: 25 },
  flash: { borderRadius: 12, backgroundColor: '#fff' },
  // (where its row has it: HandLevel)
  name: { position: 'absolute', left: 16, top: 0, height: ROW_H, lineHeight: ROW_H, color: HIT_WORD, fontFamily: FONT.black, fontSize: 15 },
  slider: { position: 'absolute', left: 0, top: ROW_H - 2, height: KNOB, justifyContent: 'center' },
  track: { height: 12, borderRadius: 6, backgroundColor: TUNE.track, overflow: 'hidden' },
  fill: { position: 'absolute', left: 0, top: 0, height: 12, borderRadius: 6 },
  ring: { position: 'absolute', top: 0, width: KNOB, height: KNOB, borderRadius: KNOB / 2, borderWidth: 3, borderColor: '#a8f0ff' },
  knob: { position: 'absolute', left: 0, top: 0, width: KNOB, height: KNOB, borderRadius: KNOB / 2, borderWidth: 2.5, borderColor: INK, backgroundColor: TUNE.offKnob },
});
