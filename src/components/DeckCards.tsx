/**
 * The deck on screen: the deck view (one grid by
 * category, then Black & White posts (wild: any category), the four kinds of bad post last, each its own section, with counts that filter; the Feed tab of the night options and between nights)
 * (players never see the word "deck": it's "your feed" on screen).
 */
import { FONT } from './AnimeText';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { Pressable } from './Pressable';
import { TYPE_MAP } from '../game/content';
import { BAD_KINDS, BAD_POSTS, BadKind, badOf, deckBySuit, FILTERS, isWild } from '../game/deck';
import { DeckCard, Post, SaveData, TypeId } from '../game/types';
import { runBalance } from '../game/runBalance';
import { badPic, isPlain } from '../game/postArt';
import { nightSeed } from '../game/rng';
import { FaceCard, PostFace } from './PostFace';
import { Anchor, Popover, tapAnchor, ViewRef } from './Popover';
import { postValues } from '../game/shop';
import { colors } from '../theme';
import { IconName, TypeIcon } from './Icons';
import { BottomSheet } from './BottomSheet';
import { RichText } from './Chips';
import { PostStats, PostStatsStack, statsLabel } from './PostStats';
import { S, Segment } from './Sticker';
import { tr } from '../i18n';

/**
 * Your feed: the counts on top (tap one: only that category; again: all), then one grid. Each category starts with
 * an empty cell holding its icon in its colour, then its posts: the ones that kept their own picture first, then
 * the rest. At the top left of each post, its dopamine and how many times you've scrolled it away and liked it (a bad post: nothing). Tap a post: what it is and what it gives (a popover). `seen`: posts scrolled by this pass (during a target).
 * Then there are two views: what remains (the first one: only the posts still to come, and the counts are theirs), and the
 * whole feed, with the ones scrolled by greyed out.
 */
export function DeckView({ deck, save, seen, testID }: { deck: DeckCard[]; save: SaveData; seen?: Set<string>; testID?: string }) {
  const [open, setOpen] = useState<{ card: DeckCard; anchor: Anchor } | null>(null);
  const [only, setOnly] = useState<Section | null>(null);
  const [whole, setWhole] = useState(false);
  const left = !!seen && !whole;
  // (starts at the sheet's width, the screen less its 16 + 16 padding: no jump once it's measured)
  const { width: W } = useWindowDimensions();
  const [width, setWidth] = useState(W - 32);
  const cell = Math.floor((width - GAP * 3) / 4);
  // (posts with a layer first, then the plain ones)
  const groups = feedSections(deck).map((g) => ({ ...g, cards: [...g.cards.filter((c) => !isPlain(c)), ...g.cards.filter(isPlain)] }));
  const shown = groups.filter((g) => !only || g.type === only);
  // (a category with none left keeps its count, at 0)
  const still = (cards: DeckCard[]) => (left ? cards.filter((c) => !seen.has(c.id)) : cards);
  const total = deck.length;
  const one = only ? groups.find((g) => g.type === only) : undefined;
  const sub = one
    ? left ? tr`${sectionLabel(one.type)} · ${still(one.cards).length} of ${one.cards.length} posts left` : tr`${sectionLabel(one.type)} · ${one.cards.length} posts`
    : left ? tr`${still(deck).length} of ${total} posts left` : tr`${total} posts`;
  return (
    <View style={{ gap: 12 }} testID={testID}>
      {seen && <View style={{ alignItems: 'flex-start' }}><Segment options={[{ id: 'left', label: tr('Remaining') }, { id: 'whole', label: tr('Whole feed') }]} value={whole ? 'whole' : 'left'} onChange={(v) => (setOpen(null), setWhole(v === 'whole'))} testID={testID && `${testID}-which`} /></View>}
      <Text style={styles.sub} testID={testID ? `${testID}-sub` : undefined}>{sub}</Text>
      {/* the counts: tap one to show only that category, tap it again for all */}
      <View style={styles.counts}>
        {groups.map((g) => {
          const on = only === g.type;
          const color = sectionColor(g.type);
          const n = still(g.cards).length;
          return (
            <Pressable
              key={g.type}
              onPress={() => setOnly((o) => (o === g.type ? null : g.type))}
              accessibilityRole="button"
              accessibilityState={{ selected: on }}
              accessibilityLabel={left ? tr`${sectionLabel(g.type)}: ${n} posts left` : tr`${sectionLabel(g.type)}: ${n} posts`}
              style={[styles.count, { borderColor: on ? color : 'transparent', opacity: !only || on ? 1 : 0.45 }]}
              testID={testID ? `${testID}-count-${g.type}` : undefined}
            >
              <SectionIcon type={g.type} size={18} color={color} strokeWidth={2.2} />
              <Text style={styles.countN}>{n}</Text>
            </Pressable>
          );
        })}
      </View>
      {/* one grid: each category starts with its icon */}
      <View style={styles.grid} onLayout={(e) => e.nativeEvent.layout.width > 0 && setWidth(Math.round(e.nativeEvent.layout.width))}>
        {shown.filter((g) => still(g.cards).length).map((g) => [
          <View key={`head-${g.type}`} style={[styles.head, { width: cell, height: cell * 1.25 }]} accessibilityRole="header" accessibilityLabel={sectionLabel(g.type)} testID={testID ? `${testID}-${g.type}` : undefined}>
            <SectionIcon type={g.type} size={Math.round(cell * 0.42)} color={sectionColor(g.type)} strokeWidth={2} />
          </View>,
          ...still(g.cards).map((c) => (
            <FeedPost key={c.id} save={save} card={c} face={faceOf(save, c)} size={cell} dim={seen?.has(c.id)} on={open?.card.id === c.id} testID={testID ? `${testID}-card-${c.id}` : undefined} onTap={(anchor) => setOpen((o) => (o?.card.id === c.id ? null : { card: c, anchor }))} />
          )),
        ])}
      </View>
      <Popover anchor={open ? open.anchor : null} onClose={() => setOpen(null)} testID={testID ? `${testID}-info` : undefined}>
        {open && <PostInfo save={save} card={open.card} />}
      </Popover>
    </View>
  );
}

