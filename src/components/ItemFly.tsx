/**
 * "Into the bag": a new item flies from where it came from (a shop offer, the post, the middle of the
 * screen) along a rising arc into the items icon (the Items tab in the shop, the bag button at night),
 * where a gold bag badge pops. Any screen can call `flyItem()`; the screen mounts <ItemFlyLayer />.
 */
import { useEffect, useRef } from 'react';
import { Animated, Easing, Platform, StyleSheet, useWindowDimensions, View } from 'react-native';
import { create } from 'zustand';
import { measureTarget, Rect } from '../tour/tour';
import { Icon, IconName } from './Icons';
import { ItemTile } from './ItemTile';

const ND = Platform.OS !== 'web';
type P = { x: number; y: number };

/** Where items go: the Items tab (shop) or the bag button (night) */
export const ITEM_TARGET = ['tab-items', 'open-items'];

/**
 * A rising arc from `from` to `to` as Animated offsets for t = 0…1: it climbs above both ends first,
 * then drops into the target. Returns [x, y] offsets from `from`.
 */
export function arcOffsets(t: Animated.Value, from: P, to: P, lift = 90) {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  // the highest point: above both ends, but never off the top of the screen
  const top = Math.max(Math.min(0, dy) - lift, 56 - from.y);
  const steps = [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1];
  // quadratic Bézier with its control point above the middle: y = 2(1−s)s·c + s²·dy
  const c = 2 * top - dy / 2;
  const x = t.interpolate({ inputRange: steps, outputRange: steps.map((s) => dx * (0.15 * s + 0.85 * s * s)) });
  const y = t.interpolate({ inputRange: steps, outputRange: steps.map((s) => 2 * (1 - s) * s * c + s * s * dy) });
  return [x, y] as const;
}

type Flight = { id: number; key: string; from: P; to: Rect | null; icon: IconName };
interface FlyState {
  flights: Flight[];
  add: (f: Flight) => void;
  done: (id: number) => void;
}
const useFly = create<FlyState>((set) => ({
  flights: [],
  add: (f) => set((s) => ({ flights: [...s.flights, f] })),
  done: (id) => set((s) => ({ flights: s.flights.filter((x) => x.id !== id) })),
}));
let seq = 0;

/** Send an item into the bag. `from`: a rect on screen (the offer card…) or a point; default: the middle. */
export async function flyItem(key: string, from?: Rect | P | null, delay = 0) {
  const to = await measureTarget(ITEM_TARGET);
  const p = from ? ('w' in from ? { x: from.x + from.w / 2, y: from.y + from.h / 2 } : from) : null;
  setTimeout(() => useFly.getState().add({ id: ++seq, key, from: p ?? { x: -1, y: -1 }, to, icon: 'bag' }), delay);
}

function FlightView({ f, onDone }: { f: Flight; onDone: () => void }) {
  const { width, height } = useWindowDimensions();
  const from = f.from.x < 0 ? { x: width / 2, y: height * 0.45 } : f.from;
  const to = f.to ? { x: Math.max(30, Math.min(width - 30, f.to.x + f.to.w / 2)), y: Math.max(30, Math.min(height - 30, f.to.y + f.to.h / 2)) } : { x: width - 40, y: 60 };
  const pop = useRef(new Animated.Value(0)).current; // appears
  const t = useRef(new Animated.Value(0)).current; // the arc
  const hit = useRef(new Animated.Value(0)).current; // the badge bounces
  useEffect(() => {
    Animated.sequence([
      Animated.timing(pop, { toValue: 1, duration: 170, easing: Easing.out(Easing.back(2)), useNativeDriver: ND }),
      Animated.timing(t, { toValue: 1, duration: 520, easing: Easing.inOut(Easing.quad), useNativeDriver: ND }),
      Animated.timing(hit, { toValue: 1, duration: 100, useNativeDriver: ND }),
      Animated.timing(hit, { toValue: 0, duration: 160, useNativeDriver: ND }),
    ]).start(onDone);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const [ax, ay] = arcOffsets(t, from, to);
  const S = 54;
  const scale = Animated.multiply(pop.interpolate({ inputRange: [0, 1], outputRange: [0.3, 1.15] }), t.interpolate({ inputRange: [0, 0.6, 1], outputRange: [1, 0.9, 0.35] }));
  const opacity = t.interpolate({ inputRange: [0, 0.9, 1], outputRange: [1, 1, 0] });
  const badgeIn = t.interpolate({ inputRange: [0, 0.25, 1], outputRange: [0, 1, 1] });
  const badgeOut = hit.interpolate({ inputRange: [0, 1], outputRange: [1, 1.35] });
  return (
    <>
      <Animated.View style={[styles.badge, { left: to.x - 22, top: to.y - 22, opacity: badgeIn, transform: [{ scale: Animated.multiply(badgeIn, badgeOut) }] }]}>
        <Icon name={f.icon} size={22} color="#1a1300" strokeWidth={2.4} shadow={false} />
      </Animated.View>
      <Animated.View style={{ position: 'absolute', left: from.x - S / 2, top: from.y - S / 2, opacity, transform: [{ translateX: ax }, { translateY: ay }, { scale }] }} testID="item-fly">
        <ItemTile itemKey={f.key} size={S} />
      </Animated.View>
    </>
  );
}

/** Mount once per screen, last (on top of everything that isn't a modal). */
export function ItemFlyLayer() {
  const flights = useFly((s) => s.flights);
  const done = useFly((s) => s.done);
  if (!flights.length) return null;
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none" testID="item-fly-layer">
      {flights.map((f) => (
        <FlightView key={f.id} f={f} onDone={() => done(f.id)} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  badge: { position: 'absolute', width: 44, height: 44, borderRadius: 22, backgroundColor: '#ffcc33', borderWidth: 3, borderColor: '#fff', alignItems: 'center', justifyContent: 'center' },
});
