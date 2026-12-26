/**
 * Tooltips, one look and one way everywhere: a sticker box with a tail pointing at the thing you tapped, drawn on top by a
 * PopoverLayer (no Modal, nothing blocking). What goes in it: Tip.tsx.
 * Any touch outside one closes it without being spent on that (so tapping something else that has a tooltip
 * closes the old one and opens its own). One at a time: opening one closes the one that was open.
 */
import { createContext, ReactNode, RefObject, useContext, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Animated, BackHandler, Easing, GestureResponderEvent, Modal, Platform, Pressable, ScrollView, StyleProp, StyleSheet, useWindowDimensions, View, ViewStyle } from 'react-native';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';
import Svg, { Polygon } from 'react-native-svg';
import { createStore, StoreApi, useStore } from 'zustand';
import { useDrag } from '../state/drag';
import { INK } from './AnimeText';
import { S, sticker } from './Sticker';

export type Anchor = { x: number; y: number; w: number; h: number };
export type ViewRef = React.ComponentRef<typeof View>;

type Point = { x: number; y: number };
type Box = (x: number, y: number, w: number, h: number) => void;
type Measured = { measureInWindow: (cb: Box) => void; measureLayout: (inside: ViewRef, cb: Box, fail?: () => void) => void };
/** the last touch that went down (every layer sees every touch first), where measuring would put it. `on` (phones): the view
 *  right under the finger, and where on it the finger is */
let touch: (Point & { at: number; on?: { view: Measured; at: Point } }) | null = null;
/** a touch older than this isn't the one that opened a tooltip (a long press still is) */
const TOUCH_MS = 2500;
/** how far outside the thing a touch on it can land (its hit slop) */
const SLOP = 16;

/**
 * Where a tooltip points: the thing's place on screen, checked against the finger. Measuring can be wrong (a phone doesn't
 * see where a native animation has moved a view: the feed's scroll, the phone sliding in) or not answer in time; the
 * finger is always on the thing, so then its place is taken from the finger. The last resort: realPlace gets it right first. Exported for its test.
 */
export function checkAnchor(m: Anchor | null, finger: { x: number; y: number } | null): Anchor | null {
  if (!finger) return m;
  if (!m) return { x: finger.x - 12, y: finger.y - 12, w: 24, h: 24 };
  const on = finger.x >= m.x - SLOP && finger.x <= m.x + m.w + SLOP && finger.y >= m.y - SLOP && finger.y <= m.y + m.h + SLOP;
  return on ? m : { x: finger.x - m.w / 2, y: finger.y - m.h / 2, w: m.w, h: m.h };
}

/** the view under the finger: as measured on screen, its own size, and where on it the finger is */
type Under = { shown: Anchor; size: { w: number; h: number }; at: Point };
/** measured and touched are this close: measuring is right */
const CLOSE = 3;

/**
 * Where the thing really is. A phone can measure views where they'd be without a running animation (moved, zoomed, turned), but
 * the view under the finger tells: if it's measured where it was touched, so is the thing (`m`). If not, the finger and the layout
 * say where: `inside`, where in the thing that view is laid out, and the thing's own `size`: no animation around it changes
 * those. Either way it's the same place wherever on it you tap. Exported for its test.
 */
export function realPlace(m: Anchor, finger: Point, under: Under, inside: Point, size: { w: number; h: number }): Anchor {
  const { shown, at } = under;
  const x = shown.x + at.x * (shown.w / under.size.w);
  const y = shown.y + at.y * (shown.h / under.size.h);
  if (Math.abs(x - finger.x) <= CLOSE && Math.abs(y - finger.y) <= CLOSE) return m;
  return { x: finger.x - at.x - inside.x, y: finger.y - at.y - inside.y, ...size };
}

/** Where `ref`, which you just tapped, is: what every tooltip points at. Null only if there's no telling (it's then in the middle, with no tail) */
export function tapAnchor(ref: RefObject<ViewRef | null>, cb: (a: Anchor) => void) {
  const finger = touch && Date.now() - touch.at < TOUCH_MS ? touch : null;
  let done = false;
  const say = (a: Anchor) => {
    if (done) return;
    done = true;
    clearTimeout(t);
    cb(a);
  };
  const answer = (m: Anchor | null) => say(checkAnchor(m, finger) ?? NOWHERE);
  const t = setTimeout(() => answer(null), 60);
  const thing = ref.current;
  if (!thing) return answer(null);
  thing.measureInWindow((x: number, y: number, w: number, h: number) => {
    if (!(w > 0 && h > 0)) return answer(null);
    const m = { x, y, w, h };
    const on = finger?.on;
    if (!finger || !on) return answer(m);
    // (the finger wasn't on it: only measuring is left)
    const no = () => answer(m);
    const { view, at } = on;
    view.measureInWindow((sx, sy, sw, sh) =>
      view.measureLayout(
        thing,
        (ix, iy, uw, uh) => {
          if (!(uw > 0 && uh > 0)) return no();
          thing.measureLayout(thing, (_x, _y, tw, th) => say(realPlace(m, finger, { shown: { x: sx, y: sy, w: sw, h: sh }, size: { w: uw, h: uh }, at }, { x: ix, y: iy }, { w: tw, h: th })), no);
        },
        no,
      ),
    );
  });
}

