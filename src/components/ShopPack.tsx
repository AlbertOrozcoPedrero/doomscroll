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
import { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, PanResponder, Platform, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { bagItemBlock, Choice, isTarot, OpenPack, packHand, postValues, tarotBlock, tarotPicks } from '../game/shop';
import { changes } from '../game/deck';
import { itemDeckChange, itemInfo } from '../game/items';
import { TYPE_MAP } from '../game/content';
import { DeckCard, SaveData } from '../game/types';
import { colors } from '../theme';
import { DragPayload, useDrag } from '../state/drag';
import { HOLD_MS } from './DragSource';
import { DropZone, ZONE_COLORS, zoneStyle, ZoneWords } from './DropZone';
import { after, DeckCardTile, PostInfo } from './DeckCards';
import { RichText, TagChip } from './Chips';
import { FilterChip } from './FilterLook';
import { EffectArt } from './EffectArt';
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
const EDGE: Record<string, [string, string]> = {
  common: ['#4a4a60', '#2a2a36'],
  uncommon: ['#9bf0bf', '#1f9d57'],
  rare: ['#9cc0ff', '#2f5fe0'],
  legend: ['#fff1a8', '#ffb300'],
};

/** Where a card of the pack goes: the bar (friends, items) or the middle (boosts, tarot cards) */
export const cardGoesToBar = (c: Pick<Choice, 'kind' | 'key'>) => c.kind === 'friends' || (c.kind === 'items' && !isTarot(c));

/** One card of the hand: dealt in once, then still. Drag it (state/drag.ts: a ghost follows the finger, it stays, dimmed); tap: its words. */
function PackCard({ c, w, x, index, count, held, onTap, onMove }: { c: Choice; w: number; x: number; index: number; count: number; held: boolean; onTap: (a: Anchor | null) => void; onMove: (pageX: number, pageY: number) => void }) {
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
  const tilt = (index - mid) * 4;
  const drop = Math.abs(index - mid) * 6;
  const h = w * 1.42;
  return (
    <Animated.View style={{ position: 'absolute', top: 0, left: pos }}>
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
      <LinearGradient colors={EDGE[c.rarity ?? 'common'] ?? EDGE.common} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.edge}>
        <View style={styles.card}>
          <Text style={styles.name} numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.75}>
            {c.title.split(' · ')[0]}
          </Text>
          <View style={styles.art}>
            <EffectArt c={c} size={w} />
          </View>
        </View>
      </LinearGradient>
    </Animated.View>
    </Animated.View>
  );
}

/** posts slide in from the right, quickly, one after another */
const POST_IN_MS = 200;
const POST_STAGGER_MS = 35;

/**
 * A post of the pack's hand: slides in from the right; tap to select (it rises), long-press for what it is,
 * drag it along the row to put it somewhere else.
 */
