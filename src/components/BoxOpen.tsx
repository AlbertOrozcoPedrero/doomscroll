/**
 * An object pack opening, over its screen (ObjectPackScreen): the parcel flies from the shop to the middle and lands, it
 * shakes, its tape rips off and it's open, and its objects jump out of it one after another, white first, over its front and
 * down into their places in the fan. Then the empty box drops away. It's one picture (scripts/offer-art.ts): what comes out
 * is drawn between the open box and its front.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import { haptic } from '../haptics';
import type { Rect } from '../state/fx';
import { CARD_W } from './FriendShop';
import { LiftShadow } from './LiftShadow';
import { PARCEL_FRONT, PARCEL_LINE, PARCEL_OPEN, PARCEL_TAPE, PARCEL_TAPE_AT } from './offerArt.generated';
import { ObjectFace, NAME_H } from './PackObject';
import { Parcel, PARCEL_H } from './PackOffer';
import { Pic } from './Pic';

const FLY_MS = 340;
const SHAKE_MS = 55;
const RIP_MS = 420;
const RISE_MS = 260;
const FALL_MS = 400;
/** each object jumps this much after the one before */
const APART_MS = 120;
/** the box in the middle is this much bigger */
const BIG = 1.35;
/** an object in the box is this much smaller */
const SMALL = 0.5;

const go = (v: Animated.Value, toValue: number, duration: number, easing: (k: number) => number) => Animated.timing(v, { toValue, duration, easing, useNativeDriver: true });

export interface BoxOpenProps {
  count: string;
  /** the middle of the parcel in the shop, and where it opens */
  from: { x: number; y: number };
  middle: { x: number; y: number };
  objects: string[];
  cardW: number;
  /** each one's place in the fan: its middle, and how far it leans */
  to: { x: number; y: number; turn: number }[];
  /** where your hits' rows are (an Algorithm pack: TuneOpen) */
  area?: Rect;
  /** what's in it can be shown (its pictures are there) */
  ready: Promise<unknown>;
  /** the last one is out of the box, which goes */
  onOut: () => void;
  onLand: (index: number) => void;
  onDone: () => void;
}

