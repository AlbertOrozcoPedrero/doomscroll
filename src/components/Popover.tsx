/**
 * Popovers: anchored to something on screen, drawn on top by a PopoverLayer (no Modal, nothing blocking).
 * Any touch outside one closes it without being spent on that (so tapping something else that has a popover
 * closes the old one and opens its own). One at a time: opening one closes the one that was open.
 */
import { createContext, ReactNode, RefObject, useContext, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Animated, BackHandler, Easing, Modal, Platform, Pressable, ScrollView, StyleProp, StyleSheet, useWindowDimensions, View, ViewStyle } from 'react-native';
import { createStore, StoreApi, useStore } from 'zustand';
import { useDrag } from '../state/drag';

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

type Prefer = 'below' | 'above';
type Props = {
  anchor: Anchor | null;
  onClose: () => void;
  color?: string;
  border?: string;
  /** hangs right off the anchor, same width, no gap (a dropdown), instead of a full-width card next to it */
  attached?: boolean;
  /** attached + keeps its side / bottom border (for boxes with a border) */
  framed?: boolean;
  /** which side of the anchor it goes when there's room (below by default; above keeps it clear of the thumb) */
  prefer?: Prefer;
  children: ReactNode;
  testID?: string;
};

// ---- the layer: popovers are drawn by the nearest PopoverLayer, on top of everything in it, with nothing in
// between them and the screen. A touch anywhere else closes the open one AND still does its thing (opens the
// next popover, starts a drag, scrolls…): no tap is spent just closing it.
type Shown = Omit<Props, 'onClose' | 'anchor'> & { anchor: Anchor; id: number; close: () => void };
type LayerState = { cur: Shown | null; rect: Anchor | null; origin: { x: number; y: number } };
type Layer = StoreApi<LayerState>;
const LayerCtx = createContext<Layer | null>(null);
let nextKey = 1;

const inRect = (r: Anchor | null, x: number, y: number) => !!r && x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;

/** Holds the popovers of everything inside it. One at the app's root; one inside every Modal that has popovers */
export function PopoverLayer({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const store = useRef<Layer>(null);
  if (!store.current) store.current = createStore<LayerState>(() => ({ cur: null, rect: null, origin: { x: 0, y: 0 } }));
  const layer = store.current;
  const ref = useRef<ViewRef>(null);
  /** where the current touch went down */
  const down = useRef<{ x: number; y: number } | null>(null);
  const drag = useDrag((s) => !!s.drag);
  // picking something up closes it too
  useEffect(() => {
    if (drag) layer.getState().cur?.close();
  }, [drag, layer]);
  return (
    <LayerCtx.Provider value={layer}>
      <View
        ref={ref}
        style={[{ flex: 1 }, style]}
        onLayout={() => ref.current?.measureInWindow?.((x: number, y: number) => layer.setState({ origin: { x, y } }))}
        // sees every touch first (and never takes it): one outside the popover and what it points at closes it.
        // (A touch on what it points at is left to that thing: tapping it again usually closes it.)
        onStartShouldSetResponderCapture={(e) => {
          const { cur, rect } = layer.getState();
          const { pageX: x, pageY: y } = e.nativeEvent;
          down.current = { x, y };
          if (cur && !inRect(rect, x, y) && !inRect(cur.anchor, x, y)) cur.close();
          return false;
        }}
        // a touch that starts moving (a drag, even of what it points at): it closes too
        onMoveShouldSetResponderCapture={(e) => {
          const { cur } = layer.getState();
          const d = down.current;
          if (cur && d && Math.hypot(e.nativeEvent.pageX - d.x, e.nativeEvent.pageY - d.y) > 10) {
            const { rect } = layer.getState();
            if (!inRect(rect, d.x, d.y)) cur.close();
          }
          return false;
        }}
      >
        {children}
        <PopoverView layer={layer} />
      </View>
    </LayerCtx.Provider>
  );
}

const IN_MS = 90;
const OUT_MS = 70;

function PopoverView({ layer }: { layer: Layer }) {
  const cur = useStore(layer, (s) => s.cur);
  const origin = useStore(layer, (s) => s.origin);
  // the last one stays drawn while it fades out
  const [shown, setShown] = useState<Shown | null>(cur);
  const fade = useRef(new Animated.Value(0)).current;
  const { height: H, width: W } = useWindowDimensions();
  useEffect(() => {
    if (cur) {
      setShown(cur);
      Animated.timing(fade, { toValue: 1, duration: IN_MS, easing: Easing.out(Easing.quad), useNativeDriver: Platform.OS !== 'web' }).start();
    } else {
      layer.setState({ rect: null });
      Animated.timing(fade, { toValue: 0, duration: OUT_MS, easing: Easing.in(Easing.quad), useNativeDriver: Platform.OS !== 'web' }).start(({ finished }) => {
        if (finished && !layer.getState().cur) setShown(null);
      });
    }
  }, [cur, fade, layer]);
  // Android back closes it
  useEffect(() => {
    if (!cur) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => (cur.close(), true));
    return () => sub.remove();
  }, [cur]);
  const p = cur ?? shown;
  const a = p ? { ...p.anchor, x: p.anchor.x - origin.x, y: p.anchor.y - origin.y } : null;
  return (
    // (always there, even with nothing in it: a fade started on a view mounted that same moment can stay at 0
    // on a phone, so the first popover wouldn't show)
    <Animated.View
      style={[StyleSheet.absoluteFill, { opacity: fade, transform: [{ scale: fade.interpolate({ inputRange: [0, 1], outputRange: [0.97, 1] }) }] }]}
      pointerEvents="box-none"
    >
      {p && a && (
      <Card
        {...p}
        anchor={a}
        H={H}
        W={W}
        live={!!cur}
        onLayout={(r) => layer.setState({ rect: { x: r.x + origin.x, y: r.y + origin.y, w: r.width, h: r.height } })}
      />
      )}
    </Animated.View>
  );
}

