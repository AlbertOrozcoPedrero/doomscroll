/**
 * An open pack in the shop, in place of the grid (your profile and the friends / items bar stay on screen,
 * so you can sell to make room, or use a bag item). Rows, top to bottom:
 *   the pack (name, picks left, Skip) · its cards, a hand · the middle (USE shows here) · posts of your feed
 *   (Edit / Hashtag packs: 6 posts to use their cards on).
 * Cards show their name and a drawing of what they do (EffectArt); tap one for the words (a popover).
 * Drag a card where it goes: a friend or an item onto your bar (the screen shows ADD FRIEND / TO YOUR BAG there),
 * a boost or a tarot card into the middle (USE). Tarot cards need posts: tap posts first (they rise a little);
 * long-press a post to see what it is and what it gives. A feed item from your bag can be dragged onto USE too
 * (it doesn't take a pick). Use it or lose it: tarot cards never go to the bag from a pack.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, PanResponder, Platform, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import { bagItemBlock, Choice, isTarot, OpenPack, packHand, postValues, tarotBlock, tarotPicks } from '../game/shop';
import { changes } from '../game/deck';
import { itemDeckChange, itemInfo } from '../game/items';
import { TYPE_MAP } from '../game/content';
import { DeckCard, SaveData } from '../game/types';
import { colors } from '../theme';
import { DragPayload, useDrag } from '../state/drag';
import { HOLD_MS } from './DragSource';
import { DropZone, ZONE_COLORS, zoneStyle, ZoneWords } from './DropZone';
import { after, DeckCardTile } from './DeckCards';
import { RichText, TagChip } from './Chips';
import { ViewsLine } from './Views';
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
function PackCard({ c, w, index, count, held, onTap }: { c: Choice; w: number; index: number; count: number; held: boolean; onTap: (a: Anchor | null) => void }) {
  const deal = useRef(new Animated.Value(0)).current;
  const view = useRef<React.ComponentRef<typeof View>>(null);
  useEffect(() => {
    Animated.sequence([Animated.delay(80 + index * 80), Animated.spring(deal, { toValue: 1, friction: 8, tension: 70, useNativeDriver: ND })]).start();
  }, [deal, index]);
  const cb = useRef({ onTap });
  cb.current = { onTap };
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
  );
}

/** A post of the pack's hand: tap to select (it rises), long-press for what it is */
function HandPost({ card, size, on, lit, onTap, onInfo }: { card: Pick<DeckCard, 'id' | 'type' | 'rarity' | 'seal' | 'filter'>; size: number; on: boolean; lit: boolean; onTap: () => void; onInfo: (a: Anchor | null) => void }) {
  const up = useRef(new Animated.Value(on ? 1 : 0)).current;
  const view = useRef<React.ComponentRef<typeof View>>(null);
  useEffect(() => {
    Animated.spring(up, { toValue: on ? 1 : 0, friction: 7, tension: 140, useNativeDriver: ND }).start();
  }, [on, up]);
  return (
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
  );
}

