/**
 * A drop zone (state/drag.ts): shows only while you hold something it takes, wherever the screen puts it
 * (absolute style from the screen). It eases in (fade + a small grow) and out. Its content gets: is the
 * finger over it and why it can't take the thing (null: it can). Its words: <ZoneWords>, centred, one line.
 */
import { ReactNode, useEffect, useRef, useState } from 'react';
import { Animated, Easing, Platform, StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { DragPayload, useDrag } from '../state/drag';
import { IconText } from './Icons';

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
  children: (s: { hover: boolean; why: string | null; drag: DragPayload }) => ReactNode;
}

export function DropZone({ id, shows, why, onDrop, style, testID, children }: DropZoneProps) {
  const drag = useDrag((s) => s.drag);
  const hover = useDrag((s) => s.hover === id);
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
      {children({ hover: visible && hover, why: why?.(what) ?? null, drag: what })}
    </Animated.View>
  );
}

/** The zone's words: centred, one line (they shrink to fit rather than wrap): "BUY · 👑 3", "No room: sell a friend" */
/** `compact`: a 1/3 zone: less padding, no "·", the label never shrinks ("SELL +1 👑") */
export function ZoneWords({ label, value, compact = false, testID }: { label: string; value?: string; compact?: boolean; testID?: string }) {
  return (
    <View style={[styles.wordsRow, compact && styles.wordsCompact]} testID={testID}>
      <Text style={[styles.words, compact && { flexShrink: 0 }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>
        {label}
      </Text>
      {value ? <IconText style={[styles.value, compact && styles.valueCompact]} numberOfLines={1}>{compact ? value : `· ${value}`}</IconText> : null}
    </View>
  );
}

/** The usual look: dashed while it shows, solid and a little bigger under the finger, grey when it can't take it */
export const zoneStyle = (hover: boolean, blocked: boolean, color: { bg: string; border: string }) => [
  styles.zone,
  { backgroundColor: blocked ? 'rgba(40,38,52,0.92)' : color.bg, borderColor: blocked ? 'rgba(255,255,255,0.35)' : color.border },
  hover && !blocked && styles.on,
];

/**
 * Where a zone goes across the screen: `full` width, or two side by side in one row: the main one `wide`
 * (2/3, left) and `narrow` (1/3, right), with a gap: BUY 2/3 + USE 1/3 for an item offer; USE 2/3 + SELL 1/3 for an
 * item from your bar. `margin`: from the screen's edges.
 */
export type ZoneSpan = 'full' | 'wide' | 'narrow';
export function zoneSpan(span: ZoneSpan, screenW: number, margin = 12, gap = 8): ViewStyle {
  const cw = screenW - margin * 2;
  const wide = ((cw - gap) * 2) / 3;
  if (span === 'full') return { left: margin, right: margin };
  if (span === 'wide') return { left: margin, width: wide, right: undefined };
  return { left: margin + wide + gap, width: cw - wide - gap, right: undefined };
}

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
  wordsRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingHorizontal: 14, alignSelf: 'stretch' },
  words: { color: '#fff', fontWeight: '900', fontSize: 17, letterSpacing: 0.8, textAlign: 'center', flexShrink: 1 },
  value: { color: '#fff', fontWeight: '800', fontSize: 15 },
  wordsCompact: { paddingHorizontal: 4, gap: 4 },
  valueCompact: { fontSize: 13 },
});
