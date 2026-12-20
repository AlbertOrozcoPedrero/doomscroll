/**
 * An open pack in the shop, in place of the grid (your profile stays on screen). Rows, top to bottom:
 *   its cards, a hand · the pack (name, picks left, Skip).
 * Cards can be put in any order by dragging them along their row.
 * Cards show their name and a drawing of what they do (EffectArt); tap one for the words (a popover).
 * Drag a card onto USE (the screen shows it over your profile) to use it.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, PanResponder, Platform, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { playSfx } from '../audio/sound';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Choice, OpenPack } from '../game/shop';
import { SaveData } from '../game/types';
import { colors } from '../theme';
import { DragPayload, useDrag } from '../state/drag';
import { HOLD_MS } from './DragSource';
import { GameCard } from './GameCard';
import { Crumble } from './Crumble';
import { ChoiceRow, DragHintLine } from './DetailRows';
import { Anchor, measureOrNull, Popover } from './Popover';

const ND = Platform.OS !== 'web';
const haptic = (f: () => Promise<void>) => {
  if (Platform.OS !== 'web') f().catch(() => {});
};
/** a drag starts once the finger moves this far (less is a tap) */
const DRAG_START = 6;

/** One card of the hand: dealt in once, then still. Drag it (state/drag.ts: a ghost follows the finger, it stays, dimmed); tap: its words. */
/**
 * `fx`: while a card is being used up (consume): `grow` (it comes to the middle, bigger), `pulse` (a gold ring: it's
 * being used), `fly` (it crumbles into squares: Crumble), and `others` for the rest (1 shown, 0 hidden).
 */
function PackCard({ c, w, x, index, count, held, fx, onTap, onMove }: { c: Choice; w: number; x: number; index: number; count: number; held: boolean; fx: { consuming: boolean; grow: Animated.Value; pulse: Animated.Value; fly: Animated.Value; others: Animated.Value }; onTap: (a: Anchor | null) => void; onMove: (pageX: number, pageY: number) => void }) {
  const deal = useRef(new Animated.Value(0)).current;
  // its place along the row: glides there when the hand is reordered
  const pos = useRef(new Animated.Value(x)).current;
  useEffect(() => {
    Animated.spring(pos, { toValue: x, friction: 8, tension: 120, useNativeDriver: false }).start();
  }, [x, pos]);
  const view = useRef<React.ComponentRef<typeof View>>(null);
  useEffect(() => {
    Animated.sequence([Animated.delay(80 + index * 80), Animated.spring(deal, { toValue: 1, friction: 8, tension: 70, useNativeDriver: ND })]).start();
  }, [deal, index]);
  const cb = useRef({ onTap, onMove });
  cb.current = { onTap, onMove };
  const pan = useMemo(() => {
    let dragging = false;
    let hold: ReturnType<typeof setTimeout> | null = null;
    const stopHold = () => {
      if (hold) clearTimeout(hold);
      hold = null;
    };
    // picked up: by moving it, or by holding it a moment (where it can go shows right away)
    const begin = (x: number, y: number) => {
      stopHold();
      dragging = true;
      haptic(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light));
      playSfx('light');
      useDrag.getState().start({ kind: 'card', key: c.key, choiceKind: c.kind }, x, y);
    };
    return PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => !dragging,
      onPanResponderGrant: (e) => {
        const { pageX, pageY } = e.nativeEvent;
        stopHold();
        hold = setTimeout(() => !dragging && begin(pageX, pageY), HOLD_MS);
      },
      onPanResponderMove: (_, g) => {
        if (!dragging) {
          if (Math.abs(g.dx) < DRAG_START && Math.abs(g.dy) < DRAG_START) return;
          begin(g.moveX, g.moveY);
        }
        useDrag.getState().move(g.moveX, g.moveY);
        cb.current.onMove(g.moveX, g.moveY);
      },
      onPanResponderRelease: () => {
        stopHold();
        if (dragging) {
          dragging = false;
          useDrag.getState().end();
        } else measureOrNull(view, (a) => cb.current.onTap(a));
      },
      onPanResponderTerminate: () => {
        stopHold();
        if (dragging) useDrag.getState().cancel();
        dragging = false;
      },
    });
  }, [c.key, c.kind]);
  // a hand of cards: a gentle fan
  const mid = (count - 1) / 2;
  // (the card being used: straight, centred)
  const tilt = fx.consuming ? 0 : (index - mid) * 4;
  const drop = fx.consuming ? 0 : Math.abs(index - mid) * 6;
  const h = w * 1.42;
  return (
    <Animated.View style={{ position: 'absolute', top: 0, left: pos, zIndex: fx.consuming ? 5 : 1 }}>
    <Animated.View
      style={
        fx.consuming
          ? {
              // gone as it crumbles
              opacity: fx.fly.interpolate({ inputRange: [0, 0.3, 1], outputRange: [1, 0, 0] }),
              transform: [{ scale: Animated.multiply(fx.grow.interpolate({ inputRange: [0, 1], outputRange: [1, USED_BIG] }), fx.pulse.interpolate({ inputRange: [0, 0.35, 1], outputRange: [1, 1.1, 1] })) }],
            }
          : { opacity: fx.others }
      }
      testID={fx.consuming ? `consuming-${c.key}` : undefined}
    >
    <Animated.View
      ref={view}
      collapsable={false}
      {...pan.panHandlers}
      style={{
        width: w,
        height: h,
        opacity: Animated.multiply(deal, held ? 0.3 : 1),
        transform: [{ translateY: Animated.add(drop, deal.interpolate({ inputRange: [0, 1], outputRange: [50, 0] })) }, { rotate: `${tilt}deg` }],
      }}
      testID={`shop-card-${c.key}`}
      accessibilityRole="button"
      accessibilityLabel={c.title}
      onAccessibilityTap={() => measureOrNull(view, (a) => cb.current.onTap(a))}
    >
      <GameCard c={c} w={w} />
      {fx.consuming && <Animated.View pointerEvents="none" style={[styles.usedRing, { opacity: fx.pulse.interpolate({ inputRange: [0, 0.15, 1], outputRange: [0, 0.75, 0] }), transform: [{ scale: fx.pulse.interpolate({ inputRange: [0, 1], outputRange: [0.95, 1.3] }) }] }]} />}
    </Animated.View>
    </Animated.View>
    </Animated.View>
  );
}