const GAP = 2;

/** A section of Your feed: a category, 'bw' (Black & White posts: wild, any category), or a kind of bad post */
type Section = TypeId | 'bw' | BadKind;
const isBad = (t: Section): t is BadKind => (BAD_KINDS as string[]).includes(t);
/** Your feed's sections: the categories (a Black & White post leaves its own), then Black & White, then each kind of bad post */
export function feedSections(deck: DeckCard[]): { type: Section; cards: DeckCard[] }[] {
  const bw = (c: DeckCard) => isWild(c.filter);
  const cats = deckBySuit(deck.filter((c) => !bw(c)));
  const bad = BAD_KINDS.map((k) => ({ type: k, cards: deck.filter((c) => !bw(c) && badOf(c) === k) })).filter((g) => g.cards.length);
  const mono = deck.filter(bw);
  return [...cats.filter((g) => g.type !== 'ads'), ...(mono.length ? [{ type: 'bw' as const, cards: mono }] : []), ...bad];
}
const BW_COLOR = '#d9d9d9';
const sectionLabel = (t: Section) => (t === 'bw' ? FILTERS.bw.name : isBad(t) ? BAD_POSTS[t].name : TYPE_MAP[t].label);
const sectionColor = (t: Section) => (t === 'bw' ? BW_COLOR : TYPE_MAP[isBad(t) ? 'ads' : t].colors[0][0]);
/** a category's or a bad post's icon; Black & White: its ◐ */
function SectionIcon({ type, size, color, strokeWidth }: { type: Section; size: number; color: string; strokeWidth: number }) {
  if (type !== 'bw') return <TypeIcon type={isBad(type) ? 'ads' : type} bad={isBad(type) ? type : undefined} size={size} color={color} strokeWidth={strokeWidth} />;
  return <Text style={{ color, fontSize: size * 0.95, lineHeight: size * 1.1, fontFamily: FONT.black }}>{FILTERS.bw.glyph}</Text>;
}

/** Your feed's icon: a profile grid (the rail button under Like) */
export const FEED_ICON: IconName = 'grid';

/** Your feed in a sheet: from the button under Like during the night */
export function FeedSheet({ visible, onClose, deck, save, seen, testID }: { visible: boolean; onClose: () => void; deck: DeckCard[]; save: SaveData; seen?: Set<string>; testID: string }) {
  return (
    <BottomSheet visible={visible} onClose={onClose} testID={`${testID}-sheet`}>
      <Text style={styles.sheetTitle}>{tr('Your feed')}</Text>
      <DeckView deck={deck} save={save} seen={seen} testID={`${testID}-view`} />
    </BottomSheet>
  );
}

/** How a post of your feed looks: a bad one shows its kind's icon, and the picture it has tonight */
function faceOf(save: SaveData, card: DeckCard): FaceCard {
  const bad = badOf(card);
  return bad ? { ...card, bad, pic: badPic(bad, card.id, nightSeed(save.seed, save.day))?.pic } : card;
}

