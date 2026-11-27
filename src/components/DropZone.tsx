/**
 * A drop zone (state/drag.ts): shows only while you hold something it takes, wherever the screen puts it
 * (absolute style from the screen). Its content gets: is the finger over it, and why it can't take the
 * thing (null: it can). The look of the usual zones is `zoneStyle`.
 */
import { ReactNode, useEffect, useRef } from 'react';
import { StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { DragPayload, useDrag } from '../state/drag';

export interface DropZoneProps {
  id: string;
  shows: (d: DragPayload) => boolean;
  why?: (d: DragPayload) => string | null;
  onDrop: (d: DragPayload) => void;
  style?: StyleProp<ViewStyle>;
  testID?: string;
  /** `away`: the side away from the finger (what you hold is drawn at the finger): put the words there */
  children: (s: { hover: boolean; why: string | null; drag: DragPayload; away: 'start' | 'end' }) => ReactNode;
}

export function DropZone({ id, shows, why, onDrop, style, testID, children }: DropZoneProps) {
  const drag = useDrag((s) => s.drag);
  const hover = useDrag((s) => s.hover === id);
  // which half of the zone the finger is over (coarse: re-renders only when it changes sides)
  const fingerRight = useDrag((s) => {
    const r = s.zones[id]?.rect;
    return !!(s.at && r && s.at.x > r.x + r.w / 2);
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
  const measure = () =>
    ref.current?.measureInWindow((x: number, y: number, w: number, h: number) => {
      if (w > 0 && h > 0) useDrag.getState().setRect(id, { x, y, w, h });
    });
  // (shown again later: it may have moved)
  useEffect(() => {
    if (visible) measure();
  }, [visible]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!visible || !drag) return null;
  return (
    <View ref={ref} collapsable={false} onLayout={measure} style={style} pointerEvents="none" testID={testID ?? `zone-${id}`}>
      {children({ hover, why: why?.(drag) ?? null, drag, away: fingerRight ? 'start' : 'end' })}
    </View>
  );
}

/** Words on one side of a wide zone (`away` from the finger) */
export const awayStyle = (away: 'start' | 'end') => [styles.row, { justifyContent: away === 'start' ? ('flex-start' as const) : ('flex-end' as const) }];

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
};

const styles = StyleSheet.create({
  zone: { flex: 1, borderRadius: 18, borderWidth: 2, borderStyle: 'dashed', alignItems: 'center', justifyContent: 'center', gap: 2, paddingHorizontal: 10 },
  on: { borderStyle: 'solid', transform: [{ scale: 1.03 }] },
  row: { flexDirection: 'row', paddingHorizontal: 22 },
});
