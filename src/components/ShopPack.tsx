/**
 * An open pack in the shop, in place of the grid (your profile and the friends / items bar stay on screen,
 * so you can sell to make room, or use a bag item). Rows, top to bottom:
 *   posts of your feed (Edit / Hashtag packs: 6 posts to use their cards on; they slide in from the right) ·
 *   its cards, a hand · the pack (name, picks left, Skip), where USE shows while you hold something used here.
 * Posts and cards can be put in any order by dragging them along their row.
 * Cards show their name and a drawing of what they do (EffectArt); tap one for the words (a popover).
 * Drag a card where it goes: a friend or an item onto your bar (the screen shows ADD FRIEND / TO YOUR BAG there),
 * a boost or a tarot card down onto USE (over the pack's name). Tarot cards need posts: tap posts first (they rise a little);
 * long-press a post to see what it is and what it gives. A feed item from your bag can be dragged onto USE too
 * (it doesn't take a pick). Use it or lose it: tarot cards never go to the bag from a pack.
 */
import { LiftShadow } from './LiftShadow';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, PanResponder, Platform, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { bagItemBlock, Choice, isTarot, OpenPack, packHand, postValues, tarotBlock, tarotPicks } from '../game/shop';
import { changes } from '../game/deck';
import { itemDeckChange } from '../game/items';
import { TYPE_MAP } from '../game/content';
import { DeckCard, SaveData } from '../game/types';
import { colors } from '../theme';
import { DragPayload, useDrag } from '../state/drag';
import { HOLD_MS } from './DragSource';
import { DropZone, ZONE_COLORS, zoneStyle, ZoneWords } from './DropZone';
import { after, DeckCardTile, PostInfo } from './DeckCards';
import { RichText, TagChip } from './Chips';
import { FilterChip } from './FilterLook';
import { edgeOf, GameCard } from './GameCard';
import { ChoiceRow, DragHintLine } from './DetailRows';
import { Anchor, measureOrNull, Popover } from './Popover';

const ND = Platform.OS !== 'web';
const haptic = (f: () => Promise<void>) => {
  if (Platform.OS !== 'web') f().catch(() => {});
};
/** a drag starts once the finger moves this far (less is a tap) */
const DRAG_START = 6;
/** a used feed card: how long its posts shine before it's saved */
const APPLY_MS = 900;

/** Where a card of the pack goes: the bar (friends, items) or the middle (boosts, tarot cards) */
export const cardGoesToBar = (c: Pick<Choice, 'kind' | 'key'>) => c.kind === 'friends' || (c.kind === 'items' && !isTarot(c));

/** One card of the hand: dealt in once, then still. Drag it (state/drag.ts: a ghost follows the finger, it stays, dimmed); tap: its words. */
/**
 * `fx`: while a card is being used up (consume): `boom` for that card (0 → 0.5 it charges, → 1 it bursts), `others`
 * for the rest (1 shown, 0 hidden).
 */
function PackCard({ c, w, x, index, count, held, fx, onTap, onMove }: { c: Choice; w: number; x: number; index: number; count: number; held: boolean; fx: { consuming: boolean; boom: Animated.Value; others: Animated.Value }; onTap: (a: Anchor | null) => void; onMove: (pageX: number, pageY: number) => void }) {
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
              opacity: fx.boom.interpolate({ inputRange: [0, 0.5, 0.75, 1], outputRange: [1, 1, 0.6, 0] }),
              transform: [
                { scale: fx.boom.interpolate({ inputRange: [0, 0.5, 1], outputRange: [1, 1.22, 1.9] }) },
                // a little shake while it charges
                { rotate: fx.boom.interpolate({ inputRange: [0, 0.2, 0.3, 0.4, 0.5, 1], outputRange: ['0deg', '-4deg', '4deg', '-3deg', '0deg', '0deg'] }) },
              ],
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
    </Animated.View>
    </Animated.View>
    </Animated.View>
  );
}