/** A post in the grid: its kept picture (with its filter, edition ring, seal) or its category tile (plain: faded) */
function FeedPost({ save, card, face, size, dim, on, onTap, testID }: { save: SaveData; card: DeckCard; face: FaceCard; size: number; dim?: boolean; on: boolean; onTap: (a: Anchor) => void; testID?: string }) {
  const ref = useRef<ViewRef>(null);
  const t = TYPE_MAP[card.type];
  const h = Math.round(size * 1.25);
  const dopamine = useMemo(() => range(postValues(save, card).seen), [save, card]);
  // picked: it grows in place (and shrinks back when let go), with a shadow under it; no ring
  const grow = useRef(new Animated.Value(on ? 1 : 0)).current;
  useEffect(() => {
    Animated.spring(grow, { toValue: on ? 1 : 0, speed: 22, bounciness: 7, useNativeDriver: true }).start();
  }, [on, grow]);
  const scale = grow.interpolate({ inputRange: [0, 1], outputRange: [1, 1.12] });
  return (
    // (its tooltip opens next to it)
    <Pressable ref={ref} collapsable={false} onPress={() => tapAnchor(ref, onTap)} style={on && styles.lift} accessibilityRole="button" accessibilityLabel={face.bad ? BAD_POSTS[face.bad].name : `${tr`${t.label} post`}, ${statsLabel(dopamine, card.scrolls, card.likes)}`} accessibilityState={{ selected: on }} testID={testID ? `${testID}-tap` : undefined}>
      <Animated.View pointerEvents="none" style={[{ transform: [{ scale }] }, on && styles.liftShadow]}>
      <View style={{ width: size, height: h, opacity: dim ? 0.35 : 1, overflow: 'hidden' }} testID={testID}>
        <PostFace card={face} width={size} height={h} testID={testID} />
        {!face.bad && <PostStatsStack dopamine={dopamine} scrolls={card.scrolls} likes={card.likes} testID={testID && `${testID}-stats`} />}
      </View>
      </Animated.View>
    </Pressable>
  );
}

const range = (r: [number, number]) => (r[0] === r[1] ? `${r[0]}` : `${r[0]}–${r[1]}`);

/** the post in its tooltip */
const INFO_W = 72;
const INFO_H = 90;

/** What a post of your feed is and what it gives: category, seal, filter, edition, its dopamine (with your upgrades), how many times you've scrolled it away and liked it this run, and what its extras do. Tap one in your feed, or the info button on
 *  the post on screen at night (`post`: that one, with its own dopamine and what Sparkle's luck gave; a bad post: what it does) */
export function PostInfo({ save, card, post }: { save: SaveData; card: DeckCard; post?: Post }) {
  const v = postValues(save, card);
  const face: FaceCard = post ?? faceOf(save, card);
  const luck = post?.sparkled;
  const lucky = [luck?.mult ? tr`+${runBalance(save).filters.sparkleMult} Rush` : '', luck?.clout ? `+${luck.clout} 👑` : ''].filter(Boolean);
  return (
    <View style={{ flexDirection: 'row', gap: 12 }} testID={`post-info-${card.id}`}>
      <View style={styles.infoFace}>
        <PostFace card={face} width={INFO_W} height={INFO_H} radius={10} iconSize={13} />
      </View>
      <View style={{ flex: 1, gap: 5 }}>
        <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
          {/* (its hashtag, filter and edition aren't named here: each has its own line below, with what it does) */}
          <Text style={styles.infoName}>{face.bad ? BAD_POSTS[face.bad].name : tr`${TYPE_MAP[card.type].label} post`}</Text>
        </View>
        {face.bad ? (
          <RichText text={BAD_POSTS[face.bad].text(runBalance(save))} size={14} />
        ) : (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 5 }} testID={`post-info-values-${card.id}`}>
            <PostStats dopamine={post ? post.viewReward : range(v.seen)} scrolls={card.scrolls} likes={card.likes} />
          </View>
        )}
        {v.extras.map((t) => (
          <RichText key={t} text={t} size={13} color={S.soft} />
        ))}
        {!!lucky.length && <RichText text={tr`Lucky: ${lucky.join(', ')}`} size={13} color={S.soft} />}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  infoFace: { width: INFO_W, height: INFO_H, borderRadius: 10, overflow: 'hidden' },
  infoName: { color: '#fff', fontFamily: FONT.black, fontSize: 16, lineHeight: 22 },
  sheetTitle: { color: '#fff', fontFamily: FONT.black, fontSize: 20, marginBottom: 2 },
  sub: { color: colors.textDim, fontSize: 13 },
  counts: { flexDirection: 'row', gap: 6 },
  count: { flex: 1, alignItems: 'center', gap: 1, paddingVertical: 7, borderRadius: 12, borderWidth: 2, backgroundColor: '#1c1828' },
  countN: { color: colors.text, fontFamily: FONT.black, fontSize: 17 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: GAP },
  head: { alignItems: 'center', justifyContent: 'center' },
  lift: { zIndex: 5, elevation: 12 },
  liftShadow: { backgroundColor: '#000', elevation: 12, shadowColor: '#000', shadowOpacity: 0.7, shadowRadius: 10, shadowOffset: { width: 0, height: 6 } },
});
