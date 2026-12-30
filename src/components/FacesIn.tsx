/**
 * A friend pack opening: its blurred faces come off the offer (PackOffer), without its text box, and each flies to its
 * place in the carousel of the open pack (PackStories), going from round to a card's shape on the way. There it flashes
 * white, and what's under the flash is the friend.
 */
import { useEffect, useMemo, useRef } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import { FACE_SPOTS, requestFaces } from './PackOffer';
import { Pic } from './Pic';
import { stickerSm } from './Sticker';

const POP_MS = 130;
const FLY_MS = 440;
/** each one leaves this much after the one on its left */
const APART_MS = 70;
const FLASH_MS = 90;
const FADE_MS = 240;

export interface FacesInProps {
  /** which faces (facesSeed) */
  seed: string;
  /** where the offer's top left corner was */
  from: { x: number; y: number };
  /** where each card's middle is, and how much smaller than `card` it is */
  to: { x: number; y: number; scale: number }[];
  card: { w: number; h: number; r: number };
  /** this card's face covers it, all white: it can show under it */
  onLand: (index: number) => void;
  onDone: () => void;
}

/** (in the order of the cards: left to right, so no two cross) */
export function FacesIn({ seed, from, to, card, onLand, onDone }: FacesInProps) {
  const faces = useMemo(() => {
    const art = requestFaces(seed, to.length);
    const order = art.map((_, i) => i).sort((a, b) => FACE_SPOTS[a][0] + FACE_SPOTS[a][2] / 2 - (FACE_SPOTS[b][0] + FACE_SPOTS[b][2] / 2));
    // (drawn as on the offer: the ones behind first)
    return order.map((spot, i) => ({ i, spot, art: art[spot] })).sort((a, b) => b.spot - a.spot);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const left = useRef(faces.length);
  return (
    <View style={[StyleSheet.absoluteFill, { zIndex: 5 }]} pointerEvents="none" testID="faces-in">
      {faces.map(({ i, spot, art }) => {
        const [x, y, size] = FACE_SPOTS[spot];
        return (
          <Flying
            key={i}
            art={art}
            from={{ x: from.x + x + size / 2, y: from.y + y + size / 2, scale: size / card.w }}
            to={to[i]}
            card={card}
            wait={i * APART_MS}
            onLand={() => onLand(i)}
            onDone={() => (left.current -= 1) === 0 && onDone()}
          />
        );
      })}
    </View>
  );
}

type At = { x: number; y: number; scale: number };
function Flying({ art, from, to, card, wait, onLand, onDone }: { art: number; from: At; to: At; card: FacesInProps['card']; wait: number; onLand: () => void; onDone: () => void }) {
  // (`shape` can't run natively: it's on a view of its own)
  const [pop, fly, shape, flash, fade] = useMemo(() => [0, 0, 0, 0, 1].map((v) => new Animated.Value(v)), []);
  useEffect(() => {
    const go = (v: Animated.Value, toValue: number, duration: number, easing: (k: number) => number, useNativeDriver = true) => Animated.timing(v, { toValue, duration, easing, useNativeDriver });
    let alive = true;
    const step = (a: Animated.CompositeAnimation, next: () => void) => a.start(({ finished }) => finished && alive && next());
    const all = [pop, fly, shape, flash, fade];
    step(go(pop, 1, POP_MS, Easing.out(Easing.back(2.5))), () =>
      step(
        Animated.sequence([
          Animated.delay(wait),
          Animated.parallel([
            go(fly, 1, FLY_MS, Easing.linear),
            Animated.sequence([Animated.delay(FLY_MS * 0.45), go(shape, 1, FLY_MS * 0.55, Easing.inOut(Easing.quad), false)]),
            Animated.sequence([Animated.delay(FLY_MS - FLASH_MS * 0.5), go(flash, 1, FLASH_MS, Easing.out(Easing.quad))]),
          ]),
        ]),
        () => {
          onLand();
          step(go(fade, 0, FADE_MS, Easing.in(Easing.quad)), onDone);
        },
      ),
    );
    return () => {
      alive = false;
      all.forEach((v) => v.stopAnimation());
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  /** along its way with a curve of its own: it goes up a little before it falls into place */
  const along = (a: number, b: number, ease: (k: number) => number) => {
    const at = Array.from({ length: 13 }, (_, k) => k / 12);
    return fly.interpolate({ inputRange: at, outputRange: at.map((k) => a + (b - a) * ease(k)) });
  };
  const scale = Animated.multiply(along(from.scale, to.scale, Easing.inOut(Easing.cubic)), pop.interpolate({ inputRange: [0, 1], outputRange: [1, 1.1] }));
  // (the pop is gone by the time it lands)
  const settle = fly.interpolate({ inputRange: [0, 1], outputRange: [1, 1 / 1.1] });
  return (
    <Animated.View
      style={{ position: 'absolute', left: -card.w / 2, top: -card.h / 2, width: card.w, height: card.h, alignItems: 'center', justifyContent: 'center', opacity: fade, transform: [{ translateX: along(from.x, to.x, Easing.inOut(Easing.cubic)) }, { translateY: along(from.y, to.y, Easing.inOut(Easing.back(1.6))) }, { scale }, { scale: settle }] }}
    >
      <Animated.View style={[styles.face, { width: card.w, height: shape.interpolate({ inputRange: [0, 1], outputRange: [card.w, card.h] }), borderRadius: shape.interpolate({ inputRange: [0, 1], outputRange: [card.w / 2, card.r] }) }]}>
        <Pic source={art} style={{ width: '100%', height: '100%' }} testID="flying-face" />
        <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: '#fff', opacity: flash }]} />
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({ face: { ...stickerSm, overflow: 'hidden', backgroundColor: '#fff' } });
