/**
 * What a shop card does, drawn (no words): the shop's cards show their name and this; tap one for the text.
 *   feed items (editions, filters, seals, Rebrand): a post before → after
 *   friends: their avatar, big · items: their tile, big · post upgrades: the category with +1 · account upgrades: their glyph
 */
import { StyleSheet, Text, View } from 'react-native';
import { Choice } from '../game/shop';
import { itemDeckChange } from '../game/items';
import { parseCategory, GOING_VIRAL } from '../game/shop';
import { TYPE_MAP } from '../game/content';
import { DeckCard, TypeId } from '../game/types';
import { after, DeckCardTile } from './DeckCards';
import { FriendAvatar } from './Friends';
import { ItemTile } from './ItemTile';
import { Icon, TypeIcon, UpgradeGlyph } from './Icons';

/** the post it's shown on: travel, or pets when it's a Rebrand to travel */
const sampleOf = (to?: TypeId): DeckCard => ({ id: 'sample', type: to === 'travel' ? 'pets' : 'travel', rarity: 'common' });

/** `mini` (a small card): a feed item shows only the post it makes */
export function EffectArt({ c, size, mini = false }: { c: Pick<Choice, 'kind' | 'key' | 'icon'>; size: number; mini?: boolean }) {
  if (c.kind === 'friends') return <FriendAvatar id={c.key} size={size * 0.78} showName={false} />;
  if (c.kind === 'items' || c.kind === 'edits' || c.kind === 'tags') {
    const ch = itemDeckChange(c.key);
    if (!ch) return <ItemTile itemKey={c.key} size={size * 0.72} />;
    const before = sampleOf(ch.kind === 'type' ? ch.type : undefined);
    if (mini) return <DeckCardTile card={after(before, ch)} size={size * 0.5} testID={`effect-art-${c.key}`} />;
    const tile = size * 0.34;
    return (
      <View style={styles.row} testID={`effect-art-${c.key}`}>
        <DeckCardTile card={before} size={tile} />
        <Text style={[styles.arrow, { fontSize: size * 0.18 }]}>›</Text>
        <DeckCardTile card={after(before, ch)} size={tile} />
      </View>
    );
  }
  if (c.kind === 'category') {
    if (c.key === GOING_VIRAL) return <Icon name="flame" size={size * 0.6} color="#ff6a3d" />;
    const t = TYPE_MAP[parseCategory(c.key).type];
    return (
      <View style={[styles.cat, { width: size * 0.62, height: size * 0.62, borderRadius: size * 0.16, backgroundColor: t.colors[0][0] }]}>
        <TypeIcon type={t.id} size={size * 0.36} strokeWidth={2.2} />
        <View style={styles.plus}>
          <Text style={styles.plusText}>+1</Text>
        </View>
      </View>
    );
  }
  return <UpgradeGlyph emoji={c.icon} size={size * 0.55} />;
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  arrow: { color: '#fff', fontWeight: '900', opacity: 0.8 },
  cat: { alignItems: 'center', justifyContent: 'center' },
  plus: { position: 'absolute', right: -8, top: -8, backgroundColor: '#3ddc84', borderRadius: 10, paddingHorizontal: 5, paddingVertical: 1 },
  plusText: { color: '#0c2a19', fontWeight: '900', fontSize: 12 },
});
