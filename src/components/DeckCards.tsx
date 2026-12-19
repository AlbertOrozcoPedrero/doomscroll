/**
 * The deck on screen: a card tile (category colours + icon, a rarity badge) and the deck view (one grid by
 * category, then Black & White posts (they have no category), ads last, with counts that filter; the Feed tab of the night options and between nights)
 * (players never see the word "deck": it's "your feed" on screen).
 */
import { Pic } from './Pic';
import { useEffect, useRef, useState } from 'react';
import { Animated, ImageSourcePropType, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { TYPE_MAP } from '../game/content';
import { deckBySuit, FILTERS, filterCategory } from '../game/deck';
import { FILTER_LOOK, FilterLook, filterColors, GoldHalo } from './FilterLook';
import { TAG_MAP } from '../game/content';
import { DeckCard, SaveData, TypeId } from '../game/types';
import { isPlain } from '../game/postArt';
import { PICS } from './postArt.generated';
import { FilterLayer } from './PostLook';
import { Anchor, measureOrNull, Popover, ViewRef } from './Popover';
import { postValues } from '../game/shop';
import { colors } from '../theme';
import { Icon, IconName, TypeIcon } from './Icons';
import { BottomSheet } from './BottomSheet';
import { RichText } from './Chips';

/** Rare / viral, as on a post's rarity chip */
const RARITY_TINT = { common: null, rare: colors.gold, trending: '#4fd1ff', viral: '#ff4dd2' } as const;
// (edition badge top right, seal band at the bottom: both readable at the feed view's size)

/** One post of the deck: its category (colours + icon), a badge for its edition (rare / trending / viral) and a # for its seal. */
export function DeckCardTile({ card, size = 44, dim, selected, testID }: { card: Pick<DeckCard, 'type' | 'rarity' | 'seal' | 'filter'>; size?: number; dim?: boolean; selected?: boolean; testID?: string }) {
  const t = TYPE_MAP[card.type];
  const tint = RARITY_TINT[card.rarity];
  const icon = Math.round(size * 0.48);
  return (
    <View style={[{ width: size, height: size * 1.3, opacity: dim ? 0.35 : 1 }, selected && styles.selected]} testID={testID}>
      <LinearGradient colors={filterColors(card.filter, t.colors[0])} style={[styles.card, tint ? { borderColor: tint, borderWidth: 2 } : null]}>
        {/* its filter: the same motif as on the post, small and still */}
        <FilterLook filter={card.filter} width={size} height={size * 1.3} still />
        {card.filter && FILTER_LOOK[card.filter].halo && <GoldHalo size={icon * 1.45} />}
        <TypeIcon type={card.type} size={icon} strokeWidth={2.2} />
      </LinearGradient>
      {/* its seal: a band in the tag's colour (Balatro seal colours) with a # */}
      {card.seal && (
        <View style={[styles.seal, { backgroundColor: TAG_MAP[card.seal].color }]} testID={testID ? `${testID}-seal-${card.seal}` : undefined}>
          <Icon name="hash" size={Math.max(9, Math.round(size * 0.24))} color="#1a1426" strokeWidth={3} shadow={false} />
        </View>
      )}
      {tint && (
        <View style={[styles.badge, { backgroundColor: tint }]} testID={testID ? `${testID}-edition-${card.rarity}` : undefined}>
          <Icon name={card.rarity === 'viral' ? 'flame' : card.rarity === 'trending' ? 'bolt' : 'sparkle'} size={11} color="#1a1426" strokeWidth={2.8} shadow={false} />
        </View>
      )}
    </View>
  );
}

/**
 * Your feed: the counts on top (tap one: only that category; again: all), then one grid. Each category starts with
 * an empty cell holding its icon in its colour, then its posts: the ones that kept their own picture first, then
 * the rest (at full colour; only posts already scrolled past this time are dimmed). Tap a post: what it is and what it gives (a popover). `seen`: posts scrolled by this
 * pass, greyed out.
 */
export function DeckView({ deck, save, seen, testID }: { deck: DeckCard[]; save: SaveData; seen?: Set<string>; testID?: string }) {
  const [open, setOpen] = useState<{ card: DeckCard; anchor: Anchor | null } | null>(null);
  const [only, setOnly] = useState<Section | null>(null);
  // (starts at the sheet's width, the screen less its 16 + 16 padding: no jump once it's measured)
  const { width: W } = useWindowDimensions();
  const [width, setWidth] = useState(W - 32);
  const cell = Math.floor((width - GAP * 3) / 4);
  const groups = feedSections(deck).map((g) => {
    const kept = g.cards.filter((c) => keptArt(c) !== undefined);
    // its own picture first, then posts with layers, then plain ones
    const rest = g.cards.filter((c) => keptArt(c) === undefined);
    return { ...g, kept, cards: [...kept, ...rest.filter((c) => !isPlain(c)), ...rest.filter(isPlain)] };
  });
  const shown = groups.filter((g) => !only || g.type === only);
  const total = deck.length;
  const one = only ? groups.find((g) => g.type === only) : undefined;
  const sub = one ? `${sectionLabel(one.type)} · ${one.cards.length} posts` : `${total} posts`;
  return (
    <View style={{ gap: 12 }} testID={testID}>
      <Text style={styles.sub} testID={testID ? `${testID}-sub` : undefined}>{sub}</Text>
      {/* the counts: tap one to show only that category, tap it again for all */}
      <View style={styles.counts}>
        {groups.map((g) => {
          const on = only === g.type;
          const color = sectionColor(g.type);
          return (
            <Pressable
              key={g.type}
              onPress={() => setOnly((o) => (o === g.type ? null : g.type))}
              accessibilityRole="button"
              accessibilityState={{ selected: on }}
              accessibilityLabel={`${sectionLabel(g.type)}: ${g.cards.length} posts`}
              style={[styles.count, { borderColor: on ? color : 'transparent', opacity: !only || on ? 1 : 0.45 }]}
              testID={testID ? `${testID}-count-${g.type}` : undefined}
            >
              <SectionIcon type={g.type} size={18} color={color} strokeWidth={2.2} />
              <Text style={styles.countN}>{g.cards.length}</Text>
            </Pressable>
          );
        })}
      </View>
      {/* one grid: each category starts with its icon */}
      <View style={styles.grid} onLayout={(e) => e.nativeEvent.layout.width > 0 && setWidth(Math.round(e.nativeEvent.layout.width))}>
        {shown.map((g) => [
          <View key={`head-${g.type}`} style={[styles.head, { width: cell, height: cell * 1.25 }]} accessibilityRole="header" accessibilityLabel={sectionLabel(g.type)} testID={testID ? `${testID}-${g.type}` : undefined}>
            <SectionIcon type={g.type} size={Math.round(cell * 0.42)} color={sectionColor(g.type)} strokeWidth={2} />
          </View>,
          ...g.cards.map((c) => (
            <FeedPost key={c.id} card={c} size={cell} dim={seen?.has(c.id)} on={open?.card.id === c.id} testID={testID ? `${testID}-card-${c.id}` : undefined} onTap={(anchor) => setOpen((o) => (o?.card.id === c.id ? null : { card: c, anchor }))} />
          )),
        ])}
      </View>
      <Popover anchor={open ? open.anchor ?? { x: 160, y: 300, w: 36, h: 47 } : null} onClose={() => setOpen(null)} testID={testID ? `${testID}-info` : undefined}>
        {open && <PostInfo save={save} card={open.card} note={seen?.has(open.card.id) ? 'Already scrolled past this time through your feed' : undefined} />}
      </Popover>
    </View>
  );
}

const GAP = 2;

/** A section of Your feed: a category, or 'bw' (Black & White posts: no category) */
type Section = TypeId | 'bw';
/** Your feed's sections: the categories (a Black & White post leaves its own), then Black & White, then ads */
export function feedSections(deck: DeckCard[]): { type: Section; cards: DeckCard[] }[] {
  const bw = (c: DeckCard) => filterCategory(c.filter) === 'none';
  const cats = deckBySuit(deck.filter((c) => !bw(c)));
  const ads = cats.filter((g) => g.type === 'ads');
  const mono = deck.filter(bw);
  return [...cats.filter((g) => g.type !== 'ads'), ...(mono.length ? [{ type: 'bw' as const, cards: mono }] : []), ...ads];
}
const BW_COLOR = '#d9d9d9';
const sectionLabel = (t: Section) => (t === 'bw' ? FILTERS.bw.name : TYPE_MAP[t].label);
const sectionColor = (t: Section) => (t === 'bw' ? BW_COLOR : TYPE_MAP[t].colors[0][0]);
/** a category's icon; Black & White: its ◐ */
function SectionIcon({ type, size, color, strokeWidth }: { type: Section; size: number; color: string; strokeWidth: number }) {
  if (type !== 'bw') return <TypeIcon type={type} size={size} color={color} strokeWidth={strokeWidth} />;
  return <Text style={{ color, fontSize: size * 0.95, lineHeight: size * 1.1, fontWeight: '900' }}>{FILTERS.bw.glyph}</Text>;
}

/** Your feed's icon: a profile grid (the rail button under Like, the week screen's button) */
export const FEED_ICON: IconName = 'grid';

/** Your feed in a sheet: from the week screen, and from the button under Like during the night */
export function FeedSheet({ visible, onClose, deck, save, seen, testID }: { visible: boolean; onClose: () => void; deck: DeckCard[]; save: SaveData; seen?: Set<string>; testID: string }) {
  return (
    <BottomSheet visible={visible} onClose={onClose} testID={`${testID}-sheet`}>
      <Text style={styles.sheetTitle}>Your feed</Text>
      <DeckView deck={deck} save={save} seen={seen} testID={`${testID}-view`} />
    </BottomSheet>
  );
}

/** The picture a post kept (undefined: none) */
function keptArt(card: Pick<DeckCard, 'type' | 'pic'>): ImageSourcePropType | undefined {
  return card.pic ? PICS[card.pic] : undefined;
}

/** A post in the grid: its kept picture (with its filter, edition ring, seal) or its category tile (plain: faded) */
function FeedPost({ card, size, dim, on, onTap, testID }: { card: DeckCard; size: number; dim?: boolean; on: boolean; onTap: (a: Anchor | null) => void; testID?: string }) {
  const ref = useRef<ViewRef>(null);
  const t = TYPE_MAP[card.type];
  const art = keptArt(card);
  const tint = RARITY_TINT[card.rarity];
  const h = Math.round(size * 1.25);
  // picked: it grows in place (and shrinks back when let go), with a shadow under it; no ring
  const grow = useRef(new Animated.Value(on ? 1 : 0)).current;
  useEffect(() => {
    Animated.spring(grow, { toValue: on ? 1 : 0, speed: 22, bounciness: 7, useNativeDriver: true }).start();
  }, [on, grow]);
  const scale = grow.interpolate({ inputRange: [0, 1], outputRange: [1, 1.12] });
  return (
    // (its tooltip opens next to it)
    <Pressable ref={ref} collapsable={false} onPress={() => measureOrNull(ref, onTap)} style={on && styles.lift} accessibilityRole="button" accessibilityLabel={`${t.label} post`} accessibilityState={{ selected: on }} testID={testID ? `${testID}-tap` : undefined}>
      <Animated.View style={[{ transform: [{ scale }] }, on && styles.liftShadow]}>
      <View style={{ width: size, height: h, opacity: dim ? 0.35 : 1, overflow: 'hidden' }} testID={testID}>
        {art !== undefined ? (
          <>
            <Pic source={art} style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%' }} />
            <FilterLayer filter={card.filter} art={art} width={size} height={h} badge={false} />
          </>
        ) : (
          <LinearGradient colors={filterColors(card.filter, t.colors[0])} style={styles.tile}>
            <FilterLook filter={card.filter} width={size} height={h} still />
            {card.filter && FILTER_LOOK[card.filter].halo && <GoldHalo size={size * 0.4} />}
            <TypeIcon type={card.type} size={Math.round(size * 0.3)} strokeWidth={2.2} />
          </LinearGradient>
        )}
        {tint && <View pointerEvents="none" style={[StyleSheet.absoluteFill, { borderWidth: 3, borderColor: tint }]} />}
        {card.seal && (
          <View style={[styles.sealChip, { backgroundColor: TAG_MAP[card.seal].color }]} testID={testID ? `${testID}-seal-${card.seal}` : undefined}>
            <Icon name="hash" size={10} color="#1a1426" strokeWidth={3} shadow={false} />
          </View>
        )}
        {tint && (
          <View style={[styles.badge, styles.inBadge, { backgroundColor: tint }]} testID={testID ? `${testID}-edition-${card.rarity}` : undefined}>
            <Icon name={card.rarity === 'viral' ? 'flame' : card.rarity === 'trending' ? 'bolt' : 'sparkle'} size={10} color="#1a1426" strokeWidth={2.8} shadow={false} />
          </View>
        )}
      </View>
      </Animated.View>
    </Pressable>
  );
}

/** What a post of your feed is and what it gives: category, seal, filter, edition, its Seen / Like values (with your upgrades) and what its extras do. Long-press a post in a pack, or tap one in your feed */
/** `note`: a last dim line (e.g. "Already scrolled past") */
export function PostInfo({ save, card, note }: { save: SaveData; card: DeckCard; note?: string }) {
  const v = postValues(save, card);
  const range = (r: [number, number]) => (r[0] === r[1] ? `${r[0]}` : `${r[0]}–${r[1]}`);
  return (
    <View style={{ flexDirection: 'row', gap: 12 }} testID={`post-info-${card.id}`}>
      {/* (room for its edition badge, which sits over the tile's corner) */}
      <View style={{ paddingTop: 6, paddingRight: 6 }}>
        <DeckCardTile card={card} size={44} />
      </View>
      <View style={{ flex: 1, gap: 5 }}>
        <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
          {/* (its hashtag, filter and edition aren't named here: each has its own line below, with what it does) */}
          <Text style={styles.infoName}>{TYPE_MAP[card.type].label} post</Text>
        </View>
        <View testID={`post-info-values-${card.id}`}>
          <RichText text={`[see] ${range(v.seen)} 🧠 · [like] ${range(v.like)} 🧠`} size={13} />
        </View>
        {v.extras.map((t) => (
          <RichText key={t} text={t} size={12} color={colors.textDim} />
        ))}
        {!!note && <Text style={styles.infoDim}>{note}</Text>}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  infoName: { color: colors.text, fontWeight: '900', fontSize: 15 },
  infoDim: { color: colors.textDim, fontSize: 12 },
  card: { flex: 1, borderRadius: 7, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: 'rgba(255,255,255,0.25)' },
  selected: { transform: [{ translateY: -6 }] },
  seal: { position: 'absolute', left: 0, right: 0, bottom: 0, height: '28%', borderBottomLeftRadius: 7, borderBottomRightRadius: 7, alignItems: 'center', justifyContent: 'center' },
  badge: { position: 'absolute', top: -5, right: -5, width: 18, height: 18, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  sheetTitle: { color: '#fff', fontWeight: '900', fontSize: 20, marginBottom: 2 },
  sub: { color: colors.textDim, fontSize: 13 },
  counts: { flexDirection: 'row', gap: 6 },
  count: { flex: 1, alignItems: 'center', gap: 1, paddingVertical: 7, borderRadius: 12, borderWidth: 2, backgroundColor: '#1c1828' },
  countN: { color: colors.text, fontWeight: '900', fontSize: 17 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: GAP },
  head: { alignItems: 'center', justifyContent: 'center' },
  tile: { flex: 1, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  lift: { zIndex: 5, elevation: 12 },
  liftShadow: { backgroundColor: '#000', elevation: 12, shadowColor: '#000', shadowOpacity: 0.7, shadowRadius: 10, shadowOffset: { width: 0, height: 6 } },
  inBadge: { top: 4, right: 4 },
  sealChip: { position: 'absolute', left: 4, bottom: 4, width: 18, height: 18, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
});