/** a card being used up (as the night prize packs' used cards): the others hide, it goes to the middle growing,
 * waits a moment, a gold ring pulses and it crumbles into squares; then the rest come back */
const CONSUME = { hide: 220, toCentre: 380, still: 240, pulse: 360, crumble: 620, back: 260 };
const USED_BIG = 1.3;

// The screen's USE zone goes through the open pack: a card used up (boosts, account upgrades). The pack on screen
// registers how.
type PackUse = { why: (d: DragPayload) => string | null; drop: (d: DragPayload) => void };
let packUseHook: PackUse | null = null;
/** USE with the open pack: why it can't take `d` now (null: it can), and using it (its animation plays first) */
export const packUse: PackUse = {
  why: (d) => (packUseHook ? packUseHook.why(d) : 'No pack open'),
  drop: (d) => packUseHook?.drop(d),
};

/** `order` with `id` moved to `to` */
const moveTo = (order: string[], id: string, to: number) => {
  const rest = order.filter((x) => x !== id);
  rest.splice(Math.max(0, Math.min(rest.length, to)), 0, id);
  return rest;
};
/** keeps a saved order for what's still there, new ones at the end */
const ordered = (ids: string[], order: string[]) => [...order.filter((x) => ids.includes(x)), ...ids.filter((x) => !order.includes(x))];