export function BoxOpen({ count, from, middle, objects, cardW, to, ready, onOut, onLand, onDone }: BoxOpenProps) {
  const [fly, land, shake, rip, jump, leave] = useMemo(() => [0, 0, 0, 0, 0, 0].map((v) => new Animated.Value(v)), []);
  const [open, setOpen] = useState(false);
  const left = useRef(objects.length + 1);
  const cb = useRef({ onOut, onDone });
  cb.current = { onOut, onDone };
  const end = () => (left.current -= 1) === 0 && cb.current.onDone();
  useEffect(() => {
    let alive = true;
    const run = (a: Animated.CompositeAnimation) => new Promise<void>((next) => a.start(({ finished }) => finished && alive && next()));
    void (async () => {
      await run(go(fly, 1, FLY_MS, Easing.linear));
      haptic('drop', null);
      await run(Animated.sequence([go(land, 1, 80, Easing.out(Easing.quad)), go(land, 0, 150, Easing.out(Easing.back(3)))]));
      await ready;
      if (!alive) return;
      await run(Animated.sequence([1, -1, 1, -0.6, 0].map((k) => go(shake, k, SHAKE_MS, Easing.linear))));
      haptic('lift', null);
      setOpen(true);
      go(rip, 1, RIP_MS, Easing.linear).start();
      await run(Animated.delay((objects.length - 1) * APART_MS + RISE_MS));
      cb.current.onOut();
      await run(go(leave, 1, 300, Easing.in(Easing.back(1.6))));
      end();
    })();
    return () => {
      alive = false;
      [fly, land, shake, rip, jump, leave].forEach((v) => v.stopAnimation());
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // it gives with every jump
  useEffect(() => {
    if (!open) return;
    const a = Animated.sequence(objects.flatMap(() => [go(jump, 1, APART_MS * 0.35, Easing.out(Easing.quad)), go(jump, 0, APART_MS * 0.65, Easing.out(Easing.quad))]));
    a.start();
    return () => a.stop();
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  const curve = (a: number, b: number, ease: (k: number) => number) => {
    const at = Array.from({ length: 11 }, (_, k) => k / 10);
    return fly.interpolate({ inputRange: at, outputRange: at.map((k) => a + (b - a) * ease(k)) });
  };
  // (it lands and jumps on its bottom edge)
  const squash = Animated.add(land, Animated.multiply(jump, 0.6));
  const box = {
    position: 'absolute' as const,
    left: -CARD_W / 2,
    top: -PARCEL_H / 2,
    width: CARD_W,
    height: PARCEL_H,
    transformOrigin: 'bottom',
    opacity: leave.interpolate({ inputRange: [0, 0.6, 1], outputRange: [1, 1, 0] }),
    transform: [
      { translateX: curve(from.x, middle.x, Easing.inOut(Easing.cubic)) },
      { translateY: Animated.add(curve(from.y, middle.y + ((BIG - 1) * PARCEL_H) / 2, Easing.inOut(Easing.back(1.4))), leave.interpolate({ inputRange: [0, 1], outputRange: [0, 150] })) },
      { rotate: shake.interpolate({ inputRange: [-1, 1], outputRange: ['-5deg', '5deg'] }) },
      { scale: Animated.multiply(curve(1, BIG, Easing.out(Easing.cubic)), leave.interpolate({ inputRange: [0, 1], outputRange: [1, 0.6], extrapolate: 'clamp' })) },
      { scaleX: squash.interpolate({ inputRange: [0, 1], outputRange: [1, 1.09] }) },
      { scaleY: squash.interpolate({ inputRange: [0, 1], outputRange: [1, 0.86] }) },
    ],
  };
  const tape = PARCEL_TAPE_AT;
  /** the box's front edge, as it stands in the middle */
  const edge = middle.y + (PARCEL_LINE - 0.5) * PARCEL_H * BIG;
  return (
    <View style={[StyleSheet.absoluteFill, { zIndex: 20 }]} pointerEvents="none" testID="box-open">
      <Animated.View style={box}>
        <LiftShadow w={CARD_W} h={PARCEL_H} r={12} />
        {open ? <Pic source={PARCEL_OPEN} style={styles.fill} testID="box-inside" /> : <Parcel count={count} />}
      </Animated.View>
      {open && objects.map((id, i) => (
        <Jumping key={i} id={id} width={cardW} wait={i * APART_MS} side={i - (objects.length - 1) / 2} start={{ x: middle.x, y: edge }} to={to[i]} onLand={() => onLand(i)} onDone={end} />
      ))}
      {/* its front, over what's coming out (and its tape, in the air) */}
      <Animated.View style={[box, { zIndex: 2, opacity: open ? box.opacity : 0 }]}>
        <Parcel count={count} art={PARCEL_FRONT} />
        <Animated.View
          style={{
            position: 'absolute', left: tape.x * CARD_W, top: tape.y * PARCEL_H, width: tape.w * CARD_W, height: tape.h * PARCEL_H,
            opacity: rip.interpolate({ inputRange: [0, 0.7, 1], outputRange: [1, 1, 0] }),
            transform: [
              { translateX: rip.interpolate({ inputRange: [0, 1], outputRange: [0, 96] }) },
              { translateY: rip.interpolate({ inputRange: [0, 0.25, 0.5, 0.75, 1], outputRange: [0, -46, -66, -56, -18] }) },
              { rotate: rip.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '230deg'] }) },
            ],
          }}
        >
          <Pic source={PARCEL_TAPE} style={styles.fill} />
        </Animated.View>
      </Animated.View>
    </View>
  );
}

/** One object out of the box: up from behind its front, then over it and down to its place */
function Jumping({ id, width, wait, side, start, to, onLand, onDone }: { id: string; width: number; wait: number; side: number; start: { x: number; y: number }; to: { x: number; y: number; turn: number }; onLand: () => void; onDone: () => void }) {
  const h = width + NAME_H;
  const [rise, fall, white] = useMemo(() => [0, 0, 1].map((v) => new Animated.Value(v)), []);
  // (once it's clear of the box it goes in front of it)
  const [over, setOver] = useState(false);
  const [there, setThere] = useState(false);
  useEffect(() => {
    const a = Animated.sequence([Animated.delay(wait), go(rise, 1, RISE_MS, Easing.out(Easing.cubic))]);
    const b = Animated.parallel([go(fall, 1, FALL_MS, Easing.linear), go(white, 0, FALL_MS * 0.45, Easing.linear)]);
    a.start(({ finished }) => {
      if (!finished) return;
      setOver(true);
      b.start((r) => {
        if (!r.finished) return;
        haptic('select', 'card');
        setThere(true);
        onLand();
        onDone();
      });
    });
    return () => {
      a.stop();
      b.stop();
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const up = { x: start.x + side * width * 0.55, y: start.y - h * 0.62 - 26 };
  const inBox = start.y + h * SMALL * 0.5 + 14;
  const down = (a: number, b: number, ease: (k: number) => number) => {
    const at = Array.from({ length: 13 }, (_, k) => k / 12);
    return fall.interpolate({ inputRange: at, outputRange: at.map((k) => (b - a) * ease(k)) });
  };
  if (there) return null;
  return (
    <Animated.View
      testID="jumping-object"
      style={{
        position: 'absolute', left: -width / 2, top: -h / 2, width, height: h, zIndex: over ? 3 : 1,
        opacity: rise.interpolate({ inputRange: [0, 0.01], outputRange: [0, 1], extrapolate: 'clamp' }),
        transform: [
          { translateX: Animated.add(rise.interpolate({ inputRange: [0, 1], outputRange: [start.x + side * 8, up.x] }), down(up.x, to.x, Easing.inOut(Easing.quad))) },
          { translateY: Animated.add(rise.interpolate({ inputRange: [0, 1], outputRange: [inBox, up.y] }), down(up.y, to.y, Easing.inOut(Easing.back(1.3)))) },
          { rotate: Animated.add(Animated.multiply(rise, side * 9), down(side * 9, to.turn, Easing.inOut(Easing.quad))).interpolate({ inputRange: [-90, 90], outputRange: ['-90deg', '90deg'] }) },
          { scale: Animated.add(rise.interpolate({ inputRange: [0, 1], outputRange: [SMALL, 0.92] }), down(0.92, 1, Easing.linear)) },
        ],
      }}
    >
      <ObjectFace id={id} width={width} />
      <Animated.View style={[StyleSheet.absoluteFill, styles.white, { opacity: white }]} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  fill: { width: '100%', height: '100%' },
  white: { backgroundColor: '#fff', borderRadius: 15 },
});
