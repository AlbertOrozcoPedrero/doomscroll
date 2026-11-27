/**
 * What a post of your feed is and what it gives: its category, seal and filter, how many have seen it (its
 * edition), its Seen and Like values (with your upgrades) and what its edition / seal / filter do.
 * Long-press a post in a pack, or tap one in your feed.
 */
import { StyleSheet, Text, View } from 'react-native';
import { postValues } from '../game/shop';
import { TYPE_MAP } from '../game/content';
import { DeckCard, SaveData } from '../game/types';
import { colors } from '../theme';
import { DeckCardTile } from './DeckCards';
import { RichText, TagChip } from './Chips';
import { FilterChip } from './FilterLook';
import { ViewsLine } from './Views';

/** `note`: a last dim line (e.g. "Already scrolled past") */
export function PostInfo({ save, card, note }: { save: SaveData; card: DeckCard; note?: string }) {
  const v = postValues(save, card);
  const range = (r: [number, number]) => (r[0] === r[1] ? `${r[0]}` : `${r[0]}–${r[1]}`);
  return (
    <View style={{ flexDirection: 'row', gap: 12 }} testID={`post-info-${card.id}`}>
      <DeckCardTile card={card} size={44} />
      <View style={{ flex: 1, gap: 5 }}>
        <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
          <Text style={styles.name}>{TYPE_MAP[card.type].label} post</Text>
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
        {!v.extras.length && <Text style={styles.dim}>A plain post: no edition, filter or seal</Text>}
        {!!note && <Text style={styles.dim}>{note}</Text>}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  name: { color: colors.text, fontWeight: '900', fontSize: 15 },
  dim: { color: colors.textDim, fontSize: 12 },
});