export function ShopPack({
  open, save, onPick, onSkip,
}: {
  open: OpenPack;
  save: SaveData;
  /** take a boost / account card */
  onPick: (c: Choice) => void;
  onSkip: () => void;
}) {
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  // the order you put the cards in (drag them along their row)
  const [cardOrder, setCardOrder] = useState<string[]>([]);
  const left = open.choices.filter((c) => !open.taken.includes(c.key));
  const choices = ordered(left.map((c) => c.key), cardOrder).map((k) => left.find((c) => c.key === k)!);
  const [consuming, setConsuming] = useState<string | null>(null);
  const grow = useRef(new Animated.Value(0)).current;
  const pulse = useRef(new Animated.Value(0)).current;
  const fly = useRef(new Animated.Value(0)).current;
  const others = useRef(new Animated.Value(1)).current;
  /** a card used up: the others hide, it goes to the middle of the row, a gold ring pulses and it crumbles into squares; then `commit`, and the rest come back */
  const consume = (key: string, commit: () => void) => {
    setConsuming(key);
    grow.setValue(0);
    pulse.setValue(0);
    fly.setValue(0);
    Animated.timing(others, { toValue: 0, duration: CONSUME.hide, useNativeDriver: ND }).start();
    Animated.sequence([
      Animated.timing(grow, { toValue: 1, duration: CONSUME.toCentre, easing: Easing.out(Easing.cubic), useNativeDriver: ND }),
      Animated.delay(CONSUME.still),
      // it crumbles right at the ring's peak
      Animated.parallel([
        Animated.timing(pulse, { toValue: 1, duration: CONSUME.pulse, easing: Easing.out(Easing.quad), useNativeDriver: ND }),
        Animated.sequence([Animated.delay(60), Animated.timing(fly, { toValue: 1, duration: CONSUME.crumble, easing: Easing.out(Easing.cubic), useNativeDriver: ND })]),
      ]),
    ]).start(() => {
      commit();
      setConsuming(null);
      Animated.timing(others, { toValue: 1, duration: CONSUME.back, delay: 60, useNativeDriver: ND }).start();
    });
    setTimeout(() => {
      haptic(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy));
      playSfx('heavy');
    }, CONSUME.toCentre + CONSUME.still + 60);
  };
  const [detail, setDetail] = useState<{ key: string; anchor: Anchor | null } | null>(null);
  const drag = useDrag((s) => s.drag);
  const heldKey = drag?.kind === 'card' ? drag.key : null;

  const n = choices.length;
  // everything shrinks a little on short screens so the rows always fit (`fit`, from the space it has)
  const [space, setSpace] = useState(0);
  const FOOT_H = 64 + insets.bottom + 14;
  const natural = (k: number) => 10 + 10 + 22 + 104 * k * 1.42 + 16 + 10 + FOOT_H;
  // natural(k) = A + B·k: the largest k (up to 1, at least 0.6) that fits
  const fit = space ? Math.max(0.6, Math.min(1, (space - natural(0)) / (natural(1) - natural(0)))) : 1;
  const w = Math.min((n <= 3 ? 104 : 86) * fit, (width - 32 - (n - 1) * 8) / Math.max(n, 3));
  // the row: cards at fixed places along it (centred), so they can glide when reordered
  const rowW = width - 32;
  const cardStep = w + 8;
  const cardX0 = (rowW - (n * w + (n - 1) * 8)) / 2;
  const cardsRow = useRef<React.ComponentRef<typeof View>>(null);
  const cardsAt = useRef<{ x: number; y: number; w: number; h: number } | null>(null);
  const measureCards = () => cardsRow.current?.measureInWindow?.((x: number, y: number, ww: number, hh: number) => (cardsAt.current = { x, y, w: ww, h: hh }));
  /** a card held over its own row: the hand makes room where it would go */
  const cardMoved = (key: string, pageX: number, pageY: number) => {
    const r = cardsAt.current;
    if (!r || pageY < r.y - 24 || pageY > r.y + r.h + 12) return;
    const to = Math.max(0, Math.min(n - 1, Math.floor((pageX - r.x - cardX0 + 4) / cardStep)));
    const keys = choices.map((c) => c.key);
    if (keys.indexOf(key) !== to) setCardOrder(moveTo(keys, key, to));
  };
  // USE (the screen's zone, over your profile): boosts and account upgrades of this pack (drag and drop only)
  const middleWhy = (_d: DragPayload): string | null => null;
  const dropMiddle = (d: DragPayload) => {
    const c = d.kind === 'card' ? choices.find((x) => x.key === d.key) : null;
    if (!c) return;
    consume(c.key, () => onPick(c));
  };

  const useRef_ = useRef({ why: middleWhy, drop: dropMiddle });
  useRef_.current = { why: middleWhy, drop: dropMiddle };
  useEffect(() => {
    packUseHook = { why: (d) => useRef_.current.why(d), drop: (d) => useRef_.current.drop(d) };
    return () => {
      packUseHook = null;
    };
  }, []);

  const detailCard = detail ? choices.find((c) => c.key === detail.key) : null;

  const cardH = w * 1.42 + Math.abs(0 - (n - 1) / 2) * 6 + 10;
  return (
    // (nothing to touch while a card is being used up)
    <View style={styles.wrap} testID="shop-pack" pointerEvents={consuming ? 'none' : 'auto'} onLayout={(e) => setSpace(e.nativeEvent.layout.height)}>
      {/* its cards, on top: drag one along the row to move it, up onto USE to use it */}
      <View ref={cardsRow} collapsable={false} onLayout={measureCards} style={[styles.cards, { width: rowW, height: cardH }]} testID="pack-cards">
        {choices.map((c, i) => (
          <PackCard
            key={c.key}
            c={c}
            w={w}
            x={consuming === c.key ? (rowW - w) / 2 : cardX0 + i * cardStep}
            index={i}
            count={choices.length}
            held={heldKey === c.key}
            fx={{ consuming: consuming === c.key, grow, pulse, fly, others }}
            onTap={(anchor) => setDetail((d) => (d?.key === c.key ? null : { key: c.key, anchor }))}
            onMove={(px, py) => cardMoved(c.key, px, py)}
          />
        ))}
        {consuming && <Crumble t={fly} x={rowW / 2} y={(w * 1.42) / 2} w={w * USED_BIG} h={w * 1.42 * USED_BIG} rarity={choices.find((c) => c.key === consuming)?.rarity} />}
      </View>


      <View style={{ flex: 1 }} />

      {/* the pack: name, picks, Skip */}
      <View style={[styles.foot, { paddingBottom: insets.bottom + 14 }]} testID="pack-foot">
        <View style={styles.head}>
          <View style={{ alignItems: 'center', flexShrink: 1 }}>
            <Text style={styles.title} numberOfLines={1}>{open.pack.name}</Text>
            <Text style={styles.sub} testID="shop-pack-picks">{open.picksLeft === 1 ? 'Pick 1' : `Pick ${open.picksLeft}`}</Text>
          </View>
          <Pressable onPress={onSkip} style={styles.skip} testID="pack-skip">
            <Text style={styles.skipText}>{open.taken.length ? 'Done' : 'Skip'}</Text>
          </Pressable>
        </View>
      </View>

      <Popover anchor={detail ? detail.anchor ?? { x: 150, y: 260, w: 80, h: 80 } : null} onClose={() => setDetail(null)} testID="pack-detail">
        {detailCard && (
          <>
            <ChoiceRow kind={detailCard.kind} keyId={detailCard.key} save={save} testID={`detail-card-${detailCard.key}`} />
            <DragHintLine text="Drag it up onto USE to use it" />
          </>
        )}
      </Popover>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, paddingTop: 10, gap: 10 },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16, gap: 28 },
  title: { color: colors.text, fontWeight: '900', fontSize: 20 },
  sub: { color: '#ffd23f', fontWeight: '900', fontSize: 13 },
  skip: { borderWidth: 2, borderColor: 'rgba(255,255,255,0.6)', borderRadius: 14, paddingVertical: 8, paddingHorizontal: 18, backgroundColor: '#1d1c29' },
  skipText: { color: '#fff', fontWeight: '800', fontSize: 14 },
  cards: { alignSelf: 'center', marginTop: 12 },
  foot: { paddingTop: 16, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: 'rgba(255,255,255,0.12)' },
  usedRing: { position: 'absolute', left: -6, top: -6, right: -6, bottom: -6, borderRadius: 18, borderWidth: 3, borderColor: '#ffcc33' },
});
