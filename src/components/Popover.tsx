/**
 * A popover in its own layer (a Modal), anchored to something on screen: right under it (above it when it's
 * near the bottom), full width with a small margin. Tap anywhere to close.
 */
import { ReactNode, RefObject } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';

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

/** Where `ref` is on screen (for anchoring a popover to it). Avoid inside native-animated views: see anchorFromPress */
export type ViewRef = React.ComponentRef<typeof View>;
export function measureAnchor(ref: RefObject<ViewRef | null>, cb: (a: Anchor) => void) {
  ref.current?.measureInWindow((x: number, y: number, w: number, h: number) => cb({ x, y, w, h }));
}

export function Popover({ anchor, onClose, color = 'rgba(16,14,28,0.97)', border = 'rgba(255,255,255,0.25)', children, testID }: { anchor: Anchor | null; onClose: () => void; color?: string; border?: string; children: ReactNode; testID?: string }) {
  const { height: H } = useWindowDimensions();
  if (!anchor) return null;
  const below = anchor.y + anchor.h + 220 < H;
  return (
    <Modal transparent visible animationType="fade" onRequestClose={onClose}>
      <Pressable style={StyleSheet.absoluteFill} onPress={onClose} testID={testID ? `${testID}-close` : 'popover-close'}>
        <View style={[styles.pop, { backgroundColor: color, borderColor: border }, below ? { top: anchor.y + anchor.h + 6 } : { bottom: H - anchor.y + 6 }]} testID={testID}>
          <ScrollView style={{ maxHeight: 340 }} contentContainerStyle={{ gap: 8 }}>
            {children}
          </ScrollView>
        </View>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  pop: { position: 'absolute', left: 12, right: 12, borderRadius: 14, borderWidth: 1.5, padding: 12, shadowColor: '#000', shadowOpacity: 0.4, shadowRadius: 14, shadowOffset: { width: 0, height: 6 }, elevation: 10 },
});