/** A used card bursting: a flash, a ring and sparks flying out (driven by the same `boom`, from 0.5 to 1) */
function Burst({ boom, x, y, color }: { boom: Animated.Value; x: number; y: number; color: string }) {
  const sparks = 12;
  const on = boom.interpolate({ inputRange: [0, 0.5, 0.55, 1], outputRange: [0, 0, 1, 0] });
  const out = boom.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, 0, 1], extrapolate: 'clamp' });
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: x, top: y, zIndex: 6 }} testID="card-burst">
      <Animated.View style={[styles.flash, { opacity: on, transform: [{ scale: out.interpolate({ inputRange: [0, 1], outputRange: [0.3, 2.6] }) }] }]} />
      <Animated.View style={[styles.ring, { borderColor: color, opacity: on, transform: [{ scale: out.interpolate({ inputRange: [0, 1], outputRange: [0.4, 3.2] }) }] }]} />
      {Array.from({ length: sparks }, (_, i) => {
        const a = (i / sparks) * Math.PI * 2;
        const d = 90 + (i % 3) * 22;
        return (
          <Animated.View
            key={i}
            style={[
              styles.spark,
              { backgroundColor: i % 2 ? color : '#fff', opacity: on, transform: [{ translateX: out.interpolate({ inputRange: [0, 1], outputRange: [0, Math.cos(a) * d] }) }, { translateY: out.interpolate({ inputRange: [0, 1], outputRange: [0, Math.sin(a) * d] }) }, { scale: out.interpolate({ inputRange: [0, 1], outputRange: [1.4, 0.4] }) }] },
            ]}
          />
        );
      })}
    </View>
  );
}

/** a card being used up: the others hide, it goes to the middle, charges, bursts */
const CONSUME = { hide: 160, toCentre: 230, charge: 230, burst: 300, back: 220 };

// the screen's USE over your bar (packs without posts) uses a card up through the open pack
let consumeHook: ((key: string, commit: () => void) => void) | null = null;
/** Use up a card of the open pack (its animation, then `commit`); straight to `commit` if no pack is on screen */
export function consumeCard(key: string, commit: () => void) {
  if (consumeHook) consumeHook(key, commit);
  else commit();
}

/** posts slide in from the right, quickly, one after another */
const POST_IN_MS = 200;
const POST_STAGGER_MS = 35;

/**
 * A post of the pack's hand: slides in from the right; tap to select (it rises), long-press for what it is,
 * drag it to put it somewhere else among the posts.
 */
function HandPost({ card, size, x, y, index, on, lit, onTap, onInfo, onDrag, onDragEnd }: { card: Pick<DeckCard, 'id' | 'type' | 'rarity' | 'seal' | 'filter'>; size: number; x: number; y: number; index: number; on: boolean; lit: boolean; onTap: () => void; onInfo: (a: Anchor | null) => void; onDrag: (x: number, y: number) => void; onDragEnd: () => void }) {
  const { width } = useWindowDimensions();
  const up = useRef(new Animated.Value(on ? 1 : 0)).current;
  const enter = useRef(new Animated.Value(0)).current;
  const pos = useRef(new Animated.ValueXY({ x, y })).current;
  const dragging = useRef(false);
  const [lifted, setLifted] = useState(false);
  const at = useRef({ x, y });
  at.current = { x, y };
  const view = useRef<React.ComponentRef<typeof View>>(null);
  useEffect(() => {
    Animated.timing(enter, { toValue: 1, duration: POST_IN_MS, delay: index * POST_STAGGER_MS, easing: Easing.out(Easing.cubic), useNativeDriver: ND }).start();
    // (only when it first shows)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    Animated.spring(up, { toValue: on ? 1 : 0, friction: 7, tension: 140, useNativeDriver: ND }).start();
  }, [on, up]);
  useEffect(() => {
    if (!dragging.current) Animated.spring(pos, { toValue: { x, y }, friction: 8, tension: 120, useNativeDriver: false }).start();
  }, [x, y, pos]);
  const cb = useRef({ onDrag, onDragEnd });
  cb.current = { onDrag, onDragEnd };
  const pan = useMemo(() => {
    let base = { x: 0, y: 0 };
    const end = () => {
      dragging.current = false;
      setLifted(false);
      cb.current.onDragEnd();
      Animated.spring(pos, { toValue: at.current, friction: 8, tension: 120, useNativeDriver: false }).start();
    };
    return PanResponder.create({
      // a move takes it from the tap / long-press: it's being put somewhere else among the posts
      onMoveShouldSetPanResponderCapture: (_, g) => Math.hypot(g.dx, g.dy) > DRAG_START,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: () => {
        dragging.current = true;
        base = at.current;
        setLifted(true);
        haptic(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light));
      },
      onPanResponderMove: (_, g) => {
        pos.setValue({ x: base.x + g.dx, y: base.y + g.dy });
        cb.current.onDrag(base.x + g.dx, base.y + g.dy);
      },
      onPanResponderRelease: end,
      onPanResponderTerminate: end,
    });
  }, [pos]);
  return (
    <Animated.View {...pan.panHandlers} style={[styles.postSlot, { left: pos.x, top: pos.y, zIndex: lifted ? 10 : 1 }]} testID={`slot-pack-post-${card.id}`}>
      <Animated.View style={{ transform: [{ translateX: enter.interpolate({ inputRange: [0, 1], outputRange: [width, 0] }) }, { scale: lifted ? 1.12 : 1 }] }}>
        {lifted && <LiftShadow w={size} h={size * 1.3} r={7} />}
        <Pressable
          ref={view}
          onPress={onTap}
          onLongPress={() => measureOrNull(view, onInfo)}
          delayLongPress={350}
          style={[styles.post, lit && styles.postLit]}
          testID={`pack-post-${card.id}`}
          accessibilityRole="button"
          accessibilityState={{ selected: on }}
        >
          <Animated.View style={{ transform: [{ translateY: up.interpolate({ inputRange: [0, 1], outputRange: [0, -16] }) }] }} testID={on ? `pack-post-${card.id}-on` : undefined}>
            <DeckCardTile card={card} size={size} />
          </Animated.View>
        </Pressable>
      </Animated.View>
    </Animated.View>
  );
}

