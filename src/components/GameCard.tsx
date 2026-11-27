/**
 * The one look of a card (an item, a friend, a boost, an account upgrade), wherever it is: in the shop, in a
 * pack, in your bar, in a popover, in your hand while you drag it. An edge in its rarity's colour, its name on
 * top and a drawing of what it does (EffectArt). `mini` (the bar, small rows): the same edge and drawing, no name.
 * Friends sit in the bar as round avatars, ringed in the same colour.
 */
import { StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { itemInfo } from '../game/items';
import { FRIEND_MAP } from '../game/friends';
import { Choice } from '../game/shop';
import { colors } from '../theme';
import { EffectArt } from './EffectArt';

export const CARD_RATIO = 1.42;

/** the edge: the card's rarity */
export const CARD_EDGE: Record<string, [string, string]> = {
  common: ['#4a4a60', '#2a2a36'],
  uncommon: ['#9bf0bf', '#1f9d57'],
  rare: ['#9cc0ff', '#2f5fe0'],
  legend: ['#fff1a8', '#ffb300'],
};
export const edgeOf = (rarity?: string) => CARD_EDGE[rarity ?? 'common'] ?? CARD_EDGE.common;

export type CardFace = Pick<Choice, 'kind' | 'key' | 'icon' | 'title' | 'rarity'>;

/** An item of your bag as a card */
export const itemCard = (key: string): CardFace => {
  const it = itemInfo(key);
  return { kind: 'items', key, icon: it.icon, title: it.name, rarity: it.rarity };
};
/** A friend as a card */
export const friendCard = (id: string): CardFace => {
  const f = FRIEND_MAP[id];
  return { kind: 'friends', key: id, icon: f?.avatar ?? '', title: f?.title ?? id, rarity: f?.rarity };
};

export function GameCard({ c, w, mini = false, testID }: { c: CardFace; w: number; mini?: boolean; testID?: string }) {
  const h = w * CARD_RATIO;
  const r = Math.max(5, w * 0.13);
  return (
    <LinearGradient colors={edgeOf(c.rarity)} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[styles.edge, { width: w, height: h, borderRadius: r, padding: Math.max(1.5, w * 0.025) }]} testID={testID}>
      <View style={[styles.card, { borderRadius: r - 2, paddingHorizontal: mini ? 1 : w * 0.06, paddingVertical: mini ? 2 : w * 0.08 }]}>
        {!mini && (
          <Text style={[styles.name, { fontSize: Math.max(9, Math.min(13, w * 0.12)) }]} numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.75}>
            {c.title.split(' · ')[0]}
          </Text>
        )}
        <View style={styles.art}>
          <EffectArt c={c} size={mini ? w * 1.15 : w} mini={mini} />
        </View>
      </View>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  edge: { overflow: 'hidden' },
  card: { flex: 1, backgroundColor: colors.surface, alignItems: 'center', gap: 4 },
  name: { color: colors.text, fontWeight: '900', textAlign: 'center' },
  art: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});