function Card({ anchor, color = 'rgba(16,14,28,0.97)', border = 'rgba(255,255,255,0.25)', attached = false, framed = false, prefer = 'below', children, testID, H, W, live, onLayout }: Omit<Shown, 'id' | 'close'> & { H: number; W: number; live: boolean; onLayout?: (r: { x: number; y: number; width: number; height: number }) => void }) {
  const roomBelow = anchor.y + anchor.h + 220 < H;
  const roomAbove = anchor.y > 150;
  const below = prefer === 'above' ? !roomAbove : roomBelow;
  // a little arrow points at where it came from (not for dropdowns hanging off their anchor)
  const arrowX = Math.max(12, Math.min(W - 12 - 24 - 14, anchor.x + anchor.w / 2 - 12 - 7));
  return (
    <View
      style={[
        styles.pop,
        { backgroundColor: color, borderColor: border },
        attached
          ? [styles.attached, framed && styles.framed, { top: anchor.y + anchor.h, left: anchor.x, width: anchor.w, right: undefined }]
          : below ? { top: anchor.y + anchor.h + 6 } : { bottom: H - anchor.y + 6 },
      ]}
      pointerEvents={live ? 'auto' : 'none'}
      onLayout={(e) => onLayout?.(e.nativeEvent.layout)}
      testID={live ? testID : undefined}
    >
      {!attached && <View style={[styles.arrow, { left: arrowX, backgroundColor: color, borderColor: border }, below ? styles.arrowUp : styles.arrowDown]} pointerEvents="none" />}
      <ScrollView style={{ maxHeight: 340 }} contentContainerStyle={{ gap: 8 }}>
        {children}
      </ScrollView>
    </View>
  );
}

/**
 * A popover anchored to something on screen: right under it (above it when it's near the bottom), full width with
 * a small margin, pointing at it. Drawn by the nearest PopoverLayer; touching anything else closes it.
 * (With no layer, e.g. a component rendered on its own in a test, it opens in a Modal: tap anywhere to close.)
 */
export function Popover(props: Props) {
  const { anchor, onClose, testID } = props;
  const layer = useContext(LayerCtx);
  const key = useRef(0);
  if (!key.current) key.current = nextKey++;
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  /** this one is up (or was, until another took its place) */
  const showing = useRef(false);
  // hands what to draw to the layer on every render (the content may change while it's open).
  // One at a time: opening one closes the one that was open; one that another took the place of closes too.
  useLayoutEffect(() => {
    if (!layer) return;
    const cur = layer.getState().cur;
    const mine = cur?.id === key.current;
    if (anchor) {
      if (showing.current && !mine) {
        showing.current = false;
        return closeRef.current();
      }
      if (cur && !mine) cur.close();
      showing.current = true;
      const { onClose: _, anchor: __, ...rest } = props;
      layer.setState({ cur: { ...rest, anchor, id: key.current, close: () => closeRef.current() } });
    } else {
      showing.current = false;
      if (mine) layer.setState({ cur: null });
    }
  });
  useEffect(
    () => () => {
      if (layer?.getState().cur?.id === key.current) layer.setState({ cur: null });
    },
    [layer],
  );
  const { height: H, width: W } = useWindowDimensions();
  if (layer || !anchor) return null;
  return (
    <Modal transparent visible animationType="fade" onRequestClose={onClose}>
      <Pressable style={StyleSheet.absoluteFill} onPress={onClose} testID={testID ? `${testID}-close` : 'popover-close'}>
        <Card {...props} anchor={anchor} H={H} W={W} live />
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
