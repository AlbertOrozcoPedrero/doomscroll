/**
 * The deck on screen: a card tile (category colours + icon, a rarity badge) and the deck view (by suit, ads
 * last; the Feed tab of the night options and between nights)
 * (players never see the word "deck": it's "your feed" on screen).
 */
import { useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { TYPE_MAP } from '../game/content';
import { deckBySuit } from '../game/deck';
import { FILTER_LOOK, FilterChip, FilterLook, filterColors, GoldHalo } from './FilterLook';
import { TAG_MAP } from '../game/content';
import { DeckCard, SaveData } from '../game/types';
import { Anchor, measureOrNull, Popover, ViewRef } from './Popover';
import { postValues } from '../game/shop';
import { colors } from '../theme';
import { Icon, TypeIcon } from './Icons';
import { RichText, TagChip } from './Chips';
import { ViewsLine } from './Views';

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
 * Your feed: every category with its posts (ads last). Tap a post: what it is and what it gives (a popover).
 * No totals: what a post has shows on the post. `seen`: posts scrolled by this pass, greyed out.
 */
export function DeckView({ deck, save, seen, testID }: { deck: DeckCard[]; save: SaveData; seen?: Set<string>; testID?: string }) {
  const [open, setOpen] = useState<{ card: DeckCard; anchor: Anchor | null } | null>(null);
  return (
    <View style={{ gap: 12 }} testID={testID}>
      {deckBySuit(deck).map((g) => (
        <View key={g.type} style={{ gap: 6 }} testID={testID ? `${testID}-${g.type}` : undefined}>
          <View style={styles.suitHead}>
            <TypeIcon type={g.type} size={16} strokeWidth={2.2} />
            <Text style={styles.suitName}>{TYPE_MAP[g.type].label}</Text>
          </View>
          <View style={styles.row}>
            {g.cards.map((c) => (
              <FeedPost key={c.id} card={c} dim={seen?.has(c.id)} on={open?.card.id === c.id} testID={testID ? `${testID}-card-${c.id}` : undefined} onTap={(anchor) => setOpen((o) => (o?.card.id === c.id ? null : { card: c, anchor }))} />
            ))}
          </View>
        </View>
      ))}
      <Popover anchor={open ? open.anchor ?? { x: 160, y: 300, w: 36, h: 47 } : null} onClose={() => setOpen(null)} testID={testID ? `${testID}-info` : undefined}>
        {open && <PostInfo save={save} card={open.card} note={seen?.has(open.card.id) ? 'Already scrolled past this time through your feed' : undefined} />}
      </Popover>
    </View>
  );
}

function FeedPost({ card, dim, on, onTap, testID }: { card: DeckCard; dim?: boolean; on: boolean; onTap: (a: Anchor | null) => void; testID?: string }) {
  const ref = useRef<ViewRef>(null);
  return (
    <Pressable ref={ref} collapsable={false} onPress={() => measureOrNull(ref, onTap)} accessibilityRole="button" accessibilityLabel={`${TYPE_MAP[card.type].label} post`} testID={testID ? `${testID}-tap` : undefined}>
      <DeckCardTile card={card} size={36} dim={dim} selected={on} testID={testID} />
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
      <DeckCardTile card={card} size={44} />
      <View style={{ flex: 1, gap: 5 }}>
        <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
          <Text style={styles.infoName}>{TYPE_MAP[card.type].label} post</Text>
          {card.seal && <TagChip tag={card.seal} small />}
          {card.filter && <FilterChip filter={card.filter} small />}
        </View>
        <ViewsLine rarity={card.rarity} testID={`post-info-views-${card.id}`} />
        <View testID={`post-info-values-${card.id}`}>
          <RichText text={`[see] ${range(v.seen)} 🧠 · [like] ${range(v.like)} 🧠`} size={13} />
        </View>
        {v.extras.map((t) => (
          <RichText key={t} text={t} size={12} color={colors.textDim} />
        ))}
        {!v.extras.length && <Text style={styles.infoDim}>A plain post: no edition, filter or seal</Text>}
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
  suitHead: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  suitName: { color: colors.text, fontWeight: '900', fontSize: 14 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
});
