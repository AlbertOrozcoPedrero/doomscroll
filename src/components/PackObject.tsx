/**
 * One of an open pack's objects (ObjectPackScreen), a card in the fan at your thumb: tap it (`onTap`), or drag it to where
 * it goes. In your hand it stands up straight over everything; let go anywhere it can't go, it flies back to its place.
 * `x`, `y`, `turn`: its place in the fan (it slides to a new one when another card leaves).
 */
import { RefObject, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Animated, Easing, PanResponder, Platform, StyleSheet, Text, View } from 'react-native';
import { haptic } from '../haptics';
import { Pressable } from './Pressable';
import { OBJECT_MAP, objectLabel } from '../game/objects';
import { RARITY } from '../theme';
import { FONT } from './AnimeText';
import { ItemPic } from './ItemPic';
import type { ViewRef } from './Popover';
import { S, sticker } from './Sticker';

/** a finger that moved less than this only tapped */
const TAP_SLOP = 6;
export const NAME_H = 34;
const EDGE = 3;
const ANIMATE = process.env.NODE_ENV !== 'test';
/** where the finger is on screen */
export type Finger = { x: number; y: number };

export function PackObject({ id, width, x, y, turn, on, off, away, enabled, enter, cardRef, onTap, onHold, onDrop, label, testID }: {
  id: string;
  width: number;
  x: number;
  y: number;
  turn: number;
  /** picked: it comes up out of the fan */
  on: boolean;
  /** it can't be used now */
  off: boolean;
  /** being used: the fx layer draws it */
  away: boolean;
  enabled: boolean;
  /** 0 → 1: the fan comes up as the pack opens */
  enter: Animated.Value;
  cardRef: RefObject<ViewRef | null>;
  onTap: () => void;
  onHold: (at: Finger) => void;
  /** let go there (null: the finger was taken away from it); true: it's used, it doesn't come back */
  onDrop: (at: Finger | null) => boolean;
  label: string;
  testID: string;
}) {
  const cb = useRef({ enabled, onHold, onDrop });
  cb.current = { enabled, onHold, onDrop };
  const [lifted, setLifted] = useState(false);
  const place = useRef(new Animated.ValueXY({ x, y })).current;
  const lean = useRef(new Animated.Value(turn)).current;
  const at = useRef(new Animated.ValueXY({ x: 0, y: 0 })).current;
  const up = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!ANIMATE) return;
    Animated.parallel([
      Animated.spring(place, { toValue: { x, y: on ? y - 16 : y }, speed: 18, bounciness: 6, useNativeDriver: false }),
      Animated.spring(lean, { toValue: turn, speed: 18, bounciness: 4, useNativeDriver: false }),
    ]).start();
  }, [x, y, turn, on, place, lean]);
  const wasLifted = useRef(false);
  const used = useRef(false);
  useLayoutEffect(() => {
    if (!ANIMATE) return;
    Animated.timing(up, { toValue: lifted ? 1 : 0, duration: 130, easing: Easing.out(Easing.quad), useNativeDriver: false }).start();
    if (wasLifted.current && !lifted && !used.current) Animated.spring(at, { toValue: { x: 0, y: 0 }, speed: 22, bounciness: 6, useNativeDriver: false }).start();
    wasLifted.current = lifted;
  }, [lifted, at, up]);
  const pan = useRef(
    (() => {
      let holding = false;
      const drop = (to: Finger | null) => {
        if (!holding) return;
        holding = false;
        used.current = cb.current.onDrop(to);
        haptic('drop', used.current ? null : 'drop');
        setLifted(false);
      };
      return PanResponder.create({
        // (the card inside gets the touch first, so a tap is its; once it moves, it's a drag, and nothing else gets to steal the finger)
        onStartShouldSetPanResponder: () => cb.current.enabled,
        onMoveShouldSetPanResponderCapture: (_e, g) => cb.current.enabled && Math.hypot(g.dx, g.dy) > TAP_SLOP,
        onPanResponderTerminationRequest: () => false,
        onPanResponderMove: (_e, g) => {
          if (!holding) {
            holding = true;
            haptic('lift');
            setLifted(true);
          }
          at.setValue({ x: g.dx, y: g.dy });
          cb.current.onHold({ x: g.moveX, y: g.moveY });
        },
        onPanResponderRelease: (_e, g) => drop({ x: g.moveX, y: g.moveY }),
        onPanResponderTerminate: () => drop(null),
      });
    })(),
  ).current;
  const straight = up.interpolate({ inputRange: [0, 1], outputRange: [1, 0] });
  return (
    <Animated.View
      {...pan.panHandlers}
      testID={testID}
      style={[
        styles.drag,
        {
          width,
          zIndex: lifted ? 30 : on ? 20 : 1,
          opacity: away ? 0 : 1,
          transform: [
            { translateX: Animated.add(place.x, at.x) },
            { translateY: Animated.add(Animated.add(place.y, at.y), enter.interpolate({ inputRange: [0, 1], outputRange: [260, 0] })) },
            { rotate: Animated.multiply(lean, straight).interpolate({ inputRange: [-90, 90], outputRange: ['-90deg', '90deg'] }) },
          ],
        },
      ]}
    >
      <Pressable
        ref={cardRef}
        onPress={onTap}
        style={[styles.card, { width, height: width + NAME_H }, on && styles.on]}
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={{ selected: on, disabled: off && !on }}
        testID={testID.replace('drag', 'object')}
      >
        <Face id={id} width={width} />
        {/* (dimmed under a veil, not see-through: the cards overlap) */}
        {off && !on && !lifted && <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.veil]} />}
      </Pressable>
    </Animated.View>
  );
}

/** what's on a card: its picture, its tier's colour, its name */
function Face({ id, width }: { id: string; width: number }) {
  const o = OBJECT_MAP[id];
  return (
    <>
      <View style={[styles.pic, { borderBottomColor: RARITY[o.tier].color }]}>
        <ItemPic id={id} size={width - EDGE * 2} height={width - EDGE * 2} />
      </View>
      <View style={styles.name}>
        <Text style={[styles.nameText, width < 88 && { fontSize: 9 }]} numberOfLines={2}>{objectLabel(o)}</Text>
      </View>
    </>
  );
}
/** The card alone, as in the fan (what jumps out of the box: BoxOpen) */
export const ObjectFace = ({ id, width }: { id: string; width: number }) => <View style={[styles.card, { width, height: width + NAME_H }]}><Face id={id} width={width} /></View>;

const styles = StyleSheet.create({
  // (web: a finger on it drags it, not the page)
  drag: { position: 'absolute', left: 0, top: 0, ...(Platform.OS === 'web' ? ({ touchAction: 'none', userSelect: 'none' } as object) : {}) },
  card: { ...sticker, borderWidth: EDGE, borderRadius: 15, overflow: 'hidden', backgroundColor: S.dark },
  on: { borderColor: S.gold, boxShadow: '0px 0px 14px 4px rgba(255,210,63,0.75)' },
  // (its tier's colour, under its picture)
  pic: { borderBottomWidth: 3, backgroundColor: '#fff' },
  name: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 3 },
  nameText: { color: '#fff', fontFamily: FONT.black, fontSize: 11, lineHeight: 13, textAlign: 'center' },
  veil: { backgroundColor: 'rgba(15,11,25,0.65)' },
});