/** no telling where the thing is */
const NOWHERE: Anchor = { x: -1, y: -1, w: 0, h: 0 };

type Prefer = 'below' | 'above';
type Props = {
  anchor: Anchor | null;
  onClose: () => void;
  /** which side of the thing it goes when it fits on both (below by default; above keeps it clear of the thumb) */
  prefer?: Prefer;
  /** narrower than the others: for pictures only (your saved posts) */
  width?: number;
  children: ReactNode;
  testID?: string;
};

// ---- the layer: popovers are drawn by the nearest PopoverLayer, on top of everything in it, with nothing in
// between them and the screen. A touch anywhere else closes the open one AND still does its thing (opens the
// next popover, starts a drag, scrolls…): no tap is spent just closing it.
type Shown = Omit<Props, 'onClose' | 'anchor'> & { anchor: Anchor; id: number; close: () => void };
type LayerState = { cur: Shown | null; rect: Anchor | null; origin: { x: number; y: number }; size: { w: number; h: number } | null };
type Layer = StoreApi<LayerState>;
const LayerCtx = createContext<Layer | null>(null);
let nextKey = 1;

const inRect = (r: Anchor | null, x: number, y: number) => !!r && x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;

/** Holds the popovers of everything inside it. One at the app's root; one inside every Modal that has popovers */
export function PopoverLayer({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const store = useRef<Layer>(null);
  if (!store.current) store.current = createStore<LayerState>(() => ({ cur: null, rect: null, origin: { x: 0, y: 0 }, size: null }));
  const layer = store.current;
  const ref = useRef<ViewRef>(null);
  /** from where touches say they are to where measuring says things are (Android: measuring can leave the status bar out) */
  const shift = useRef<Point>({ x: 0, y: 0 });
  const place = (e: GestureResponderEvent): Point => ({ x: e.nativeEvent.pageX + shift.current.x, y: e.nativeEvent.pageY + shift.current.y });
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
        onLayout={(e) => {
          const { width: w, height: h } = e.nativeEvent.layout;
          layer.setState({ size: { w, h } });
          ref.current?.measureInWindow?.((x: number, y: number) => {
            layer.setState({ origin: { x, y } });
            if (Platform.OS !== 'web') ref.current?.measure?.((_x, _y, _w, _h, px, py) => Number.isFinite(px) && Number.isFinite(py) && (shift.current = { x: x - px, y: y - py }));
          });
        }}
        // sees every touch first (and never takes it): one outside the popover and what it points at closes it.
        // (A touch on what it points at is left to that thing: tapping it again usually closes it.)
        onStartShouldSetResponderCapture={(e) => {
          const { cur, rect } = layer.getState();
          const { x, y } = place(e);
          down.current = { x, y };
          const view = e.target as unknown as Partial<Measured> | null;
          const { locationX, locationY } = e.nativeEvent;
          // (the web measures things where they're drawn: nothing to correct)
          const known = Platform.OS !== 'web' && typeof view?.measureInWindow === 'function' && typeof view.measureLayout === 'function' && Number.isFinite(locationX) && Number.isFinite(locationY);
          touch = { x, y, at: Date.now(), ...(known ? { on: { view: view as Measured, at: { x: locationX, y: locationY } } } : {}) };
          if (cur && !inRect(rect, x, y) && !inRect(cur.anchor, x, y)) cur.close();
          return false;
        }}
        // a touch that starts moving (a drag, even of what it points at): it closes too
        onMoveShouldSetResponderCapture={(e) => {
          const { cur } = layer.getState();
          const d = down.current;
          const now = place(e);
          if (cur && d && Math.hypot(now.x - d.x, now.y - d.y) > 10) {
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
  // (the layer's own size: on some phones the window is said to be shorter than the screen)
  const win = useWindowDimensions();
  const size = useStore(layer, (s) => s.size);
  const W = size?.w || win.width;
  const H = size?.h || win.height;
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
        // (a new one is measured afresh)
        key={`${p.id}-${p.anchor.x}-${p.anchor.y}`}
        {...p}
        anchor={p.anchor === NOWHERE ? NOWHERE : a}
        H={H}
        W={W}
        live={!!cur}
        onLayout={(r) => layer.setState({ rect: { x: r.x + origin.x, y: r.y + origin.y, w: r.width, h: r.height } })}
      />
      )}
    </Animated.View>
  );
}

/** the box: this wide everywhere (narrower on a small phone), this far from the screen's sides */
const WIDTH = 320;
const EDGE = 8;
/** the tail: how far it comes out of the box, and the room between the box and the thing */
const TAIL = 16;
const GAP = TAIL + 3;
/** (above the thing, the box's hard shadow is in between too) */
const SHADOW = 4;

/** Where the box goes: on its preferred side if it fits there, else the other one, else the roomier one (then it scrolls). Exported for its test. */
export function placeTip({ anchor: a, h, W, H, top = 0, bottom = 0, prefer = 'below', width = WIDTH }: { anchor: Anchor; h: number; W: number; H: number; top?: number; bottom?: number; prefer?: Prefer; width?: number }) {
  const w = Math.min(width, W - EDGE * 2);
  const mid = a.x + a.w / 2;
  const left = Math.max(EDGE, Math.min(W - EDGE - w, mid - w / 2));
  // (the tail stays off the round corners)
  const tail = Math.max(21, Math.min(w - 21, mid - left));
  const room = { below: H - bottom - EDGE - (a.y + a.h + GAP), above: a.y - GAP - SHADOW - top - EDGE };
  const other = prefer === 'below' ? 'above' : 'below';
  const side: Prefer = h <= room[prefer] ? prefer : h <= room[other] ? other : room.below >= room.above ? 'below' : 'above';
  const max = Math.max(80, room[side]);
  return { side, w, left, tail, max, y: side === 'below' ? a.y + a.h + GAP : a.y - GAP - SHADOW - Math.min(h, max) };
}

/** The tail, in two parts: its dark edge behind the box, and its white edge and inside over the box's own border */
function Tail({ x, side, part }: { x: number; side: Prefer; part: 'back' | 'front' }) {
  const h = 26;
  const w = 48;
  // a triangle `tip` px out of the box, with its foot `foot` px inside it
  const tri = (tip: number, foot: number) => {
    const half = (tip + foot) * 0.9;
    return `${w / 2 - half},${h - 4 + foot} ${w / 2},${h - 4 - tip} ${w / 2 + half},${h - 4 + foot}`;
  };
  const extra = side === 'above' ? SHADOW : 0;
  return (
    <View pointerEvents="none" style={[{ position: 'absolute', left: x - w / 2, width: w, height: h }, side === 'below' ? { top: 4 - h } : { bottom: 4 - h, transform: [{ rotate: '180deg' }] }]} testID={part === 'front' ? 'tip-tail' : undefined}>
      <Svg width={w} height={h}>
        {part === 'back' ? <Polygon points={tri(TAIL + extra, 0)} fill={INK} /> : <Polygon points={tri(TAIL - 4 + extra, 0.5)} fill="#fff" />}
        {part === 'front' && <Polygon points={tri(TAIL - 8.5 + extra, 3.5)} fill={S.box} />}
      </Svg>
    </View>
  );
}

function Card({ anchor, prefer = 'below', width, children, testID, H, W, live, onLayout }: Omit<Shown, 'id' | 'close'> & { H: number; W: number; live: boolean; onLayout?: (r: { x: number; y: number; width: number; height: number }) => void }) {
  const insets = useContext(SafeAreaInsetsContext);
  // its height decides the side: it's laid out unseen first
  const [h, setH] = useState<number | null>(null);
  const nowhere = anchor === NOWHERE;
  const at = placeTip({ anchor: nowhere ? { x: W / 2, y: H / 3, w: 0, h: 0 } : anchor, h: h ?? 0, W, H, top: insets?.top, bottom: insets?.bottom, prefer, width });
  const { y, left, w } = at;
  useLayoutEffect(() => {
    if (h !== null) onLayout?.({ x: left, y, width: w, height: h });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [left, y, w, h]);
  return (
    <View
      style={{ position: 'absolute', top: y, left, width: w, opacity: h === null ? 0 : 1 }}
      pointerEvents={live ? 'auto' : 'none'}
      onLayout={(e) => setH(e.nativeEvent.layout.height)}
      testID={live ? testID : undefined}
    >
      {!nowhere && <Tail x={at.tail} side={at.side} part="back" />}
      <View style={styles.box}>
        <ScrollView style={{ maxHeight: at.max - 30 }} contentContainerStyle={{ gap: 10 }} showsVerticalScrollIndicator={false}>
          {children}
        </ScrollView>
      </View>
      {!nowhere && <Tail x={at.tail} side={at.side} part="front" />}
    </View>
  );
}

/**
 * A tooltip pointing at something on screen (its place: tapAnchor): right under it, or above it, wherever it fits. Drawn by the nearest PopoverLayer; touching anything else closes it.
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
  box: { ...sticker, borderRadius: 18, backgroundColor: S.box, paddingHorizontal: 13, paddingVertical: 12 },
});
