/**
 * The one look of a card (an item, a friend, a boost, an account upgrade), wherever it is: in the shop, in a
 * pack, in your bar, in a popover, in your hand while you drag it. Its frame says its type (CardLook: colours and
 * silhouette); its window shows its name (no picture for now, no rarity: tap it for the rest).
 * `mini` (the bar, small rows): too small for a name, so the window shows the card's little drawing (EffectArt).
 * Friends sit in the bar as round avatars.
 */
import { StyleSheet, Text } from 'react-native';
import { itemInfo } from '../game/items';
import { FRIEND_MAP } from '../game/friends';
import { Choice } from '../game/shop';
import { CardFrame, cardTypeOf, CARD_LOOK } from './CardLook';
import { EffectArt } from './EffectArt';

export const CARD_RATIO = 1.42;

/** Rarity colours (the crumble's squares still use them) */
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

/** "Reveal", not "Reveal · Lvl 2/5" */
export const cardName = (c: Pick<CardFace, 'title'>) => c.title.split(' · ')[0];

export function GameCard({ c, w, mini = false, testID }: { c: CardFace; w: number; mini?: boolean; testID?: string }) {
  const type = cardTypeOf(c.kind, c.key);
  return (
    <CardFrame type={type} w={w} testID={testID}>
      {mini ? (
        <EffectArt c={c} size={w * 0.75} mini />
      ) : (
        <Text style={[styles.name, { color: CARD_LOOK[type].text, fontSize: Math.max(9, Math.min(18, w * 0.14)) }]} numberOfLines={4} adjustsFontSizeToFit minimumFontScale={0.6} testID={testID ? `${testID}-name` : undefined}>
          {cardName(c)}
        </Text>
      )}
    </CardFrame>
  );
}

const styles = StyleSheet.create({
  name: { fontWeight: '900', textAlign: 'center' },
});
