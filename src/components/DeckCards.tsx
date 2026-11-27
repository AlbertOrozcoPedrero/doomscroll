/**
 * The deck on screen: a card tile (category colours + icon, a rarity badge), the deck view (by suit, ads
 * last; the Feed tab of the night options and between nights) and the pick sheet of deck items
 * (players never see the word "deck": it's "your feed" on screen)
 * (Glow Up, Go Viral, Rebrand: pick up to N of the posts shown).
 */
import { useEffect, useRef } from 'react';
import { Animated, Easing, Pressable, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { TYPE_MAP } from '../game/content';
import { changes, DeckChange, deckBySuit, deckFilters, deckPicks, deckRarities, deckSeals, FILTER_IDS, SEAL_IDS } from '../game/deck';
import { CrossoverStar, FILTER_LOOK, FilterChip, FilterLook, filterColors, GoldHalo } from './FilterLook';
import { TAG_MAP } from '../game/content';
import { itemDeckChange, itemInfo } from '../game/items';
import { getBalance } from '../game/balance';
import { DeckCard, TypeId } from '../game/types';
import { colors } from '../theme';
import { Icon, TypeIcon } from './Icons';
import { PostRarityChip, RichText, TagChip } from './Chips';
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
        {card.filter && FILTER_LOOK[card.filter].star ? <CrossoverStar size={Math.round(icon * 1.1)} /> : <TypeIcon type={card.type} size={icon} strokeWidth={2.2} />}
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

/** Your deck: how many posts, edition / seal counts, then every suit with its cards (ads last). `seen`: posts scrolled by this pass, greyed out */
export function DeckView({ deck, seen, testID }: { deck: DeckCard[]; seen?: Set<string>; testID?: string }) {
  const r = deckRarities(deck);
  return (
    <View style={{ gap: 12 }} testID={testID}>
      <Text style={styles.summary} testID={testID ? `${testID}-summary` : undefined}>
        {deck.length} posts · {r.rare} rare · {r.trending} trending · {r.viral} viral · {deckSeals(deck)} # · {deckFilters(deck)} filters
      </Text>
      {/* the editions and seals you have, as the badges / tags they show on posts, with how many */}
      {(r.rare + r.trending + r.viral + deckSeals(deck) + deckFilters(deck) > 0) && (
        <View style={styles.legend} testID={testID ? `${testID}-legend` : undefined}>
          {(['rare', 'trending', 'viral'] as const).filter((k) => r[k] > 0).map((k) => (
            <View key={k} style={styles.legendItem}>
              <PostRarityChip rarity={k} />
              <Text style={styles.legendCount}>×{r[k]}</Text>
            </View>
          ))}
          {SEAL_IDS.map((s) => [s, deck.filter((c) => c.seal === s).length] as const).filter(([, n]) => n > 0).map(([s, n]) => (
            <View key={s} style={styles.legendItem}>
              <TagChip tag={s} small />
              <Text style={styles.legendCount}>×{n}</Text>
            </View>
          ))}
          {FILTER_IDS.map((f) => [f, deck.filter((c) => c.filter === f).length] as const).filter(([, n]) => n > 0).map(([f, n]) => (
            <View key={f} style={styles.legendItem}>
              <FilterChip filter={f} small />
              <Text style={styles.legendCount}>×{n}</Text>
            </View>
          ))}
        </View>
      )}
      {deckBySuit(deck).map((g) => (
        <View key={g.type} style={{ gap: 6 }} testID={testID ? `${testID}-${g.type}` : undefined}>
          <View style={styles.suitHead}>
            <TypeIcon type={g.type} size={16} strokeWidth={2.2} />
            <Text style={styles.suitName}>{TYPE_MAP[g.type].label}</Text>
            <Text style={styles.suitCount}>×{g.cards.length}</Text>
          </View>
          <View style={styles.row}>
            {g.cards.map((c) => (
              <DeckCardTile key={c.id} card={c} size={36} dim={seen?.has(c.id)} testID={testID ? `${testID}-card-${c.id}` : undefined} />
            ))}
          </View>
        </View>
      ))}
    </View>
  );
}

export const after = (card: DeckCard, ch: DeckChange): Pick<DeckCard, 'type' | 'rarity' | 'seal' | 'filter'> =>
  ch.kind === 'rarity' ? { ...card, rarity: ch.rarity } : ch.kind === 'seal' ? { ...card, seal: ch.seal } : ch.kind === 'filter' ? { ...card, filter: ch.filter } : { ...card, type: ch.type as TypeId };

/**
 * A deck item's pick: the posts it shows, tap up to N; Use changes them, Cancel keeps the item.
 * Not a modal: it blocks the night (a dim backdrop over the feed, the HUD greyed out) but the friends /
 * items bar above it stays usable, so you can sell a friend or an item mid-pick (Balatro). The screen
 * renders it under the HUD.
 */
export function DeckPickSheet({
  visible,
  itemKey,
  deck,
  choices,
  picked,
  onToggle,
  onConfirm,
  onClose,
}: {
  visible: boolean;
  itemKey: string | null;
  deck: DeckCard[];
  choices: string[];
  picked: string[];
  onToggle: (id: string) => void;
  onConfirm: () => void;
  onClose: () => void;
}) {
  const ch = itemKey ? itemDeckChange(itemKey) : null;
  const info = itemKey ? itemInfo(itemKey) : null;
  const max = ch ? deckPicks(ch, getBalance()) : getBalance().deck.picks;
  const slide = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (visible) {
      slide.setValue(0);
      Animated.timing(slide, { toValue: 1, duration: 220, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
    }
  }, [visible, slide]);
  if (!visible) return null;
  const footer = (
    <View style={{ flexDirection: 'row', gap: 10 }}>
      <Pressable style={[styles.use, styles.cancel]} onPress={onClose} testID="deck-pick-cancel">
        <Text style={styles.useText}>Cancel</Text>
      </Pressable>
      <Pressable style={[styles.use, { flex: 1 }, !picked.length && styles.useOff]} disabled={!picked.length} onPress={onConfirm} testID="deck-pick-use">
        <Text style={styles.useText}>{picked.length ? `Use on ${picked.length} ${picked.length === 1 ? 'post' : 'posts'}` : `Pick up to ${max}`}</Text>
      </Pressable>
    </View>
  );
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="box-none" testID="deck-pick">
      {/* blocks the feed and everything on it (the HUD greys itself out; its friends / items bar stays usable) */}
      <View style={[StyleSheet.absoluteFill, styles.backdrop]} testID="deck-pick-backdrop" onStartShouldSetResponder={() => true} />
      <Animated.View style={[styles.panel, { transform: [{ translateY: slide.interpolate({ inputRange: [0, 1], outputRange: [400, 0] }) }] }]}>
      {info && ch && (
        <View style={{ gap: 12 }}>
          <Text style={styles.title}>{info.name}</Text>
          <RichText text={info.description} size={13} />
          <View style={styles.choices}>
            {choices.map((id) => {
              const card = deck.find((c) => c.id === id);
              if (!card) return null;
              const can = changes(card, ch);
              const on = picked.includes(id);
              return (
                <Pressable key={id} disabled={!can} onPress={() => onToggle(id)} style={styles.choice} testID={`deck-pick-${id}`} accessibilityState={{ selected: on, disabled: !can }}>
                  <DeckCardTile card={on ? after(card, ch) : card} size={52} dim={!can} selected={on} />
                  <Text style={styles.choiceLabel} numberOfLines={1}>
                    {!can ? 'No change' : on ? 'Picked' : TYPE_MAP[card.type].label}
                  </Text>
                  {/* its edition and seal, as on the post */}
                  {(card.rarity !== 'common' || card.seal || card.filter) && (
                    <View style={{ alignItems: 'center', gap: 3 }}>
                      {card.rarity !== 'common' && <ViewsLine seed={card.id} rarity={card.rarity} bonus />}
                      {card.seal && <TagChip tag={card.seal} small />}
                      {card.filter && <FilterChip filter={card.filter} small />}
                    </View>
                  )}
                </Pressable>
              );
            })}
          </View>
          <Text style={styles.hint}>
            {picked.length}/{max} picked · Cancel keeps the item · drag a friend or item up top onto Sell to make room
          </Text>
          {footer}
        </View>
      )}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: { backgroundColor: 'rgba(0,0,0,0.6)' },
  panel: { position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: colors.surface, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 18, paddingBottom: 34, borderTopWidth: 1, borderColor: colors.border },
  cancel: { backgroundColor: colors.surface2, paddingHorizontal: 18 },
  card: { flex: 1, borderRadius: 7, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: 'rgba(255,255,255,0.25)' },
  selected: { transform: [{ translateY: -6 }] },
  seal: { position: 'absolute', left: 0, right: 0, bottom: 0, height: '28%', borderBottomLeftRadius: 7, borderBottomRightRadius: 7, alignItems: 'center', justifyContent: 'center' },
  legend: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  legendCount: { color: colors.text, fontWeight: '800', fontSize: 13 },
  badge: { position: 'absolute', top: -5, right: -5, width: 18, height: 18, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  summary: { color: colors.textDim, fontSize: 13, fontWeight: '700' },
  suitHead: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  suitName: { color: colors.text, fontWeight: '900', fontSize: 14 },
  suitCount: { color: colors.textDim, fontWeight: '800', fontSize: 13 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  title: { color: colors.text, fontWeight: '900', fontSize: 20 },
  choices: { flexDirection: 'row', flexWrap: 'wrap', gap: 14, justifyContent: 'center', paddingTop: 8 },
  choice: { alignItems: 'center', gap: 6, width: 72 },
  choiceLabel: { color: colors.textDim, fontSize: 12, fontWeight: '700' },
  hint: { color: colors.textDim, fontSize: 12, textAlign: 'center' },
  use: { backgroundColor: colors.accent, borderRadius: 16, paddingVertical: 14, alignItems: 'center' },
  useOff: { backgroundColor: colors.surface2 },
  useText: { color: colors.text, fontWeight: '900', fontSize: 17 },
});