function HandPost({ card, size, x, index, on, lit, onTap, onInfo, onDragX, onDragEnd }: { card: Pick<DeckCard, 'id' | 'type' | 'rarity' | 'seal' | 'filter'>; size: number; x: number; index: number; on: boolean; lit: boolean; onTap: () => void; onInfo: (a: Anchor | null) => void; onDragX: (x: number) => void; onDragEnd: () => void }) {
  const { width } = useWindowDimensions();
  const up = useRef(new Animated.Value(on ? 1 : 0)).current;
  const enter = useRef(new Animated.Value(0)).current;
  const pos = useRef(new Animated.Value(x)).current;
  const dragging = useRef(false);
  const [lifted, setLifted] = useState(false);
  const xRef = useRef(x);
  xRef.current = x;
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
    if (!dragging.current) Animated.spring(pos, { toValue: x, friction: 8, tension: 120, useNativeDriver: false }).start();
  }, [x, pos]);
  const cb = useRef({ onDragX, onDragEnd });
  cb.current = { onDragX, onDragEnd };
  const pan = useMemo(() => {
    let base = 0;
    const end = () => {
      dragging.current = false;
      setLifted(false);
      cb.current.onDragEnd();
      Animated.spring(pos, { toValue: xRef.current, friction: 8, tension: 120, useNativeDriver: false }).start();
    };
    return PanResponder.create({
      // a sideways move takes it from the tap / long-press: it's being moved along the row
      onMoveShouldSetPanResponderCapture: (_, g) => Math.abs(g.dx) > DRAG_START && Math.abs(g.dx) > Math.abs(g.dy),
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: () => {
        dragging.current = true;
        base = xRef.current;
        setLifted(true);
        haptic(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light));
      },
      onPanResponderMove: (_, g) => {
        pos.setValue(base + g.dx);
        cb.current.onDragX(base + g.dx);
      },
      onPanResponderRelease: end,
      onPanResponderTerminate: end,
    });
  }, [pos]);
  return (
    <Animated.View {...pan.panHandlers} style={[styles.postSlot, { left: pos, zIndex: lifted ? 10 : 1 }]} testID={`slot-pack-post-${card.id}`}>
      <Animated.View style={{ transform: [{ translateX: enter.interpolate({ inputRange: [0, 1], outputRange: [width, 0] }) }, { scale: lifted ? 1.12 : 1 }] }}>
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
  const [detail, setDetail] = useState<{ what: 'card' | 'post'; key: string; anchor: Anchor | null } | null>(null);
  const drag = useDrag((s) => s.drag);
  const heldKey = drag?.kind === 'card' ? drag.key : null;
  // the feed card / item in hand: the hint says how many posts it takes
  const active = heldKey && isTarot({ kind: 'items', key: heldKey }) ? heldKey : drag?.kind === 'item' && itemDeckChange(drag.key) ? drag.key : null;
  const maxPosts = Math.max(1, ...choices.filter(isTarot).map((c) => tarotPicks(save, c.key)), ...save.items.filter((k) => itemDeckChange(k)).map((k) => tarotPicks(save, k)));

  const n = choices.length;
  const w = Math.min(n <= 3 ? 104 : 86, (width - 32 - (n - 1) * 8) / Math.max(n, 3));
  const postW = Math.min(50, (width - 48 - 5 * 10) / 6);
  // rows: cards / posts at fixed places along the row (centred), so they can glide when reordered
  const rowW = width - 32;
  const cardStep = w + 8;
  const cardX0 = (rowW - (n * w + (n - 1) * 8)) / 2;
  const postStep = postW + 10;
  const postX0 = (rowW - (hand.length * postW + (hand.length - 1) * 10)) / 2;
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
  const postMoved = (id: string, x: number) => {
    const to = Math.max(0, Math.min(hand.length - 1, Math.round((x - postX0) / postStep)));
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

  // the middle: USE for boosts, tarot cards and feed items from your bag (drag and drop only)
  const usesMiddle = (d: DragPayload) =>
    (d.kind === 'card' && !cardGoesToBar({ kind: d.choiceKind as Choice['kind'], key: d.key })) || (d.kind === 'item' && !!itemDeckChange(d.key) && hand.length > 0);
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
      const ids = posts.slice();
      shine(c.key, () => onUseTarot(c, ids));
    } else onPick(c);
  };

  const detailCard = detail?.what === 'card' ? choices.find((c) => c.key === detail.key) : null;
  const detailPost = detail?.what === 'post' ? save.deck.find((d) => d.id === detail.key) : null;

  const cardH = w * 1.42 + Math.abs(0 - (n - 1) / 2) * 6 + 10;
  return (
    <View style={styles.wrap} testID="shop-pack">
      {/* posts of your feed: on top, they slide in from the right */}
      {hand.length > 0 && (
        <View style={styles.handWrap} testID="pack-hand">
          <Text style={styles.handHint} numberOfLines={1} testID="pack-hand-hint">
            {active ? `${itemInfo(active).name}: ${tarotPicks(save, active) === 1 ? '1 post' : `up to ${tarotPicks(save, active)} posts`}` : 'Your feed: tap to select · hold for details'}
          </Text>
          <View style={[styles.hand, { width: rowW, height: postW * 1.3 + 18 }]}>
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
                  x={postX0 + i * postStep}
                  index={i}
                  on={posts.includes(id)}
                  lit={lit}
                  onTap={() => togglePost(id)}
                  onInfo={(anchor) => setDetail((d) => (d?.what === 'post' && d.key === id ? null : { what: 'post', key: id, anchor }))}
                  onDragX={(x) => postMoved(id, x)}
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
            x={cardX0 + i * cardStep}
            index={i}
            count={choices.length}
            held={heldKey === c.key || applied?.key === c.key}
            onTap={(anchor) => setDetail((d) => (d?.what === 'card' && d.key === c.key ? null : { what: 'card', key: c.key, anchor }))}
            onMove={(px, py) => cardMoved(c.key, px, py)}
          />
        ))}
      </View>

      <View style={{ flex: 1 }} />

      {/* the pack: name, picks, Skip; USE covers it while you hold something that's used here */}
      <View style={[styles.foot, { paddingBottom: insets.bottom + 12 }]}>
        <Text style={[styles.hint, !!drag && { opacity: 0 }]} numberOfLines={1} testID="shop-pack-hint">
          {applied ? 'Done!' : hand.length ? 'Select posts, then drag a card down here' : 'Drag a card where it goes: friends and items up onto your bar'}
        </Text>
        <View style={styles.head}>
          <View style={{ flex: 1 }}>
            <Text style={styles.title} numberOfLines={1}>{open.pack.name}</Text>
            <Text style={styles.sub} testID="shop-pack-picks">{open.picksLeft === 1 ? 'Pick 1' : `Pick ${open.picksLeft}`}</Text>
          </View>
          <Pressable onPress={onSkip} style={styles.skip} testID="pack-skip">
            <Text style={styles.skipText}>{open.taken.length ? 'Done' : 'Skip'}</Text>
          </Pressable>
        </View>
        <DropZone id="pack-use" shows={usesMiddle} why={middleWhy} onDrop={dropMiddle} style={[StyleSheet.absoluteFill, { bottom: insets.bottom + 4, top: -4, left: 12, right: 12 }]}>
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
            <DragHintLine text={cardGoesToBar(detailCard) ? 'Drag it onto your bar to take it' : isTarot(detailCard) ? 'Select posts, then drag it into the middle' : 'Drag it into the middle to use it'} />
          </>
        )}
        {detailPost && <PostInfo save={save} card={detailPost} />}
      </Popover>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, paddingTop: 10, gap: 10, backgroundColor: colors.bg },
  head: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, gap: 10 },
  title: { color: colors.text, fontWeight: '900', fontSize: 20 },
  sub: { color: '#ffd23f', fontWeight: '900', fontSize: 13 },
  skip: { borderWidth: 2, borderColor: 'rgba(255,255,255,0.6)', borderRadius: 14, paddingVertical: 8, paddingHorizontal: 18, backgroundColor: '#1d1c29' },
  skipText: { color: '#fff', fontWeight: '800', fontSize: 14 },
  cards: { alignSelf: 'center', marginTop: 6 },
  foot: { gap: 6, paddingTop: 8 },
  edge: { flex: 1, borderRadius: 14, padding: 2.5 },
  card: { flex: 1, backgroundColor: colors.surface, borderRadius: 12, paddingHorizontal: 6, paddingVertical: 8, alignItems: 'center', gap: 4 },
  name: { color: colors.text, fontWeight: '900', fontSize: 12, textAlign: 'center' },
  art: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  hint: { color: colors.textDim, fontWeight: '700', fontSize: 13, textAlign: 'center', paddingHorizontal: 20 },
  useText: { color: '#fff', fontWeight: '900', fontSize: 18, letterSpacing: 1.5 },
  useSub: { color: '#fff', fontWeight: '700', fontSize: 12, opacity: 0.9 },
  handWrap: { paddingHorizontal: 16, gap: 8, alignItems: 'center' },
  handHint: { color: colors.textDim, fontWeight: '800', fontSize: 13 },
  hand: { marginTop: 2 },
  postSlot: { position: 'absolute', top: 16, left: 0 },
  post: { alignItems: 'center', justifyContent: 'center', borderRadius: 10 },
  postLit: { shadowColor: '#ffd23f', shadowOpacity: 1, shadowRadius: 12, shadowOffset: { width: 0, height: 0 }, elevation: 12 },
});
