/**
 * A drop zone (state/drag.ts): shows only while you hold something it takes, wherever the screen puts it
 * (absolute style from the screen). It eases in (fade + a small grow) and out. Its content gets: is the
 * finger over it, why it can't take the thing (null: it can), and `away`: the side away from the finger,
 * where its words go (<AwayWords> glides them there).
 */
import { ReactNode, useEffect, useRef, useState } from 'react';
import { Animated, Easing, LayoutChangeEvent, Platform, StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { DragPayload, useDrag } from '../state/drag';

const ND = Platform.OS !== 'web';
const IN_MS = 160;
const OUT_MS = 120;

export interface DropZoneProps {
  id: string;
  shows: (d: DragPayload) => boolean;
  why?: (d: DragPayload) => string | null;
  onDrop: (d: DragPayload) => void;
  style?: StyleProp<ViewStyle>;
  testID?: string;
  /** `away`: the side away from the finger (what you hold is drawn at the finger): put the words there */
  /** `room`: how wide the words can be on that side (px; what you hold takes the rest) */
  children: (s: { hover: boolean; why: string | null; drag: DragPayload; away: 'start' | 'end'; room: number }) => ReactNode;
}

export function DropZone({ id, shows, why, onDrop, style, testID, children }: DropZoneProps) {
  const drag = useDrag((s) => s.drag);
  const hover = useDrag((s) => s.hover === id);
  // which half of the zone the finger is over (coarse: re-renders only when it changes sides)
  const fingerRight = useDrag((s) => {
    const r = s.zones[id]?.rect;
    return !!(s.at && r && s.at.x > r.x + r.w / 2);
  });
  // the room beside what you hold, on that side (8 px steps: few re-renders)
  const room = useDrag((s) => {
    const r = s.zones[id]?.rect;
    if (!s.at || !r) return 0;
    const free = s.at.x > r.x + r.w / 2 ? s.at.x - GHOST_HALF - r.x : r.x + r.w - (s.at.x + GHOST_HALF);
    return Math.max(80, Math.floor((free - PAD * 2) / 8) * 8);
  });
  const cb = useRef({ shows, why, onDrop });
  cb.current = { shows, why, onDrop };
  const ref = useRef<React.ComponentRef<typeof View>>(null);

  // registered once; it always asks the latest callbacks
  useEffect(() => {
    useDrag.getState().register(id, {
      shows: (d) => cb.current.shows(d),
      why: (d) => cb.current.why?.(d) ?? null,
      onDrop: (d) => cb.current.onDrop(d),
    });
    return () => useDrag.getState().unregister(id);
  }, [id]);

  const visible = !!drag && shows(drag);
  // what it shows while it eases out (the drag is already over)
  const [shown, setShown] = useState<DragPayload | null>(null);
  const t = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (visible) {
      setShown(drag);
      Animated.timing(t, { toValue: 1, duration: IN_MS, easing: Easing.out(Easing.cubic), useNativeDriver: ND }).start();
    } else if (shown) {
      Animated.timing(t, { toValue: 0, duration: OUT_MS, easing: Easing.in(Easing.quad), useNativeDriver: ND }).start(({ finished }) => {
        if (finished) setShown(null);
      });
    }
  }, [visible, drag]); // eslint-disable-line react-hooks/exhaustive-deps

  const measure = () =>
    ref.current?.measureInWindow((x: number, y: number, w: number, h: number) => {
      if (w > 0 && h > 0) useDrag.getState().setRect(id, { x, y, w, h });
    });
  // (shown again later: it may have moved)
  useEffect(() => {
    if (visible) measure();
  }, [visible]); // eslint-disable-line react-hooks/exhaustive-deps

  const what = visible ? drag : shown;
  if (!what) return null;
  return (
    <Animated.View
      ref={ref}
      collapsable={false}
      onLayout={measure}
      style={[style, { opacity: t, transform: [{ scale: t.interpolate({ inputRange: [0, 1], outputRange: [0.96, 1] }) }] }]}
      pointerEvents="none"
      testID={visible ? testID ?? `zone-${id}` : undefined}
    >
      {children({ hover: visible && hover, why: why?.(what) ?? null, drag: what, away: fingerRight ? 'start' : 'end', room })}
    </Animated.View>
  );
}

/** The zone's words, gliding to the side `away` from the finger (never under what you hold) */
export function AwayWords({ away, room, children, style }: { away: 'start' | 'end'; room?: number; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const [box, setBox] = useState({ outer: 0, inner: 0 });
  const x = useRef(new Animated.Value(away === 'end' ? 1 : 0)).current;
  useEffect(() => {
    Animated.timing(x, { toValue: away === 'end' ? 1 : 0, duration: 220, easing: Easing.inOut(Easing.cubic), useNativeDriver: ND }).start();
  }, [away, x]);
  const slide = Math.max(0, box.outer - box.inner - PAD * 2);
  return (
    <View style={StyleSheet.absoluteFill} onLayout={(e: LayoutChangeEvent) => setBox((b) => ({ ...b, outer: e.nativeEvent.layout.width }))} pointerEvents="none">
      <Animated.View
        style={[styles.words, room ? { maxWidth: room } : null, style, { transform: [{ translateX: x.interpolate({ inputRange: [0, 1], outputRange: [PAD, PAD + slide] }) }] }]}
        onLayout={(e: LayoutChangeEvent) => setBox((b) => ({ ...b, inner: e.nativeEvent.layout.width }))}
      >
        {children}
      </Animated.View>
    </View>
  );
}
const PAD = 20;
/** half of what you hold, drawn at the finger (DragGhost: 64 × 1.15, a little tilted) */
const GHOST_HALF = 44;

/** The usual look: dashed while it shows, solid and a little bigger under the finger, grey when it can't take it */
export const zoneStyle = (hover: boolean, blocked: boolean, color: { bg: string; border: string }) => [
  styles.zone,
  { backgroundColor: blocked ? 'rgba(40,38,52,0.92)' : color.bg, borderColor: blocked ? 'rgba(255,255,255,0.35)' : color.border },
  hover && !blocked && styles.on,
];

export const ZONE_COLORS = {
  sell: { bg: 'rgba(60,32,96,0.94)', border: '#c08bff' },
  buy: { bg: 'rgba(16,72,44,0.94)', border: '#3ddc84' },
  use: { bg: 'rgba(16,72,44,0.94)', border: '#3ddc84' },
  take: { bg: 'rgba(24,46,98,0.94)', border: '#5b9bff' },
  buyUse: { bg: 'rgba(96,60,12,0.94)', border: '#ffb84d' },
};

const styles = StyleSheet.create({
  zone: { flex: 1, borderRadius: 18, borderWidth: 2, borderStyle: 'dashed', alignItems: 'center', justifyContent: 'center', gap: 2, paddingHorizontal: 10 },
  on: { borderStyle: 'solid', transform: [{ scale: 1.03 }] },
  // the words box sits at the left; translateX moves it (absolute: it never pushes the zone's size)
  // (at most a third and a bit: what you hold, at the finger, takes the middle)
  words: { position: 'absolute', top: 0, bottom: 0, left: 0, maxWidth: '36%', justifyContent: 'center', gap: 2 },
});
