/**
 * A popover in its own layer (a Modal), anchored to something on screen: right under it (above it when it's
 * near the bottom), full width with a small margin. Tap anywhere to close.
 */
import { ReactNode, RefObject } from 'react';
import { Modal, Platform, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';

export type Anchor = { x: number; y: number; w: number; h: number };

type PressLike = { nativeEvent: { pageX: number; pageY: number; locationX: number; locationY: number } };
/**
 * Where the pressed thing is on screen, from the press itself: the finger's page position minus where in the
 * thing it touched. (Measuring the view is wrong on iOS when a native-driven animation has moved it, like the
 * feed's scroll or the phone sliding in.) `size`: the thing's width / height (from its onLayout).
 */
export function anchorFromPress(e: PressLike, size: { w: number; h: number }): Anchor {
  const n = e.nativeEvent;
  return { x: n.pageX - (n.locationX ?? 0), y: n.pageY - (n.locationY ?? 0), w: size.w, h: size.h };
}

/**
 * The pressed thing's place: from the press where it says where in the thing it landed (iOS / Android),
 * otherwise measured (web: there measuring is right, and presses don't carry locationX / locationY).
 */
export function anchorFor(e: PressLike, ref: RefObject<ViewRef | null>, size: { w: number; h: number }, cb: (a: Anchor) => void) {
  const n = e.nativeEvent;
  if (typeof n.locationX === 'number' && typeof n.locationY === 'number' && Platform.OS !== 'web') cb(anchorFromPress(e, size));
  else measureAnchor(ref, cb);
}

/** Where `ref` is on screen (for anchoring a popover to it). Avoid inside native-animated views: see anchorFromPress */
export type ViewRef = React.ComponentRef<typeof View>;
export function measureAnchor(ref: RefObject<ViewRef | null>, cb: (a: Anchor) => void) {
  ref.current?.measureInWindow((x: number, y: number, w: number, h: number) => cb({ x, y, w, h }));
}

/** Where `ref` is (for a popover pointing at it); null if measuring doesn't answer quickly (the popover goes to a default spot) */
export function measureOrNull(ref: RefObject<ViewRef | null>, cb: (a: Anchor | null) => void) {
  if (!ref.current) return cb(null);
  let done = false;
  const t = setTimeout(() => {
    if (!done) (done = true), cb(null);
  }, 60);
  ref.current.measureInWindow((x: number, y: number, w: number, h: number) => {
    if (done) return;
    done = true;
    clearTimeout(t);
    cb({ x, y, w, h });
  });
}

/** `attached`: hangs right off the anchor, same width, no gap (a dropdown), instead of a full-width card under it */
export function Popover({ anchor, onClose, color = 'rgba(16,14,28,0.97)', border = 'rgba(255,255,255,0.25)', attached = false, framed = false, children, testID }: { anchor: Anchor | null; onClose: () => void; color?: string; border?: string; attached?: boolean; /** attached + keeps its side / bottom border (for boxes with a border) */ framed?: boolean; children: ReactNode; testID?: string }) {
  const { height: H, width: W } = useWindowDimensions();
  if (!anchor) return null;
  const below = anchor.y + anchor.h + 220 < H;
  // a little arrow points at where it came from (not for dropdowns hanging off their anchor)
  const arrowX = Math.max(12, Math.min(W - 12 - 24 - 14, anchor.x + anchor.w / 2 - 12 - 7));
  return (
    <Modal transparent visible animationType="fade" onRequestClose={onClose}>
      <Pressable style={StyleSheet.absoluteFill} onPress={onClose} testID={testID ? `${testID}-close` : 'popover-close'}>
        <View
          style={[
            styles.pop,
            { backgroundColor: color, borderColor: border },
            attached
              ? [styles.attached, framed && styles.framed, { top: anchor.y + anchor.h, left: anchor.x, width: anchor.w, right: undefined }]
              : below ? { top: anchor.y + anchor.h + 6 } : { bottom: H - anchor.y + 6 },
          ]}
          testID={testID}
        >
          {!attached && <View style={[styles.arrow, { left: arrowX, backgroundColor: color, borderColor: border }, below ? styles.arrowUp : styles.arrowDown]} pointerEvents="none" />}
          <ScrollView style={{ maxHeight: 340 }} contentContainerStyle={{ gap: 8 }}>
            {children}
          </ScrollView>
        </View>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  // a dropdown off its anchor: square top corners, a thin line where they meet
  framed: { borderWidth: 1.5, borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.18)' },
  attached: { borderTopLeftRadius: 0, borderTopRightRadius: 0, borderWidth: 0, borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.35)' },
  arrow: { position: 'absolute', width: 14, height: 14, transform: [{ rotate: '45deg' }] },
  arrowUp: { top: -8, borderLeftWidth: 1.5, borderTopWidth: 1.5 },
  arrowDown: { bottom: -8, borderRightWidth: 1.5, borderBottomWidth: 1.5 },
  pop: { position: 'absolute', left: 12, right: 12, borderRadius: 14, borderWidth: 1.5, padding: 12, shadowColor: '#000', shadowOpacity: 0.4, shadowRadius: 14, shadowOffset: { width: 0, height: 6 }, elevation: 10 },
});