/** `order` with `id` moved to `to` */
const moveTo = (order: string[], id: string, to: number) => {
  const rest = order.filter((x) => x !== id);
  rest.splice(Math.max(0, Math.min(rest.length, to)), 0, id);
  return rest;
};
/** keeps a saved order for what's still there, new ones at the end */
const ordered = (ids: string[], order: string[]) => [...order.filter((x) => ids.includes(x)), ...ids.filter((x) => !order.includes(x))];

export function ShopPack({
  open, save, onPick, onUseTarot, onUseBagItem, onSkip,
}: {
  open: OpenPack;
  save: SaveData;
  /** take a friend / item / boost card */
  onPick: (c: Choice) => void;
  onUseTarot: (c: Choice, postIds: string[]) => void;
  onUseBagItem: (index: number, postIds: string[]) => void;
  onSkip: () => void;
}) {
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  // the order you put the cards and posts in (drag them along their row)
  const [cardOrder, setCardOrder] = useState<string[]>([]);
  const [postOrder, setPostOrder] = useState<string[]>([]);
  const left = open.choices.filter((c) => !open.taken.includes(c.key));
  const choices = ordered(left.map((c) => c.key), cardOrder).map((k) => left.find((c) => c.key === k)!);
  const hand = ordered(packHand(save), postOrder);
  const [posts, setPosts] = useState<string[]>([]);
  const [applied, setApplied] = useState<{ key: string; ids: string[] } | null>(null);
  const [consuming, setConsuming] = useState<string | null>(null);
  const boom = useRef(new Animated.Value(0)).current;
  const others = useRef(new Animated.Value(1)).current;
  /** a card used up: the others hide, it goes to the middle of the row, charges and bursts; then `commit`, and the rest come back */
  const consume = (key: string, commit: () => void) => {
    setConsuming(key);
    boom.setValue(0);
    Animated.timing(others, { toValue: 0, duration: CONSUME.hide, useNativeDriver: ND }).start();
    Animated.sequence([
      Animated.delay(CONSUME.toCentre),
      Animated.timing(boom, { toValue: 0.5, duration: CONSUME.charge, easing: Easing.out(Easing.quad), useNativeDriver: ND }),
      Animated.timing(boom, { toValue: 1, duration: CONSUME.burst, easing: Easing.out(Easing.cubic), useNativeDriver: ND }),
    ]).start(() => {
      commit();
      setConsuming(null);
      boom.setValue(0);
      Animated.timing(others, { toValue: 1, duration: CONSUME.back, delay: 60, useNativeDriver: ND }).start();
    });
    setTimeout(() => haptic(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy)), CONSUME.toCentre + CONSUME.charge);
  };
  const consumeRef = useRef(consume);
  consumeRef.current = consume;
  useEffect(() => {
    consumeHook = (k, commit) => consumeRef.current(k, commit);
    return () => {
      consumeHook = null;
    };
  }, []);
  const [detail, setDetail] = useState<{ what: 'card' | 'post'; key: string; anchor: Anchor | null } | null>(null);
  const drag = useDrag((s) => s.drag);
  const heldKey = drag?.kind === 'card' ? drag.key : null;
  // how many posts can be selected: the most any card here (or a feed item in your bag) takes
  const maxPosts = Math.max(1, ...choices.filter(isTarot).map((c) => tarotPicks(save, c.key)), ...save.items.filter((k) => itemDeckChange(k)).map((k) => tarotPicks(save, k)));

  const n = choices.length;
  // everything shrinks a little on short screens so the rows always fit (`fit`, from the space it has)
  const [space, setSpace] = useState(0);
  const handRows = Math.ceil(packHand(save).length / 4);
  const FOOT_H = 64 + insets.bottom + 14;
  const natural = (k: number) => 10 + (handRows ? 16 + handRows * (58 * k * 1.3 + 22) : 0) + 10 + 22 + 104 * k * 1.42 + 16 + 10 + FOOT_H;
  // natural(k) = A + B·k: the largest k (up to 1, at least 0.6) that fits
  const fit = space ? Math.max(0.6, Math.min(1, (space - natural(0)) / (natural(1) - natural(0)))) : 1;
  const w = Math.min((n <= 3 ? 104 : 86) * fit, (width - 32 - (n - 1) * 8) / Math.max(n, 3));
  // posts: 2 rows of 4
  const COLS = 4;
  const GAP = 14;
  const postW = Math.min(58 * fit, (width - 32 - (COLS - 1) * GAP) / COLS);
  const postH = postW * 1.3;
  const rowStep = postH + GAP + 8;
  // rows: cards / posts at fixed places along the row (centred), so they can glide when reordered
  const rowW = width - 32;
  const cardStep = w + 8;
  const cardX0 = (rowW - (n * w + (n - 1) * 8)) / 2;
  const postStep = postW + GAP;
  const postX0 = (rowW - (COLS * postW + (COLS - 1) * GAP)) / 2;
  const rows = Math.ceil(hand.length / COLS);
  const slotOf = (i: number) => ({ x: postX0 + (i % COLS) * postStep, y: 16 + Math.floor(i / COLS) * rowStep });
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
  const postMoved = (id: string, x: number, y: number) => {
    const col = Math.max(0, Math.min(COLS - 1, Math.round((x - postX0) / postStep)));
    const row = Math.max(0, Math.min(rows - 1, Math.round((y - 16) / rowStep)));
    const to = Math.min(hand.length - 1, row * COLS + col);
    if (hand.indexOf(id) !== to) setPostOrder(moveTo(hand, id, to));
  };

  const togglePost = (id: string) => {
    if (applied) return;
    haptic(() => Haptics.selectionAsync());
    setPosts((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id].slice(-maxPosts)));
  };
  /** a feed card / bag item used on the selected posts: they shine with their new look, then it's saved */
  const shine = (key: string, commit: () => void) => {
    const ids = posts.slice();
    setPosts([]);
    setApplied({ key, ids });
    haptic(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success));
    setTimeout(() => {
      setApplied(null);
      commit();
    }, APPLY_MS);
  };

  // USE over the pack's name (packs with posts): tarot cards, boosts and feed items from your bag (drag and drop
  // only). Packs without posts use their boosts over your bar (the screen's zone)
  const usesMiddle = (d: DragPayload) =>
    hand.length > 0 && ((d.kind === 'card' && !cardGoesToBar({ kind: d.choiceKind as Choice['kind'], key: d.key })) || (d.kind === 'item' && !!itemDeckChange(d.key)));
  const middleWhy = (d: DragPayload): string | null => {
    if (applied) return 'Wait…';
    if (d.kind === 'item') return bagItemBlock(save, d.index, posts);
    if (d.kind === 'card' && isTarot({ kind: 'items', key: d.key })) return tarotBlock(save, d.key, posts);
    return null;
  };
  const dropMiddle = (d: DragPayload) => {
    if (d.kind === 'item') {
      const ids = posts.slice();
      shine(d.key, () => onUseBagItem(d.index, ids));
      return;
    }
    const c = d.kind === 'card' ? choices.find((x) => x.key === d.key) : null;
    if (!c) return;
    if (isTarot(c)) {
      // the posts take their new look while the card is used up
      const ids = posts.slice();
      setPosts([]);
      setApplied({ key: c.key, ids });
      haptic(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success));
      consume(c.key, () => {
        setApplied(null);
        onUseTarot(c, ids);
      });
    } else consume(c.key, () => onPick(c));
  };

  const detailCard = detail?.what === 'card' ? choices.find((c) => c.key === detail.key) : null;
  const detailPost = detail?.what === 'post' ? save.deck.find((d) => d.id === detail.key) : null;

  const cardH = w * 1.42 + Math.abs(0 - (n - 1) / 2) * 6 + 10;
  return (
    // (nothing to touch while a card is being used up)
    <View style={styles.wrap} testID="shop-pack" pointerEvents={consuming ? 'none' : 'auto'} onLayout={(e) => setSpace(e.nativeEvent.layout.height)}>
      {/* posts of your feed: on top, they slide in from the right */}
      {hand.length > 0 && (
        <View style={styles.handWrap} testID="pack-hand">
          <View style={[styles.hand, { width: rowW, height: 16 + rows * rowStep - GAP }]}>
            {hand.map((id, i) => {
              const saved = save.deck.find((d) => d.id === id);
              if (!saved) return null;
              const ach = applied ? itemDeckChange(applied.key) : null;
              const lit = !!ach && applied!.ids.includes(id) && changes(saved, ach);
              return (
                <HandPost
                  key={id}
                  card={lit ? { ...saved, ...after(saved, ach!) } : saved}
                  size={postW}
                  x={slotOf(i).x}
                  y={slotOf(i).y}
                  index={i}
                  on={posts.includes(id)}
                  lit={lit}
                  onTap={() => togglePost(id)}
                  onInfo={(anchor) => setDetail((d) => (d?.what === 'post' && d.key === id ? null : { what: 'post', key: id, anchor }))}
                  onDrag={(x, y) => postMoved(id, x, y)}
                  onDragEnd={() => undefined}
                />
              );
            })}
          </View>
        </View>
      )}

      {/* its cards: drag one along the row to move it, down onto USE to use it, up onto your bar to take it */}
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
            fx={{ consuming: consuming === c.key, boom, others }}
            onTap={(anchor) => setDetail((d) => (d?.what === 'card' && d.key === c.key ? null : { what: 'card', key: c.key, anchor }))}
            onMove={(px, py) => cardMoved(c.key, px, py)}
          />
        ))}
        {consuming && <Burst boom={boom} x={rowW / 2} y={(w * 1.42) / 2} color={edgeOf(choices.find((c) => c.key === consuming)?.rarity)[0]} />}
      </View>

      <View style={{ flex: 1 }} />

      {/* the pack: name, picks, Skip; USE covers it while you hold something that's used here */}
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
        <DropZone id="pack-use" shows={usesMiddle} why={middleWhy} onDrop={dropMiddle} style={[StyleSheet.absoluteFill, { bottom: insets.bottom + 8, top: 4, left: 12, right: 12 }]}>
          {({ hover, why }) => (
            <View style={zoneStyle(hover, !!why, ZONE_COLORS.use)}>
              <ZoneWords label={why ?? 'USE'} testID="pack-use-hint" />
            </View>
          )}
        </DropZone>
      </View>

      <Popover anchor={detail ? detail.anchor ?? { x: 150, y: 260, w: 80, h: 80 } : null} onClose={() => setDetail(null)} testID="pack-detail">
        {detailCard && (
          <>
            <ChoiceRow kind={detailCard.kind} keyId={detailCard.key} save={save} testID={`detail-card-${detailCard.key}`} />
            <DragHintLine text={cardGoesToBar(detailCard) ? 'Drag it onto your bar to take it' : isTarot(detailCard) ? 'Select posts, then drag it down onto the pack' : hand.length ? 'Drag it down onto the pack to use it' : 'Drag it up onto your bar to use it'} />
          </>
        )}
        {detailPost && <PostInfo save={save} card={detailPost} />}
      </Popover>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, paddingTop: 10, gap: 10, backgroundColor: colors.bg },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16, gap: 28 },
  title: { color: colors.text, fontWeight: '900', fontSize: 20 },
  sub: { color: '#ffd23f', fontWeight: '900', fontSize: 13 },
  skip: { borderWidth: 2, borderColor: 'rgba(255,255,255,0.6)', borderRadius: 14, paddingVertical: 8, paddingHorizontal: 18, backgroundColor: '#1d1c29' },
  skipText: { color: '#fff', fontWeight: '800', fontSize: 14 },
  cards: { alignSelf: 'center', marginTop: 22 },
  foot: { paddingTop: 16, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: 'rgba(255,255,255,0.12)' },
  useText: { color: '#fff', fontWeight: '900', fontSize: 18, letterSpacing: 1.5 },
  useSub: { color: '#fff', fontWeight: '700', fontSize: 12, opacity: 0.9 },
  handWrap: { paddingHorizontal: 16, gap: 8, alignItems: 'center' },
  hand: { marginTop: 2 },
  flash: { position: 'absolute', left: -40, top: -40, width: 80, height: 80, borderRadius: 40, backgroundColor: '#fff' },
  ring: { position: 'absolute', left: -40, top: -40, width: 80, height: 80, borderRadius: 40, borderWidth: 4 },
  spark: { position: 'absolute', left: -5, top: -5, width: 10, height: 10, borderRadius: 5 },
  postSlot: { position: 'absolute', top: 0, left: 0 },
  post: { alignItems: 'center', justifyContent: 'center', borderRadius: 10 },
  postLit: { shadowColor: '#ffd23f', shadowOpacity: 1, shadowRadius: 12, shadowOffset: { width: 0, height: 0 }, elevation: 12 },
});
