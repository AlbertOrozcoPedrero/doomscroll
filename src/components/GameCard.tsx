/**
 * The one look of a card (a boost, an account upgrade), wherever it is: in the shop, in a pack, in a popover,
 * in your hand while you drag it. Its frame says its type (CardLook: colours and silhouette); its window shows
 * its name (no picture for now, no rarity: tap it for the rest).
 * `mini` (small rows): too small for a name, so the window shows the card's little drawing (EffectArt).
 */
import { StyleSheet, Text } from 'react-native';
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

/** "Reveal", not "Reveal · Lvl 2/5" */
export const cardName = (c: Pick<CardFace, 'title'>) => c.title.split(' · ')[0];

/** the name's letter size: smaller when its longest word is long, so no word breaks in two */
const cardFont = (w: number, name: string) => {
  const longest = Math.max(...name.split(' ').map((x) => x.length));
  return Math.max(7, Math.min(18, w * 0.14) * Math.min(1, longest > 7 ? 6 / longest : 1));
};

export function GameCard({ c, w, mini = false, testID }: { c: CardFace; w: number; mini?: boolean; testID?: string }) {
  const type = cardTypeOf(c.kind, c.key);
  return (
    <CardFrame type={type} w={w} testID={testID}>
      {mini ? (
        <EffectArt c={c} size={w * 0.75} />
      ) : (
        <Text style={[styles.name, { color: CARD_LOOK[type].text, fontSize: cardFont(w, cardName(c)) }]} numberOfLines={4} adjustsFontSizeToFit minimumFontScale={0.6} testID={testID ? `${testID}-name` : undefined}>
          {cardName(c)}
        </Text>
      )}
    </CardFrame>
  );
}

const styles = StyleSheet.create({
  name: { fontWeight: '900', textAlign: 'center' },
});