/** A post's long-press info: what it is (edition, seal, filter) and what it gives */
function PostInfo({ save, card }: { save: SaveData; card: DeckCard }) {
  const v = postValues(save, card);
  const range = (r: [number, number]) => (r[0] === r[1] ? `${r[0]}` : `${r[0]}–${r[1]}`);
  return (
    <View style={{ flexDirection: 'row', gap: 12 }} testID={`post-info-${card.id}`}>
      <DeckCardTile card={card} size={44} />
      <View style={{ flex: 1, gap: 5 }}>
        <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
          <Text style={styles.infoName}>{TYPE_MAP[card.type].label} post</Text>
          {card.seal && <TagChip tag={card.seal} small />}
          {card.filter && <FilterChip filter={card.filter} small />}
        </View>
        <ViewsLine seed={card.id} rarity={card.rarity} testID={`post-info-views-${card.id}`} />
        <View testID={`post-info-values-${card.id}`}>
          <RichText text={`[see] ${range(v.seen)} 🧠 · [like] ${range(v.like)} 🧠`} size={13} />
        </View>
        {v.extras.map((t) => (
          <RichText key={t} text={t} size={12} color={colors.textDim} />
        ))}
        {!v.extras.length && <Text style={styles.infoDim}>A plain post: no edition, filter or seal</Text>}
      </View>
    </View>
  );
}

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
  const choices = open.choices.filter((c) => !open.taken.includes(c.key));
  const hand = packHand(save);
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

  return (
    <View style={styles.wrap} testID="shop-pack">
      <View style={styles.head}>
        <View style={{ flex: 1 }}>
          <Text style={styles.title} numberOfLines={1}>{open.pack.name}</Text>
          <Text style={styles.sub} testID="shop-pack-picks">{open.picksLeft === 1 ? 'Pick 1' : `Pick ${open.picksLeft}`}</Text>
        </View>
        <Pressable onPress={onSkip} style={styles.skip} testID="pack-skip">
          <Text style={styles.skipText}>{open.taken.length ? 'Done' : 'Skip'}</Text>
        </Pressable>
      </View>

      <View style={styles.cards}>
        {choices.map((c, i) => (
          <PackCard
            key={c.key}
            c={c}
            w={w}
            index={i}
            count={choices.length}
            held={heldKey === c.key || applied?.key === c.key}
            onTap={(anchor) => setDetail((d) => (d?.what === 'card' && d.key === c.key ? null : { what: 'card', key: c.key, anchor }))}
          />
        ))}
      </View>

      {/* the middle: a hint, or USE while you hold something that's used here */}
      <View style={styles.middle}>
        {!drag && (
          <Text style={styles.hint} numberOfLines={2} testID="shop-pack-hint">
            {applied ? 'Done!' : hand.length ? 'Select posts below, then drag a card here' : 'Drag a card where it goes: friends and items onto your bar'}
          </Text>
        )}
        <DropZone id="pack-use" shows={usesMiddle} why={middleWhy} onDrop={dropMiddle} style={StyleSheet.absoluteFill}>
          {({ hover, why }) => (
            <View style={zoneStyle(hover, !!why, ZONE_COLORS.use)}>
              <ZoneWords label={why ?? 'USE'} testID="pack-use-hint" />
            </View>
          )}
        </DropZone>
      </View>

      {hand.length > 0 && (
        <View style={styles.handWrap} testID="pack-hand">
          <Text style={styles.handHint} numberOfLines={1} testID="pack-hand-hint">
            {active ? `${itemInfo(active).name}: ${tarotPicks(save, active) === 1 ? '1 post' : `up to ${tarotPicks(save, active)} posts`}` : 'Your feed: tap to select · hold for details'}
          </Text>
          <View style={styles.hand}>
            {hand.map((id) => {
              const saved = save.deck.find((d) => d.id === id);
              if (!saved) return null;
              const ach = applied ? itemDeckChange(applied.key) : null;
              const lit = !!ach && applied!.ids.includes(id) && changes(saved, ach);
              return (
                <HandPost
                  key={id}
                  card={lit ? { ...saved, ...after(saved, ach!) } : saved}
                  size={postW}
                  on={posts.includes(id)}
                  lit={lit}
                  onTap={() => togglePost(id)}
                  onInfo={(anchor) => setDetail((d) => (d?.what === 'post' && d.key === id ? null : { what: 'post', key: id, anchor }))}
                />
              );
            })}
          </View>
        </View>
      )}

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
  cards: { flexDirection: 'row', justifyContent: 'center', gap: 8, paddingHorizontal: 16, paddingTop: 4, paddingBottom: 6 },
  edge: { flex: 1, borderRadius: 14, padding: 2.5 },
  card: { flex: 1, backgroundColor: colors.surface, borderRadius: 12, paddingHorizontal: 6, paddingVertical: 8, alignItems: 'center', gap: 4 },
  name: { color: colors.text, fontWeight: '900', fontSize: 12, textAlign: 'center' },
  art: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  middle: { marginHorizontal: 16, height: 84, alignItems: 'center', justifyContent: 'center', flexDirection: 'row' },
  hint: { color: colors.textDim, fontWeight: '700', fontSize: 13, textAlign: 'center', paddingHorizontal: 20 },
  useText: { color: '#fff', fontWeight: '900', fontSize: 18, letterSpacing: 1.5 },
  useSub: { color: '#fff', fontWeight: '700', fontSize: 12, opacity: 0.9 },
  handWrap: { paddingHorizontal: 16, gap: 8, alignItems: 'center' },
  handHint: { color: colors.textDim, fontWeight: '800', fontSize: 13 },
  hand: { flexDirection: 'row', gap: 10, justifyContent: 'center', paddingTop: 14 },
  post: { alignItems: 'center', justifyContent: 'center', borderRadius: 10 },
  postLit: { shadowColor: '#ffd23f', shadowOpacity: 1, shadowRadius: 12, shadowOffset: { width: 0, height: 0 }, elevation: 12 },
  infoName: { color: colors.text, fontWeight: '900', fontSize: 15 },
  infoDim: { color: colors.textDim, fontSize: 12 },
});
